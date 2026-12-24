"""VESPER, an original red duelist machine with binders and a cannon blade. Forward -X, up +Z, metres. Right limbs (-Y) are modelled; the game mirrors them."""
import sys, os, json; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE+'/../kit')
from kit import *
SC[0] = .6; reset(); base_library(.8); rnd = random.Random(7); random.seed(7)
k = dict(under=(.36, .36, .37), under_m=1, under_r=.34, grime=.6, bump=.3)
material('red', (.46, .012, .012), .26, .12, chip=.45, **k); material('red2', (.30, .008, .010), .30, .15, chip=.5, **k); material('white', (.70, .71, .73), .30, 0, chip=.4, **{**k, 'under': (.16, .16, .17)})
material('dark', (.030, .033, .040), .34, .55, chip=.45, **k) if 0 else None
material('ink', (.018, .020, .025), .30, .3, chip=.45, **k); material('arm', (.085, .092, .105), .36, .75, chip=.5, **k); material('arm2', (.17, .18, .20), .36, .8, chip=.4, **k)
material('gold', (.78, .47, .15), .27, 1, grime=.8); material('copper', (.55, .24, .10), .3, 1, grime=.9); material('blue', (.045, .16, .30), .25, .6, grime=.5); material('stencil', (.75, .75, .72), .55, 0, grime=.5); material('hair', (.028, .012, .014), .38, .2, grime=.3, bump=.3); material('bore', (.02, .02, .022), .5, .6, grime=.5)
for n_, c_ in (('glow1', (.05, 1, .42)), ('glow2', (1, .16, .06)), ('glow3', (1, .45, .12))):      # preview colours; the exporter resets them
    b_ = bpy.data.materials[n_].node_tree.nodes['Principled BSDF']; b_.inputs['Emission Color'].default_value = (*c_, 1); b_.inputs['Emission Strength'].default_value = 3.
FR = Matrix(((0, 0, -1, 0), (-1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))); BK = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))); SD = lambda s: Rx(90) if s < 0 else Rz(180) @ Rx(90); UP = Matrix.Identity(4)
V = Vector
# joints, right side
J = dict(neck=V((.02, 0, 2.30)), shoulder=V((.02, -.375, 2.10)), elbow=V((.03, -.475, 1.655)), wrist=V((-.005, -.515, 1.235)), grip=V((-.005, -.478, 1.095)), hip=V((.03, -.185, 1.415)), knee=V((-.02, -.225, .80)), ankle=V((.05, -.245, .185)), binder=V((.265, -.175, 2.09)))
# ------------------------------------------------------------ armour helpers
SOFT = dict(chA=.009, chB=.007, col=.005, skf=.004, sks=.008, skr=.004, bkA=.009, pak=.006, brow=.012, bkh=.012, chk=.004, fa=.007, fg=.005, wtA=.012, thB=.006, thI=.010, kc=.005, sfA=.009, srB=.007, f1=.0045, f2=.0035, f3=.004, ua=.007, belt=.005, rc=.005, bo=.005, spi=.004, lfr=.004)
REG = {}
def soft(n, pts, mat, k, lim, reg=26):
    """swollen shell: the smooth maximum of the hull's planes; the coarse hull is kept as the panel layout"""
    bm = bmesh.new(); [bm.verts.new(p) for p in pts]; bmesh.ops.convex_hull(bm, input=bm.verts[:]); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bmesh.ops.dissolve_limit(bm, angle_limit=rad(6), verts=bm.verts[:], edges=bm.edges[:]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); P = [(f.normal.copy(), f.normal.dot(f.calc_center_median())) for f in bm.faces]
    lo = [min(p[i] for p in pts)-.02 for i in range(3)]; hi = [max(p[i] for p in pts)+.02 for i in range(3)]; F = Field(lo, hi, max(.0045, min(.0075, max(b-a for a, b in zip(lo, hi))/60)))
    m = None
    for nn, d in P: q = F.half(nn, d); m = q if m is None else np.maximum(m, q)
    F.d = m+k*np.log(sum(np.exp((F.half(nn, d)-m)/k) for nn, d in P)); o = F.mesh(n, mat, iso=k*1.25, tris=800, smooth=1)
    bmesh.ops.dissolve_limit(bm, angle_limit=rad(reg), verts=bm.verts[:], edges=bm.edges[:]); bm.normal_update(); REG[o.name] = [(f.calc_center_median(), f.normal.copy(), [v.co.copy() for v in f.verts], f.calc_area()) for f in bm.faces]; bm.free(); return o
def hull(n, pts, mat, bev=.008, M=None, lim=4, seg=2):
    if n in SOFT: return soft(n, [tuple(p) for p in pts], mat, SOFT[n], lim)
    bm = bmesh.new(); vs = [bm.verts.new(p) for p in pts]; r = bmesh.ops.convex_hull(bm, input=vs)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bmesh.ops.dissolve_limit(bm, angle_limit=rad(lim), verts=bm.verts[:], edges=bm.edges[:]); return from_bm(n, bm, mat, M=M, bevel=bev, seg=seg)
def sec(z, hx, hy, c=(0, 0), ch=.35, fl=0.):       # eight-sided cross-section; fl shifts the front
    a, b = hx*(1-ch), hy*(1-ch); return [(c[0]+x, c[1]+y, z+(fl if x < 0 else 0)) for x, y in ((-hx, -b), (-a, -hy), (a, -hy), (hx, -b), (hx, b), (a, hy), (-a, hy), (-hx, b))]
def tube(n, secs, mat, bev=.008, M=None):
    if n in SOFT: return hull(n, [(M or UP) @ V(p) for s in secs for p in s], mat)
    return loft(n, secs, mat, M=M, bevel=bev)
def pan(n, o, mat, amin=.02, gap=.007, th=.006, minA=.003, p=1., bolt=.28, slot=.32, alt=(), tilt=16, keep=None, seam=.0028, step=0):
    """raised panels on every facet of a shell: the shell shows as the seam"""
    t = bvh(o); F = REG.get(o.name) or [(f.center.copy(), f.normal.copy(), [o.data.vertices[i].co.copy() for i in f.vertices], f.area) for f in o.data.polygons]
    for fi, (c, nn, vs, A) in enumerate(F):
        if A < minA or rnd.random() > p or (keep and not keep(c, nn)): continue
        x = nn.cross(V((0, 0, 1)) if abs(nn.z) < .9 else V((1, 0, 0))).normalized()*-1; y = nn.cross(x); M = Matrix.Translation(c) @ Matrix((x, y, nn)).transposed().to_4x4(); I = M.inverted(); q = [tuple((I @ v)[:2]) for v in vs]
        warp = max(abs((I @ v).z) for v in vs); q = ccw(q); ri = inset(q, gap)
        if area2(ri) <= minA*.25 or area2(ri) > area2(q) or any(math.hypot(*v) > 1.05*max(math.hypot(*w) for w in q) for v in ri): continue
        for i, r in enumerate(tile(ri, amin, rnd, tilt)):
            r = inset(r, seam)
            if area2(r) < .0006 or area2(r) > area2(ri)*1.01: continue
            r = cham(r, min(.014, area2(r)**.5*.12)) if rnd.random() < .75 else r; m = mat if rnd.random() > .10 or not alt else rnd.choice(alt); h = th*rnd.choice((.8, 1, 1, 1.35)); st = step or (.032 if o.name in REG else .05 if warp > .004 else 0)
            if not lay(f'{n}{fi}_{i}', t, r, M, h, m, st, min(h*.45, .003), 0, .006, .4, .5): continue
            a = area2(r); cx = sum(v[0] for v in r)/len(r); cy = sum(v[1] for v in r)/len(r)
            if a > .0035 and rnd.random() < bolt: lay_bolts(f'{n}b{fi}_{i}', t, r, M, h, .0034, rnd.choice(('steel', 'arm2')), 'cap' if a > .02 else 'rivet', .011, .4)
            if a > .0022 and rnd.random() < slot:
                L_ = min(.05, a**.5*.45); mark(f'{n}k{fi}_{i}', t, M, cx+rnd.uniform(-.2, .2)*L_, cy+rnd.uniform(-.2, .2)*L_, L_, h)
def mark(n, t, M, x, y, L, h):          # a small recessed-looking service slot
    k_ = rnd.random(); a = rnd.choice((0, 90, 35, -35)); w = L*.36; P, N = drop(t, M, x, y, .4, .5); u = (M.to_3x3() @ V((1, 0, 0))); u = (u-N*u.dot(N)).normalized(); v = N.cross(u); Q = Matrix.Translation(P+N*h) @ Matrix((u, v, N)).transposed().to_4x4() @ Rz(a)
    if k_ < .45: plate(n, stadium((0, 0), L, w, 0, 3), [stadium((0, 0), L*.78, w*.45, 0, 3)], .004, 'arm', Q @ T(0, 0, .0005), .0008); plate(n+'i', stadium((0, 0), L*.8, w*.5, 0, 2), [], .001, 'bore', Q @ T(0, 0, .0004), .0002)
    elif k_ < .75: plate(n, cham([(-L/2, -w*.6), (L/2, -w*.6), (L/2, w*.6), (-L/2, w*.6)], w*.35), [], .003, 'ink', Q @ T(0, 0, .0006), .0008); [box(n+f's{i}', (L*.78, w*.13, .003), Q @ T(0, w*(-.3+.3*i), .002), 'arm2', .0005, 1) for i in range(3)]
    else: cyl(n, Q @ V((0, 0, -.001)), Q @ V((0, 0, .004)), w*.6, 'arm', 14, 0); cyl(n+'i', Q @ V((0, 0, .003)), Q @ V((0, 0, .0052)), w*.34, 'steel', 6, .0006)
def view(d, B=None, o=(0, 0, 0)):       # drawing frame seen from direction d (horizontal): u to the viewer's right, v up
    z = V(d).normalized(); y = V((0, 0, 1)); y = (y-z*y.dot(z)).normalized(); x = y.cross(z); return (B or UP) @ Matrix.Translation(V(o)) @ Matrix((x, y, z)).transposed().to_4x4()
def draw(n, t, M, polys, mat, th, lift=0., gap=.0022, bolt=1, r=.0036, far=.35, both=.5, step=.03, ch=.006, bev=.003):   # hand-drawn plates laid on a surface
    for i, q in enumerate(polys):
        q = inset(cham(ccw(q), ch), gap) if ch else inset(ccw(q), gap); m = mat if isinstance(mat, str) else mat[i % len(mat)]
        if lay(f'{n}{i}', t, q, M, th, m, step, min(bev, th*.45), lift, .008, far, both) and bolt: lay_bolts(f'{n}b{i}', t, q, M, th+lift, r, 'steel', 'cap' if r > .004 else 'rivet', .012, far)
def slot(n, t, M, x, y, w, h, a, lift, deep='bore', rim='arm'):   # framed opening
    P, N = drop(t, M, x, y, .35, .5); u = M.to_3x3() @ V((1, 0, 0)); u = (u-N*u.dot(N)).normalized(); Q = Matrix.Translation(P+N*lift) @ Matrix((u, N.cross(u), N)).transposed().to_4x4() @ Rz(a); o = cham([(-w/2, -h/2), (w/2, -h/2), (w/2, h/2), (-w/2, h/2)], h*.28)
    plate(n, o, [inset(o, h*.16)], .006, rim, Q @ T(0, 0, .001), .0012); plate(n+'i', inset(o, h*.1), [], .002, deep, Q @ T(0, 0, .0002), 0)
def mirror(n0):                          # copy everything added to this section since n0 to the other side
    for o in list(_col[0].objects)[n0:]:
        me = o.data.copy(); me.transform(Matrix.Diagonal((1, -1, 1, 1))); me.flip_normals(); q = bpy.data.objects.new(o.name+'m', me); _col[0].objects.link(q)
        for m in o.modifiers:
            w = q.modifiers.new(m.name, m.type)
            for a in ('width', 'segments', 'limit_method', 'angle_limit', 'use_clamp_overlap') if m.type == 'BEVEL' else ('ratio',): setattr(w, a, getattr(m, a))
import kit; _col = kit._col
now = lambda: len(_col[0].objects)
def strand(n, pts, r0, r1, mat, seg=7, sub=6):
    P = [V(p) for p in pts]; P = [P[0]*2-P[1]]+P+[P[-1]*2-P[-2]]; C = []
    for i in range(1, len(P)-2):
        a, b, c, d = P[i-1:i+3]
        for j in range(sub): t = j/sub; C.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    C.append(P[-2]); R = []; N = len(C)
    for i, p in enumerate(C):
        d = (C[min(i+1, N-1)]-C[max(i-1, 0)]).normalized(); u = d.cross(V((0, 1, .01))).normalized(); w = d.cross(u); r = r0+(r1-r0)*i/(N-1); r *= 1+.10*(i % 2); R.append([p+u*r*math.cos(2*math.pi*j/seg)+w*r*math.sin(2*math.pi*j/seg) for j in range(seg)])
    return loft(n, R, mat)
def hub(n, c, s, r, glow='glow2', w=.02, ring_='gold'):   # round joint cover facing s*Y
    M = Matrix.Translation(V(c)) @ Rz(90*s)               # lathe axis X -> s*Y
    lathe(n, [(-w*1.6, 0), (-w*1.6, r*.96), (0, r), (w*.55, r*.94), (w*.75, r*.84), (w*.55, r*.74), (w*.2, r*.70), (w*.2, 0)], 'arm', 36, M, .0012)
    ring(n+'g', w*.05, w*.62, r*.56, r*.67, ring_, 36, .0012, M); lathe(n+'e', [(w*.1, r*.47), (w*.46, r*.47), (w*.46, r*.395), (w*.1, r*.395)], glow, 36, M, 0, True); ring(n+'l', w*.05, w*.50, r*.475, r*.555, 'blue', 36, .001, M)
    lathe(n+'c', [(0, 0), (0, r*.38), (w*.6, r*.36), (w*.9, r*.24), (w*.9, 0)][1:]+[(w*.9, 0)], 'red2', 40, M, .001); cyl(n+'p', M @ V((w*.8, 0, 0)), M @ V((w*1.1, 0, 0)), r*.12, 'glow2', 20, .001)
    [box(f'{n}s{i}', (w*.5, r*.12, r*.20), M @ at(w*.6, r*.83, 60*i), ring_, .001, 1) for i in range(6)]; bolts(n+'b', [(M @ polar(w*.72, r*.83, 60*i+30), M.to_3x3() @ V((1, 0, 0))) for i in range(6)], r*.05, 'steel', 'cap')
def piston(n, a, b, r, mat='red2', f=.55):
    a, b = V(a), V(b); m = a.lerp(b, f); d = (b-a).normalized(); cyl(n, a, m, r, mat, 24, r*.12); cyl(n+'r', m, b, r*.52, 'mirror', 18, 0); cyl(n+'c', m-d*r*.5, m+d*r*.3, r*1.18, 'gold', 24, r*.1)
    for e, q in enumerate((a, b)): cyl(f'{n}e{e}', q+V((0, -r*1.0, 0)), q+V((0, r*1.0, 0)), r*1.05, 'steel', 20, r*.1)
def ball(n, c, r, mat='arm', bands=True):
    lathe(n, [(r*math.cos(rad(a))*-1, r*math.sin(rad(a))) for a in range(0, 181, 12)], mat, 28, Matrix.Translation(V(c)) @ Rz(90))
    if bands: [ring(f'{n}r{i}', x*r-.004, x*r+.004, r*math.sqrt(1-x*x)*.97, r*math.sqrt(1-x*x)+.004, 'arm2', 28, .001, Matrix.Translation(V(c)) @ Rz(90)) for i, x in enumerate((-.45, 0, .45))]
def stencil(n, s_, size, T_, M, x, y, h, far=.6, mat='stencil'): p, q = drop(T_, M, x, y, far); u = (M.to_3x3() @ V((0, 1, 0))); r = u.cross(q).normalized(); u = q.cross(r); text(n, s_, size, mat, Matrix.Translation(p+q*h) @ Matrix((r, u, q)).transposed().to_4x4(), .0006)
exec(open(HERE+'/body.py').read())
exec(open(HERE+'/limbs.py').read())
exec(open(HERE+'/kitout.py').read())
PK = {}
for i, c in enumerate(('20_head', '30_uarm', '31_farm', '40_thigh', '41_shin', '50_binder', '60_blade')): PK[c] = (0, 8.*(i+1), 0); shift(c, PK[c])
for me in bpy.data.meshes:             # smooth across gentle facets, crisp at plate edges
    if me.users and me.polygons: me.shade_smooth(); me.set_sharp_from_angle(angle=rad(27))
json.dump(PK, open(HERE+'/park.json', 'w')); json.dump({'height': 2.74, 'joints': {a: [round(x, 4) for x in b] for a, b in J.items()}, 'muzzle': MUZZLE}, open(HERE+'/rig.json', 'w'), indent=1); save(HERE+'/out/vesper.blend')
