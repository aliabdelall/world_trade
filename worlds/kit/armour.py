"""Armour helpers first written for Vesper, plus Surf: a smooth limb surface that plates, bolts and markings are laid on. Run with exec() after kit, with rnd and V defined."""
SOFT, REG = {}, {}
FR = Matrix(((0, 0, -1, 0), (-1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))); BK = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))); SD = lambda s: Rx(90) if s < 0 else Rz(180) @ Rx(90); UP = Matrix.Identity(4)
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

class Surf:
    """closed tube of rounded sections. stations: (z, cx, cy, front, back, side, squareness). a in degrees: 0 faces -X, +90 faces -Y (outside of a right limb).
    ridges: (a, half width deg, z0, z1, height). Drawing coordinates are (a, z); internally (metres round, z)"""
    def __init__(s, st, ridges=(), M=None):
        s.st = np.array(sorted(st), float); s.rg = ridges; s.M = M or Matrix.Identity(4); s.z0, s.z1 = s.st[0, 0], s.st[-1, 0]; s.R = float(np.mean(s.st[1:-1, 3:6])); s.k = s.R*math.pi/180
        Z = s.st[:, 0]; d = np.diff(Z); s.sl = []
        for c in range(1, 7):
            m = np.diff(s.st[:, c])/d; t = np.zeros(len(Z)); t[0], t[-1] = m[0], m[-1]
            for i in range(1, len(Z)-1): t[i] = 0 if m[i-1]*m[i] <= 0 else 3*(d[i-1]+d[i])/((2*d[i]+d[i-1])/m[i-1]+(d[i]+2*d[i-1])/m[i])
            s.sl.append(t)
    def par(s, z):
        z = min(max(z, s.z0), s.z1); Z = s.st[:, 0]; i = int(min(max(np.searchsorted(Z, z)-1, 0), len(Z)-2)); h = Z[i+1]-Z[i]; t = (z-Z[i])/h; o = []
        for c in range(6): y0, y1 = s.st[i, c+1], s.st[i+1, c+1]; o.append((2*t**3-3*t*t+1)*y0+(t**3-2*t*t+t)*h*s.sl[c][i]+(3*t*t-2*t**3)*y1+(t**3-t*t)*h*s.sl[c][i+1])
        return o
    def raw(s, a, z):
        cx, cy, f, b, w, p = s.par(z); c, q = math.cos(rad(a)), math.sin(rad(a)); r = (abs(c/(f if c > 0 else b))**p+abs(q/w)**p)**(-1/p)
        for ra, hw, z0, z1, h in s.rg:
            e = abs((a-ra+180) % 360-180)/hw
            if e < 1 and z0 < z < z1: u = (z-z0)/(z1-z0); r += h*(1-e)**1.3*min(1, 5*min(u, 1-u))
        return V((cx-r*c, cy-r*q, z))
    def at(s, a, z, h=0.):
        e, g = 1., min(.002, (s.z1-s.z0)*.01); z = min(max(z, s.z0+g), s.z1-g); p = s.raw(a, z); u = s.raw(a+e, z)-s.raw(a-e, z); v = s.raw(a, z+g)-s.raw(a, z-g); n = u.cross(v).normalized(); return s.M @ (p+n*h), (s.M.to_3x3() @ n)
    def fr(s, a, z, h=0.):          # frame: x round the limb, y along it, z out
        p, n = s.at(a, z, h); v = s.M.to_3x3() @ (s.raw(a, min(z+.003, s.z1))-s.raw(a, max(z-.003, s.z0))); v = (v-n*v.dot(n)).normalized(); return Matrix.Translation(p) @ Matrix((v.cross(n), v, n)).transposed().to_4x4()
    def q(s, poly): return [(a*s.k, z) for a, z in poly]
    def body(s, n, mat, h=-.008, z0=None, z1=None, na=40, nz=26):
        z0, z1 = z0 if z0 is not None else s.z0, z1 if z1 is not None else s.z1; return loft(n, [[s.at(360*i/na, z0+(z1-z0)*j/nz, h)[0] for i in range(na)] for j in range(nz+1)], mat)
    def plate(s, n, poly, mat, th=.012, lift=0., ch=.012, gap=.003, bolt=1, r=.0042, bev=None, step=None, head='cap'):
        q = ccw(s.q(poly)); q = inset(cham(q, ch) if ch else q, gap)
        if area2(q) < 1e-5: return None
        c = (sum(p[0] for p in q)/len(q), sum(p[1] for p in q)/len(q)); M = s.fr(c[0]/s.k, c[1]); o = lay(n, s, q, M, th, mat, step or max(.014, s.R*.20), bev or min(th*.42, .0045), lift, .007)
        if o and bolt: b = ccw(inset(q, r*3.2)); pick = [p for i, p in enumerate(b) if math.dist(p, b[i-1]) > r*5]; lay_bolts(n+'b', s, inset(q, 0), M, th+lift, r, 'steel', head, r*3.2) if area2(b) > 0 and len(pick) > 2 else None
        return q
    def tiles(s, n, poly, mat, amin=.01, th=.010, lift=0., gap=.0026, alt=(), bolt=.35, slot=.45, tilt=16, ch=.16, r=.0036):
        for i, q in enumerate(tile(inset(ccw(s.q(poly)), gap), amin, rnd, tilt)):
            q = inset(q, gap)
            if area2(q) < .0004: continue
            q = cham(q, min(.016, area2(q)**.5*ch)); m = mat if not alt or rnd.random() > .13 else rnd.choice(alt); h = th*rnd.choice((.8, 1, 1, 1.25)); c = (sum(p[0] for p in q)/len(q), sum(p[1] for p in q)/len(q)); M = s.fr(c[0]/s.k, c[1])
            if not lay(f'{n}{i}', s, q, M, h, m, max(.014, s.R*.20), min(h*.45, .0035), lift, .007): continue
            if rnd.random() < bolt: lay_bolts(f'{n}b{i}', s, q, M, h+lift, r, 'steel', 'cap', r*3.2)
            elif rnd.random() < slot: mark(f'{n}k{i}', s, M, c[0], c[1], min(.055, area2(q)**.5*.42), h+lift)
    def stripes(s, n, poly, mats, w, th=.004, lift=.012, slope=1.):      # diagonal warning bands clipped to a region
        P = ccw(s.q(poly)); k = 1/math.hypot(1, slope); d = [(slope*x+y)*k for x, y in P]; i = 0; c = min(d)
        while c < max(d):
            q = clip(clip(P, slope*k, k, c), -slope*k, -k, -(c+w*.98))
            if len(q) > 2 and area2(q) > 1e-5: cx, cy = (sum(p[j] for p in q)/len(q) for j in (0, 1)); lay(f'{n}{i}', s, q, s.fr(cx/s.k, cy), th, mats[i % len(mats)], max(.014, s.R*.2), .0008, lift, .002)
            c += w; i += 1
    def text(s, n, t, size, a, z, h, mat='stencil', turn=0): text(n, t, size, mat, s.fr(a, z, h) @ Rz(turn), .0007)
    def glyph(s, n, kind, w, a, z, h, turn=0, mat='stencil'):      # markings that read the same when a part is mirrored
        M = s.fr(a, z, h) @ Rz(turn); f = lambda i, o, holes=(): plate(f'{n}{i}', o, list(holes), .0012, mat, M, .0002)
        if kind == 'tri': o = [(-w*.5, -w*.43), (w*.5, -w*.43), (0, w*.43)]; f(0, o, [inset(ccw(o), w*.085)]); f(1, [(-w*.035, -w*.10), (w*.035, -w*.10), (w*.045, w*.14), (-w*.045, w*.14)]); f(2, circle_pts(w*.045, 10, (0, -w*.20)))
        elif kind == 'up': [f(i, [(-w*.5, y), (0, y+w*.34), (w*.5, y), (w*.5, y+w*.17), (0, y+w*.51), (-w*.5, y+w*.17)]) for i, y in enumerate((-w*.45, -w*.12))]
        elif kind == 'bars': [f(i, [(x-w*.028*q, -w*.25), (x+w*.028*q, -w*.25), (x+w*.028*q, w*.25), (x-w*.028*q, w*.25)]) for i, (x, q) in enumerate((q2*w/14, q1) for q2, q1 in ((-6, 1), (-4.6, 2), (-3, 1), (-1.8, 1), (0, 2.6), (1.8, 1), (3, 1), (4.6, 2), (6, 1)))]
        elif kind == 'ring': f(0, circle_pts(w*.5, 28), [circle_pts(w*.38, 28)]); f(1, [(-w*.06, -w*.24), (w*.06, -w*.24), (w*.06, w*.24), (-w*.06, w*.24)])
        else: [f(i, [(-w*.5, y-w*.03), (w*(.5-.0*i), y-w*.03), (w*.5, y+w*.03), (-w*.5, y+w*.03)]) for i, y in enumerate((-w*.18, -w*.06, w*.06, w*.18)[:3])]
    def port(s, n, a, z, w, h, turn=0, lift=.012): slot(n, s, s.fr(a, z), a*s.k, z, w, h, turn, lift)
    def vent(s, n, a, z, w, h, k=5, lift=.006, turn=0): vent(n, s.fr(a, z, lift) @ Rz(turn), w, h, k, 'black', 'arm', .016)
import kit; _col = kit._col; _drop0 = kit.drop
def drop(t, M, x, y, far=5., both=.35): return t.at(x/t.k, y) if isinstance(t, Surf) else _drop0(t, M, x, y, far, both)
kit.drop = drop
def knuckle(n, c, r, w, mat='arm', cap=1, glow='glow2'):      # hinge drum across Y
    c = V(c); cyl(n, c+V((0, -w, 0)), c+V((0, w, 0)), r, mat, 48, .005)
    for s in (-1, 1): ring(f'{n}r{s}', -.007, .007, r*.9, r*1.07, 'gold', 48, .002, Matrix.Translation(c+V((0, s*w*.6, 0))) @ Rz(90)); hub(f'{n}h{s}', c+V((0, s*(w+.004), 0)), s, r*(1.02 if cap else .8), glow, .014)
def lens(n, M, r, glow='glow1', d=1.):       # round camera eye, looking along +Z
    L = M @ Ry(-90); lathe(n, [(-.6*r, 0), (-.6*r, r*1.22), (.10*r*d, r*1.26), (.34*r*d, r*1.16), (.34*r*d, r*1.0), (.02*r, r*.86), (.0, 0)], 'arm', 40, L, r*.03); ring(n+'g', .26*r*d, .42*r*d, r*1.02, r*1.13, 'gold', 40, r*.02, L)
    lathe(n+'d', [(.01*r, r*.90), (.05*r, r*.74), (.05*r, r*.60), (.0, r*.58)], 'ink', 40, L); lathe(n+'e', [(.03*r, r*.78), (.10*r, r*.75), (.10*r, r*.63), (.03*r, r*.61)], glow, 40, L, 0, True)
    lathe(n+'p', [(0, r*.60), (.10*r, r*.55), (.20*r, r*.34), (.25*r, r*.14), (.255*r, 0)], 'mirror', 32, L); lathe(n+'q', [(.215*r, r*.27), (.262*r, r*.16), (.274*r, 0)], glow, 24, L)
def digit(n, pts, w, h, mats=('bone', 'arm', 'ink'), pad=True):  # jointed finger along points, rubber pad below
    pts = [V(p) for p in pts]
    for i, (a, b) in enumerate(zip(pts, pts[1:])):
        d = b-a; L = d.length; z = d.normalized(); y = V((0, 0, 1)); y = (y-z*y.dot(z)).normalized() if abs(z.z) < .97 else V((-1, 0, 0)); x = y.cross(z); F = Matrix.Translation(a) @ Matrix((x, y, z)).transposed().to_4x4(); k = 1-.10*i
        hull(f'{n}c{i}', [F @ V((sx*w*k*q, sy*h*k*q2, zz)) for zz, q, q2 in ((L*.06, .30, .32), (L*.35, .40, .42), (L*.94, .30, .32)) for sx in (-1, 1) for sy in (-1, 1)], 'ink', w*.06)
        hull(f'{n}p{i}', [F @ V((sx*w*k*q, yy*h*k, zz)) for zz, q, yy in ((L*.14, .40, .30), (L*.34, .54, .30), (L*.82, .44, .28), (L*.20, .30, .66), (L*.40, .36, .80), (L*.74, .28, .60)) for sx in (-1, 1)], mats[min(i, len(mats)-1)], w*.07)
        if pad: hull(f'{n}r{i}', [F @ V((sx*w*k*q, yy*h*k, zz)) for zz, q, yy in ((L*.24, .34, -.30), (L*.84, .32, -.28), (L*.32, .28, -.62), (L*.76, .26, -.60)) for sx in (-1, 1)], 'rubber', w*.06)
        cyl(f'{n}k{i}', a-x*w*k*.52, a+x*w*k*.52, h*k*.44, 'arm2', 24, w*.05); cyl(f'{n}j{i}', a-x*w*k*.57, a+x*w*k*.57, h*k*.22, 'gold', 16, w*.03)
    e = pts[-1]; d = (pts[-1]-pts[-2]).normalized(); lathe(n+'t', [(-.6*w, .30*w), (.0, .42*w), (.22*w, .36*w), (.34*w, .18*w), (.36*w, 0)], 'rubber', 24, Matrix.Translation(e) @ d.to_track_quat('X', 'Z').to_matrix().to_4x4(), w*.03)
