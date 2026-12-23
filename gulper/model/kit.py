"""Shared helpers: everything is a function call with numbers in it. Main axis is X, forward is -X."""
import bpy, bmesh, math, random
from mathutils import Matrix, Vector
random.seed(4)
_col = [None]
def section(name):
    c = bpy.data.collections.new(name); bpy.context.scene.collection.children.link(c); _col[0] = c; return c
def rad(d): return math.radians(d)
def Rx(d): return Matrix.Rotation(rad(d), 4, 'X')
def Ry(d): return Matrix.Rotation(rad(d), 4, 'Y')
def Rz(d): return Matrix.Rotation(rad(d), 4, 'Z')
def T(x, y=0, z=0): return Matrix.Translation((x, y, z))
def polar(x, r, a): return Vector((x, r*math.cos(rad(a)), r*math.sin(rad(a))))
def at(x, r, a):   # frame on a circle: local +Z points outward, local +X along machine X
    return Matrix.Translation(polar(x, r, a)) @ Rx(a-90)
def aim(d):        # local +Z to direction d
    return Vector(d).to_track_quat('Z', 'Y').to_matrix().to_4x4()

def put(name, me, mat, bevel=0, seg=2, M=None, angle=35):
    if M is not None: me.transform(M)
    if M is not None and M.determinant() < 0: me.flip_normals()     # a mirrored part would be inside out
    o = bpy.data.objects.new(name, me); _col[0].objects.link(o)
    me.materials.clear(); me.materials.append(bpy.data.materials[mat])
    if bevel:
        m = o.modifiers.new('b', 'BEVEL'); m.width = bevel; m.segments = seg; m.limit_method = 'ANGLE'; m.angle_limit = rad(angle)
        m.use_clamp_overlap = True
    return o
def from_bm(name, bm, mat, **k):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return put(name, me, mat, **k)

def bm_cyl(bm, r, h, seg, M, r2=None):
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h, matrix=M @ T(0, 0, h/2))
def bm_box(bm, s, M):
    bmesh.ops.create_cube(bm, size=1, matrix=M @ Matrix.Diagonal((*s, 1)))

def box(name, s, M, mat, bevel=.006, seg=2):
    bm = bmesh.new(); bm_box(bm, s, M); return from_bm(name, bm, mat, bevel=bevel, seg=seg)
def cyl(name, p0, p1, r, mat, seg=32, bevel=.004, r2=None):
    p0, p1 = Vector(p0), Vector(p1); d = p1-p0; bm = bmesh.new()
    bm_cyl(bm, r, d.length, seg, Matrix.Translation(p0) @ aim(d), r2); return from_bm(name, bm, mat, bevel=bevel)

def lathe(name, prof, mat, seg=96, M=None, bevel=0, closed=False, bseg=2):
    """prof: [(x, r)...] turned round X."""
    bm = bmesh.new(); rows = []
    for x, r in prof:
        if r < 1e-6: rows.append([bm.verts.new((x, 0, 0))])
        else: rows.append([bm.verts.new((x, r*math.cos(2*math.pi*i/seg), r*math.sin(2*math.pi*i/seg))) for i in range(seg)])
    n = len(rows)
    for k in range(n if closed else n-1):
        a, b = rows[k], rows[(k+1) % n]
        for i in range(seg):
            j = (i+1) % seg
            if len(a) == 1 and len(b) == 1: continue
            if len(a) == 1: bm.faces.new((a[0], b[i], b[j]))
            elif len(b) == 1: bm.faces.new((a[i], a[j], b[0]))
            else: bm.faces.new((a[i], a[j], b[j], b[i]))
    return from_bm(name, bm, mat, M=M, bevel=bevel, seg=bseg)

def ring(name, x0, x1, r0, r1, mat, seg=96, bevel=.004, M=None):
    return lathe(name, [(x0, r0), (x0, r1), (x1, r1), (x1, r0)], mat, seg, M, bevel, True)

def circle_pts(r, n=48, c=(0, 0)): return [(c[0]+r*math.cos(2*math.pi*i/n), c[1]+r*math.sin(2*math.pi*i/n)) for i in range(n)]
def stadium(c, L, w, a=0, n=8):
    """slot centred at c, overall length L, width w, turned a degrees"""
    r, h, pts = w/2, max(L-w, 0)/2, []
    for s, st in ((1, -90), (-1, 90)):
        for i in range(n+1):
            t = rad(st+180*i/n); pts.append((s*h+r*math.cos(t), r*math.sin(t)))
    ca, sa = math.cos(rad(a)), math.sin(rad(a))
    return [(c[0]+x*ca-y*sa, c[1]+x*sa+y*ca) for x, y in pts]
def arc_slot(r0, r1, a0, a1, n=10):
    """slot that follows a ring, with rounded-ish ends"""
    m, h = (r0+r1)/2, (r1-r0)/2; P = lambda r, a: (r*math.cos(rad(a)), r*math.sin(rad(a)))
    da = math.degrees(h/m)
    pts = [P(r1, a0+da+(a1-a0-2*da)*i/n) for i in range(n+1)]
    pts += [P(m+h*math.cos(rad(t)), a1-da+da*math.sin(rad(t))) for t in (30, 60, 90, 120, 150)]
    pts += [P(r0, a1-da-(a1-a0-2*da)*i/n) for i in range(n+1)]
    pts += [P(m-h*math.cos(rad(t)), a0+da-da*math.sin(rad(t))) for t in (30, 60, 90, 120, 150)]
    return pts
def plate(name, outline, holes, thick, mat, M=None, bevel=.003):
    """flat plate in local XY, thickness along Z, centred, with real holes"""
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    cu.extrude = max(thick/2-bevel, .0005); cu.bevel_depth = bevel; cu.bevel_resolution = 1; cu.offset = -bevel
    for pts in [outline]+holes:
        sp = cu.splines.new('POLY'); sp.points.add(len(pts)-1); sp.use_cyclic_u = True
        for p, q in zip(sp.points, pts): p.co = (q[0], q[1], 0, 1)
    tmp = bpy.data.objects.new('t', cu); bpy.context.scene.collection.objects.link(tmp)
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp); bpy.data.curves.remove(cu)
    return put(name, me, mat, M=M)
FACE_X = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))   # plate XY -> machine YZ

def hose(name, pts, r, mat, res=6, sides=5):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = sides-2; cu.resolution_u = res; cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts)-1)
    for b, p in zip(sp.bezier_points, pts): b.co = p; b.handle_left_type = b.handle_right_type = 'AUTO'
    tmp = bpy.data.objects.new('t', cu); bpy.context.scene.collection.objects.link(tmp)
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp); bpy.data.curves.remove(cu)
    return put(name, me, mat)
def fitting(name, p, d, r, mat='brass'):
    d = Vector(d).normalized(); M = Matrix.Translation(Vector(p)) @ aim(d); bm = bmesh.new()
    bm_cyl(bm, r*1.75, r*1.5, 6, M); bm_cyl(bm, r*1.35, r*3.2, 16, M); bm_cyl(bm, r*1.6, r*.7, 16, M @ T(0, 0, r*2.3))
    return from_bm(name, bm, mat, bevel=r*.12, seg=1)

COUNT = {'bolts': 0}
def bolts(name, spots, r, mat='steel', head='hex'):
    """spots: [(position, outward direction)]; one mesh: washer, chamfered hex head, stub of thread"""
    bm = bmesh.new(); COUNT['bolts'] += len(spots)
    for p, d in spots:
        M = Matrix.Translation(Vector(p)) @ aim(d) @ Rz(random.uniform(0, 60))
        if head == 'hex':
            bm_cyl(bm, r*1.35, r*.28, 14, M); bm_cyl(bm, r, r*.55, 6, M @ T(0, 0, r*.28)); bm_cyl(bm, r, r*.2, 6, M @ T(0, 0, r*.83), r*.8)
            bm_cyl(bm, r*.45, r*.3, 8, M @ T(0, 0, r*1.0))
        elif head == 'cap':     # socket cap screw with a real recess
            vs = [[bm.verts.new(M @ Vector((q*r*math.cos(rad(i*30)), q*r*math.sin(rad(i*30)), z*r))) for i in range(12)]
                  for q, z in ((1, 0), (1, .75), (.88, .9), (.52, .9), (.46, .35))]
            for a, b in zip(vs, vs[1:]):
                for i in range(12): bm.faces.new((a[i], a[(i+1) % 12], b[(i+1) % 12], b[i]))
            bm.faces.new(vs[-1])
        else:                   # domed rivet
            vs = [[bm.verts.new(M @ Vector((q*r*math.cos(rad(i*36)), q*r*math.sin(rad(i*36)), z*r))) for i in range(10)] for q, z in ((1, 0), (.86, .35), (.5, .56))]
            for a, b in zip(vs, vs[1:]):
                for i in range(10): bm.faces.new((a[i], a[(i+1) % 10], b[(i+1) % 10], b[i]))
            bm.faces.new(vs[-1])
    return from_bm(name, bm, mat)
def bolt_circle(name, x, r, n, size, a0=0, mat='steel', head='hex', d=(-1, 0, 0), skip=()):
    return bolts(name, [(polar(x, r, a0+360*i/n), d) for i in range(n) if i not in skip], size, mat, head)
def text(name, s, size, mat, M, thick=.0012):
    cu = bpy.data.curves.new(name, 'FONT'); cu.body = s; cu.size = size; cu.extrude = thick; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.resolution_u = 3
    tmp = bpy.data.objects.new('t', cu); bpy.context.scene.collection.objects.link(tmp)
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp); bpy.data.curves.remove(cu); return put(name, me, mat, M=M)

# ---------------------------------------------------------------- procedural materials (baked later, never shipped as nodes)
def material(name, col, rough, metal, under=None, chip=0., grime=.5, bump=.25, scale=1., spots=0., under_m=1., under_r=.38, streak=0.):
    """paint over metal: chips where edges are sharp, grime where rays cannot get out, tone and roughness never uniform"""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes, nt.links
    b = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    tc = N.new('ShaderNodeTexCoord'); P = tc.outputs['Object']
    def noise(s, det=6, rgh=.6, vec=None, dist=0.):
        n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = s*scale; n.inputs['Detail'].default_value = det
        n.inputs['Roughness'].default_value = rgh; n.inputs['Distortion'].default_value = dist; L.new(vec or P, n.inputs['Vector']); return n.outputs[0]
    def math_(op, a, c=None, clamp=False):
        n = N.new('ShaderNodeMath'); n.operation = op; n.use_clamp = clamp
        for i, v in enumerate((a, c)):
            if v is None: continue
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: L.new(v, n.inputs[i])
        return n.outputs[0]
    def ramp(v, lo, hi, a=0., z=1.):
        n = N.new('ShaderNodeMapRange'); n.interpolation_type = 'SMOOTHSTEP'; L.new(v, n.inputs['Value'])
        for k, q in (('From Min', lo), ('From Max', hi), ('To Min', a), ('To Max', z)): n.inputs[k].default_value = q
        return n.outputs[0]
    def mix(f, a, c):
        n = N.new('ShaderNodeMix'); n.data_type = 'RGBA'
        if isinstance(f, (int, float)): n.inputs['Factor'].default_value = f
        else: L.new(f, n.inputs['Factor'])
        for i, v in ((6, a), (7, c)):
            if isinstance(v, tuple): n.inputs[i].default_value = (*v, 1)
            else: L.new(v, n.inputs[i])
        return n.outputs[2]
    big, mid, fine = noise(2.2), noise(11, 8, .65), noise(70, 5, .7)
    tone = mix(ramp(big, .32, .68), tuple(c*.72 for c in col), tuple(min(1, c*1.12) for c in col))
    tone = mix(ramp(mid, .5, .72, 0, .35), tone, tuple(c*.5 for c in col))
    bev = N.new('ShaderNodeBevel'); bev.samples = 6; bev.inputs['Radius'].default_value = .007
    geo = N.new('ShaderNodeNewGeometry')
    dot = N.new('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'; L.new(bev.outputs[0], dot.inputs[0]); L.new(geo.outputs['True Normal'], dot.inputs[1])
    edge = math_('SUBTRACT', 1, dot.outputs['Value'])
    ao = N.new('ShaderNodeAmbientOcclusion'); ao.samples = 8; ao.inputs['Distance'].default_value = .09
    dirt = ramp(math_('ADD', math_('SUBTRACT', 1, ao.outputs['AO']), math_('MULTIPLY', math_('SUBTRACT', mid, .5), .9)), .22, .85)
    height = math_('MULTIPLY', fine, .25)
    R = ramp(mid, .3, .75, rough-.1, rough+.14); M_ = metal; C = tone
    if under:
        # chips: sharp edges, broken up by noise, plus a few loose flakes on the open faces
        e = math_('ADD', math_('MULTIPLY', edge, 3.2), math_('MULTIPLY', math_('SUBTRACT', mid, .52), 1.5))
        ch = ramp(e, .30-.16*chip, .36-.16*chip)
        fl = ramp(noise(26, 7, .72, dist=.6), .745-.05*chip, .755-.05*chip)
        chips = math_('MAXIMUM', ch, fl)
        halo = ramp(e, .16-.16*chip, .34-.16*chip)                                    # primer line round each chip
        C = mix(math_('MULTIPLY', halo, .55), C, tuple(c*.42 for c in col))
        C = mix(chips, C, mix(ramp(fine, .4, .62), under, tuple(c*.45 for c in under)))
        rm = N.new('ShaderNodeMix'); L.new(chips, rm.inputs[0]); L.new(R, rm.inputs[2]); rm.inputs[3].default_value = under_r; R = rm.outputs[0]
        mm = N.new('ShaderNodeMix'); L.new(chips, mm.inputs[0]); mm.inputs[2].default_value = metal; mm.inputs[3].default_value = under_m; M_ = mm.outputs[0]
        height = math_('SUBTRACT', height, math_('MULTIPLY', chips, .9))
    elif metal > .5:                                                                   # bare metal: bright worn edges, long scratches
        mp = N.new('ShaderNodeMapping'); L.new(P, mp.inputs['Vector']); mp.inputs['Scale'].default_value = (3, 60, 60)
        sc = noise(1.4, 4, .6, mp.outputs[0]); R = math_('ADD', R, math_('MULTIPLY', math_('SUBTRACT', sc, .5), .35))
        C = mix(ramp(edge, .03, .16, 0, .7), C, tuple(min(1, c*1.6+.05) for c in col)); height = math_('ADD', height, math_('MULTIPLY', sc, .3))
    if streak:                                                                         # rust and silt running down (-Z)
        mp = N.new('ShaderNodeMapping'); L.new(P, mp.inputs['Vector']); mp.inputs['Scale'].default_value = (9, 9, .7)
        C = mix(math_('MULTIPLY', ramp(noise(1.5, 6, .65, mp.outputs[0]), .55, .72), streak), C, (.10, .045, .015))
    C = mix(math_('MULTIPLY', dirt, grime), C, (.022, .021, .017))
    rg = N.new('ShaderNodeMix'); L.new(math_('MULTIPLY', dirt, grime), rg.inputs[0]); L.new(R, rg.inputs[2]); rg.inputs[3].default_value = .85; R = rg.outputs[0]
    if spots:                                                                          # dried salt and marine speckle
        C = mix(math_('MULTIPLY', ramp(noise(120, 3, .6), .66, .72), spots), C, (.42, .42, .36))
    L.new(C, b.inputs['Base Color']); L.new(R, b.inputs['Roughness'])
    if isinstance(M_, (int, float)): b.inputs['Metallic'].default_value = M_
    else: L.new(M_, b.inputs['Metallic'])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .0016
    L.new(height, bp.inputs['Height']); L.new(bev.outputs[0], bp.inputs['Normal']); L.new(bp.outputs[0], b.inputs['Normal'])
    return m
def plain(name, col, rough=.4, metal=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; return m
def library():
    material('yellow', (.72, .37, .012), .36, 0, under=(.36, .35, .33), chip=.55, grime=.8, spots=.25, streak=.35)
    material('black', (.016, .018, .021), .34, .0, under=(.38, .38, .38), chip=.35, grime=.35, spots=.3)
    material('satin', (.030, .033, .038), .30, .85, grime=.5, bump=.2, spots=.15)
    material('gunmetal', (.13, .14, .155), .32, 1, grime=.75, spots=.15)
    material('steel', (.48, .48, .47), .27, 1, grime=.85)
    material('brass', (.62, .38, .13), .30, 1, grime=.8)
    material('rubber', (.012, .012, .013), .62, 0, grime=.3, bump=.35, spots=.35)
    material('white', (.70, .70, .66), .5, 0, under=(.3, .3, .3), chip=.5, grime=.5)
    material('red', (.42, .018, .01), .4, 0, under=(.36, .35, .33), chip=.4, grime=.6)
    plain('mirror', (.9, .9, .88), .08, 1); plain('led', (.9, .93, 1), .3); plain('cob', (1, .97, .9), .4); plain('amber', (1, .32, .02), .35); plain('dark', (.004, .004, .005), .6)
