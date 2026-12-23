"""UNDERSTACK, the parts a vertical city is made of. Each section is one module, parked along +Y. Metres. Modules face -X."""
import sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE+'/../kit')
from kit import *
SC[0] = 5.; reset(); rnd = random.Random(12); random.seed(12); base_library(1.2)
k = dict(under=(.13, .055, .025), under_m=.3, under_r=.75, grime=1.35, bump=.7, streak=1.)
material('conc', (.22, .225, .21), .85, 0, chip=.35, **{**k, 'under': (.12, .12, .115)}); material('conc2', (.13, .14, .135), .88, 0, chip=.35, **{**k, 'under': (.08, .08, .08)}); material('cream', (.60, .55, .44), .55, 0, chip=1.0, **k); material('teal', (.05, .16, .16), .6, 0, chip=1.1, **k); material('rust', (.22, .085, .035), .8, .2, chip=.6, **k); material('orange', (.62, .19, .02), .5, 0, chip=1.0, **k); material('hull', (.62, .60, .55), .4, 0, chip=.7, **k); material('red', (.45, .03, .02), .45, 0, chip=.8, **k); material('tarp', (.10, .17, .20), .8, 0, grime=1.2); material('tarp2', (.34, .12, .05), .8, 0, grime=1.2)
plain('glow4', (1, 1, 1), .4)
def ac(n, x, y, z, s=1.): box(n, (.42*s, .95*s, .68*s), T(x, y, z), 'cream', .03*s, 1); cyl(n+'g', (x-.21*s, y-.14*s, z), (x-.235*s, y-.14*s, z), .26*s, 'black', 20, .0); ring(n+'r', -.03, .0, .24*s, .29*s, 'gunmetal', 20, .0, T(x-.215*s, y-.14*s, z)); box(n+'b', (.3*s, .05, .05), T(x+.25*s, y, z-.36*s), 'rust'); hose(n+'h', [(x, y+.45*s, z-.2), (x+.1, y+.55*s, z-.8), (x+.25, y+.5*s, z-1.4)], .025, 'black', 3, 5)
PK = {}
def mod(n): PK[n] = (0, 60.*len(PK), 0); section(n)
# ------------------------------------------------------------ two apartment slabs, 12 m wide, 4 floors of 3 m, 5 m deep. x from 0 to 5, front at x = 0
for v in (0, 1):
    mod(f'{10+v}_flat{"ab"[v]}'); W, HF, NF = 12., 3., 4
    box('core', (4.6, W-.1, HF*NF-.02), T(2.7, 0, HF*NF/2), 'conc2' if v else 'conc', .05, 1)
    for f in range(NF):
        z = f*HF; box(f'sl{f}', (1.5, W, .22), T(-.25, 0, z+.11), 'conc', .03, 1)
        for b in range(4):
            y = -W/2+1.5+3*b; k_ = rnd.random(); m = rnd.choice(('conc', 'cream', 'teal', 'conc2', 'rust')); box(f'pw{f}{b}', (.9, .16, HF-.2), T(.05, y-1.5, z+HF/2), 'conc2', .02, 1)
            lit = rnd.random() < .42; g = rnd.choice(('glow1', 'glow1', 'glow2')) if lit else 'dark'; ww = rnd.uniform(1.3, 2.2); wy = y+rnd.uniform(-.3, .3)
            box(f'wn{f}{b}', (.06, ww, 1.35), T(.39, wy, z+1.55), g); [box(f'wf{f}{b}{i}', (.10, .07, 1.45), T(.34, wy-ww/2+ww*i/3, z+1.55), 'gunmetal', .01, 1) for i in range(4)]; box(f'wt{f}{b}', (.14, ww+.14, .08), T(.34, wy, z+2.26), 'gunmetal'); box(f'wb{f}{b}', (.14, ww+.14, .08), T(.34, wy, z+.85), 'gunmetal')
            if k_ < .42:      # railing
                for i in range(9): cyl(f'rl{f}{b}{i}', (-.93, y-1.35+.3375*i, z+.2), (-.93, y-1.35+.3375*i, z+1.2), .018, 'gunmetal', 6, 0)
                cyl(f'rt{f}{b}', (-.93, y-1.42, z+1.2), (-.93, y+1.42, z+1.2), .035, 'rust', 8, 0)
            elif k_ < .75: box(f'pn{f}{b}', (.08, 2.85, 1.05), T(-.93, y, z+.70), m, .015, 1); [box(f'pr{f}{b}{i}', (.05, .06, 1.0), T(-.985, y-1.2+.4*i, z+.7), m, 0) for i in range(7)]
            else: box(f'en{f}{b}', (1.25, 2.8, 2.55), T(-.45, y, z+1.5), m, .03, 1); box(f'eg{f}{b}', (.05, 1.9, .85), T(-1.09, y, z+1.75), g); [box(f'eb{f}{b}{i}', (.07, .06, .9), T(-1.10, y-.95+.475*i, z+1.75), 'black') for i in range(5)]
            q = rnd.random()
            if q < .55: ac(f'ac{f}{b}', -1.20, y+rnd.uniform(-.7, .7), z+rnd.choice((.45, .75)), rnd.uniform(.85, 1.15))
            if q > .62:
                M = T(-1.35, y, z+2.55) @ Ry(-24); box(f'aw{f}{b}', (1.1, 2.4, .04), M, rnd.choice(('tarp', 'tarp2', 'rust', 'teal')), .01, 1); [cyl(f'as{f}{b}{s}', M @ Vector((-.45, s*1.1, 0)), (-.93, y+s*1.1, z+1.7), .02, 'gunmetal', 6, 0) for s in (1, -1)]
            if rnd.random() < .3: hose(f'ln{f}{b}', [(-1.0, y-1.4, z+2.3), (-1.05, y, z+2.12), (-1.0, y+1.4, z+2.3)], .012, 'black', 4, 4); [box(f'cl{f}{b}{i}', (.03, rnd.uniform(.3, .5), rnd.uniform(.5, .8)), T(-1.04, y-1.+.5*i, z+1.85), rnd.choice(('tarp', 'tarp2', 'cream', 'red', 'hull')), 0) for i in range(5) if rnd.random() < .8]
    for i in range(5): y = -5.4+2.7*i+rnd.uniform(-.4, .4); cyl(f'pp{i}', (-.05, y, .0), (-.05, y, 12.), rnd.choice((.06, .09, .13)), rnd.choice(('rust', 'gunmetal', 'cream')), 12, 0); [ring(f'pr{i}{j}', -.05, .05, .05, .17, 'gunmetal', 12, 0, T(-.05, y, 1.5+3*j) @ Ry(90)) for j in range(4)]
    for i in range(4): y = rnd.uniform(-5.5, 5); hose(f'cb{i}', [(-1.0, y, 11.6), (-1.25, y+rnd.uniform(-1, 1), 8), (-1.15, y+rnd.uniform(-1, 1), 4.5), (-1.0, y+rnd.uniform(-1, 1), .3)], .035, 'black', 4, 5)
# ------------------------------------------------------------ armoured cream block with a round joint, 9 x 9
mod('12_block'); box('b', (5, 8.8, 8.8), T(2.7, 0, 4.5), 'conc2', .1); tb = bvh(bpy.data.objects['b']); M = Matrix(((0, 0, -1, 0), (-1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
for i, q in enumerate(tile([(-4.4, .1), (4.4, .1), (4.4, 8.9), (-4.4, 8.9)], 3.2, rnd, 10, 1.)):
    p = cham(inset(q, .07), .35, {rnd.randrange(4)}); th = rnd.uniform(.12, .5); lay(f'p{i}', tb, p, M, th, rnd.choice(('cream',)*4+('conc', 'orange', 'hull')), 0, bev=.05, far=8, both=0); lay_bolts(f'pb{i}', tb, p, M, th, .06, 'steel', 'hex', .22, 8)
    if rnd.random() < .45 and area2(p) > 3: c = sum((Vector((x, y)) for x, y in p), Vector((0, 0)))/len(p); vent(f'v{i}', Matrix.Translation(M @ Vector((c.x, c.y, 0))+Vector((.2-th-.02, 0, 0))) @ M.to_3x3().to_4x4(), 1.3, .8, 6, 'black', 'gunmetal', .12)
J = T(-.35, 1.1, 5.1); lathe('jt', [(-1.5, 0), (-1.5, .5), (-1.35, .62), (-1.1, .62), (-1.08, 1.1), (-.95, 1.25), (-.7, 1.25), (-.68, 1.6), (-.55, 1.78), (.1, 1.85), (.5, 1.95), (.9, 1.95)], 'cream', 64, J, .03); ring('jr', -.9, -.62, 1.28, 1.44, 'gunmetal', 64, .02, J); ring('jr2', -1.52, -1.36, .22, .44, 'orange', 48, .02, J); bolts('jb', [(J @ polar(-.69, 1.49, 15*i), (-1, 0, 0)) for i in range(24)], .055, 'steel', 'hex'); bolts('jb2', [(J @ polar(-1.09, .86, 30*i), (-1, 0, 0)) for i in range(12)], .07, 'steel', 'hex')
for i in range(7): hose(f'h{i}', [(-.2, -3.6+.32*i, 9.0), (-.95, -3.5+.3*i, 6.8), (-1.0, -3.2+.25*i, 3.2), (-.3, -3.4+.3*i, .4)], .085, ('black', 'rubber', 'orange')[i % 3], 7, 8)
# ------------------------------------------------------------ turbine, 6 m across, blows along -X
mod('13_turbine')
lathe('t', [(-1.1, 2.62), (-1.25, 2.75), (-1.2, 3.0), (-.9, 3.12), (.5, 3.1), (.55, 2.98), (.8, 2.98), (.85, 3.1), (1.5, 2.95), (1.6, 2.7), (1.4, 2.6), (-.9, 2.58)], 'cream', 96, None, .04, True); lathe('hub', [(-.9, 0), (-.88, .25), (-.7, .55), (-.3, .7), (.8, .7), (1.2, .3), (1.25, 0)], 'orange', 48, None, .03); ring('t2', -.35, .15, 3.08, 3.24, 'gunmetal', 96, .03); bolts('tb', [(polar(-1.24, 2.88, 11.25*i), (-1, 0, 0)) for i in range(32)], .06, 'steel', 'hex')
for i in range(5): box(f'st{i}', (.28, .16, 2.1), at(.95, 1.65, 72*i+18), 'gunmetal', .03, 1)
[ring(f'gr{i}', 1.45, 1.52, .55+.52*i, .59+.52*i, 'black', 48, 0) for i in range(4)]; box('tm', (1.6, 2.6, .8), T(.2, 0, -3.35), 'conc2', .08); [box(f'tl{s}', (1., .3, 1.4), T(.2, s*1.4, -2.95) @ Rx(s*28), 'gunmetal', .04) for s in (1, -1)]
mod('14_rotor'); lathe('rh', [(-.95, 0), (-.93, .2), (-.75, .5), (-.35, .62), (-.3, .3)], 'hull', 40, None, .02); bm = bmesh.new()
for b in range(9):
    rows = [[bm.verts.new(at(-.55, .45+2.08*u, 40*b) @ Rz(30+34*u) @ Vector((c*(1-.15*u), 0, 0))) for c in (-.48, -.15, .15, .48)] for u in (0, .25, .5, .75, 1)]
    for a, c in zip(rows, rows[1:]): [bm.faces.new((a[i], a[i+1], c[i+1], c[i])) for i in range(3)]
from_bm('bl', bm, 'gunmetal').modifiers.new('s', 'SOLIDIFY').thickness = .06
# ------------------------------------------------------------ hanging cable, 24 m, with couplings (thin in X, sways in the shader)
mod('15_cable')
for i, (y, r, m) in enumerate(((-.34, .11, 'rubber'), (-.08, .16, 'rubber'), (.22, .09, 'black'), (.42, .13, 'rubber'))):
    hose(f'c{i}', [(rnd.uniform(-.12, .12), y+rnd.uniform(-.15, .15), -4.*j) for j in range(7)], r, m, 5, 9)
    for j in range(3): z = -3.5-6.5*j-rnd.uniform(0, 3); cyl(f'k{i}{j}', (0, y, z), (0, y, z-1.1), r*1.75, 'orange', 18, .03); [cyl(f'kk{i}{j}{q}', (0, y, z+.05-1.1*q), (0, y, z-.10-1.1*q), r*2.0, 'gunmetal', 18, .02) for q in (0, 1)]
# ------------------------------------------------------------ train car, 18 m along Y, floor at z = 0
mod('16_train'); L = 18.; bmO = [(-1.5, .35), (-1.55, 2.2), (-1.3, 3.05), (-.8, 3.3), (.8, 3.3), (1.3, 3.05), (1.55, 2.2), (1.5, .35), (1.2, 0), (-1.2, 0)]
def tr(y0, y1, k_=1.): return [[(x*k_, y, 1.6+(z-1.6)*k_) for x, z in bmO] for y in (y0, y1)]
c = loft('car', tr(-8.85, 8.85), 'hull', bevel=.08)
for s in (1, -1):
    box(f'st{s}', (.05, 17.6, .34), T(s*1.535, 0, .92), 'red', .01, 1); box(f'st2{s}', (.05, 17.6, .10), T(s*1.545, 0, 1.22), 'orange', .01, 1); box(f'gl{s}', (.05, 17.2, .92), T(s*1.545, 0, 1.92), 'dark')
    for i in range(11): y = -8.0+1.6*i; box(f'w{s}{i}', (.05, 1.25, .74), T(s*1.56, y, 1.92), 'glow1', .0); box(f'wf{s}{i}', (.07, .10, .92), T(s*1.56, y+.8, 1.92), 'hull', .01, 1)
    for y in (-4.8, 4.8): box(f'd{s}{y}', (.06, 1.5, 2.1), T(s*1.55, y, 1.45), 'cream', .02, 1); box(f'dg{s}{y}', (.04, 1.1, .75), T(s*1.585, y, 1.92), 'glow1')
for i in range(5): box(f'rf{i}', (1.5, 2.2, .3), T(0, -7+3.5*i, 3.4), 'gunmetal', .06); vent(f'rv{i}', T(0, -7+3.5*i, 3.57), 1.2, 1.8, 6, 'black', 'steel', .06)
for y in (-6.2, -4.4, 4.4, 6.2): box(f'bg{y}', (2.0, 1.2, .5), T(0, y, -.28), 'black', .06); [cyl(f'bw{y}{s}', (s*.8, y, -.42), (s*1.05, y, -.42), .36, 'steel', 24, .02) for s in (1, -1)]
box('bx', (2.2, 5, .55), T(0, 0, -.25), 'gunmetal', .06); [box(f'hl{s}', (.36, .06, .16), T(s*.95, -8.88, .75), 'glow4', .01, 1) for s in (1, -1)]; [box(f'tl{s}', (.36, .06, .12), T(s*.95, 8.88, .75), 'glow3', .01, 1) for s in (1, -1)]; box('ws', (2.3, .06, 1.0), T(0, -8.89, 2.15), 'dark', .02)
# ------------------------------------------------------------ track, 12 m along Y, rail head at z = 0
mod('17_track'); box('dk', (4.2, 12, .5), T(0, 0, -1.15), 'conc', .06, 1)
for s in (1, -1): box(f'gi{s}', (.35, 12, 1.5), T(s*1.7, 0, -1.75), 'rust', .04, 1); box(f'rl{s}', (.14, 12, .16), T(s*.92, 0, -.86), 'steel', .02, 1); [box(f'gr{s}{i}', (.42, .12, 1.4), T(s*1.7, -5.5+1.22*i, -1.75), 'rust', .01, 1) for i in range(10)]; cyl(f'hr{s}', (s*2.05, -6, .15), (s*2.05, 6, .15), .045, 'orange', 8, 0); [cyl(f'hp{s}{i}', (s*2.05, -5.5+2.2*i, -.9), (s*2.05, -5.5+2.2*i, .15), .04, 'gunmetal', 8, 0) for i in range(6)]
[box(f'sl{i}', (2.6, .3, .14), T(0, -5.6+.8*i, -.96), 'conc2', .02, 1) for i in range(15)]; hose('tw', [(1.95, -6, -1.0), (2.0, 0, -1.12), (1.95, 6, -1.0)], .06, 'black', 6, 6); hose('tw2', [(-1.95, -6, -1.3), (-2.05, 0, -1.5), (-1.95, 6, -1.3)], .08, 'orange', 6, 6)
# ------------------------------------------------------------ flying car, 4.6 m, forward -X
mod('18_car'); F = Field((-2.7, -1.25, -.75), (2.7, 1.25, 1.1), .05); F.add(F.rbox((0, 0, 0), (2.25, .92, .34), .26)); F.add(F.rbox((.25, 0, .42), (1.05, .72, .36), .28), .35); F.cut(F.cone((-2.3, 0, .55), (-1.2, 0, .95), .32, .3), .2); [F.add(F.cone((x, s*.98, -.12), (x+.75, s*.98, -.12), .27, .24), .12) for x in (-1.75, .95) for s in (1, -1)]
F.mesh('body', 'hull', tris=5000); F.mesh('cab', 'dark', iso=.012, keep=np.maximum(.36-F.z, np.maximum(np.abs(F.x-.2)-.95, F.z-.70)), tris=1600); F.mesh('str', 'red', iso=.012, keep=np.maximum(np.abs(F.z-.06)-.055, np.abs(F.x)-1.5), tris=900)
for x in (-1.45, 1.35):
    for s in (1, -1): cyl(f'th{x}{s}', (x, s*.98, -.36), (x, s*.98, -.46), .22, 'gunmetal', 24, .02); cyl(f'tg{x}{s}', (x, s*.98, -.455), (x, s*.98, -.47), .17, 'glow4', 24, 0)
[box(f'h{s}', (.05, .42, .08), T(-2.24, s*.55, .04), 'glow4', .01, 1) or box(f't{s}', (.05, .5, .07), T(2.24, s*.5, .10), 'glow3', .01, 1) for s in (1, -1)]; box('bm', (.3, 1.7, .16), T(-2.16, 0, -.22), 'black', .05); box('rk', (.9, .8, .10), T(.5, 0, .86), 'gunmetal', .03)
# ------------------------------------------------------------ foreground rail and girder, 6 m along Y
mod('19_rail'); SC[0] = 2.; box('gd', (.5, 6, .45), T(0, 0, -.25), 'rust', .03); box('gd2', (.7, 6, .06), T(0, 0, .0), 'gunmetal', .01)
[cyl(f'rp{i}', (-.2, -2.7+1.08*i, 0), (-.2, -2.7+1.08*i, 1.1), .03, 'rust', 14, .004) for i in range(6)]; [cyl(f'rr{z}', (-.2, -3, z), (-.2, 3, z), .032 if z > 1 else .022, 'rust' if z > 1 else 'gunmetal', 14, 0) for z in (1.1, .72, .36)]; bolts('gb', [((-.2, -2.85+.3*i, .03), (0, 0, 1)) for i in range(20)], .03, 'steel', 'hex'); hose('gh', [(.1, -3, .06), (.14, -1, .06), (.05, 1, .06), (.1, 3, .06)], .045, 'orange', 8, 8); hose('gh2', [(.2, -3, .06), (.2, 0, .06), (.22, 3, .06)], .03, 'black', 8, 8)
greeble('ggb', T(.05, 1.9, .05), .5, 1.0, 9, rnd, .1)
for c, d in PK.items(): shift(c, d)
import json; json.dump(PK, open(HERE+'/park.json', 'w')); save(HERE+'/out/city.blend')
