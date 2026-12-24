"""ANVIL, an original four-legged gunship. Forward -X, up +Z, metres, soles at z = 0. Gun and legs are modelled on the right (-Y)."""
import sys, os, json; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE+'/../kit')
from kit import *
SC[0] = 1.5; reset(); base_library(.8); rnd = random.Random(12); random.seed(12)
BL = (.030, .175, .32); OR = (.80, .27, .02); GY = (.235, .245, .265)
k = dict(under=(.34, .34, .34), under_m=.9, under_r=.4, grime=.65, bump=.3)
def chev(x0, w, s=.5, z0=2.62):      # a band whose apex points aft: two slanted strips
    return [[(-1, 0, -s, -x0-s*z0), (1, 0, s, x0-w+s*z0), (0, 0, 1, z0-.0005)], [(-1, 0, s, -x0+s*z0), (1, 0, -s, x0-w-s*z0), (0, 0, -1, -z0-.0005)]]
def tick(x, z, w=.055, h=.13, n=4, gap=.10, s=.5): return [[(-1, 0, -s, -(x+w/2-gap*i)-s*z), (1, 0, s, (x-w/2-gap*i)+s*z), (0, 0, 1, z-h/2), (0, 0, -1, -z-h/2)] for i in range(n)]
ZH = [(GY, [(-1, 0, -.5, 3.62-1.31), (0, 0, 1, 2.6195)], True), (GY, [(-1, 0, .5, 3.62+1.31), (0, 0, -1, -2.6205)], True)]+[(BL, p, True) for p in chev(-2.42, .50)]+[(OR, p, True) for p in tick(-3.14, 2.40, n=4)+tick(-1.72, 2.78, .05, .10, 3, .09)]
material('hblk', (.019, .021, .025), .40, 0, chip=.55, zones=ZH, **k)
ZE = [(BL, [(1, 0, 0, a), (-1, 0, 0, -b)], True) for a, b in ((.80, .92), (.98, 1.10), (1.16, 1.28))]+[(OR, p, True) for p in tick(.52, 3.05, .07, .26, 2, .13, .4)]
material('eblk', (.019, .021, .025), .42, 0, chip=.55, zones=ZE, **k)
WL = lambda a, b: [(.648, -.762, 0, a), (-.648, .762, 0, -b)]
material('wblk', (.019, .021, .025), .42, 0, chip=.6, zones=[(BL, WL(-1.24, -.98)+[(0, 1, 0, 2.62)], True), (BL, WL(-.90, -.80)+[(0, 1, 0, 2.62)], True), (GY, [(0, 1, 0, 3.62)], True)], **{**k, 'flow': 'x'})
FL_ = lambda a, b: [(.713, 0, -.70, a), (-.713, 0, .70, -b)]
material('fblk', (.019, .021, .025), .42, 0, chip=.6, zones=[(BL, FL_(-1.02, -.88), True), (BL, FL_(-.82, -.74), True), (GY, [(0, 0, 1, 4.92)], True)], **k)
material('grey', GY, .44, 0, chip=.6, **k); material('grey2', (.20, .21, .225), .46, .1, chip=.6, **k); material('blk', (.019, .021, .025), .42, 0, chip=.55, **k); material('blue', BL, .40, 0, chip=.6, **k); material('orange', OR, .45, 0, chip=.5, **k)
material('mech', (.25, .26, .28), .34, .9, grime=.8, bump=.3); material('mech2', (.095, .10, .11), .38, .85, grime=.8, bump=.3); material('copper', (.66, .33, .10), .26, 1, grime=.7); material('stencil', (.60, .61, .60), .6, 0, grime=.4); material('glass', (.30, .14, .03), .05, 0, grime=.05); material('cloth', (.03, .03, .034), .8, 0, grime=.4, bump=.8); material('bhel', BL, .16, 0, grime=.2)
I = Matrix.Identity(4); DN = Rx(180); FR = Matrix(((0, 0, -1, 0), (-1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))); BK = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
SD = lambda s: Rx(90) if s < 0 else Rz(180) @ Rx(90)
XZ = lambda s, p: [(x if s < 0 else -x, z) for x, z in p]
def frame(o, x, z): z = Vector(z).normalized(); y = z.cross(Vector(x)).normalized(); x = y.cross(z); return Matrix.Translation(Vector(o)) @ Matrix((x, y, z)).transposed().to_4x4()
def bar(n, a, b, w, h, mat, up=(0, 0, 1), bev=.012, ext=0.):
    a, b = Vector(a), Vector(b); d = (b-a).normalized(); a, b = a-d*ext, b+d*ext; return box(n, ((b-a).length, w, h), frame((a+b)/2, d, Vector(up)-d*d.dot(Vector(up))), mat, bev)
def pane(n, pts, th, mat, bev=.004):
    p = [Vector(q) for q in pts]; nn = Vector((0, 0, 0))
    for i in range(len(p)): nn += p[i].cross(p[(i+1) % len(p)])
    nn.normalize(); return loft(n, [[q-nn*th/2 for q in p], [q+nn*th/2 for q in p]], mat, bevel=bev)
MARK = [0]
def groove(t, M, pts, w=.018, lift=.03, mat='dark', far=1.5, both=.8):       # an engraved-looking line that follows the plate
    for a, b in zip(pts, pts[1:]):
        a, b = Vector(a), Vector(b); d = (b-a).normalized(); q = Vector((-d.y, d.x))*w/2; a = a-d*w*.45; b = b+d*w*.45; MARK[0] += 1
        lay(f'gv{MARK[0]}', t, [tuple(a-q), tuple(b-q), tuple(b+q), tuple(a+q)], M, .004, mat, None, .0015, lift, .004, far, both)
def scribe(t, M, p, lift, far=1.5, both=.8, w=.018):      # L shaped lines that echo the plate outline
    q = inset(p, rnd.uniform(.07, .12)); n = len(q)
    if n < 3 or area2(q) < .015: return
    i = rnd.randrange(n); a, b, c = Vector(q[i-1]), Vector(q[i]), Vector(q[(i+1) % n]); u, v = rnd.uniform(.25, .7), rnd.uniform(.15, .45); groove(t, M, [tuple(b.lerp(a, u)), tuple(b), tuple(b.lerp(c, v))], w, lift, far=far, both=both)
    if rnd.random() < .5: i = (i+2) % n; b, c = Vector(q[i]), Vector(q[(i+1) % n]); groove(t, M, [tuple(b.lerp(c, .2)), tuple(b.lerp(c, .2+rnd.uniform(.1, .3)))], w, lift, far=far, both=both)
def pan(n, t, poly, M, th=.035, mat='blk', gap=.009, ch=0., lift=0., b=.016, sc=.6, step=None, far=1.5, both=.8, bev=None, head=None):
    p = inset(ccw(poly), gap)
    if len(p) < 3 or area2(p) < .004: return
    if ch: p = cham(p, ch, None if ch > 0 else None)
    if lay(n, t, p, M, th, mat, step, bev, lift, .02, far, both) is None: return
    if b:
        q = inset(p, b*2.6); sp = []
        for i, (x, y) in enumerate(q):
            if math.dist((x, y), q[i-1]) < b*3.5: continue
            a, c = drop(t, M, x, y, far, both); sp.append((a+c*(th*.95+lift), c))
        if sp: bolts(n+'b', sp, b, rnd.choice(('steel', 'mech2', 'mech2')), head or rnd.choice(('cap', 'rivet', 'rivet')))
    if sc and rnd.random() < sc: scribe(t, M, p, lift+th, far, both)
def stud(n, t, M, x, y, r, lift, far=1.5, mat='mech'):   # ringed port, as on model kits
    p, c = drop(t, M, x, y, far, .8); m = Matrix.Translation(p+c*lift) @ aim(c) @ Ry(-90); lathe(n, [(-.01, r), (.012, r), (.016, r*.92), (.016, r*.62), (.004, r*.55), (.004, 0)], mat, 28, m, .0015)
def stencil(n, s_, size, t, M, x, y, h, mat='stencil', rot=0., far=1.5): p, q = drop(t, M, x, y, far, .8); u = M.to_3x3() @ Vector((0, 1, 0)); r = u.cross(q).normalized(); u = q.cross(r); text(n, s_, size, mat, Matrix.Translation(p+q*h) @ Matrix((r, u, q)).transposed().to_4x4() @ Rz(rot))
def oct_(x, cy, cz, hw, hh, c, s=1): return [(x, cy+a, cz+b) for a, b in ((-hw+c, hh), (hw-c, hh), (hw, hh-c), (hw, -hh+c), (hw-c, -hh), (-hw+c, -hh), (-hw, -hh+c), (-hw, hh-c))][::-1]
# ================================================================ hull
section('10_hull')
ST = [(-4.62, .27, .20, 2.60, 2.50, 2.34, 2.20, .20), (-4.10, .50, .33, 2.90, 2.66, 2.34, 2.06, .32), (-3.45, .76, .47, 3.09, 2.80, 2.36, 1.97, .44), (-2.55, .98, .63, 3.29, 2.93, 2.38, 1.90, .56), (-1.35, 1.10, .72, 3.50, 3.05, 2.42, 1.87, .64), (0, 1.08, .74, 3.52, 3.08, 2.46, 1.88, .66), (1.6, .98, .70, 3.50, 3.06, 2.50, 1.96, .62), (2.7, .78, .56, 3.36, 3.00, 2.58, 2.12, .48), (3.3, .55, .40, 3.20, 2.94, 2.64, 2.30, .34)]
def H(x):
    for a, b in zip(ST, ST[1:]):
        if a[0] <= x <= b[0]+1e-6: u = (x-a[0])/(b[0]-a[0]); return [a[i]+(b[i]-a[i])*u for i in range(1, 8)]
    return list((ST[0] if x < ST[0][0] else ST[-1])[1:])
rings = [[(x, tw, zt), (x, w, z1), (x, w, z2), (x, bw, zb), (x, -bw, zb), (x, -w, z2), (x, -w, z1), (x, -tw, zt)] for x, w, tw, zt, z1, z2, zb, bw in ST]
core = loft('core', rings, 'mech2'); t = bvh(core)
cu = loft('cut', [[(x, y, z) for y, z in ((-w, 2.52), (w, 2.52), (w, 4), (-w, 4))] for x, w in ((-3.62, .30), (-2.6, .47), (-1.42, .56))], 'dark')
m_ = core.modifiers.new('h', 'BOOLEAN'); m_.object = cu; m_.operation = 'DIFFERENCE'; m_.solver = 'EXACT'; me_ = bpy.data.meshes.new_from_object(core.evaluated_get(bpy.context.evaluated_depsgraph_get())); core.modifiers.clear(); core.data = me_; bpy.data.objects.remove(cu)
def row(lo, hi, xs, s, sk=.5, z0=2.62):      # plates between two fold lines, cut by slanted seams
    out = []
    for a, b in zip(xs, xs[1:]):
        f = lambda x0, z: x0-sk*abs(z-z0)
        pts = []
        for x0, rev in ((a, 0), (b, 1)):
            zl, zh = H(x0)[lo]+.012*(1 if lo else 1), H(x0)[hi]-.012; q = [(max(f(x0, zl), -4.6), zl), (max(f(x0, zh), -4.6), zh)]; pts += q[::-1] if rev else q
        # re-seat on the fold lines at the slanted x
        pts = [(x, min(max(z, H(x)[lo]+.012), H(x)[hi]-.012)) for x, z in pts]; out.append(pts)
    return out
for s in (1, -1):
    M = SD(s); X = lambda p: XZ(s, p); st = rnd.getstate()
    R1 = row(3, 2, [-4.35, -3.62, -2.92, -2.42, -1.62, -1.0, -.30, .55], s)        # shoulder
    for i, p in enumerate(R1): pan(f'sa{s}{i}', t, X(p), M, .045 if i in (1, 2, 4) else .034, 'hblk', b=.017, sc=.8)
    R2 = row(4, 3, [-4.35, -3.62, -2.92, -2.42, -1.75, -.95, -.1, .9, 1.9, 2.7], s)       # the side wall
    for i, p in enumerate(R2): pan(f'sb{s}{i}', t, X(p), M, (.034, .040, .030, .050, .034, .042)[i % 6], 'hblk', b=.017, sc=.8)
    R3 = row(5, 4, [-4.4, -3.75, -3.0, -2.5, -1.9, -1.15, -.3, .6, 1.5, 2.6], s)       # turn of the bilge
    for i, p in enumerate(R3): pan(f'sc{s}{i}', t, X(p), M, (.03, .042, .034, .05)[i % 4], ('hblk', 'hblk', 'hblk', 'hblk', 'grey2', 'hblk', 'blk', 'grey2', 'blk')[i], b=.017, sc=.7)
    # second layer: the two grey wedges amidships, black strakes, a cheek slab
    pan(f'g1{s}', t, X([(-2.18, 2.76), (-1.78, 3.01), (-1.38, 3.02), (-1.20, 2.76), (-1.42, 2.52), (-1.86, 2.50)]), M, .060, 'grey', lift=.045, b=.020, ch=.05, sc=1); pan(f'g2{s}', t, X([(-1.16, 2.76), (-1.34, 3.02), (-.62, 3.05), (-.42, 2.86), (-.62, 2.54), (-1.38, 2.51)]), M, .075, 'grey', lift=.045, b=.020, ch=.05, sc=1)
    for i in range(4): groove(t, M, X([(-1.02+.0*i, 2.92-.055*i), (-.80, 2.92-.055*i)]), .020, .122)
    groove(t, M, X([(-1.95, 2.78), (-1.72, 2.72), (-1.60, 2.80), (-1.44, 2.80)]), .026, .108); pan(f'gr{s}', t, X([(-1.20, 2.80), (-1.10, 2.94), (-1.06, 2.80)]), M, .012, 'orange', lift=.118, b=0, sc=0, gap=.0)
    pan(f'st{s}', t, X([(-1.55, 3.12), (-1.30, 3.44), (-.50, 3.46), (-.42, 3.20), (-.72, 3.10)]), M, .055, 'blk', lift=.036, b=.019, ch=.05, sc=1)
    pan(f'sk{s}', t, X([(-4.02, 2.12), (-3.72, 2.33), (-3.16, 2.33), (-3.30, 2.05)]), M, .03, 'grey', lift=.036, b=.014, sc=1); pan(f'sl{s}', t, X([(-2.25, 1.97), (-2.10, 2.30), (-1.25, 2.34), (-1.05, 1.98)]), M, .045, 'blk', lift=.040, b=.018, ch=.04, sc=1)
    for x, z, r in ((-2.32, 2.72, .032), (-.52, 3.12, .038), (-.25, 2.72, .046), (.10, 2.72, .046), (-1.95, 2.44, .03), (-3.42, 2.60, .028), (-.95, 3.33, .036), (-1.32, 2.18, .034), (-1.95, 2.10, .034)): stud(f'su{s}{x}', t, M, x if s < 0 else -x, z, r, .045 if abs(x+.95) > .1 and abs(x+1.32) > .1 and abs(x+1.95) > .1 else .088)
    for x, z in ((-3.45, 2.74), (-2.70, 2.98), (-4.05, 2.62), (-3.25, 2.18)): p, n = drop(t, M, x if s < 0 else -x, z, 1.5, .8); m = frame(p+n*.046, (1, 0, 0), n); box(f'lt{s}{x}', (.13, .042, .016), m, 'orange' if x == -4.05 else 'dark', .008); box(f'lt2{s}{x}', (.16, .062, .010), m, 'mech2', .006)
    vent(f'v1{s}', (lambda p, n: frame(p+n*.045, (1, 0, 0), n))(*drop(t, M, .35 if s < 0 else -.35, 2.76, 1.5, .8)), .42, .24, 6, 'mech2', 'blk', .06)
    stencil(f'n1{s}', 'A-07', .17, t, M, X([(-2.06, 0)])[0][0], 3.13, .047); stencil(f'n2{s}', 'NO STEP', .05, t, M, X([(-3.30, 0)])[0][0], 2.90, .047); stencil(f'n3{s}', 'LIFT 2T', .045, t, M, X([(-1.68, 0)])[0][0], 2.60, .108, 'dark'); stencil(f'n4{s}', '04', .12, t, M, X([(-2.78, 0)])[0][0], 2.22, .044)
# nose cap, top and belly
box('nc', (.30, .46, .17), T(-4.62, 0, 2.30), 'blk', .035); box('nc2', (.12, .36, .10), T(-4.80, 0, 2.29), 'mech2', .02); box('nct', (.40, .50, .05), T(-4.52, 0, 2.60) @ Ry(-28), 'blk', .015)
for s in (1, -1):
    cyl(f'nl{s}', (-4.80, s*.115, 2.29), (-4.88, s*.115, 2.29), .042, 'mech', 28, .005); cyl(f'nlg{s}', (-4.878, s*.115, 2.29), (-4.884, s*.115, 2.29), .030, 'glow1', 24, 0); box(f'nf{s}', (.34, .035, .20), T(-4.72, s*.245, 2.32) @ Rz(-s*8), 'blk', .012); cyl(f'nh{s}', (-4.60, s*.235, 2.42), (-4.60, s*.285, 2.42), .035, 'mech', 24, .004); bar(f'nw{s}', (-4.88, s*.15, 2.205), (-4.50, s*.17, 2.215), .05, .03, 'mech2')
ttop = lambda a, b, f=.96: [(a, -H(a)[1]*f), (b, -H(b)[1]*f), (b, H(b)[1]*f), (a, H(a)[1]*f)]
pan('t0', t, ttop(-4.58, -4.12), I, .04, 'grey', b=.016, sc=1); pan('t1', t, [(-4.11, -.32), (-3.72, -.40), (-3.72, .40), (-4.11, .32)], I, .035, 'grey', b=.015, sc=1); box('t1o', (.20, .035, .01), T(-3.92, .0, 2.985) @ Ry(-16), 'orange', .003); [box(f't1o{s}', (.13, .025, .01), T(-3.92, s*.07, 2.985) @ Ry(-16), 'orange', .003) for s in (1, -1)]
for i, (a, b) in enumerate(((-4.2, -3.2), (-3.2, -2.3), (-2.3, -1.2), (-1.2, -.1), (-.1, 1.0), (1.0, 2.2), (2.2, 3.1))): w = lambda x: H(x)[6]*.97; [pan(f'be{i}{q}', t, [(a, -y1) if 0 else (a, y0*w(a)), (b, y0*w(b)), (b, y1*w(b)), (a, y1*w(a))], DN, .035, rnd.choice(('blk', 'grey2', 'blk')), b=.016, sc=.6) for q, (y0, y1) in enumerate(((-1, 0), (0, 1)))]
# hip housings (four)
HIPS = [(-1.90, -.92, 1.95), (-1.90, .92, 1.95), (1.35, -.92, 1.98), (1.35, .92, 1.98)]
for i, (x, y, z) in enumerate(HIPS): s = 1 if y > 0 else -1; cyl(f'hh{i}', (x, s*.50, z), (x, s*.76, z), .33, 'mech2', 44, .02); cyl(f'hh2{i}', (x, s*.70, z), (x, s*.785, z), .27, 'mech', 44, .01); box(f'hhb{i}', (.86, .30, .22), T(x, s*.58, z+.12), 'blk', .04); bolts(f'hhc{i}', [((x+.30*math.cos(rad(a)), s*.762, z+.30*math.sin(rad(a))), (0, s, 0)) for a in range(200, 341, 28)], .02, 'steel', 'hex')
greeble('bg', T(-.3, 0, 1.86) @ DN, 1.5, .9, 26, rnd, .07); greeble('bg2', T(.9, 0, 1.92) @ DN, 1.0, .8, 18, rnd, .06)
# ---------------------------------------------------------------- spine behind the canopy
SP = [(-1.40, .62, .40, 3.98, 3.44), (-.95, .66, .42, 4.00, 3.46), (.1, .66, .46, 3.92, 3.46), (1.7, .60, .42, 3.84, 3.44), (2.7, .44, .28, 3.62, 3.32), (3.35, .30, .2, 3.34, 3.16)]
sp = loft('spn', [[(x, tw, zt), (x, w, zt-.20), (x, w, zb), (x, -w, zb), (x, -w, zt-.20), (x, -tw, zt)] for x, w, tw, zt, zb in SP], 'mech2'); ts = bvh(sp)
def sv(x, i):
    for a, b in zip(SP, SP[1:]):
        if a[0] <= x <= b[0]+1e-6: u = (x-a[0])/(b[0]-a[0]); return a[i]+(b[i]-a[i])*u
    return SP[-1][i]
for i, (a, b) in enumerate(((-1.38, -.72), (-.72, .02), (.02, .42), (1.40, 2.05), (2.05, 2.75), (2.75, 3.3))):
    for s in (1, -1): q = [(a, .02), (b, .02), (b, sv(b, 2)*.97), (a, sv(a, 2)*.97)]; pan(f'sp{i}{s}', ts, q if s > 0 else [(x, -y) for x, y in q][::-1], I, .035, ('grey', 'blk', 'grey2', 'blk', 'grey', 'blk')[i], b=.016, sc=.8)
for s in (1, -1):
    for i, (a, b) in enumerate(((-1.38, -.80), (-.80, -.05), (-.05, .75), (.75, 1.5), (1.5, 2.4), (2.4, 3.2))): pan(f'ss{i}{s}', ts, XZ(s, [(a, sv(a, 4)+.03), (b, sv(b, 4)+.03), (b, sv(b, 3)-.21), (a, sv(a, 3)-.21)]), SD(s), .035, ('grey', 'blk', 'blk', 'grey2', 'blk', 'blk')[i], b=.015, sc=.6); pan(f'sc{i}{s}', ts, XZ(s, [(a, sv(a, 3)-.19), (b, sv(b, 3)-.19), (b, sv(b, 3)-.015), (a, sv(a, 3)-.015)]), SD(s), .03, ('grey', 'grey', 'blk', 'blk', 'grey', 'blk')[i], b=.012, sc=.5)
    for i in range(3): lathe(f'can{s}{i}', [(0, 0), (0, .085), (.03, .095), (.12, .095), (.15, .075), (.15, .05), (.13, .045), (.13, 0)], ('mech', 'mech2')[i % 2], 32, T(-.50+.24*i, s*.24, 3.985-.012*i) @ Ry(-90), .004); lathe(f'cone{s}{i}', [(0, .06), (.02, .06), (.12, .032), (.12, 0)], 'blk', 24, T(-1.20+.17*i, s*.17, 4.025) @ Ry(-90), .003)
    hose(f'sph{s}', [(-.7, s*.60, 3.82), (-.2, s*.74, 3.66), (.4, s*.78, 3.62), (.9, s*.72, 3.55)], .035, 'rubber', 8, 9); hose(f'spi{s}', [(-.6, s*.62, 3.74), (-.1, s*.80, 3.58), (.5, s*.84, 3.54), (1.0, s*.80, 3.5)], .024, 'copper', 8, 9)
    vent(f'spv{s}', T(2.38, s*.0, 0) @ frame((0, s*(sv(2.38, 1)+.045), 3.50), (1, 0, 0), (0, s, .0)), .44, .13, 4, 'mech2', 'grey2', .05)
ring('tr0', -.10, .02, .30, .47, 'mech2', 64, .012, T(.90, 0, 3.94) @ Ry(-90) @ Rx(0)); bolts('tr0b', [((.90+.41*math.cos(rad(a)), .41*math.sin(rad(a)), 3.96), (0, 0, 1)) for a in range(0, 360, 24)], .020, 'steel', 'hex'); box('tr0p', (1.1, .92, .10), T(.90, 0, 3.86), 'blk', .03)
for s in (1, -1):       # big round pins along the turret base and a flank of small gear
    for i, (x, r_) in enumerate(((.46, .085), (.72, .105), (1.08, .105), (1.34, .085))): m = frame((x, s*.46, 3.90), (0, s, 0), (0, 0, 1)); lathe(f'pn{s}{i}', [(-.12, r_), (.05, r_), (.07, r_*.88), (.07, r_*.62), (.02, r_*.55), (.02, 0)], ('mech', 'grey')[i % 2], 36, m, .004); lathe(f'pm{s}{i}', [(.02, r_*.34), (.055, r_*.30), (.055, 0)], 'mech2', 24, m, .002)
    greeble(f'gsp{s}', frame((1.95, s*.72, 3.30), (1, 0, 0), (0, s*.75, .66)), .9, .26, 12, rnd, .06); box(f'ant{s}', (.16, .05, .05), T(2.45, s*.16, 3.72), 'mech2', .012); cyl(f'an2{s}', (2.45, s*.16, 3.72), (2.62, s*.16, 4.22 if s > 0 else 4.02), .012, 'steel', 12, 0, .005)
# ---------------------------------------------------------------- engine blocks
CY, CZ_, HW, HH, CC = 1.74, 2.96, .60, .62, .28
for s in (1, -1):
    cy = s*CY; q = [(3.42, .50, .52, .24), (2.9, HW, HH, CC), (.10, HW, HH, CC), (-.32, .57, .60, .28)]; rg = [oct_(x, cy, CZ_, a, b, c) for x, a, b, c in q]
    e = loft(f'en{s}', rg+[oct_(-.36, cy, CZ_, .50, .53, .24), oct_(-.18, cy, CZ_, .44, .47, .22), oct_(.42, cy, CZ_, .42, .45, .21)], 'mech2'); te = bvh(e)
    O = oct_(0, 0, 0, HW, HH, CC)
    for f in range(8):
        a, b = Vector(O[f]), Vector(O[(f+1) % 8]); c = (a+b)/2; n = Vector((0, c.y, c.z)).normalized(); L = (b-a).length/2; e_ = (b-a).normalized()
        n = Vector((0, -e_.z, e_.y)); n = n if n.dot(c) > 0 else -n
        if n.y*s < -.9: continue                       # inner wall
        M = frame((0, cy+c.y, CZ_+c.z), (1, 0, 0), n); big = L > .22; cuts = (-.30, .28, .70, 1.38, 2.05, 2.88) if big else (-.30, .10, .70, 1.38, 1.75, 2.88)
        for i, (x0, x1) in enumerate(zip(cuts, cuts[1:])):
            y = L-.006; pan(f'ep{s}{f}{i}', te, [(x0, -y), (x1, -y), (x1, y), (x0, y)], M, .055 if i == 2 else (.038 if i % 2 else .046), 'eblk', b=.017, sc=.75 if big else .25, far=.4)
        if big and abs(n.y) > .9:       # outer face: raised slab, ports, a stencil
            pan(f'es{s}', te, [(1.52, -.22), (1.62, .20), (2.60, .20), (2.76, .0), (2.60, -.22)], M, .05, 'eblk', lift=.045, b=.018, ch=.04, sc=1, far=.4); pan(f'es2{s}', te, [(-.20, -.24), (-.14, .22), (.16, .22), (.20, -.24)], M, .035, 'grey2', lift=.045, b=.015, ch=.05, sc=1, far=.4); stencil(f'et{s}', 'KEEP CLEAR', .06, te, M, 1.98, .12 if s < 0 else -.12, .097, rot=0 if n.y < 0 else 180)
            [stud(f'esu{s}{j}', te, M, x, y, r, .05, .4) for j, (x, y, r) in enumerate(((.42, -.24, .04), (.42, .22, .03), (2.78, .22, .04), (1.45, -.27, .035)))]
        if big and n.z > .9: vent(f'ev{s}', M @ T(1.72, 0, .045), .56, .34, 7, 'mech2', 'grey2', .06); pan(f'ew{s}', te, [(-.2, -.18), (.22, -.24), (.22, .24), (-.2, .18)], M, .035, 'grey', lift=.045, b=.015, ch=.04, sc=1, far=.4)
        if big and n.z < -.9: greeble(f'eg{s}', M @ T(1.2, 0, .04), 1.8, .5, 20, rnd, .06)
        for x in (.70, 1.38): box(f'er{s}{f}{x}', (.05, L*2, .02), M @ T(x, 0, .012), 'dark', .004)
    # intake machinery
    box(f'ib{s}', (.05, .80, .82), T(.38, cy, CZ_), 'dark', .01)
    for i, z in enumerate((.27, .02, -.23)):
        for d in (-.18, .10): lathe(f'im{s}{i}{d}', [(.40, .07), (.05, .07), (.03, .09), (-.03, .09), (-.05, .065), (-.16, .055), (-.17, .03), (-.10, .025), (-.10, 0)], ('copper', 'mech')[(i+(d > 0)) % 2], 28, T(.05+(.06 if d > 0 else 0), cy+d*s, CZ_+z), .003)
        cyl(f'ic{s}{i}', (.06, cy-.36, CZ_+z-.1), (.06, cy+.36, CZ_+z-.1), .022, 'copper', 16, .002)
    for y in (-.32, -.02, .30): box(f'iv{s}{y}', (.05, .028, .86), T(.22, cy+y, CZ_), 'mech2', .006)
    # nozzle: collar, bands, petals
    N = T(0, cy, CZ_); lathe(f'nz{s}', [(3.36, .40), (3.36, .53), (3.44, .55), (3.60, .55), (3.62, .52), (3.66, .52), (3.68, .56), (3.86, .56), (3.88, .52), (3.92, .52), (3.94, .545), (4.02, .54), (4.02, .47), (3.6, .46)], 'mech', 72, N, .005)
    for i in range(18): a = 20*i; box(f'np{s}{i}', (.44, .155, .034), N @ at(4.20, .495, a) @ Ry(5.5), ('mech', 'mech2')[i % 2], .008); box(f'nq{s}{i}', (.16, .05, .025), N @ at(3.77, .565, a+10), 'mech2', .006)
    lathe(f'ni{s}', [(4.40, .455), (3.95, .43), (3.72, .30)], 'burnt' if 0 else 'mech2', 64, N); lathe(f'nc{s}', [(4.12, 0), (4.02, .08), (3.80, .17), (3.72, .18)], 'mech2', 48, N); lathe(f'ng{s}', [(3.735, .16), (3.735, .33)], 'glow2', 48, N); ring(f'nr{s}', 4.34, 4.40, .452, .485, 'copper', 72, .004, N)
    for i in range(12): cyl(f'nv{s}{i}', N @ polar(3.78, .16, 30*i), N @ polar(3.80, .40, 30*i+9), .012, 'mech', 10, .001)
    # pylon to the hull
    box(f'py{s}', (2.3, .34, .62), T(1.45, s*1.08, 2.95), 'mech2', .03); [hose(f'pyh{s}{i}', [(.32, s*(.98), 3.12-.12*i), (.12, s*1.12, 3.10-.13*i), (.24, s*1.22, 3.06-.13*i)], .028, ('rubber', 'copper')[i % 2], 6, 9) for i in range(4)]
# ---------------------------------------------------------------- wings and fins
def slab(n, P, d, th, mat):      # a planform (4 or more 3D points) as a sharp-edged slab, thickest in the middle
    P = [Vector(p) for p in P]; d = Vector(d).normalized(); c = sum(P, Vector())/len(P); q = [p.lerp(c, .16) for p in P]; return loft(n, [[p+d*th/2 for p in q], [p+d*.012 for p in P], [p-d*.012 for p in P], [p-d*th/2 for p in q]], mat)
for s in (1, -1):
    WP = [(.55, 2.26, 2.72), (2.62, 4.02, 2.30), (3.55, 4.02, 2.30), (3.30, 2.26, 2.72)]; dr = math.atan2(.42, 1.76); nn = (0, s*math.sin(dr), math.cos(dr)); w = slab(f'w{s}', [(x, s*y, z) for x, y, z in WP], nn, .20, 'blk'); tw_ = bvh(w)
    LEx = lambda y: .55+(y-2.26)*1.176; TEx = lambda y: 3.30+(y-2.26)*.142
    for side, M in ((1, I), (-1, DN)):
        ys = [2.36, 2.82, 3.36, 3.80]; f = lambda p: [(x, y*s*(1 if side > 0 else -1)) for x, y in p]
        for i, (a, b) in enumerate(zip(ys, ys[1:])):
            cut = [0, .30, .66, 1] if i < 2 else [0, .42, 1]; g = lambda y, u: LEx(y)+.24+(TEx(y)-LEx(y)-.38)*u
            for j, (u, v) in enumerate(zip(cut, cut[1:])): pan(f'wp{s}{side}{i}{j}', tw_, f([(g(a, u), a), (g(a, v), a), (g(b, v), b), (g(b, u), b)]), M, .030 if (i+j) % 2 else .040, 'wblk', b=.014, sc=.8, far=4)
        if side > 0: pan(f'wx{s}', tw_, f([(1.55, 2.36), (2.55, 2.36), (2.75, 2.75), (1.95, 2.75)]), M, .05, 'blk', lift=.04, b=.018, ch=.05, sc=1, far=4); [groove(tw_, M, f([(2.0+.08*i, 2.44), (2.16+.08*i, 2.64)]), .026, .092, far=4) for i in range(5)]
    box(f'wr{s}', (2.7, .16, .22), T(1.95, s*2.30, 2.72) @ Rx(-s*13), 'blk', .03); bar(f'wt{s}', (2.55, s*4.03, 2.30), (3.75, s*4.03, 2.30), .06, .10, 'grey', bev=.015); cyl(f'wl{s}', (2.50, s*4.03, 2.30), (2.56, s*4.03, 2.30), .03, 'glow1', 16)
    [cyl(f'wh{s}{i}', (x, s*2.30, 2.86), (x+.22, s*2.30, 2.86), .045, 'mech', 20, .004) for i, x in enumerate((1.1, 1.7, 2.3))]
    # fin, raked back and leaning out
    FP = [(1.75, 1.62, 3.55), (3.45, 2.12, 5.28), (4.12, 2.12, 5.28), (3.30, 1.62, 3.55)]; ln = math.atan2(.5, 1.73); nf = (0, s*math.cos(ln), -math.sin(ln)); w = slab(f'f{s}', [(x, s*y, z) for x, y, z in FP], nf, .17, 'mech2'); tf = bvh(w)
    lx = lambda z: 1.75+(z-3.55)*.983; tx = lambda z: 3.30+(z-3.55)*.474
    for side in (1, -1):
        M = SD(side*s); zs = [3.62, 4.12, 4.92, 5.24]
        for i, (a, b) in enumerate(zip(zs, zs[1:])):
            cut = [0, .40, 1] if i < 2 else [0, 1]; g = lambda z, u: lx(z)+.03+(tx(z)-lx(z)-.06)*u
            for j, (u, v) in enumerate(zip(cut, cut[1:])): pan(f'fp{s}{side}{i}{j}', tf, XZ(side*s, [(g(a, u), a), (g(a, v), a), (g(b, v), b), (g(b, u), b)]), M, .034, 'fblk', b=.014 if i < 2 else 0, sc=.8 if i < 2 else 0, far=3)
        for q in range(3): groove(tf, M, XZ(side*s, [(lx(5.0)+.16+.20*q, 5.0), (lx(5.18)+.14+.20*q, 5.18)]), .030, .036, far=3)
    bar(f'fr{s}', (1.70, s*1.60, 3.58), (3.45, s*1.60, 3.58), .26, .14, 'blk', bev=.03); bolts(f'frb{s}', [((1.85+.2*i, s*1.70, 3.65), (0, 0, 1)) for i in range(8)], .018, 'steel', 'hex'); cyl(f'ft{s}', (4.05, s*2.12, 5.28), (4.16, s*2.12, 5.28), .025, 'glow3', 14)
# ---------------------------------------------------------------- canopy
A = lambda s: Vector((-3.72, s*.40, 3.06)); B0 = lambda s: Vector((-2.56, s*.63, 3.33)); B1 = lambda s: Vector((-2.36, s*.40, 3.96)); C0 = lambda s: Vector((-1.40, s*.72, 3.52)); C1 = lambda s: Vector((-1.40, s*.42, 4.02))
for s in (1, -1):
    up = (0, s*.8, .6); bar(f'k1{s}', A(s), B1(s), .085, .075, 'grey', up, .014, .03); bar(f'k2{s}', B0(s), B1(s), .12, .08, 'grey', up, .016, .03); bar(f'k3{s}', A(s), B0(s), .10, .085, 'grey', up, .014, .03); bar(f'k4{s}', B0(s), C0(s), .10, .085, 'grey', up, .014, .03); bar(f'k5{s}', B1(s), C1(s), .085, .075, 'grey', up, .014, .03); bar(f'k6{s}', C0(s), C1(s), .16, .09, 'grey', up, .016, .04)
    for a, b, n in ((A(s), B0(s), 6), (B0(s), C0(s), 6), (B0(s), B1(s), 3), (C0(s), C1(s), 3), (B1(s), C1(s), 5), (A(s), B1(s), 6)): d = (b-a).normalized(); u = (Vector(up)-d*d.dot(Vector(up))).normalized(); bolts(f'kb{s}{n}{a.x:.1f}{b.z:.1f}', [(a.lerp(b, (i+.5)/n)+u*.042, u) for i in range(n)], .013, 'mech2', 'cap')
bar('k7', B1(1), B1(-1), .10, .08, 'grey', (-.3, 0, 1), .014, .03); bar('k8', C1(1), C1(-1), .12, .09, 'grey', (0, 0, 1), .014, .03); bar('k9', A(1), A(-1), .10, .08, 'grey', (-.4, 0, 1), .014, .03)
# inside: tub, dash, seat, a pilot
box('cf', (2.1, .9, .04), T(-2.5, 0, 2.55), 'dark', .01); box('db', (.30, .70, .24), T(-3.05, 0, 3.05) @ Ry(20), 'blk', .03); [box(f'ds{i}', (.01, .15, .11), T(-2.90, -.21+.21*i, 3.09) @ Ry(20), 'glow1' if i == 1 else 'mech2', .004) for i in range(3)]
for s in (1, -1): box(f'cs{s}', (1.1, .13, .30), T(-2.30, s*.40, 2.95), 'mech2', .02); [cyl(f'cb{s}{i}', (-2.7+.12*i, s*.40, 3.10), (-2.7+.12*i, s*.40, 3.13), .018, ('orange', 'steel')[i % 2], 12) for i in range(8)]
box('sb', (.14, .46, .86), T(-1.72, 0, 3.22) @ Ry(12), 'cloth', .05, 3); box('ss', (.50, .44, .14), T(-2.02, 0, 2.86) @ Ry(-6), 'cloth', .05, 3); box('sh', (.12, .28, .20), T(-1.62, 0, 3.72) @ Ry(12), 'blk', .04, 3)
pf = Field((-2.7, -.4, 2.75), (-1.5, .4, 3.75), .032); pf.add(pf.cone((-1.90, 0, 2.98), (-1.82, 0, 3.32), .14, .155)); [(pf.add(pf.cone((-1.84, s*.17, 3.36), (-1.95, s*.27, 3.12), .065, .055), .04), pf.add(pf.cone((-1.95, s*.27, 3.12), (-2.28, s*.20, 3.08), .055, .042), .02), pf.add(pf.cone((-1.95, s*.10, 2.95), (-2.38, s*.13, 3.02), .085, .07), .04)) for s in (1, -1)]; pf.mesh('pil', 'cloth', tris=2500)
hf = Field((-2.1, -.2, 3.4), (-1.6, .2, 3.85), .022); hf.add(hf.ell((-1.87, 0, 3.60), (.15, .118, .145))); hf.mesh('pilh', 'bhel', tris=1600)
# ================================================================ guns
def barrel(n, x0, x1, y, z, r, mount='mech', tip='copper', br=1.):       # breech at x0, muzzle at x1 < x0
    L = x0-x1; M = T(x0, y, z) @ Rz(180); P = lambda u: L*u
    lathe(n+'a', [(0, 0), (0, r*1.5), (.03, r*1.7), (P(.07), r*1.7), (P(.08), r*1.45), (P(.10), r*1.45), (P(.11), r*1.75), (P(.30), r*1.75), (P(.315), r*1.45), (P(.335), r*1.45), (P(.34), r*1.6), (P(.46), r*1.5), (P(.47), r*1.15), (P(.49), r*1.15), (P(.495), r*1.35), (P(.52), r*1.35), (P(.53), r*.9)], mount, 40, M, .004)
    lathe(n+'b', [(P(.50), r*.85), (P(.86), r*.80), (P(.862), r*1.1), (P(.90), r*1.1), (P(.902), r*.95), (P(.94), r*.95)], 'steel', 36, M, .002); lathe(n+'c', [(P(.93), r*.98), (P(.95), r*1.0), (P(1.), r*.22), (P(1.), 0)], tip, 36, M, .002)
    ring(n+'d', P(.525), P(.55), r*.8, r*1.12, 'copper', 36, .003, M)
    for i in range(6): box(f'{n}e{i}', (P(.13), r*.42, r*.30), M @ at(P(.205), r*1.8, 60*i), 'mech2', r*.08)
    for i in range(4): box(f'{n}f{i}', (P(.05), r*1.1, r*.5), M @ at(P(.835), r*1.05, 90*i+45), 'mech', r*.12); bolts(f'{n}g{i}', [((M @ at(P(.835), r*1.3, 90*i+45)) @ Vector((q*P(.012), 0, 0)), (M @ at(0, 1, 90*i+45)).to_3x3() @ Vector((0, 0, 1))) for q in (-1, 1)], r*.17, 'mech2', 'cap')
    for i in range(3): bolts(f'{n}h{i}', [(M @ polar(P(.40), r*1.55, 120*i+a), M.to_3x3() @ polar(0, 1, 120*i+a)) for a in (0, 40, 80)], r*.2, 'mech2', 'cap')
    box(n+'i', (P(.11), r*1.0, r*.4), M @ at(P(.40), r*1.62, 90), 'grey', r*.12)
section('20_turret'); TX = .90; TZ = 4.02; ZB = 4.72
cyl('tb', (TX, 0, TZ-.04), (TX, 0, TZ+.10), .36, 'mech', 56, .015); cyl('tb2', (TX, 0, TZ+.10), (TX, 0, TZ+.24), .27, 'mech2', 48, .012); box('tb3', (.72, .62, .12), T(TX+.05, 0, TZ+.27), 'grey', .035); bolts('tbb', [((TX+.315*math.cos(rad(a)), .315*math.sin(rad(a)), TZ+.10), (0, 0, 1)) for a in range(0, 360, 30)], .018, 'steel', 'hex')
hexo = lambda r, cx=0, cy=0, sx=1.: [(cx+sx*r*math.cos(rad(a)), cy+r*math.sin(rad(a))) for a in (22, 68, 112, 158, 202, 248, 292, 338)]
tc = loft('tcore', [[(x, y, z) for x, z in [(TX+.10+a*1.12, ZB+b*.92) for a, b in hexo(.42)]] for y in (-.40, .40)], 'mech2'); tt = bvh(tc)
for s in (1, -1):
    M = frame((TX+.10, s*.40, ZB), (1, 0, 0), (0, s, 0)); g = 1 if s < 0 else -1; Y_ = lambda p: [(x, y*g) for x, y in p]
    plate(f'tp{s}', cham(hexo(.44, 0, 0, 1.12), .03), [circle_pts(.10, 20)], .06, 'grey', M @ T(0, 0, .035), .010); plate(f'tp2{s}', Y_([(-.36, -.10), (-.18, -.28), (.10, -.28), (.10, -.14), (-.20, -.10)]), [], .035, 'grey2', M @ T(0, 0, .08), .006); plate(f'tp3{s}', Y_([(-.30, .30), (-.36, .06), (-.16, .10), (.14, .16), (.20, .30)]), [], .035, 'grey', M @ T(0, 0, .08), .006)
    lathe(f'tj{s}', [(0, .15), (.05, .15), (.07, .13), (.07, .10), (.035, .09), (.035, .05), (.075, .045), (.075, 0)], 'mech', 40, M @ T(0, 0, .04) @ Ry(-90), .004); ring(f'tj2{s}', .02, .055, .152, .185, 'mech2', 40, .004, M @ T(0, 0, .04) @ Ry(-90)); bolts(f'tpb{s}', [(M @ Vector((x*.86, y*.86, .066)), M.to_3x3() @ Vector((0, 0, 1))) for x, y in hexo(.42, 0, 0, 1.1)], .020, 'mech2', 'hex')
    box(f'ty{s}', (.34, .10, .56), T(TX+.06, s*.30, TZ+.46), 'grey2', .03); cyl(f'tq{s}', (TX-.30, s*.22, TZ+.34), (TX-.30, s*.40, TZ+.34), .10, 'mech', 32, .008); cyl(f'tq2{s}', (TX+.38, s*.22, TZ+.32), (TX+.38, s*.40, TZ+.32), .085, 'mech', 32, .008); stud(f'tst{s}', tt, SD(s), (TX+.38)*(1 if s < 0 else -1), ZB+.22, .04, .07); a, b = Vector((TX-.30, s*.31, TZ+.34)), Vector((TX-.62, s*.26, ZB-.10)); cyl(f'tr{s}', a, a.lerp(b, .6), .045, 'mech2', 24, .004); cyl(f'tr2{s}', a.lerp(b, .5), b, .026, 'mirror', 18)
    barrel(f'tg{s}', TX-.12, TX-4.05, 0, ZB+.02+s*.185, .102)
    lathe(f'tx{s}', [(0, .05), (0, .15), (.05, .165), (.30, .165), (.34, .13), (.34, .06), (.30, .05)], 'mech', 40, T(TX+.52, 0, ZB+.02+s*.185), .005); [box(f'txf{s}{i}', (.22, .02, .03), T(TX+.70, 0, ZB+.02+s*.185) @ at(0, .17, 36*i), 'mech2', .004) for i in range(10)]
    hose(f'th{s}', [(TX+.60, s*.10, ZB+.20), (TX+.2, s*.12, ZB+.46), (TX-.35, s*.24, ZB+.30), (TX-.62, s*.15, ZB+.12)], .024, 'rubber', 8, 9)
for i, (a, b, m) in enumerate(((-.36, -.05, 'grey'), (-.03, .22, 'mech'), (.24, .46, 'grey2'))): box(f'tt{i}', (b-a-.02, .52, .05), T(TX+.10+(a+b)/2, 0, ZB+.42-.03*(i == 2)), m, .015); bolts(f'ttb{i}', [((TX+.10+x, y, ZB+.445-.03*(i == 2)), (0, 0, 1)) for x in (a+.05, b-.05) for y in (-.21, .21)], .016, 'mech2', 'cap')
cyl('tsc', (TX-.48, 0, ZB+.38), (TX+.05, 0, ZB+.38), .07, 'mech2', 32, .008); cyl('tsl', (TX-.50, 0, ZB+.38), (TX-.47, 0, ZB+.38), .055, 'glow3', 28); box('tbx', (.55, .16, .28), T(TX-.55, 0, ZB-.02), 'mech2', .03); greeble('tgr', frame((TX+.62, 0, ZB), (0, 1, 0), (1, 0, 0)), .5, .5, 16, rnd, .05)
section('30_gun'); GP = (-.55, -1.15, 2.30); GUN = ((-1.34, 2.44), (-1.60, 2.10))
cyl('gp', (-.55, -.95, 2.30), (-.55, -1.28, 2.30), .20, 'mech2', 44, .012); plate('gm', cham([(-.52, -.26), (.42, -.26), (.55, .02), (.40, .28), (-.36, .28), (-.58, .04)], .06), [stadium((.30, .02), .22, .08, 90)], .10, 'grey', frame((-.55, -1.33, 2.28), (1, 0, 0), (0, -1, 0)), .014); plate('gm2', cham([(-.40, -.20), (.26, -.20), (.34, .02), (.22, .20), (-.26, .20), (-.42, 0)], .05), [], .05, 'mech2', frame((-.55, -1.41, 2.28), (1, 0, 0), (0, -1, 0)), .010)
for i, (y, z) in enumerate(GUN):
    barrel(f'gb{i}', .12, -2.95, y, z, .088); loft(f'gh{i}', [[(x, y+a*q, z+b*q) for a, b in hexo(.19)] for x, q in ((.18, .7), (.10, 1), (-.32, 1), (-.40, .82))], 'grey', bevel=.012); lathe(f'gk{i}', [(0, .11), (.03, .11), (.05, .09), (.05, .05), (.02, .045), (.02, 0)], 'mech', 32, frame((-.12, y-.172, z), (0, -1, 0), (0, 0, 1)), .003); bolts(f'gkb{i}', [((x, y-.178, z+q), (0, -1, 0)) for x in (-.28, .05) for q in (-.05, .05)], .015, 'mech2', 'hex')
box('gt', (1.0, .13, .06), T(-.62, -1.34, 2.66), 'mech', .014); [box(f'gt{i}', (.06, .15, .05), T(-1.05+.17*i, -1.34, 2.69), 'mech2', .008) for i in range(6)]; [box(f'gc{x}', (.16, .20, .30), T(x, -1.47, 2.27) @ Rx(37), 'mech', .025) for x in (-1.02, -.62)]; hose('gha', [(.10, -1.25, 2.36), (.30, -1.15, 2.42), (.10, -1.05, 2.50), (-.2, -1.05, 2.48)], .03, 'rubber', 8, 9); hose('ghb', [(.14, -1.5, 2.1), (.36, -1.35, 2.15), (.2, -1.1, 2.3)], .024, 'copper', 8, 9)
section('35_chin'); CP = (-3.38, 0, 1.92)
cyl('cp0', (-3.38, 0, 2.02), (-3.38, 0, 1.86), .26, 'mech2', 48, .012); cyl('cp1', (-3.38, 0, 1.88), (-3.38, 0, 1.80), .21, 'orange', 48, .010); box('cpb', (.62, .34, .30), T(-3.42, 0, 1.66), 'mech2', .04)
for s in (1, -1):
    M = frame((-3.42, s*.24, 1.62), (1, 0, 0), (0, s, 0)); g = 1 if s < 0 else -1; plate(f'cq{s}', cham([(x, y*g) for x, y in [(-.52, -.20), (.10, -.26), (.40, -.02), (.40, .20), (.05, .24), (-.40, .06)]], .06), [circle_pts(.09, 18, (.12, .0))], .09, 'grey', M, .012); lathe(f'cr{s}', [(0, .16), (.04, .16), (.06, .14), (.06, .095), (.02, .09), (.02, 0)], 'mech', 40, M @ T(.12, 0, .04) @ Ry(-90), .004); lathe(f'cr2{s}', [(0, .085), (.035, .085), (.045, .07), (.045, 0)], 'mech2', 32, M @ T(-.34, -.06*g, .04) @ Ry(-90), .003); bolts(f'crb{s}', [(M @ Vector((x, y*g, .046)), (0, s, 0)) for x, y in ((-.42, -.14), (.02, -.19), (.33, .0), (.33, .15), (.02, .18))], .017, 'mech2', 'hex')
    barrel(f'cg{s}', -3.52, -5.55, s*.155, 1.56, .070)
hose('cha', [(-3.2, .12, 1.6), (-2.98, .15, 1.72), (-3.05, .1, 1.95)], .024, 'rubber', 8, 9); hose('chb', [(-3.2, -.12, 1.6), (-2.98, -.15, 1.72), (-3.05, -.1, 1.95)], .024, 'copper', 8, 9)
# ================================================================ legs, front right
HP = Vector(HIPS[0]); KN = Vector((-2.36, -1.14, 1.16)); AN = Vector((-2.14, -1.20, .34)); YY = Vector((0, 1, 0))
def basis(a, b): d = (b-a).normalized(); n = (-YY+d*d.dot(YY)).normalized(); return frame(a, d, n), (b-a).length      # X down the limb, Z outboard
def link(n, a, b, ra, rb, th, off, mat, holes=(), ch=.05, w=.75):
    M, L = basis(a, b); q = [(ra*math.cos(rad(t)), ra*math.sin(rad(t))) for t in range(250, 109, -28)][::-1]; e = [(L+rb*math.cos(rad(t)), rb*math.sin(rad(t))) for t in range(-70, 71, 28)]; mid = [(L*.5, (ra+rb)/2*w)]; q = [(ra*math.cos(rad(t)), ra*math.sin(rad(t))) for t in (110, 145, 180, 215, 250)]
    return plate(n, q+[(L*.32, -min(ra, rb)*w), (L*.68, -min(ra, rb)*w)]+[(L+rb*math.cos(rad(t)), rb*math.sin(rad(t))) for t in (-70, -35, 0, 35, 70)]+[(L*.68, min(ra, rb)*w), (L*.32, min(ra, rb)*w)], list(holes), th, mat, M @ T(0, 0, off), min(.012, th*.25))
def hub(n, p, ax, r, h, mat='mech', cap='mech2'):     # round joint with an octagonal inset, on both faces
    ax = Vector(ax).normalized(); cyl(n, p-ax*h/2, p+ax*h/2, r, cap, 48, .012)
    for s in (1, -1): M = Matrix.Translation(p+ax*s*h/2) @ aim(ax*s) @ Ry(-90); lathe(f'{n}{s}', [(-.01, r*.96), (.025, r*.96), (.04, r*.86), (.04, r*.60), (.012, r*.55), (.012, r*.34), (.045, r*.30), (.045, 0)], mat, 8 if r > 5 else 40, M, .005); bolts(f'{n}b{s}', [(M @ polar(.040, r*.73, 45*i), M.to_3x3() @ Vector((1, 0, 0))) for i in range(8)], r*.075, 'mech2', 'cap')
section('40_legu'); M, L = basis(HP, KN); ax = M.to_3x3() @ Vector((0, 0, 1))
hub('hp', HP+Vector((0, -.02, 0)), ax, .31, .40); link('u1', HP, KN, .27, .22, .07, .20, 'grey', [stadium((L*.5, 0), L*.32, .10)]); link('u2', HP, KN, .27, .22, .07, -.16, 'grey2', [stadium((L*.5, 0), L*.32, .10)]); box('ub', (L*.66, .30, .30), M @ T(L*.5, 0, .02), 'mech2', .04); hub('kn0', KN, ax, .13, .60, 'mech', 'mech2')
for s in (1, -1): a, b = M @ Vector((L*.10, s*.23, .02)), M @ Vector((L*.88, s*.21, .02)); cyl(f'up{s}', a, a.lerp(b, .58), .058, 'mech', 28, .006); cyl(f'uq{s}', a.lerp(b, .5), b, .034, 'mirror', 20); cyl(f'ur{s}', a.lerp(b, .55), a.lerp(b, .60), .068, 'copper', 28, .004); [cyl(f'us{s}{q}', M @ Vector((L*u, s*.22, -.08)), M @ Vector((L*u, s*.22, .12)), .055, 'mech2', 24, .005) for q, u in enumerate((.09, .89))]
plate('ua', cham([(L*.22, -.15), (L*.80, -.12), (L*.86, .02), (L*.76, .15), (L*.24, .16), (L*.14, .02)], .04), [], .05, 'blk', M @ T(0, 0, .265), .010); plate('ua2', cham([(L*.32, -.08), (L*.66, -.07), (L*.70, .05), (L*.34, .08)], .03), [], .03, 'blue', M @ T(0, 0, .305), .006); bolts('uab', [(M @ Vector((L*x, y, .292)), ax) for x, y in ((.25, -.115), (.77, -.09), (.74, .11), (.26, .12))], .017, 'steel', 'hex'); hose('uh', [M @ Vector((0, .20, -.05)), M @ Vector((L*.4, .34, -.02)), M @ Vector((L*.95, .24, -.05))], .024, 'rubber', 8, 9)
section('41_legl'); M, L = basis(KN, AN); ax = M.to_3x3() @ Vector((0, 0, 1))
hub('kn', KN, ax, .285, .30); link('l1', KN, AN, .23, .20, .06, .155, 'grey', [stadium((L*.52, 0), L*.30, .09)]); link('l2', KN, AN, .23, .20, .06, -.155, 'grey2', [stadium((L*.52, 0), L*.30, .09)]); box('lb', (L*.70, .26, .24), M @ T(L*.52, 0, 0), 'mech2', .04); hub('an', AN, YY, .235, .46)
plate('la', cham([(L*.24, -.14), (L*.74, -.15), (L*.84, .0), (L*.72, .15), (L*.26, .14), (L*.18, 0)], .04), [], .05, 'blk', M @ T(0, 0, .21), .010); plate('la2', cham([(L*.34, -.07), (L*.64, -.08), (L*.68, .07), (L*.36, .06)], .025), [], .03, 'grey', M @ T(0, 0, .25), .006); bolts('lab', [(M @ Vector((L*x, y, .237)), ax) for x, y in ((.27, -.10), (.72, -.11), (.70, .11), (.28, .10))], .017, 'steel', 'hex')
for s in (1, -1): a, b = M @ Vector((L*.12, s*.20, 0)), M @ Vector((L*.90, s*.20, 0)); cyl(f'lp{s}', a, a.lerp(b, .55), .050, 'mech', 28, .006); cyl(f'lq{s}', a.lerp(b, .5), b, .030, 'mirror', 20); cyl(f'lr{s}', a.lerp(b, .52), a.lerp(b, .57), .060, 'copper', 28, .004)
FC = Vector((AN.x, AN.y, 0)); cyl('fo', FC+Vector((0, 0, .10)), FC+Vector((0, 0, .22)), .25, 'mech2', 44, .015); box('fo2', (.44, .30, .16), Matrix.Translation(FC+Vector((0, 0, .22))), 'mech', .035); [box(f'foy{s}', (.26, .06, .30), Matrix.Translation(FC+Vector((0, s*.235, .27))), 'grey', .025) for s in (1, -1)]
for i, a in enumerate((180-34, 180+34, 180, 30, -30)):      # claws
    l = (.60, .60, .66, .50, .50)[i]; M = Matrix.Translation(FC) @ Rz(a); y = .085; loft(f'c1{i}', [[(x, q*y*w, z) for q, z in ((-1, z0), (1, z0), (1, z1-.025), (.72, z1), (-.72, z1), (-1, z1-.025))] for x, w, z0, z1 in ((.14, 1, .06, .22), (l*.62, 1.05, .035, .185))], 'grey', M=M, bevel=.010); cyl(f'c2{i}', M @ Vector((l*.66, -.098, .10)), M @ Vector((l*.66, .098, .10)), .062, 'mech', 28, .006)
    loft(f'c3{i}', [[(x, q*y*w, z) for q, z in ((-1, z0), (1, z0), (1, z1-.02), (.66, z1), (-.66, z1), (-1, z1-.02))] for x, w, z0, z1 in ((l*.68, 1.0, .0, .165), (l*.95, .92, .0, .115), (l*1.12, .62, .0, .04))], 'mech2', M=M, bevel=.008); box(f'c4{i}', (l*.30, .09, .025), M @ T(l*.42, 0, .212) @ Ry(3), 'blk', .008); bolts(f'c5{i}', [(M @ Vector((l*x, 0, .222)), (0, 0, 1)) for x in (.32, .52)], .013, 'steel', 'cap'); a_, b_ = M @ Vector((.12, 0, .30)), M @ Vector((l*.62, 0, .17)); cyl(f'c6{i}', a_, a_.lerp(b_, .6), .028, 'mech2', 18, .003); cyl(f'c7{i}', a_.lerp(b_, .5), b_, .017, 'mirror', 14)
# ================================================================ glass
section('90_glass'); q = .02
for s in (1, -1): pane(f'g1{s}', [A(s), B0(s), B1(s)], .016, 'glass'); pane(f'g2{s}', [B0(s), C0(s), C1(s), B1(s)], .016, 'glass')
pane('g3', [A(1), A(-1), B1(-1), B1(1)], .016, 'glass'); pane('g4', [B1(1), B1(-1), C1(-1), C1(1)], .016, 'glass')
PK = {}
for i, c in enumerate(('20_turret', '30_gun', '35_chin', '40_legu', '41_legl', '90_glass')): PK[c] = (0, 14*(i+1), 0); shift(c, PK[c])
json.dump(PK, open(HERE+'/park.json', 'w'))
v = lambda p: [round(float(a), 4) for a in p]
json.dump({'length': 9.95, 'joints': {'turret': [TX, 0, TZ], 'turret_pitch': [TX+.10, 0, ZB], 'gun': v(GP), 'chin': v(CP), 'hip': v(HP), 'knee': v(KN), 'ankle': v(AN), 'foot': v(FC), 'hips': [list(h) for h in HIPS], 'hip_flipx': [False, False, True, True]}, 'muzzles': {'turret': [[TX-4.05, 0, ZB+.205], [TX-4.05, 0, ZB-.165]], 'gun': [[-2.95, y, z] for y, z in GUN], 'chin': [[-5.55, -.155, 1.56], [-5.55, .155, 1.56]]}, 'nozzles': [[4.4, -CY, CZ_], [4.4, CY, CZ_]]}, open(HERE+'/rig.json', 'w'), indent=1)
save(HERE+'/out/anvil.blend')
