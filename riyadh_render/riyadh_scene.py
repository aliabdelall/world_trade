"""Procedural Riyadh skyline (Kingdom Centre + Al Faisaliyah + Olaya fabric), Cycles CPU.
Usage: python riyadh.py <mode> <out>   mode = still | anim
Dimensions are approximate (public figures: Kingdom Centre 302 m, Al Faisaliyah 267 m)."""
import bpy, bmesh, math, random, sys, time
from mathutils import Vector

mode, out = sys.argv[-2], sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
random.seed(7)

# ---------------------------------------------------------------- materials
def principled(name, color, metal=0.0, rough=0.5, emit=None, estr=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = estr
    return m, b

def facade(name, glass, frame, floor_h=4.2, mullion=1.6, lit=0.0):
    """Curtain wall: reflective glass panels with floor slabs + mullions from object coords."""
    m, b = principled(name, glass, metal=0.85, rough=0.06)
    nt, L = m.node_tree, m.node_tree.links
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], sep.inputs[0])
    def band(src, period, width):
        md = nt.nodes.new("ShaderNodeMath"); md.operation = "PINGPONG"
        md.inputs[1].default_value = period / 2
        L.new(src, md.inputs[0])
        lt = nt.nodes.new("ShaderNodeMath"); lt.operation = "LESS_THAN"
        lt.inputs[1].default_value = width
        L.new(md.outputs[0], lt.inputs[0]); return lt.outputs[0]
    add = nt.nodes.new("ShaderNodeMath"); add.operation = "ADD"
    xy = nt.nodes.new("ShaderNodeMath"); xy.operation = "ADD"
    L.new(sep.outputs[0], xy.inputs[0]); L.new(sep.outputs[1], xy.inputs[1])
    L.new(band(sep.outputs[2], floor_h, 0.45), add.inputs[0])
    L.new(band(xy.outputs[0], mullion, 0.12), add.inputs[1])
    cl = nt.nodes.new("ShaderNodeClamp"); L.new(add.outputs[0], cl.inputs[0])
    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"
    mix.inputs["A"].default_value = (*glass, 1); mix.inputs["B"].default_value = (*frame, 1)
    L.new(cl.outputs[0], mix.inputs["Factor"]); L.new(mix.outputs["Result"], b.inputs["Base Color"])
    rmix = nt.nodes.new("ShaderNodeMapRange")
    rmix.inputs["To Min"].default_value = 0.05; rmix.inputs["To Max"].default_value = 0.45
    L.new(cl.outputs[0], rmix.inputs["Value"]); L.new(rmix.outputs[0], b.inputs["Roughness"])
    if lit > 0:  # random lit office windows for dusk
        vn = nt.nodes.new("ShaderNodeTexVoronoi"); vn.inputs["Scale"].default_value = 0.35
        L.new(tc.outputs["Object"], vn.inputs["Vector"])
        gt = nt.nodes.new("ShaderNodeMath"); gt.operation = "GREATER_THAN"; gt.inputs[1].default_value = 0.55
        L.new(vn.outputs["Distance"], gt.inputs[0])
        inv = nt.nodes.new("ShaderNodeMath"); inv.operation = "SUBTRACT"
        inv.inputs[0].default_value = 1; L.new(cl.outputs[0], inv.inputs[1])
        mul = nt.nodes.new("ShaderNodeMath"); mul.operation = "MULTIPLY"
        L.new(gt.outputs[0], mul.inputs[0]); L.new(inv.outputs[0], mul.inputs[1])
        ms = nt.nodes.new("ShaderNodeMath"); ms.operation = "MULTIPLY"; ms.inputs[1].default_value = lit
        L.new(mul.outputs[0], ms.inputs[0])
        b.inputs["Emission Color"].default_value = (1.0, 0.72, 0.42, 1)
        L.new(ms.outputs[0], b.inputs["Emission Strength"])
    return m

KC_GLASS = facade("kc_glass", (0.42, 0.50, 0.58), (0.62, 0.64, 0.66), lit=0)
AF_GLASS = facade("af_glass", (0.30, 0.42, 0.48), (0.55, 0.52, 0.46), floor_h=3.8, mullion=2.4, lit=0)
GOLD, _ = principled("gold_globe", (0.95, 0.72, 0.38), metal=1.0, rough=0.12, emit=(1, .75, .4), estr=0.6)
ALU, _ = principled("alu", (0.75, 0.75, 0.74), metal=1.0, rough=0.3)
SAND, _ = principled("sand", (0.62, 0.50, 0.36), rough=0.9)
ROAD, _ = principled("asphalt", (0.05, 0.05, 0.055), rough=0.7)
BLOCKS = [principled(f"stone{i}", c, rough=0.75)[0] for i, c in enumerate(
    [(0.46, 0.38, 0.28), (0.52, 0.45, 0.35), (0.40, 0.33, 0.25), (0.58, 0.54, 0.47)])]
MID = [facade(f"mid{i}", g, f, lit=0) for i, (g, f) in enumerate(
    [((0.25, 0.32, 0.36), (0.7, 0.66, 0.6)), ((0.38, 0.36, 0.32), (0.8, 0.75, 0.66))])]

def obj_from_bm(name, bm, mat):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    me.materials.append(mat); return o

def boolean(target, cutter, op="DIFFERENCE"):
    md = target.modifiers.new("b", "BOOLEAN"); md.operation = op; md.object = cutter; md.solver = "EXACT"
    bpy.context.view_layer.objects.active = target
    bpy.ops.object.modifier_apply(modifier="b")
    bpy.data.objects.remove(cutter)

# ------------------------------------------------- Kingdom Centre (approx.)
def kingdom_centre(x, y):
    bm = bmesh.new()
    bmesh.ops.create_circle(bm, cap_ends=True, segments=96, radius=1)
    bmesh.ops.scale(bm, vec=(41, 26, 1), verts=bm.verts)
    f = [f for f in bm.faces][0]
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0, 0, 302), verts=[v for v in r["geom"] if isinstance(v, bmesh.types.BMVert)])
    tower = obj_from_bm("kingdom_centre", bm, KC_GLASS)
    # parabolic opening through the short axis
    prof = [(32 * math.sqrt(t), 182 + 125 * t) for t in [i / 40 for i in range(41)]]
    pts = [(-x_, z) for x_, z in reversed(prof)] + prof[1:]
    bm = bmesh.new()
    vs = [bm.verts.new((px, -40, pz)) for px, pz in pts]
    face = bm.faces.new(vs)
    r = bmesh.ops.extrude_face_region(bm, geom=[face])
    bmesh.ops.translate(bm, vec=(0, 80, 0), verts=[v for v in r["geom"] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    cut = obj_from_bm("kc_cut", bm, ALU)
    boolean(tower, cut)
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(70, 9, 7), verts=bm.verts); bmesh.ops.translate(bm, vec=(0, 0, 291), verts=bm.verts)
    obj_from_bm("kc_skybridge", bm, ALU)
    # podium wings
    for sx in (-1, 1):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        bmesh.ops.scale(bm, vec=(120, 70, 28), verts=bm.verts)
        bmesh.ops.translate(bm, vec=(sx * 95, 0, 14), verts=bm.verts)
        obj_from_bm("kc_podium", bm, BLOCKS[3])
    for o in [o for o in sc.objects if o.name.startswith("kc") or o.name == "kingdom_centre"]:
        o.location += Vector((x, y, 0))

# ------------------------------------------------- Al Faisaliyah (approx.)
def faisaliyah(x, y):
    H, B = 248, 54
    def pyramid(name, base, h, z0, mat):
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=4, radius1=base / math.sqrt(2), radius2=0.01, depth=h)
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=__import__("mathutils").Matrix.Rotation(math.pi / 4, 3, "Z"), verts=bm.verts)
        bmesh.ops.translate(bm, vec=(0, 0, z0 + h / 2), verts=bm.verts)
        return obj_from_bm(name, bm, mat)
    body = pyramid("af_body", B - 6, H - 12, 0, AF_GLASS)
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(80, 80, 34), verts=bm.verts); bmesh.ops.translate(bm, vec=(0, 0, 200), verts=bm.verts)
    boolean(body, obj_from_bm("af_cut", bm, ALU))
    # four corner legs converging to the spire
    for cx, cy in [(1, 1), (1, -1), (-1, 1), (-1, -1)]:
        a = Vector((cx * B / 2, cy * B / 2, 0)); b = Vector((0, 0, H))
        d = b - a
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        bmesh.ops.scale(bm, vec=(3.2, 3.2, d.length), verts=bm.verts)
        o = obj_from_bm("af_leg", bm, ALU)
        o.rotation_mode = "QUATERNION"; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d)
        o.location = (a + b) / 2
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=64, v_segments=32, radius=12.5)
    bmesh.ops.translate(bm, vec=(0, 0, 200), verts=bm.verts)
    s = obj_from_bm("af_globe", bm, GOLD)
    for p in s.data.polygons: p.use_smooth = True
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=1.2, radius2=0.05, depth=30)
    bmesh.ops.translate(bm, vec=(0, 0, H + 12), verts=bm.verts)
    obj_from_bm("af_spire", bm, ALU)
    for o in [o for o in sc.objects if o.name.startswith("af_")]:
        o.location += Vector((x, y, 0))

KC = Vector((0, 0, 0)); AF = Vector((900, -2600, 0))  # compressed along Olaya St.
kingdom_centre(*KC.xy); faisaliyah(*AF.xy)

# ------------------------------------------------- city fabric (Olaya-ish grid, rotated 25°)
bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=9000)
obj_from_bm("ground", bm, SAND)
rot = math.radians(25)
def R(u, v): return (u * math.cos(rot) - v * math.sin(rot), u * math.sin(rot) + v * math.cos(rot))
blk = bmesh.new(); roads = bmesh.new()
mids = {0: bmesh.new(), 1: bmesh.new()}
for i in range(-28, 29):
    for j in range(-40, 22):
        u, v = i * 120, j * 120
        cx, cy = R(u, v)
        if (Vector((cx, cy)) - KC.xy).length < 190 or (Vector((cx, cy)) - AF.xy).length < 110:
            continue
        dist = min((Vector((cx, cy)) - KC.xy).length, (Vector((cx, cy)) - AF.xy).length)
        olaya = abs(u) < 260  # tall strip along the main road
        for k in range(random.randint(1, 3)):
            w, d = random.uniform(25, 55), random.uniform(25, 55)
            if olaya and random.random() < 0.35:
                h, tgt = random.uniform(40, 110), mids[random.randint(0, 1)]
            else:
                h, tgt = random.choice([8, 10, 12, 15, 18, 24]) + random.uniform(0, 6), blk
            ox, oy = R(random.uniform(-25, 25), random.uniform(-25, 25))
            r = bmesh.ops.create_cube(tgt, size=1)
            vs = r["verts"]
            bmesh.ops.scale(tgt, vec=(w, d, h), verts=vs)
            bmesh.ops.rotate(tgt, cent=(0, 0, 0), matrix=__import__("mathutils").Matrix.Rotation(rot, 3, "Z"), verts=vs)
            bmesh.ops.translate(tgt, vec=(cx + ox, cy + oy, h / 2), verts=vs)
for i in range(-28, 29):  # road strips
    for (a0, a1, b0, b1) in [(i * 120 + 54, i * 120 + 66, -4800, 2640), ]:
        for uu, vv, ww, dd in [((a0 + a1) / 2, (b0 + b1) / 2, a1 - a0 + (30 if i == 0 else 0), b1 - b0)]:
            r = bmesh.ops.create_cube(roads, size=1); vs = r["verts"]
            bmesh.ops.scale(roads, vec=(ww, dd, 0.3), verts=vs)
            bmesh.ops.rotate(roads, cent=(0, 0, 0), matrix=__import__("mathutils").Matrix.Rotation(rot, 3, "Z"), verts=vs)
            bmesh.ops.translate(roads, vec=(*R(uu, vv), 0.1), verts=vs)
o = obj_from_bm("lowrise", blk, BLOCKS[0])
for m in BLOCKS[1:]: o.data.materials.append(m)
for p in o.data.polygons: p.material_index = random.randint(0, 3) if p.index % 6 == 0 else o.data.polygons[p.index - p.index % 6].material_index
obj_from_bm("roads", roads, ROAD)
for k, b in mids.items(): obj_from_bm(f"midrise{k}", b, MID[k])

# ------------------------------------------------- light, sky, haze
SUN_EL, SUN_AZ = 4.0, 252.0  # low western sun -> warm rim light, long shadows
w = bpy.data.worlds.new("sky"); sc.world = w; w.use_nodes = True
sky = w.node_tree.nodes.new("ShaderNodeTexSky")
# Blender 4.5 renamed Nishita's multiple-scattering sky; keep both so the scene builds on 4.2 LTS too.
_sky_types = sky.bl_rna.properties["sky_type"].enum_items.keys()
sky.sky_type = "MULTIPLE_SCATTERING" if "MULTIPLE_SCATTERING" in _sky_types else "NISHITA"
sky.sun_elevation = math.radians(SUN_EL); sky.sun_rotation = math.radians(SUN_AZ)
# 4.5 renamed Nishita's dust_density to aerosol_density; set whichever this build has.
setattr(sky, "aerosol_density" if hasattr(sky, "aerosol_density") else "dust_density", 3.5)
sky.sun_disc = True; sky.altitude = 600
bg = w.node_tree.nodes["Background"]; bg.inputs["Strength"].default_value = 0.35
w.node_tree.links.new(sky.outputs[0], bg.inputs[0])
sun = bpy.data.lights.new("sun", "SUN"); sun.energy = 5.0; sun.color = (1.0, 0.70, 0.45); sun.angle = math.radians(0.6)
so = bpy.data.objects.new("sun", sun); sc.collection.objects.link(so)
so.rotation_euler = (math.radians(90 - SUN_EL), 0, math.radians(SUN_AZ + 90))
# aerial-perspective haze (dusty Riyadh air)
bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
bmesh.ops.scale(bm, vec=(9000, 9000, 700), verts=bm.verts); bmesh.ops.translate(bm, vec=(0, -1000, 350), verts=bm.verts)
hz = bpy.data.materials.new("haze"); hz.use_nodes = True; nt = hz.node_tree
nt.nodes.remove(nt.nodes["Principled BSDF"])
# analytic exponential fog: absorb sigma, emit sigma*C  ->  L = L0*T + C*(1-T); no light sampling
SIG, FOG = 0.00016, (1.0, 0.66, 0.44)
ab = nt.nodes.new("ShaderNodeVolumeAbsorption"); ab.inputs["Color"].default_value = (0, 0, 0, 1)
ab.inputs["Density"].default_value = SIG
em = nt.nodes.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (*FOG, 1)
em.inputs["Strength"].default_value = SIG * 0.9
ad = nt.nodes.new("ShaderNodeAddShader")
nt.links.new(ab.outputs[0], ad.inputs[0]); nt.links.new(em.outputs[0], ad.inputs[1])
nt.links.new(ad.outputs[0], nt.nodes["Material Output"].inputs["Volume"])
hzo = obj_from_bm("haze", bm, hz)
hzo.visible_shadow = False; hzo.visible_diffuse = False; hzo.visible_glossy = False  # camera-only fog

# ------------------------------------------------- camera
cam = bpy.data.cameras.new("cam"); co = bpy.data.objects.new("cam", cam); sc.collection.objects.link(co)
sc.camera = co; cam.sensor_width = 36; cam.clip_end = 20000
tgt = bpy.data.objects.new("tgt", None); sc.collection.objects.link(tgt)
tr = co.constraints.new("TRACK_TO"); tr.target = tgt; tr.track_axis = "TRACK_NEGATIVE_Z"; tr.up_axis = "UP_Y"

sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.use_denoising = True
sc.cycles.max_bounces = 4; sc.cycles.volume_bounces = 1; sc.cycles.caustics_reflective = False
sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"; sc.view_settings.exposure = -0.3
sc.render.resolution_x, sc.render.resolution_y = 1920, 804  # 2.39:1 scope

if mode == "still":
    # hero: just past Kingdom Centre's opening, looking down Olaya to Al Faisaliyah
    co.location = (-330, 560, 330); tgt.location = (330, -1400, 150); cam.lens = 42
    sc.cycles.samples = 64
    sc.render.filepath = out
    t = time.time(); bpy.ops.render.render(write_still=True); print("RENDER_TIME", round(time.time() - t, 1))
else:
    # flying POV: stand on Kingdom Centre's skybridge, dive through the arch, swoop down Olaya,
    # bank around Al Faisaliyah's globe. Per-frame camera solve with curvature-driven roll.
    from mathutils import Matrix, Quaternion, noise
    co.constraints.remove(tr)
    fps, secs = 24, int(sys.argv[-4]) if sys.argv[-4].isdigit() else 10
    sc.render.fps = fps; sc.frame_start, sc.frame_end = 1, fps * secs
    P = [Vector(v) for v in [(0, 12, 297.5), (0, -30, 296), (30, -300, 225), (300, -1000, 150),
         (620, -1900, 175), (760, -2420, 200), (960, -2690, 212), (1120, -2560, 250), (1050, -2100, 330)]]
    G = [Vector(v) for v in [(0, -400, 250), (0, -700, 190), (150, -1100, 120), (600, -2000, 150),
         (850, -2500, 190), (900, -2600, 200), (900, -2600, 200), (900, -2600, 205), (700, -1500, 180)]]
    LENS = [24, 22, 20, 22, 26, 30, 28, 26, 30]
    def ease(t): return t * t * (3 - 2 * t) * 0.5 + t * 0.5  # gentle take-off & landing
    def cr(pts, u):  # centripetal-ish Catmull-Rom through control points, u in [0,1]
        n = len(pts) - 1; x = min(u * n, n - 1e-6); i = int(x); f = x - i
        p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, n)]
        return 0.5 * ((2 * p1) + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (-p0 + 3 * p1 - 3 * p2 + p3) * f ** 3)
    N = sc.frame_end
    pos = [cr(P, ease((k) / (N - 1))) for k in range(N)]
    raw = []
    for k in range(N):  # coordinated-turn bank: roll = atan(a_lat / g_eff)
        p = pos[k]; fwd = (cr(G, ease(k / (N - 1))) - p).normalized()
        a = (pos[min(k + 1, N - 1)] - 2 * p + pos[max(k - 1, 0)]) * fps * fps  # m/s^2
        right = fwd.cross(Vector((0, 0, 1))).normalized()
        raw.append(max(-0.45, min(0.45, -math.atan(a.dot(right) / (9.81 * 2.5)))))
    W = 15
    rolls = [sum(raw[max(0, k - W):k + W + 1]) / len(raw[max(0, k - W):k + W + 1]) * min(1, k / 36) for k in range(N)]
    print("SPEED m/s max", round(max((pos[k + 1] - pos[k]).length * fps for k in range(N - 1))), "ROLL deg max", round(math.degrees(max(map(abs, rolls)))))
    for k in range(N):
        u = ease(k / (N - 1)); p = pos[k]; g = cr(G, u)
        fwd = (g - p).normalized(); roll = rolls[k]
        shake = Vector((noise.noise(Vector((k * .07, 1, 0))), noise.noise(Vector((k * .07, 5, 0))), 0)) * 0.004
        rot = fwd.to_track_quat("-Z", "Y") @ Quaternion((0, 0, 1), roll) @ Quaternion((1, 0, 0), shake.x) @ Quaternion((0, 1, 0), shake.y)
        co.location = p; co.rotation_mode = "QUATERNION"; co.rotation_quaternion = rot
        co.keyframe_insert("location", frame=k + 1); co.keyframe_insert("rotation_quaternion", frame=k + 1)
        x = u * (len(LENS) - 1); i = min(int(x), len(LENS) - 2)
        cam.lens = LENS[i] + (LENS[i + 1] - LENS[i]) * (x - i); cam.keyframe_insert("lens", frame=k + 1)
    sc.render.use_motion_blur = True; sc.render.motion_blur_shutter = 0.5
    sc.cycles.samples = int(sys.argv[-3]) if sys.argv[-3].isdigit() else 12
    sc.render.resolution_percentage = 34
    sc.render.image_settings.file_format = "PNG"
    sc.render.filepath = out
    t = time.time(); bpy.ops.render.render(animation=True); print("RENDER_TIME", round(time.time() - t, 1))
