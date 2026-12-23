"""SIROCCO, an original desert strike craft. Forward -X, up +Z, about 5 units long. Left wing (+Y) is mirrored on the page."""
import sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE+'/../kit')
from kit import *
reset(); base_library(); rnd = random.Random(21); random.seed(3)
LE = lambda s0, s1: [(.755, -.655, 0, -.841+s0), (-.755, .655, 0, .841-s1)]        # band parallel to the leading edge
OR = (.62, .20, .018); GR = (.33, .33, .30)
Z = [(OR, LE(.40, .52)+[(0, 1, 0, .60)], True), (OR, LE(.56, .575)+[(0, 1, 0, .60)], True), (OR, [(-1, 0, 0, 1.42), (0, 1, 0, .115), (1, 0, 0, -2.02)], True), ((.03, .03, .03), [(-1, 0, 0, 1.56), (1, 0, 0, -1.585), (0, 1, 0, .115)], True), ((.03, .03, .03), [(-1, 0, 0, 1.61), (1, 0, 0, -1.635), (0, 1, 0, .115)], True),
     (OR, [(0, -1, 0, -.60), (0, 1, 0, .545), (1, 0, 0, -.55), (-1, 0, 0, -.98)], True), (OR, [(.755, -.655, 0, .22), (-.755, .655, 0, -.33), (0, 1, 0, 1.5)], True), (OR, [(1, .12, 0, 1.02), (0, 1, 0, .7), (0, -1, 0, -1.5)], True)]
kw = dict(under=(.20, .085, .035), under_m=.25, under_r=.7, chip=1.45, grime=1., streak=.85, flow='x', bump=.5)
material('hull', (.66, .62, .53), .52, 0, zones=Z, **kw); material('hull2', (.47, .46, .41), .55, 0, zones=Z, **kw); material('hull3', (.60, .55, .45), .58, 0, zones=Z, **kw); material('orange', OR, .5, 0, **kw)
material('burnt', (.24, .15, .09), .38, 1, grime=.7, bump=.4); material('tan', (.36, .30, .22), .5, .3, under=(.3, .3, .3), chip=.7, grime=.9, streak=.4, flow='x'); material('suit', (.13, .115, .075), .86, 0, grime=.8, bump=.9); material('leather', (.10, .045, .02), .55, 0, grime=.5); material('helmet', (.62, .60, .54), .3, 0, zones=[(OR, [(0, 1, 0, -.03), (0, -1, 0, -.03)], False)], under=(.2, .2, .2), chip=.4)
paint = lambda: rnd.choice(('hull',)*5+('hull2', 'hull3'))
def panels(tag, t, region, M, amin, thick=.012, tilt=10, r=.0052, mats=None, bolt=True, step=.09, both=.35):
    for i, q in enumerate(tile(region, amin, rnd, tilt)):
        p = inset(q, .0024)
        if len(p) < 3 or area2(p) < amin*.12: continue
        if rnd.random() < .35: p = cham(p, .02, {rnd.randrange(len(p))})
        k = thick*rnd.choice((.8, 1, 1, 1.35)); lay(f'{tag}{i}', t, p, M, k, mats() if mats else paint(), step, both=both)
        if bolt and area2(p) > amin*.5: lay_bolts(f'{tag}b{i}', t, p, M, k, r, 'steel' if rnd.random() < .7 else 'black', 'rivet', .016)
# ------------------------------------------------------------ fuselage
section('10_body')
ST = [(-2.05, .15, .08, .10, .03, -.05, -.12, .07), (-1.5, .27, .13, .17, .05, -.07, -.17, .12), (-.9, .42, .20, .25, .06, -.08, -.22, .20), (-.2, .52, .26, .30, .07, -.09, -.25, .26), (.6, .55, .28, .32, .07, -.09, -.25, .28), (1.3, .50, .26, .30, .06, -.08, -.22, .25), (1.6, .42, .20, .22, .05, -.07, -.18, .20)]
def ringat(x, g=0):
    for a, b in zip(ST, ST[1:]):
        if a[0] <= x <= b[0]: u = (x-a[0])/(b[0]-a[0]); w, tw, zt, z1, z2, zb, bw = (a[i]+(b[i]-a[i])*u for i in range(1, 8)); break
    return w, tw, zt, z1, z2, zb, bw
rings = []
for x, w, tw, zt, z1, z2, zb, bw in ST: rings.append([(x, tw, zt), (x, w, z1), (x, w, z2), (x, bw, zb), (x, -bw, zb), (x, -w, z2), (x, -w, z1), (x, -tw, zt)])
core = loft('core', rings, 'satin'); tb = bvh(core); hole = core.modifiers.new('h', 'BOOLEAN'); cu = lathe('zcut', [(-1.24, 0), (-1.24, .04), (-1.1, .185), (-.8, .262), (-.32, .30), (.2, .262), (.5, .17), (.62, .06), (.62, 0)], 'dark', 48, T(0, 0, .30) @ Matrix.Diagonal((1.0, 1.0, .52, 1))); hole.object = cu; hole.operation = 'DIFFERENCE'; hole.solver = 'EXACT'; dg_ = bpy.context.evaluated_depsgraph_get(); me_ = bpy.data.meshes.new_from_object(core.evaluated_get(dg_)); core.modifiers.clear(); core.data = me_; bpy.data.objects.remove(cu); I = Matrix.Identity(4); MIR = lambda p: [(x, -y) for x, y in p][::-1]; UP = Matrix.Diagonal((1, -1, -1, 1)); UPS = Rx(180)
W = lambda x: ringat(x)[0]; TW = lambda x: ringat(x)[1]
# shoulders: from the spine edge to the outer edge, nose to wing
cx = [-2.03, -1.72, -1.4, -1.05, -.72]
for s in (1, -1):
    for a, b in zip(cx, cx[1:]):
        reg = [(a, TW(a)*.92), (b, TW(b)*.92), (b, W(b)*.985), (a, W(a)*.985)]; reg = reg if s > 0 else MIR(reg); panels(f'sh{s}{a}', tb, reg, I, .055, tilt=22, step=.07, both=.75)
    for a, b in ((-.72, -.1), (-.1, .55), (.55, 1.1), (1.1, 1.58)):
        reg = [(a, TW(a)*1.02), (b, TW(b)*1.02), (b, W(b)*.99), (a, W(a)*.99)]; reg = reg if s > 0 else MIR(reg); panels(f'rt{s}{a}', tb, reg, I, .075, tilt=22, step=.07, both=.75)
    for a, b in zip([-2.0, -1.6, -1.2, -.8], [-1.6, -1.2, -.8, -.45]):      # side cheeks
        box(f'ck{s}{a}', (b-a-.012, .012, .085), T((a+b)/2, s*(W((a+b)/2)+.003), -.012) @ Rz(-s*math.degrees(math.atan((W(b)-W(a))/(b-a)))*-1), rnd.choice(('hull', 'hull2', 'orange')), .004)
        vent(f'cv{s}{a}', T((a+b)/2, s*(W((a+b)/2)+.012), -.012) @ Rz(s*math.degrees(math.atan((W(b)-W(a))/(b-a)))) @ Rx(-90*s), .12, .05, 4, 'gunmetal', 'black', .014)
# spine channel ahead of the canopy: rails, hatches, a sensor block
for s in (1, -1): panels(f'sp{s}', tb, ([(-2.02, .004), (-1.2, .004), (-1.2, .10), (-2.02, .062)] if s > 0 else MIR([(-2.02, .004), (-1.2, .004), (-1.2, .10), (-2.02, .062)])), I, .02, .02)
for s in (1, -1): hose(f'rail{s}', [(-1.98, s*.083, .125), (-1.6, s*.112, .175), (-1.2, s*.142, .225), (-.98, s*.19, .25)], .009, 'black'); bolts(f'railb{s}', [((-1.95+.09*i, s*(.088+.0072*i), .128+.0122*i), (0, 0, 1)) for i in range(11)], .008, 'steel', 'cap')
for x, w, l in ((-1.86, .07, .10), (-1.70, .085, .13), (-1.52, .06, .06)): z = ringat(x)[2]; box(f'hb{x}', (l, w, .03), T(x, 0, z+.022) @ Ry(-7), 'tan', .006); box(f'hd{x}', (l*.6, w*.66, .02), T(x, 0, z+.034) @ Ry(-7), 'dark', .003); box(f'hs{x}', (l*.35, w*.5, .02), T(x, 0, z+.038) @ Ry(-7), 'steel', .003)
for s in (1, -1):       # dark slots and access latches
    for x, l in ((-1.78, .10), (-1.6, .15), (-1.22, .12), (-1.0, .16)): y = s*(TW(x)+W(x))/2*.92; p, n = drop(tb, I, x, y); M = Matrix.Translation(p+n*.014) @ aim(n); box(f'sl{s}{x}', (l, .018, .006), M @ Rz(-s*10), 'dark', .002); box(f'sm{s}{x}', (l+.016, .030, .004), M @ Rz(-s*10), 'black', .002)
for i in range(16):     # belly
    pass
for a, b in zip([-2.0, -1.4, -.8, -.2, .4, 1.0], [-1.4, -.8, -.2, .4, 1.0, 1.58]): panels(f'bl{a}', tb, [(a, -W(a)*.97), (b, -W(b)*.97), (b, W(b)*.97), (a, W(a)*.97)], UPS @ Matrix.Diagonal((1, 1, 1, 1)), .11, mats=lambda: rnd.choice(('hull2', 'hull3', 'tan')), both=.75)
# nose
lathe('nose', [(-2.72, 0), (-2.71, .012), (-2.66, .028), (-2.6, .046), (-2.4, .094), (-2.2, .135), (-2.12, .148), (-2.12, .13)], 'hull', 96, bevel=.002)
lathe('nose_tip', [(-2.80, 0), (-2.80, .008), (-2.735, .010), (-2.73, .022), (-2.69, .028), (-2.67, .031), (-2.665, .02)], 'gunmetal', 40, bevel=.001)
ring('nz1', -2.125, -2.085, .12, .172, 'gunmetal', 96, .005); ring('nz2', -2.085, -2.055, .12, .160, 'black', 96, .003); ring('nz3', -2.06, -2.025, .10, .178, 'tan', 96, .005); bolt_circle('nzb', -2.125, .160, 20, .007, 9, 'steel', 'cap')
for k in range(6): M = at(-2.33, .110, 60*k+30) @ Ry(-12.3); box(f'nzp{k}', (.16, .05, .008), M, ('orange', 'hull2')[k % 2], .003); bolts(f'nzpb{k}', [(M @ Vector((x, y, .004)), M.to_3x3() @ Vector((0, 0, 1))) for x in (-.068, .068) for y in (-.017, .017)], .0045, 'steel', 'rivet')
vent('nzv', at(-2.52, .066, 90) @ Ry(-13), .10, .05, 5, 'steel', 'black', .02)
# ------------------------------------------------------------ cockpit: tub, seat, pilot, panels
section('20_cockpit')
E = lambda x, r=1.: (.30*r)*math.sqrt(max(0, 1-((x+.32)/.98)**2))
CZ = .27
lathe('tub', [(-1.24, 0), (-1.24, .04), (-1.1, .185), (-.8, .262), (-.32, .30), (.2, .262), (.5, .17), (.62, .06), (.62, .0)], 'black', 64, T(0, 0, CZ-.005) @ Matrix.Diagonal((1, 1, .5, 1)))
o = bpy.data.objects['tub']; bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=(0, 0, CZ-.012), plane_no=(0, 0, 1), clear_outer=True); bmesh.ops.reverse_faces(bm, faces=bm.faces[:]); bm.to_mesh(o.data); bm.free()
rim = [(-.32+1.0*math.cos(rad(t)), .318*math.sin(rad(t))) for t in range(0, 360, 6)]
hose('rim', [(x, y, CZ+.012) for x, y in rim]+[(rim[0][0], rim[0][1], CZ+.012)], .021, 'gunmetal', 3, 7); hose('rim2', [(x*1.0-.0, y*1.10, CZ-.012) for x, y in rim]+[(rim[0][0], 0, CZ-.012)], .024, 'black', 3, 6)
bolts('rimb', [((x, y*1.07, CZ+.02), (0, y, .4)) for x, y in rim[::2]], .0085, 'steel', 'cap')
box('seat_b', (.10, .24, .34), T(.10, 0, CZ+.05) @ Ry(16), 'leather', .03, 3); box('seat_h', (.07, .15, .11), T(.16, 0, CZ+.235) @ Ry(12), 'leather', .025, 3); box('seat_f', (.26, .24, .06), T(-.06, 0, CZ-.075), 'leather', .025, 3)
F = Field((-.35, -.24, CZ-.12), (.16, .24, CZ+.30), .009)
F.add(F.cone((.03, 0, CZ-.02), (.045, 0, CZ+.10), .085, .10)); [F.add(F.cone((.045, s*.10, CZ+.105), (-.06, s*.155, CZ+.01), .042, .034), .03) or F.add(F.cone((-.06, s*.155, CZ+.01), (-.23, s*.09, CZ+.02), .033, .026), .02) for s in (1, -1)]; F.add(F.cone((.045, 0, CZ+.12), (.04, 0, CZ+.17), .05, .045), .03)
F.mesh('pilot', 'suit'); [hose(f'har{s}', [(-.075, s*.055, CZ-.0), (-.072, s*.055, CZ+.07), (-.045, s*.06, CZ+.135), (.05, s*.065, CZ+.155)], .011, 'orange') for s in (1, -1)]; box('hbk', (.02, .05, .04), T(-.082, 0, CZ+.055), 'steel', .005); [box(f'glv{s}', (.05, .045, .04), T(-.235, s*.075, CZ+.03), 'rubber', .015, 3) for s in (1, -1)]; F2 = Field((-.13, -.14, CZ+.12), (.16, .14, CZ+.36), .006); F2.add(F2.ell((.02, 0, CZ+.235), (.088, .076, .086))); F2.add(F2.rbox((-.035, 0, CZ+.20), (.045, .042, .04), .022), .03); F2.mesh('p_helm', 'helmet')
F3 = Field((-.13, -.14, CZ+.12), (.16, .14, CZ+.36), .006); F3.add(F3.ell((.012, 0, CZ+.238), (.090, .078, .07))); F3.mesh('p_visor', 'mirror', keep=np.maximum(np.maximum(F3.x+.012, F3.z-(CZ+.275)), (CZ+.212)-F3.z)); hose('p_hose', [(-.075, .02, CZ+.18), (-.10, .06, CZ+.10), (-.03, .13, CZ+.04), (.05, .15, CZ+.0)], .012, 'rubber')
box('dash', (.16, .40, .10), T(-.50, 0, CZ+.0) @ Ry(-14), 'black', .02); box('dash2', (.22, .30, .05), T(-.60, 0, CZ+.045) @ Ry(-8), 'leather', .02)
for y, w, m in ((-.115, .085, 'glow2'), (0, .105, 'glow1'), (.115, .085, 'glow2')): box(f'scr{y}', (.004, w, .062), T(-.420, y, CZ+.02) @ Ry(-14), m, .001); box(f'scf{y}', (.012, w+.014, .074), T(-.427, y, CZ+.02) @ Ry(-14), 'gunmetal', .003)
bm = bmesh.new(); [bm_box(bm, (.014, .010, .008), T(-.36+.03*i, s*(.20+.014*j), CZ+.028)) for i in range(9) for j in range(3) for s in (1, -1)]; from_bm('swt', bm, 'steel', bevel=.001, seg=1); [box(f'con{s}', (.36, .075, .06), T(-.24, s*.215, CZ-.008), 'gunmetal', .008) for s in (1, -1)]
cyl('stick', (-.24, 0, CZ-.07), (-.235, 0, CZ+.03), .012, 'steel'); box('grip', (.03, .11, .025), T(-.235, 0, CZ+.035), 'rubber', .01)
def arc(x, name, r=.013, m='gunmetal', k=1.02): hose(name, [(x, E(x, k)*math.cos(rad(t)), CZ+E(x, k)*math.sin(rad(t))) for t in range(0, 181, 15)], r, m, 3, 7)
arc(-.62, 'cf1', .012); arc(-.02, 'cf2', .017, 'tan'); arc(-.055, 'cf2b', .009, 'black'); arc(.40, 'cf3', .014)
hose('cfs', [(x, 0, CZ+E(x, 1.02)) for x in (-.02, .1, .2, .3, .4, .5)], .012, 'gunmetal', 4, 6)
lathe('cap', [(-1.42, 0), (-1.42, .036), (-1.40, .046), (-1.34, .046), (-1.335, .058), (-1.28, .062), (-1.275, .078), (-1.20, .088), (-1.195, .10), (-1.12, .118), (-1.11, .09)], 'steel', 56, T(0, 0, CZ+.005), .002)
section('21_glass')
lathe('canopy', [(-.32-.98*math.cos(rad(t)), .30*math.sin(rad(t))) for t in range(0, 181, 5)], 'dark', 72, T(0, 0, CZ)); o = bpy.data.objects['canopy']; bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=(0, 0, CZ+.005), plane_no=(0, 0, -1), clear_outer=True); bm.to_mesh(o.data); bm.free()
# ------------------------------------------------------------ tail: the collar behind the canopy, reactor spine, fins
section('30_tail')
TZ = .30
for x0, x1, r0, r1, m in ((.50, .56, .20, .33, 'gunmetal'), (.56, .62, .20, .305, 'black'), (.62, .70, .20, .335, 'burnt'), (.70, .74, .2, .30, 'black'), (.74, .84, .2, .32, 'gunmetal')): ring(f'co{x0}', x0, x1, r0, r1, m, 72, .006, T(0, 0, TZ-.03))
bolt_circle('cob', .50, .295, 22, .010, 0, 'steel', 'cap'); [o.data.transform(T(0, 0, TZ-.03)) for o in [bpy.data.objects['cob']]]
for k in range(-3, 4): a = 90+k*24; hose(f'coh{k}', [polar(.42, .30, a)+Vector((0, 0, TZ-.03)), polar(.50, .355, a+3)+Vector((0, 0, TZ-.03)), polar(.64, .36, a-3)+Vector((0, 0, TZ-.03)), polar(.80, .335, a)+Vector((0, 0, TZ-.03)), polar(.95, .24, a)+Vector((0, 0, TZ-.03))], .011+.004*(k % 2), 'rubber' if k % 2 else 'burnt')
lathe('spine', [(.80, 0), (.80, .15), (.86, .165), (.95, .165), (.955, .14), (1.0, .14), (1.005, .16), (1.14, .16), (1.145, .13), (1.19, .13), (1.195, .148), (1.36, .135), (1.365, .10), (1.46, .095), (1.465, .115), (1.62, .10), (1.64, .06), (1.64, 0)], 'burnt', 64, T(0, 0, TZ+.09), .004)
for s in (1, -1):
    box(f'wl{s}', (.92, .06, .16), T(1.12, s*.225, TZ+.02) @ Rx(-s*14), 'hull', .012); greeble(f'g{s}', T(1.1, s*.155, TZ+.06) @ Rx(-s*40), .8, .12, 16, rnd, .035); vent(f'tv{s}', T(1.12, s*.262, TZ+.03) @ Rx(-s*104), .5, .09, 12, 'gunmetal', 'black', .02)
    fin = [(.62, 0), (1.55, 0), (1.62, .50), (1.36, .52), (1.18, .44)]; M = T(0, s*.40, .24) @ Rx(-s*12) @ Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    plate(f'fin{s}', fin, [], .035, 'satin', M, .008); tf = bvh(bpy.data.objects[f'fin{s}'])
    for q in (1, -1): panels(f'fp{s}{q}', tf, inset(fin, .012) if q > 0 else inset([(x, -y) for x, y in fin], .012), T(0, s*.40, .24) @ Rx(-s*12) @ (Rx(-90) @ T(0, 0, 0) if q < 0 else Rx(90)) @ (Matrix.Identity(4)), .035, .009, mats=lambda: rnd.choice(('hull', 'hull', 'orange', 'hull2')), both=.1)
    box(f'fc{s}', (.34, .055, .05), T(1.50, s*(.40+.11), .24+.50), 'gunmetal', .012); cyl(f'fl{s}', (1.33, s*.51, .74), (1.31, s*.51, .74), .018, 'glow3')
    lathe(f'ex{s}', [(1.48, 0), (1.48, .10), (1.52, .135), (1.60, .15), (1.72, .148), (1.90, .125), (1.92, .118), (1.90, .108), (1.74, .125), (1.66, .10), (1.64, .0)], 'burnt', 56, T(0, s*.23, .02), .003); cyl(f'exg{s}', (1.665, s*.23, .02), (1.672, s*.23, .02), .098, 'glow3', 40, 0)
    for k in range(18): M = T(0, s*.23, .02) @ at(1.80, .140, 20*k) @ Ry(6.5); box(f'exp{s}{k}', (.20, .038, .008), M, 'gunmetal', .002, 1)
box('tb', (.24, .62, .24), T(1.52, 0, .02), 'satin', .03); greeble('tbg', T(1.645, 0, .02) @ Ry(90), .2, .16, 8, rnd, .03)
# ------------------------------------------------------------ left wing
section('40_wing')
def sec(y, x0, x1, th, z=0.): return [(x0, y, z), (x0+(x1-x0)*.10, y, z+th*.36), (x0+(x1-x0)*.38, y, z+th*.5), (x1-.03, y, z+th*.22), (x1, y, z), (x1-.03, y, z-th*.22), (x0+(x1-x0)*.38, y, z-th*.5), (x0+(x1-x0)*.10, y, z-th*.36)]
wing = loft('wcore', [sec(.40, -.77, 1.27, .19), sec(2.12, .72, 1.17, .07)], 'satin'); tw = bvh(wing)
LX = lambda y: -.75+(y-.42)/1.73*1.5; TX = lambda y: 1.25-(y-.4)*.05
ys = [.50, .92, 1.34, 1.74, 2.10]
def strip(y0, y1, a, b): X = lambda y, k: LX(y)+.05+(TX(y)-.045-LX(y)-.05)*k; return [(X(y0, a), y0), (X(y0, b), y0), (X(y1, b), y1), (X(y1, a), y1)]
for i, (a, b) in enumerate(zip(ys, ys[1:])):
    for j, (p, q) in enumerate(((0, .30), (.30, .74), (.74, 1))): panels(f'wt{i}{j}', tw, strip(a, b, p, q), I, .06, .012, 26, both=.8)
    panels(f'wb{i}', tw, [(x, -y) for x, y in strip(a, b, 0, 1)], UPS, .10, .010, 14, mats=lambda: rnd.choice(('hull2', 'hull3', 'tan')), both=.8)
for a, b in zip([.44, .75, 1.05, 1.36, 1.68], [.745, 1.045, 1.355, 1.675, 2.10]):   # leading edge caps
    m = (a+b)/2; L = math.dist((LX(a), a), (LX(b), b)); cyl(f'le{a}', (LX(a)+.012, a+.004, 0), (LX(b)+.012, b-.004, 0), .026, rnd.choice(('hull', 'tan', 'hull2')), 20, .004)
    box(f'fl{a}', (.13, b-a-.012, .03), T(TX(m)+.02, m, 0) @ Rz(2.8), rnd.choice(('hull', 'orange', 'hull2')), .008); cyl(f'fh{a}', (TX(m)-.05, m-.07, .012), (TX(m)-.05, m+.07, .012), .016, 'gunmetal', 16)
def on(x, y, h=.014): p, n = drop(tw, I, x, y); return Matrix.Translation(p+n*h) @ aim(n)
vent('wv1', on(.42, .66), .22, .17, 9, 'gunmetal', 'black', .03); vent('wv2', on(.86, .70), .14, .10, 6, 'gunmetal', 'tan', .02)
for x, y, l, a in ((-.02, .78, .18, 48), (.36, 1.42, .16, 82), (.62, 1.72, .12, 48), (.16, .98, .14, 6), (.86, 1.45, .13, 2)): M = on(x, y) @ Rz(a); box(f'ws{x}', (l, .020, .008), M, 'dark', .002); box(f'wsf{x}', (l+.02, .034, .005), M, 'black', .002)
for x, y in ((-.18, .74), (.62, 1.02), (.92, 1.72), (.12, 1.28)): M = on(x, y); box(f'wh{x}', (.09, .065, .014), M @ Rz(48), 'tan', .005); box(f'wi{x}', (.05, .03, .014), M @ T(0, 0, .008) @ Rz(48), 'dark', .003)
hose('wp1', [on(-.42, .62, .03).translation, on(-.10, .56, .03).translation, on(.18, .56, .03).translation, on(.26, .60, .03).translation], .009, 'black'); hose('wp2', [on(-.36, .66, .03).translation, on(-.08, .60, .03).translation, on(.20, .60, .03).translation], .007, 'burnt'); greeble('wg', on(1.02, 1.95, .01), .2, .16, 9, rnd, .022); greeble('wg2', on(.05, 1.16, .008) @ Rz(48), .24, .07, 7, rnd, .018)
for y, x in ((.95, -.02), (1.55, .42)): box(f'py{y}', (.62, .07, .20), T(x+.22, y, -.12), 'satin', .015); [cyl(f'pyc{y}{k}', (x+.05+.16*k, y-.055, -.10), (x+.05+.16*k, y+.055, -.10), .022, 'steel', 18) for k in range(3)]; hose(f'pyh{y}', [(x-.05, y+.045, -.06), (x+.0, y+.09, -.16), (x+.12, y+.10, -.24)], .013, 'rubber')
# tip: blade, long gun
box('tipb', (.62, .05, .10), T(.96, 2.145, 0), 'gunmetal', .015); plate('tipf', [(.85, 0), (1.22, 0), (1.36, .30), (1.16, .27)], [], .022, 'hull2', T(0, 2.15, .03) @ Rx(6) @ Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1))), .005)
G = T(0, 2.205, 0)
lathe('gun', [(-.10, .006), (-.10, .016), (-.02, .016), (-.02, .022), (.0, .022), (.0, .015), (.34, .017), (.34, .032), (.40, .034), (.41, .028), (.52, .030), (.53, .046), (.86, .048), (.88, .040), (1.0, .042), (1.02, .054), (1.30, .050), (1.38, .03), (1.55, .012), (1.56, 0)], 'tan', 40, G, .002); lathe('gunb', [(-.10, .010), (0, .010), (0, 0)], 'dark', 20, G)
for x in (.60, .80, 1.10): ring(f'gr{x}', x-.02, x+.02, .03, .060, 'gunmetal', 36, .004, G)
hose('gh', [(.55, 2.205, .05), (.75, 2.17, .10), (.95, 2.14, .055)], .010, 'rubber')
# ------------------------------------------------------------ engine (4x), dorsal pod (2x), fan
PK = {'50_engine': (0, 8, 0), '51_fan': (0, 12, 0), '52_pod': (0, 16, 0), '60_gear': (0, 20, 0)}
section('50_engine')       # intake at x=-.42
lathe('en', [(-.16, .02), (-.18, .15), (-.34, .172), (-.40, .180), (-.42, .190), (-.41, .204), (-.36, .212), (-.30, .214), (-.295, .203), (-.21, .205), (-.205, .220), (.02, .226), (.025, .212), (.10, .212), (.105, .224), (.32, .214), (.325, .198), (.42, .19), (.425, .202), (.62, .180), (.78, .150), (.80, .142), (.78, .130), (.60, .14), (.56, .02)], 'tan', 80, bevel=.003)
ring('en_l', -.425, -.385, .186, .208, 'burnt', 80, .005); [ring(f'enr{x}', x-.012, x+.012, .19, .235, 'gunmetal', 72, .003) for x in (-.24, .062, .372)]; cyl('eng', (.575, 0, 0), (.582, 0, 0), .135, 'glow3', 40, 0)
for k in range(10): M = at(-.09, .226, 36*k); box(f'enp{k}', (.17, .105, .010), M, ('hull', 'tan', 'hull2', 'burnt')[rnd.randrange(4)], .003); bolts(f'enb{k}', [(M @ Vector((x, y, .005)), M.to_3x3() @ Vector((0, 0, 1))) for x in (-.07, .07) for y in (-.04, .04)], .006, 'steel', 'cap')
for k in range(12): box(f'enq{k}', (.15, .07, .010), at(.215, .222, 30*k) @ Ry(2.5), ('tan', 'gunmetal', 'hull3')[rnd.randrange(3)], .003)
for k in range(5): a = 200+k*36; hose(f'enh{k}', [polar(-.20, .232, a), polar(-.05, .255, a+7), polar(.12, .25, a+3), polar(.35, .222, a)], .009, ('rubber', 'burnt')[k % 2])
for k in range(16): box(f'enn{k}', (.20, .046, .007), at(.68, .172, 22.5*k) @ Ry(9.5), 'gunmetal', .002, 1)
for k in range(7): M = at(-.25, .09, 360*k/7) @ Rz(14); box(f'enst{k}', (.10, .012, .15), M, 'gunmetal', .004)
section('51_fan')
lathe('hub', [(-.32, 0), (-.31, .02), (-.27, .042), (-.22, .05), (-.18, .05)], 'burnt', 40); bm = bmesh.new()
for k in range(20):
    rows = [[bm.verts.new(at(-.20, .04+.13*u, 18*k) @ Rz(28+34*u) @ Vector((c, 0, 0))) for c in (-.028, 0, .028)] for u in (0, .33, .66, 1)]
    for a, b in zip(rows, rows[1:]): [bm.faces.new((a[i], a[i+1], b[i+1], b[i])) for i in range(2)]
f = from_bm('blades', bm, 'gunmetal'); f.modifiers.new('s', 'SOLIDIFY').thickness = .004
section('52_pod')
lathe('pod', [(-.42, 0), (-.42, .016), (-.40, .022), (-.36, .040), (-.22, .108), (-.215, .118), (-.19, .128), (-.12, .134), (-.115, .122), (-.09, .122), (-.085, .146), (.07, .150), (.075, .134), (.11, .134), (.115, .152), (.28, .148), (.285, .132), (.32, .132), (.325, .142), (.42, .125), (.48, .08), (.49, .05), (.49, 0)], 'tan', 72, bevel=.003); lathe('podn', [(-.425, 0), (-.425, .018), (-.40, .026), (-.36, .043), (-.225, .111), (-.22, .10)], 'steel', 64)
[ring(f'pr{x}', x-.01, x+.01, .13, .158, 'gunmetal', 64, .003) for x in (-.05, .19)]; [box(f'pp{k}', (.12, .085, .009), at(.01 if k % 2 else .20, .150, 40*k), ('hull', 'burnt', 'orange', 'hull2')[rnd.randrange(4)], .003) for k in range(9)]; bolt_circle('pb', -.12, .128, 16, .006, 0, 'steel', 'cap'); box('ps', (.5, .09, .12), T(.05, 0, -.13), 'satin', .012); hose('ph', [(-.1, .13, -.04), (.05, .17, -.06), (.2, .16, -.10)], .011, 'rubber')
for c, d in PK.items():
    if c in bpy.data.collections: shift(c, d)
save(HERE+'/out/jet.blend')
