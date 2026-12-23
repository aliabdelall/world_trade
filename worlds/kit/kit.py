"""Shared helpers: everything is a function call with numbers in it. Main axis is X, forward is -X."""
import bpy, bmesh, math, random
from mathutils import Matrix, Vector
random.seed(4)
SC = [1.]      # how big a bevel, a chip and a dirt shadow are, relative to a machine of about 4 m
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
def material(name, col, rough, metal, under=None, chip=0., grime=.5, bump=.25, scale=1., spots=0., under_m=1., under_r=.38, streak=0., zones=(), flow='z'):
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
    if zones:                       # painted markings: (colour, [(nx, ny, nz, d)...], mirror y). inside where n.p > d for every plane
        sx = N.new('ShaderNodeSeparateXYZ'); L.new(P, sx.inputs[0]); ax = math_('ABSOLUTE', sx.outputs[1]); cur = tuple(col)
        for zc, planes, mir in zones:
            f = None
            for a_, b_, c_, d_ in planes:
                v = math_('SUBTRACT', math_('ADD', math_('ADD', math_('MULTIPLY', sx.outputs[0], a_), math_('MULTIPLY', ax if mir else sx.outputs[1], b_)), math_('MULTIPLY', sx.outputs[2], c_)), d_)
                f = v if f is None else math_('MINIMUM', f, v)
            cur = mix(ramp(f, -.001*SC[0], .001*SC[0]), cur, zc)
        def sc3(c, k):
            n = N.new('ShaderNodeVectorMath'); n.operation = 'SCALE'; L.new(c, n.inputs[0]); n.inputs[3].default_value = k; return n.outputs[0]
        base = lambda k: sc3(cur, k)
    else: base = lambda k: tuple(min(1, c*k) for c in col)
    tone = mix(ramp(big, .32, .68), base(.76), base(1.1))
    tone = mix(ramp(mid, .5, .72, 0, .35), tone, base(.55))
    bev = N.new('ShaderNodeBevel'); bev.samples = 6; bev.inputs['Radius'].default_value = .007*SC[0]
    geo = N.new('ShaderNodeNewGeometry')
    dot = N.new('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'; L.new(bev.outputs[0], dot.inputs[0]); L.new(geo.outputs['True Normal'], dot.inputs[1])
    edge = math_('SUBTRACT', 1, dot.outputs['Value'])
    ao = N.new('ShaderNodeAmbientOcclusion'); ao.samples = 8; ao.inputs['Distance'].default_value = .09*SC[0]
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
        C = mix(math_('MULTIPLY', halo, .55), C, base(.42))
        C = mix(chips, C, mix(ramp(fine, .4, .62), under, tuple(c*.45 for c in under)))
        rm = N.new('ShaderNodeMix'); L.new(chips, rm.inputs[0]); L.new(R, rm.inputs[2]); rm.inputs[3].default_value = under_r; R = rm.outputs[0]
        mm = N.new('ShaderNodeMix'); L.new(chips, mm.inputs[0]); mm.inputs[2].default_value = metal; mm.inputs[3].default_value = under_m; M_ = mm.outputs[0]
        height = math_('SUBTRACT', height, math_('MULTIPLY', chips, .9))
    elif metal > .5:                                                                   # bare metal: bright worn edges, long scratches
        mp = N.new('ShaderNodeMapping'); L.new(P, mp.inputs['Vector']); mp.inputs['Scale'].default_value = (3, 60, 60)
        sc = noise(1.4, 4, .6, mp.outputs[0]); R = math_('ADD', R, math_('MULTIPLY', math_('SUBTRACT', sc, .5), .35))
        C = mix(ramp(edge, .03, .16, 0, .7), C, tuple(min(1, c*1.6+.05) for c in col)); height = math_('ADD', height, math_('MULTIPLY', sc, .3))
    if streak:                                                                         # rust and silt running down (-Z)
        mp = N.new('ShaderNodeMapping'); L.new(P, mp.inputs['Vector']); mp.inputs['Scale'].default_value = (9, 9, .7) if flow == 'z' else (.8, 9, 9)
        C = mix(math_('MULTIPLY', ramp(noise(1.5, 6, .65, mp.outputs[0]), .55, .72), streak), C, (.10, .045, .015))
    C = mix(math_('MULTIPLY', dirt, grime), C, (.022, .021, .017))
    rg = N.new('ShaderNodeMix'); L.new(math_('MULTIPLY', dirt, grime), rg.inputs[0]); L.new(R, rg.inputs[2]); rg.inputs[3].default_value = .85; R = rg.outputs[0]
    if spots:                                                                          # dried salt and marine speckle
        C = mix(math_('MULTIPLY', ramp(noise(120, 3, .6), .66, .72), spots), C, (.42, .42, .36))
    L.new(C, b.inputs['Base Color']); L.new(R, b.inputs['Roughness'])
    if isinstance(M_, (int, float)): b.inputs['Metallic'].default_value = M_
    else: L.new(M_, b.inputs['Metallic'])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .0016*SC[0]
    L.new(height, bp.inputs['Height']); L.new(bev.outputs[0], bp.inputs['Normal']); L.new(bp.outputs[0], b.inputs['Normal'])
    return m
def plain(name, col, rough=.4, metal=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; return m

# ---------------------------------------------------------------- panelling: cut a region into plates, lay each plate on a surface
from mathutils.bvhtree import BVHTree
def area2(p): return sum(p[i][0]*p[(i+1) % len(p)][1]-p[(i+1) % len(p)][0]*p[i][1] for i in range(len(p)))/2
def ccw(p): return list(p) if area2(p) > 0 else list(p)[::-1]
def clip(poly, a, b, c):          # keep a*x+b*y >= c
    out = []
    for i in range(len(poly)):
        p, q = poly[i], poly[(i+1) % len(poly)]; dp, dq = a*p[0]+b*p[1]-c, a*q[0]+b*q[1]-c
        if dp >= 0: out.append(p)
        if (dp > 0 and dq < 0) or (dp < 0 and dq > 0): t = dp/(dp-dq); out.append((p[0]+(q[0]-p[0])*t, p[1]+(q[1]-p[1])*t))
    return out
def inset(poly, d):
    p = ccw(poly); q = [p[0]]
    for v in p[1:]:
        if math.dist(v, q[-1]) > 1e-5: q.append(v)
    if len(q) > 1 and math.dist(q[0], q[-1]) < 1e-5: q.pop()
    n = len(q); L = []
    for i in range(n):
        (x0, y0), (x1, y1) = q[i], q[(i+1) % n]; l = math.hypot(x1-x0, y1-y0); a, b = -(y1-y0)/l, (x1-x0)/l; L.append((a, b, a*x0+b*y0+d))
    out = []
    for i in range(n):
        a, b, c = L[i-1]; e, f, g = L[i]; det = a*f-b*e
        out.append(((c*f-b*g)/det, (a*g-c*e)/det) if abs(det) > 1e-4 else (q[i][0]+e*d, q[i][1]+f*d))
    return out
def cham(poly, d, pick=None):     # knock corners off
    p = ccw(poly); out = []
    for i in range(len(p)):
        a, b, c = p[i-1], p[i], p[(i+1) % len(p)]; la, lc = math.dist(a, b), math.dist(b, c)
        if (pick is None or i in pick) and min(la, lc) > d*2.2: out += [(b[0]+(a[0]-b[0])*d/la, b[1]+(a[1]-b[1])*d/la), (b[0]+(c[0]-b[0])*d/lc, b[1]+(c[1]-b[1])*d/lc)]
        else: out.append(b)
    return out
def tile(poly, amin, rnd, tilt=8, bias=1.3):  # irregular panels: split across the long axis until small enough
    poly = ccw(poly); A = area2(poly)
    if A < amin*rnd.uniform(1.2, 2.6): return [poly]
    xs = [p[0] for p in poly]; ys = [p[1] for p in poly]; w, h = max(xs)-min(xs), (max(ys)-min(ys))*bias
    t = rad((0 if w > h else 90)+rnd.uniform(-tilt, tilt)*(rnd.random() < .45)); a, b = math.cos(t), math.sin(t); k = rnd.uniform(.32, .68)
    c = a*(min(xs)+(max(xs)-min(xs))*k)+b*(min(ys)+(max(ys)-min(ys))*k); q, r_ = clip(poly, a, b, c), clip(poly, -a, -b, -c)
    if len(q) < 3 or len(r_) < 3: return [poly]
    return tile(q, amin, rnd, tilt, bias)+tile(r_, amin, rnd, tilt, bias)
def bvh(*objs):
    dg = bpy.context.evaluated_depsgraph_get(); bm = bmesh.new()
    for o in objs: m = o.evaluated_get(dg).to_mesh(); m.transform(o.matrix_world); bm.from_mesh(m)
    t = BVHTree.FromBMesh(bm); bm.free(); return t
def drop(t, M, x, y, far=5., both=.35):  # straight down the frame's -Z onto the surface
    d = -(M.to_3x3() @ Vector((0, 0, 1))).normalized(); o = M @ Vector((x, y, 0)); h = t.ray_cast(o-d*far, d, far*2)
    if h[0] is None: h = t.find_nearest(o)
    n = h[1] if h[1] is not None else -d
    if n.dot(d) > 0: n = -n
    return h[0], (n*both-d*(1-both)).normalized()
def lay(name, t, poly, M, thick, mat, step=.08, bev=None, lift=0., sink=.004, far=5., both=.35):
    """a plate with a rolled edge that follows the surface under it"""
    bev = bev or min(thick*.45, .006*SC[0]*1.6); p0 = ccw(poly); p1 = inset(p0, bev); bm = bmesh.new()
    if area2(p1) <= 0 or abs(area2(p1)) > abs(area2(p0)): bm.free(); return None
    p1h = inset(p0, bev*.3); lev = [(p0, -sink), (p0, thick-bev), (p1h, thick-bev*.3), (p1, thick)]
    if any(len(q) != len(p0) for q, _ in lev): lev = [(p0, -sink), (p0, thick)]
    rows = [[bm.verts.new((x, y, z)) for x, y in q] for q, z in lev]
    for a, b in zip(rows, rows[1:]):
        for i in range(len(a)): j = (i+1) % len(a); bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(rows[-1])
    if step:
        xs = [p[0] for p in p0]; ys = [p[1] for p in p0]
        for k, (lo, hi) in enumerate(((min(xs), max(xs)), (min(ys), max(ys)))):
            n = int((hi-lo)/step)
            for i in range(1, n+1):
                c = lo+(hi-lo)*i/(n+1); co = (c, 0, 0) if k == 0 else (0, c, 0); no = (1, 0, 0) if k == 0 else (0, 1, 0)
                bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=co, plane_no=no, dist=1e-6)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); cache = {}
    for v in bm.verts:
        k = (round(v.co.x, 5), round(v.co.y, 5))
        if k not in cache: cache[k] = drop(t, M, v.co.x, v.co.y, far, both)
        p, n = cache[k]; v.co = p+n*(v.co.z+lift)
    bm.normal_update(); up = M.to_3x3() @ Vector((0, 0, 1))
    if sum((f.normal*f.calc_area() for f in bm.faces), Vector()).dot(up) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return put(name, me, mat)
def lay_bolts(name, t, poly, M, thick, r, mat='steel', head='cap', d=None, far=5.):
    q = inset(poly, d or r*2.6); sp = []
    for x, y in q: p, n = drop(t, M, x, y, far); sp.append((p+n*thick*.92, n))
    return bolts(name, sp, r, mat, head)
def vent(name, M, w, h, n, mat='black', frame='gunmetal', depth=.02):
    """slatted grille; local XY is its face, +Z out"""
    bm = bmesh.new(); b = h*.09
    for sx, sy, px, py in ((w, b, 0, h/2-b/2), (w, b, 0, -h/2+b/2), (b, h, w/2-b/2, 0), (b, h, -w/2+b/2, 0)): bm_box(bm, (sx, sy, depth), M @ T(px, py, 0))
    from_bm(name+'_f', bm, frame, bevel=b*.18, seg=1); bm = bmesh.new()
    for i in range(n): bm_box(bm, (w-2*b, (h-2*b)/n*.95, depth*.16), M @ T(0, -h/2+b+(h-2*b)*(i+.5)/n, -depth*.1) @ Rx(38))
    from_bm(name+'_s', bm, mat); bm = bmesh.new(); bm_box(bm, (w-b, h-b, depth*.1), M @ T(0, 0, -depth*.45)); return from_bm(name+'_d', bm, 'dark')
def greeble(name, M, w, h, n, rnd, z=.03, mats=('gunmetal', 'satin', 'black', 'steel')):
    """packed machinery on a rectangle: boxes, cans, pipes with unions"""
    for i in range(n):
        x, y = rnd.uniform(-w/2, w/2), rnd.uniform(-h/2, h/2); k = rnd.random(); s = rnd.uniform(.5, 1.3)*min(w, h)*.22; m = rnd.choice(mats); q = M @ T(x, y, 0) @ Rz(rnd.choice((0, 90)))
        if k < .45: box(f'{name}b{i}', (s*rnd.uniform(.6, 1.8), s*rnd.uniform(.5, 1), z*rnd.uniform(.5, 1.5)), q @ T(0, 0, z*.4), m, s*.05)
        elif k < .72:
            a, b = q @ Vector((-s, 0, z*.7)), q @ Vector((s, 0, z*.7)); r = z*rnd.uniform(.25, .55); cyl(f'{name}c{i}', a, b, r, m, 20, r*.15)
            for e in (.2, .5, .8): p = a.lerp(b, e); cyl(f'{name}u{i}{e}', p-(b-a).normalized()*r*.25, p+(b-a).normalized()*r*.25, r*1.18, 'steel', 20, r*.08)
        else: hose(f'{name}h{i}', [M @ Vector((x, y, 0)), M @ Vector((x+s*.4, y, z*1.5)), M @ Vector((x+rnd.uniform(-1, 1)*s*2, y+rnd.uniform(-1, 1)*s*2, z*1.3)), M @ Vector((x+rnd.uniform(-1, 1)*s*3, y+rnd.uniform(-1, 1)*s*2, 0))], z*rnd.uniform(.1, .2), 'rubber', 5, 5)
def loft(name, rings, mat, caps=(1, 1), M=None, bevel=0):
    bm = bmesh.new(); R = [[bm.verts.new(p) for p in r] for r in rings]; n = len(R[0])
    for a, b in zip(R, R[1:]):
        for i in range(n): j = (i+1) % n; bm.faces.new((a[i], a[j], b[j], b[i]))
    if caps[0]: bm.faces.new(R[0][::-1])
    if caps[1]: bm.faces.new(R[-1])
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-6); return from_bm(name, bm, mat, M=M, bevel=bevel)

# ---------------------------------------------------------------- soft forms: signed distances on a grid, meshed by OpenVDB
import numpy as np
class Field:
    """d(x, y, z) in numpy; negative inside"""
    def __init__(s, lo, hi, h):
        s.lo, s.h = np.array(lo, float), h; n = np.ceil((np.array(hi)-s.lo)/h).astype(int)+1
        s.x, s.y, s.z = np.meshgrid(*[s.lo[i]+np.arange(n[i])*h for i in range(3)], indexing='ij', sparse=False); s.d = np.full(n, 9., np.float32); s.x, s.y, s.z = (a.astype(np.float32) for a in (s.x, s.y, s.z))
    def cone(s, a, b, ra, rb, sq=(1, 1, 1)):     # capsule whose radius changes along its length; sq squashes space
        q = np.array(sq); a, b = np.array(a)*q, np.array(b)*q; px, py, pz = s.x*q[0]-a[0], s.y*q[1]-a[1], s.z*q[2]-a[2]; v = b-a; t = np.clip((px*v[0]+py*v[1]+pz*v[2])/max(v@v, 1e-9), 0, 1)
        return (np.sqrt((px-t*v[0])**2+(py-t*v[1])**2+(pz-t*v[2])**2)-(ra+(rb-ra)*t))/max(sq)
    def ell(s, c, r, R=None):
        px, py, pz = s.x-c[0], s.y-c[1], s.z-c[2]
        if R is not None: R = np.array(R.to_3x3().inverted()); px, py, pz = (R[i][0]*px+R[i][1]*py+R[i][2]*pz for i in range(3))
        k0 = np.sqrt((px/r[0])**2+(py/r[1])**2+(pz/r[2])**2); k1 = np.sqrt((px/r[0]**2)**2+(py/r[1]**2)**2+(pz/r[2]**2)**2); return k0*(k0-1)/np.maximum(k1, 1e-6)
    def rbox(s, c, h, r, R=None):
        px, py, pz = s.x-c[0], s.y-c[1], s.z-c[2]
        if R is not None: R = np.array(R.to_3x3().inverted()); px, py, pz = (R[i][0]*px+R[i][1]*py+R[i][2]*pz for i in range(3))
        q = [np.abs(p)-h[i]+r for i, p in enumerate((px, py, pz))]; return np.sqrt(sum(np.maximum(a, 0)**2 for a in q))+np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0)-r
    def half(s, n, d): return s.x*n[0]+s.y*n[1]+s.z*n[2]-d
    def add(s, d, k=0.):
        if k: h = np.maximum(k-np.abs(s.d-d), 0)/k; s.d = np.minimum(s.d, d)-h*h*k/4
        else: s.d = np.minimum(s.d, d)
    def cut(s, d, k=0.):
        d = -d
        if k: h = np.maximum(k-np.abs(s.d-d), 0)/k; s.d = np.maximum(s.d, d)+h*h*k/4
        else: s.d = np.maximum(s.d, d)
    def mesh(s, name, mat, iso=0., smooth=2, adapt=0., tris=None, keep=None):
        """keep: optional array; only where it is negative survives"""
        import openvdb as vdb
        d = np.array(s.d-iso if keep is None else np.maximum(s.d-iso, keep), np.float32); g = vdb.FloatGrid(9.); g.copyFromArray(d); pts, tr, qd = g.convertToPolygons(isovalue=0., adaptivity=adapt)
        me = bpy.data.meshes.new(name); me.from_pydata((np.array(pts)*s.h+s.lo).tolist(), [], np.array(tr).tolist()+np.array(qd).tolist()); bm = bmesh.new(); bm.from_mesh(me)
        for _ in range(smooth): bmesh.ops.smooth_vert(bm, verts=bm.verts[:], factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        if bm.calc_volume(signed=True) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
        bm.to_mesh(me); n = sum(len(f.verts)-2 for f in bm.faces); bm.free(); o = put(name, me, mat)
        for p in me.polygons: p.use_smooth = True
        if tris and n > tris: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris/n
        return o

def reset():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    for c in list(bpy.data.collections): bpy.data.collections.remove(c)
def shift(col, d):      # park a moving part away from the rest so its baked occlusion is its own
    for o in bpy.data.collections[col].objects: o.data.transform(T(*d)) if o.data.users == 1 else None
def outward():     # any closed shell that is inside out gets turned the right way round
    n = 0
    for me in bpy.data.meshes:
        if not me.users: continue
        bm = bmesh.new(); bm.from_mesh(me); seen = set(); bad = []
        for f0 in bm.faces:
            if f0 in seen: continue
            isl = []; st = [f0]; seen.add(f0); closed = True
            while st:
                f = st.pop(); isl.append(f)
                for e in f.edges:
                    if len(e.link_faces) != 2: closed = False
                    for g in e.link_faces:
                        if g not in seen: seen.add(g); st.append(g)
            if closed:
                o = isl[0].verts[0].co; v = 0
                for f in isl:
                    a = f.verts[0].co-o
                    for i in range(1, len(f.verts)-1): v += a.dot((f.verts[i].co-o).cross(f.verts[i+1].co-o))
                if v < 0: bad += isl
        if bad: bmesh.ops.reverse_faces(bm, faces=bad); bm.to_mesh(me); n += 1
        bm.free()
    print('[report] turned outward:', n)
def save(path):
    import json, os
    outward()
    os.makedirs(os.path.dirname(path), exist_ok=True); dg = bpy.context.evaluated_depsgraph_get(); tot = n = 0; rep = {}
    for c in bpy.context.scene.collection.children:
        k = 0
        for o in c.objects: m = o.evaluated_get(dg).to_mesh(); k += sum(len(p.vertices)-2 for p in m.polygons)
        rep[c.name] = {'objects': len(c.objects), 'tris': k}; tot += k; n += len(c.objects); print('[report]', c.name, rep[c.name])
    json.dump({'parts': n, 'fasteners': COUNT['bolts'], 'tris': tot, 'sections': rep}, open(os.path.join(os.path.dirname(path), 'source.json'), 'w')); print('[report] total', n, tot, COUNT['bolts']); bpy.ops.wm.save_as_mainfile(filepath=path)
def base_library(k=1.):
    material('black', (.016, .018, .021), .34, .0, under=(.38, .38, .38), chip=.35, grime=.35*k)
    material('satin', (.030, .033, .038), .30, .85, grime=.5*k, bump=.2)
    material('gunmetal', (.13, .14, .155), .32, 1, grime=.75*k); material('steel', (.48, .48, .47), .27, 1, grime=.85*k); material('brass', (.62, .38, .13), .30, 1, grime=.8*k)
    material('rubber', (.012, .012, .013), .62, 0, grime=.3*k, bump=.35)
    plain('mirror', (.9, .9, .88), .08, 1); plain('dark', (.004, .004, .005), .6); plain('glow1', (1, 1, 1), .4); plain('glow2', (1, 1, 1), .4); plain('glow3', (1, 1, 1), .4)
