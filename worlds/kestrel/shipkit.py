"""Helpers shared by the two spacecraft: panelled facets, petal nozzles, engine barrels, recessed bays."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))+'/../kit')
from kit import *
rnd = random.Random(77)
def frame3(o, x, n):          # origin, along, outward
    n = Vector(n).normalized(); x = Vector(x); x = (x-n*x.dot(n)).normalized(); y = n.cross(x); return Matrix.Translation(Vector(o)) @ Matrix((x, y, n)).transposed().to_4x4()
def facet_frame(pts, out=None, along=None):
    P = [Vector(p) for p in pts]; c = sum(P, Vector())/len(P); n = Vector()
    for i in range(len(P)): n += (P[i]-c).cross(P[(i+1) % len(P)]-c)
    n.normalize()
    if out is not None and n.dot(Vector(out)) < 0: n = -n
    M = frame3(c, along or (P[1]-P[0]), n); I = M.inverted(); return M, [tuple((I @ p)[:2]) for p in P]
def panels(tag, t, region, M, amin, mats, thick=.03, tilt=12, r=.011, gap=.0055, bolt=.7, both=.2, far=.6, step=0, ch=.16, lift=0., bev=None):
    n = 0
    for i, q in enumerate(tile(region, amin, rnd, tilt)):
        p = inset(q, gap)
        if len(p) < 3 or area2(p) < amin*.10: continue
        w = min(max(a[0] for a in p)-min(a[0] for a in p), max(a[1] for a in p)-min(a[1] for a in p))
        if rnd.random() < ch: p = cham(p, w*.22, {rnd.randrange(len(p)) for _ in range(2)})
        k = thick*rnd.choice((.75, 1, 1, 1.3, 1.6)); m = mats(); o = lay(f'{tag}{i}', t, p, M, k, m, step, bev, lift, .012, far, both)
        if not o: continue
        n += 1
        if bolt and area2(p) > amin*.4 and rnd.random() < bolt: lay_bolts(f'{tag}b{i}', t, p, M, k+lift, r, 'steel' if rnd.random() < .6 else 'black', 'rivet', r*3.2, far)
        if area2(p) > amin*.9 and w > .22 and rnd.random() < .55:      # a second layer: hatch, slot or grille
            c = (sum(a[0] for a in p)/len(p), sum(a[1] for a in p)/len(p)); d, nn = drop(t, M, *c, far); G = frame3(d+nn*(k+lift), M.to_3x3() @ Vector((1, 0, 0)), nn); z = rnd.random()
            if z < .35: q2 = inset(p, w*.24); lay(f'{tag}h{i}', t, cham(q2, w*.1), M, .014, mats(), 0, None, k+lift-.002, .004, far, both) if len(q2) > 2 and 0 < area2(q2) < area2(p) else None
            elif z < .6: vent(f'{tag}v{i}', G @ T(0, 0, .004), w*.75, w*.36, 6, 'black', 'gunmetal', .03)
            elif z < .85: box(f'{tag}s{i}', (w*.6, .030, .012), G, 'dark', .003, 1); box(f'{tag}t{i}', (w*.6+.03, .055, .008), G, 'black', .003, 1)
            else: box(f'{tag}k{i}', (w*.34, w*.24, .022), G, 'gunmetal', .006, 1); cyl(f'{tag}l{i}', G @ Vector((0, 0, .01)), G @ Vector((0, 0, .03)), w*.07, 'steel', 18, .003)
        if w > .30:      # small things scattered over big plates: caps, latches, scribed lines, placards
            xs = [a[0] for a in p]; ys = [a[1] for a in p]
            for z in range(int(min(7, 2+area2(p)*5))):
                x, y = rnd.uniform(min(xs)+.09, max(xs)-.09), rnd.uniform(min(ys)+.07, max(ys)-.07)
                if len(clip_in(p, x, y, .07)): continue
                d, nn = drop(t, M, x, y, far); G = frame3(d+nn*(k+lift), M.to_3x3() @ Vector((1, 0, 0)), nn) @ Rz(rnd.choice((0, 0, 90))); u = rnd.random(); T_ = f'{tag}z{i}_{z}'
                if u < .25: cyl(T_, G @ Vector((0, 0, -.004)), G @ Vector((0, 0, .008)), rnd.choice((.022, .03)), rnd.choice(('steel', 'black', m)), 16, .003)
                elif u < .55: box(T_, (.13, .010, .006), G, 'dark', 0)
                elif u < .75: box(T_, (.075, .042, .016), G, rnd.choice(('gunmetal', 'black', m)), .004, 1); box(T_+'h', (.05, .012, .012), G @ T(0, 0, .012), 'steel', .002, 1)
                elif u < .85: box(T_, (.09, .05, .005), G, rnd.choice(('yellow', 'black', 'steel')), .001, 1)
                else: [box(f'{T_}{q}', (.10, .012, .008), G @ T(0, (q-1)*.026, 0), 'black', .002, 1) for q in range(3)]
    return n
def clip_in(p, x, y, m):          # edges nearer than m (empty: the point is safely inside)
    P = ccw(p); return [1 for a, b in zip(P, P[1:]+P[:1]) if ((b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]))/(math.dist(a, b) or 1) < m]
def hull(tag, t, rings, faces, mats, amin=.35, along=(1, 0, 0), edge=.012, **kw):
    """panel chosen faces of a loft; faces: {ring edge index: material function or None for default}"""
    n = len(rings[0])
    for i, (a, b) in enumerate(zip(rings, rings[1:])):
        cen = sum((Vector(p) for p in list(a)+list(b)), Vector())/(2*n)
        for j in (faces if not isinstance(faces, dict) else faces.keys()):
            q = [a[j], b[j], b[(j+1) % n], a[(j+1) % n]]; q = [p for k, p in enumerate(q) if (Vector(p)-Vector(q[k-1])).length > 1e-3]
            if len(q) < 3: continue
            m = sum((Vector(p) for p in q), Vector())/len(q); M, r = facet_frame(q, m-cen, along); r = inset(ccw(r), edge)
            if len(r) > 2 and area2(r) > .01: panels(f'{tag}{i}_{j}_', t, r, M, amin, (faces[j] or mats) if isinstance(faces, dict) else mats, **kw)
def sym(half): return list(half)+[(x, -y, z) for x, y, z in reversed(half)]    # half ring, top to bottom on +Y
def arcp(name, M, x0, x1, r, a0, a1, th, mat, seg=None, r2=None, bev=.006, ax=1):
    """armour plate bent round X, between two angles"""
    seg = seg or max(2, int(abs(a1-a0)/7)); r2 = r if r2 is None else r2; bm = bmesh.new(); G = []
    for lv in (0, th):
        rows = []
        for i in range(ax+1): u = i/ax; rows.append([bm.verts.new(polar(x0+(x1-x0)*u, r+(r2-r)*u+lv, a0+(a1-a0)*k/seg)) for k in range(seg+1)])
        G.append(rows)
    for lv in (0, 1):
        for i in range(ax):
            for k in range(seg): bm.faces.new((G[lv][i][k], G[lv][i+1][k], G[lv][i+1][k+1], G[lv][i][k+1]))
    for i in range(ax):
        for k in (0, seg): bm.faces.new((G[0][i][k], G[0][i+1][k], G[1][i+1][k], G[1][i][k]))
    for k in range(seg):
        for i in (0, ax): bm.faces.new((G[0][i][k], G[0][i][k+1], G[1][i][k+1], G[1][i][k]))
    return from_bm(name, bm, mat, M=M, bevel=bev, seg=2, angle=40)
def arcrow(tag, M, x0, x1, r, cuts, th, mats, r2=None, gap=.010, rv=.010, skip=()):
    """ring of bent plates; cuts: list of angles"""
    for i, (a, b) in enumerate(zip(cuts, cuts[1:])):
        if i in skip: continue
        g = math.degrees(gap/r); k = th*rnd.choice((.8, 1, 1, 1.3)); arcp(f'{tag}{i}', M, x0+gap, x1-gap, r, a+g, b-g, k, mats(), r2=r2)
        if rv: q = r2 or r; bolts(f'{tag}r{i}', [(M @ polar(x, R+k*.95, c), M.to_3x3() @ polar(0, 1, c)) for x, R in ((x0+gap+rv*3, r), (x1-gap-rv*3, q)) for c in (a+g*3.2, (a+b)/2, b-g*3.2)], rv, 'steel', 'rivet')
def cuts(n, a0=0, jit=.35): s = 360/n; c = [a0+s*(i+rnd.uniform(-jit, jit)*(0 < i < n)) for i in range(n+1)]; c[-1] = c[0]+360; return c
def nozzle(tag, M, r, L, n=14, mats=('blue', 'black'), rim='steel'):
    """petal nozzle. local X is aft; mouth at x=L, collar at 0"""
    lathe(tag+'col', [(-.16*r, r*.80), (-.16*r, r*1.04), (-.02*r, r*1.10), (.06*r, r*1.10), (.10*r, r*1.02), (.16*r, r*1.02), (.16*r, r*.84)], 'gunmetal', 72, M, .008)
    ring(tag+'yb', -.30*r, -.17*r, r*.9, r*1.045, 'yellow', 72, .006, M); bolts(tag+'cb', [(M @ polar(.02*r, r*1.10, 360/28*i), M.to_3x3() @ polar(0, 1, 360/28*i)) for i in range(28)], .017*r/.6, 'steel', 'hex')
    lathe(tag+'thr', [(.02*r, r*.80), (.20*r, r*.86), (.55*L, r*.80), (L*.93, r*.72), (L*.95, r*.70), (L*.93, r*.685), (.55*L, r*.745), (.22*L, r*.69), (.10*L, r*.60), (.10*L, .0)], 'burnt', 72, M)
    lathe(tag+'glo', [(.30*L, 0), (.27*L, r*.20), (.24*L, r*.42), (.235*L, r*.60)], 'glow3', 56, M)
    lathe(tag+'hot', [(.26*L, r*.655), (.40*L, r*.700), (.60*L, r*.715), (.80*L, r*.705)], 'glow3', 72, M)
    [ring(f'{tag}fl{i}', .30*L+i*.13*L, .325*L+i*.13*L, r*.672, r*.74, 'black', 56, .003, M) for i in range(4)]
    for i in range(6): box(f'{tag}sp{i}', (.05*r, .045*r, r*.46), M @ at(.33*L, r*.40, 60*i), 'burnt', .006, 1)
    box_ = 360/n
    for i in range(n):
        a = box_*i; bm = bmesh.new(); G = []; na, nx = 5, 6
        for lv in (0, 1):
            rows = []
            for k in range(nx+1):
                u = k/nx; w = box_*(.475-.055*u**1.5); R = r*(1.03-.02*u-.16*u*u)+(.055*r if lv else 0); x = .12*r+(L*(1.0 if i % 2 else .965)-.12*r)*u
                rows.append([bm.verts.new(polar(x-(.05*L*abs(2*j/na-1)**3 if k == nx else 0), R, a-w+2*w*j/na)) for j in range(na+1)])
            G.append(rows)
        for lv in (0, 1):
            for k in range(nx):
                for j in range(na): bm.faces.new((G[lv][k][j], G[lv][k+1][j], G[lv][k+1][j+1], G[lv][k][j+1]))
        for k in range(nx):
            for j in (0, na): bm.faces.new((G[0][k][j], G[0][k+1][j], G[1][k+1][j], G[1][k][j]))
        for j in range(na):
            for k in (0, nx): bm.faces.new((G[0][k][j], G[0][k][j+1], G[1][k][j+1], G[1][k][j]))
        from_bm(f'{tag}pt{i}', bm, mats[i % len(mats)], M=M, bevel=.008*r/.6, seg=2, angle=45)
        F = lambda u, dz: polar(.12*r+(L*.97-.12*r)*u, r*(1.03-.02*u-.16*u*u)+.055*r+dz, a)
        for u0, u1, wd, m in ((.06, .40, .13, 'gunmetal'), (.50, .82, .10, mats[(i+1) % len(mats)])):
            p, q = F(u0, 0), F(u1, 0); d = (q-p).normalized(); nn = polar(0, 1, a); nn = nn-d*nn.dot(d); box(f'{tag}pk{i}{u0}', ((q-p).length, wd*r*1.6, .045*r), M @ frame3((p+q)/2, d, nn), m, .006, 1)
        b0, b1 = polar(-.02*r, r*1.13, a+box_/2), polar(.42*L, r*1.04, a+box_/2); cyl(f'{tag}ac{i}', M @ b0, M @ b0.lerp(b1, .55), .030*r/.6, 'gunmetal', 12, .003); cyl(f'{tag}ad{i}', M @ b0.lerp(b1, .5), M @ b1, .017*r/.6, 'mirror', 10, 0)
        p = F(.90, .002); bolts(f'{tag}pb{i}', [(M @ F(.45, .0), M.to_3x3() @ polar(0, 1, a)), (M @ p, M.to_3x3() @ polar(0, 1, a))], .014*r/.6, 'steel', 'cap')
def bay(tag, M, w, h, d=.09, light=True, inner='yellow'):
    """open bay in a raised coaming: dark floor, yellow machinery, an amber strip"""
    b = min(w, h)*.13; o = cham([(-w/2-b, -h/2-b), (w/2+b, -h/2-b), (w/2+b, h/2+b), (-w/2-b, h/2+b)], b*1.4); plate(tag+'co', o, [cham([(-w/2, -h/2), (w/2, -h/2), (w/2, h/2), (-w/2, h/2)], b*.8)], d, 'gunmetal', M @ T(0, 0, d/2), .008)
    box(tag+'fl', (w+b, h+b, .02), M @ T(0, 0, .004), 'dark', 0)
    for i in range(3): box(f'{tag}y{i}', (w*.20, h*.74, d*.5), M @ T(w*(-.29+.29*i), 0, d*.32), inner if i != 1 else 'gunmetal', .008, 1)
    cyl(tag+'p', M @ Vector((-w*.46, h*.18, d*.62)), M @ Vector((w*.46, h*.18, d*.62)), d*.17, 'steel', 14, .002); cyl(tag+'p2', M @ Vector((-w*.46, -h*.16, d*.60)), M @ Vector((w*.46, -h*.16, d*.60)), d*.22, 'yellow', 14, .002)
    if light: box(tag+'g', (w*.82, h*.07, .012), M @ T(0, -h*.42, d*.45), 'glow2', 0)
    bolts(tag+'b', [(M @ Vector((x*(w/2+b*.5), y*(h/2+b*.5), d)), M.to_3x3() @ Vector((0, 0, 1))) for x in (-1, 0, 1) for y in (-1, 1)]+[(M @ Vector((x*(w/2+b*.5), 0, d)), M.to_3x3() @ Vector((0, 0, 1))) for x in (-1, 1)], .012, 'steel', 'hex')
def beam(name, a, b, w, h, up, mat, bev=.008):
    a, b = Vector(a), Vector(b); d = (b-a).normalized(); up = Vector(up); up = up-d*up.dot(d); return box(name, ((b-a).length, w, h), frame3((a+b)/2, b-a, up), mat, bev, 2)
def pipe(tag, pts, r, mat='gunmetal', cl=5, res=6):
    hose(tag, pts, r, mat, res, 8); P = [Vector(p) for p in pts]
    for i in range(cl): u = (i+.5)/cl*(len(P)-1); k = min(int(u), len(P)-2); c = P[k].lerp(P[k+1], u-k); d = (P[k+1]-P[k]).normalized(); cyl(f'{tag}c{i}', c-d*r*.8, c+d*r*.8, r*1.45, 'steel' if i % 2 else 'black', 14, r*.15)
def web_cull(path, dirs=40):
    """Remove faces nothing can see, then save again. The bake's own test looks only at a triangle's centre, which deletes a big
    plate whose centre is under a hatch; here a face goes only if every one of its sample points (1 to 16, by size) is shut in."""
    from mathutils.bvhtree import BVHTree
    D = []
    for i in range(dirs): z = 1-2*(i+.5)/dirs; r = math.sqrt(1-z*z); p = i*math.pi*(3-math.sqrt(5)); D.append(Vector((r*math.cos(p), r*math.sin(p), z)))
    dg = bpy.context.evaluated_depsgraph_get(); tot = gone = 0
    for c in [c for c in bpy.data.collections if c.name[:2].isdigit() and 'glass' not in c.name]:
        O = [o for o in c.objects if o.type == 'MESH']; al = bmesh.new(); own = []; new = {}
        for o in O:
            me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.to_mesh(me); bm.free(); new[o.name] = me
            w = me.copy(); w.transform(o.matrix_world); a = len(al.faces); al.from_mesh(w); bpy.data.meshes.remove(w); own.append((o, a, len(al.faces)))
        al.faces.ensure_lookup_table(); T_ = BVHTree.FromBMesh(al, epsilon=0.); e = .0012
        for o, a, b in own:
            hid = []; lit = any(m and m.name.startswith('glow') for m in new[o.name].materials)      # thin glowing sheets stay whole
            for i in range(a, a if lit else b):
                f = al.faces[i]; A, B, C = (v.co for v in f.verts); n = f.normal; ar = f.calc_area(); S = [(1/3, 1/3)]
                if ar > 2e-5: S += [(.08, .08), (.84, .08), (.08, .84)]
                if ar > 5e-4: S += [(.46, .46), (.08, .46), (.46, .08), (.2, .2), (.6, .2), (.2, .6)]
                if ar > 8e-3: S += [(.03, .03), (.94, .03), (.03, .94), (.28, .03), (.03, .28), (.70, .27)]
                H = [d for d in D if d.dot(n) > .02]; tot += 1
                if not any(T_.ray_cast(q+d*e, d, 60.)[0] is None for u, v in S for q in (A+(B-A)*u+(C-A)*v+n*e*.5,) for d in H): hid.append(i-a)
            me = new[o.name]
            if hid: bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.faces[i] for i in hid], context='FACES'); bm.to_mesh(me); bm.free(); gone += len(hid)
            o.modifiers.clear(); o.data = me
            if not me.polygons: bpy.data.objects.remove(o)
        al.free()
    print('[report] culled', gone, 'of', tot); bpy.ops.wm.save_as_mainfile(filepath=path)
