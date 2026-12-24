"""CORSAIR, an original red and black raider flagship. Forward -X, up +Z, metres, about 16 long. Right shoulder wing is mirrored by the game; turrets are placed by the game."""
import sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE+'/../kestrel')
from shipkit import *
SC[0] = 2.4; reset(); base_library(.8); random.seed(9); rnd.seed(31)
kw = dict(under=(.30, .30, .31), under_m=.9, under_r=.38, chip=.95, grime=1.05, streak=.5, flow='x', bump=.4)
for n, c, m in (('red', (.37, .013, .012), .15), ('red2', (.24, .010, .010), .15), ('red3', (.45, .026, .020), .12), ('grey', (.30, .31, .325), .3), ('dgrey', (.120, .125, .135), .4), ('char', (.040, .042, .047), .4)): material(n, c, .40, m, **kw)
material('salmon', (.72, .20, .12), .5, 0, **kw); material('yellow', (.62, .33, .03), .45, 0, **kw); material('blue', (.13, .135, .15), .36, .7, **kw); material('burnt', (.17, .12, .10), .40, 1, grime=.7, bump=.4); material('cloth', (.05, .05, .055), .85, 0, grime=.6)
_cyl = cyl
def cyl(name, a, *q, **k): return _cyl(name, a.translation if isinstance(a, Matrix) else a, *q, **k)
def pick(main, *alt, p=.85): return lambda: main if rnd.random() < p else rnd.choice(alt)
rm = pick('red', 'red2', 'red2', 'red3', 'char', p=.76); gm = pick('grey', 'dgrey', 'dgrey', 'char', p=.60); dk = pick('char', 'dgrey', 'black', p=.62); dg = pick('dgrey', 'char', 'grey', p=.62)
UP = T(0, 0, 0)
# ------------------------------------------------------------ hull: prow
section('10_hull')
st = [(-8.0, (.10, .00), (.24, -.12), (.24, -.30), (.10, -.42)), (-6.3, (.40, .50), (.98, .08), (.94, -.24), (.46, -.66)), (-3.8, (.72, .98), (2.05, .26), (1.95, -.24), (.95, -.88)), (-1.3, (.95, 1.26), (3.10, .38), (2.95, -.26), (1.25, -1.0)), (.15, (1.08, 1.36), (3.40, .42), (3.25, -.26), (1.40, -1.05)), (1.15, (1.12, 1.38), (3.20, .46), (3.05, -.26), (1.45, -1.05))]
rings = [sym([(x, y, z) for y, z in p]) for x, *p in st]; core = loft('prow', rings, 'black'); tb = bvh(core)
F1 = {0: rm, 1: pick('red2', 'char', 'red', p=.55), 2: dk, 3: dk, 4: dk, 5: pick('red2', 'char', 'red', p=.55), 6: rm, 7: rm}; FG = {0: gm, 1: dg, 2: dk, 3: dk, 4: dk, 5: dg, 6: gm, 7: gm}
hull('p', tb, rings[:5], F1, rm, .62, thick=.055, r=.017, gap=.010, edge=.045, ch=.22, far=.9); hull('g', tb, rings[4:], FG, gm, .34, thick=.075, r=.016, gap=.012, edge=.04, ch=.3, far=.9)
def on(x, y, h=.05): p, n = drop(tb, UP, x, y, 2.5); return Matrix.Translation(p+n*h) @ (frame3((0, 0, 0), (1, 0, 0), n))
nz = [(-8.35, (.05, -.12), (.09, -.18), (.09, -.26), (.05, -.32)), (-7.75, (.18, .13), (.36, -.09), (.36, -.33), (.16, -.50)), (-7.1, (.29, .33), (.66, .01), (.64, -.31), (.30, -.61))]; nr = [sym([(x, y, z) for y, z in p]) for x, *p in nz]; loft('nosecap', nr, 'red', bevel=.025)
for s in (1, -1):
    E = lambda j, i: Vector(rings[i][j if s > 0 else 7-j])
    for i in range(0, 5):                   # dark trim down the two chines, with couplings
        for j, w, h in ((0, .15, .13), (1, .17, .16)):
            a, b = E(j, i), E(j, i+1); beam(f'tr{s}{i}{j}', a.lerp(b, .015), a.lerp(b, .985), w*(.6+.4*min(i, 1)), h*(.6+.4*min(i, 1)), (0, s*(.3+j), 1-j*.5), 'black', .025); [beam(f'tc{s}{i}{j}{k}', a.lerp(b, u-.035), a.lerp(b, u+.035), w*1.35, h*1.3, (0, s*(.3+j), 1-j*.5), rnd.choice(('gunmetal', 'char', 'red2')), .015) for k, u in enumerate((.25, .62))]
    for i in (1, 2, 3):                     # dark bands across the joints
        for j in (0, 1): a, b = E(j, i), E(j+1, i); beam(f'jb{s}{i}{j}', a, b, .13, .11, (0, s*(.4+j), 1-j*.6), ('black', 'char')[j], .02)
        a = E(0, i); beam(f'jt{s}{i}', a, (a.x, 0, a.z), .13, .10, (0, 0, 1), 'black', .02)
    for i in range(7):                      # layered slabs hanging off the prow edge
        u = i/7; x0 = -5.6+u*5.6; w = lambda x: float(np.interp(x, [-6.3, -3.8, -1.3, .15], [.98, 2.05, 3.10, 3.40])); L = .70; M = frame3((x0+L/2, s*(w(x0+L/2)+.02), .06+.03*i), (L, s*(w(x0+L)-w(x0)), 0), (0, 0, 1)); box(f'sl{s}{i}', (L*.94, .30+.05*(i % 3), .20), M, ('red2', 'char', 'red')[i % 3], .035); box(f'sm{s}{i}', (L*.55, .36+.05*(i % 3), .10), M @ T(.04, 0, -.03), 'black', .015); vent(f'sv{s}{i}', M @ T(0, 0, .102), .36, .13, 5, 'black', 'gunmetal', .04) if i % 2 else cyl(f'sc{s}{i}', M @ Vector((-.2, 0, .09)), M @ Vector((-.2, 0, .135)), .07, 'steel', 24, .006)
    # octagonal ports, deep and dark
    for i, (x, y, r) in enumerate(((-1.9, 2.05, .27), (-1.05, 2.45, .22), (-3.4, 1.50, .17), (-.35, 1.85, .16))):
        G = on(x, s*y, .03); o = [(r*1.38*math.cos(rad(a)), r*1.38*math.sin(rad(a))) for a in range(22, 382, 45)]; plate(f'po{s}{i}', o, [[(p*.72, q*.72) for p, q in o]], .11, 'char', G @ T(0, 0, .055), .014); cyl(f'pd{s}{i}', G, G @ Vector((0, 0, .025)), r*1.05, 'dark', 8, 0); lathe(f'pt{s}{i}', [(.0, r*.55), (.09, r*.55), (.09, r*.36), (.0, r*.36)], 'gunmetal', 28, G @ Ry(-90), .006, True); cyl(f'pg{s}{i}', G @ Vector((0, 0, .02)), G @ Vector((0, 0, .055)), r*.30, 'glow2', 20, 0); bolts(f'pb{s}{i}', [(G @ Vector((p*.87, q*.87, .11)), G.to_3x3() @ Vector((0, 0, 1))) for p, q in o], .018, 'steel', 'hex')
    # inset dark strakes and rods on the big facets
    for i, (x, y, L, a) in enumerate(((-5.0, .98, 1.1, 19), (-2.7, 1.25, 1.5, 12), (-2.4, 2.35, 1.0, 23), (-.5, 2.75, .8, 12), (-4.1, 1.62, .8, 23))): G = on(x, s*y, .055) @ Rz(s*a); box(f'sk{s}{i}', (L, .15, .06), G, 'black', .02); box(f'sj{s}{i}', (L*.86, .06, .04), G @ T(0, 0, .03), 'gunmetal', .008); cyl(f'sr{s}{i}', G @ Vector((-L*.36, .0, .06)), G @ Vector((L*.10, 0, .06)), .03, ('steel', 'yellow')[i == 1], 16, .004)
    pipe(f'rp{s}', [on(x, s*y, .12).translation for x, y in ((-3.0, .95), (-2.0, 1.12), (-1.0, 1.25), (.2, 1.38))], .045, 'gunmetal', 8); pipe(f'rq{s}', [on(x, s*y, .11).translation for x, y in ((-2.6, 1.10), (-1.6, 1.26), (-.6, 1.40), (.5, 1.52))], .026, 'red3', 5)
    [vent(f'gv{s}{i}', on(.62, s*y, .09), .60, .34, 7, 'black', 'gunmetal', .07) for i, y in enumerate((1.75, 2.55))]
    greeble(f'gu{s}', T(-.6, s*1.7, -.78) @ Rx(180-s*22), 3.0, .9, 30, rnd, .10); cyl(f'nl{s}', (-6.6, s*.90, -.08), (-6.6, s*.96, -.08), .06, 'glow1', 18, 0)
# cockpit pit on the ridge: hood, dark well, salmon seat
CX = -4.55; ck = [(-.95, -.24), (.75, -.50), (.95, -.40), (.95, .40), (.75, .50), (-.95, .24)]; CM = T(CX, 0, .93) @ Ry(-11)
plate('pit', ck, [inset(ck, .13)], .34, 'char', CM @ T(0, 0, .04), .03); plate('pitf', inset(ck, .09), [], .02, 'dark', CM @ T(0, 0, -.02), 0); [beam(f'ph{s}', CM @ Vector((-.95, s*.27, .20)), CM @ Vector((.85, s*.52, .32)), .11, .17, (0, s*.4, 1), 'black', .025) for s in (1, -1)]
box('hood', (.62, 1.16, .30), CM @ T(1.18, 0, .16) @ Ry(8), 'red', .06); box('hood2', (.40, .84, .16), CM @ T(1.10, 0, .34) @ Ry(8), 'char', .04); [box(f'hv{s}', (.30, .05, .16), CM @ T(1.18, s*.59, .18), 'black', .01) for s in (1, -1)]
box('st1', (.30, .46, .12), CM @ T(.42, 0, .08), 'salmon', .04, 3); box('st2', (.13, .44, .32), CM @ T(.60, 0, .20) @ Ry(14), 'salmon', .04, 3); [box(f'st3{s}', (.26, .09, .12), CM @ T(.40, s*.22, .14), 'cloth', .02) for s in (1, -1)]; box('pdash', (.26, .42, .15), CM @ T(-.14, 0, .10) @ Ry(-20), 'black', .03); [box(f'pds{i}', (.012, .10, .07), CM @ T(-.005, -.13+.13*i, .13) @ Ry(-20), ('glow1', 'glow2', 'glow1')[i], 0) for i in range(3)]; greeble('pitg', CM @ T(-.55, 0, .0), .5, .28, 14, rnd, .08); bolts('pitb', [(CM @ Vector((x, y, .21)), (0, 0, 1)) for x, y in inset(ck, .065)], .022, 'steel', 'hex')
for i in range(3): box(f'cl{i}', (.12, .34+.05*i, .07), T(-5.95+.20*i, 0, .60+.055*i) @ Ry(-15), ('gunmetal', 'char', 'gunmetal')[i], .012); cyl(f'ch{i}', (-5.95+.2*i, -.12, .645+.055*i), (-5.95+.2*i, .12, .645+.055*i), .025, 'steel', 14, .003)
# ------------------------------------------------------------ hull: aft body and bridge
ab = [(1.0, (1.45, 1.22), (2.45, .72), (2.45, -.48), (1.55, -1.10)), (4.2, (1.45, 1.22), (2.45, .72), (2.45, -.48), (1.55, -1.10)), (6.3, (1.25, .98), (2.55, .60), (2.55, -.50), (1.40, -.95))]; ar = [sym([(x, y, z) for y, z in p]) for x, *p in ab]; aft = loft('aft', ar, 'black'); ta = bvh(aft); hull('a', ta, ar, {0: dg, 2: dk, 3: dk, 4: dk, 6: dg, 7: dk}, dk, .5, thick=.07, r=.016, gap=.012, edge=.03)
def block(tag, xs, hw, z0, z1, ch, mats, amin, inl=.14):      # chamfered block with panelled faces
    R = [[(x, w-ch, h), (x, w, h-ch), (x, w, z0), (x, -w, z0), (x, -w, h-ch), (x, -w+ch, h)] for x, w, h in ((xs[0], hw-inl, z1-ch*1.6), (xs[1], hw, z1), (xs[2], hw, z1), (xs[3], hw-inl, z1-ch))]; o = loft(tag, R, 'black', bevel=.02); t = bvh(o); hull(tag+'_', t, R, {0: mats, 1: mats, 3: mats, 4: mats, 5: mats}, mats, amin, thick=.06, r=.015, gap=.012, edge=.025, ch=.3); return t
t1 = block('b1', (1.55, 2.0, 5.3, 5.9), 1.32, 1.1, 1.92, .20, gm, .32); t2 = block('b2', (2.0, 2.45, 5.0, 5.5), 1.02, 1.85, 2.42, .18, dg, .26); t3 = block('b3', (3.3, 3.6, 4.8, 5.15), .72, 2.38, 3.02, .16, gm, .20)
for i in range(6):                     # segmented slabs straddling the bridge
    x = 2.62+.44*i; hw = 1.02 if i < 2 else .74; z = 2.44 if i < 2 else 3.04
    for s in (1, -1): beam(f'sg{i}{s}', (x, s*(hw-.22), z+.05), (x, s*(hw+.10), z-.30), .30, .12, (0, s*.6, 1), ('grey', 'dgrey')[i % 2], .02); beam(f'sh{i}{s}', (x, s*(hw+.07), z-.26), (x, s*(hw+.07), z-.66), .24, .10, (0, s, 0), ('char', 'grey')[i % 2], .02)
    box(f'sgt{i}', (.30, 2*hw-.5, .09), T(x, 0, z+.06), ('grey', 'char')[i % 2], .02); box(f'sgs{i}', (.06, 2*hw-.7, .05), T(x+.03, 0, z+.11), 'black', .008)
OG = T(1.62, 0, 1.78) @ Ry(-52)       # the big octagonal intake under the bridge front, facing forward and up
ok = [(.78*math.cos(rad(a))*.80, .98*math.sin(rad(a))) for a in range(22, 382, 45)]; plate('in1', ok, [[(p*.76, q*.76) for p, q in ok]], .42, 'char', OG @ T(0, 0, .10), .03); plate('in2', [(p*1.12, q*1.12) for p, q in ok], [[(p*.95, q*.95) for p, q in ok]], .16, 'grey', OG @ T(0, 0, .0), .02); plate('in3', [(p*.8, q*.8) for p, q in ok], [], .03, 'dark', OG @ T(0, 0, -.07), 0); [box(f'inf{i}', (.95, .035, .20), OG @ T(0, -.54+.18*i, .06), 'gunmetal', .006) for i in range(7)]; box('ing', (.60, .05, .02), OG @ T(0, 0, -.045), 'glow2', 0); box('ing2', (.05, 1.0, .02), OG @ T(0, 0, -.04), 'glow2', 0)
bolts('inb', [(OG @ Vector((p*.88, q*.88, .31)), OG.to_3x3() @ Vector((0, 0, 1))) for p, q in ok], .03, 'steel', 'hex')
for s in (1, -1):                       # windows, side machinery, amber reactor bays
    [box(f'w{s}{i}', (.16, .02, .06), T(3.75+.24*i, s*.728, 2.78), 'glow2', 0) for i in range(4)]; box(f'wf{s}', (1.10, .05, .13), T(4.11, s*.725, 2.78), 'dark', .01)
    bay(f'rb{s}', T(2.55, s*1.36, 1.52) @ Rx(-90*s), .80, .30, .10, True, 'gunmetal'); box(f'rg{s}', (.72, .24, .02), T(2.55, s*1.375, 1.52) @ Rx(-90*s), 'glow2', 0); vent(f'rv{s}', T(4.0, s*1.39, 1.50) @ Rx(-90*s), .95, .34, 9, 'black', 'gunmetal', .07)
    greeble(f'bg{s}', T(3.6, s*1.9, 1.02) @ Rx(-s*26), 3.6, .7, 40, rnd, .13); [pipe(f'bp{s}{i}', [(1.7, s*(1.55+.13*i), 1.30-.06*i), (3.0, s*(1.62+.13*i), 1.30-.05*i), (4.6, s*(1.60+.13*i), 1.28-.05*i), (5.9, s*(1.40+.13*i), 1.08-.05*i)], .05-.01*i, ('gunmetal', 'steel', 'yellow')[i], 8) for i in range(3)]
box('wfr', (.03, .95, .11), T(3.36, 0, 2.72) @ Ry(-22), 'dark', .005); [box(f'wfg{i}', (.02, .17, .055), T(3.335, -.33+.22*i, 2.72) @ Ry(-22), 'glow2', 0) for i in range(4)]
for s in (1, -1): vent(f'bv{s}', T(5.90, s*.62, 1.48) @ Ry(90), .42, .62, 7, 'black', 'gunmetal', .06); cyl(f'bx{s}', (5.50, s*.62, 2.09), (5.60, s*.62, 2.09), .11, 'gunmetal', 28, .015); cyl(f'bxd{s}', (5.595, s*.62, 2.09), (5.61, s*.62, 2.09), .075, 'dark', 24, 0); pipe(f'bq{s}', [(5.55, s*.86, 1.98), (5.72, s*1.0, 1.92), (5.93, s*1.08, 1.70), (5.95, s*1.08, 1.2)], .04, 'gunmetal', 4)
box('bdr', (.06, .38, .50), T(5.90, 0, 1.47), 'grey', .02); box('bdr2', (.04, .26, .36), T(5.935, 0, 1.45), 'char', .015); box('bdl', (.02, .22, .03), T(5.95, 0, 1.75), 'glow2', 0); greeble('bdg', T(5.50, 0, 2.08) @ Ry(90), .30, .85, 14, rnd, .07); box('bwr', (.03, .80, .11), T(5.155, 0, 2.78), 'dark', .005); [box(f'bwg{i}', (.02, .14, .055), T(5.172, -.27+.18*i, 2.78), 'glow2', 0) for i in range(4)]
# sensor crown
box('cr', (.9, .62, .22), T(4.35, 0, 3.20), 'char', .04); greeble('crg', T(4.35, 0, 3.30), .8, .5, 24, rnd, .16); ring('dish', 0, .06, .02, .26, 'gunmetal', 40, .01, T(3.92, 0, 3.55) @ Ry(20)); cyl('dst', (4.05, 0, 3.2), (3.96, 0, 3.55), .05, 'steel', 16, .005); [cyl(f'an{i}', (4.5+.13*i, .16*(-1)**i, 3.2), (4.62+.16*i, .16*(-1)**i, 4.3-.25*i), .022, 'gunmetal', 10, .003) for i in range(3)]; cyl('al', (4.62, .16, 4.3), (4.623, .16, 4.34), .035, 'glow1', 14, 0)
# ------------------------------------------------------------ four engines
NOZ = []
for s in (1, -1):
    for k, (y, z, r, x) in enumerate(((.80, -.02, .62, 6.0), (2.10, -.02, .52, 5.7))):
        M = T(x, s*y, z); tg = f'en{s}{k}'; lathe(tg+'c', [(-1.2, 0), (-1.2, r*1.06), (.1, r*1.06), (.55, r*.98), (.55, 0)], 'char', 56, M, .02); arcrow(tg+'a', M, -.95, .05, r*1.06, cuts(6, 30), .06, dg, None, .014); [ring(f'{tg}r{i}', .08+.09*i, .13+.09*i, r*.8, r*1.12-.012*i, ('gunmetal', 'black')[i % 2], 56, .007, M) for i in range(5)]
        nozzle(tg+'n', M @ T(.68, 0, 0), r*1.06, r*2.05, 10, ('dgrey', 'char')); NOZ.append([x+.68+r*2.0, s*y, z, round(r*.82, 3)])
for y, w in ((0, .40), (1.46, .36), (-1.46, .36)): box(f'ef{y}', (1.3, w, 1.3), T(5.95, y, 0), 'black', .05); greeble(f'eg{y}', T(6.61, y, 0) @ Ry(90), 1.1, w*.8, 16, rnd, .08)
[box(f'er{s}', (1.6, 2.5, .14), T(5.95, s*1.45, .74) @ Rx(-s*10), 'grey', .03) for s in (1, -1)]; [vent(f'ev{s}{i}', T(5.95, s*(1.0+.95*i), .895-.168*i) @ Rx(-s*10), 1.0, .5, 9, 'black', 'gunmetal', .06) for s in (1, -1) for i in range(2)]
greeble('kb', T(3.6, 0, -1.10) @ Rx(180), 4.4, 2.2, 60, rnd, .16)
# ------------------------------------------------------------ right shoulder wing
section('20_wing')
def sec(y, x0, x1, th, z): return [(x0, y, z-.02), (x0+.42, y, z+th*.5), (x1-.35, y, z+th*.5), (x1, y, z+th*.22), (x1, y, z-th*.30), (x1-.4, y, z-th*.5), (x0+.55, y, z-th*.5), (x0+.05, y, z-th*.22)]
WS = [sec(-2.35, 1.05, 6.05, .86, .16), sec(-4.6, 1.45, 6.25, .70, .10), sec(-5.9, 2.35, 6.55, .46, .02)]; wg = loft('wg', WS, 'black'); tw = bvh(wg)
hull('w', tw, WS, {0: gm, 1: gm, 2: dg, 3: dk, 4: dk, 5: dk, 6: dk, 7: dk}, gm, .52, along=(1, 0, 0), thick=.07, r=.017, gap=.012, edge=.03, ch=.3, far=.9)
def ow(x, y, h=.05): p, n = drop(tw, UP, x, y, 2.5); return Matrix.Translation(p+n*h) @ frame3((0, 0, 0), (1, 0, 0), n)
# raised armour slab, its own panels and a row of slots
so = cham([(2.05, -2.6), (5.55, -2.6), (5.75, -4.35), (2.35, -4.35)], .25); Z = .60; sb = plate('sb', so, [], .22, 'black', T(0, 0, Z), .03); ts = bvh(sb); panels('sp', ts, inset(ccw(so), .05), T(0, 0, Z+.11), .55, gm, .06, 6, .017, .012, ch=.3)
for i in range(11): box(f'sq{i}', (.13, .36, .05), T(2.62+.27*i, -4.20, Z+.17) @ Rz(12), 'dark', .008); box(f'sqr{i}', (.17, .42, .035), T(2.62+.27*i, -4.20, Z+.165) @ Rz(12), 'gunmetal', .01)
for i in range(8): u = i/7; box(f'tv{i}', (.26, .20, .22), T(1.28+.30*u, -2.62-1.75*u, .10-.05*u) @ Ry(-20), ('gunmetal', 'black')[i % 2], .02)      # teeth under the leading edge
for i, (x, y) in enumerate(((2.6, -5.0), (3.4, -5.25), (5.7, -5.35))): G = ow(x, y, .04); ring(f'ho{i}', 0, .08, .15, .25, 'char', 40, .012, G @ Ry(-90)); cyl(f'hd{i}', G, G @ Vector((0, 0, .02)), .16, 'dark', 32, 0); cyl(f'hc{i}', G @ Vector((0, 0, .01)), G @ Vector((0, 0, .05)), .07, 'steel', 20, .006)
vent('wv1', T(4.9, -3.35, Z+.19), .95, .95, 10, 'black', 'gunmetal', .10); vent('wv2', ow(4.7, -5.15, .08), 1.1, .42, 10, 'black', 'gunmetal', .08); bay('wb', T(2.95, -3.15, Z+.17), .60, .42, .10, True, 'gunmetal'); box('wbg', (.50, .30, .02), T(2.95, -3.15, Z+.19), 'glow2', 0)
box('pod', (2.3, .62, .46), T(4.05, -2.72, Z+.36), 'grey', .09); box('pod2', (1.7, .40, .14), T(4.15, -2.72, Z+.64), 'char', .04); box('pod3', (.12, .50, .32), T(2.88, -2.72, Z+.36), 'black', .02); [cyl(f'pdt{i}', (2.80, -2.86+.14*(i % 3), Z+.28+.15*(i//3)), (2.95, -2.86+.14*(i % 3), Z+.28+.15*(i//3)), .052, 'dark', 16, .004) for i in range(6)]; [box(f'pdr{i}', (.06, .66, .50), T(3.3+.45*i, -2.72, Z+.36), 'gunmetal', .015) for i in range(4)]
bl = [(2.6, 0), (6.9, 0), (7.45, .55), (6.6, .62), (4.3, .40)]; plate('blade', bl, [], .16, 'char', T(0, -5.85, .02) @ Matrix.Diagonal((1, -1, 1, 1)), .03); [box(f'bls{i}', (.55, .20, .05), T(4.4+.70*i, -6.05-.02*i, .11) @ Rz(-4), ('grey', 'red')[i == 3], .012) for i in range(4)]; cyl('bll', (7.40, -6.38, .02), (7.47, -6.40, .02), .05, 'glow1', 16, 0)
for i in range(4): pipe(f'wp{i}', [ow(x, y, .10).translation for x, y in ((1.75+.1*i, -2.5-.12*i), (2.1+.1*i, -3.6-.12*i), (2.4+.1*i, -4.55-.10*i))], .035, ('gunmetal', 'steel', 'red3', 'gunmetal')[i], 5)
greeble('wgb', T(3.9, -3.6, -.22) @ Rx(180), 3.6, 2.0, 46, rnd, .15); box('wr', (3.8, .5, .7), T(3.6, -2.35, .12), 'black', .04); [cyl(f'gl{k}', (1.2, -4.75-.17*k, -.10), (2.2, -4.75-.17*k, -.10), .05, 'gunmetal', 20, .006) for k in (0, 1)]; [cyl(f'gm{k}', (1.05, -4.75-.17*k, -.10), (1.35, -4.75-.17*k, -.10), .075, 'black', 20, .006) for k in (0, 1)]
# ------------------------------------------------------------ turret, built at the origin: yaw about Z, guns along -X
section('30_turret')
lathe('tb', [(0, .0), (0, .62), (.07, .64), (.12, .60), (.12, .50), (.20, .48), (.20, 0)], 'gunmetal', 64, Ry(-90), .01); bolts('tbb', [((.60*math.cos(rad(a)), .60*math.sin(rad(a)), .085), (0, 0, 1)) for a in range(0, 360, 20)], .026, 'steel', 'hex'); ring('tbr', .125, .165, .3, .565, 'black', 56, .008, Ry(-90))
tr = [[(x, w*.62, h), (x, w, h*.62+.08), (x, w, .20), (x, -w, .20), (x, -w, h*.62+.08), (x, -w*.62, h)] for x, w, h in ((-.62, .30, .46), (-.30, .50, .70), (.35, .50, .72), (.68, .36, .52))]; to = loft('th', tr, 'black', bevel=.02); tt = bvh(to); hull('t', tt, tr, {0: rm, 1: gm, 3: gm, 4: rm, 5: rm}, rm, .16, thick=.05, r=.013, gap=.010, edge=.02)
box('tm', (.36, .46, .30), T(-.62, 0, .40), 'char', .04)
for s in (1, -1):
    Q = T(0, s*.135, .40); lathe(f'tg{s}', [(-2.25, .035), (-2.25, .075), (-1.98, .075), (-1.97, .055), (-1.45, .060), (-1.44, .085), (-1.05, .085), (-1.04, .070), (-.80, .075), (-.79, .105), (-.55, .105), (-.55, 0)], 'gunmetal', 28, Q, .005); [ring(f'tgr{s}{i}', -1.40+.07*i, -1.37+.07*i, .05, .105, 'steel', 28, .004, Q) for i in range(5)]; box(f'tgs{s}', (.55, .06, .10), Q @ T(-1.15, 0, -.11), 'char', .01); hose(f'tgh{s}', [(-.5, s*.36, .28), (-.72, s*.34, .30), (-.80, s*.22, .34)], .03, 'rubber', 6, 8); cyl(f'tc{s}', (.05, s*.52, .40), (.05, s*.62, .40), .15, 'gunmetal', 32, .012)
cyl('teye', (-.60, .0, .60), (-.42, 0, .62), .075, 'black', 24, .008); cyl('teg', (-.612, 0, .599), (-.602, 0, .60), .052, 'glow2', 20, 0); box('tbox', (.42, .34, .16), T(.45, 0, .74) @ Ry(8), 'char', .03); vent('tv', T(.12, 0, .77), .30, .30, 5, 'black', 'gunmetal', .04)
import json; PK = {'20_wing': (0, 20, 0), '30_turret': (0, 40, 0)}
G1 = ow if False else None
bv = bpy.data.collections; TU = [[3.75, -3.55, .60+.17], [3.75, 3.55, .60+.17], [-.55, -.0, float(drop(tb, UP, -.55, 0, 2.5)[0].z)+.07]]
for c, d in PK.items(): shift(c, d)
json.dump(PK, open(HERE+'/park.json', 'w'))
json.dump({'length': 15.8, 'joints': {'wing': [0, -2.35, .16], 'turret': [0, 0, 0], 'turrets': TU}, 'nozzles': NOZ, 'weak': [[1.45, 0, 2.0], [2.95, -3.15, .85], [2.95, 3.15, .85]]}, open(HERE+'/rig.json', 'w')); save(HERE+'/out/corsair.blend')
web_cull(HERE+'/out/corsair.blend')
