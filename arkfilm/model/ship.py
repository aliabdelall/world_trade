"""blender -b --factory-startup -P ship.py  -> out/ark.blend + out/ark_raw.glb.  +x bow, z up from the keel; the side at -y peels open and carries the door."""
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from lines import *; from mk import *
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
WOOD, GLOW, IRON, ROPE, PLANK = mat('wood'), mat('glow', em=(1, .55, .2)), mat('iron', (.05, .05, .055)), mat('rope', (.3, .24, .16)), mat('plank')
DOOR = (-7.6, -2.4, 11.0, 16.2); DH = D/7; TOP = 1.075; DECKS = [DH*i for i in range(1, 7)]
flip = lambda p, sd: (p[0], p[1]*sd, p[2]); peel = lambda x, z, sd: sd < 0 and abs(x) < 33 and z > 2.2
K = lambda x, z, r: (x/70, z/25, .02+.98*r)
hull, trim, glow, iron, rope = Mesh(), Mesh(), Mesh(), Mesh(), Mesh()
def normal(s, f): 
    a = V(S(min(1, s+.004), f))-V(S(s-.004, f)); b = V(S(s, f+.01))-V(S(s, max(0, f-.01))); n = a.cross(b); n = -n if n.y < 0 else n; return n.normalized() if n.length > 1e-6 else V((0, 1, 0))
def plank(s0, s1, f0, f1, sd, th=.0, tint=None, seg=None, dep=.16, fixed=False):
    seg = seg or max(2, min(7, int(abs(s1-s0)*70/1.9)+(3 if max(abs(s0), abs(s1)) > .72 else 0))); w = (f1-f0)*D; c = tint or wood(.86, .22, .07); out = R.uniform(-.018, .018)+th; ch = .022; rows = [[] for _ in range(5)]; uv = [[] for _ in range(5)]; ou, ov = R.random(), R.random()
    xm = S((s0+s1)/2, f0)[0]; zm = (f0+f1)/2*D; k = K(xm, zm, R.random()) if peel(xm, zm, sd) and not fixed else (0, 0, 0)
    pr = [(0, -dep-th), (0, -ch), (ch, 0), (w-ch, 0), (w, -ch), (w, -dep-th)]
    for i in range(seg+1):
        s = s0+(s1-s0)*i/seg; n = normal(s, (f0+f1)/2); P = []
        for a, d in pr: q = V(S(s, f0+(f1-f0)*a/w))+n*(d+out); P.append(flip(q, sd))
        dist = (s-s0)*66; per = 0
        for j in range(5):
            l = math.dist(pr[j], pr[j+1]); rows[j].append([P[j], P[j+1]]); uv[j].append([(ou+per/1.7, ov+dist/3.4), (ou+(per+l)/1.7, ov+dist/3.4)]); per += l
    for j in range(5): hull.strip(rows[j], uv[j], c, k, True, sd < 0)
    for e in (0, -1):
        I = [hull.vert(rows[j][e][0], (ou, ov), c, k) for j in range(5)]+[hull.vert(rows[4][e][1], (ou, ov), c, k)]; hull.f.append(tuple(I) if (e == 0) == (sd > 0) else tuple(I[::-1])); hull.sm.append(False)
# strakes
edges = [0, .035, .075, .115]; 
while edges[-1] < TOP-.012: edges.append(edges[-1]+.0212)
edges[-1] = TOP; WALE = {i for i, f in enumerate(edges) if any(abs(f-w) < .0107 for w in (.36, .545, .73, .915))}; gap = .0008
for sd in (1, -1):
    for i in range(len(edges)-1):
        f0, f1 = edges[i], edges[i+1]; zz = (f0+f1)/2*D; low = f1 < .13; ln = .13 if low else .098
        cuts = [-1.]; s = -1+ln*(.35+(i*.37) % 1*.65)
        while s < 1-ln*.3: cuts.append(s); s += ln*R.uniform(.9, 1.1)
        cuts.append(1.); door = sd < 0 and DOOR[2]-.05 < zz < DOOR[3]+.05
        if door: d0, d1 = DOOR[0]/xs((f0+f1)/2)*-1, DOOR[1]/xs((f0+f1)/2)*-1; cuts = sorted([c for c in cuts if not d0-.02 < c < d1+.02]+[d0, d1])
        for a, b in zip(cuts, cuts[1:]):
            if door and a >= d0-1e-6 and b <= d1+1e-6: continue
            if i in WALE: plank(a, b, f0+gap, f1-gap, sd, .15, wood(.55, .1), dep=.2)
            else: plank(a, b, f0+gap, f1-gap, sd, 0, wood(.62 if low else .86, .24, .08))
# dark lining behind the seams, in cells that leave with the planks
for sd in (1, -1):
    F = [j/16*TOP for j in range(17)]
    for i in range(16):
        for q in range(56):
            s0, s1 = -1+q/28, -1+(q+1)/28; xm = S((s0+s1)/2, F[i])[0]; zm = (F[i]+F[i+1])/2*D
            if sd < 0 and DOOR[0]-1.6 < xm < DOOR[1]+1.6 and DOOR[2]-1.2 < zm < DOOR[3]+1.0: continue
            P = []
            for s, f in ((s0, F[i]), (s1, F[i]), (s1, F[i+1]), (s0, F[i+1])): p = V(S(s, f))-normal(max(-.99, min(.99, s)), f)*.13; p.y = max(p.y, 0); P.append(flip(p, sd))
            hull.quad(*(P if sd < 0 else P[::-1]), (.10, .085, .07), K(xm, zm, .5) if peel(xm, zm, sd) else (0, 0, 0))
# treenails and butt bolts read as a scatter of dark heads along the wales
for sd in (1, -1):
    for i in WALE:
        f = (edges[i]+edges[i+1])/2
        for q in range(-46, 47, 1):
            s = q/47; p = V(S(s, f)); n = normal(s, f); p = p+n*.17
            if sd < 0 and DOOR[0]-.3 < p.x < DOOR[1]+.3 and DOOR[2] < p.z < DOOR[3]: continue
            k = K(p.x, p.z, .5) if peel(p.x, p.z, sd) else (0, 0, 0); a = V(flip(p, sd)); n = V(flip(n, sd)); iron.tube([a-n*.04, a+n*.03], .05, 6, (.5, .5, .5), k)
# stem, keel, sternpost, rudder, beakhead
stem = [(xb(f)+.35, 0, f*D+sheer(xb(f))*max(0, f)**1.6) for f in [j/16*1.16 for j in range(17)]]; trim.sweep([(60, 0, -.4)]+stem, .95, 1.3, (1, 0, .3), tint=wood(.5))
trim.sweep([(-62, 0, -.45), (60, 0, -.45)], .9, .9, tint=wood(.45)); post = [(xs(f)-.35, 0, f*D+sheer(xs(f))*max(0, f)**1.6) for f in [j/12*1.1 for j in range(13)]]; trim.sweep(post, .9, 1.1, (-1, 0, .2), tint=wood(.5))
for j in range(9): trim.sweep([(-63.6-j*.52-.3*max(0, 1-j/9), 0, -.2), (-64.4-j*.52, 0, 9.4-j*.55)], .5, .5, (1, 0, 0), tint=wood(.55))
for z in (1.5, 4.2, 6.9): iron.sweep([(-63.2, -.3, z), (-68.0+z*.06, -.3, z)], .06, .3); iron.sweep([(-63.2, .3, z), (-68.0+z*.06, .3, z)], .06, .3)
# head timbers sweeping up to the stem
for sd in (1, -1):
    for f, f2 in ((.82, 1.02), (.95, 1.1)):
        pts = [];
        for j in range(9): u = j/8; s = .80+.2*u; p = V(S(min(1, s), f+(f2-f)*u*u)); n = normal(min(.99, s), f); pts.append(flip(p+n*.3+V((u*u*1.6, 0, 0)), sd))
        trim.sweep(pts, .34, .5, tint=wood(.5))
# cap rail, bulwark stanchions
RS = [-1+2*j/120 for j in range(121)]
for sd in (1, -1):
    trim.sweep([flip(V(S(s, TOP))+V((0, -.05 if abs(s) < .97 else 0, .1)), sd) for s in RS], .62, .2, tint=wood(.7))
    for s in [j/58 for j in range(-55, 56)]: a = V(S(s, .985)); b = V(S(s, TOP)); trim.beam(flip(a+V((0, -.32, 0)), sd), flip(b+V((0, -.28, 0)), sd), .2, .2, (1, 0, 0), tint=wood(.6))
# shuttered windows, one per 5 m bay on four decks: frame, glowing pane, mullions, raised shutter
def window(x, z, sd, w=.95, h=.8):
    if R.random() < .16: return
    f = z/D; f = (z-sheer(x)*max(0, f)**1.6)/D; s = s_of(x, f)
    if abs(s) > .9 or (sd < 0 and DOOR[0]-1.6 < x < DOOR[1]+1.6 and DOOR[2]-1 < z < DOOR[3]+1): return
    p = V(S(s, f)); n = normal(s, f); t = V((n.y, -n.x, 0)).normalized(); u = t.cross(n); u = u if u.z > 0 else -u; k = K(x, z, .35+.1*R.random()) if peel(x, z, sd) else (0, 0, 0); F = lambda a, b, c: flip(p+t*a+u*b+n*c, sd); nn = flip(n, sd); c = wood(.45)
    glow.quad(*[F(a, b, .05) for a, b in (((-w/2, -h/2), (w/2, -h/2), (w/2, h/2), (-w/2, h/2)) if sd < 0 else ((w/2, -h/2), (-w/2, -h/2), (-w/2, h/2), (w/2, h/2)))], (R.uniform(.55, 1), 0, 0), k)
    for a, b, a2, b2 in ((-w/2-.1, -h/2-.1, w/2+.1, -h/2-.1), (-w/2-.1, h/2+.1, w/2+.1, h/2+.1)): trim.beam(F(a, b, .08), F(a2, b2, .08), .2, .2, nn, tint=c, k=k)
    for a in (-w/2-.08, w/2+.08): trim.beam(F(a, -h/2, .08), F(a, h/2, .08), .17, .18, nn, tint=c, k=k)
    trim.beam(F(0, -h/2, .07), F(0, h/2, .07), .06, .06, nn, tint=c, k=k); trim.beam(F(-w/2, 0, .07), F(w/2, 0, .07), .06, .06, nn, tint=c, k=k)
    trim.beam(F(-w/2-.3, h/2+.26, .16), F(w/2+.3, h/2+.26, .16), .34, .09, tint=wood(.5), k=k)          # drip board
    tl = wood(.95, .3)
    for g in (-1, 1):                                                                                 # house shutters, folded back flat
        for q in range(2): a = g*(w/2+.32+q*.24); trim.beam(F(a, -h/2-.05, .09), F(a, h/2+.05, .09), .22, .05, nn, tint=tl, k=k)
        for b in (-h*.3, h*.3): trim.beam(F(g*(w/2+.2), b, .13), F(g*(w/2+.68), b, .13), .08, .04, tint=wood(.5), k=k)
for sd in (1, -1):
    for d, zz in enumerate(DECKS[2:]):
        for b in range(-12, 13): window(b*5+(0 if d % 2 else 2.5), zz+1.5+sheer(b*5)*(zz/D)**1.6, sd, .72, 1.0)
# door surround and lintel lantern brackets
x0, x1, z0, z1 = DOOR; y = -at(-5, 13.5)-.1; kd = K(-5, 13.5, .4)
for a, b, w, h in (((x0-.3, y, z0-.4), (x0-.3, y, z1+.6), .6, .55), ((x1+.3, y, z0-.4), (x1+.3, y, z1+.6), .6, .55)): trim.beam(a, b, w, h, (0, 1, 0), tint=wood(.42), k=kd)
trim.beam((x0-1, y-.05, z1+.35), (x1+1, y-.05, z1+.35), .7, .7, tint=wood(.42), k=kd); trim.beam((x0-1, y-.1, z0-.25), (x1+1, y-.1, z0-.25), .8, .5, tint=wood(.42), k=kd)
leaf = Mesh()
for q in range(13): xx = x0+(q+.5)*(x1-x0)/13; leaf.beam((xx, y+.12, z0), (xx, y+.12, z1+.05), (x1-x0)/13-.02, .16, (0, 1, 0), tint=wood(.7, .2), k=kd)
for zz in (z0+.7, (z0+z1)/2, z1-.7): leaf.beam((x0, y+.0, zz), (x1, y+.0, zz), .34, .14, (0, 1, 0), tint=wood(.45), k=kd)
# ribs, seen once the planks go
ribs = Mesh()
for j in range(-14, 15):
    x = j*2.5
    if DOOR[0]-.2 < x < DOOR[1]+.2: continue
    pts = [(x, -(S(s_of(x, f), f)[1]-.36), S(s_of(x, f), f)[2]) for f in (.02, .06, .11, .17, .24, .4, .6, .8, 1.0)]; ribs.sweep(pts, .30, .36, (1, 0, 0), tint=wood(.75))
for f in (.30, .62, .95): ribs.sweep([(x, -(S(s_of(x, f), f)[1]-.62), S(s_of(x, f), f)[2]) for x in range(-36, 37, 6)], .3, .5, tint=wood(.7))
# ---------------------------------------------------------------- weather deck and what stands on it
deck = Mesh(); zd = lambda x: S(s_of(x, .985), .985)[2]
for j in range(-34, 34):
    a, b = j*2, j*2+2; ya, yb = (S(s_of(x, .985), .985)[1]-.2 if -69 < x < 69.7 else .1 for x in (a, b)); n = 6
    for q in range(n):
        A = [(a, -ya+2*ya*q/n), (a, -ya+2*ya*(q+1)/n), (b, -yb+2*yb*(q+1)/n), (b, -yb+2*yb*q/n)]; deck.quad(*[(p[0], p[1], zd(p[0])+.18*(1-(p[1]/14)**2)) for p in A][::-1], (.8, .8, .8), uv=[(p[1]/2.4, p[0]/2.4) for p in A][::-1])
top = Mesh(); H0, H1, HW, HH = -38, 36, 8.3, 6.6    # the house
def wall(a, b, z0, z1, n, up): deck.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), (.62, .6, .58), uv=[(0, z0/2.4), (math.dist(a, b)/2.4, z0/2.4), (math.dist(a, b)/2.4, z1/2.4), (0, z1/2.4)][::1])
Z = zd(0)
for a, b in (((H0, -HW), (H1, -HW)), ((H1, -HW), (H1, HW)), ((H1, HW), (H0, HW)), ((H0, HW), (H0, -HW))): 
    m = 14 if abs(a[0]-b[0]) > 9 else 3
    for q in range(m): t0, t1 = q/m, (q+1)/m; wall(tuple(a[i]+(b[i]-a[i])*t0 for i in (0, 1)), tuple(a[i]+(b[i]-a[i])*t1 for i in (0, 1)), Z-.5, Z+HH, 1, 0)
for sd in (1, -1): trim.beam((H0-.3, sd*(HW+.12), Z+2.8), (H1+.3, sd*(HW+.12), Z+2.8), .3, .34, tint=wood(.45))
for x in [H0+(H1-H0)/15*i for i in range(16)]:
    for sd in (1, -1):
        trim.beam((x, sd*(HW+.08), Z-.4), (x, sd*(HW+.08), Z+HH), .34, .34, (1, 0, 0), tint=wood(.5))
        if x < H1-1: 
            for q, zz in enumerate((1.7, 3.9, 5.7)):
                w, h = (1.1, 1.3) if q < 2 else (2.6, .55); c = (x+2.5, sd*(HW+.03), Z+zz); P = [(c[0]-w/2, c[1], c[2]-h/2), (c[0]+w/2, c[1], c[2]-h/2), (c[0]+w/2, c[1], c[2]+h/2), (c[0]-w/2, c[1], c[2]+h/2)]
                glow.quad(*(P if sd < 0 else P[::-1]), (R.uniform(.6, 1), 0, 0)); g = sd*(HW+.08)
                for s in (-1, 1): trim.beam((c[0]-w/2-.1, g, c[2]+s*(h/2+.06)), (c[0]+w/2+.1, g, c[2]+s*(h/2+.06)), .14, .14, tint=wood(.45)); trim.beam((c[0]+s*(w/2+.05), g, c[2]-h/2), (c[0]+s*(w/2+.05), g, c[2]+h/2), .14, .14, (1, 0, 0), tint=wood(.45))
                for s in ((0,) if q < 2 else (-.65, 0, .65)): trim.beam((c[0]+s, g, c[2]-h/2), (c[0]+s, g, c[2]+h/2), .06, .06, (1, 0, 0), tint=wood(.45))
for sd in (1, -1): trim.sweep([(H0-.6, sd*(HW+.1), Z+HH), (H1+.6, sd*(HW+.1), Z+HH)], .4, .4, tint=wood(.45))
# roof: lapped boards, each its own piece
RY, RZ = HW+1.2, 4.3
for sd in (1, -1):
    for r in range(13):
        t0 = r/13; t1 = (r+1.25)/13
        for q in range(12):
            a = H0-1.4+q*(H1-H0+2.8)/12+(.0 if r % 2 else 0); b = a+(H1-H0+2.8)/12-.03; P = lambda t, e: (sd*RY*(1-t), Z+HH-.25+RZ*t+e); y0, z_0 = P(t0, .16); y1, z_1 = P(min(1, t1), .06); m = ((y0+y1)/2, (z_0+z_1)/2); up = (0, sd*RZ, RY); top.beam((a, m[0], m[1]), (b, m[0], m[1]), math.dist((y0, z_0), (y1, z_1)), .1, up, tint=wood(.5, .3))
trim.sweep([(H0-1.5, 0, Z+HH+RZ), (H1+1.5, 0, Z+HH+RZ)], .5, .35, tint=wood(.45))
for x, s in ((H0-.02, -1), (H1+.02, 1)):       # gables
    P = [(x, -HW, Z+HH-.1), (x, HW, Z+HH-.1), (x, 0, Z+HH+RZ-.15)]; P = P if s > 0 else [P[1], P[0], P[2]]; I = [deck.vert(p, (p[1]/2.4, p[2]/2.4), (.55, .55, .55), (0, 0, 0)) for p in P]; deck.f.append(tuple(I)); deck.sm.append(False)
    for sd in (1, -1): trim.beam((x+s*.9, sd*RY, Z+HH-.2), (x+s*.9, 0, Z+HH+RZ), .25, .5, tint=wood(.45))
    glow.quad(*[(x+s*.04, s*a, Z+HH+b) for a, b in ((-.8, .5), (.8, .5), (.8, 1.5), (-.8, 1.5))], (1, 0, 0))
# ventilator towers: louvred timber shafts along both sides, study fits eight
for i, x in enumerate((-27, -9, 9, 27)):
    for sd in (1, -1):
        y = sd*11.0; b = zd(x)-.2; h = 6.8; w = .85
        for a in (-1, 1):
            for c in (-1, 1): trim.beam((x+a*w, y+c*w, b), (x+a*w, y+c*w, b+h), .22, .22, (1, 0, 0), tint=wood(.5))
        for q in range(15):
            z = b+.3+q*.4; 
            if z > b+h-.2: break
            for a in (-1, 1): trim.beam((x-w, y+a*w, z), (x+w, y+a*w, z), .30, .05, (0, a*.6, .8), tint=wood(.75)); trim.beam((x+a*w, y-w, z), (x+a*w, y+w, z), .30, .05, (a*.6, 0, .8), tint=wood(.75))
        iron.lathe([(1.55, 0), (1.5, .12), (1.0, .5), (.35, .95), (0, 1.0)], Matrix.Translation((x, y, b+h)), 16, (.9, .55, .35)); iron.lathe([(0, .02), (1.55, 0)], Matrix.Translation((x, y, b+h)), 16, (.5, .5, .5))
# fore and aft castles
for x0, x1, h in ((44, 65, 3.0), (-68.6, -43, 4.2)):
    n = 8; xs_ = [x0+(x1-x0)*i/n for i in range(n+1)]; yy = lambda x: max(.4, S(s_of(x, 1), 1.0)[1]-.25); zf = max(zd(x0), zd(x1))+h-.6
    for a, b in zip(xs_, xs_[1:]):
        deck.quad((a, -yy(a), zf), (b, -yy(b), zf), (b, yy(b), zf), (a, yy(a), zf), (.8, .8, .8), uv=[(-yy(a)/2.4, a/2.4), (-yy(b)/2.4, b/2.4), (yy(b)/2.4, b/2.4), (yy(a)/2.4, a/2.4)])
        for sd in (1, -1): 
            P = [(a, sd*yy(a), zd(a)-.3), (b, sd*yy(b), zd(b)-.3), (b, sd*yy(b), zf), (a, sd*yy(a), zf)]; U = [(a/2.4, 0), (b/2.4, 0), (b/2.4, 1.6), (a/2.4, 1.6)]; deck.quad(*(P if sd < 0 else P[::-1]), (.6, .58, .55), uv=U if sd < 0 else U[::-1])
    for sd in (1, -1):
        for dz, w in ((0, .4), (.55, .1), (1.1, .22)): trim.sweep([(x, sd*yy(x), zf+dz) for x in xs_], w, w if w > .2 else .1, tint=wood(.5))
        for x in [x0+(x1-x0)*i/16 for i in range(17)]: trim.beam((x, sd*yy(x), zf), (x, sd*yy(x), zf+1.1), .13, .13, (1, 0, 0), tint=wood(.55))
    xf = x0 if x0 > 0 else x1; s = -1 if x0 > 0 else 1; y = yy(xf)
    P = [(xf, -y, zd(xf)-.3), (xf, y, zd(xf)-.3), (xf, y, zf), (xf, -y, zf)]; deck.quad(*(P if s > 0 else P[::-1]), (.6, .58, .55), uv=[(-y/2.4, 0), (y/2.4, 0), (y/2.4, 1.6), (-y/2.4, 1.6)] if s > 0 else [(-y/2.4, 1.6), (y/2.4, 1.6), (y/2.4, 0), (-y/2.4, 0)])
    for dz in (0, 1.1): trim.beam((xf, -y, zf+dz), (xf, y, zf+dz), .25, .25, tint=wood(.5))
    for q in range(13): trim.beam((xf, -y+2*y*q/12, zf), (xf, -y+2*y*q/12, zf+1.1), .13, .13, (1, 0, 0), tint=wood(.55))
    for q in (-3, -2, -1, 1, 2, 3):
        c = q*y/3.9; glow.quad(*[(xf+s*.05, s*(c)+s*a, zd(xf)+b) for a, b in ((-.5, 1.1), (.5, 1.1), (.5, 1.9), (-.5, 1.9))], (R.uniform(.6, 1), 0, 0)); trim.beam((xf+s*.08, s*c-.6, zd(xf)+2.0), (xf+s*.08, s*c+.6, zd(xf)+2.0), .16, .16, tint=wood(.45)); trim.beam((xf+s*.08, s*c-.6, zd(xf)+1.0), (xf+s*.08, s*c+.6, zd(xf)+1.0), .16, .16, tint=wood(.45)); trim.beam((xf+s*.08, s*c, zd(xf)+1.0), (xf+s*.08, s*c, zd(xf)+2.0), .06, .06, (1, 0, 0), tint=wood(.45))
# stern gallery: a glazed band round the counter
for q in range(-8, 9):
    s = -1+.115*(1-abs(q)/8.0)**0+0; 
for sd in (1, -1):
    for q in range(7):
        s = -.985+q*.022; f = .84; p = V(S(s, f)); n = normal(s, f); t = V((n.y, -n.x, 0)).normalized(); F = lambda a, b, c: flip(p+t*a+V((0, 0, b))+n*c, sd); w, h = .62, 1.15; Q = [(-w/2, -h/2), (w/2, -h/2), (w/2, h/2), (-w/2, h/2)]
        glow.quad(*[F(a, b, .1) for a, b in (Q if sd < 0 else Q[::-1])], (R.uniform(.7, 1), 0, 0))
        for a in (-w/2-.05, w/2+.05): trim.beam(F(a, -h/2-.1, .14), F(a, h/2+.1, .14), .14, .16, flip(n, sd), tint=wood(.42))
        for b in (-h/2-.12, 0, h/2+.12): trim.beam(F(-w/2-.1, b, .14), F(w/2+.1, b, .14), .16 if b else .05, .2 if b else .05, tint=wood(.42))
# derrick masts (they lift stores and feed), stays and shrouds
LAMPS = []
for i, (x, h) in enumerate(((47, 20), (0, 17), (-46, 21))):
    b = zd(x)+(2.4 if x > 0 else 3.6 if x < 0 else 10.2); m = [(x-.02*z_, 0, b+z_) for z_ in (0, h*.55, h)]; trim.tube(m, .55, 12, wood(.55), r1=.26); tp = V(m[-1])
    trim.lathe([(1.5, 0), (1.6, .15), (1.6, .3)], Matrix.Translation((x-.02*h*.72, 0, b+h*.72)), 14, wood(.5)); trim.lathe([(0, .02), (1.6, .15)], Matrix.Translation((x-.02*h*.72, 0, b+h*.72)), 14, wood(.5))
    for g in (-1, 1):
        a = (x+g*.4, 0, b+1.4); e = (x+g*13, 0, b+h*.5); trim.tube([a, e], .24, 8, wood(.6), r1=.16); rope.tube([e, tuple(tp-V((0, 0, 1)))], .03, 4); rope.tube([e, (x+g*13, 0, b+h*.5-2.2)], .025, 4)
    for sd in (1, -1):
        for q in range(5):
            xx = x-4+q*1.9; yb = S(s_of(xx, 1), TOP)[1]; c = (xx, sd*(yb+.1), S(s_of(xx, 1), TOP)[2]+.2); rope.tube([c, (x-.02*h*.72, sd*.4, b+h*.72)], .035, 4)
        for r in range(1, 15):
            t = r/17; P = []
            for q in (0, 4): xx = x-4+q*1.9; yb = S(s_of(xx, 1), TOP)[1]; P.append(V((xx, sd*(yb+.1), S(s_of(xx, 1), TOP)[2]+.2)).lerp(V((x-.02*h*.72, sd*.4, b+h*.72)), t))
            rope.tube(P, .018, 3, cap=False)
    LAMPS.append(tuple(tp))
tops = LAMPS[:]
for a, b in ((tops[0], (69, 0, S(1, TOP)[2]+1)), (tops[0], tops[1]), (tops[1], tops[2]), (tops[2], (-69, 0, S(-1, TOP)[2]+1))):
    a, b = V(a), V(b); rope.tube([a.lerp(b, t)-V((0, 0, 1.3*4*t*(1-t))) for t in [j/8 for j in range(9)]], .035, 4)
# bowsprit, anchors, bell post, hatches, capstan, boats, casks, lanterns
trim.tube([(58, 0, zd(58)+2.6), (84, 0, zd(68)+8.2)], .52, 12, wood(.5), r1=.24); rope.tube([(83, 0, zd(68)+8), (67.4, 0, 10.2)], .05, 5); rope.tube([(83.4, 0, zd(68)+8.2), tuple(tops[0])], .035, 4)
for sd in (1, -1):
    p = V((57.0, sd*(at(57, 16)+.55), 15.6)); iron.tube([p+V((0, 0, 3.0)), p-V((0, 0, 1.6))], .16, 8, (.5,)*3); iron.sweep([p+V((dx, sd*.05, -1.6+abs(dx)**1.8*.45)) for dx in (-1.7, -1.1, -.5, 0, .5, 1.1, 1.7)], .3, .34, (0, 1, 0), tint=(.5,)*3); trim.beam(p+V((0, -1.5, 2.7)), p+V((0, 1.5, 2.7)), .34, .34, tint=wood(.5)); iron.tube([p+V((0, 0, 3.0)), p+V((-.6, -sd*.4, 5.1))], .09, 6, (.5,)*3)
    for x in (-18, 18):     # boats in chocks on the house roof edge
        q = Mesh; bx = V((x, sd*11.4, zd(x)+1.5)); n = 10
        for st in range(6):
            a = st/5; pts = []
            for side in (1, -1):
                pts = [bx+V((4.2*u, side*1.15*(1-abs(u)**2.4)*(.35+.65*a**.7), -.75+1.35*a+.5*abs(u)**2*a)) for u in [j/n*2-1 for j in range(n+1)]]; top.sweep(pts, .06, .32, (0, side*.4, 1), tint=wood(.95 if st < 5 else .6))
        for g in (-2, 2): trim.beam(bx+V((g, -1.2, -.95)), bx+V((g, 1.2, -.95)), .3, .5, tint=wood(.5))
for x in (40.5, -40.8):
    b = zd(x)+.15; trim.box((x, 0, b+.35), (3.2, 5, .7), tint=wood(.5))
    for q in range(9): top.beam((x-1.4, -2.2+q*.55, b+.76), (x+1.4, -2.2+q*.55, b+.76), .16, .14, tint=wood(.7)); top.beam((x-1.4+q*.35, -2.3, b+.78), (x-1.4+q*.35, 2.3, b+.78), .1, .12, tint=wood(.7))
trim.lathe([(1.0, 0), (.75, .15), (.6, .7), (.8, 1.2), (1.05, 1.25), (1.05, 1.55), (.0, 1.6)], Matrix.Translation((52, 0, zd(63)+2.4)), 16, wood(.6))
for i in range(26):
    x = R.uniform(-34, 40); sd = R.choice((-1, 1)); y = sd*R.choice((9.3, 12.2)); r = .42; M = Matrix.Translation((x, y, zd(x)+.1))
    if abs(abs(x)-18) < 5 and abs(y) > 9: continue
    if i % 3: top.lathe([(0, .02), (r*.82, 0), (r*.97, .3), (r, .55), (r*.97, .8), (r*.82, 1.1), (0, 1.08)], M, 14, wood(.75)); [iron.lathe([(r*q, z), (r*q, z+.07)], M, 14, (.5,)*3) for q, z in ((.93, .16), (1.01, .42), (1.01, .66), (.93, .9))]
    else: top.box((x, y, zd(x)+.6), (1.1, 1.0, .95), tint=wood(.85)); [trim.beam((x-.6, y+g*.5, zd(x)+.6+k*.42), (x+.6, y+g*.5, zd(x)+.6+k*.42), .12, .12, tint=wood(.6)) for g in (-1, 1) for k in (-1, 1)]
def lantern(p, s=1.):
    p = V(p); iron.lathe([(.0, .62*s), (.34*s, .42*s), (.30*s, .40*s)], Matrix.Translation(p), 6, (.5,)*3); iron.lathe([(.24*s, -.4*s), (.30*s, -.36*s), (.26*s, -.30*s)], Matrix.Translation(p), 6, (.5,)*3)
    for j in range(6): a = j*math.tau/6; iron.tube([p+V((.27*s*math.cos(a), .27*s*math.sin(a), -.35*s)), p+V((.31*s*math.cos(a), .31*s*math.sin(a), .42*s))], .018*s, 4, (.5,)*3)
    glow.strip([[p+V((.24*s*math.cos(j*math.tau/6), .24*s*math.sin(j*math.tau/6), z*s)) for j in range(7)] for z in (-.33, .4)], [[(j/6, 0) for j in range(7)], [(j/6, 1) for j in range(7)]], (1.0, 1, 0), (0, 0, 0), False)
E_ = S(-1, TOP); lit = [(E_[0]-.9, 0, E_[2]+4.6), (E_[0]+.3, 3.4, E_[2]+4.1), (E_[0]+.3, -3.4, E_[2]+4.1)]
for p in lit: lantern(p, 1.7); trim.beam((p[0]+.9, p[1]*.92, p[2]-4.4), (p[0], p[1], p[2]-.7), .2, .2, tint=wood(.5))
for x in (-30, -20, -10, 0, 10, 20, 30):
    for sd in (1, -1): p = (x+2.5-2.5, sd*(HW+.85), Z+3.3); lantern(p, .8); iron.tube([(x, sd*HW, Z+3.9), p], .03, 4, (.5,)*3)
for x in (x0 for x0 in (DOOR[0]-.8, DOOR[1]+.8)): lantern((x, y_ := -at(-5, 14)-1.0, 14.8), .95)
lantern((70.0, 0, S(1, TOP)[2]+2.6), 1.1); trim.beam((69.6, 0, S(1, TOP)[2]), (69.6, 0, S(1, TOP)[2]+3.6), .2, .2, (1, 0, 0), tint=wood(.5))
import json; json.dump(dict(stern=lit, masts=tops, house=[H0, H1, HW, Z], door=DOOR, deck=Z), open(os.path.dirname(os.path.abspath(__file__))+'/out/marks.json', 'w')) if os.makedirs(os.path.dirname(os.path.abspath(__file__))+'/out', exist_ok=True) is None else 0
for m, n, mt in ((hull, 'shell', WOOD), (trim, 'trim', WOOD), (top, 'top', WOOD), (ribs, 'ribs', WOOD), (deck, 'deck', PLANK), (leaf, 'leaf', WOOD), (glow, 'glow', GLOW), (iron, 'iron', IRON), (rope, 'rope', ROPE)): m.obj(n, mt)
bpy.ops.wm.save_as_mainfile(filepath=os.path.dirname(os.path.abspath(__file__))+'/out/ark.blend')
