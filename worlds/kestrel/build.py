"""KESTREL, an original blue and white gunship. Forward -X, up +Z, metres, about 12 long. Right wing and nacelle are mirrored by the game."""
import sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from shipkit import *
SC[0] = 1.9; reset(); base_library(.8); random.seed(5)
YL = (.72, .40, .02); BLU = (.190, .245, .345); WH = (.66, .68, .71)
kw = dict(under=(.34, .35, .37), under_m=.9, under_r=.36, chip=.55, grime=.75, streak=.18, flow='x', bump=.35)
bands = [(YL, [(1, 0, 0, a), (-1, 0, 0, -a-.045)], False) for a in (-2.62, 1.02)]
material('white', WH, .36, .08, zones=bands, **kw); material('white2', (.50, .53, .58), .40, .1, zones=bands, **kw); material('blue', BLU, .34, .45, **kw); material('blue2', (.265, .325, .430), .36, .45, **kw); material('blue3', (.055, .070, .100), .36, .4, **kw); material('yellow', YL, .42, 0, **{**kw, 'chip': .8}); material('burnt', (.17, .12, .10), .40, 1, grime=.7, bump=.4); material('cloth', (.05, .055, .065), .85, 0, grime=.6); material('red', (.45, .03, .015), .4, 0, **kw)
def pick(main, *alt, p=.88): return lambda: main if rnd.random() < p else rnd.choice(alt)
wm = pick('white', 'white2', 'white2', 'blue2'); bm_ = pick('blue', 'blue2', 'blue2', 'blue3', p=.72); b2 = pick('blue2', 'blue', 'white2', p=.80); dk = pick('black', 'blue3', 'satin', p=.7)
# ------------------------------------------------------------ hull
section('10_hull')
st = [(-3.78, (.40, .80), (.70, .28), (.70, -.28), (.46, -.62)), (-3.15, (.50, .92), (.86, .34), (.86, -.32), (.58, -.70)), (-1.0, (.56, 1.0), (.92, .36), (.92, -.34), (.62, -.74)), (.9, (.52, 1.0), (.86, .36), (.86, -.30), (.58, -.68)), (3.0, (.40, .90), (.50, .48), (.46, -.18), (.36, -.50)), (4.35, (.26, .70), (.32, .40), (.32, -.05), (.24, -.30))]
rings = [sym([(x, y, z) for y, z in p]) for x, *p in st]; core = loft('core', rings, 'satin'); tc = bvh(core)
hull('f', tc, rings, {0: None, 1: None, 2: bm_, 3: dk, 4: bm_, 5: None, 6: None, 7: b2}, wm, .55, thick=.035)
box('neck', (.10, 1.30, 1.34), T(-3.80, 0, .10), 'black', .03)
# chin and cockpit tub
ch = [(-6.12, (.20, -.09), (.24, -.16), (.22, -.26), (.12, -.33)), (-5.1, (.50, .03), (.55, -.05), (.50, -.38), (.30, -.54)), (-3.82, (.70, .13), (.75, .03), (.68, -.42), (.44, -.63))]
cr = [sym([(x, y, z) for y, z in p]) for x, *p in ch]; chin = loft('chin', cr, 'satin'); tn = bvh(chin); hull('c', tn, cr, {0: dk, 1: wm, 2: bm_, 3: dk, 4: bm_, 5: wm, 6: dk}, wm, .13, thick=.028, r=.009); box('ntip', (.10, .36, .16), T(-6.14, 0, -.205), 'gunmetal', .03); [cyl(f'nl{s}', (-6.20, s*.10, -.20), (-6.18, s*.10, -.20), .035, 'glow1', 20, 0) for s in (1, -1)]
A, B, C, D, E_ = (-6.02, .19, -.06), (-5.0, .27, .60), (-3.86, .37, .84), (-3.84, .70, .17), (-5.05, .50, .06); mr = lambda p: (p[0], -p[1], p[2]); L3 = lambda a, b, u: tuple(Vector(a).lerp(Vector(b), u))
BM, CM, DM = L3(B, C, .5), L3(E_, D, .5), None
for s in (1, -1):
    q = (lambda p: p) if s > 0 else mr; o = (0, s, .4)
    for n, a, b, w in (('ab', A, B, .06), ('bc', B, C, .075), ('cd', C, D, .10), ('ed', E_, D, .085), ('ae', A, E_, .07), ('be', B, E_, .05), ('mm', BM, CM, .045)): beam(f'k{n}{s}', q(a), q(b), w, .055, o, 'black' if n in ('be', 'mm') else 'blue3', .012)
    bolts(f'kb{s}', [(Vector(q(L3(E_, D, u)))+Vector((0, s*.034, .02)), (0, s, .3)) for u in (.1, .3, .5, .7, .9)], .012, 'steel', 'cap')
for n, a, w in (('b', B, .07), ('m', BM, .05), ('c', C, .11), ('a', A, .08)): beam(f'kx{n}', a, mr(a), w, .055, (0, 0, 1), 'blue3' if n in 'ac' else 'black', .012)
box('nfair', (.20, .50, .13), T(-6.04, 0, -.125) @ Ry(-6), 'blue3', .025); [beam(f'nfs{s}', (-6.02, s*.215, -.105), (-5.04, s*.525, .02), .06, .11, (0, 0, 1), 'black', .012) for s in (1, -1)]
# inside: floor, bulkhead, seat, pilot, panels
box('bulk', (.05, 1.15, .72), T(-3.90, 0, .42), 'black', .02); greeble('bkg', T(-3.93, 0, .45) @ Ry(-90), .5, .7, 16, rnd, .04); box('dash', (.42, .74, .16), T(-5.18, 0, .10) @ Ry(-16), 'black', .04); [box(f'scr{i}', (.008, .17, .10), T(-4.955, -.21+.21*i, .165) @ Ry(-14), ('glow1', 'glow2', 'glow1')[i], 0) for i in range(3)]
box('seat', (.13, .40, .62), T(-4.12, 0, .42) @ Ry(12), 'cloth', .05, 3); box('seath', (.10, .24, .18), T(-4.05, 0, .74) @ Ry(10), 'cloth', .04, 3); F = Field((-4.75, -.36, .0), (-3.98, .36, .86), .018); F.add(F.cone((-4.24, 0, .16), (-4.20, 0, .44), .13, .155)); [F.add(F.cone((-4.21, s*.16, .46), (-4.36, s*.25, .28), .06, .05), .04) or F.add(F.cone((-4.36, s*.25, .28), (-4.64, s*.15, .25), .05, .04), .03) for s in (1, -1)]; F.mesh('pil', 'black', tris=4000); F = Field((-4.45, -.2, .5), (-4.0, .2, .86), .012); F.add(F.ell((-4.23, 0, .66), (.150, .125, .14))); F.add(F.rbox((-4.33, 0, .60), (.06, .06, .05), .03), .04); F.mesh('hel', 'white', tris=1500); box('vis', (.03, .17, .075), T(-4.375, 0, .68), 'mirror', .02, 3); [box(f'con{s}', (.8, .13, .10), T(-4.55, s*.40, .12), 'gunmetal', .015) for s in (1, -1)]
[bpy.data.objects[n].data.transform(T(0, 0, -.15)) for n in ('pil', 'hel')]; [setattr(bpy.data.objects[n], 'location', bpy.data.objects[n].location+Vector((0, 0, -.15))) for n in ('vis', 'seat', 'seath')]
# spine: raised ridge with intakes and pipes
sp = [(-3.3, .17, .98), (-2.9, .26, 1.14), (-.4, .30, 1.20), (2.2, .24, 1.16), (3.6, .12, .92)]; sr = [[(x, w, z), (x, w+.10, z-.24), (x, -w-.10, z-.24), (x, -w, z)] for x, w, z in sp]; so = loft('spine', sr, 'black'); ts = bvh(so); hull('s', ts, sr, {0: dk, 2: dk, 3: wm}, wm, .16, thick=.025, r=.009)
for x in (-2.3, -1.4, 1.2, 1.9): vent(f'sv{x}', T(x, 0, {-2.3: 1.19, -1.4: 1.215, 1.2: 1.21, 1.9: 1.20}[x]), .42, .30, 7, 'black', 'gunmetal', .05)
for s in (1, -1): pipe(f'spp{s}', [(-2.8, s*.44, 1.0), (-1, s*.48, 1.06), (1, s*.45, 1.06), (2.8, s*.36, .97)], .035, 'gunmetal', 9); pipe(f'spq{s}', [(-2.6, s*.53, .99), (-1, s*.56, 1.04), (.8, s*.53, 1.04)], .016, 'yellow', 6)
bay('sb1', T(.30, 0, 1.20), .50, .26, .07); cyl('ant', (2.7, 0, 1.0), (2.95, 0, 1.75), .014, 'steel', 10, .002); box('mst', (.35, .05, .30), T(2.6, 0, 1.22) @ Ry(20), 'white', .015); cyl('ml', (2.70, 0, 1.40), (2.70, 0, 1.43), .03, 'glow1', 16, 0)
# main engines
EY, EZ, ER = 1.12, .02, .64
for s in (1, -1):
    M = T(0, s*EY, EZ); tg = f'e{s}'
    lathe(tag := tg+'core', [(-3.05, 0), (-3.05, .40), (-2.95, .50), (-2.6, .56), (.2, .58), (.6, .56), (4.10, .56), (4.10, .3), (4.10, 0)], 'black', 72, M, .006)
    lathe(tg+'cap', [(-3.18, 0), (-3.17, .20), (-3.10, .33), (-3.02, .36), (-3.02, .2)], 'gunmetal', 56, M, .004); ring(tg+'yr', -3.0, -2.90, .42, .575, 'yellow', 72, .010, M); ring(tg+'yr2', -2.88, -2.80, .42, .60, 'gunmetal', 72, .008, M); bolts(tg+'fb', [(M @ polar(-3.0, .50, 20*i), (-1, 0, 0)) for i in range(18)], .016, 'steel', 'hex')
    arcrow(tg+'w0', M, -2.78, -1.55, .575, cuts(7, 20), .055, wm, .60); arcrow(tg+'w1', M, -1.55, -.25, .60, cuts(6, 50), .055, wm, .605); arcrow(tg+'w2', M, -.25, .55, .605, cuts(8, 10), .05, bm_, .59)
    ring(tg+'g1', .56, .66, .5, .675, 'steel', 72, .010, M); ring(tg+'g2', .68, .78, .5, .655, 'black', 72, .010, M)
    arcrow(tg+'m0', M, .80, 1.55, .565, cuts(9, 0), .05, dk, None, .016)
    for i in range(12): a = 30*i; pipe(f'{tg}p{i}', [M @ polar(.74, .60, a), M @ polar(1.2, .665, a+4), M @ polar(1.9, .665, a+9), M @ polar(2.3, .60, a+10)], .020+.008*(i % 3), ('gunmetal', 'yellow', 'rubber', 'burnt')[i % 4], 3)
    ring(tg+'g3', 1.56, 1.68, .5, .655, 'gunmetal', 72, .010, M); ring(tg+'y3', 1.70, 1.79, .5, .668, 'yellow', 72, .010, M); [ring(f'{tg}rr{i}', 1.85+.075*i, 1.895+.075*i, .5, .625, ('black', 'burnt')[i % 2], 64, .006, M) for i in range(7)]
    arcrow(tg+'m1', M, 2.42, 3.28, .565, cuts(8, 15), .085, lambda: rnd.choice(('black', 'black', 'blue3', 'blue')), .575, .014); ring(tg+'y4', 3.30, 3.40, .5, .69, 'yellow', 72, .010, M); ring(tg+'g4', 3.42, 3.56, .5, .665, 'steel', 72, .012, M); [ring(f'{tg}rs{i}', 3.59+.065*i, 3.63+.065*i, .5, .64, 'black', 64, .006, M) for i in range(4)]
    nozzle(tg+'n', M @ T(4.02, 0, 0), .70, 1.20, 12, ('blue', 'blue3'))
    for a, x in ((s*28 if s > 0 else 180-28*1, 2.85), ): bay(f'{tg}by', M @ at(x, .66, 90-s*62) , .46, .24, .08)
    # inboard fairing between engine and hull, root box for the wing
    box(f'{tg}rt', (3.6, .30, .40), T(.15, s*1.56, -.16), 'black', .04); hb = [(-1.9, -.12), (2.0, -.12), (1.7, .16), (-1.5, .16)]; tr = bvh(bpy.data.objects[f'{tg}rt']); panels(f'{tg}rp', tr, [(x, z) for x, z in hb] if s < 0 else [(-x, z) for x, z in hb][::-1], T(.15, s*1.56, -.16) @ (Rx(90) if s < 0 else Rz(180) @ Rx(90)), .16, bm_, .03)
    # secondary thruster on the wing root
    Q = T(0, s*1.86, .16); lathe(f'{tg}t', [(-1.25, 0), (-1.25, .10), (-1.12, .20), (-.95, .245), (-.90, .245), (-.89, .225), (-.82, .225), (-.81, .25), (.35, .25), (.36, .225), (.45, .225), (.46, .265), (.62, .265), (.95, .215), (.955, .19), (.70, .20), (.60, .15), (.60, 0)], 'steel', 56, Q, .006); cyl(f'{tg}tg', Q @ Vector((.61, 0, 0)), Q @ Vector((.625, 0, 0)), .165, 'glow3', 36, 0)
    arcrow(f'{tg}ta', Q, -.78, .32, .25, cuts(5, 40), .022, lambda: rnd.choice(('white', 'white2', 'white')), None, .008, .007); ring(f'{tg}ty', -.88, -.83, .2, .262, 'yellow', 48, .005, Q); [arcp(f'{tg}tp{i}', Q, .64, 1.02, .262, 36*i+3, 36*i+33, .018, 'burnt', 4, .215, .004) for i in range(10)]; [box(f'{tg}tm{i}', (.14, .10, .30), T(-.55+.75*i, s*1.80, -.02), 'gunmetal', .015) for i in range(2)]; pipe(f'{tg}tq', [(-1.0, s*1.70, .02), (-.2, s*1.62, .10), (.4, s*1.62, .12), (.9, s*1.60, .0)], .028, 'gunmetal', 5)
    # dorsal slab over the engine, with pipes on its edge, then a canted fin
    ol = [(-1.95, .02), (2.75, .02), (3.25, 1.05), (2.45, 1.32), (.10, 1.18), (-1.15, .62)]; tilt = 9; DM = T(0, s*.50, .92) @ Rx(s*tilt) @ Matrix.Diagonal((1, s, 1, 1)); sl = plate(f'{tg}sl', ol, [], .10, 'black', DM, .02); td = bvh(sl); FM = T(0, s*.50, .92) @ Rx(s*tilt); reg = ol if s > 0 else [(x, -y) for x, y in ol][::-1]
    panels(f'{tg}dp', td, inset(ccw(reg), .035), FM @ T(0, 0, .05), .60, pick('blue2', 'blue', 'white2', p=.84), .032, 10, .011); und = [(x, -y) for x, y in reg][::-1]; panels(f'{tg}du', td, inset(ccw(und), .05), FM @ Rx(180) @ T(0, 0, .05), .5, dk, .025)
    O = lambda x, y, z: FM @ Vector((x, s*y, z)); pipe(f'{tg}dq', [O(-1.05, .75, .09), O(.10, 1.27, .09), O(1.3, 1.33, .09), O(2.4, 1.40, .09)], .040, 'gunmetal', 9); pipe(f'{tg}dr', [O(-.6, .74, .13), O(.35, 1.08, .13), O(1.6, 1.13, .13)], .017, 'red', 4); [cyl(f'{tg}dc{i}', O(.35+.95*i, 1.30+.03*i, .11), O(.95+.95*i, 1.32+.03*i, .11), .062, ('steel', 'yellow')[i], 24, .008) for i in range(2)]
    for i, (x0, x1, y, rr, m) in enumerate(((-.1, 1.5, .62, .030, 'gunmetal'), (.35, 2.6, .70, .022, 'steel'), (-.9, .5, .36, .022, 'black'), (1.0, 2.9, .30, .026, 'gunmetal'))):
        cyl(f'{tg}h{i}', O(x0, y, .10), O(x1, y, .10), rr, m, 16, .004); cyl(f'{tg}hh{i}', O(x0+.2, y, .10), O(x0+.62, y, .10), rr*1.6, ('white', 'yellow', 'steel', 'white')[i], 20, .005); [box(f'{tg}hb{i}{k}', (.06, rr*4, .05), FM @ T(x0+(x1-x0)*u, s*y, .085), 'black', .008, 1) for k, u in enumerate((.04, .5, .96))]
    vent(f'{tg}sv', FM @ T(1.95, s*.92, .085), .62, .20, 8, 'black', 'gunmetal', .04); [box(f'{tg}hz{i}', (.045, .15, .006), FM @ T(2.55+.075*i, s*.52, .083) @ Rz(s*30), 'yellow', 0) for i in range(6)]; [box(f'{tg}ed{i}', (.42, .05, .15), FM @ T(-.45+.62*i, s*(.02-.03), .0), ('blue3', 'gunmetal')[i % 2], .012) for i in range(6)]
    fo = [(0, 0), (2.35, 0), (2.95, 1.18), (2.10, 1.30), (1.15, .95)]; base = O(1.0, 1.22, 0); FN = Matrix.Translation(base) @ Rx(s*(90-52)) ; fn = FN @ Matrix.Diagonal((1, s, 1, 1)); fp = plate(f'{tg}fn', fo, [], .085, 'satin', fn, .02); tf = bvh(fp); fr = fo if s > 0 else [(x, -y) for x, y in fo][::-1]
    panels(f'{tg}fa', tf, inset(ccw(fr), .04), FN @ T(0, 0, .042), .42, pick('white', 'white2'), .024, 14, .009); panels(f'{tg}fb', tf, inset(ccw([(x, -y) for x, y in fr][::-1]), .04), FN @ Rx(180) @ T(0, 0, .042), .40, bm_, .024, 14, .009)
    cyl(f'{tg}fl', fn @ Vector((2.12, 1.27, 0)), fn @ Vector((2.98, 1.16, 0)), .05, 'gunmetal', 20, .008); cyl(f'{tg}fg', fn @ Vector((2.99, 1.158, 0)), fn @ Vector((3.02, 1.154, 0)), .035, 'glow1', 16, 0); [box(f'{tg}fh{i}', (.24, .10, .16), fn @ T(.35+.75*i, .02, 0), 'gunmetal', .015) for i in range(3)]
# tail block between the engines
box('tb', (.9, .56, .62), T(4.2, 0, .18), 'black', .05); greeble('tbg', T(4.66, 0, .18) @ Ry(90), .52, .46, 26, rnd, .07); greeble('gt', T(3.6, 0, .72) @ Ry(12), 1.0, .5, 22, rnd, .06); greeble('gb', T(2.2, 0, -.60) @ Rx(180), 2.6, .7, 34, rnd, .07); [vent(f'tv{s}', T(3.9, s*.36, .20) @ Rx(-s*90), .7, .30, 7, 'black', 'gunmetal', .05) for s in (1, -1)]
for s in (1, -1): greeble(f'gs{s}', T(1.9, s*.62, .82) @ Rx(-s*30), 2.4, .30, 26, rnd, .06); vent(f'bv{s}', T(-1.9, s*.30, -.745) @ Rx(180), .8, .36, 8, 'black', 'gunmetal', .05)
# ------------------------------------------------------------ right wing
section('20_wing')
def sec(y, x0, x1, th, z): return [(x0, y, z), (x0+(x1-x0)*.09, y, z+th*.40), (x0+(x1-x0)*.40, y, z+th*.5), (x1-.10, y, z+th*.24), (x1, y, z), (x1-.10, y, z-th*.24), (x0+(x1-x0)*.40, y, z-th*.5), (x0+(x1-x0)*.09, y, z-th*.40)]
wing = loft('w', [sec(-1.62, -1.90, 2.15, .30, -.18), sec(-4.42, -.10, 2.30, .19, -.46)], 'black'); tw = bvh(wing); Wz = lambda y: -.18+(-y-1.62)/2.8*-.28
XL = lambda y: -1.90+(-y-1.62)/2.8*1.8; XT = lambda y: 2.15+(-y-1.62)/2.8*.15
TP = T(0, 0, .5); BT = Rx(180) @ T(0, 0, .9)
def strip(y0, y1, a, b, f=1): X = lambda y, u: XL(y)+.03+(XT(y)-.06-XL(y))*u; q = [(X(y0, a), y0*f), (X(y0, b), y0*f), (X(y1, b), y1*f), (X(y1, a), y1*f)]; return ccw(q)
ys = [-1.68, -2.50, -3.35, -4.38]; cp = [bm_, b2, bm_]
for i, (a, b) in enumerate(zip(ys, ys[1:])):
    for j, (u, v) in enumerate(((.02, .26), (.27, .70), (.71, .98))): panels(f'wt{i}{j}', tw, inset(strip(a, b, max(u, .095), v), .012), TP, .34, cp[j] if i != 2 or j != 1 else pick('white2', 'blue2'), .030, 12, .010, far=1.5, both=.5)
    panels(f'wb{i}', tw, inset(strip(a, b, .02, .98, -1), .012), BT, .40, lambda: rnd.choice(('blue', 'blue3', 'black')), .026, 10, .010, far=1.5, both=.5)
WR = [sec(-1.62, -1.90, 2.15, .30, -.18), sec(-3.0, -1.013, 2.224, .246, -.318), sec(-4.42, -.10, 2.30, .19, -.46)]; hull('lef', tw, WR, {0: b2, 7: bm_}, b2, .5, along=(1.8, -2.8, 0), thick=.022, far=1.5)
P3 = lambda x, y, h: Vector((x, y, drop(tw, TP, x, y, 1.5)[0].z+h))
for i, (a, b) in enumerate(zip(ys, ys[1:])): cyl(f'le{i}', (XL(a)-.0, a-.03, Wz(a)), (XL(b)-.0, b+.03, Wz(b)), .055, ('white', 'blue2', 'white')[i], 20, .01); m = (a+b)/2; beam(f'fl{i}', (XT(a)+.09, a-.02, Wz(a)), (XT(b)+.09, b+.02, Wz(b)), .24, .05, (0, 0, 1), ('blue', 'white2', 'blue')[i], .015); [cyl(f'fh{i}{k}', (XT(m)-.05, m+k-.09, Wz(m)+.03), (XT(m)-.05, m+k+.09, Wz(m)+.03), .045, 'gunmetal', 18, .005) for k in (-.25, .25)]
for i, (u, r, m) in enumerate(((.62, .042, 'gunmetal'), (.665, .028, 'steel'), (.70, .022, 'yellow'))): pipe(f'wp{i}', [P3(XL(y)+(XT(y)-XL(y))*u, y, .03+r) for y in (-1.70, -2.4, -3.2, -4.0, -4.36)], r, m, 8)
for i, y in enumerate((-2.1, -3.0, -3.9)): q = [P3(XL(y)+.42+.4*k, y, .075) for k in (0, 1.6)]; cyl(f'wt{i}g', q[0], q[1], .05, 'gunmetal', 24, .006); cyl(f'wt{i}h', q[0].lerp(q[1], .1), q[0].lerp(q[1], .45), .064, 'yellow' if i == 1 else 'steel', 24, .006); cyl(f'wt{i}j', q[0]+Vector((-.45, 0, -.0)), q[0], .026, 'mirror', 14, .002)
wn = Vector((.0, -.1, 1)); [vent(f'wv{i}', frame3(P3(x, y, .035), (1, 0, 0), wn), .55, .30, 8, 'black', 'gunmetal', .06) for i, (x, y) in enumerate(((.05, -2.12), (.75, -3.65)))]; bay('wbay', frame3(P3(1.62, -2.95, .02), (1, 0, 0), wn), .42, .26, .07); [box(f'hz{i}', (.05, .16, .008), frame3(P3(2.0, -1.80-.085*i, .040), (1, .7, 0), wn), 'yellow', .001, 1) for i in range(5)]
pl_ = [(-.55, 0), (1.35, 0), (1.05, -.36), (.2, -.36)]; [plate(f'st{y}', pl_, [stadium((.35, -.17), .8, .13)], .07, 'blue3', T(.55, y, Wz(y)-.06) @ Rx(90), .012) for y in (-2.3, -3.7)]; pipe('bp', [(-.4, -1.8, -.38), (.5, -2.5, -.44), (.6, -3.6, -.56), (.4, -4.3, -.58)], .035, 'gunmetal', 7); cyl('wl', (.0, -4.36, -.44), (-.06, -4.36, -.44), .05, 'glow1', 18, 0)
# ------------------------------------------------------------ right nacelle, hung from the wing tip
section('30_nacelle'); NY, NZ = -5.10, -.52
def oc(x, w, h, c, dz=0): return [(x, NY+y, NZ+z+dz) for y, z in ((w-c, h), (w, h-c), (w, -h+c), (w-c, -h), (-w+c, -h), (-w, -h+c), (-w, h-c), (-w+c, h))]
nr = [oc(-2.35, .44, .38, .16), oc(-2.05, .62, .54, .20), oc(-.6, .66, .60, .20), oc(1.05, .66, .60, .20), oc(1.45, .56, .52, .22)]; nc = loft('nc', nr, 'black'); tq = bvh(nc); hull('n', tq, nr, {0: bm_, 1: b2, 2: bm_, 3: dk, 4: bm_, 5: b2, 6: bm_, 7: b2}, bm_, .42, thick=.045, gap=.008)
N = T(0, NY, NZ); lathe('ni', [(-2.62, .25), (-2.62, .33), (-2.50, .40), (-2.33, .42), (-2.33, .30), (-2.42, .28), (-2.44, .10), (-2.44, 0)], 'gunmetal', 8, N @ Rx(22.5), .02); [box(f'nib{i}', (.05, .03, .27), N @ at(-2.50, .155, 45*i), 'steel', .005) for i in range(8)]; lathe('nis', [(-2.72, 0), (-2.70, .06), (-2.60, .10), (-2.44, .11)], 'yellow', 32, N, .004)
[box(f'nlv{i}', (.030, .34, .04), T(-1.86+.075*i, NY, NZ+.60-.0*i) @ Ry(-35), 'gunmetal', .005, 1) for i in range(5)]; box('nscf', (.30, .24, .05), T(.95, NY+.12, NZ+.655), 'gunmetal', .012); box('nsc', (.20, .15, .012), T(.95, NY+.12, NZ+.684), 'glow1', 0); [box(f'ncl{i}', (.10, .14, .07), T(-1.7+.62*i, NY-.50, NZ+.55) @ Rx(38), 'black', .012, 1) for i in range(5)]
# raised saddle on top, steps, bays
sa = [[(x, NY+y, NZ+z) for y, z in ((w, .60), (w-.08, h), (-w+.08, h), (-w, .60))] for x, w, h in ((-1.55, .34, .66), (-1.35, .42, .80), (.35, .42, .80), (.75, .34, .66))]; ss = loft('sad', sa, 'blue2', bevel=.02); tz = bvh(ss); hull('sd', tz, sa, {0: bm_, 1: bm_, 2: bm_}, bm_, .22, thick=.03)
bay('nb1', T(-.75, NY, NZ+.825), .62, .34, .10); bay('nb2', T(-.95, NY-.695, NZ+.02) @ Rx(90), .50, .36, .10); bay('nb3', T(.45, NY-.695, NZ+.02) @ Rx(90), .34, .30, .09); vent('nv', T(.05, NY, NZ+.835), .55, .44, 9, 'black', 'gunmetal', .06); vent('nv2', T(-1.75, NY-.665, NZ-.02) @ Rx(90), .42, .44, 8, 'black', 'gunmetal', .06)
for i in range(6): box(f'nf{i}', (.95, .022, .10), T(-.55, NY-.72, NZ-.24-.055*i+.0) @ Rx(90-18), 'steel' if i % 2 else 'white2', .004, 1)
cyl('ncan', (-.25, NY-.72, NZ+.36), (.95, NY-.72, NZ+.36), .085, 'white', 32, .012); [ring(f'ncr{x}', x, x+.05, .05, .102, 'yellow' if x == .2 else 'gunmetal', 32, .004, T(0, NY-.72, NZ+.36)) for x in (-.1, .2, .75)]
lathe('nb', [(1.35, .3), (1.35, .56), (1.60, .57), (1.60, .3)], 'black', 64, N, .01); ring('nby', 1.40, 1.48, .5, .60, 'yellow', 64, .008, N); [ring(f'nr{i}', 1.52+.085*i, 1.565+.085*i, .4, .595, ('gunmetal', 'black')[i % 2], 64, .006, N) for i in range(7)]; lathe('nbc', [(1.5, 0), (1.5, .54), (2.2, .54), (2.2, 0)], 'burnt', 56, N)
for i in range(10): pipe(f'np{i}', [N @ polar(1.36, .60, 36*i+10), N @ polar(1.7, .645, 36*i+14), N @ polar(2.08, .60, 36*i+18)], .020, ('gunmetal', 'yellow', 'rubber')[i % 3], 2)
nozzle('nn', N @ T(2.22, 0, 0), .64, 1.05, 11, ('blue', 'blue3'))
box('nh', (1.5, .30, .30), T(.60, NY+.72, NZ+.05), 'gunmetal', .03); cyl('nhp', (.60, NY+.62, NZ+.07), (.60, NY+.94, NZ+.07), .20, 'steel', 40, .015); bolts('nhb', [((.6+.15*math.cos(rad(a)), NY+.945, NZ+.07+.15*math.sin(rad(a))), (0, 1, 0)) for a in range(0, 360, 45)], .018, 'black', 'hex'); cyl('nl', (-1.9, NY-.66, NZ+.30), (-1.9, NY-.69, NZ+.30), .045, 'glow1', 18, 0); greeble('ngb', T(-.4, NY, NZ-.63) @ Rx(180), 2.6, .7, 30, rnd, .06)
# ------------------------------------------------------------ gun
section('40_gun'); GP = Vector((-4.75, 0, -.72)); F = Field((-5.05, -.3, -1.02), (-4.4, .3, -.42), .02); F.add(F.ell(tuple(GP), (.22, .22, .20))); F.mesh('gbl', 'gunmetal', tris=1800); lathe('gr', [(-.05, .15), (-.05, .27), (.05, .27), (.05, .15)], 'black', 40, Matrix.Translation(GP+Vector((0, 0, .18))) @ Ry(90), .01, True)
box('gb', (.72, .30, .19), T(-4.90, 0, -.86), 'blue3', .03); box('gb2', (.45, .20, .08), T(-4.85, 0, -.975), 'gunmetal', .02); [box(f'gp{s}', (.50, .02, .12), T(-4.92, s*.158, -.86), 'white2', .006) for s in (1, -1)]
for s in (1, -1): Z = T(0, s*.075, -.86); lathe(f'gn{s}', [(-6.28, .018), (-6.28, .040), (-6.02, .040), (-6.01, .030), (-5.90, .030), (-5.89, .038), (-5.55, .044), (-5.54, .056), (-5.2, .056), (-5.2, 0)], 'gunmetal', 24, Z, .003); [ring(f'gnr{s}{i}', -5.50+.055*i, -5.475+.055*i, .03, .066, 'steel', 24, .003, Z) for i in range(5)]; hose(f'gh{s}', [(-4.6, s*.12, -.92), (-4.45, s*.2, -.85), (-4.5, s*.18, -.65)], .022, 'rubber', 6, 8)
# ------------------------------------------------------------ glass panes
section('90_glass'); plain('pane', (.5, .3, .08), .1); bm = bmesh.new()
for q in ([A, B, mr(B), mr(A)], [B, BM, mr(BM), mr(B)], [BM, C, mr(C), mr(BM)], [A, E_, B], [B, E_, CM, BM], [BM, CM, D, C], [mr(A), mr(B), mr(E_)], [mr(B), mr(BM), mr(CM), mr(E_)], [mr(BM), mr(C), mr(D), mr(CM)]): bm.faces.new([bm.verts.new(p) for p in q])
for f in bm.faces:
    f.normal_update()
    if f.normal.dot(f.calc_center_median()-Vector((-4.8, 0, .1))) < 0: f.normal_flip()
me = bpy.data.meshes.new('panes'); bm.to_mesh(me); bm.free(); put('panes', me, 'pane')
NP = Vector((.60, NY+.72, NZ+.07)); NS = 1.14; NM = Matrix.Translation(NP) @ Matrix.Scale(NS, 4) @ Matrix.Translation(-NP); [o.data.transform(o.matrix_world.inverted() @ NM @ o.matrix_world) for o in bpy.data.collections['30_nacelle'].objects]
nz = list(NM @ Vector((3.27, NY, NZ))); import json; PK = {'20_wing': (0, 20, 0), '30_nacelle': (0, 40, 0), '40_gun': (0, 60, 0)}
for c, d in PK.items(): shift(c, d)
json.dump(PK, open(HERE+'/park.json', 'w'))
json.dump({'length': 11.5, 'joints': {'wing': [0, -1.62, -.18], 'nacelle': [.60, NY+.72, NZ+.07], 'gun': list(GP)}, 'nozzles': [[5.22, -EY, EZ, .54], [5.22, EY, EZ, .54], [*nz, .56], [.97, -1.86, .16, .19]], 'muzzle': [-6.3, 0, -.86]}, open(HERE+'/rig.json', 'w')); save(HERE+'/out/kestrel.blend')
web_cull(HERE+'/out/kestrel.blend')
