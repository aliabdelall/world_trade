"""BULWARK, an original heavy armour trooper. Forward -X, up +Z, metres. Right limbs modelled, left ones mirrored by the game."""
import sys, os, json; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE+'/../kit')
from kit import *
SC[0] = .7; reset(); base_library(.9); rnd = random.Random(71); random.seed(71)
k = dict(under=(.60, .60, .58), under_m=1, under_r=.36, grime=.7, bump=.4)
material('arm', (.058, .061, .067), .42, .35, chip=.72, **k); material('arm2', (.098, .102, .110), .44, .4, chip=.74, **k); material('arm3', (.026, .027, .030), .42, .3, chip=.6, **k)
material('suit', (.014, .014, .016), .88, 0, grime=.6, bump=1.); material('web', (.028, .028, .027), .8, 0, grime=.7, bump=.8); material('glove', (.020, .020, .021), .62, 0, grime=.6, bump=.7)
material('stencil', (.50, .50, .47), .6, 0, chip=0., grime=.6); material('amber', (.62, .27, .02), .45, 0, grime=.8); material('glass', (.006, .008, .012), .06, 0, grime=.1, bump=.0)
FR = Matrix(((0, 0, -1, 0), (-1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))); BK = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))); SD = lambda s: Rx(90) if s < 0 else Rz(180) @ Rx(90); UP = Matrix.Identity(4); V = Vector
mats = lambda: rnd.choice(('arm',)*4+('arm2', 'arm2', 'arm3'))
def pl(n, t, poly, M, th=.018, mat=None, lift=0., b=.0055, both=.35, far=2., ch=.012, bev=.0035, step=0, gap=.003, pick=None):
    p = inset(poly, gap); p = cham(p, ch) if ch else p; m = mat or mats(); o = lay(n, t, p, M, th, m, step, bev, lift, .012, far, both)
    if b and o:
        q = inset(p, b*2.6); sp = [drop(t, M, x, y, far, both) for x, y in (q if len(q) < 7 else q[::2])]; bolts(n+'b', [(a+c*(th*.94+lift), c) for a, c in sp], b, rnd.choice(('steel', 'gunmetal', 'black')), 'rivet' if b < .0046 else rnd.choice(('cap', 'cap', 'cap', 'hex')))
    return o
def both_(n, t, poly, M, **kw):
    m = kw.pop('mat', None) or mats(); pl(n+'R', t, poly, M, mat=m, **kw); pl(n+'L', t, [(-x, y) for x, y in poly][::-1], M, mat=m, **kw)
def skin_(n, t, region, M, amin, th=.016, tilt=20, mat=None, b=.0045, both=.5, step=0, lift=0.):
    for i, q in enumerate(tile(region, amin, rnd, tilt)):
        if area2(ccw(q)) > amin*.2: pl(f'{n}{i}', t, q, M, th*rnd.choice((.75, 1, 1, 1.4)), mat, b=b if rnd.random() < .7 else 0, both=both, step=step, lift=lift, ch=rnd.choice((0, .01, .016)))
def frame(p, n, u):     # local z = n, local y near u
    n = V(n).normalized(); r = V(u).cross(n).normalized(); u = n.cross(r); return Matrix.Translation(V(p)) @ Matrix((r, u, n)).transposed().to_4x4()
def onto(t, M, x, y, h=0., a=0, far=2.):       # a frame sitting on the plate surface
    p, n = drop(t, M, x, y, far); return frame(p+n*h, n, M.to_3x3() @ V((0, 1, 0))) @ Rz(a)
def stencil(n, s_, size, t, M, x, y, h, a=0, mat='stencil'): text(n, s_, size, mat, onto(t, M, x, y, h, a), .0007)
def slot(n, M, L, w, d=.004, mat='dark'):      # a recessed-looking slot: dark core in a thin rim
    plate(n+'r', stadium((0, 0), L+w*.55, w*1.55), [stadium((0, 0), L, w)], d, 'arm3', M, .0009); plate(n+'d', stadium((0, 0), L*.99, w*.97), [], d*.5, mat, M, .0004)
def label(n, M, w, h, rows=4, mat='stencil'):  # tiny printed data block: bars, no words
    bm = bmesh.new()
    for i in range(rows):
        l = w*rnd.uniform(.45, 1); bm_box(bm, (l, h/rows*.42, .0006), M @ T(-(w-l)/2, h*(.5-(i+.5)/rows), 0))
    from_bm(n, bm, mat)
def strap(n, t, M, pts, w, th=.007, mat='web', h=.004, seg=10, far=2.):
    P = [V((*p, 0)) for p in pts]; S = []
    for a, b in zip(P, P[1:]): S += [a.lerp(b, i/seg) for i in range(seg)]
    S.append(P[-1]); D = [drop(t, M, p.x, p.y, far) for p in S]; C = [d[0]+d[1]*h for d in D]; R = []
    for _ in range(2): C = [C[0]]+[(C[i-1]+C[i]*2+C[i+1])/4 for i in range(1, len(C)-1)]+[C[-1]]
    for i, c in enumerate(C):
        tg = (C[min(i+1, len(C)-1)]-C[max(i-1, 0)]).normalized(); u = tg.cross(D[i][1]).normalized(); q = u.cross(tg); R.append([c+u*w/2, c+u*w/2+q*th, c-u*w/2+q*th, c-u*w/2])
    loft(n, R, mat, bevel=.0014); return C, D
def buckle(n, M, w=.05, h=.075, z=.0):         # local z out, y along the strap
    box(n+'a', (w*1.12, h, .012), M @ T(0, 0, z+.006), 'arm3', .003); box(n+'b', (w*.9, h*.42, .013), M @ T(0, h*.18, z+.016), 'arm2', .003); box(n+'c', (w*.78, h*.26, .010), M @ T(0, -h*.24, z+.015), 'gunmetal', .002)
    cyl(n+'d', M @ V((-w*.6, -h*.02, z+.016)), M @ V((w*.6, -h*.02, z+.016)), .0042, 'steel', 12, .0008); bolts(n+'e', [(M @ V((x*w*.42, y*h*.42, z+.012)), M.to_3x3() @ V((0, 0, 1))) for x in (-1, 1) for y in (-1, 1)], .0036, 'steel', 'cap'); slot(n+'s', M @ T(0, h*.18, z+.0225) @ Rz(90), h*.2, .006, .002)
def pouch(n, M, w, h, d, ribs=3):              # local z out
    box(n+'a', (w, h, d), M @ T(0, 0, d/2), 'web', min(w, d)*.22, 3); box(n+'f', (w*1.05, h*.38, d*1.06), M @ T(0, h*.34, d*.53), 'web', min(w, d)*.18, 3); box(n+'s', (w*.26, h*.62, .006), M @ T(0, h*.12, d*1.07), 'arm3', .002); box(n+'k', (w*.34, h*.13, .011), M @ T(0, -.02*h, d*1.09), 'gunmetal', .002)
    for i in range(ribs): box(f'{n}r{i}', (w*1.02, .0055, d*1.01), M @ T(0, -h*(.12+.12*i), d*.5), 'suit', .002)
def piston(n, a, b, r, f=.55, body='arm2', eye=1):
    a, b = V(a), V(b); m = a.lerp(b, f); u = (b-a).normalized(); cyl(n+'b', a, m, r, body, 24, r*.15); cyl(n+'r', m, b, r*.52, 'mirror', 16); cyl(n+'c', m-u*r*.5, m+u*r*.35, r*1.18, 'gunmetal', 24, r*.1); cyl(n+'d', a+u*r*.4, a+u*r*1.1, r*1.12, 'steel', 24, r*.1)
    if eye:
        s = u.cross(V((1, 0, 0)) if abs(u.x) < .8 else V((0, 0, 1))).normalized() if eye == 1 else V(eye).normalized()
        for i, c in enumerate((a, b)): cyl(f'{n}e{i}', c-s*r*1.15, c+s*r*1.15, r*.95, 'steel', 20, r*.12); cyl(f'{n}f{i}', c-s*r*1.35, c+s*r*1.35, r*.45, 'gunmetal', 12, r*.08)
def joint(n, c, ax, r, hw, cap=None):           # a turned pivot, bolted both ends
    c, ax = V(c), V(ax).normalized(); cyl(n+'a', c-ax*hw, c+ax*hw, r, 'gunmetal', 44, r*.07); cyl(n+'b', c-ax*hw*.72, c+ax*hw*.72, r*1.10, 'arm3', 44, r*.06); M = Matrix.Translation(c) @ aim(ax)
    for s in (1, -1):
        cyl(f'{n}c{s}', c+ax*hw*s*.98, c+ax*(hw+r*.13)*s, r*.72, 'arm2', 40, r*.06); cyl(f'{n}d{s}', c+ax*hw*s, c+ax*(hw+r*.22)*s, r*.34, 'steel', 24, r*.05); bolts(f'{n}e{s}', [(M @ V((r*.55*math.cos(rad(a)), r*.55*math.sin(rad(a)), (hw+r*.125)*s)), ax*s) for a in range(0, 360, 45)], r*.085, 'steel', 'cap')
def octa(xf, xb, w, z, cf=.35, cb=.4, wf=1.):   # chamfered ring, front face narrower by wf
    d = xb-xf; return [(xf, -w*wf*(1-cf), z), (xf+d*cf*.45, -w, z), (xb-d*cb*.4, -w, z), (xb, -w*(1-cb), z), (xb, w*(1-cb), z), (xb-d*cb*.4, w, z), (xf+d*cf*.45, w, z), (xf, w*wf*(1-cf), z)]
def limbframe(a, b, dg):
    ax = (b-a).normalized(); z = Matrix.Rotation(rad(dg), 3, ax) @ (ax.cross(V((0, 1, 0))).normalized()); y = -ax; x = y.cross(z); return Matrix.Translation(a) @ Matrix((x, y, z)).transposed().to_4x4()
def limb(n, tt, a, b_, wa, wb, fs, am, **kw):
    L = (b_-a).length
    for i, dg in enumerate(fs): skin_(f'{n}{i}', tt, [(-wa, 0), (wa, 0), (wb, -L), (-wb, -L)], limbframe(a, b_, dg), am, **kw)
def grow_o(o, c, k):
    X = Matrix.Translation(V(c)) @ Matrix.Diagonal((*k, 1)) @ Matrix.Translation(-V(c)); o.data.transform(X)
def grow(col, c, k):            # scale one finished section about a point
    for o in bpy.data.collections[col].objects: grow_o(o, c, k)
# joints, right side
NK = V((.02, 0, 1.93)); SH = V((.02, -.415, 1.765)); EL = V((.035, -.475, 1.415)); WR = V((-.015, -.480, 1.125)); GR = V((-.02, -.480, .985)); HP = V((.02, -.185, 1.085)); KN = V((-.01, -.212, .615)); AN = V((.035, -.220, .150))
zm = lambda P, a, c=1., o=0.: [(x*a, y*c+o) for x, y in P]
exec(open(HERE+'/parts.py').read())
if os.environ.get('TRIS'):
    from collections import Counter; import re as _r; dg = bpy.context.evaluated_depsgraph_get(); Cn = Counter()
    for c in bpy.data.collections:
        for o in c.objects:
            if o.type == 'MESH': e = o.evaluated_get(dg).data; e.calc_loop_triangles(); Cn[c.name+' '+_r.sub(r'[-\d.]+$', '', o.name)] += len(e.loop_triangles)
    [print('report', a, n) for a, n in Cn.most_common(34)]
