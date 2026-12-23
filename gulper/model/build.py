"""blender -b --factory-startup -P build.py   -> out/gulper.blend. Every number that matters is in parts.json."""
import bpy, sys, os, json, math, random
from mathutils import Vector, Matrix
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from kit import *
PJ = json.load(open(HERE+'/parts.json')); PARK = PJ['park']
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
for c in list(bpy.data.collections): bpy.data.collections.remove(c)
library(); random.seed(11)

# ============================================================ FACE: the bore and dial (inner), instruments (outer)
section('10_face')
lathe('eye_bore', [(-.74, 0), (-.74, .13), (-.78, .13), (-.78, .16), (-.82, .165), (-.82, .185), (-.86, .19), (-.86, .205), (-.90, .21), (-.90, .225), (-.95, .23), (-.95, .245), (-1.0, .25), (-1.0, .262), (-1.10, .27),
      (-1.125, .275), (-1.125, .305), (-1.10, .315), (-1.10, .33), (-1.055, .335), (-1.055, .385), (-1.03, .39), (-1.03, .415), (-.985, .42), (-.985, .445)], 'satin', 128, bevel=.003)
bm = bmesh.new()
for i in range(72): bm_box(bm, (.034, .017, .012), at(-1.077, .333, i*5))
from_bm('eye_knurl', bm, 'gunmetal', bevel=.002, seg=1)
bolt_circle('eye_bolts_a', -1.055, .361, 24, .0085, 7.5, 'steel', 'cap'); bolt_circle('eye_bolts_b', -1.03, .402, 36, .006, 0, 'steel', 'cap')
ring('eye_brass', -1.133, -1.12, .281, .299, 'brass', 128, .002)
bm = bmesh.new()
for i in range(60):
    if i % 10: bm_box(bm, (.0016, .0022 if i % 5 else .004, .012 if i % 5 else .018), at(-1.0312, .4275 if False else .398, i*6))
from_bm('eye_ticks', bm, 'white')
# plate with real steps, then the armour segments of the inner annulus
lathe('plate', [(-.985, .44), (-.955, .45), (-.955, .625), (-1.0, .63), (-1.0, .675), (-.965, .68), (-.965, .90), (-1.02, .905), (-1.02, .985), (-1.0, 1.0), (-.70, 1.0)], 'black', 144, bevel=.004)
bolt_circle('rim_bolts', -1.02, .945, PJ['face']['rim_bolts'], .014, 5); bolt_circle('mid_bolts', -1.0, .6525, 48, .0075, 0, 'steel', 'cap')
for i in range(16):
    if i % 4 == 1: continue
    a = i*22.5
    w = [polar(0, r, t) for r, t in ((.465, -8.6), (.605, -9), (.605, 9), (.465, 8.6))]
    outline = [(r*math.cos(rad(t)), r*math.sin(rad(t))) for r, ts in ((.468, range(-8, 9, 2)), (.606, range(9, -10, -2))) for t in ts]
    kind = i % 4
    holes = [stadium((.537, 0), .085, .02, 0), ] if kind == 0 else [circle_pts(.022, 20, (.537, .035)), circle_pts(.022, 20, (.537, -.035))] if kind == 2 else []
    plate(f'seg_{i}', outline, holes, .03, ('black', 'gunmetal', 'satin', 'black')[kind], T(-.985) @ Rx(a) @ FACE_X, .003)
    bolts(f'seg_b{i}', [(polar(-1.0, r, a+t), (-1, 0, 0)) for r in (.485, .588) for t in (-6.5, 6.5)], .007, 'steel', 'cap')
    if kind == 3:
        for k in (-4.2, 0, 4.2): box(f'seg_r{i}_{k}', (.02, .012, .085), at(-1.0, .537, a+k), 'gunmetal', .002, 1)
for k in range(4):     # connector clusters in the four gaps
    a = 22.5+90*k
    for t, r, s in ((-4, .5, .026), (4.5, .51, .02), (0, .572, .024)):
        p = polar(-.955, r, a+t); cyl(f'gap_{k}{t}', p, p+Vector((-.05, 0, 0)), s, 'brass' if t else 'steel', 24, .003); cyl(f'gapc_{k}{t}', p+Vector((-.05, 0, 0)), p+Vector((-.066, 0, 0)), s*.7, 'rubber', 20, .003)
# twelve instruments. three LED clusters at 90/210/330, cameras, sonar grilles, valves
def housing(i, a, r=.093, h=.05, mat='gunmetal'):
    M = Matrix.Translation(polar(-.965, .79, a)) @ Ry(-90)
    lathe(f'ins_{i}', [(0, r*1.12), (-.014, r*1.12), (-.014, r*1.02), (-h, r), (-h, r*.86), (-h+.018, r*.84), (-h+.018, 0)], mat, 48, T(*polar(-.965, .79, a)), .0025)
    bolts(f'ins_b{i}', [(polar(-.979, .79, a)+Vector((0, r*1.07*math.cos(rad(t)), r*1.07*math.sin(rad(t)))), (-1, 0, 0)) for t in range(15, 375, 45)], .0065, 'steel', 'cap')
    return polar(-.965-h+.018, .79, a)
for i in range(12):
    a = 30*i; c = housing(i, a, .095 if i % 4 == 3 else .08 if i % 2 else .07, .055 if i % 4 == 3 else .045 + .02*(i % 3), ('gunmetal', 'satin', 'black', 'gunmetal')[i % 4])
    X = Vector((-1, 0, 0)); yz = lambda r, t: Vector((0, r*math.cos(rad(t)), r*math.sin(rad(t))))
    if i % 4 == 3:       # 19 LEDs, hex packed
        spots = [Vector()]+[yz(.031, 60*k) for k in range(6)]+[yz(.0615, 30*k) if k % 2 == 0 else yz(.0535, 30*k) for k in range(12)]
        bm = bmesh.new(); bm2 = bmesh.new()
        for s in spots:
            bm_cyl(bm, .0125, .012, 14, Matrix.Translation(c+s) @ aim(X), .0095)
            bmesh.ops.create_circle(bm2, cap_ends=False, segments=14, radius=.0142, matrix=Matrix.Translation(c+s+X*.006) @ aim(X))
        bm2.free(); from_bm(f'led_{i}', bm, 'led')
        bm = bmesh.new()
        for s in spots:
            bmesh.ops.create_cone(bm, cap_ends=False, segments=14, radius1=.0128, radius2=.0152, depth=.009, matrix=Matrix.Translation(c+s+X*.0045) @ aim(X))
        from_bm(f'ledr_{i}', bm, 'mirror')
    elif i % 4 == 1:     # camera: nested rings, dark throat
        for q, h, m in ((.058, .03, 'black'), (.046, .038, 'steel'), (.038, .034, 'black')): cyl(f'cam_{i}{q}', c, c+X*h, q, m, 40, .003)
        lathe(f'camr_{i}', [(-.034, .038), (-.05, .038), (-.05, .032), (-.03, .024), (-.03, 0)], 'satin', 40, T(*c), .0015)
    elif i % 4 == 2:     # sonar grille
        for k in range(-3, 4): box(f'son_{i}{k}', (.012, 2*math.sqrt(.056**2-(k*.016)**2), .006), T(*(c+X*.012+Vector((0, 0, k*.016)))), 'steel', .0015, 1)
        cyl(f'sonc_{i}', c, c+X*.004, .056, 'dark', 32, 0)
    else:                # valve with a hand wheel and a brass spindle
        cyl(f'val_{i}', c, c+X*.05, .02, 'brass', 20, .003); lathe(f'valw_{i}', [(-.055+.011*math.cos(t*.785), .047+.011*math.sin(t*.785)) for t in range(8)], 'red', 40, T(*c), 0, True)
        for k in range(3): cyl(f'vals_{i}{k}', c+X*.055+yz(.0, 0), c+X*.055+yz(.045, 120*k+20), .005, 'steel', 8, 0)
        bolts(f'valn_{i}', [(c+X*.05, X)], .013)
    # between instruments: bracket, small port, and a hose that dives into the armour ring
    b = a+15; box(f'brk_{i}', (.03, .04, .14), at(-.975, .82, b), 'black', .004); bolts(f'brkb_{i}', [(polar(-.99, r, b), (-1, 0, 0)) for r in (.77, .87)], .0085)
    p0 = polar(-.99, .735, b+(3 if i % 2 else -3)); p1 = polar(-.985, .575, a+(11 if i % 2 else 19)*1.0)
    if i % 3 != 1:
        hose(f'fh_{i}', [p0+Vector((.02, 0, 0)), p0+Vector((-.045, 0, 0)), polar(-1.065, .665, b), p1+Vector((-.04, 0, 0)), p1+Vector((.02, 0, 0))], .0085, 'rubber', 7, 5)
        fitting(f'fhf_{i}', p0+Vector((.01, 0, 0)), (-1, 0, 0), .0085); fitting(f'fhg_{i}', p1+Vector((.01, 0, 0)), (-1, 0, 0), .0085, 'steel')

# ============================================================ COLLAR: two flanges with slots, a web, gussets, clevises
section('20_collar')
c0, c1 = PJ['collar']['r']; slots = [arc_slot(1.06, 1.125, 15*k+2.6, 15*k+12.4) for k in range(24)]
for n, x in (('front', -.957), ('rear', -.675)): plate(f'collar_{n}', circle_pts(c1, 192), [circle_pts(c0-.012, 160)[::-1]]+slots, .026, 'yellow', T(x) @ FACE_X, .005)
ring('collar_web', -.945, -.69, 1.035, 1.052, 'yellow', 144, .002); ring('collar_lip', -.972, -.944, 1.004, 1.022, 'yellow', 144, .004)
ring('collar_seal', -.99, -.965, .992, 1.006, 'rubber', 144, .004)
bm = bmesh.new()
for k in range(24): bm_box(bm, (.262, .014, .115), at(-.816, 1.108, 15*k))
from_bm('collar_gussets', bm, 'yellow', bevel=.003)
bolts('collar_b1', [(polar(-.97, 1.152, 7.5*k+3.75), (-1, 0, 0)) for k in range(48)], .012); bolts('collar_b2', [(polar(-.97, 1.036, 15*k), (-1, 0, 0)) for k in range(24)], .009)
bolts('collar_b3', [(polar(-.662, 1.152, 15*k+7.5), (1, 0, 0)) for k in range(24)], .012)
bolts('collar_w', [(polar(x, 1.052, 15*k+t), polar(0, 1, 15*k+t)) for k in range(24) for x in (-.9, -.73) for t in (3, 12)], .007, 'steel', 'rivet')
for k in range(12):
    M = at(-.955, 1.19, 15+30*k)
    for y in (-.15, .15):
        plate(f'clv_{k}{y}', [(-.03, -.04), (.10, -.04), (.10, .0), (.03, .055)]+[(.0+.033*math.cos(rad(t)), .038+.033*math.sin(rad(t))) for t in range(30, 200, 20)], [circle_pts(.012, 12, (0, .038))[::-1]], .026, 'satin', M @ T(0, y, 0) @ Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1))), .003)
    box(f'clvb_{k}', (.12, .40, .018), M @ T(.035, 0, -.03), 'satin', .004); bolts(f'clvc_{k}', [(M @ Vector((.035, y, -.021)), M.to_3x3() @ Vector((0, 0, 1))) for y in (-.1, 0, .1)], .011)
    cyl(f'act_{k}', M @ Vector((.10, .07, -.005)), M @ Vector((.27, .07, -.03)), .024, 'gunmetal', 20, .004); cyl(f'actr_{k}', M @ Vector((.10, .07, -.005)), M @ Vector((.02, .07, .02)), .010, 'steel', 12, .001)

# ============================================================ HULL
section('30_hull'); R = PJ['hull']['r']
prof = [(-.70, 0), (-.70, R-.04), (-.66, R)]
for x in (-.45, -.2, .2, .45, .7, 1.0, 1.25, 1.5): prof += [(x-.03, R), (x-.022, R+.022), (x+.022, R+.022), (x+.03, R)]
prof += [(1.75, R)]+[(1.75+.32*math.sin(rad(t)), R*math.cos(rad(t))) for t in range(12, 72, 10)]+[(2.08, .2), (2.16, .2), (2.16, 0)]
lathe('hull', prof, 'black', 128, bevel=.003)
for x in (.02, 1.12):
    ring(f'fl_{x}', x-.032, x-.003, R-.02, R+.075, 'satin', 128); ring(f'flb_{x}', x+.003, x+.032, R-.02, R+.075, 'satin', 128)
    bolt_circle(f'flc_{x}', x-.032, R+.045, 48, .012, 0); bolt_circle(f'fld_{x}', x+.032, R+.045, 48, .012, 0, d=(1, 0, 0))
ps, pc = PJ['hull']['pod_size'], PJ['hull']['pod_centre']
for q, (sy, sz) in enumerate(((1, 1), (-1, 1), (1, -1), (-1, -1))):
    y, z = sy*pc, sz*pc; top = sz > 0
    box(f'pod_{q}', (1.72, ps, ps), T(.83, y, z), 'black' if top else 'gunmetal', .085, 6)
    for x in (.18, .62, 1.06, 1.5):       # clamp bands
        plate(f'pod_s{q}{x}', [(sx*(ps/2+.012)*1.0-0, 0) for sx in ()] or [(px, pz) for px, pz in [((ps/2+.012-.09)*(1 if t < 90 or t >= 270 else -1)+.09*math.cos(rad(t)), (ps/2+.012-.09)*(1 if t < 180 else -1)+.09*math.sin(rad(t))) for t in list(range(0, 91, 15))+list(range(90, 181, 15))[1:]+list(range(180, 271, 15))[1:]+list(range(270, 360, 15))[1:]]], [], .05, 'steel' if top else 'black', T(x, y, z) @ FACE_X, .004)
        bolts(f'pod_c{q}{x}', [((x, y+sy*(ps/2+.012), z+t), (0, sy, 0)) for t in (-.08, .08)]+[((x, y+t, z+sz*(ps/2+.012)), (0, 0, sz)) for t in (-.08, .08)], .011)
    box(f'pod_h{q}', (.34, .012, .2), T(.84, y+sy*(ps/2+.004), z), 'satin', .004)
    bolts(f'pod_d{q}', [((.84+u*.15, y+sy*(ps/2+.01), z+v*.08), (0, sy, 0)) for u in (-1, 0, 1) for v in (-1, 1)], .007, 'steel', 'cap')
    if not top:
        bm = bmesh.new()
        for k in range(9): bm_box(bm, (.30, .03, .008), T(1.28, y+sy*(ps/2+.012), z-.08+k*.02)); bm_box(bm, (.30, .03, .008), T(.4, y+sy*(ps/2+.012), z-.08+k*.02))
        from_bm(f'pod_f{q}', bm, 'black', bevel=.0015, seg=1)
    for x in (-.05, 1.71): cyl(f'pod_e{q}{x}', (x, y, z), (x+(-.05 if x < 0 else .05), y, z), .06, 'brass' if x < 0 else 'satin', 24, .005)
text('n1', 'GULPER', .13, 'white', T(.84, -pc-ps/2-.0125, pc+.0) @ Rx(90)); text('n1b', 'GULPER', .13, 'white', T(.84, pc+ps/2+.0125, pc) @ Rz(180) @ Rx(90))
text('n2', '6000 M', .07, 'yellow', T(.84, -pc-ps/2-.0125, -pc) @ Rx(90)); text('n2b', '6000 M', .07, 'yellow', T(.84, pc+ps/2+.0125, -pc) @ Rz(180) @ Rx(90))

for s_ in (1, -1):       # flank equipment on the bare hull: housings, conduits, gauges
    for i, (x, z, w, h) in enumerate(((-.36, .2, .2, .16), (-.34, -.22, .24, .12), (-.12, .3, .12, .1), (.36, -.26, .22, .1), (.44, .27, .2, .1), (1.3, .24, .24, .1), (1.32, -.25, .2, .12))):
        y = s_*math.sqrt(R*R-z*z); box(f'eq_{s_}{i}', (w, .14, h), T(x, y, z), ('gunmetal', 'satin', 'black')[i % 3], .012); bolts(f'eqb_{s_}{i}', [((x+u*(w/2-.018), y+s_*.07, z+v*(h/2-.018)), (0, s_, 0)) for u in (-1, 1) for v in (-1, 1)], .008, 'steel', 'cap')
        fitting(f'eqf_{s_}{i}', (x+w/2, y+s_*.02, z), (1, 0, 0), .011); hose(f'eqh_{s_}{i}', [(x+w/2+.03, y+s_*.02, z), (x+w/2+.09, y+s_*.03, z*.9), (x+w/2+.13, s_*.72, z*.55), (x+w/2+.2, s_*.70, z*.3)], .010, 'rubber')
        for u in range(3): box(f'eqr_{s_}{i}{u}', (w*.5, .012, .006), T(x, y+s_*.072, z-.02+.02*u), 'steel', .0015, 1)

# ============================================================ FRAME: ring frames, eight longerons, bracing
section('40_frame'); f0, f1 = PJ['frame']['r']
for x in (.05, .85, 1.65):
    for d in (-.05, .05):
        plate(f'rf_{x}{d}', circle_pts(f1, 144), [circle_pts(f0, 128)[::-1]]+[arc_slot(1.065, 1.13, 22.5*k+5.2, 22.5*k+17.3) for k in range(16)], .018, 'yellow', T(x+d) @ FACE_X, .004)
    ring(f'rw_{x}', x-.045, x+.045, 1.045, 1.058, 'yellow', 128, .002)
    bolts(f'rb_{x}', [(polar(x+s*.059, 1.1, 22.5*k), (s, 0, 0)) for k in range(16) for s in (-1, 1)], .013)
    for k in range(4):   # saddles that hold the pods to the ring
        a = 45+90*k; box(f'sd_{x}{k}', (.07, .16, .2), at(x, .955, a), 'gunmetal', .012); bolts(f'sdb_{x}{k}', [(at(x, 1.06, a) @ Vector((0, t, 0)), at(0, 0, a).to_3x3() @ Vector((0, 0, 1))) for t in (-.05, .05)], .012)
def longeron(n, a, x0, x1, r=1.1):
    L_ = x1-x0; k = max(1, round(L_/.24)); M = at((x0+x1)/2, r, a)
    side = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    hs = [stadium(((i+.5)/k*(L_-.08)-(L_-.08)/2, 0), .16, .05) for i in range(k)]
    for y in (-.04, .04): plate(f'lg_{n}{y}', [(-L_/2, -.05), (L_/2, -.05), (L_/2, .05), (-L_/2, .05)], [h[::-1] for h in hs], .014, 'yellow', M @ T(0, y, 0) @ side, .003)
    box(f'lgt_{n}', (L_, .094, .012), M @ T(0, 0, .05), 'yellow', .003); bolts(f'lgb_{n}', [(M @ Vector((-L_/2+.06+(L_-.12)*i/(2*k), 0, .056)), M.to_3x3() @ Vector((0, 0, 1))) for i in range(2*k+1)], .0105)
for k in range(8):
    a = 22.5+45*k
    longeron(f'{k}a', a, -.66, -.01); longeron(f'{k}b', a, .11, .79); longeron(f'{k}c', a, .91, 1.59)
for k in range(8):       # flat braces in alternate bays, with a gusset where they cross
    a = 45*k
    if k % 4 == 0: continue
    for b, (x0, x1) in enumerate(((.11, .79), (.91, 1.59))):
        for s in (1, -1):
            p, q = polar(x0+.02, 1.09, a-19*s), polar(x1-.02, 1.09, a+19*s); d = q-p; n = polar(0, 1, a)
            M = Matrix.Translation((p+q)/2 + n*(.045+.008*s)); X = d.normalized(); Z = (n-X*n.dot(X)).normalized(); Y = Z.cross(X)
            box(f'br_{k}{b}{s}', (d.length, .05, .010), M @ Matrix((X, Y, Z)).transposed().to_4x4(), 'gunmetal', .003)
        c = polar((x0+x1)/2, 1.158, a); M = Matrix.Translation(c) @ aim(polar(0, 1, a)); plate(f'gs_{k}{b}', circle_pts(.075, 32), [], .012, 'yellow', M, .003)
        bolts(f'gsb_{k}{b}', [(M @ Vector((.045*math.cos(rad(t)), .045*math.sin(rad(t)), .006)), polar(0, 1, a)) for t in range(0, 360, 60)], .009)
# side thruster outriggers and the rear thruster tripod
sx, sy, _ = PJ['thruster']['side_at']
for s in (1, -1):
    for z in (-.12, .12):
        for dx in (-.14, .14): cyl(f'out_{s}{z}{dx}', (sx+dx*1.6, s*1.05, z*1.6), (sx+dx, s*(sy-.42), z), .028, 'yellow', 20, .003)
    box(f'outp_{s}', (.62, .03, .5), T(sx, s*1.13, 0), 'yellow', .008); bolts(f'outb_{s}', [((sx+u*.27, s*1.145, v*.21), (0, s, 0)) for u in (-1, 0, 1) for v in (-1, 1)], .014)
rx = PJ['thruster']['rear_at'][0]
for k in range(6):
    a = 30+60*k; cyl(f'rt_{k}', polar(1.68, 1.09, a), polar(rx-.16, .575, a), .026, 'yellow', 20, .003); box(f'rtb_{k}', (.05, .12, .1), at(1.71, 1.09, a), 'yellow', .008)
ring('rt_ring', rx-.2, rx-.12, .545, .6, 'yellow', 96, .006); bolt_circle('rt_bolts', rx-.2, .575, 24, .011)

# ============================================================ SYSTEMS: deck, mast, tanks, plumbing, skids
section('50_systems')
plate('deck', [(-.62, -.34), (1.6, -.34), (1.68, -.26), (1.68, .26), (1.6, .34), (-.62, .34)], [stadium((x, y), .2, .05)[::-1] for x in (.05, .35, 1.25, 1.5) for y in (-.22, .22)], .022, 'black', T(0, 0, 1.205), .004)
bolts('deck_b', [((x, y, 1.216), (0, 0, 1)) for x in (-.55, -.1, .5, .95, 1.55) for y in (-.3, .3)], .013)
bx, _, bz = PJ['arm']['base']
lathe('ped', [(0, 0), (0, .20), (.035, .20), (.035, .15), (.09, .125), (.12, .125), (.12, .145), (.15, .145), (.15, 0)], 'satin', 64, T(bx, 0, 1.215) @ Ry(-90), .004)
bolts('ped_b', [((bx+.175*math.cos(rad(t)), .175*math.sin(rad(t)), 1.25), (0, 0, 1)) for t in range(0, 360, 30)], .013)
for y in (-.135, .135): plate(f'pedf_{y}', [(-.1, -.09), (.1, -.09)]+[(.085*math.cos(rad(t)), .06+.085*math.sin(rad(t))) for t in range(0, 181, 15)], [circle_pts(.045, 24, (0, .06))[::-1]], .035, 'yellow', T(bx, y, 1.36) @ Rx(90), .005)
cyl('mast', (.42, 0, 1.21), (.42, 0, 1.62), .06, 'satin', 32, .004); ring('mast_f', 0, .03, 0.02, .11, 'gunmetal', 40, .004, T(.42, 0, 1.216) @ Ry(-90))
bolts('mast_b', [((.42+.09*math.cos(rad(t)), .09*math.sin(rad(t)), 1.246), (0, 0, 1)) for t in range(0, 360, 45)], .01)
for z in (1.3, 1.38, 1.46, 1.54): ring(f'mast_r{z}', 0, .018, .05, .071, 'steel', 32, .003, T(.42, 0, z) @ Ry(-90))
ring('mast_c', 0, .05, .02, .135, 'gunmetal', 48, .006, T(.42, 0, 1.62) @ Ry(-90)); cyl('dcam', (.42, 0, 1.67), (.42, 0, 1.70), .07, 'black', 32, .004)
box('dcam_y', (.05, .11, .10), T(.42, 0, 1.745), 'gunmetal', .008); cyl('dcam_l', (.40, 0, 1.75), (.345, 0, 1.75), .036, 'black', 28, .004); cyl('dcam_g', (.345, 0, 1.75), (.342, 0, 1.75), .026, 'mirror', 24, 0)
cyl('bcn_b', (.8, .16, 1.21), (.8, .16, 1.28), .07, 'yellow', 32, .006); cyl('bcn_l', (.8, .16, 1.28), (.8, .16, 1.37), .034, 'amber', 24, .01)
for t in range(0, 360, 90): cyl(f'bcn_c{t}', (.8+.062*math.cos(rad(t)), .16+.062*math.sin(rad(t)), 1.27), (.8+.05*math.cos(rad(t)), .16+.05*math.sin(rad(t)), 1.43), .005, 'steel', 8, 0)
ring('bcn_t', 0, .012, .02, .058, 'steel', 32, .003, T(.8, .16, 1.425) @ Ry(-90))
cyl('ant_b', (1.05, -.2, 1.21), (1.05, -.2, 1.36), .022, 'rubber', 16, .003, .012); cyl('ant', (1.05, -.2, 1.35), (1.05, -.2, 2.0), .006, 'steel', 8, 0, .004); cyl('ant_t', (1.05, -.2, 1.99), (1.05, -.2, 2.04), .013, 'white', 12, .003)
for i, (y, m) in enumerate(((-.2, 'steel'), (.0, 'red'), (.2, 'steel'))):      # gas bottles across the after deck
    yy = y; lathe(f'btl_{i}', [(1.18, 0), (1.18, .03), (1.20, .06), (1.235, .078), (1.60, .078), (1.635, .06), (1.655, .025), (1.70, .025), (1.70, 0)], m, 40, T(0, yy, 1.30), .003)
    for x in (1.29, 1.53): ring(f'btb_{i}{x}', x-.014, x+.014, .076, .086, 'satin', 40, .002, T(0, yy, 1.30))
    box(f'btc_{i}', (.36, .1, .03), T(1.41, yy, 1.226), 'satin', .005); fitting(f'btf_{i}', (1.70, yy, 1.30), (1, 0, 0), .013)
    hose(f'bth_{i}', [(1.73, yy, 1.30), (1.80, yy, 1.28), (1.82, yy*.8, 1.12), (1.74, yy*.6, .9), (1.72, yy*.5, .62)], .012, 'rubber')
box('mani', (.2, .22, .12), T(.05, 0, 1.276), 'gunmetal', .008)
for i in range(6):
    y = -.09+.036*i; fitting(f'mn_{i}', (.15, y, 1.29), (1, 0, 0), .011); s = 1 if i > 2 else -1; k = abs(i-2.5)
    hose(f'mh_{i}', [(.17, y, 1.29), (.26, y*1.4, 1.30), (.34, s*(.16+.04*k), 1.24), (.33+.05*k, s*(.36+.05*k), 1.24), (.4+.06*k, s*(.56+.05*k), 1.02+.02*k), (.5+.05*k, s*(.66+.05*k), .80)], .0125, 'rubber', 10, 6)
for s in (1, -1):        # hydraulic runs along both flanks, clipped to the rings
    for j in range(4):
        z = -.14+.075*j; y = s*(.79+.012*(j % 2)); m = ('steel', 'rubber', 'brass', 'rubber')[j]
        hose(f'run_{s}{j}', [(-.62, s*.6, z*1.4), (-.45, s*.74, z*1.1), (-.2, y, z), (.5, y, z), (1.2, y, z), (1.6, y, z), (1.82, s*.66, z*.8), (1.95, s*.45, z*.5)], .015, m, 8, 6)
    for x in (-.15, .33, .62, .98, 1.32, 1.56): box(f'clip_{s}{x}', (.035, .05, .32), T(x, s*.79, -.03), 'satin', .006); bolts(f'clipb_{s}{x}', [((x, s*.815, z), (0, s, 0)) for z in (-.175, .115)], .009)
    box(f'jb_{s}', (.26, .12, .2), T(.13, s*.74, .02+.0), 'gunmetal', .014); bolts(f'jbb_{s}', [((.13+u*.105, s*.80, .02+v*.075), (0, s, 0)) for u in (-1, 1) for v in (-1, 1)], .009)
    # skids
    y = s*.62; hose(f'sk_{s}', [(-.95, y, -1.34), (-.8, y, -1.5), (-.55, y, -1.55), (.5, y, -1.55), (1.6, y, -1.55), (1.85, y, -1.5), (1.95, y, -1.38)], .042, 'yellow', 10, 8)
    for x, x2 in ((-.42, -.5), (.3, .05), (.6, .85), (1.4, 1.65)):
        cyl(f'skl_{s}{x}', (x, y, -1.53), (x2, s*.58, -.93), .03, 'yellow', 20, .003); ring(f'skc_{s}{x}', -.04, .04, .04, .056, 'satin', 28, .004, T(x, y, -1.55))
    box(f'skf_{s}', (2.1, .16, .02), T(.55, y, -1.597), 'rubber', .006)
    cyl(f'lb_{s}', (-.72, s*.38, -1.1), (-.86, s*.38, -1.27), .035, 'satin', 20, .004)      # bracket for the belly lamps
cyl('sk_x1', (-.42, -.62, -1.53), (-.42, .62, -1.53), .026, 'yellow', 20); cyl('sk_x2', (1.4, -.62, -1.53), (1.4, .62, -1.53), .026, 'yellow', 20)

# ============================================================ CANONICAL MOVING PARTS, parked away from the body
def park(name): section(name); return T(0, PARK[name], 0)
def shift(name):
    for o in bpy.data.collections[name].objects: o.data.transform(T(0, PARK[name], 0))
P_ = PJ['petal']
park('60_petal'); w0, w1, L_ = P_['base_w']/2, P_['tip_w']/2, P_['length']
side = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
W = lambda z: w0+(w1-w0)*(z-.05)/(L_-.05)
plate('pt', [(-W(.05)+.03, .05), (W(.05)-.03, .05), (W(.09), .09), (W(L_-.09), L_-.09), (w1-.05, L_), (-w1+.05, L_), (-W(L_-.09), L_-.09), (-W(.09), .09)], [], .026, 'black', side, .005)
plate('pt_in', [(-W(.13)+.055, .13), (W(.13)-.055, .13), (W(.33)-.055, .33), (-W(.33)+.055, .33)], [stadium((x, .23), .13, .028, 90)[::-1] for x in (-.1, -.033, .033, .1)], .016, 'satin', T(-.019) @ side, .003)
plate('pt_in2', [(-W(.37)+.055, .37), (W(.37)-.055, .37), (W(.52)-.05, .52), (-W(.52)+.05, .52)], [], .016, 'gunmetal', T(-.019) @ side, .003)
for s in (-1, 1): plate(f'pt_e{s}', [(s*(W(z)-d), z) for z, d in ((.1, .028), (.52, .028), (.52, .004), (.1, .004))][::s], [], .012, 'steel', T(-.018) @ side, .003)
box('pt_tip', (.03, .15, .05), T(-.004, 0, L_-.02), 'steel', .008); text('pt_t', 'KEEP CLEAR', .032, 'yellow', T(-.0275, 0, .445) @ Rz(-90) @ Rx(90))
bolts('pt_b', [((-.027, y*(W(z)-.075), z), (-1, 0, 0)) for z in (.145, .23, .315, .39, .5) for y in (-1, 1)]+[((-.013, x, .085), (-1, 0, 0)) for x in (-.16, -.08, 0, .08, .16)], .0095)
bolts('pt_r', [((-.024, s*(W(z)-.016), z), (-1, 0, 0)) for z in [.13+.055*i for i in range(8)] for s in (-1, 1)], .006, 'steel', 'rivet')
for y in (-.1, .0, .1): plate(f'pt_rib{y}', [(.012, .05), (.07, .07), (.045, .4), (.012, .56)], [circle_pts(.016, 14, (.035, z))[::-1] for z in (.13, .22, .31)], .012, 'yellow', T(0, y, 0) @ Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1))), .002)
cyl('pt_h', (0, -.13, 0), (0, .13, 0), .028, 'gunmetal', 28, .004); cyl('pt_p', (0, -.18, 0), (0, .18, 0), .012, 'steel', 16, .003)
for y in (-.08, .08): box(f'pt_k{y}', (.03, .06, .08), T(0, y, .035), 'gunmetal', .006)
for o in bpy.data.collections['60_petal'].objects:      # the kink that makes it a claw
    for v in o.data.vertices:
        if v.co.z > .345: d = v.co-Vector((0, 0, .345)); v.co = Vector((0, 0, .345))+Ry(-P_['kink_deg']).to_3x3() @ d
shift('60_petal')

park('61_link')
o_ = [(math.cos(rad(t))*.104, math.sin(rad(t))*.104) for t in range(90, 271, 15)]+[(.5+math.cos(rad(t))*.09, math.sin(rad(t))*.09) for t in range(-90, 91, 15)]
hs = [stadium((.185, 0), .085, .062)[::-1], stadium((.32, 0), .085, .056)[::-1], circle_pts(.045, 24)[::-1], circle_pts(.038, 24, (.5, 0))[::-1]]
flat = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
for y in (-.084, .084): plate(f'lk{y}', o_, hs, .024, 'yellow', T(0, y, 0) @ flat, .005)
for x in (.115, .275, .41): cyl(f'lks{x}', (x, -.08, .0), (x, .08, 0), .017, 'steel', 20, .003); bolts(f'lkb{x}', [((x, s*.094, 0), (0, s, 0)) for s in (-1, 1)], .013)
for z in (.082, -.082): box(f'lkw{z}', (.27, .150, .012), T(.25, 0, z), 'yellow', .004)
cyl('lkc', (.09, 0, .0), (.30, 0, 0), .034, 'gunmetal', 28, .004); cyl('lkr', (.30, 0, 0), (.42, 0, 0), .014, 'steel', 16, .001)
for z, y in ((.112, -.03), (.112, .0), (.112, .03)): hose(f'lkh{y}', [(-.05, y, z+.03), (.08, y, z), (.25, y, z-.008), (.42, y, z-.004), (.55, y, z+.022)], .0095, 'rubber', 8, 5)
for x in (.14, .36): box(f'lkk{x}', (.024, .1, .03), T(x, 0, .102), 'satin', .005)
bolts('lkf', [(((.5 if e else 0)+(.058-.008*e)*math.cos(rad(t)), s*.094, (.058-.008*e)*math.sin(rad(t))), (0, s, 0)) for e in (0, 1) for t in range(20, 360, 40) for s in (-1, 1)], .0065, 'steel', 'cap')
shift('61_link')

park('62_joint')
J = Rz(90)
lathe('jt', [(-.125, 0), (-.125, .03), (-.118, .034), (-.118, .062), (-.128, .066), (-.128, .088), (-.115, .098), (-.105, .098), (-.105, .104), (-.066, .104), (-.066, .072), (.066, .072), (.066, .104), (.105, .104), (.105, .098), (.115, .098), (.128, .088), (.128, .066), (.118, .062), (.118, .034), (.125, .03), (.125, 0)], 'satin', 72, J, .003)
bolts('jtb', [((.077*math.cos(rad(t)), s*.128, .077*math.sin(rad(t))), (0, s, 0)) for t in range(0, 360, 30) for s in (-1, 1)], .008, 'steel', 'cap'); bolts('jtc', [((0, s*.125, 0), (0, s, 0)) for s in (-1, 1)], .02)
for s in (-1, 1): ring(f'jtr{s}', s*.129-.002, s*.129+.002, .036, .058, 'brass', 48, .001, J)
shift('62_joint')

park('63_lamp'); r = PJ['lamp']['r']      # pivot at origin, shines along -X
for y in (-.1, .1): plate(f'yk{y}', [(.04, -.045), (.04, .045), (-.14, .06), (-.14, -.06)], [circle_pts(.02, 16, (-.05, 0))[::-1]], .022, 'yellow', T(0, y, 0) @ flat, .004)
prof = [(-.10, 0), (-.10, .09), (-.125, .115), (-.14, .115)]
for i in range(14): x = -.15-i*.0135; prof += [(x, .112), (x, .143), (x-.006, .143), (x-.006, .112)]
prof += [(-.345, .115), (-.345, r), (-.40, r), (-.40, r+.012), (-.44, r+.012), (-.45, r), (-.45, .128), (-.44, .124), (-.42, .122)]
lathe('lm', prof, 'satin', 80, bevel=.0018, bseg=1)
lathe('lm_ref', [(-.42, .122), (-.40, .108), (-.38, .09), (-.365, .07), (-.355, .05), (-.352, .045)], 'mirror', 64); cyl('lm_cob', (-.35, 0, 0), (-.356, 0, 0), .048, 'cob', 40, 0)
bolt_circle('lm_b', -.45, .139, 16, .0065, 0, 'steel', 'cap')
for k in range(6):
    a = 30+60*k; hose(f'lmg{k}', [polar(-.30, .165, a), polar(-.42, .182, a), polar(-.47, .172, a), polar(-.483, .11, a)], .0065, 'steel', 6, 4); box(f'lmgb{k}', (.03, .02, .03), at(-.36, .16, a), 'gunmetal', .004)
lathe('lm_gr', [(-.483+.0065*math.cos(t*.785), .11+.0065*math.sin(t*.785)) for t in range(8)], 'steel', 48, closed=True)
box('lm_bal', (.17, .08, .06), T(-.23, 0, .165), 'black', .01); hose('lm_h', [(-.14, 0, .165), (-.07, .02, .15), (0, .02, .11), (.04, .0, .11)], .011, 'rubber'); fitting('lm_f', (-.15, 0, .165), (1, 0, 0), .012)
shift('63_lamp')

park('64_nozzle'); d = PJ['thruster']['duct_r']
lathe('nz', [(-.17, d-.02), (-.185, d), (-.18, d+.022), (-.15, d+.038), (-.05, d+.045), (.08, d+.035), (.17, d+.012), (.18, d), (.17, d-.012), (.05, d-.03), (-.08, d-.032)], 'black', 96, bevel=0, closed=True)
ring('nz_l', -.192, -.168, d-.008, d+.02, 'yellow', 96, .005); ring('nz_b', -.06, -.02, d+.04, d+.056, 'satin', 96, .003)
bolts('nz_c', [(polar(-.04, d+.056, 20*k), polar(0, 1, 20*k)) for k in range(18)], .009)
for k in range(5):
    M = at(.10, .25, 72*k+18) @ Rz(12); plate(f'vn{k}', [(-.06, -.17), (.06, -.17), (.045, .15), (-.045, .15)], [], .016, 'satin', M @ Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1))), .005)
lathe('nz_m', [(.02, 0), (.02, .082), (.05, .09), (.20, .09), (.26, .07), (.31, .035), (.32, 0)], 'satin', 56, bevel=.004)
for x in (.09, .12, .15, .18): ring(f'nzf{x}', x-.004, x+.004, .085, .104, 'gunmetal', 48, .0015)
for k in range(4): hose(f'gd{k}', [polar(-.18, d+.005, 90*k+45), polar(-.215, d*.72, 90*k+45), polar(-.235, d*.3, 90*k+45), polar(-.24, 0.0, 0)], .007, 'steel', 6, 4)
for q in (.3, .55, .8): lathe(f'gr{q}', [(-.24+.07*q**2.2+.005*math.cos(t*.785), d*q+.005*math.sin(t*.785)) for t in range(8)], 'steel', 64, closed=True)
bm = bmesh.new()
for k in range(36):
    if k % 9 not in (0, 1): bm_box(bm, (.15, .008, .026), at(.07, d+.045, 10*k))
from_bm('nz_ribs', bm, 'black', bevel=.002, seg=1); ring('nz_r2', .145, .165, d+.01, d+.05, 'satin', 96, .003)
for k in range(4): box(f'nz_p{k}', (.13, .13, .03), at(.07, d+.045, 90*k+5), 'gunmetal', .006); bolts(f'nz_pb{k}', [(at(.07, d+.06, 90*k+5) @ Vector((u*.05, v*.05, 0)), polar(0, 1, 90*k+5)) for u in (-1, 1) for v in (-1, 1)], .009)
shift('64_nozzle')

park('65_prop'); nb = PJ['thruster']['blades']
lathe('hub', [(-.13, 0), (-.125, .02), (-.105, .045), (-.07, .068), (-.03, .078), (.015, .080), (.015, 0)], 'yellow', 48, bevel=.002)
for k in range(nb):
    bm = bmesh.new(); g = []; NS, NC = 14, 9
    for i in range(NS+1):
        t = i/NS; rr = .055+t*(d-.045-.055); chord = (.075+.15*math.sin(math.pi*min(1, .18+.72*t)))*(1 if t < .9 else 1-.35*((t-.9)/.1)**2); pitch = rad(62-34*t); sk = .10*t*t
        row = []
        for sgn in (1, -1):
            for j in range(NC+1):
                u = j/NC-.5; th = .011*(1-.72*t)*math.sqrt(max(0, 1-(2*u)**2))+.0006; cam = .014*(1-(2*u)**2)
                s_, h_ = u*chord+sk, cam+sgn*th; ang = (s_*math.cos(pitch)-h_*math.sin(pitch))/rr; ax = s_*math.sin(pitch)+h_*math.cos(pitch)
                row.append(bm.verts.new((-(ax-.035), rr*math.cos(ang), rr*math.sin(ang))))
        g.append(row)
    for a, b in zip(g, g[1:]):
        for s in (0, NC+1):
            for j in range(NC): bm.faces.new((a[s+j], a[s+j+1], b[s+j+1], b[s+j]))
        for j in (0, NC): bm.faces.new((a[j], b[j], b[NC+1+j], a[NC+1+j]))
    for e in (g[-1], g[0]):
        for j in range(NC): bm.faces.new((e[j], e[j+1], e[NC+1+j+1], e[NC+1+j]))
    from_bm(f'bl{k}', bm, 'gunmetal', M=Rx(360/nb*k))
bolt_circle('hub_b', -.052, .06, 6, .007, 0, 'steel', 'cap')
shift('65_prop')

park('66_claw')
cyl('cw_p', (0, 0, 0), (-.10, 0, 0), .06, 'satin', 32, .005); ring('cw_r', -.125, -.095, .02, .085, 'gunmetal', 40, .004); bolt_circle('cw_b', -.125, .068, 8, .008)
for k in range(3):
    M = Rx(120*k+30)
    for y in (-.022, .022): plate(f'cw_{k}{y}', [(-.11, .05), (-.13, .085), (-.24, .135), (-.36, .10), (-.42, .02), (-.405, .012), (-.35, .06), (-.24, .085), (-.15, .045)], [circle_pts(.01, 10, (-.235, .11))[::-1]], .014, 'yellow', M @ T(0, y, 0) @ flat, .003)
    cyl(f'cwp_{k}', M @ Vector((-.235, -.035, .11)), M @ Vector((-.235, .035, .11)), .014, 'steel', 14, .002); box(f'cwt_{k}', (.07, .05, .02), M @ T(-.385, 0, .036) @ Ry(48), 'rubber', .004)
    cyl(f'cwa_{k}', M @ Vector((-.09, 0, .03)), M @ Vector((-.21, 0, .10)), .011, 'steel', 12, .001)
shift('66_claw')

park('67_blade')     # one iris leaf, pivot at origin; nine of them close the eye
pts = [(.0, .02)]+[(.215*math.cos(rad(t))-.205, .215*math.sin(rad(t))) for t in range(12, 100, 8)]+[(-.115*math.cos(rad(t))-.17+.0, .10*math.sin(rad(t))+.0+.10*(1-0)) for t in range(60, -30, -10)]+[(0, -.02)]
def hull2(ps):
    ps = sorted(set((round(a, 5), round(b, 5)) for a, b in ps)); h = []
    for seq in (ps, ps[::-1]):
        s = []
        for p in seq:
            while len(s) > 1 and (s[-1][0]-s[-2][0])*(p[1]-s[-2][1])-(s[-1][1]-s[-2][1])*(p[0]-s[-2][0]) <= 0: s.pop()
            s.append(p)
        h += s[:-1]
    return h
plate('leaf', hull2([(.012*math.cos(rad(t)), .012*math.sin(rad(t))) for t in range(0, 360, 45)]+[(-.21, .02), (-.20, .11), (-.13, .15), (-.05, .12)]), [], .0025, 'satin', side, .0006)
shift('67_blade')

bpy.context.scene['bolts'] = COUNT['bolts']
os.makedirs(HERE+'/out', exist_ok=True)
dg = bpy.context.evaluated_depsgraph_get(); tot = 0; rep = {}
for c in bpy.context.scene.collection.children:
    n = 0
    for o in c.objects: m = o.evaluated_get(dg).to_mesh(); n += sum(len(p.vertices)-2 for p in m.polygons)
    rep[c.name] = {'objects': len(c.objects), 'tris': n}; print('[report]', c.name, rep[c.name]); tot += n
print('[report] total', tot, 'fasteners', COUNT['bolts']); json.dump({'sections': rep, 'fasteners': COUNT['bolts'], 'tris': tot}, open(HERE+'/out/source.json', 'w'), indent=1)
bpy.ops.wm.save_as_mainfile(filepath=HERE+'/out/gulper.blend')
