"""Distant fleet ship, a few thousand triangles, same lines -> out/lod.blend"""
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from lines import *; from mk import *
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
WOOD, GLOW, PLANK = mat('wood'), mat('glow', em=(1, .55, .2)), mat('plank'); W, G = Mesh(), Mesh(); F = [.18, .24, .3, .4, .55, .7, .85, 1.0, 1.075]; N = 36
for sd in (1, -1):
    rows = [[(lambda p: (p[0], p[1]*sd, p[2]))(S(-1+2*j/N, f)) for j in range(N+1)] for f in F]
    for i in range(len(F)-1): W.strip(rows[i:i+2], [[(f*D/1.7, j*140/N/3.4) for j in range(N+1)] for f in F[i:i+2]], wood(.8 if i % 2 else .62, .03), (0, 0, 0), True, sd > 0)
    W.sweep([(lambda p: (p[0], p[1]*sd, p[2]))(S(-1+2*j/N, 1.075)) for j in range(N+1)], .6, .5, tint=wood(.6))
zd = lambda x: S(s_of(x, .985), .985)[2]
for x0, x1, h in ((-68, -43, 3.6), (-43, 44, 0), (44, 66, 2.4)):
    n = 8
    for q in range(n): a, b = x0+(x1-x0)*q/n, x0+(x1-x0)*(q+1)/n; ya, yb = S(s_of(a, 1), 1)[1]-.2, S(s_of(b, 1), 1)[1]-.2; W.quad((a, -ya, zd(a)+h), (b, -yb, zd(b)+h), (b, yb, zd(b)+h), (a, ya, zd(a)+h), (.55,)*3, uv=[(-ya/2, a/3), (-yb/2, b/3), (yb/2, b/3), (ya/2, a/3)])
    if h: [W.beam((x, -S(s_of(x, 1), 1)[1]+.2, zd(x)+h/2), (x, S(s_of(x, 1), 1)[1]-.2, zd(x)+h/2), .2, h, tint=wood(.45)) for x in (x1 if x0 < 0 else x0,)]
Z = zd(0); W.box((-1, 0, Z+3.3), (74, 16.6, 6.6), tint=wood(.4), ch=.002)
for sd in (1, -1): W.beam((-39.5, sd*4.75, Z+6.6+2.05), (37.5, sd*4.75, Z+6.6+2.05), 10.4, .3, (0, sd*4.3, 9.5), tint=wood(.45), ch=.01)
for x, h, b in ((47, 20, 2.4), (0, 17, 10.2), (-46, 21, 3.6)):
    W.tube([(x, 0, zd(x)+b-3), (x-.4, 0, zd(x)+b+h)], .55, 6, wood(.5), r1=.26); [W.tube([(x, 0, zd(x)+b+1.4), (x+g*13, 0, zd(x)+b+h*.5)], .22, 4, wood(.5)) for g in (-1, 1)]
for x in (-27, -9, 9, 27): [W.box((x, sd*11, zd(x)+3.4), (1.9, 1.9, 6.8), tint=wood(.45), ch=.01) for sd in (1, -1)]
W.tube([(58, 0, zd(58)+2.6), (84, 0, zd(68)+8.2)], .5, 6, wood(.5), r1=.24)
for sd in (1, -1):
    for z in (9.7, 12.5, 15.2, 18):
        for b in range(-11, 12): 
            if R.random() < .2: continue
            x = b*5; y = (at(x, z+sheer(x)*(z/D)**1.6)+.12)*sd; q = z+sheer(x)*(z/D)**1.6; P = [(x-.4, y, q-.5), (x+.4, y, q-.5), (x+.4, y, q+.5), (x-.4, y, q+.5)]; G.quad(*(P if sd < 0 else P[::-1]), (R.uniform(.5, 1), 0, 0))
    for b in range(15): x = -35+b*4.9; y = sd*8.4; q = Z+4.2; P = [(x-.7, y, q-1.6), (x+.7, y, q-1.6), (x+.7, y, q+1.6), (x-.7, y, q+1.6)]; G.quad(*(P if sd < 0 else P[::-1]), (R.uniform(.3, .7), 0, 0))
W.obj('lod', WOOD); G.obj('lod_glow', GLOW); bpy.ops.wm.save_as_mainfile(filepath=os.path.dirname(os.path.abspath(__file__))+'/out/lod.blend')
