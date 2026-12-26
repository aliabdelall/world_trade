"""Mesh accumulator: planks, beams, tubes with wood UVs, per-piece tint and the peel attribute."""
import bpy, math, random
from mathutils import Vector as V, Matrix
R = random.Random(7)
class Mesh:
    def __init__(s): s.v = []; s.f = []; s.uv = []; s.c = []; s.p = []; s.sm = []
    def vert(s, p, uv, c, k): s.v.append(tuple(p)); s.uv.append(uv); s.c.append(c); s.p.append(k); return len(s.v)-1
    def strip(s, rows, uvs, c, k, smooth=True, flip=False):   # rows: list of point lists, own vertices, shared along the strip
        n = len(rows[0]); I = [[s.vert(p, uvs[i][j], c, k) for j, p in enumerate(r)] for i, r in enumerate(rows)]
        for i in range(len(rows)-1):
            for j in range(n-1):
                q = (I[i][j], I[i][j+1], I[i+1][j+1], I[i+1][j]); s.f.append(q[::-1] if flip else q); s.sm.append(smooth)
    def sweep(s, pts, w, h, up=(0, 0, 1), tint=None, k=(0, 0, 0), ch=.12, cap=True, tex=(1.7, 3.4)):
        """Chamfered rectangular timber along a path. w across, h along up."""
        pts = [V(p) for p in pts]; up = V(up); c = tint or wood(); ou, ov = R.random(), R.random(); a = min(w, h)*ch
        pr = [(-w/2+a, h/2), (w/2-a, h/2), (w/2, h/2-a), (w/2, -h/2+a), (w/2-a, -h/2), (-w/2+a, -h/2), (-w/2, -h/2+a), (-w/2, h/2-a)]; rings = []; d = 0; ds = []
        for i, p in enumerate(pts):
            t = (pts[min(i+1, len(pts)-1)]-pts[max(i-1, 0)]).normalized(); sd = t.cross(up); sd = sd.normalized() if sd.length > 1e-4 else V((1, 0, 0)); u = sd.cross(t).normalized()
            if i: d += (p-pts[i-1]).length
            ds.append(d); rings.append([p+sd*x+u*y for x, y in pr])
        per = 0
        for j in range(8):
            q = (j+1) % 8; l = math.hypot(pr[q][0]-pr[j][0], pr[q][1]-pr[j][1])
            s.strip([[r[j], r[q]] for r in rings], [[(ou+per/tex[0], ov+e/tex[1]), (ou+(per+l)/tex[0], ov+e/tex[1])] for e in ds], c, k, len(pts) > 2); per += l
        if cap:
            for r, fl in ((rings[0], True), (rings[-1], False)):
                I = [s.vert(p, (ou+pr[j][0]/tex[0], ov+pr[j][1]/tex[1]), c, k) for j, p in enumerate(r)]; s.f.append(tuple(I[::-1] if not fl else I)); s.sm.append(False)
    def beam(s, a, b, w, h, up=(0, 0, 1), **o): s.sweep([a, b], w, h, up, **o)
    def box(s, c, sz, **o): c = V(c); s.sweep([c-V((sz[0]/2, 0, 0)), c+V((sz[0]/2, 0, 0))], sz[1], sz[2], **o)
    def tube(s, pts, r, n=8, tint=None, k=(0, 0, 0), cap=True, r1=None):
        pts = [V(p) for p in pts]; c = tint or wood(); ou, ov = R.random(), R.random(); rows, uvs, d = [], [], 0
        for i, p in enumerate(pts):
            t = (pts[min(i+1, len(pts)-1)]-pts[max(i-1, 0)]).normalized(); a = t.cross(V((0, 0, 1)) if abs(t.z) < .95 else V((1, 0, 0))).normalized(); b = a.cross(t)
            if i: d += (p-pts[i-1]).length
            q = r if r1 is None else r+(r1-r)*i/(len(pts)-1)
            rows.append([p+(a*math.cos(j*math.tau/n)-b*math.sin(j*math.tau/n))*q for j in range(n+1)]); uvs.append([(ou+j/n*math.tau*r/1.7, ov+d/3.4) for j in range(n+1)])
        s.strip(rows, uvs, c, k)
        if cap:
            for r_, fl in ((rows[0], True), (rows[-1], False)):
                I = [s.vert(p, (ou, ov), c, k) for p in r_[:-1]]; s.f.append(tuple(I[::-1] if not fl else I)); s.sm.append(False)
    def lathe(s, prof, M, n=16, tint=None):
        c = tint or wood(); s.strip([[M @ V((r*math.cos(j*math.tau/n), r*math.sin(j*math.tau/n), z)) for j in range(n+1)] for r, z in prof], [[(j/n*2, z/3.4) for j in range(n+1)] for r, z in prof], c, (0, 0, 0))
    def quad(s, a, b, c_, d, tint, k=(0, 0, 0), uv=((0, 0), (1, 0), (1, 1), (0, 1))):
        I = [s.vert(p, uv[i], tint, k) for i, p in enumerate((a, b, c_, d))]; s.f.append(tuple(I)); s.sm.append(False)
    def obj(s, name, mat):
        import numpy as np
        me = bpy.data.meshes.new(name); me.from_pydata(s.v, [], s.f); me.update()
        li = np.empty(len(me.loops), dtype=np.int32); me.loops.foreach_get('vertex_index', li)
        u = me.uv_layers.new(name='UVMap'); u.data.foreach_set('uv', np.asarray(s.uv, dtype=np.float32)[li].ravel())
        a = me.color_attributes.new('Tint', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[np.asarray(s.c, dtype=np.float32), np.ones(len(s.c), np.float32)].ravel())
        k = me.attributes.new('_PLK', 'FLOAT_VECTOR', 'POINT'); k.data.foreach_set('vector', np.asarray(s.p, dtype=np.float32).ravel())
        me.polygons.foreach_set('use_smooth', s.sm); me.materials.append(mat); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); print(name, len(s.v), 'v', sum(len(f)-2 for f in s.f), 't'); return o
def wood(l=None, v=.16, hue=.05):
    l = 1. if l is None else l; k = l*(1+R.uniform(-v, v)); h = R.uniform(-hue, hue); return (min(1, k*(1+h)), min(1, k), min(1, k*(1-h)))
def mat(n, base=(.5, .4, .3), em=None):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*base, 1); b.inputs['Roughness'].default_value = .8
    if em: b.inputs['Emission Color'].default_value = (*em, 1); b.inputs['Emission Strength'].default_value = 1
    return m
