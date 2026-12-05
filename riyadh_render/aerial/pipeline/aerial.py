"""Riyadh aerial: one camera, staged looks (after the gizmo-labs Rome workflow), Blender 5.x / Cycles CPU.
usage: python aerial.py <riyadh.blend> <config.json> <geo_dir> <canopy.pkl> <assets_dir> <stage> <camera> <out.png> <W> <H> <spp>
stages: lines | grey | flat | map | final | ground
Adds to the procedural city: SRTM terrain under everything, three-tier satellite ground, satellite-projected low roofs,
satellite-detected trees, measured sun (el 33, az 164), HDRI sky visible to camera only, shader bevels, camera-only haze."""
import bpy, bmesh, json, math, pickle, sys, time
import numpy as np
from mathutils import Vector

BLEND, CFGP, GEO, CANOPY, ASSETS, STAGE, CAMN, OUT, W, H, SPP = sys.argv[-11:]
W, H, SPP = int(W), int(H), int(SPP)
T0 = time.time()
def log(*a): print(f"[{time.time()-T0:6.1f}s]", *a, flush=True)
CFG = json.load(open(CFGP))
SUN_EL, SUN_AZ = 33.0, 164.0          # measured from the Kingdom Centre shadow in the imagery
bpy.ops.wm.open_mainfile(filepath=BLEND)
sc = bpy.context.scene
city = bpy.data.collections["city"]

# ------------------------------------------------------------------ terrain (SRTM via terrarium), smoothed to bare-earth-ish
def blur(a, sig):
    r = int(3 * sig); k = np.exp(-0.5 * (np.arange(-r, r + 1) / sig) ** 2); k /= k.sum()
    a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, r, mode="edge"), k, "valid"), 0, a)
    return np.apply_along_axis(lambda v: np.convolve(np.pad(v, r, mode="edge"), k, "valid"), 1, a)
DEMS = []
for L in CFG["dem"]["layers"]:
    a = np.load(f"{GEO}/dem_{L['name']}.npy").astype(np.float64)
    a = blur(a, 3.0 if L["name"] == "city" else 1.0)   # 60 m sigma in the city removes building bumps (SRTM is a surface model)
    DEMS.append((L["rect_m"], L["res_m"], a))
def dem(x, y):
    """bilinear terrain height (m a.s.l.) at local x,y arrays; finest layer that contains the point wins"""
    x = np.asarray(x, float); y = np.asarray(y, float); out = np.full(x.shape, np.nan)
    for (x0, y0, x1, y1), res, a in DEMS:
        inside = np.isnan(out) & (x >= x0) & (x <= x1) & (y >= y0) & (y <= y1)
        if not inside.any(): continue
        c = (x[inside] - x0) / res - 0.5; r = (y1 - y[inside]) / res - 0.5
        c0 = np.clip(np.floor(c).astype(int), 0, a.shape[1] - 2); r0 = np.clip(np.floor(r).astype(int), 0, a.shape[0] - 2)
        fc = np.clip(c - c0, 0, 1); fr = np.clip(r - r0, 0, 1)
        out[inside] = (a[r0, c0] * (1 - fc) * (1 - fr) + a[r0, c0 + 1] * fc * (1 - fr) + a[r0 + 1, c0] * (1 - fc) * fr + a[r0 + 1, c0 + 1] * fc * fr)
    out[np.isnan(out)] = DEMS[-1][2].mean()
    return out
ZREF = float(dem(np.array([-1070.0]), np.array([-2074.0]))[0])   # ground at Kingdom Centre = z 0
log("ZREF (KC ground, m a.s.l.)", round(ZREF, 1))
def dz(x, y): return dem(x, y) - ZREF

# ------------------------------------------------------------------ drape the existing city on the terrain
def displace(o):
    me = o.data; n = len(me.vertices)
    if n == 0: return
    co = np.empty(n * 3, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
    mw = np.array(o.matrix_world)
    wx = co[:, 0] * mw[0, 0] + co[:, 1] * mw[0, 1] + co[:, 2] * mw[0, 2] + mw[0, 3]
    wy = co[:, 0] * mw[1, 0] + co[:, 1] * mw[1, 1] + co[:, 2] * mw[1, 2] + mw[1, 3]
    co[:, 2] += dz(wx, wy).astype(np.float32) / max(o.scale.z, 1e-6)
    me.vertices.foreach_set("co", co.ravel()); me.update()

# ---- roofs of low buildings get the satellite photo (aligned to < ~2 m below 45 m; tall roofs lean too far)
ROOF_MAX = 45.0
def split_roofs(o, mat):
    me = o.data; bm = bmesh.new(); bm.from_mesh(me); bm.normal_update()
    idx = len(me.materials); me.materials.append(mat); k = 0
    for f in bm.faces:
        if f.normal.z > 0.7 and f.calc_center_median().z < ROOF_MAX: f.material_index = idx; k += 1
    bm.to_mesh(me); bm.free(); return k

# ------------------------------------------------------------------ satellite imagery layers
LAY = {L["name"]: L for L in CFG["imagery"]["layers"]}
ALB = float(CFG.get("albedo_gain", 0.55))
IMG = {}
for n in ("sharp", "mid", "coarse"):
    im = bpy.data.images.load(f"{GEO}/{n}.jpg"); im.colorspace_settings.name = "sRGB"; IMG[n] = im

def sat_material(name, layers, rough=0.85):
    """Principled with base colour sampled from imagery by WORLD XY (finest layer that contains the point)."""
    m = bpy.data.materials.new(name); nt = m.node_tree; N, Lk = nt.nodes, nt.links
    bsdf = N["Principled BSDF"]; bsdf.inputs["Roughness"].default_value = rough
    geo = N.new("ShaderNodeNewGeometry"); sep = N.new("ShaderNodeSeparateXYZ"); Lk.new(geo.outputs["Position"], sep.inputs[0])
    col = None
    for ln in reversed(layers):                     # coarse first, finer layers mixed on top
        x0, y0, x1, y1 = LAY[ln]["rect_m"]
        def lin(src, a, b):
            mm = N.new("ShaderNodeMapRange"); mm.clamp = False; Lk.new(src, mm.inputs["Value"])
            mm.inputs["From Min"].default_value, mm.inputs["From Max"].default_value = a, b; return mm.outputs[0]
        u, v = lin(sep.outputs[0], x0, x1), lin(sep.outputs[1], y0, y1)
        cmb = N.new("ShaderNodeCombineXYZ"); Lk.new(u, cmb.inputs[0]); Lk.new(v, cmb.inputs[1])
        tex = N.new("ShaderNodeTexImage"); tex.image = IMG[ln]; tex.extension = "EXTEND"; tex.interpolation = "Cubic" if ln == "sharp" else "Linear"
        Lk.new(cmb.outputs[0], tex.inputs[0])
        if col is None: col = tex.outputs["Color"]; continue
        # inside mask = (0<u<1)*(0<v<1)
        def inr(s):
            c1 = N.new("ShaderNodeMath"); c1.operation = "GREATER_THAN"; Lk.new(s, c1.inputs[0]); c1.inputs[1].default_value = 0.0005
            c2 = N.new("ShaderNodeMath"); c2.operation = "LESS_THAN"; Lk.new(s, c2.inputs[0]); c2.inputs[1].default_value = 0.9995
            mul = N.new("ShaderNodeMath"); mul.operation = "MULTIPLY"; Lk.new(c1.outputs[0], mul.inputs[0]); Lk.new(c2.outputs[0], mul.inputs[1]); return mul.outputs[0]
        msk = N.new("ShaderNodeMath"); msk.operation = "MULTIPLY"; Lk.new(inr(u), msk.inputs[0]); Lk.new(inr(v), msk.inputs[1])
        mix = N.new("ShaderNodeMix"); mix.data_type = "RGBA"
        Lk.new(msk.outputs[0], mix.inputs["Factor"]); Lk.new(col, mix.inputs[6]); Lk.new(tex.outputs["Color"], mix.inputs[7]); col = mix.outputs[2]
    # imagery is display-referred (already lit + tone-mapped); scale to plausible albedo before re-lighting it
    gain = N.new("ShaderNodeMix"); gain.data_type = "RGBA"; gain.blend_type = "MULTIPLY"; gain.inputs["Factor"].default_value = 1.0
    Lk.new(col, gain.inputs[6]); gain.inputs[7].default_value = (ALB, ALB, ALB, 1)
    Lk.new(gain.outputs[2], bsdf.inputs["Base Color"])
    if CFG.get("debug_emit"):
        em = N.new("ShaderNodeEmission"); Lk.new(col, em.inputs[0]); Lk.new(em.outputs[0], N["Material Output"].inputs["Surface"])
    return m

def simple(name, rgb, rough=0.8, emit=None):
    m = bpy.data.materials.new(name); b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1); b.inputs["Roughness"].default_value = rough
    if emit: b.inputs["Emission Color"].default_value = (*emit, 1); b.inputs["Emission Strength"].default_value = 1.0
    return m

# ------------------------------------------------------------------ terrain meshes (nested grids with holes)
def grid(name, rect, step, hole=None, zoff=0.0, mat=None):
    x0, y0, x1, y1 = rect; nx, ny = int(round((x1 - x0) / step)), int(round((y1 - y0) / step))
    xs = np.linspace(x0, x1, nx + 1); ys = np.linspace(y0, y1, ny + 1); X, Y = np.meshgrid(xs, ys)
    Z = dz(X.ravel(), Y.ravel()) + zoff
    verts = np.column_stack([X.ravel(), Y.ravel(), Z])
    ii, jj = np.meshgrid(np.arange(nx), np.arange(ny)); ii, jj = ii.ravel(), jj.ravel()
    a = jj * (nx + 1) + ii; quads = np.column_stack([a, a + 1, a + nx + 2, a + nx + 1])
    if hole:
        hx0, hy0, hx1, hy1 = hole
        cx0, cx1 = xs[ii], xs[ii + 1]; cy0, cy1 = ys[jj], ys[jj + 1]
        keep = ~((cx0 >= hx0) & (cx1 <= hx1) & (cy0 >= hy0) & (cy1 <= hy1))
        quads = quads[keep]
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(verts)); me.vertices.foreach_set("co", verts.astype(np.float32).ravel())
    me.loops.add(len(quads) * 4); me.loops.foreach_set("vertex_index", quads.astype(np.int32).ravel())
    me.polygons.add(len(quads)); me.polygons.foreach_set("loop_start", np.arange(0, len(quads) * 4, 4, dtype=np.int32))
    me.update(); me.validate()
    if mat: me.materials.append(mat)
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o

sharp_r, mid_r, coarse_r = LAY["sharp"]["rect_m"], LAY["mid"]["rect_m"], LAY["coarse"]["rect_m"]
TERRAIN = [grid("terrain_sharp", sharp_r, 20, zoff=0.15), grid("terrain_mid", mid_r, 40, hole=sharp_r),
           grid("terrain_coarse", coarse_r, 500, hole=mid_r, zoff=-0.8)]
log("terrain faces", sum(len(o.data.polygons) for o in TERRAIN))

# ------------------------------------------------------------------ satellite trees replace rule-based vegetation
CAN = pickle.load(open(CANOPY, "rb"))
rng = np.random.default_rng(164)
pts = np.array([(x, y, f) for x, y, f in CAN["sharp"] + CAN["mid"]], float)
is_palm = rng.random(len(pts)) < 0.65       # assumption: RGB cannot separate palms from broadleaf; Riyadh streets are palm-dominated
def set_points(objname, P, scale):
    o = bpy.data.objects[objname]; me = o.data
    me.clear_geometry() if hasattr(me, "clear_geometry") else None
    me2 = bpy.data.meshes.new(objname + "_sat")
    z = dz(P[:, 0], P[:, 1]) if len(P) else np.zeros(0)
    me2.vertices.add(len(P)); me2.vertices.foreach_set("co", np.column_stack([P[:, 0], P[:, 1], z]).astype(np.float32).ravel())
    for nm, typ, val in (("rz", "FLOAT", rng.uniform(0, 2 * math.pi, len(P))), ("scl", "FLOAT", rng.uniform(*scale, len(P))),
                         ("pick", "INT", rng.integers(0, 4, len(P)))):
        a = me2.attributes.new(nm, typ, "POINT"); a.data.foreach_set("value", val.astype(np.int32 if typ == "INT" else np.float32))
    o.data = me2
set_points("palms_park", pts[is_palm], (0.8, 1.15))
set_points("trees_park", pts[~is_palm], (0.7, 1.2))
set_points("palms_street", np.zeros((0, 3)), (1, 1))
log("trees from imagery:", int(is_palm.sum()), "palms +", int((~is_palm).sum()), "broadleaf")

# ------------------------------------------------------------------ drape everything else
for o in list(city.objects):
    if o.type == "MESH" and o.name not in ("palms_park", "trees_park", "palms_street"): displace(o)
for o in city.objects:
    if o.name.startswith("hero_"):
        pass  # heroes are displaced per-vertex too (smooth DEM -> rigid shift within < 0.5 m)
# hide what the photo already shows (or contradicts): procedural ground, land-use areas, roads, cars
PHOTO_HIDES = ["ground", "area_grass", "area_grass_park", "area_water", "area_pitch", "area_parking", "area_dirt", "area_urban", "roads", "paths", "cars"]

# ------------------------------------------------------------------ stage materials
CLAY = simple("clay", (0.72, 0.72, 0.72), 0.7)
def hide(names, flag=True):
    for n in names:
        o = bpy.data.objects.get(n)
        if o: o.hide_render = flag
def all_city_meshes(): return [o for o in city.objects if o.type == "MESH"]

if STAGE in ("map", "final", "ground"):
    hide(PHOTO_HIDES)
    gmat = sat_material("ground_sat", ["sharp", "mid", "coarse"])
    for o in TERRAIN: o.data.materials.append(gmat)
else:
    hide(["ground"])  # the flat procedural slab is replaced by terrain everywhere
    base = {"lines": (0.012, 0.014, 0.02), "grey": (0.72, 0.72, 0.72), "flat": (0.80, 0.70, 0.55)}[STAGE]
    tm = simple("terrain_" + STAGE, base, 0.9)
    for o in TERRAIN: o.data.materials.append(tm)

if STAGE == "final":
    roof = sat_material("roof_sat", ["sharp", "mid"], rough=0.75)
    k = sum(split_roofs(o, roof) for o in city.objects if o.name.startswith("bld_"))
    log("roof faces projected from imagery:", k)
    # bevels in the shader (no modifiers on ~2M faces): Bevel -> (Bump.Normal | BSDF.Normal)
    nb = 0
    for m in bpy.data.materials:
        if not m.name.startswith(("fac_", "dome")) or not m.node_tree: continue
        nt = m.node_tree; b = next((n for n in nt.nodes if n.bl_idname == "ShaderNodeBsdfPrincipled"), None)
        if b is None: continue
        bev = nt.nodes.new("ShaderNodeBevel"); bev.samples = 4; bev.inputs["Radius"].default_value = 0.18
        tgt = b.inputs["Normal"]
        if tgt.is_linked and tgt.links[0].from_node.bl_idname == "ShaderNodeBump":
            tgt = tgt.links[0].from_node.inputs["Normal"]
        if not tgt.is_linked: nt.links.new(bev.outputs[0], tgt); nb += 1
    log("bevel nodes", nb)
    for m in bpy.data.materials:
        for n in (m.node_tree.nodes if m.node_tree else []):
            if n.name == "NIGHT": n.outputs[0].default_value = 0.0
        if "night_emit" in m: m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 0.0

elif STAGE == "map":
    sc.view_layers[0].material_override = None
    white = simple("map_white", (0.86, 0.85, 0.82), 0.6); green = simple("map_tree", (0.10, 0.22, 0.07), 0.8)
    for o in all_city_meshes():
        for i in range(len(o.material_slots)): o.material_slots[i].link = "OBJECT"; o.material_slots[i].material = white
    for o in bpy.data.collections["library"].all_objects:
        if o.type == "MESH":
            for s in o.material_slots: s.link = "OBJECT"; s.material = green if o.name.startswith(("palm", "tree")) else white

elif STAGE == "grey":
    sc.view_layers[0].material_override = CLAY

elif STAGE == "flat":
    FL = {"bld": (0.88, 0.80, 0.66), "hero": (0.60, 0.72, 0.82), "road": (0.20, 0.20, 0.21), "grass": (0.18, 0.45, 0.10),
          "water": (0.10, 0.38, 0.75), "pitch": (0.15, 0.50, 0.12), "parking": (0.42, 0.42, 0.42), "dirt": (0.70, 0.55, 0.38),
          "urban": (0.78, 0.70, 0.58), "tree": (0.12, 0.40, 0.10), "misc": (0.75, 0.75, 0.75)}
    M = {k: simple("flat_" + k, v, 0.9) for k, v in FL.items()}
    def key(n):
        if n.startswith("bld_") or n == "mosque_domes": return "bld"
        if n.startswith("hero_") or n == "kafd_skywalks": return "hero"
        if n in ("roads", "paths"): return "road"
        if n.startswith("area_"): return {"grass_park": "grass"}.get(n[5:], n[5:]) if n[5:] in FL or n[5:] == "grass_park" else "misc"
        return "misc"
    for o in all_city_meshes():
        for s in o.material_slots: s.link = "OBJECT"; s.material = M[key(o.name)]
    hide(["cars"])
    for o in bpy.data.collections["library"].all_objects:
        if o.type == "MESH":
            for s in o.material_slots: s.link = "OBJECT"; s.material = M["tree"] if o.name.startswith(("palm", "tree")) else M["misc"]

elif STAGE == "lines":
    # building footprints as glowing outlines on dark terrain; roads as faint ribbons; nothing else
    cyan = simple("line_cyan", (0, 0, 0), 1.0, emit=(0.25, 0.85, 1.0)); roadm = simple("line_road", (0, 0, 0), 1.0, emit=(0.10, 0.11, 0.13))
    bm_all = bmesh.new()
    for o in city.objects:
        if not o.name.startswith(("bld_", "hero_pif", "hero_kingdom", "hero_faisaliyah")): continue
        bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update()
        roofs = [f for f in bm.faces if f.normal.z > 0.7]
        for f in roofs:
            vs = [bm_all.verts.new((v.co.x, v.co.y, 0)) for v in f.verts]
            try: bm_all.faces.new(vs)
            except ValueError: pass
        bm.free()
    me = bpy.data.meshes.new("footprints"); bm_all.to_mesh(me); bm_all.free()
    fo = bpy.data.objects.new("footprints", me); sc.collection.objects.link(fo); displace(fo)
    for v in me.vertices: v.co.z += 0.6
    wm = fo.modifiers.new("wire", "WIREFRAME"); wm.thickness = 1.4; wm.use_replace = True; wm.use_boundary = True
    me.materials.append(cyan)
    for o in city.objects: o.hide_render = o.name not in ("roads",)
    rd = bpy.data.objects["roads"]
    for s in rd.material_slots: s.link = "OBJECT"; s.material = roadm

if STAGE == "ground":
    for o in city.objects: o.hide_render = True

# ------------------------------------------------------------------ light: measured sun + physical sky; HDRI for camera rays only
sun = bpy.data.lights.new("sun", "SUN"); so = bpy.data.objects.new("sun", sun); sc.collection.objects.link(so)
td = Vector((math.sin(math.radians(SUN_AZ)) * math.cos(math.radians(SUN_EL)), math.cos(math.radians(SUN_AZ)) * math.cos(math.radians(SUN_EL)), math.sin(math.radians(SUN_EL))))
so.rotation_euler = (-td).to_track_quat("-Z", "Y").to_euler()
sun.energy = float(CFG.get("sun_energy", 3.6)); sun.color = (1.0, 0.93, 0.84); sun.angle = math.radians(0.53)
w = bpy.data.worlds.new("sky"); sc.world = w; nt = w.node_tree; N, Lk = nt.nodes, nt.links
bg = N["Background"]
if STAGE == "lines":
    bg.inputs["Color"].default_value = (0.0, 0.0, 0.0, 1); sun.energy = 0.0
elif STAGE == "grey":
    bg.inputs["Color"].default_value = (0.85, 0.88, 0.95, 1); bg.inputs["Strength"].default_value = 0.9
else:
    sky = N.new("ShaderNodeTexSky"); sky.sky_type = "MULTIPLE_SCATTERING"; sky.sun_disc = False
    sky.sun_elevation = math.radians(SUN_EL); sky.sun_rotation = math.radians(SUN_AZ); sky.altitude = 600.0
    if hasattr(sky, "aerosol_density"): sky.aerosol_density = 3.0    # desert dust
    # HDRI (Poly Haven, kloofendal partly cloudy) for camera rays, rotated so its sun sits at our azimuth
    img = bpy.data.images.load(f"{ASSETS}/kloofendal_48d_partly_cloudy_puresky_2k.hdr")
    small = img.copy(); small.scale(256, 128)
    px = np.array(small.pixels[:], np.float32).reshape(128, 256, 4); lum = px[64:, :, :3] @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    vy, ux = np.unravel_index(np.argmax(lum), lum.shape); u = (ux + 0.5) / 256
    a = (u - 0.5) * 2 * math.pi; d0 = Vector((-math.cos(a), math.sin(a), 0))
    theta = math.atan2(d0.y, d0.x) - math.atan2(td.y, td.x)
    env = N.new("ShaderNodeTexEnvironment"); env.image = img
    tc = N.new("ShaderNodeTexCoord"); mp = N.new("ShaderNodeMapping"); mp.inputs["Rotation"].default_value = (0, 0, theta)
    Lk.new(tc.outputs["Generated"], mp.inputs[0]); Lk.new(mp.outputs[0], env.inputs[0])
    bg_sky = N.new("ShaderNodeBackground"); Lk.new(sky.outputs[0], bg_sky.inputs[0]); bg_sky.inputs["Strength"].default_value = float(CFG.get("sky_strength", 0.35))
    bg_cam = N.new("ShaderNodeBackground"); Lk.new(env.outputs[0], bg_cam.inputs[0]); bg_cam.inputs["Strength"].default_value = 0.9
    lp = N.new("ShaderNodeLightPath"); mix = N.new("ShaderNodeMixShader")
    Lk.new(lp.outputs["Is Camera Ray"], mix.inputs[0]); Lk.new(bg_sky.outputs[0], mix.inputs[1]); Lk.new(bg_cam.outputs[0], mix.inputs[2])
    Lk.new(mix.outputs[0], N["World Output"].inputs["Surface"])
    log("HDRI rotation", round(math.degrees(theta), 1))
    # aerial perspective: camera-only analytic haze (absorption sigma + emission sigma*C), T(10 km) ~ 0.6
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(150000, 150000, 4000), verts=bm.verts); bmesh.ops.translate(bm, vec=(0, 0, 1500), verts=bm.verts)
    me = bpy.data.meshes.new("haze"); bm.to_mesh(me); bm.free()
    hz = bpy.data.materials.new("haze"); hn = hz.node_tree; hn.nodes.remove(hn.nodes["Principled BSDF"])
    SIG = float(CFG.get("haze_sigma", 3.0e-5))
    ab = hn.nodes.new("ShaderNodeVolumeAbsorption"); ab.inputs["Color"].default_value = (0, 0, 0, 1); ab.inputs["Density"].default_value = SIG
    em = hn.nodes.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (0.86, 0.84, 0.80, 1); em.inputs["Strength"].default_value = SIG * float(CFG.get("haze_gain", 0.8))
    ad = hn.nodes.new("ShaderNodeAddShader"); hn.links.new(ab.outputs[0], ad.inputs[0]); hn.links.new(em.outputs[0], ad.inputs[1])
    hn.links.new(ad.outputs[0], hn.nodes["Material Output"].inputs["Volume"])
    me.materials.append(hz); ho = bpy.data.objects.new("haze", me); sc.collection.objects.link(ho)
    ho.visible_shadow = ho.visible_diffuse = ho.visible_glossy = ho.visible_transmission = False

# ------------------------------------------------------------------ named camera
C = CFG["cameras"][CAMN]
cam = bpy.data.cameras.new("cam"); cam.lens = C["lens"]; cam.sensor_width = 36; cam.clip_start = 5; cam.clip_end = 200000
co = bpy.data.objects.new("cam", cam); sc.collection.objects.link(co); sc.camera = co
co.location = Vector(C["loc"]); tg = Vector(C["target"])
co.rotation_euler = (tg - co.location).to_track_quat("-Z", "Y").to_euler()

# ------------------------------------------------------------------ render
r = sc.render; r.engine = "CYCLES"; r.resolution_x, r.resolution_y, r.resolution_percentage = W, H, 100
r.image_settings.file_format = "PNG"; r.image_settings.color_depth = "8"
cy = sc.cycles; cy.device = "CPU"; cy.samples = SPP; cy.use_adaptive_sampling = True; cy.adaptive_threshold = 0.02
cy.use_denoising = True; cy.denoiser = "OPENIMAGEDENOISE"; cy.max_bounces = 4; cy.diffuse_bounces = 2; cy.glossy_bounces = 2
cy.transmission_bounces = 2; cy.volume_bounces = 0; cy.caustics_reflective = cy.caustics_refractive = False
cy.sample_clamp_indirect = 8.0; cy.blur_glossy = 1.0
sc.view_settings.view_transform = CFG.get("view", "AgX")
if sc.view_settings.view_transform == "AgX": sc.view_settings.look = CFG.get("look", "AgX - Medium High Contrast") if STAGE in ("final", "map", "ground") else "None"
sc.view_settings.exposure = float(CFG.get("exposure", -0.3)) if STAGE in ("final", "map", "ground") else {"flat": 0.0, "grey": -0.2, "lines": 0.0}[STAGE]
r.filepath = OUT
log("rendering", STAGE, CAMN, W, H, SPP)
t = time.time(); bpy.ops.render.render(write_still=True)
log(f"RENDER_TIME {STAGE} {time.time()-t:.1f}s -> {OUT}")
