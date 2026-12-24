"""SLIP, a white hangar in orbit, as repeating modules. Metres. Walls face -X, origin at floor level; each section is parked along +Y."""
import sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE+'/../kit')
from kit import *
SC[0] = 3.; reset(); rnd = random.Random(31); random.seed(31); base_library(1.1)
k = dict(under=(.20, .20, .20), under_m=.6, under_r=.5, bump=.4)
material('white', (.80, .80, .78), .42, 0, chip=.28, grime=.62, streak=.05, **k); material('white2', (.60, .61, .61), .48, 0, chip=.35, grime=.7, streak=.08, **k); material('grey', (.23, .24, .25), .5, 0, chip=.5, grime=1., **k)
material('red', (.42, .030, .024), .42, 0, chip=.6, grime=1., **k); material('orange', (.72, .27, .025), .5, 0, chip=.7, grime=.8, **k); material('seam', (.035, .037, .04), .7, .2, grime=.4)
material('floorw', (.74, .74, .72), .38, 0, under=(.2, .2, .2), under_m=.6, under_r=.5, chip=.2, grime=.7, bump=.4)
for n_ in ('white', 'white2', 'floorw', 'grey', 'red'):       # calmer mottling than the kit's default
    for q in bpy.data.materials[n_].node_tree.nodes:
        if q.type == 'MAP_RANGE' and abs(q.inputs['To Max'].default_value-.35) < 1e-4: q.inputs['To Max'].default_value = .13
W = Matrix(((0, 0, -1, 0), (-1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))       # drawing on a wall: local x = -Y, y = up, z = into the room
def fp(n, poly, x, th, mat, bev=.02, holes=()): return plate(n, ccw(poly), list(holes), th, mat, W @ T(0, 0, -x+th/2), bev)     # flat plate whose back is at depth x
def rect(x0, y0, x1, y1): return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
def wb(n, u, v, w, h, x0, x1, mat, bev=.02): return box(n, (abs(x1-x0), w, h), T((x0+x1)/2, -u, v), mat, bev, 1)     # box by wall coordinates and depth range
def wbolts(n, spots, x, r=.03, mat='steel', head='hex'): return bolts(n, [((x, -u, v), (-1, 0, 0)) for u, v in spots], r, mat, head)
def corners(p, d): return inset(p, d)
def stencil(n, s, size, u, v, x, mat='grey', rot=0): return text(n, s, size, mat, W @ T(u, v, -x) @ Rz(rot), .002)
PK = {}
def mod(n): PK[n] = (0, 20.*len(PK), 0); section(n)
# ------------------------------------------------------------ window bay
mod('10_bay')
A, Z0, Z1, C = 4.15, 1.8, 8.05, 1.75
OCT = [(-A+C, Z0), (A-C, Z0), (A, Z0+C), (A, Z1-C), (A-C, Z1), (-A+C, Z1), (-A, Z1-C), (-A, Z0+C)]; ex = lambda d: inset(OCT, -d)
fp('core', rect(-6, 0, 6, 9), 1.6, .95, 'white2', .03, [ex(.16)]); fp('step', rect(-5.98, .02, 5.98, 8.98), .66, .16, 'seam', .02, [ex(.30)])
a, b, c, d, e2, f2 = ex(0), ex(.18), ex(.24), ex(.66), ex(.70), ex(.98)
for i in range(8):
    j = (i+1) % 8; L = math.dist(a[i], a[j]); q = lambda p, r, g: inset([p[i], p[j], r[j], r[i]], g)
    fp(f'in{i}', q(a, b, .015), 1.45, 1.05, 'white', .03)                                  # lining, set back
    s = q(c, d, .035); fp(f'fr{i}', s, .5, .46, 'white', .045)                              # the thick front frame
    fp(f'fo{i}', q(e2, f2, .03), .5, .24, 'white2', .03)
    m = Vector(((s[0][0]+s[1][0]+s[2][0]+s[3][0])/4, (s[0][1]+s[1][1]+s[2][1]+s[3][1])/4)); an = math.atan2(a[j][1]-a[i][1], a[j][0]-a[i][0]); u = Vector((math.cos(an), math.sin(an))); nrm = Vector((u.y, -u.x))
    def loc(du, dn): p = m+u*du+nrm*dn; return (p.x, p.y)
    fp(f'fd{i}', [loc(-L*.30, -.10), loc(L*.30, -.10), loc(L*.26, .10), loc(-L*.26, .10)], .05, .07, ('grey', 'white2', 'white', 'white2')[i % 4], .015)
    wbolts(f'fb{i}', [loc(e*L*.40, f) for e in (-1, 1) for f in (-.12, .12)]+[loc(e*L*.18, 0) for e in (-1, 1)], .035 if 0 else .04, .028)
    n = max(2, round(L/1.1))
    for h in range(n):                                                                       # ribs across the lining
        p = Vector(a[i]).lerp(Vector(a[j]), (h+.5)/n)-nrm*.02; box(f'rb{i}{h}', (.34, .16, .62 if h % 2 else .8), W @ T(p.x, p.y, -.95) @ Rz(math.degrees(an)), 'white2' if h % 2 else 'grey', .02, 1)
    if L > 3: cyl(f'pi{i}', W @ Vector((*loc(-L*.38, -.36), -.46)), W @ Vector((*loc(L*.38, -.36), -.46)), .045, 'gunmetal', 10, 0)
for s in (1, -1):                                                                            # corner plates
    for v, tri in enumerate(([(4.86, 8.92), (3.0, 8.92), (4.86, 7.05)], [(4.86, 1.7), (4.86, 2.9), (3.62, 1.7)])):
        for i, p in enumerate(tile([(s*x, y) for x, y in tri], .5, rnd, 0)): 
            p = inset(p, .03); th = rnd.uniform(.12, .34)
            if area2(p) > .08: fp(f'cp{s}{v}{i}', p, .5, th, rnd.choice(('white', 'white', 'white2', 'grey')), .02); wbolts(f'cb{s}{v}{i}', [q for q in inset(p, .11)][:3], .5-th, .026)
for s in (1, -1):
    for v, (p, q) in enumerate((((3.05, 8.62), (4.62, 7.05)), ((3.62, 1.95), (4.62, 2.95)))): [cyl(f'dg{s}{v}{i}', W @ Vector((s*(p[0]+g), p[1]+g*(1 if v == 0 else -1), -.18)), W @ Vector((s*(q[0]+g), q[1]+g*(1 if v == 0 else -1), -.18)), (.05, .03)[i], ('gunmetal', 'orange')[i], 10, 0) for i, g in enumerate((.02, .12))]
fp('top', rect(-2.9, 8.79, 2.9, 8.98), .5, .34, 'white', .02)
for i, y in enumerate((-1.9, 0, 1.9)): wb(f'tr{i}', y, 8.62, 1.25, .22, .34, -.02, ('white2', 'red', 'white2')[i], .02); wbolts(f'tb{i}', [(y+e*.52, 8.62) for e in (-1, 1)], -.02, .025)
box('cor', (1.3, 12, .74), T(.95, 0, 9.38), 'seam', 0); [box(f'co{i}', (.12, 2.92, .60), T(.26, -4.5+3*i, 9.36), ('white', 'white2')[i % 2], .03, 1) for i in range(4)]; [bolts(f'cob{i}', [((.20, -4.5+3*i+e*1.3, 9.36+f*.2), (-1, 0, 0)) for e in (-1, 1) for f in (-1, 1)], .032) for i in range(4)]
# sill: a low console, four cabinets
box('sb', (.95, 9.7, 1.5), T(.62, 0, .75), 'seam', .02, 1); loft('sc', [[(-.42, y, .0), (-.42, y, .34), (-.18, y, .62), (-.18, y, 1.25), (.05, y, 1.52), (.7, y, 1.52), (.7, y, 0)] for y in (-4.8, 4.8)], 'white2', bevel=.03)
for i in range(4):
    y = -3.6+2.4*i; sg = 1 if i % 2 else -1; wb(f'k{i}', -y, .93, 2.24, .50, -.16, -.30, 'white', .03); wb(f'kt{i}', -y, .17, 2.24, .27, -.40, -.50, 'white', .03); box(f'ks{i}', (.06, 2.24, .30), T(-.32, y, .49) @ Ry(40), 'grey', .01, 1)
    box(f'tt{i}', (.56, 2.2, .10), T(.36, y, 1.56), 'white', .025, 1)
    if i in (0, 3): wb(f'rd{i}', -y, .93, 1.45, .30, -.29, -.335, 'red', .015); vent(f'v{i}', W @ T(-y, .93, .34), .8, .2, 4, 'black', 'gunmetal', .03)
    else: [wb(f'cn{i}{e}', -y-.72+.48*e, .93, .36, .32, -.29, -.36-.05*(e % 2), ('grey', 'white2', 'gunmetal', 'white2')[(e+i) % 4], .015) for e in range(4)]; wb(f'gg{i}', -y, 1.13, 1.5, .03, -.29, -.32, 'orange', .005)
    wbolts(f'kb{i}', [(-y+e*1.04, f) for e in (-1, 1) for f in (.75, 1.11)], -.30, .025); [cyl(f'kc{i}{e}', (.2+.16*e, y-.9, 1.60), (.2+.16*e, y+.9-.5*e, 1.60), (.06, .04, .05)[e], ('gunmetal', 'orange', 'steel')[e], 10, 0) for e in range(3)]; [box(f'kl{i}{e}', (.52, .10, .12), T(.36, y+e*.62, 1.63), 'grey', .015, 1) for e in (-1, 1)]
stencil('st', 'BAY 4', .20, 3.6, .93, -.342, 'white')
# ------------------------------------------------------------ pier over the joint
mod('11_pier')
def pr(x0, y, c=.18): return [(1.6, -y), (x0+c, -y), (x0, -y+c), (x0, y-c), (x0+c, y), (1.6, y)]
loft('c', [[(x, y, z) for x, y in pr(-.28, 1.05)] for z in (0, 9)], 'white2', bevel=.02)
loft('ft', [[(x, y, z) for x, y in pr(e, f, .25)] for z, e, f in ((0, -.70, 1.2), (.55, -.70, 1.2), (.95, -.46, 1.12), (1.15, -.46, 1.12))], 'white', bevel=.03); loft('hd', [[(x, y, z) for x, y in pr(e, f, .25)] for z, e, f in ((7.95, -.40, 1.12), (8.2, -.66, 1.2), (9.74, -.66, 1.2))], 'white', bevel=.03)
R0, R1 = 2.75, 5.75
for i, (z0, z1) in enumerate(((1.2, 2.5), (6.0, 7.9))):
    for s in (1, -1): wb(f'sd{i}{s}', s*.72, (z0+z1)/2, .56, z1-z0-.06, -.26, -.44, 'white', .04); wbolts(f'sb{i}{s}', [(s*.72+e*.2, z) for e in (-1, 1) for z in (z0+.16, z1-.16)], -.44, .027)
for s in (1, -1): wb(f'sm{s}', s*.80, (R0+R1)/2-.0, .42, R1-R0+.42, -.26, -.52, 'white', .05); [wb(f'sn{s}{i}', s*.80, R0+.35+.75*i, .30, .10, -.51, -.56, ('grey', 'white2')[i % 2], .01) for i in range(4)]
wb('rf', 0, (R0+R1)/2, 1.16, R1-R0+.42, -.26, -.36, 'white2', .02)
fp('rr', cham(rect(-.55, R0-.18, .55, R1+.18), .18), -.34, .24, 'red', .03, [cham(rect(-.34, R0+.08, .34, R1-.08), .12)]); wb('rk', 0, (R0+R1)/2, .7, R1-R0-.1, -.34, -.355, 'dark', 0)
for i, (z, h) in enumerate(((3.25, .62), (4.25, 1.05), (5.2, .5))): cyl(f'rc{i}', (-.44, .10*(-1)**i, z-h/2), (-.44, .10*(-1)**i, z+h/2), .15, 'steel' if i == 1 else 'red', 20, .02); [cyl(f'ru{i}{e}', (-.44, .10*(-1)**i, z+e*h*.42-.04), (-.44, .10*(-1)**i, z+e*h*.42+.04), .175, 'gunmetal', 20, .01) for e in (-1, 1)]
for i in range(3): hose(f'rh{i}', [(-.40, -.25+.1*i, R0+.1), (-.50, -.27+.08*i, 3.6), (-.46, -.22+.1*i, 4.7), (-.40, .26-.08*i, R1-.1)], .026, ('black', 'orange', 'rubber')[i], 4, 6)
wbolts('rb', [(e*.45, R0+.1+i*.47) for e in (-1, 1) for i in range(7)], -.58, .024)
wb('lf', 0, 6.95, .52, 1.75, -.26, -.40, 'grey', .03); wb('lg', 0, 6.95, .16, 1.45, -.39, -.415, 'glow1', 0); [wb(f'lb{i}', 0, 6.35+.6*i, .36, .05, -.40, -.45, 'gunmetal', .01) for i in range(3)]
wb('ub', 0, 1.85, .62, 1.05, -.26, -.42, 'grey', .03); vent('uv', W @ T(0, 1.85, .43), .5, .8, 7, 'black', 'gunmetal', .04)
wb('hb', 0, 8.62, 1.3, .34, -.65, -.74, 'white2', .02); wb('hr', 0, 8.62, .5, .14, -.73, -.765, 'red', .01); wb('fb', 0, .30, 1.7, .30, -.69, -.76, 'grey', .02); wbolts('hbb', [(e*.55, 8.62) for e in (-1, 1)]+[(e*.72, .30) for e in (-1, 1)], -.75, .035)
for s in (1, -1): cyl(f'sp{s}', (.02, s*1.10, 1.1), (.02, s*1.10, 8.0), .06, 'gunmetal', 10, 0); cyl(f'sq{s}', (.20, s*1.09, 1.1), (.20, s*1.09, 8.0), .035, 'orange', 8, 0); [box(f'sk{s}{i}', (.4, .12, .14), T(.1, s*1.11, 1.8+1.35*i), 'grey', .015, 1) for i in range(5)]
for s in (1, -1):
    for i, z in enumerate((2.1, 3.5, 5.0, 6.6)): box(f'fl{s}{i}', (.62, .10, 1.05), T(.95, s*1.08, z), ('white', 'grey', 'white', 'white2')[i], .03, 1); box(f'fm{s}{i}', (.34, .06, .34), T(.95, s*1.14, z+.2), ('grey', 'red', 'white2', 'grey')[i], .015, 1)
stencil('st', 'P-07', .15, 0, 8.36, -.665)
# ------------------------------------------------------------ solid wall with a blast door
mod('12_wall')
D0, D1, DH = 3.0, 3.75, 6.6; dr = lambda e, c: cham(rect(-D0-e, -.0, D0+e, DH+e), c, {2, 3}); fp('core', rect(-6, 0, 6, 9), 1.6, 1.15, 'white2', .02); fp('sm', rect(-5.98, .02, 5.98, 8.98), .46, .06, 'seam', 0, [cham(rect(-D0, .3, D0, DH), .9, {2, 3})])
o_, i_ = cham(rect(-D0-.72, 0, D0+.72, DH+.72), 1.2, {2, 3}), cham(rect(-D0, 0, D0, DH), .9, {2, 3})
for i in range(len(o_)):
    j = (i+1) % len(o_)
    if o_[i][1] == 0 and o_[j][1] == 0: continue
    p = inset([i_[i], i_[j], o_[j], o_[i]], .03); fp(f'fr{i}', p, .42, .62, 'white', .05); g = inset(p, .2); fp(f'fi{i}', g, -.19, .05, ('grey', 'white2')[i % 2], .015) if area2(ccw(g)) > .05 else 0; wbolts(f'fb{i}', inset(p, .11), -.2, .035)
# two leaves that bite into each other
zz = [(.0, .0), (.0, 1.4), (.55, 1.95), (.55, 3.6), (-.55, 4.7), (-.55, 6.0), (-.55, 6.58)]
lt = ccw([(-2.98, .02)]+[(x-.03, max(y, .02)) for x, y in zz]+[(-2.12, 6.58), (-2.98, 5.72)]); rt = ccw([(2.98, .02), (2.98, 5.72), (2.12, 6.58)]+[(x+.03, max(y, .02)) for x, y in zz[::-1]])
for n, lf in (('l', lt), ('r', rt)):
    fp('d'+n, lf, .42, .22, 'white2', .03)
    for i, p in enumerate(tile(inset(lf, .16), 1.9, rnd, 0)):
        p = cham(inset(p, .05), .14, {rnd.randrange(4)}); th = rnd.uniform(.07, .16)
        if area2(p) > .15: fp(f'dp{n}{i}', p, .20, th, rnd.choice(('white', 'white', 'white', 'grey')), .025); wbolts(f'db{n}{i}', inset(p, .13), .20-th, .032)
for i in range(6): x = -2.6+.42*i; fp(f'hz{i}', [(x, .30), (x+.2, .30), (x+.42, .72), (x+.22, .72)], .035, .012, 'orange', .002); fp(f'hy{i}', [(-x, .30), (-x-.2, .30), (-x-.42, .72), (-x-.22, .72)], .035, .012, 'orange', .002)
fp('lk', cham(rect(-.62, 2.35, 1.7, 3.35), .25), .08, .16, 'red', .03); wb('lk2', .54, 2.85, 1.3, .36, -.07, -.14, 'gunmetal', .03); [cyl(f'lc{i}', (-.08, -.2-.34*i, 2.85), (-.2, -.2-.34*i, 2.85), .12, 'steel', 20, .015) for i in range(3)]; wbolts('lb', [(-.45, 2.5), (1.5, 2.5), (-.45, 3.2), (1.5, 3.2)], -.08, .035)
for s in (1, -1):
    for i, (z0, z1, m) in enumerate(((.1, 1.5, 'white'), (1.56, 4.0, 'white2'), (4.06, 6.4, 'white'), (6.46, 7.2, 'grey'))): wb(f'sp{s}{i}', s*4.30, (z0+z1)/2, .92, z1-z0, .42, .20-.05*(i % 2), m, .035); wbolts(f'sq{s}{i}', [(s*4.30+e*.36, z) for e in (-1, 1) for z in (z0+.12, z1-.12)], .20-.05*(i % 2), .03)
    vent(f'vt{s}', W @ T(s*4.30, 5.25, -.17), .66, 1.5, 9, 'black', 'gunmetal', .07); wb(f'wl{s}', s*3.36, 7.02, .46, .30, -.18, -.30, 'gunmetal', .03); wb(f'wg{s}', s*3.36, 7.02, .32, .17, -.29, -.36, 'glow2', .02); [wb(f'wc{s}{i}', s*3.36-.1+.2*i, 7.02, .025, .24, -.29, -.385, 'black', .004) for i in range(2)]
    for i in range(3): hose(f'pp{s}{i}', [(.12, -s*(3.98+.14*i), 4.0), (.02, -s*(3.98+.14*i), 3.4), (.02, -s*(4.02+.18*i), 2.4), (.12, -s*(4.02+.18*i), 1.6)], .045, ('gunmetal', 'orange', 'black')[i], 4, 7)
    wb(f'cp{s}', s*4.55, 2.8, .32, .5, .2, .02, 'grey', .02)
box('cor', (1.3, 12, .74), T(.95, 0, 9.38), 'seam', 0); [box(f'co{i}', (.12, 2.92, .60), T(.26, -4.5+3*i, 9.36), ('white', 'white2')[i % 2], .03, 1) for i in range(4)]; [bolts(f'cob{i}', [((.20, -4.5+3*i+e*1.3, 9.36+f*.2), (-1, 0, 0)) for e in (-1, 1) for f in (-1, 1)], .032) for i in range(4)]
fp('tp', rect(-5.95, 7.45, 5.95, 8.95), .42, .22, 'white2', .03); [wb(f'tq{i}', -4.0+2.0*i, 8.2, 1.86, 1.25, .21, (.10, .02)[i % 2], ('white', 'white2')[i % 2], .035) for i in range(5)]; vent('tv', W @ T(0, 8.2, -.0), 1.4, .8, 6, 'black', 'gunmetal', .06); cyl('tc', (-.02, -5.9, 7.42), (-.02, 5.9, 7.42), .09, 'gunmetal', 12, 0); [box(f'tk{i}', (.36, .16, .26), T(.05, -4.4+2.2*i, 7.42), 'grey', .02, 1) for i in range(5)]
stencil('st', 'BAY 4', .55, -1.9, 4.3, .02) if 0 else stencil('st', '04', .7, 2.0, 8.2, .015)
# ------------------------------------------------------------ deck tiles: plates over a dark slab, seams half a gap from the edge so tiles meet
def deck(n, regions, seed, lined=True):
    r = random.Random(seed); box('sl', (12, 12, .24), T(0, 0, -.18), 'seam', 0); i = 0
    for reg, amin in regions:
        for p in tile(reg, amin, r, 0, 1.):
            q = inset(p, .022); big = area2(q) > 1.2; q = cham(q, .18, {r.randrange(4)}) if big and r.random() < .5 else q
            plate(f'p{i}', q, [], .06, 'floorw' if r.random() < .86 else 'white2', T(0, 0, -.03), .010); xs = [v[0] for v in q]; ys = [v[1] for v in q]; w, h = max(xs)-min(xs), max(ys)-min(ys); cx, cy = (max(xs)+min(xs))/2, (max(ys)+min(ys))/2
            if big:
                bolts(f'b{i}', [((x, y, -.004), (0, 0, 1)) for x, y in inset(q, .13)], .028, 'gunmetal', 'cap')
                for e in range(r.randrange(1, 4)):                              # short dark slots, as if for clamps
                    a = r.random() < .5; L = r.uniform(.18, .5); x, y = cx+r.uniform(-.32, .32)*w, cy+r.uniform(-.32, .32)*h
                    if abs(y-4.45) > .4: box(f's{i}{e}', (L if a else .035, .035 if a else L, .004), T(x, y, .001), 'seam', 0); r.random() < .4 and box(f't{i}{e}', (.035 if a else L*.5, L*.5 if a else .035, .004), T(x+(L/2 if a else L*.25), y+(L*.25 if a else L/2), .001), 'seam', 0)
            i += 1
    for y, w in ((4.45, .11), (4.62, .03)): box(f'ln{y}', (12, w, .004), T(0, y, .001), 'orange', 0)
def grille(n, x, y, w, h, m=11): box(n+'d', (w, h, .01), T(x, y, -.05), 'dark', 0); [box(f'{n}{i}', (.05, h, .05), T(x-w/2+w*(i+.5)/m, y, -.03), 'gunmetal', .005, 1) for i in range(m)]; [box(f'{n}r{s}', (w+.1, .06, .05), T(x, y+s*(h/2+.03), -.025), 'grey', .008, 1) for s in (1, -1)]; [box(f'{n}q{s}', (.06, h, .05), T(x+s*(w/2+.03), y, -.025), 'grey', .008, 1) for s in (1, -1)]
def rc(x0, y0, x1, y1): return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
mod('13_deck'); deck('d', [(rc(-6, -6, 0, -2), 2.6), (rc(0, -6, 6, -3), 3.), (rc(-6, -2, -2, 3), 3.), (rc(-2, -2, 6, 3), 3.2), (rc(0, -3, 3.4, -2), 1.), (rc(5, -3, 6, -2), 1.), (rc(-6, 3, 6, 6), 3.4)], 5); grille('g', 4.2, -2.5, 1.46, .86)
box('rpd', (1.7, .86, .008), T(-4.3, -4.6, .000), 'seam', 0); plate('rp', cham(rc(-5.1, -4.99, -3.5, -4.21), .14), [], .03, 'red', T(0, 0, -.004), .008); bolts('rpb', [((x, y, .008), (0, 0, 1)) for x in (-4.98, -4.3, -3.62) for y in (-4.87, -4.33)], .026, 'steel', 'cap'); [box(f'rps{e}', (.5, .035, .004), T(-4.3, -4.72+.12*e, .012), 'seam', 0) for e in range(3)]
stencil_f = lambda n, s, size, x, y, a=0, m='grey': text(n, s, size, m, T(x, y, .003) @ Rz(a), .002); stencil_f('fs', 'KEEP CLEAR', .22, -3.2, 4.95)
mod('14_hatch'); R = 3.45; oc = lambda r: [(r*math.cos(rad(22.5+45*i))/math.cos(rad(22.5)), r*math.sin(rad(22.5+45*i))/math.cos(rad(22.5))) for i in range(8)]
box('sl', (12, 12, .10), T(0, 0, -.25), 'seam', 0); r = random.Random(9); O = oc(R+.42); i = 0
for reg in ([(-6, -6), (6, -6)], [(6, -6), (6, 6)], [(6, 6), (-6, 6)], [(-6, 6), (-6, -6)]): pass
S_ = R+.42; bands = [rc(-6, -6, 6, -S_), rc(-6, S_, 6, 6), rc(-6, -S_, -S_, S_), rc(S_, -S_, 6, S_)]+[[p for p in ccw([(sx*S_, sy*S_), (sx*S_, sy*S_*math.tan(rad(22.5))), (sx*S_*math.tan(rad(22.5)), sy*S_)])] for sx in (1, -1) for sy in (1, -1)]
for reg in bands:
    for p in tile(reg, 2.6, r, 0, 1.):
        q = inset(p, .022); plate(f'p{i}', q, [], .06, 'floorw' if r.random() < .86 else 'white2', T(0, 0, -.03), .010); bolts(f'b{i}', [((x, y, -.004), (0, 0, 1)) for x, y in inset(q, .13)], .028, 'gunmetal', 'cap') if area2(q) > .9 else 0; i += 1
box('su', (12, 12, .02), T(0, 0, -.19), 'seam', 0)
plate('fr', oc(S_-.02), [oc(R+.06)], .10, 'grey', T(0, 0, -.05), .02); bolts('fb', [((((R+.24)*math.cos(rad(a_))), (R+.24)*math.sin(rad(a_)), -.004), (0, 0, 1)) for a_ in range(0, 360, 15)], .035, 'steel', 'cap')
plate('rg', oc(R), [oc(R-.42)], .12, 'red', T(0, 0, -.075), .025)
for i in range(8):                                                             # eight red leaves round a hub
    p = [oc(R-.48)[i], oc(R-.48)[(i+1) % 8], oc(.92)[(i+1) % 8], oc(.92)[i]]; p = inset(p, .035); plate(f'lf{i}', p, [], .08, 'red', T(0, 0, -.085), .025); g = inset(p, .24); plate(f'lg{i}', g, [], .05, 'red', T(0, 0, -.04), .015); a_ = 45+45*i
    bolts(f'lb{i}', [((x, y, -.046), (0, 0, 1)) for x, y in inset(p, .12)], .03, 'steel', 'cap'); [box(f'ls{i}{e}', (.05, .62, .006), Rz(a_) @ T(1.55+.32*e, 0, -.012), 'seam', 0) for e in range(4)]
plate('hb', oc(.84), [], .10, 'grey', T(0, 0, -.06), .025); plate('hc', circle_pts(.5, 32), [], .05, 'red', T(0, 0, -.025), .015); bolts('hd', [((.68*math.cos(rad(a_)), .68*math.sin(rad(a_)), -.012), (0, 0, 1)) for a_ in range(0, 360, 45)], .045, 'steel', 'hex')
for y, w in ((4.45, .11), (4.62, .03)): box(f'ln{y}', (12, w, .004), T(0, y, .001), 'orange', 0)
for a_ in (0, 90, 180, 270): plate(f'ar{a_}', [(4.15, -.35), (4.6, 0), (4.15, .35), (4.05, .25), (4.35, 0), (4.05, -.25)], [], .004, 'orange', Rz(a_) @ T(0, 0, .001), .0005) if a_ != 90 else 0
stencil_f('fs', 'LIFT 2', .26, -4.9, -4.9)
# ------------------------------------------------------------ ceiling
mod('15_rib'); loft('b', [[(-.42, y, 9.1), (.42, y, 9.1), (.6, y, 9.45), (.6, y, 10.4), (-.6, y, 10.4), (-.6, y, 9.45)] for y in (-6, 6)], 'white2', bevel=.0)
for i in range(5):
    y = -4.8+2.4*i
    for s in (1, -1): box(f'p{i}{s}', (.10, 2.3, .78), T(s*.62, y, 9.95), 'white' if (i+s) % 2 else 'white2', .03, 1); box(f'q{i}{s}', (.08, 1.5, .26), T(s*.66, y, 9.95), 'grey', .015, 1); bolts(f'b{i}{s}', [((s*.67, y+e*1.0, 9.95+f*.28), (s, 0, 0)) for e in (-1, 1) for f in (-1, 1)], .032)
    for s in (1, -1): box(f'u{i}{s}', (.22, 2.2, .07), T(s*.29, y, 9.07), 'white', .02, 1)
box('lh', (.32, 11.0, .06), T(0, 0, 9.08), 'gunmetal', .01, 1); [box(f'lg{i}', (.20, 2.9, .03), T(0, -3.6+3.6*i, 9.04), 'glow1', 0) for i in range(3)]; [box(f'lk{i}', (.36, .14, .10), T(0, -5.4+3.6*i, 9.05), 'grey', .015, 1) for i in range(4)]
[cyl(f'c{s}', (s*.5, -6, 9.2), (s*.5, 6, 9.2), .05, 'gunmetal' if s > 0 else 'orange', 10, 0) for s in (1, -1)]
mod('16_roof'); box('sl', (12, 12, .2), T(0, 0, 9.82), 'seam', 0)
for i, p in enumerate(tile(rc(-6, -6, 6, 6), 5., random.Random(3), 0, 1.)):
    q = inset(p, .04); hh = rnd.uniform(.05, .10); plate(f'p{i}', q, [], hh, rnd.choice(('white2', 'white2', 'white', 'grey')), T(0, 0, 9.72-hh/2), .02); bolts(f'b{i}', [((x, y, 9.72-hh), (0, 0, -1)) for x, y in inset(q, .2)], .04, 'gunmetal', 'cap')
for i, y in enumerate((-3.4, -3.1, 2.6)): cyl(f'c{i}', (-6, y, 9.56), (6, y, 9.56), (.09, .05, .12)[i], ('gunmetal', 'orange', 'grey')[i], 10, 0); [box(f'k{i}{e}', (.16, .3, .22), T(-4+4*e, y, 9.6), 'grey', .02, 1) for e in range(3)]
# ------------------------------------------------------------ cover
mod('20_crate'); SC[0] = 1.2; X, Y, Z = 1.2, 2.6, 1.35
box('c', (X-.12, Y-.12, Z-.10), T(0, 0, Z/2), 'grey', .03, 1); [box(f'ft{s}', (X-.2, .28, .1), T(0, s*.85, .05), 'black', .015, 1) for s in (1, -1)]
for sx in (1, -1):
    for sy in (1, -1):
        for z in (.05+.13, Z-.13): box(f'cn{sx}{sy}{z}', (.26, .26, .26), T(sx*(X/2-.13), sy*(Y/2-.13), z), 'orange', .035, 2); bolts(f'cb{sx}{sy}{z}', [((sx*X/2, sy*(Y/2-.13), z), (sx, 0, 0)), ((sx*(X/2-.13), sy*Y/2, z), (0, sy, 0))], .025)
        box(f'cv{sx}{sy}', (.14, .14, Z-.6), T(sx*(X/2-.08), sy*(Y/2-.08), Z/2), 'white2', .02, 1)
    for i in range(3): box(f'sp{sx}{i}', (.07, .62, .82), T(sx*(X/2-.045), -.70+.70*i, Z/2), 'white', .02, 2); box(f'sq{sx}{i}', (.03, .40, .16 if i != 1 else .5), T(sx*(X/2-.008), -.70+.70*i, Z/2+(.2 if i != 1 else 0)), ('grey', 'white2', 'grey')[i], .008, 1); bolts(f'sb{sx}{i}', [((sx*(X/2-.01), -.70+.70*i+e*.25, Z/2+f*.35), (sx, 0, 0)) for e in (-1, 1) for f in (-1, 1)], .016, 'steel', 'cap')
    for y in (-.70, .70): cyl(f'hd{sx}{y}', (sx*(X/2+.02), y-.13, .5), (sx*(X/2+.02), y+.13, .5), .018, 'gunmetal', 10, 0); [box(f'hk{sx}{y}{e}', (.06, .04, .05), T(sx*(X/2), y+e*.13, .5), 'gunmetal', .006, 1) for e in (-1, 1)]
    for z in (.10, Z-.07): box(f'rl{sx}{z}', (.08, Y-.54, .10), T(sx*(X/2-.05), 0, z), 'white2', .015, 1)
for sy in (1, -1): box(f'ep{sy}', (.62, .07, .82), T(0, sy*(Y/2-.045), Z/2), 'white', .02, 2); vent(f'ev{sy}', T(0, sy*(Y/2-.005), Z/2+.12) @ Rx(-90*sy), .42, .32, 5, 'black', 'gunmetal', .03); box(f'el{sy}', (.36, .03, .07), T(0, sy*(Y/2-.0), .42), 'red', .008, 1)
box('ld', (X-.34, Y-.5, .06), T(0, 0, Z-.04), 'white', .02, 2); [box(f'lr{i}', (X-.5, .09, .04), T(0, -.8+.4*i, Z-.012), 'white2', .012, 1) for i in range(5)]
text('t', 'BAY 4', .13, 'grey', T(-X/2+.008, 0, Z/2) @ Rz(-90) @ Rx(90), .002); text('t2', 'BAY 4', .13, 'grey', T(X/2-.008, 0, Z/2) @ Rz(90) @ Rx(90), .002)
mod('21_barrier'); Y, Z = 3.6, 1.05
for i in range(3):
    y = -1.2+1.2*i; x = -.02 if i % 2 else .02; box(f'c{i}', (.20, 1.12, .84), T(x, y, .60), 'black', .03, 2)
    for s in (1, -1): plate(f'w{i}{s}', cham(rect(-.48, -.34, .48, .30), .10), [stadium((0, .0), .5, .10)], .05, 'white' if s*(i-1) < 1 else 'white2', T(x+s*.115, y, .62) @ W if s < 0 else T(x+s*.115, y, .62) @ Rz(180) @ W, .010); box(f'r{i}{s}', (.03, .46, .08), T(x+s*.105, y, .62), 'orange', .005, 1); bolts(f'b{i}{s}', [((x+s*.14, y+e*.41, .62+f*.24), (s, 0, 0)) for e in (-1, 1) for f in (-1, .82)], .018, 'steel', 'cap')
    box(f't{i}', (.26, 1.10, .07), T(x, y, 1.015), 'gunmetal', .015, 2)
    for s in (1, -1): loft(f'l{i}{s}', [[(x+s*.10, y+e*.36-.05, z0), (x+s*.35, y+e*.36-.05, .0), (x+s*.35, y+e*.36-.05, .05), (x+s*.10, y+e*.36-.05, .48)][::1]+[] for e in (0,) for z0 in (.36,)]+[[(x+s*.10, y+.05, .36), (x+s*.35, y+.05, .0), (x+s*.35, y+.05, .05), (x+s*.10, y+.05, .48)]], 'gunmetal', bevel=.008); box(f'fp{i}{s}', (.14, .30, .03), T(s*.28, y, .015), 'black', .006, 1)
for y in (-.6, .6): cyl(f'h{y}', (0, y, .16), (0, y, 1.03), .055, 'steel', 18, .008); [cyl(f'hh{y}{z}', (0, y, z-.05), (0, y, z+.05), .075, 'gunmetal', 18, .008) for z in (.28, .62, .94)]
for s in (1, -1): box(f'e{s}', (.24, .06, .86), T(.02, s*1.77, .60), 'orange', .015, 2)
SC[0] = 3.
for c_, d_ in PK.items(): shift(c_, d_)
import json; json.dump(PK, open(HERE+'/park.json', 'w')); save(HERE+'/out/slip.blend')
