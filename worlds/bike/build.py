"""HALCYON, an original hover bike and its courier. Forward -X, up +Z, metres. The floor is z = 0."""
import sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE+'/../kit')
from kit import *
SC[0] = .5; reset(); base_library(.7); rnd = random.Random(5); random.seed(5)
k = dict(under=(.09, .09, .095), under_m=.3, under_r=.5, grime=.55, bump=.25)
material('white', (.74, .74, .72), .24, 0, chip=.5, **k); material('gold', (.66, .37, .055), .26, .85, chip=.45, **k); material('gloss', (.010, .011, .013), .09, 0, grime=.25, bump=.05); material('red', (.52, .022, .016), .3, 0, chip=.5, **k)
material('suitw', (.62, .62, .60), .42, 0, chip=.22, grime=.6, under=(.12, .12, .12), bump=.3); material('under', (.022, .023, .026), .82, 0, grime=.4, bump=1.0); material('leather', (.018, .017, .017), .46, 0, grime=.4, bump=.9); material('orange', (.78, .20, .015), .42, 0, grime=.4); plain('glow4', (1, 1, 1), .4); material('visor', (.006, .006, .008), .05, 0, grime=.1)
SD = lambda s: Rx(90) if s < 0 else Rz(180) @ Rx(90); XZ = lambda s, p: [(x if s < 0 else -x, z) for x, z in p]; UPS = Rx(180); I = Matrix.Identity(4)
# ------------------------------------------------------------ body shell
section('20_shell')
F = Field((-1.5, -.36, .36), (1.5, .36, 1.2), .0115)
F.add(F.cone((-1.33, 0, .70), (-.52, 0, .80), .045, .165, (1, .95, 1.15))); F.add(F.cone((-.52, 0, .82), (.06, 0, .85), .155, .115), .06)
for s in (1, -1): F.add(F.cone((-.86, s*.13, .70), (-.30, s*.215, .70), .035, .075, (1, 1, .8)), .07); F.add(F.cone((-.30, s*.215, .70), (-.02, s*.17, .74), .075, .03, (1, 1, .8)), .05)
F.cut(F.rbox((-.12, 0, .55), (.40, .5, .155), .02)); F.cut(F.half((0, 0, 1), .585) if 0 else F.rbox((-.7, 0, .40), (.5, .5, .20), .02), .02)
T_ = Field((.40, -.3, .7), (1.5, .3, 1.2), .009); T_.add(T_.cone((.50, 0, .84), (1.36, 0, 1.03), .115, .028, (1, 1, 1.25))); T_.add(T_.cone((.52, .10, .80), (1.12, .07, .92), .06, .03), .05); T_.add(T_.cone((.52, -.10, .80), (1.12, -.07, .92), .06, .03), .05); T_.cut(T_.half((0, 0, -1), -.905+.0) if 0 else T_.rbox((.42, 0, .99), (.20, .3, .09), .03), .03)
nose = F.mesh('nose', 'gloss', tris=16000); tail = T_.mesh('tailc', 'gloss', tris=9000); tn, tt = bvh(nose), bvh(tail)
def pl(tag, t, s, poly, th, mat, bolts_=True, step=.04, far=1.): p = XZ(s, poly); lay(f'{tag}{s}', t, p, SD(s), th, mat, step, far=far, both=.9); bolts_ and lay_bolts(f'{tag}b{s}', t, p, SD(s), th, .0042, 'steel', 'cap', .014, far)
for s in (1, -1):
    pl('p1', tn, s, [(-1.24, .685), (-.80, .625), (-.70, .70), (-.80, .765), (-1.18, .735)], .008, 'white'); pl('p2', tn, s, [(-.79, .622), (-.40, .612), (-.36, .70), (-.46, .79), (-.79, .768), (-.692, .70)], .010, 'white'); pl('p3', tn, s, [(-.392, .612), (-.10, .705), (-.02, .74), (-.04, .80), (-.42, .80), (-.352, .70)], .008, 'gold')
    pl('p4', tn, s, [(-1.17, .742), (-.80, .773), (-.795, .787), (-1.16, .756)], .006, 'gold', False); pl('p5', tn, s, [(-.785, .776), (-.45, .798), (-.40, .808), (-.03, .808), (-.05, .85), (-.44, .86), (-.785, .79)], .007, 'white')
    pl('t1', tt, s, [(.48, .775), (.80, .80), (.92, .865), (.86, .905), (.50, .87)], .008, 'white'); pl('t2', tt, s, [(.81, .802), (1.12, .885), (1.10, .955), (.875, .907), (.932, .866)], .008, 'gold'); pl('t3', tt, s, [(1.13, .89), (1.33, .985), (1.345, 1.035), (1.115, .96)], .007, 'white'); pl('t4', tt, s, [(.52, .885), (.86, .915), (1.33, 1.045), (1.30, 1.055), (.80, .955), (.60, .915)], .006, 'white', False)
    text(f'no{s}', '01', .085, 'gloss', Matrix.Translation(drop(tn, SD(s), -.60*(1 if s < 0 else -1), .70, 1.)[0]+Vector((0, s*.0125, -.028))) @ SD(s) @ Rx(-6)); text(f'nt{s}', '01', .05, 'red', Matrix.Translation(drop(tt, SD(s), .72*(1 if s < 0 else -1), .845, 1.)[0]+Vector((0, s*.011, -.016))) @ SD(s))
    box(f'brk{s}', (.16, .008, .012), T(-1.0, s*.118, .70) @ Rz(-s*7), 'dark', .002); [box(f'lv{s}{i}', (.045, .010, .007), T(-.31+.045*i, s*(.288-.010*i), .765) @ Rz(s*12) @ Ry(35), 'black', .002) for i in range(4)]
    cyl(f'mk{s}', (-1.24, s*.05, .70), (-1.225, s*.072, .70), .009, 'glow4', 16)
# headlight cluster
box('hl_h', (.07, .125, .058), T(-1.355, 0, .705) @ Ry(12), 'black', .012, 3)
for s in (1, -1): box(f'hl{s}', (.006, .046, .010), T(-1.393, s*.031, .718) @ Ry(12) @ Rx(s*10), 'glow1', .002); box(f'hl2{s}', (.006, .034, .006), T(-1.388, s*.028, .700) @ Ry(12), 'glow1', .001)
lathe('hl_l', [(-1.394, 0), (-1.394, .012), (-1.385, .017), (-1.36, .018)], 'mirror', 32, T(0, 0, -.022+.0) @ T(0, 0, .705)); box('hl_g', (.10, .16, .012), T(-1.33, 0, .742) @ Ry(12), 'gold', .004)
box('tl', (.010, .085, .016), T(1.375, 0, 1.03) @ Ry(12), 'glow3', .003); box('tlh', (.05, .10, .030), T(1.352, 0, 1.025) @ Ry(12), 'black', .006); [box(f'tls{s}', (.12, .005, .008), T(1.24, s*.052, .985) @ Ry(-13) @ Rz(s*-8), 'glow3', .001) for s in (1, -1)]
# chin intake
box('in_o', (.24, .19, .115), T(-.82, 0, .545) @ Ry(-8), 'gold', .02, 3); box('in_d', (.02, .155, .08), T(-.935, 0, .53) @ Ry(-8), 'dark', .006); [box(f'in_v{i}', (.03, .155, .006), T(-.94, 0, .503+.018*i) @ Ry(18), 'gunmetal', .001) for i in range(4)]; bolts('in_b', [((-.82+.09*i, s*.096, .56+.012*i), (0, s, 0)) for i in (-1, 0, 1) for s in (1, -1)], .006, 'steel', 'cap')
# windscreen cradle: lattice under the glass
W0 = [(-1.06, .800), (-.86, .905), (-.66, 1.01), (-.47, 1.085)]
for s in (1, -1): hose(f'wr{s}', [(x, s*(.055+.10*i/3), z-.004) for i, (x, z) in enumerate(W0)], .008, 'gold', 5, 8); [cyl(f'wl{s}{i}', (x, s*(.055+.10*i/3), z), (x+.10, s*(.07+.07*i/3), .83+.012*i), .006, 'black', 12) for i, (x, z) in enumerate(W0)]; [cyl(f'wk{s}{i}', (W0[i][0], s*(.055+.10*i/3), W0[i][1]), (W0[i+1][0]+.10, s*(.07+.07*(i+1)/3), .842+.012*i), .005, 'steel', 10) for i in range(3)]
box('dash', (.09, .22, .07), T(-.46, 0, .985) @ Ry(-35), 'black', .014, 3); box('dash_s', (.004, .15, .045), T(-.415, 0, 1.0) @ Ry(-35), 'glow2', .002)
section('21_glass')
rows = []
for i in range(13):
    u = i/12; x = -1.08+.63*u; z = .797+.30*u-.05*u*u+.06*math.sin(u*3.1); w = .06+.105*u; rows.append([(x+.055*(1-math.cos(a_)), w*math.sin(a_), z-.055*(1-math.cos(a_))) for a_ in [rad(-78+156*j/16) for j in range(17)]])
bm = bmesh.new(); R = [[bm.verts.new(p) for p in r] for r in rows]; [bm.faces.new((a[i], b[i], b[i+1], a[i+1])) for a, b in zip(R, R[1:]) for i in range(16)]; g = from_bm('screen', bm, 'dark'); g.modifiers.new('s', 'SOLIDIFY').thickness = .004
# ------------------------------------------------------------ frame and power bay
section('10_frame')
def tube(n, *p, r=.017, m='gunmetal'): hose(n, p, r, m, 4, 12)
for s in (1, -1):
    tube(f'f1{s}', (-.98, s*.05, .60), (-.62, s*.13, .50), (-.36, s*.17, .40), (.10, s*.17, .375), (.50, s*.15, .42), (.74, s*.11, .58), (.80, s*.09, .78)); tube(f'f2{s}', (-.42, s*.16, .72), (-.30, s*.18, .56), (-.20, s*.17, .39)); tube(f'f3{s}', (.12, s*.12, .80), (.22, s*.15, .58), (.34, s*.16, .395)); tube(f'f4{s}', (.40, s*.10, .82), (.58, s*.12, .66), (.74, s*.11, .585), r=.014, m='gold')
    for x, z in ((-.36, .40), (.10, .375), (.50, .42)): cyl(f'jn{s}{x}', (x-.02, s*.168, z), (x+.02, s*.168, z), .026, 'steel', 24, .003)
    box(f'peg{s}', (.05, .13, .018), T(.24, s*.245, .445), 'steel', .005); box(f'pegb{s}', (.12, .012, .06), T(.23, s*.185, .43), 'black', .004); bolts(f'pegt{s}', [((.225+.03*i, s*(.21+.025*j), .455), (0, 0, 1)) for i in range(2) for j in range(4)], .005, 'gunmetal', 'cap')
    tube(f'hb{s}', (-.40, s*.05, .93), (-.42, s*.14, .985), (-.38, s*.20, 1.0), (-.345, s*.31, .985), r=.012, m='black'); cyl(f'gr{s}', (-.375, s*.215, 1.0), (-.343, s*.32, .984), .018, 'rubber', 24, .003); cyl(f'grr{s}', (-.342, s*.321, .984), (-.340, s*.327, .983), .021, 'gold', 24); tube(f'lev{s}', (-.41, s*.19, .99), (-.445, s*.25, .985), (-.425, s*.31, .97), r=.005, m='steel')
for x, w in ((-.36, .34), (.10, .34), (.50, .30), (-.62, .26)): z = {-.36: .40, .10: .375, .50: .42, -.62: .50}[x]; cyl(f'cx{x}', (x, -w/2, z), (x, w/2, z), .014, 'gunmetal', 16)
# the cell: four glowing drums in a cage
box('cell_b', (.36, .20, .20), T(-.10, 0, .565), 'black', .012)
for s in (1, -1):
    for i in range(4): x = -.235+.09*i; cyl(f'ce{s}{i}', (x, s*.115, .50), (x, s*.115, .635), .030, 'glow2', 28, 0); [ring(f'cer{s}{i}{j}', -.008, .008, .026, .040, 'gunmetal', 28, .002, T(x, s*.115, .50+.0675*j) @ Ry(90)) for j in range(3)]
    for z in (.475, .66): box(f'cr{s}{z}', (.40, .045, .026), T(-.10, s*.118, z), 'gold' if z > .5 else 'gunmetal', .005); bolts(f'crb{s}{z}', [((-.27+.085*i, s*.141, z), (0, s, 0)) for i in range(5)], .006, 'steel', 'cap')
    for i in range(3): x = -.19+.09*i; cyl(f'cg{s}{i}', (x, s*.142, .475), (x, s*.142, .66), .005, 'steel', 10)
    # gear case
    M = T(.20, s*.125, .56) @ Rz(-90 if s < 0 else 90) @ Ry(0); f = lambda a, r: Vector((.20+r*math.cos(rad(a)), s*.15, .56+r*math.sin(rad(a))))
    cyl(f'gc{s}', (.20, s*.08, .56), (.20, s*.150, .56), .092, 'gunmetal', 48, .006); cyl(f'gc2{s}', (.20, s*.150, .56), (.20, s*.164, .56), .062, 'gold', 48, .004); cyl(f'gc3{s}', (.20, s*.164, .56), (.20, s*.176, .56), .030, 'steel', 32, .004); bolts(f'gcb{s}', [(f(a, .078), (0, s, 0)) for a in range(0, 360, 40)], .007, 'steel', 'hex')
    bm = bmesh.new(); [bm_box(bm, (.012, .012, .013), T(.045, s*.150, .50) @ Ry(15*i) @ T(.052, 0, 0)) for i in range(24)]; from_bm(f'gt{s}', bm, 'steel', bevel=.001, seg=1); cyl(f'gtw{s}', (.045, s*.143, .50), (.045, s*.157, .50), .050, 'steel', 40, .002); cyl(f'gth{s}', (.045, s*.150, .50), (.045, s*.166, .50), .018, 'brass', 24, .002)
    for i, (r_, m) in enumerate(((.011, 'orange'), (.009, 'orange'), (.008, 'rubber'), (.007, 'orange'))): hose(f'oh{s}{i}', [(-.27+.05*i, s*.12, .665), (-.33+.04*i, s*(.19+.01*i), .70-.02*i), (-.44+.06*i, s*(.19-.01*i), .58-.03*i), (-.50+.05*i, s*.12, .52)], r_, m, 8, 9)
    hose(f'oh5{s}', [(.05, s*.13, .67), (.12, s*.20, .70), (.30, s*.19, .66), (.42, s*.13, .60), (.60, s*.14, .62)], .010, 'orange', 8, 9); hose(f'oh6{s}', [(.06, s*.12, .645), (.14, s*.18, .655), (.30, s*.175, .50), (.48, s*.13, .47)], .008, 'rubber', 8, 9)
greeble('gb', T(.18, 0, .44), .5, .22, 22, rnd, .05); greeble('gb2', T(.52, 0, .62), .22, .16, 14, rnd, .05); box('gbx', (.40, .16, .24), T(.36, 0, .62), 'satin', .02); [box(f'fin{i}', (.006, .23, .15), T(.33+.018*i, 0, .60), 'gunmetal', .001, 1) for i in range(12)]
greeble('gt', T(-.12, 0, .675), .5, .2, 16, rnd, .03)
# seat
S_ = Field((-.05, -.25, .75), (.95, .25, 1.08), .009); S_.add(S_.rbox((.34, 0, .885), (.30, .125, .055), .045)); S_.add(S_.cone((.60, 0, .93), (.74, 0, 1.0), .055, .045, (1, .55, 1)), .06); S_.cut(S_.ell((.32, 0, 1.12), (.32, .5, .19)), .04); S_.mesh('seat', 'leather', tris=5000); [hose(f'ss{s}', [(.10, s*.115, .895), (.3, s*.128, .885), (.55, s*.120, .905), (.70, s*.08, .96)], .0045, 'red', 6, 6) for s in (1, -1)]
section('30_drive')
for s in (1, -1):
    M = T(.72, s*.155, .60) @ Ry(3)
    lathe(f'th{s}', [(0, .02), (-.02, .06), (.0, .075), (.12, .088), (.125, .080), (.17, .080), (.175, .092), (.34, .092), (.345, .080), (.37, .080), (.375, .088), (.50, .072), (.505, .062), (.37, .056), (.34, .02)], 'gunmetal', 56, M, .002); ring(f'thr{s}', .19, .32, .088, .098, 'gold', 56, .003, M); cyl(f'thg{s}', M @ Vector((.372, 0, 0)), M @ Vector((.376, 0, 0)), .055, 'glow4', 32, 0); bolt_circle(f'thb{s}', .19, .095, 12, .005, 0, 'steel', 'cap'); bpy.data.objects[f'thb{s}'].data.transform(M)
    [box(f'thp{s}{i}', (.11, .020, .005), M @ at(.44, .083, 30*i) @ Ry(6), 'black', .001, 1) for i in range(12)]; tube(f'ths{s}', (.62, s*.12, .66), (.72, s*.13, .70), (.84, s*.12, .80), r=.012, m='steel')
section('31_ring')     # hover ring, axis up, centre at the origin
M = Ry(-90)
lathe('rg', [(-.045, .205), (-.05, .215), (-.045, .262), (-.02, .272), (.02, .272), (.045, .258), (.05, .235), (.04, .205), (.0, .198)], 'gunmetal', 96, M, .003, True); ring('rg2', -.018, .022, .270, .278, 'gold', 96, .003, M); ring('rgg', -.049, -.046, .208, .224, 'glow4', 96, 0, M); ring('rgg2', -.012, .004, .196, .199, 'glow4', 96, 0, M)
lathe('rh', [(-.05, 0), (-.05, .03), (-.03, .055), (.03, .06), (.05, .04), (.06, 0)], 'steel', 48, M, .002); [box(f'rs{i}', (.150, .014, .040), Rz(60*i) @ T(.128, 0, 0) @ Rx(28), 'gunmetal', .004) for i in range(6)]; bolts('rb', [(Vector((.25*math.cos(rad(a)), .25*math.sin(rad(a)), .043)), (0, 0, 1)) for a in range(0, 360, 20)], .006, 'steel', 'hex'); [box(f'ra{s}', (.03, .10, .05), T(0, s*.29, .02), 'black', .008) for s in (1, -1)]
# ------------------------------------------------------------ the courier
section('40_rider')
P = {'pel': (.42, 0, 1.0), 'wst': (.34, 0, 1.12), 'chs': (.17, 0, 1.30), 'nk': (.075, 0, 1.43), 'hd': (-.005, 0, 1.545)}; A = {s: dict(sh=(.115, s*.185, 1.375), el=(-.075, s*.315, 1.155), wr=(-.30, s*.265, 1.035), ha=(-.365, s*.26, 1.0), hp=(.40, s*.095, .985), kn=(-.03, s*.215, .90), an=(.27, s*.215, .545), to=(.10, s*.235, .485)) for s in (1, -1)}
B = Field((-.50, -.42, .42), (.62, .42, 1.50), .0105); c = B.cone
B.add(c(P['pel'], P['wst'], .125, .115, (1.1, .85, 1))); B.add(c(P['wst'], P['chs'], .115, .142, (1.1, .85, 1)), .05); B.add(c(P['chs'], P['nk'], .13, .062, (1, .9, 1)), .06)
for s in (1, -1):
    a = A[s]; B.add(c(a['sh'], a['el'], .064, .049), .05); B.add(c(a['el'], a['wr'], .050, .034), .02); B.add(c(a['hp'], a['kn'], .098, .064), .05); B.add(c(a['kn'], a['an'], .062, .042), .03); B.add(c((a['an'][0]-.10, a['an'][1], a['an'][2]+.17), a['an'], .052, .04), .03)
base = B.d.copy(); B.d = base-.0035*np.sin((B.z*.8+B.x*.5)*170)*(np.abs(np.sin(B.x*9+B.z*7)) > .6); B.mesh('body', 'under', tris=16000); B.d = base
def near(a, b, r0, lo=0., hi=1.):       # mask: between two fractions of a limb
    a, b = np.array(a), np.array(b); v = b-a; L = v@v; t = ((B.x-a[0])*v[0]+(B.y-a[1])*v[1]+(B.z-a[2])*v[2])/L; q = np.sqrt((B.x-a[0]-t*v[0])**2+(B.y-a[1]-t*v[1])**2+(B.z-a[2]-t*v[2])**2); return np.maximum(np.maximum(lo-t, t-hi)*math.sqrt(L), q-r0)
def shell(n, mask, mat, th=.012, tr=1600): B.mesh(n, mat, iso=th, keep=mask, smooth=1, tris=tr)
mx, half = np.maximum, B.half
for s in (1, -1):
    a = A[s]; sg = 'LR'[s < 0]; yo = lambda y: s*B.y
    shell('pad'+sg, mx(B.ell((a['sh'][0]+.01, a['sh'][1]+s*.018, a['sh'][2]+.012), (.095, .085, .080)), .16-s*B.y), 'suitw', .022, 2200); shell('ua'+sg, mx(near(a['sh'], a['el'], .11, .42, .80), -(s*B.y-.225)), 'suitw', .010); shell('ub'+sg, near(a['sh'], a['el'], .11, .82, .88), 'red', .011, 600)
    shell('el'+sg, mx(B.ell(np.array(a['el'])+(.03, s*.02, -.005), (.055, .05, .06)), -B.x-.10), 'gloss', .016, 900); shell('fa'+sg, near(a['el'], a['wr'], .10, .22, .88), 'suitw', .010); shell('fb'+sg, near(a['el'], a['wr'], .10, .90, 1.02), 'red', .010, 500)
    shell('th'+sg, mx(near(a['hp'], a['kn'], .16, .30, .78), .10-s*B.y), 'suitw', .013, 2200); shell('ts'+sg, mx(near(a['hp'], a['kn'], .16, .20, .80), -(s*B.y-.205)), 'suitw', .010); shell('tr'+sg, mx(near(a['hp'], a['kn'], .16, .81, .87), -(B.z-.88)), 'red', .012, 500)
    shell('kn'+sg, mx(B.ell(np.array(a['kn'])+(-.02, 0, .01), (.075, .075, .085)), B.x-.01), 'gloss', .018, 1400); shell('sn'+sg, mx(near(a['kn'], a['an'], .10, .22, .92), (B.x*.77+B.z*.64)-(a['kn'][0]*.77+a['kn'][2]*.64-.012)), 'suitw', .012, 1500); shell('cf'+sg, near(a['kn'], a['an'], .10, .72, .80), 'red', .009, 500)
    G = Field((-.45, a['ha'][1]-.09, .92), (-.24, a['ha'][1]+.09, 1.10), .006); G.add(G.ell((-.335, a['ha'][1], 1.018), (.048, .042, .026))); [G.add(G.cone((-.365, a['ha'][1]+.027*(i-1.5)*.9, 1.018), (-.392, a['ha'][1]+.027*(i-1.5)*.9, .985), .0115, .011), .01) or G.add(G.cone((-.392, a['ha'][1]+.027*(i-1.5)*.9, .985), (-.362, a['ha'][1]+.027*(i-1.5)*.9, .968), .011, .010), .006) for i in range(4)]; G.add(G.cone((-.33, a['ha'][1]-s*.04, 1.01), (-.365, a['ha'][1]-s*.048, .98), .013, .011), .01); G.mesh('gl'+sg, 'leather', tris=2600); box('gk'+sg, (.05, .062, .012), T(-.335, a['ha'][1], 1.045) @ Ry(12), 'suitw', .005, 3)
    H = Field((.02, a['an'][1]-.09, .43), (.38, a['an'][1]+.09, .68), .007); H.add(H.cone((.275, a['an'][1], .60), (.268, a['an'][1], .52), .050, .046)); H.add(H.cone((.265, a['an'][1], .500), (.09, a['to'][1], .492), .042, .036, (1, .95, 1.15)), .04); H.cut(H.half((0, 0, 1), .462)); H.mesh('bt'+sg, 'gloss', tris=3000); H.mesh('bs'+sg, 'rubber', iso=.008, keep=H.half((0, 0, 1), .476), tris=1200); H.mesh('bc'+sg, 'suitw', iso=.006, keep=np.maximum(H.x-.155, -(H.z-.480)), tris=900)
# torso armour
front = -(B.x-.0)*.86-(B.z-1.30)*-.5
shell('chest', mx(mx(B.rbox((.06, 0, 1.31), (.16, .125, .085), .03, Ry(35)), B.x*.8-B.z*.6+.60), -9), 'suitw', .014, 2600); shell('back', mx(B.rbox((.30, 0, 1.33), (.10, .120, .13), .03, Ry(35)), -(B.x*.8+B.z*.55-.93)), 'suitw', .016, 2600); shell('lumb', mx(B.rbox((.46, 0, 1.13), (.12, .085, .06), .02, Ry(25)), -(B.x-.36)), 'red', .012, 1200); shell('belt', near(P['pel'], P['wst'], .22, .30, .62), 'leather', .010, 1500)
pack = Rx(0); box('pk', (.055, .17, .20), T(.385, 0, 1.345) @ Ry(38), 'black', .018, 3); box('pk2', (.02, .12, .10), T(.42, 0, 1.375) @ Ry(38), 'suitw', .008, 3); text('pkt', '01', .055, 'red', T(.434, 0, 1.36) @ Ry(38) @ Rz(90) @ Rx(90) @ T(0, 0, .001)); box('pkg', (.012, .10, .008), T(.418, 0, 1.31) @ Ry(38), 'glow3', .001); [hose(f'pkh{s}', [(.36, s*.07, 1.40), (.27, s*.10, 1.49), (.14, s*.085, 1.50), (.055, s*.06, 1.475)], .010, 'rubber') for s in (1, -1)]
# helmet
HD = Field((-.18, -.16, 1.39), (.17, .16, 1.73), .0055); R = Ry(-10); HD.add(HD.ell((.005, 0, 1.565), (.132, .108, .122), R)); HD.add(HD.rbox((-.062, 0, 1.500), (.070, .068, .048), .035, Ry(-6)), .05); HD.cut(HD.half((0, 0, 1), 1.452), .015)
v = np.maximum(np.maximum(HD.x+.022+.35*np.abs(HD.y), HD.z-1.622-.10*HD.x), 1.520-HD.z-.25*(HD.x+.12)); d0 = HD.d.copy(); HD.d = np.maximum(d0, -np.maximum(v-.004, -(d0+.012))); HD.mesh('hel', 'suitw', tris=12000); HD.d = d0; HD.mesh('vis', 'visor', iso=-.004, keep=v, tris=3000)
HD.mesh('hst', 'red', iso=.0025, keep=np.maximum(np.abs(HD.y)-.017, -(HD.z-1.622)), tris=1500); HD.mesh('hrim', 'gloss', iso=.003, keep=np.maximum(v-.010, -(v-.0)), tris=2600); [box(f'hv{s}{i}', (.012, .003, .006), T(-.116+.012*i, s*(.045+.0085*i), 1.488), 'dark', .001, 1) for s in (1, -1) for i in range(3)]; [cyl(f'he{s}', (.018, s*.100, 1.545), (.018, s*.114, 1.545), .030, 'gloss', 32, .004) or cyl(f'hg{s}', (.018, s*.114, 1.545), (.018, s*.1155, 1.545), .018, 'glow3', 32, 0) for s in (1, -1)]
shift('31_ring', (0, 4, 0)); save(HERE+'/out/bike.blend')
