"""Interior bays (5 m along the ship), the great hold, boarding ramp and pier -> out/parts.blend. Origin of a bay: x 0..5, floor at z 0, hull side at -y."""
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from lines import *; import mk; from mk import *
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
WOOD, GLOW, IRON, ROPE, PLANK, HAY = mat('wood'), mat('glow', em=(1, .55, .2)), mat('iron', (.05, .05, .055)), mat('rope', (.3, .24, .16)), mat('plank'), mat('hay', (.55, .42, .2)); DH = D/7; HB = 13.35
def lantern(I, G, p, s=1., hang=.5):
    p = V(p); I.lathe([(0, .62*s), (.34*s, .42*s), (.30*s, .40*s)], Matrix.Translation(p), 8, (.5,)*3); I.lathe([(0, -.42*s), (.24*s, -.4*s), (.30*s, -.36*s), (.26*s, -.30*s)], Matrix.Translation(p), 8, (.5,)*3); I.tube([p+V((0, 0, .6*s)), p+V((0, 0, .6*s+hang))], .02, 4, (.5,)*3)
    for j in range(6): a = j*math.tau/6; I.tube([p+V((.25*s*math.cos(a), .25*s*math.sin(a), -.35*s)), p+V((.29*s*math.cos(a), .29*s*math.sin(a), .42*s))], .016*s, 4, (.5,)*3)
    G.strip([[p+V((.17*s*math.cos(j*math.tau/8), .17*s*math.sin(j*math.tau/8), z*s)) for j in range(9)] for z in (-.3, .32)], [[(j/8, 0) for j in range(9)], [(j/8, 1) for j in range(9)]], (1, 1, 0), (0, 0, 0), False)
def floor(P, W, H, x1=5., y=HB, th=.12, pw=.34):
    n = round(2*y/pw); w = 2*y/n
    for i in range(n): W.beam((0, -y+w*(i+.5), -th/2+R.uniform(-.006, .006)), (x1, -y+w*(i+.5), -th/2), w-.012, th, tint=wood(.78, .2, .07), ch=.08)
def heap(H, c, r, h, n=26, seed=0):       # hay: a soft mound, finished with loose stalks
    rr = random.Random(seed); c = V(c); rows = []
    for i in range(7):
        t = i/6; rows.append([c+V((r[0]*math.cos(a)*(1-t**1.6*.98)*(1+.10*math.sin(a*3+seed)), r[1]*math.sin(a)*(1-t**1.6*.98)*(1+.12*math.cos(a*2+seed)), h*t+(rr.uniform(-.04, .04) if 0 < i < 6 else 0))) for a in [j/16*math.tau for j in range(17)]])
        rows[-1][-1] = rows[-1][0]
    H.strip(rows, [[(j/16*3, i/6) for j in range(17)] for i in range(7)], (1, .95, .85), (0, 0, 0))
    for _ in range(n*3):
        a = rr.uniform(0, math.tau); q = rr.uniform(.2, 1.12); p = c+V((r[0]*q*math.cos(a), r[1]*q*math.sin(a), max(.02, h*(1-q*.95))+.02)); d = V((rr.uniform(-1, 1), rr.uniform(-1, 1), rr.uniform(-.25, .5))).normalized()*rr.uniform(.2, .5); g = d.cross(V((0, 0, 1))).normalized()*.014; H.quad(p-g, p+g, p+d+g, p+d-g, (1, .95, .8))
def bale(H, c, rot=0):
    M = Matrix.Translation(c) @ Matrix.Rotation(rot, 4, 'Z'); H.sweep([M @ V((-.55, 0, .25)), M @ V((.55, 0, .25))], .5, .48, tint=(R.uniform(.8, 1.05), R.uniform(.8, .95), .75), ch=.12)
def cask(W, I, c, r=.5, h=1.3):
    M = Matrix.Translation(c); W.lathe([(0, .02), (r*.82, 0), (r*.95, h*.25), (r, h*.5), (r*.95, h*.75), (r*.82, h), (0, h-.03)], M, 16, wood(.7)); [I.lathe([(r*q+.004, h*z), (r*q+.004, h*z+.06)], M, 16, (.5,)*3) for q, z in ((.9, .13), (.985, .36), (.985, .6), (.9, .83))]
def frame(W, h, x=0., beams=2, y=HB, pill=(-8.9, -4.5, 4.5, 8.9), sz=.32):
    for i in range(beams): xx = x+.15+i*2.5; W.beam((xx, -y, h-.12-.17), (xx, y, h-.12-.17), .3, .34, tint=wood(.6))
    for p in pill: W.beam((x+.15, p, 0), (x+.15, p, h-.46), sz, sz, (1, 0, 0), tint=wood(.62)); [W.beam((x+.15, p, h-1.05), (x+.15, p+g*.75, h-.42), .2, .22, (1, 0, 0), tint=wood(.55)) for g in (-1, 1)]
def boards(W, a, b, z0, z1, n, t=.05, l=.72): 
    for i in range(n): z = z0+(z1-z0)*(i+.5)/n; W.beam((*a, z), (*b, z), t, (z1-z0)/n-.05, tint=wood(l, .25, .08))
OUT = []
def new(): return Mesh(), Mesh(), Mesh(), Mesh(), Mesh()
def done(n, W, P, G, I, H):
    for m, t, mt in ((W, '', WOOD), (P, '_plank', PLANK), (G, '_glow', GLOW), (I, '_iron', IRON), (H, '_hay', HAY)):
        if m.v: OUT.append(m.obj(n+t, mt))
# ---- stall deck
W, P, G, I, H = new(); floor(P, W, H); frame(W, DH)
for sd in (-1, 1):
    boards(W, (.15, sd*13.1), (.15, sd*5.0), .12, 1.5, 5); W.beam((.15, sd*13.1, 1.58), (.15, sd*5, 1.58), .16, .12, tint=wood(.55)); W.beam((.15, sd*5, 0), (.15, sd*5, 1.9), .2, .2, (1, 0, 0), tint=wood(.5))
    for z in (.5, .95, 1.4): W.beam((.15, sd*5, z), (5.15, sd*5, z), .08, .14, tint=wood(.8))
    W.beam((.6, sd*5.4, .55), (4.4, sd*5.4, .55), .5, .08, tint=wood(.7)); [W.beam((.6, sd*5.4+g*.25, .7), (4.4, sd*5.4+g*.25, .7), .05, .3, tint=wood(.7)) for g in (-1, 1)]; [W.beam((x, sd*5.4, 0), (x, sd*5.4, .5), .4, .1, (1, 0, 0), tint=wood(.6)) for x in (.9, 4.1)]
    heap(H, (2.5, sd*5.4, .5), (1.6, .3), .35, 14, 3); heap(H, (2.6, sd*10.5, 0), (2.0, 1.7), .13, 30, 5)
lantern(I, G, (2.6, -10.2, 1.85), .62, .3); lantern(I, G, (2.6, 0, 1.85), .62, .3); done('stall', W, P, G, I, H)
# ---- stores: casks and hay
W, P, G, I, H = new(); floor(P, W, H); frame(W, DH)
for x in (.95, 2.05, 3.15, 4.25):
    for y in (-12.4, -11.3, -7.7, 7.7, 11.2): cask(W, I, (x+R.uniform(-.04, .04), y, 0)); 
    if x < 4: cask(W, I, (x+.55, -11.9, 1.3), .5, 1.0)
lantern(I, G, (2.6, -9.6, 1.85), .62, .3); done('casks', W, P, G, I, H)
W, P, G, I, H = new(); floor(P, W, H); frame(W, DH)
for x in range(4):
    for y in (-12.6, -12.05, -11.5, -8.0, -7.4, 7, 7.6, 8.2, 12):
        for z in range(4 if y < -9 or y > 5 else 3): 
            if R.random() < .93: bale(H, (.8+x*1.15+R.uniform(-.03, .03), y, z*.5), R.uniform(-.04, .04))
lantern(I, G, (2.6, -9.8, 1.85), .62, .3); done('bales', W, P, G, I, H)
# ---- racks of small boxes and cages
W, P, G, I, H = new(); floor(P, W, H); frame(W, DH)
for y in (-11.6, -7.4, 7.4, 11.6):
    for z in (.1, .85, 1.6, 2.25): W.beam((.3, y, z), (5, y, z), 1.0, .06, tint=wood(.7))
    for x in (.35, 1.5, 2.65, 3.8, 4.95): 
        for g in (-.5, .5): W.beam((x, y+g, 0), (x, y+g, 2.3), .08, .08, (1, 0, 0), tint=wood(.55))
        for z in (.1, .85, 1.6): W.beam((x, y-.5, z+.36), (x, y+.5, z+.36), .04, .7, tint=wood(.75))
    for x in range(20):
        for z in (.13, .88, 1.63): I.beam((.5+x*.225, y-.49, z), (.5+x*.225, y-.49, z+.66), .015, .015, (1, 0, 0), tint=(.5,)*3, cap=False)
    for x in (.95, 2.1, 3.25, 4.4):
        for z in (.13, .88, 1.63): heap(H, (x, y, z), (.45, .35), .1, 3, int(x*10+z*10))
lantern(I, G, (2.6, -9.5, 1.85), .62, .3); lantern(I, G, (2.6, 0, 1.85), .62, .3); done('racks', W, P, G, I, H)
# ---- the great hold: two decks high, arched frames, galleries
W, P, G, I, H = new(); h = 2*DH; floor(P, W, H)
arch = lambda sd, r, o=0: [(o, sd*(13.0-r*(1-math.cos(a))), h-.45-3.6+3.6*math.sin(a)) for a in [j/8*math.pi/2 for j in range(9)]]
for x in (.15, 2.65):
    W.beam((x, -HB, h-.32), (x, HB, h-.32), .36, .42, tint=wood(.58))
for sd in (-1, 1):
    W.sweep([(.15, sd*13.0, 0)]+arch(sd, 4.6, .15), .42, .46, (1, 0, 0), tint=wood(.6)); W.beam((2.65, sd*13.05, 0), (2.65, sd*13.05, h-.4), .3, .3, (1, 0, 0), tint=wood(.6))
    for y in (5.0,): 
        W.beam((.15, sd*y, 0), (.15, sd*y, h-.5), .46, .46, (1, 0, 0), tint=wood(.62), ch=.2)
        for g in (-1, 1): W.sweep([(.15, sd*y+g*(1.7*(1-math.cos(a))), h-2.2+1.75*math.sin(a)) for a in [j/6*math.pi/2 for j in range(7)]], .3, .32, (1, 0, 0), tint=wood(.55)); W.sweep([(.15+g*(1.7*(1-math.cos(a))), sd*y, h-2.2+1.75*math.sin(a)) for a in [j/6*math.pi/2 for j in range(7)]], .3, .32, (0, 1, 0), tint=wood(.55))
        W.beam((0, sd*y, h-.62), (5, sd*y, h-.62), .4, .34, tint=wood(.58))
    boards(W, (.15, sd*12.8), (.15, sd*5.2), .15, 2.1, 6, .08); W.beam((.15, sd*12.9, 2.2), (.15, sd*5, 2.2), .22, .16, tint=wood(.5))
    for z in (.55, 1.15, 1.75): W.tube([(.15, sd*5, z), (5.15, sd*5, z)], .075, 8, wood(.85))
    W.beam((2.65, sd*5, 0), (2.65, sd*5, 1.95), .16, .2, (1, 0, 0), tint=wood(.6))
    heap(H, (2.6, sd*10.2, 0), (2.1, 1.8), .16, 40, 8+sd); heap(H, (3.6, sd*6.1, 0), (.9, .6), .55, 26, 12+sd); W.beam((.7, sd*6.0, .42), (2.6, sd*6.0, .42), .6, .08, tint=wood(.7)); [W.beam((.7, sd*6.0+g*.3, .6), (2.6, sd*6.0+g*.3, .6), .06, .4, tint=wood(.7)) for g in (-1, 1)]
    W.beam((1.0, sd*6, .0), (1.0, sd*6, .4), .5, .1, (1, 0, 0), tint=wood(.5)); W.beam((2.3, sd*6, .0), (2.3, sd*6, .4), .5, .1, (1, 0, 0), tint=wood(.5))
lantern(I, G, (2.65, -7.4, 3.2), .8, 1.3); lantern(I, G, (2.65, 0, 3.7), 1.0, .75); lantern(I, G, (2.65, 7.4, 3.2), .8, 1.3); heap(H, (1.0, 2.9, 0), (1.3, .9), .05, 30, 21); heap(H, (3.9, -2.4, 0), (1.0, 1.2), .04, 30, 22)
done('hold', W, P, G, I, H)
W, P, G, I, H = new()                          # inner skin of the hull, separate so a cutaway can leave it off
for sd in (-1, 1): boards(W, (0, sd*13.3), (5, sd*13.3), 0, h, 13, .08, .6); [W.beam((x, sd*13.2, 0), (x, sd*13.2, h), .22, .26, (1, 0, 0), tint=wood(.55)) for x in (1.4, 3.9)]
for i in range(15): W.beam((0, -HB+.95+1.9*i*.94, h-.05), (5, -HB+.95+1.9*i*.94, h-.05), 1.76, .08, tint=wood(.5, .2))
done('skin', W, P, G, I, H)
# ---- ramp and pier: along y at the door
W, P, G, I, H = new(); xc, hw = -5.0, 2.35; y0, yr, y1 = -13.9, -46., -170.; z0, zp = 11.0, 7.0
zz = lambda y: z0+(zp-z0)*min(1, max(0, (y-y0)/(yr-y0)))
n = 390
for i in range(n): y = y0+(y1-y0)*(i+.5)/n; W.beam((xc-hw-.15-R.uniform(0, .12), y, zz(y)-.06), (xc+hw+.15+R.uniform(0, .12), y, zz(y)-.06+R.uniform(-.01, .01)), (y0-y1)/n-.03, .12, tint=wood(.75, .25, .07))
for x in (-hw, 0, hw): W.sweep([(xc+x, y, zz(y)-.36) for y in (y0, yr, y1)], .3, .46, tint=wood(.5))
y = -20.
while y > y1:
    z = zz(y)
    for s in (-1, 1): W.tube([(xc+s*(hw+.1), y, z-.6), (xc+s*(hw+.9), y, -4)], .24, 9, wood(.45)); W.beam((xc+s*(hw+.1), y, z-.4), (xc+s*(hw+.1), y, z+1.25), .16, .16, (1, 0, 0), tint=wood(.55))
    W.beam((xc-hw-.6, y, z-.75), (xc+hw+.6, y, z-.75), .3, .32, tint=wood(.45)); W.beam((xc-hw-.4, y+.2, z-1.0), (xc+hw+.85, y+.2, 5.0), .12, .24, (0, 1, 0), tint=wood(.5)); W.beam((xc+hw+.4, y-.2, z-1.0), (xc-hw-.85, y-.2, 5.0), .12, .24, (0, 1, 0), tint=wood(.5))
    if y-6 > y1:
        for s in (-1, 1):
            for e in (.62, 1.18): H.tube([(xc+s*(hw+.1), y-6*t, zz(y)+(zz(y-6)-zz(y))*t+e-.16*4*t*(1-t)) for t in [j/6 for j in range(7)]], .028, 5, (1, .9, .7), cap=False)
    if round((y+20)/6) % 2 == 0:
        for s in (-1, 1): W.beam((xc+s*(hw+.1), y, z+1.2), (xc+s*(hw+.1), y, z+2.9), .12, .12, (1, 0, 0), tint=wood(.5)); W.beam((xc+s*(hw+.1), y, z+2.8), (xc+s*(hw-.55), y, z+2.8), .1, .1, tint=wood(.5)); lantern(I, G, (xc+s*(hw-.5), y, z+2.15), .55, .22)
    y -= 6
done('quay', W, P, G, I, H)
bpy.ops.wm.save_as_mainfile(filepath=os.path.dirname(os.path.abspath(__file__))+'/out/parts.blend')
