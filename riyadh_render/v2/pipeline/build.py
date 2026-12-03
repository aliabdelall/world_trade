"""Build the Riyadh scene (.blend) from scene.pkl.  python build.py <scene.pkl> <assets_dir> <out.blend>"""
import bpy, bmesh, math, pickle, random, sys, time
import numpy as np
from mathutils import Vector, Matrix
from shapely.geometry import Polygon, LineString

PKL, ASSETS, OUT = sys.argv[-3], sys.argv[-2], sys.argv[-1]
D = pickle.load(open(PKL, "rb"))
T0 = time.time()
def log(*a): print(f"[{time.time()-T0:6.1f}s]", *a, flush=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
random.seed(5)
COLL = {}
def coll(name, hide=False):
    if name not in COLL:
        c = bpy.data.collections.new(name); sc.collection.children.link(c)
        if hide: c.hide_render = True; c.hide_viewport = True
        COLL[name] = c
    return COLL[name]

# =============================================================== shader helpers
class NB:
    """Tiny node-graph builder for a material."""
    def __init__(self, name):
        self.m = bpy.data.materials.new(name); self.m.use_nodes = True
        self.nt = self.m.node_tree; self.L = self.nt.links
        self.bsdf = self.nt.nodes["Principled BSDF"]; self.out = self.nt.nodes["Material Output"]
    def n(self, kind, **kw):
        node = self.nt.nodes.new(kind)
        for k, v in kw.items():
            if hasattr(node, k): setattr(node, k, v)
        return node
    def link(self, a, b): self.L.new(a, b); return b
    def inp(self, node, name, typ=None):
        for s in node.inputs:
            if s.name == name and (typ is None or s.type == typ): return s
        raise KeyError(name)
    def outp(self, node, name, typ=None):
        for s in node.outputs:
            if s.name == name and (typ is None or s.type == typ): return s
        raise KeyError(name)
    def val(self, x):
        if isinstance(x, (int, float)):
            v = self.n("ShaderNodeValue"); v.outputs[0].default_value = x; return v.outputs[0]
        return x
    def math(self, op, a, b=None, clamp=False):
        m = self.n("ShaderNodeMath", operation=op); m.use_clamp = clamp
        for i, x in enumerate([a, b]):
            if x is None: continue
            if isinstance(x, (int, float)): m.inputs[i].default_value = x
            else: self.link(x, m.inputs[i])
        return m.outputs[0]
    def mix(self, fac, a, b):
        m = self.n("ShaderNodeMix", data_type="RGBA")
        for x, s in [(fac, self.inp(m, "Factor", "VALUE")), (a, self.inp(m, "A", "RGBA")), (b, self.inp(m, "B", "RGBA"))]:
            if isinstance(x, (tuple, list)): s.default_value = (*x[:3], 1) if len(x) == 3 else x
            elif isinstance(x, (int, float)): s.default_value = x
            else: self.link(x, s)
        return self.outp(m, "Result", "RGBA")
    def mixf(self, fac, a, b):
        return self.math("ADD", self.math("MULTIPLY", a, self.math("SUBTRACT", 1.0, fac)), self.math("MULTIPLY", b, fac))
    def uv(self):
        if not hasattr(self, "_uv"):
            u = self.n("ShaderNodeUVMap"); u.uv_map = "UVMap"
            s = self.n("ShaderNodeSeparateXYZ"); self.link(u.outputs[0], s.inputs[0]); self._uv = s
        return self._uv.outputs[0], self._uv.outputs[1]
    def attr(self, name):
        a = self.n("ShaderNodeAttribute"); a.attribute_name = name; a.attribute_type = "GEOMETRY"
        return self.outp(a, "Factor")
    def obj_attr(self, name):
        a = self.n("ShaderNodeAttribute"); a.attribute_name = name; a.attribute_type = "INSTANCER"
        return a
    def ramp(self, fac, stops, interp="LINEAR"):
        r = self.n("ShaderNodeValToRGB"); cr = r.color_ramp; cr.interpolation = interp
        while len(cr.elements) < len(stops): cr.elements.new(0.5)
        for e, (p, c) in zip(cr.elements, stops): e.position = p; e.color = (*c, 1)
        self.link(fac, r.inputs[0]); return r.outputs[0]
    def tex(self, name, scale, coord=None, kind="diff"):
        path = f"{ASSETS}/{name}_{kind}.jpg"
        img = bpy.data.images.get(path) or bpy.data.images.load(path, check_existing=True)
        if kind != "diff": img.colorspace_settings.name = "Non-Color"
        t = self.n("ShaderNodeTexImage"); t.image = img
        if coord is None:
            tc = self.n("ShaderNodeTexCoord"); coord = tc.outputs["UV"]
        mp = self.n("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1 / scale, 1 / scale, 1)
        self.link(coord, mp.inputs[0]); self.link(mp.outputs[0], t.inputs[0])
        return t.outputs[0]
    def pbr_maps(self, name, scale, coord=None, normal_strength=0.6):
        col = self.tex(name, scale, coord, "diff")
        rough = self.tex(name, scale, coord, "rough")
        nm = self.n("ShaderNodeNormalMap"); nm.inputs["Strength"].default_value = normal_strength
        self.link(self.tex(name, scale, coord, "nor"), nm.inputs["Color"])
        return col, rough, nm.outputs[0]
    def noise(self, scale, coord=None, detail=2):
        n = self.n("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = scale; n.inputs["Detail"].default_value = detail
        if coord is not None: self.link(coord, n.inputs["Vector"])
        return n.outputs["Factor"]
    def white(self, *xs):
        c = self.n("ShaderNodeCombineXYZ")
        for i, x in enumerate(xs): self.link(x, c.inputs[i]) if not isinstance(x, (int, float)) else setattr(c.inputs[i], "default_value", x)
        w = self.n("ShaderNodeTexWhiteNoise"); w.noise_dimensions = "3D"; self.link(c.outputs[0], w.inputs["Vector"])
        return self.outp(w, "Value")
    def band(self, coord, period, lo, hi):
        """1 where lo <= fract(coord/period) < hi"""
        f = self.math("FRACT", self.math("DIVIDE", coord, period))
        return self.math("MULTIPLY", self.math("GREATER_THAN", f, lo), self.math("LESS_THAN", f, hi))
    def cell(self, coord, period): return self.math("FLOOR", self.math("DIVIDE", coord, period))
    def night(self):
        v = self.n("ShaderNodeValue"); v.name = "NIGHT"; v.label = "NIGHT"; v.outputs[0].default_value = 0.0
        return v.outputs[0]
    def set(self, sock, x):
        s = self.bsdf.inputs[sock]
        if isinstance(x, (int, float)): s.default_value = x
        elif isinstance(x, (tuple, list)): s.default_value = (*x[:3], 1)
        else: self.link(x, s)

def facade_material(name, kind):
    """Facade shaders driven by UV in metres (u = along wall perimeter, v = height) + per-building 'rnd'."""
    b = NB(name); u, v = b.uv(); r = b.attr("rnd"); bh = b.attr("bh"); night = b.night()
    is_roof = b.math("LESS_THAN", b.attr("wall"), 0.5)
    if kind in ("villa", "apt", "mosque"):
        floor, bay, wf, hf, sill = (3.4, 4.2, 0.30, 0.42, 0.33) if kind == "villa" else (3.3, 3.4, 0.42, 0.45, 0.30)
        if kind == "mosque": floor, bay, wf, hf, sill = 6.0, 3.6, 0.32, 0.55, 0.25
        col, rough, nrm = b.pbr_maps("beige_wall_001", 2.5, normal_strength=0.35)
        tint = b.ramp(r, [(0.0, (1.0, 0.93, 0.80)), (0.3, (0.93, 0.80, 0.62)), (0.55, (0.98, 0.96, 0.92)),
                          (0.75, (0.82, 0.70, 0.55)), (1.0, (0.90, 0.88, 0.84))])
        if kind == "mosque": tint = b.ramp(r, [(0, (1.0, 0.98, 0.95)), (1, (0.95, 0.92, 0.86))])
        wall = b.mix(1.0, col, tint); wm = b.n("ShaderNodeMix", data_type="RGBA", blend_type="MULTIPLY")
        b.inp(wm, "Factor", "VALUE").default_value = 1.0; b.link(col, b.inp(wm, "A", "RGBA")); b.link(tint, b.inp(wm, "B", "RGBA"))
        wall = b.outp(wm, "Result", "RGBA")
        wx = b.math("LESS_THAN", b.math("ABSOLUTE", b.math("SUBTRACT", b.math("FRACT", b.math("DIVIDE", u, bay)), 0.5)), wf / 2)
        wy = b.band(v, floor, sill, sill + hf)
        present = b.math("GREATER_THAN", b.white(b.cell(u, bay), b.cell(v, floor), b.math("MULTIPLY", r, 97)), 0.28)
        below_top = b.math("LESS_THAN", v, b.math("SUBTRACT", bh, 1.0))
        win = b.math("MULTIPLY", b.math("MULTIPLY", wx, wy), b.math("MULTIPLY", present, below_top))
        win = b.math("MULTIPLY", win, b.math("SUBTRACT", 1.0, is_roof))
        glass = (0.035, 0.045, 0.05)
        base = b.mix(win, wall, glass)
        roofc, rr, rn = b.pbr_maps("concrete_pavement", 6.0, normal_strength=0.2)
        roof = b.mix(0.55, roofc, b.ramp(r, [(0, (0.80, 0.76, 0.70)), (1, (0.70, 0.66, 0.60))]))
        b.set("Base Color", b.mix(is_roof, base, roof))
        b.set("Roughness", b.mixf(win, b.math("MULTIPLY", rough, 1.0), 0.08))
        b.link(nrm, b.bsdf.inputs["Normal"])
        lit = b.math("MULTIPLY", win, b.math("GREATER_THAN", b.white(b.cell(u, bay), b.cell(v, floor), b.math("ADD", r, 3.1)), 0.55))
        b.set("Emission Color", b.ramp(b.white(b.cell(u, bay), r, 5), [(0, (1.0, 0.62, 0.30)), (1, (1.0, 0.85, 0.62))]))
        b.set("Emission Strength", b.math("MULTIPLY", lit, b.math("MULTIPLY", night, 6.0)))
        return b.m
    if kind in ("stone", "office", "low", "rac", "wtc"):
        params = dict(stone=(4.0, 1.6, 0.45, 0.48), office=(4.0, 1.5, 0.6, 0.55), low=(7.0, 30, 0.0, 0.0),
                      rac=(8.0, 4.0, 0.30, 0.78), wtc=(4.2, 3.0, 0.38, 0.38))[kind]
        floor, bay, wf, hf = params
        col, rough, nrm = b.pbr_maps("large_sandstone_blocks_01", 4.0, normal_strength=0.4)
        tints = [(0, (0.95, 0.88, 0.74)), (0.35, (0.86, 0.76, 0.60)), (0.65, (0.98, 0.96, 0.90)), (1, (0.72, 0.66, 0.58))]
        if kind == "low": tints = [(0, (0.72, 0.70, 0.66)), (0.5, (0.82, 0.76, 0.66)), (1, (0.60, 0.62, 0.64))]
        if kind == "wtc": tints = [(0, (0.80, 0.74, 0.64)), (1, (0.80, 0.74, 0.64))]
        if kind == "rac": tints = [(0, (0.93, 0.84, 0.68)), (1, (0.93, 0.84, 0.68))]
        wm = b.n("ShaderNodeMix", data_type="RGBA", blend_type="MULTIPLY"); b.inp(wm, "Factor", "VALUE").default_value = 0.85
        b.link(col, b.inp(wm, "A", "RGBA")); b.link(b.ramp(r, tints), b.inp(wm, "B", "RGBA"))
        wall = b.math("ADD", 0, 0)  # placeholder
        wall = b.outp(wm, "Result", "RGBA")
        wx = b.math("LESS_THAN", b.math("ABSOLUTE", b.math("SUBTRACT", b.math("FRACT", b.math("DIVIDE", u, bay)), 0.5)), wf / 2)
        wy = b.band(v, floor, 0.22, 0.22 + hf)
        if kind == "office":  # half of offices are curtain-wall-faced
            cw = b.math("GREATER_THAN", r, 0.5); wx = b.math("MAXIMUM", wx, cw); wy = b.math("MAXIMUM", wy, b.math("MULTIPLY", cw, b.band(v, floor, 0.0, 0.82)))
        below_top = b.math("LESS_THAN", v, b.math("SUBTRACT", bh, 1.2))
        above_gf = b.math("GREATER_THAN", v, 1.0)
        win = b.math("MULTIPLY", b.math("MULTIPLY", wx, wy), b.math("MULTIPLY", below_top, above_gf))
        win = b.math("MULTIPLY", win, b.math("SUBTRACT", 1.0, is_roof))
        gtint = b.ramp(r, [(0, (0.05, 0.09, 0.11)), (0.5, (0.10, 0.11, 0.12)), (1, (0.06, 0.08, 0.07))])
        base = b.mix(win, wall, gtint)
        roofc, rr, rn = b.pbr_maps("concrete_pavement", 6.0, normal_strength=0.2)
        roof = b.mix(0.6, roofc, (0.78, 0.75, 0.70))
        b.set("Base Color", b.mix(is_roof, base, roof))
        b.set("Roughness", b.mixf(win, rough, 0.05)); b.set("Metallic", b.math("MULTIPLY", win, 0.5))
        b.link(nrm, b.bsdf.inputs["Normal"])
        lit = b.math("MULTIPLY", win, b.math("GREATER_THAN", b.white(b.cell(u, bay * 2), b.cell(v, floor), b.math("ADD", r, 1.7)), 0.45))
        b.set("Emission Color", (1.0, 0.80, 0.55))
        b.set("Emission Strength", b.math("MULTIPLY", lit, b.math("MULTIPLY", night, 5.0)))
        return b.m
    if kind in ("glass", "pif", "kc", "fa"):
        floor, mull = (4.1, 1.5)
        tint = b.ramp(r, [(0.0, (0.20, 0.32, 0.38)), (0.3, (0.42, 0.46, 0.50)), (0.55, (0.30, 0.27, 0.22)),
                          (0.8, (0.18, 0.30, 0.30)), (1.0, (0.36, 0.40, 0.46))])
        if kind == "pif": tint = b.mix(0, (0.30, 0.40, 0.46), (0.30, 0.40, 0.46))
        if kind == "kc": tint = b.mix(0, (0.46, 0.52, 0.58), (0.46, 0.52, 0.58))
        if kind == "fa": tint = b.mix(0, (0.32, 0.40, 0.42), (0.32, 0.40, 0.42))
        frame = (0.62, 0.63, 0.64)
        slab = b.band(v, floor, 0.0, 0.11)
        mul = b.math("LESS_THAN", b.math("FRACT", b.math("DIVIDE", u, mull)), 0.06)
        fr = b.math("MAXIMUM", slab, mul)
        if kind == "pif":  # diagonal shading fins on a crystalline wall
            d1 = b.math("LESS_THAN", b.math("FRACT", b.math("DIVIDE", b.math("ADD", u, v), 7.0)), 0.07)
            d2 = b.math("LESS_THAN", b.math("FRACT", b.math("DIVIDE", b.math("SUBTRACT", u, v), 7.0)), 0.07)
            fr = b.math("MAXIMUM", fr, b.math("MAXIMUM", d1, d2))
        fr = b.math("MAXIMUM", fr, is_roof)
        var = b.math("MULTIPLY", b.white(b.cell(u, mull), b.cell(v, floor), r), 0.18)  # panel-to-panel tint variation
        gl = b.mix(var, tint, (0.6, 0.7, 0.75))
        b.set("Base Color", b.mix(fr, gl, frame))
        b.set("Metallic", b.mixf(fr, 0.85, 0.9)); b.set("Roughness", b.mixf(fr, 0.035, 0.32))
        b.set("Coat Weight", b.math("MULTIPLY", b.math("SUBTRACT", 1, fr), 0.5)); b.set("Coat Roughness", 0.02)
        on = b.math("GREATER_THAN", b.white(b.cell(u, mull * 8), b.cell(v, floor), b.math("ADD", r, 0.3)), 0.80)
        dim = b.math("MULTIPLY", b.white(b.cell(u, mull * 2), b.cell(v, floor), b.math("ADD", r, 7.7)), 0.15)
        lit = b.math("MULTIPLY", b.math("SUBTRACT", 1, fr), b.math("ADD", on, dim))
        b.set("Emission Color", (1.0, 0.86, 0.68))
        b.set("Emission Strength", b.math("MULTIPLY", lit, b.math("MULTIPLY", night, 2.0)))
        return b.m
    raise ValueError(kind)

def simple(name, color, rough=0.5, metal=0.0, emit=None, estr=0.0, trans=0.0):
    b = NB(name); b.set("Base Color", color); b.set("Roughness", rough); b.set("Metallic", metal)
    if emit: b.set("Emission Color", emit); b.set("Emission Strength", estr)
    if trans: b.set("Transmission Weight", trans)
    return b.m

# =============================================================== mesh helpers
def make_obj(name, verts, faces, mats, uvs=None, fattrs=None, mat_idx=None, collection=None, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces); me.validate(clean_customdata=False)
    if uvs is not None:
        uv = me.uv_layers.new(name="UVMap"); uv.data.foreach_set("uv", np.asarray(uvs, dtype=np.float32).ravel())
    for k, arr in (fattrs or {}).items():
        a = me.attributes.new(k, "FLOAT", "FACE"); a.data.foreach_set("value", np.asarray(arr, dtype=np.float32))
    if mat_idx is not None: me.polygons.foreach_set("material_index", np.asarray(mat_idx, dtype=np.int32))
    for m in mats: me.materials.append(m)
    if smooth: me.shade_smooth()
    o = bpy.data.objects.new(name, me); (collection or sc.collection).objects.link(o)
    return o

class MB:
    """Accumulates polygons with per-corner UVs and per-face attributes."""
    def __init__(self): self.v, self.f, self.uv, self.mi, self.at = [], [], [], [], {}
    def face(self, pts, uvs, mi=0, **attrs):
        i0 = len(self.v); self.v += pts; self.f.append(list(range(i0, i0 + len(pts)))); self.uv += uvs; self.mi.append(mi)
        n = len(self.f)
        for k in set(attrs) | set(self.at):
            lst = self.at.setdefault(k, [0.0] * (n - 1))
            lst.append(attrs.get(k, 0.0))
    def build(self, name, mats, collection=None, smooth=False):
        if not self.f: return None
        return make_obj(name, self.v, self.f, mats, self.uv, self.at, self.mi, collection, smooth)

def prism(mb, ring, z0, z1, rnd, cap=True, mi_wall=0, mi_roof=0):
    if ring[0] == ring[-1]: ring = ring[:-1]
    if len(ring) < 3: return
    if Polygon(ring).exterior.is_ccw is False: ring = ring[::-1]
    s = 0.0; bh = z1
    for a, c in zip(ring, ring[1:] + ring[:1]):
        L = math.dist(a, c)
        if L < 0.05: continue
        mb.face([(a[0], a[1], z0), (c[0], c[1], z0), (c[0], c[1], z1), (a[0], a[1], z1)],
                [(s, z0), (s + L, z0), (s + L, z1), (s, z1)], mi_wall, rnd=rnd, bh=bh, wall=1.0)
        s += L
    if cap:
        mb.face([(x, y, z1) for x, y in ring], [(x, y) for x, y in ring], mi_roof, rnd=rnd, bh=bh, wall=0.0)

# =============================================================== buildings
log("buildings", len(D["buildings"]))
MATS = {k: facade_material(f"fac_{k}", k) for k in ("villa", "apt", "mosque", "stone", "office", "low", "rac", "wtc", "glass")}
groups = {}
roof_pts = {"tank": [], "ac": []}
mosques = []
for bd in D["buildings"]:
    cls = bd["cls"] if bd["cls"] in MATS else "stone"
    mb = groups.setdefault(cls, MB())
    ring = list(bd["poly"].exterior.coords)
    h = max(bd["h"], bd["mh"] + 2.5)
    prism(mb, ring, bd["mh"], h, bd["rnd"])
    a = bd["poly"].area
    if cls in ("villa", "apt", "stone", "mosque") and a > 60 and h < 40:
        c = bd["poly"].centroid; inner = bd["poly"].buffer(-2.0)
        if not inner.is_empty:
            minx, miny, maxx, maxy = inner.bounds
            for _ in range(min(6, 1 + int(a / 180))):
                for _t in range(4):
                    x, y = random.uniform(minx, maxx), random.uniform(miny, maxy)
                    if inner.contains(type(c)(x, y)):
                        roof_pts["tank" if random.random() < 0.45 else "ac"].append((x, y, h)); break
    if cls == "mosque": mosques.append((bd["poly"], h))
city = coll("city")
for cls, mb in groups.items():
    mb.build(f"bld_{cls}", [MATS[cls]], city)
log("building meshes done", {k: len(v.f) for k, v in groups.items()})

# mosque domes + minarets
mb = MB(); dome_mat = simple("dome", (0.92, 0.90, 0.85), 0.35)
for poly, h in mosques:
    c = poly.centroid; r = max(3.0, min(9.0, math.sqrt(poly.area) / 4))
    for i in range(12):
        for j in range(24):
            def P(ii, jj):
                th = (ii / 12) * math.pi / 2; ph = jj / 24 * 2 * math.pi
                return (c.x + r * math.cos(th) * math.cos(ph), c.y + r * math.cos(th) * math.sin(ph), h + r * 0.95 * math.sin(th))
            mb.face([P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)], [(0, 0)] * 4)
    ex = list(poly.exterior.coords)[0]; v = Vector((ex[0] - c.x, ex[1] - c.y)).normalized() * 3
    mx, my = ex[0] - v.x, ex[1] - v.y; hm = h + 16 + 8 * random.random()
    ring = [(mx + 1.4 * math.cos(k * math.pi / 4), my + 1.4 * math.sin(k * math.pi / 4)) for k in range(8)]
    prism_mb = mb; prism(prism_mb, ring, 0, hm, 0.5)
    ring2 = [(mx + 2.0 * math.cos(k * math.pi / 4), my + 2.0 * math.sin(k * math.pi / 4)) for k in range(8)]
    prism(prism_mb, ring2, hm - 6, hm - 4.8, 0.5)
mb.build("mosque_domes", [dome_mat], city, smooth=True)

# =============================================================== hero landmarks
heroes = {k: Polygon(v) for k, v in D["heroes"].items()}
def obb(poly):
    r = list(poly.minimum_rotated_rectangle.exterior.coords)[:4]
    e1 = Vector((r[1][0] - r[0][0], r[1][1] - r[0][1])); e2 = Vector((r[2][0] - r[1][0], r[2][1] - r[1][1]))
    if e1.length < e2.length: e1, e2 = e2, e1
    return poly.centroid, e1.length, e2.length, math.atan2(e1.y, e1.x)

def place(objs, c, ang):
    for o in objs:
        o.matrix_world = Matrix.Translation((c.x, c.y, 0)) @ Matrix.Rotation(ang, 4, "Z") @ o.matrix_world

def kingdom_centre(poly):
    c, L, W, ang = obb(poly); a, bb = L / 2 * 1.04, W / 2 * 1.04; H = 302.0
    mat = facade_material("fac_kc", "kc"); alu = simple("kc_alu", (0.78, 0.79, 0.8), 0.25, 1.0)
    mb = MB(); N = 72
    def halfw(z):  # parabolic opening from z0 upward, widening to the top
        z0 = 0.60 * H
        return 0 if z < z0 else 0.80 * a * math.sqrt((z - z0) / (H - z0))
    levels = [i * 3.0 for i in range(int(H / 3) + 1)]
    s_acc = [0.0]
    for k in range(N):
        t0, t1 = 2 * math.pi * k / N, 2 * math.pi * (k + 1) / N
        s_acc.append(s_acc[-1] + math.dist((a * math.cos(t0), bb * math.sin(t0)), (a * math.cos(t1), bb * math.sin(t1))))
    for li in range(len(levels) - 1):
        z0, z1 = levels[li], levels[li + 1]; hw = halfw(z1)
        for k in range(N):
            t0, t1 = 2 * math.pi * k / N, 2 * math.pi * (k + 1) / N
            p0, p1 = (a * math.cos(t0), bb * math.sin(t0)), (a * math.cos(t1), bb * math.sin(t1))
            if abs(p0[0]) < hw or abs(p1[0]) < hw: continue
            mb.face([(*p0, z0), (*p1, z0), (*p1, z1), (*p0, z1)], [(s_acc[k], z0), (s_acc[k + 1], z0), (s_acc[k + 1], z1), (s_acc[k], z1)], rnd=0.5, bh=H, wall=1.0)
        if hw > 0:  # inner faces of the opening (both horns)
            for sgn in (-1, 1):
                x0 = sgn * halfw(z0) if halfw(z0) > 0 else 0; x1 = sgn * hw
                y0 = bb * math.sqrt(max(0, 1 - (x0 / a) ** 2)); y1 = bb * math.sqrt(max(0, 1 - (x1 / a) ** 2))
                q = [(x0, -y0, z0), (x0, y0, z0), (x1, y1, z1), (x1, -y1, z1)]
                mb.face(q if sgn > 0 else q[::-1], [(0, z0), (2 * y0, z0), (2 * y1, z1), (0, z1)], 1, rnd=0.5, bh=H, wall=1.0)
    # caps of the horns at H
    for sgn in (-1, 1):
        pts = [(a * math.cos(t), bb * math.sin(t)) for t in np.linspace(-math.pi / 2, math.pi / 2, 24)]
        pts = [(sgn * abs(x), y) for x, y in pts if abs(x) >= halfw(H) - 0.01]
        if len(pts) > 2: mb.face([(x, y, H) for x, y in pts] if sgn < 0 else [(x, y, H) for x, y in pts[::-1]], [(0, 0)] * len(pts), rnd=0.5, bh=H, wall=0.0)
    arch = NB("kc_arch_light"); nt_ = arch.night()
    arch.set("Base Color", (0.55, 0.60, 0.66)); arch.set("Metallic", 0.9); arch.set("Roughness", 0.12)
    arch.set("Emission Color", (0.25, 0.45, 1.0)); arch.set("Emission Strength", arch.math("MULTIPLY", nt_, 30.0))
    tower = mb.build("hero_kingdom_centre", [mat, arch.m], city)
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(2 * halfw(H - 12) + 4, 9, 6), verts=bm.verts); bmesh.ops.translate(bm, vec=(0, 0, H - 12), verts=bm.verts)
    me = bpy.data.meshes.new("kc_bridge"); bm.to_mesh(me); me.materials.append(arch.m)
    br = bpy.data.objects.new("hero_kc_skybridge", me); city.objects.link(br)
    place([tower, br], c, ang)
    return c

def faisaliyah(poly):
    c, L, W, ang = obb(poly); B = (L + W) / 2; H = 267.0; Hb = 236.0
    mat = facade_material("fac_fa", "fa"); alu = simple("fa_alu", (0.80, 0.80, 0.78), 0.3, 1.0)
    gold = simple("fa_globe", (0.95, 0.70, 0.36), 0.08, 1.0, emit=(1, 0.78, 0.45), estr=0.4)
    mb = MB(); hb = B / 2 * 0.86
    def sq(z): s = hb * (1 - z / Hb); return [(-s, -s), (s, -s), (s, s), (-s, s)]
    zs = [0, 182, 218, Hb - 2]
    for z0, z1 in [(0, 182), (218, Hb - 2)]:
        a0, a1 = sq(z0), sq(z1)
        for k in range(4):
            p, q = a0[k], a0[(k + 1) % 4]; p1, q1 = a1[k], a1[(k + 1) % 4]
            w = math.dist(p, q)
            mb.face([(*p, z0), (*q, z0), (*q1, z1), (*p1, z1)], [(0, z0), (w, z0), (w, z1), (0, z1)], rnd=0.5, bh=H, wall=1.0)
        mb.face([(*p, z1) for p in a1], [(0, 0)] * 4, rnd=0.5, bh=H, wall=0.0)
    body = mb.build("hero_faisaliyah", [mat], city)
    objs = [body]
    for cx, cy in [(1, 1), (1, -1), (-1, 1), (-1, -1)]:
        a = Vector((cx * B / 2, cy * B / 2, 0)); bpt = Vector((0, 0, H - 22)); d = bpt - a
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(3.5, 3.5, d.length), verts=bm.verts)
        me = bpy.data.meshes.new("fa_leg"); bm.to_mesh(me); me.materials.append(alu)
        o = bpy.data.objects.new("hero_fa_leg", me); city.objects.link(o)
        o.matrix_world = Matrix.Translation((a + bpt) / 2) @ Vector((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4(); objs.append(o)
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=64, v_segments=32, radius=12.0)
    bmesh.ops.translate(bm, vec=(0, 0, 200), verts=bm.verts)
    me = bpy.data.meshes.new("fa_globe"); bm.to_mesh(me); me.materials.append(gold); me.shade_smooth()
    o = bpy.data.objects.new("hero_fa_globe", me); city.objects.link(o); objs.append(o)
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=1.4, radius2=0.05, depth=34)
    bmesh.ops.translate(bm, vec=(0, 0, H - 17), verts=bm.verts)
    me = bpy.data.meshes.new("fa_spire"); bm.to_mesh(me); me.materials.append(alu)
    o = bpy.data.objects.new("hero_fa_spire", me); city.objects.link(o); objs.append(o)
    place(objs, c, ang)
    return c

def pif_tower(poly):
    """Faceted 'crystalline' tower on the OSM footprint: diamond facets + sloped crown (approximate)."""
    H = 385.0; c = poly.centroid; mat = facade_material("fac_pif", "pif")
    ext = LineString(list(poly.exterior.coords)); N = 28
    base = [ext.interpolate(i / N, normalized=True) for i in range(N)]
    base = [(p.x - c.x, p.y - c.y) for p in base]
    if Polygon(base).exterior.is_ccw is False: base = base[::-1]
    K = 24; crown0 = 0.86 * H
    def ring_at(k):
        z = H * k / K
        s = 1.0 - 0.10 * (z / H)
        if z > crown0: s *= 1 - 0.30 * ((z - crown0) / (H - crown0))
        pts = []
        for i, (x, y) in enumerate(base):
            f = s * (1 + 0.025 * (1 if (i + k) % 2 else -1))
            ang = math.atan2(y, x); zz = z
            if k == K: zz = H - 48 * (1 - math.cos(ang - 0.9)) / 2      # sloped crystalline crown
            pts.append((x * f, y * f, zz))
        return pts
    rings = [ring_at(k) for k in range(K + 1)]
    mb = MB(); per = sum(math.dist(base[i], base[(i + 1) % N]) for i in range(N))
    for k in range(K):
        A, Bq = rings[k], rings[k + 1]
        s = 0.0
        for i in range(N):
            j = (i + 1) % N; L = math.dist(A[i][:2], A[j][:2])
            tri = [(A[i], A[j], Bq[j]), (A[i], Bq[j], Bq[i])] if (i + k) % 2 else [(A[i], A[j], Bq[i]), (A[j], Bq[j], Bq[i])]
            for t in tri:
                mb.face(list(t), [(s + (0 if p is A[i] or p is Bq[i] else L), p[2]) for p in t], rnd=0.5, bh=H, wall=1.0)
            s += L
    top = rings[-1]; mb.face(top, [(0, 0)] * N, rnd=0.5, bh=H, wall=0.0)
    o = mb.build("hero_pif_tower", [mat], city)
    o.location = (c.x, c.y, 0)
    return c

hc = {}
if "kingdom_centre" in heroes: hc["kc"] = kingdom_centre(heroes["kingdom_centre"])
if "faisaliyah" in heroes: hc["fa"] = faisaliyah(heroes["faisaliyah"])
if "pif_tower" in heroes: hc["pif"] = pif_tower(heroes["pif_tower"])
log("heroes", {k: (round(v.x), round(v.y)) for k, v in hc.items()})

# =============================================================== ground, areas, roads
x0, y0, x1, y1 = D["bounds"]; M = 4000
gm = NB("ground"); col, rough, nrm = gm.pbr_maps("aerial_sand", 60.0, normal_strength=0.3)
col2, rough2, _ = gm.pbr_maps("concrete_pavement", 7.0)
tc = gm.n("ShaderNodeTexCoord"); macro = gm.noise(0.004, tc.outputs["Object"], 3)
urb = gm.math("MULTIPLY", gm.math("SUBTRACT", 1.0, gm.math("MULTIPLY", gm.math("GREATER_THAN", gm.attr("desert"), 0.5), 1.0)), 1.0)
mixc = gm.mix(gm.math("MULTIPLY", urb, gm.math("ADD", 0.35, gm.math("MULTIPLY", macro, 0.4))), col, gm.mix(0.5, col2, (0.78, 0.72, 0.62)))
gm.set("Base Color", gm.mix(0.25, mixc, (0.74, 0.60, 0.44))); gm.link(rough, gm.bsdf.inputs["Roughness"]); gm.link(nrm, gm.bsdf.inputs["Normal"])
ground = MB()
ground.face([(x0 - M, y0 - M, -0.05), (x1 + M, y0 - M, -0.05), (x1 + M, y1 + M, -0.05), (x0 - M, y1 + M, -0.05)],
            [(x0 - M, y0 - M), (x1 + M, y0 - M), (x1 + M, y1 + M), (x0 - M, y1 + M)], desert=0.0)
ground.build("ground", [gm.m], city)

def grass_mat(name, dry=0.3, desert=0.0):
    b = NB(name); col, rough, nrm = b.pbr_maps("leafy_grass", 3.0, normal_strength=0.4)
    tc = b.n("ShaderNodeTexCoord"); ob = tc.outputs["Object"]; n = b.noise(0.02, ob, 3)
    green = b.mix(0.35, col, (0.16, 0.30, 0.07))
    green = b.mix(b.math("MULTIPLY", b.noise(0.006, ob, 4), 0.6), green, (0.24, 0.34, 0.10))   # macro mowing/irrigation variation
    out = b.mix(b.math("MULTIPLY", b.math("GREATER_THAN", n, 1 - dry * 0.9), 0.7), green, (0.55, 0.48, 0.30))
    if desert:  # xeriscape zones: sand + gravel with scattered shrubs (KSP landscape concept)
        sand, _, _ = b.pbr_maps("aerial_sand", 25.0, ob)
        zone = b.math("GREATER_THAN", b.noise(0.0025, ob, 2), 1 - desert)
        shrubs = b.math("GREATER_THAN", b.noise(0.9, ob, 2), 0.62)
        xer = b.mix(shrubs, b.mix(0.4, sand, (0.70, 0.58, 0.42)), (0.22, 0.26, 0.10))
        out = b.mix(zone, out, xer)
    b.set("Base Color", out)
    b.link(rough, b.bsdf.inputs["Roughness"]); b.link(nrm, b.bsdf.inputs["Normal"]); return b.m
def water_mat():
    b = NB("water"); b.set("Base Color", (0.02, 0.10, 0.12)); b.set("Roughness", 0.03); b.set("Metallic", 0.0)
    b.set("Specular IOR Level", 0.8)
    tc = b.n("ShaderNodeTexCoord"); bump = b.n("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.15
    b.link(b.noise(0.6, tc.outputs["Object"], 4), bump.inputs["Height"]); b.link(bump.outputs[0], b.bsdf.inputs["Normal"]); return b.m
def pitch_mat():
    b = NB("pitch"); u, v = b.uv()
    lines = b.math("MAXIMUM", b.band(u, 9.0, 0.0, 0.015), b.band(v, 9.0, 0.0, 0.015))
    stripes = b.band(u, 6.0, 0.0, 0.5)
    b.set("Base Color", b.mix(lines, b.mix(stripes, (0.10, 0.30, 0.07), (0.13, 0.36, 0.09)), (0.9, 0.9, 0.9))); b.set("Roughness", 0.8); return b.m
def parking_mat():
    b = NB("parking"); col, rough, nrm = b.pbr_maps("aerial_asphalt_01", 12.0, normal_strength=0.3); u, v = b.uv()
    lines = b.band(u, 2.6, 0.0, 0.05)
    b.set("Base Color", b.mix(lines, b.mix(0.4, col, (0.30, 0.29, 0.28)), (0.85, 0.85, 0.8))); b.link(rough, b.bsdf.inputs["Roughness"]); return b.m
AM = dict(grass=grass_mat("grass", 0.25), grass_park=grass_mat("grass_park", 0.1, desert=0.45), water=water_mat(), pitch=pitch_mat(),
          parking=parking_mat(), dirt=simple("dirt", (0.55, 0.43, 0.30), 0.95), urban=simple("urban", (0.62, 0.56, 0.48), 0.85))
AZ = dict(urban=0.02, dirt=0.03, parking=0.05, grass=0.06, grass_park=0.04, pitch=0.07, water=0.09)
amb = {k: MB() for k in AM}
for a in D["areas"]:
    k = a["kind"]; p = a["poly"]
    if p.is_empty or p.geom_type != "Polygon" or p.area < 20: continue
    ring = list(p.exterior.coords)[:-1]
    if not p.exterior.is_ccw: ring = ring[::-1]
    amb[k].face([(x, y, AZ[k]) for x, y in ring], [(x, y) for x, y in ring])
for k, mb in amb.items(): mb.build(f"area_{k}", [AM[k]], city)
log("areas")

# roads: ribbon UV u in [-1,1] across, v = metres along; attribute rw = width
rm = NB("road"); col, rough, nrm = rm.pbr_maps("aerial_asphalt_01", 14.0, rm.n("ShaderNodeTexCoord").outputs["Object"], 0.25)
u, v = rm.uv(); rw = rm.attr("rw"); major = rm.attr("major")
edge = rm.math("GREATER_THAN", rm.math("ABSOLUTE", u), 0.90)
lanes = rm.math("MAXIMUM", rm.math("FLOOR", rm.math("DIVIDE", rw, 3.5)), 1.0)
lp = rm.math("FRACT", rm.math("MULTIPLY", rm.math("ADD", rm.math("MULTIPLY", u, 0.5), 0.5), lanes))
laneline = rm.math("MULTIPLY", rm.math("LESS_THAN", rm.math("ABSOLUTE", rm.math("SUBTRACT", lp, 0.5)), rm.math("DIVIDE", 0.07, rm.math("DIVIDE", rw, lanes))), 0)
laneline = rm.math("MULTIPLY", rm.math("GREATER_THAN", rm.math("ABSOLUTE", rm.math("SUBTRACT", lp, 0.0)), 1.0), 0.0)
dl = rm.math("LESS_THAN", rm.math("MINIMUM", lp, rm.math("SUBTRACT", 1, lp)), rm.math("DIVIDE", 0.12, rm.math("DIVIDE", rw, lanes)))
dashed = rm.math("MULTIPLY", dl, rm.band(v, 12.0, 0.0, 0.45))
mark = rm.math("MULTIPLY", rm.math("MAXIMUM", rm.math("MULTIPLY", edge, rm.band(u, 0.0001, 0, 2)), dashed), rm.math("GREATER_THAN", rw, 5.5))
mark = rm.math("MULTIPLY", mark, rm.math("LESS_THAN", rm.math("ABSOLUTE", u), 0.97))
asph = rm.mix(0.55, col, rm.mix(major, (0.17, 0.165, 0.16), (0.10, 0.10, 0.10)))
rm.set("Base Color", rm.mix(mark, asph, (0.85, 0.85, 0.80))); rm.link(rough, rm.bsdf.inputs["Roughness"]); rm.link(nrm, rm.bsdf.inputs["Normal"])
pave = simple("promenade", (0.80, 0.74, 0.64), 0.7); concrete = simple("concrete", (0.72, 0.70, 0.66), 0.75)

def ribbon(mb, pts, w, z, uv=True, mi=0, attrs=None, deck=0.0):
    pts = [Vector((p[0], p[1])) for p in pts]
    pts = [p for i, p in enumerate(pts) if i == 0 or (p - pts[i - 1]).length > 0.3]
    if len(pts) < 2: return
    nrm = []
    for i in range(len(pts)):
        d0 = (pts[i] - pts[i - 1]).normalized() if i > 0 else None
        d1 = (pts[i + 1] - pts[i]).normalized() if i < len(pts) - 1 else None
        d = (d0 + d1).normalized() if d0 and d1 and (d0 + d1).length > 1e-3 else (d0 or d1)
        n = Vector((-d.y, d.x)); scale = 1.0
        if d0 and d1: scale = min(2.0, 1 / max(0.3, n.dot(Vector((-d0.y, d0.x)))))
        nrm.append(n * scale)
    s = 0.0; h = w / 2
    for i in range(len(pts) - 1):
        a, b = pts[i], pts[i + 1]; L = (b - a).length
        A0, A1, B0, B1 = a + nrm[i] * h, a - nrm[i] * h, b + nrm[i + 1] * h, b - nrm[i + 1] * h
        mb.face([(A1.x, A1.y, z), (B1.x, B1.y, z), (B0.x, B0.y, z), (A0.x, A0.y, z)],
                [(-1, s), (-1, s + L), (1, s + L), (1, s)], mi, **(attrs or {}))
        if deck:
            for P0, P1 in [(A0, B0), (B1, A1)]:
                mb.face([(P0.x, P0.y, z), (P1.x, P1.y, z), (P1.x, P1.y, z - deck), (P0.x, P0.y, z - deck)], [(0, 0)] * 4, 1, **(attrs or {}))
            mb.face([(A0.x, A0.y, z - deck), (B0.x, B0.y, z - deck), (B1.x, B1.y, z - deck), (A1.x, A1.y, z - deck)], [(0, 0)] * 4, 1, **(attrs or {}))
        s += L

rb, pb = MB(), MB(); piers = []
car_pts, lamp_pts = [], []
for r in D["roads"]:
    if r["cls"] in ("path", "promenade"):
        ribbon(pb, r["pts"], r["w"], 0.08 if r["cls"] == "promenade" else 0.07); continue
    z = r["z"] + (0.10 if r.get("major") else 0.08)
    ribbon(rb, r["pts"], r["w"], z, attrs=dict(rw=r["w"], major=1.0 if r.get("major") else 0.0), deck=1.6 if r["bridge"] else 0.0)
    ls = LineString(r["pts"])
    if r["bridge"]:
        for d in range(15, int(ls.length), 32): p = ls.interpolate(d); piers.append((p.x, p.y, r["z"]))
    if r.get("major") or r["cls"] in ("tertiary", "residential"):
        lanes = max(1, int(r["w"] // 3.5))
        dens = 0.05 if r.get("major") else 0.012
        for d in np.arange(2, ls.length - 2, 6.0):
            if random.random() > dens * 6: continue
            p = ls.interpolate(d); q = ls.interpolate(min(ls.length, d + 1))
            dx, dy = q.x - p.x, q.y - p.y; L = math.hypot(dx, dy) or 1
            lane = random.randrange(lanes); off = (lane + 0.5) * r["w"] / lanes - r["w"] / 2
            fwd = 1 if (r.get("oneway") or off > 0) else -1
            if not r.get("oneway"): fwd = 1 if off < 0 else -1
            nx, ny = -dy / L, dx / L
            car_pts.append((p.x + nx * off, p.y + ny * off, z, math.atan2(dy, dx) + (0 if fwd > 0 else math.pi)))
        if r.get("major"):
            for d in np.arange(10, ls.length, 38.0):
                p = ls.interpolate(d); q = ls.interpolate(min(ls.length, d + 1))
                dx, dy = q.x - p.x, q.y - p.y; L = math.hypot(dx, dy) or 1
                for sgn in (-1, 1) if not r.get("oneway") else (1,):
                    lamp_pts.append((p.x - dy / L * (r["w"] / 2 + 1) * sgn, p.y + dx / L * (r["w"] / 2 + 1) * sgn, r["z"], math.atan2(dy, dx)))
rb.build("roads", [rm.m, concrete], city); pb.build("paths", [pave], city)
log("roads", len(rb.f), "cars", len(car_pts), "lamps", len(lamp_pts))

# skywalks (KAFD) + elevated rail
sk = facade_material("fac_skywalk", "glass"); sb = MB()
for s_ in D["skywalks"]:
    z0 = 9.0 + (s_["layer"] - 1) * 4.0
    for w_, z, in [(4.2, z0)]:
        ribbon(sb, s_["pts"], 4.4, z0 + 4.2, attrs=dict(rnd=0.3, bh=99.0, wall=1.0), deck=4.2)
sb.build("kafd_skywalks", [sk, sk], city)
rl = MB()
for r in D["rails"]:
    if r["kind"] == "monorail": ribbon(rl, r["pts"], 1.0, 10.5, deck=1.8)
    else: ribbon(rl, r["pts"], 9.6, 11.0, deck=2.2)
    ls = LineString(r["pts"])
    for d in range(10, int(ls.length), 30 if r["kind"] == "monorail" else 36):
        p = ls.interpolate(d); piers.append((p.x, p.y, 9.0 if r["kind"] == "monorail" else 9.0))
rl.build("elevated_rail", [concrete, concrete], city)
pm = MB()
for x, y, z in piers:
    ring = [(x + 1.1 * math.cos(k * math.pi / 4), y + 1.1 * math.sin(k * math.pi / 4)) for k in range(8)]
    prism(pm, ring, 0, max(z - 1.5, 1), 0.5, cap=False)
pm.build("piers", [concrete], city)
log("skywalks/rail/piers")

# =============================================================== instanced assets (trees, cars, roof clutter, lamps)
lib = coll("library", hide=True)
def lib_obj(name, bm, mat, smooth=False):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    if isinstance(mat, list):
        for m in mat: me.materials.append(m)
    else: me.materials.append(mat)
    if smooth: me.shade_smooth()
    o = bpy.data.objects.new(name, me); lib.objects.link(o); return o

trunk_m = simple("palm_trunk", (0.30, 0.22, 0.15), 0.9)
frond = NB("palm_frond"); frond.set("Base Color", frond.mix(frond.noise(3.0), (0.10, 0.20, 0.05), (0.22, 0.28, 0.08)))
frond.set("Roughness", 0.6); frond.set("Subsurface Weight", 0.0); frond_m = frond.m
leaf = NB("tree_leaf"); tcn = leaf.n("ShaderNodeTexCoord")
leaf.set("Base Color", leaf.mix(leaf.noise(1.5, tcn.outputs["Object"], 4), (0.09, 0.19, 0.05), (0.20, 0.30, 0.09))); leaf.set("Roughness", 0.75)
bump = leaf.n("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.6
leaf.link(leaf.noise(4.0, tcn.outputs["Object"], 5), bump.inputs["Height"]); leaf.link(bump.outputs[0], leaf.bsdf.inputs["Normal"])
leaf_m = leaf.m

def palm(name, H, nf=16, seed=0):
    rng = random.Random(seed); bm = bmesh.new()
    lean = Vector((rng.uniform(-0.04, 0.04), rng.uniform(-0.04, 0.04)))
    segs = 8; rings = []
    for i in range(segs + 1):
        t = i / segs; r = 0.32 - 0.12 * t; c = Vector((lean.x * H * t * t, lean.y * H * t * t, H * t))
        rings.append([bm.verts.new(c + Vector((r * math.cos(a), r * math.sin(a), 0))) for a in np.linspace(0, 2 * math.pi, 9)[:-1]])
    for i in range(segs):
        for k in range(8): bm.faces.new([rings[i][k], rings[i][(k + 1) % 8], rings[i + 1][(k + 1) % 8], rings[i + 1][k]])
    top = Vector((lean.x * H, lean.y * H, H))
    fronds = []
    for f in range(nf):
        az = 2 * math.pi * f / nf + rng.uniform(-0.2, 0.2); el = rng.uniform(0.15, 0.75); L = rng.uniform(3.6, 4.8)
        d = Vector((math.cos(az), math.sin(az), 0)); side = Vector((-d.y, d.x, 0))
        prev = None
        for j in range(7):
            t = j / 6; pos = top + d * (L * t * math.cos(el)) + Vector((0, 0, L * t * math.sin(el) - 2.4 * L * 0.25 * t * t))
            w = 0.75 * math.sin(math.pi * min(1, t * 1.15 + 0.05)) + 0.05
            pair = (bm.verts.new(pos + side * w + Vector((0, 0, -0.15 * w))), bm.verts.new(pos - side * w + Vector((0, 0, -0.15 * w))))
            if prev: f_ = bm.faces.new([prev[0], prev[1], pair[1], pair[0]]); f_.material_index = 1
            prev = pair
    return lib_obj(name, bm, [trunk_m, frond_m])

def broadleaf(name, H, R, seed=0):
    rng = random.Random(seed); bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=False, segments=6, radius1=0.25, radius2=0.18, depth=H * 0.6)
    bmesh.ops.translate(bm, vec=(0, 0, H * 0.3), verts=bm.verts)
    for k in range(4):
        r = R * rng.uniform(0.55, 0.8)
        res = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r)
        off = Vector((rng.uniform(-R, R) * 0.45, rng.uniform(-R, R) * 0.45, H * 0.72 + rng.uniform(-0.4, 0.6) * R * 0.5))
        for v in res["verts"]:
            v.co = v.co * Vector((1, 1, 0.8)) + off + v.co.normalized() * rng.uniform(-0.25, 0.25)
        for f in {f for v in res["verts"] for f in v.link_faces}: f.material_index = 1
    return lib_obj(name, bm, [trunk_m, leaf_m], smooth=True)

palms = [palm(f"palm_{i}", h, seed=i) for i, h in enumerate([8, 10, 12, 14])]
trees_ = [broadleaf(f"tree_{i}", h, r, seed=i) for i, (h, r) in enumerate([(6, 3.0), (8, 4.0), (5, 2.6), (9, 4.6)])]

car_cols = [(0.9, 0.9, 0.9), (0.05, 0.05, 0.05), (0.6, 0.6, 0.62), (0.75, 0.72, 0.66), (0.5, 0.05, 0.04), (0.08, 0.12, 0.25), (0.95, 0.95, 0.95)]
cars = []
for i, ccol in enumerate(car_cols):
    paint = simple(f"car_paint_{i}", ccol, 0.25, 0.6); glass = simple("car_glass", (0.02, 0.02, 0.025), 0.05)
    head = simple("headlight", (1, 1, 1), 0.2, emit=(1.0, 0.93, 0.8), estr=0.0); tail = simple("taillight", (0.5, 0, 0), 0.3, emit=(1, 0.05, 0.02), estr=0.0)
    for m_ in (head, tail):
        m_.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 0.0; m_["night_emit"] = 30.0
    bm = bmesh.new(); L, W, Hh = (4.6, 1.85, 1.0) if i % 3 else (5.0, 1.95, 1.25)
    r1 = bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(L, W, Hh), verts=r1["verts"]); bmesh.ops.translate(bm, vec=(0, 0, 0.35 + Hh / 2), verts=r1["verts"])
    r2 = bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(L * 0.55, W * 0.92, 0.55), verts=r2["verts"]); bmesh.ops.translate(bm, vec=(-0.2, 0, 0.35 + Hh + 0.27), verts=r2["verts"])
    for f in {f for v in r2["verts"] for f in v.link_faces}: f.material_index = 1
    for sx, mi in [(L / 2, 2), (-L / 2, 3)]:
        r3 = bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(0.05, W * 0.8, 0.18), verts=r3["verts"])
        bmesh.ops.translate(bm, vec=(sx, 0, 0.35 + Hh * 0.75), verts=r3["verts"])
        for f in {f for v in r3["verts"] for f in v.link_faces}: f.material_index = mi
    cars.append(lib_obj(f"car_{i}", bm, [paint, glass, head, tail]))

tank_m = simple("tank", (0.92, 0.90, 0.85), 0.45); ac_m = simple("ac_unit", (0.70, 0.70, 0.68), 0.5, 0.3)
bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=0.75, radius2=0.75, depth=1.5); bmesh.ops.translate(bm, vec=(0, 0, 0.75), verts=bm.verts)
tank = lib_obj("water_tank", bm, tank_m, smooth=True)
bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(1.1, 0.8, 0.9), verts=bm.verts); bmesh.ops.translate(bm, vec=(0, 0, 0.45), verts=bm.verts)
ac = lib_obj("ac_unit", bm, ac_m)
lamp_head = simple("lamp_head", (1, 1, 1), 0.3, emit=(1.0, 0.78, 0.5), estr=0.0); lamp_head["night_emit"] = 60.0
pole_m = simple("lamp_pole", (0.45, 0.45, 0.46), 0.4, 0.8)
bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.12, radius2=0.08, depth=11); bmesh.ops.translate(bm, vec=(0, 0, 5.5), verts=bm.verts)
r = bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(1.6, 0.5, 0.25), verts=r["verts"]); bmesh.ops.translate(bm, vec=(0, 0, 11), verts=r["verts"])
for f in {f for v in r["verts"] for f in v.link_faces}: f.material_index = 1
lamp = lib_obj("street_lamp", bm, [pole_m, lamp_head])

def scatter(name, pts, objs, rot=None, scale=(0.85, 1.2), collection=None):
    """Point cloud + Geometry Nodes 'Instance on Points' picking from objs by random index."""
    if not pts: return
    me = bpy.data.meshes.new(name + "_pts"); me.from_pydata([p[:3] for p in pts], [], [])
    rng = np.random.default_rng(abs(hash(name)) % 2**32)
    rz = np.array([p[3] if rot else rng.uniform(0, 2 * math.pi) for p in pts], dtype=np.float32)
    a = me.attributes.new("rz", "FLOAT", "POINT"); a.data.foreach_set("value", rz)
    a = me.attributes.new("scl", "FLOAT", "POINT"); a.data.foreach_set("value", rng.uniform(*scale, len(pts)).astype(np.float32))
    a = me.attributes.new("pick", "INT", "POINT"); a.data.foreach_set("value", rng.integers(0, len(objs), len(pts)).astype(np.int32))
    o = bpy.data.objects.new(name, me); (collection or city).objects.link(o)
    sub = bpy.data.collections.new(name + "_src"); lib.children.link(sub)
    for ob in objs: sub.objects.link(ob)
    ng = bpy.data.node_groups.new(name + "_gn", "GeometryNodeTree")
    ng.interface.new_socket(name="Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    ng.interface.new_socket(name="Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    N = ng.nodes; Lk = ng.links
    gi, go = N.new("NodeGroupInput"), N.new("NodeGroupOutput")
    ci = N.new("GeometryNodeCollectionInfo"); ci.inputs["Collection"].default_value = sub
    ci.inputs["Separate Children"].default_value = True; ci.inputs["Reset Children"].default_value = True
    iop = N.new("GeometryNodeInstanceOnPoints")
    def named(nm, dt):
        n = N.new("GeometryNodeInputNamedAttribute"); n.data_type = dt; n.inputs["Name"].default_value = nm; return n.outputs["Attribute"]
    cmb = N.new("ShaderNodeCombineXYZ"); Lk.new(named("rz", "FLOAT"), cmb.inputs[2])
    Lk.new(gi.outputs[0], iop.inputs["Points"]); Lk.new(ci.outputs[0], iop.inputs["Instance"])
    iop.inputs["Pick Instance"].default_value = True; Lk.new(named("pick", "INT"), iop.inputs["Instance Index"])
    Lk.new(cmb.outputs[0], iop.inputs["Rotation"]); Lk.new(named("scl", "FLOAT"), iop.inputs["Scale"])
    Lk.new(iop.outputs[0], go.inputs[0])
    mod = o.modifiers.new("scatter", "NODES"); mod.node_group = ng
    return o

T = D["trees"]
scatter("palms_street", [(x, y, 0.1) for x, y, k in T if k == "palm_street"], palms, scale=(0.85, 1.15))
scatter("palms_park", [(x, y, 0.05) for x, y, k in T if k in ("park_palm", "osm")], palms)
scatter("trees_park", [(x, y, 0.05) for x, y, k in T if k in ("park_tree", "row")], trees_, scale=(0.7, 1.3))
scatter("cars", car_pts, cars, rot=True, scale=(0.97, 1.03))
scatter("lamps", lamp_pts, [lamp], rot=True, scale=(1, 1))
scatter("roof_tanks", roof_pts["tank"], [tank], scale=(0.8, 1.2))
scatter("roof_ac", roof_pts["ac"], [ac], scale=(0.8, 1.3))
log("instances", {k: len(v) for k, v in roof_pts.items()}, "trees", len(T))

# =============================================================== markers for camera framing
def marker(name, x, y, z=0):
    e = bpy.data.objects.new(name, None); e.location = (x, y, z); sc.collection.objects.link(e)
for k, c in hc.items(): marker(f"pt_{k}", c.x, c.y)
from shapely.geometry import Polygon as SP
ksp = SP(D["ksp"]).centroid; marker("pt_ksp", ksp.x, ksp.y)
kafd = SP(D["kafd"]).centroid; marker("pt_kafd", kafd.x, kafd.y)
dc = [b for b in D["buildings"] if b["name"] == "Digital City"]
if dc: c = dc[0]["poly"].centroid; marker("pt_dc", c.x, c.y)
rac = [b for b in D["buildings"] if b["name"] == "Royal Arts Complex"]
if rac: c = rac[0]["poly"].centroid; marker("pt_rac", c.x, c.y)

sc["provenance"] = "OSM (ODbL) + Microsoft Global ML Building Footprints (ODbL); heights mostly inferred; textures/HDRIs Poly Haven (CC0)"
bpy.ops.wm.save_as_mainfile(filepath=OUT, compress=False)
log("saved", OUT)
