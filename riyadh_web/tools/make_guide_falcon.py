"""Saqr, the explorer's guide falcon: procedural low-poly model, armature, skin weights and three
procedural clips (flap, glide, look), exported as a glTF binary for three.js.

    python make_guide_falcon.py OUT.glb [--preview PREVIEW.png]

Run with a Python that has the `bpy` module (Blender 4.2+ as a module). Units are metres; the bird faces
Blender +Y (glTF -Z), wingspan ~1.0 m, body length ~0.62 m. Original design: a stylised saker-type
falcon (slate back, dark cap and malar stripe, cream barred underside, yellow cere and feet).
"""
import sys, math
import bpy, bmesh
from mathutils import Vector, Matrix

OUT = sys.argv[1]
PREVIEW = sys.argv[sys.argv.index("--preview") + 1] if "--preview" in sys.argv else None
FPS = 30

bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene
scn.render.fps = FPS

# ---------------------------------------------------------------- materials
def mat(name, rgb, rough=0.7, spec=0.3):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1); b.inputs["Roughness"].default_value = rough
    if "Specular IOR Level" in b.inputs: b.inputs["Specular IOR Level"].default_value = spec
    return m
def srgb(h):  # hex -> linear
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)
M = dict(back=mat("Plumage", srgb("4f5660")), cap=mat("Cap", srgb("2c2f35")),
         belly=mat("Belly", srgb("e9dcc2")), under=mat("Underwing", srgb("cfc3ad")),
         bar=mat("Bars", srgb("8a7a66")), yellow=mat("Cere", srgb("f2b632"), 0.45),
         eye=mat("Eye", srgb("101114"), 0.15, 0.6), tip=mat("Primaries", srgb("2a2d33")))
ORDER = list(M)

bm = bmesh.new()
FACE_MAT = {}       # face -> material key
def tag(faces, key):
    for f in faces: FACE_MAT[f] = key

# ---------------------------------------------------------------- body (lofted teardrop)
# stations along the body axis y: (y, half-width x, half-height z, z-centre)
ST = [(0.30, 0.000, 0.000, 0.035), (0.285, 0.030, 0.028, 0.035), (0.255, 0.050, 0.050, 0.038), (0.215, 0.058, 0.058, 0.035),
      (0.165, 0.056, 0.052, 0.020), (0.110, 0.074, 0.064, 0.005), (0.030, 0.088, 0.074, 0.000), (-0.060, 0.080, 0.066, 0.000),
      (-0.140, 0.058, 0.048, 0.006), (-0.200, 0.034, 0.026, 0.012), (-0.230, 0.000, 0.000, 0.014)]
NS = 14
rings = []
for (y, rx, rz, zc) in ST:
    if rx == 0:
        rings.append([bm.verts.new((0, y, zc))]); continue
    rings.append([bm.verts.new((rx * math.cos(2 * math.pi * k / NS), y, zc + rz * math.sin(2 * math.pi * k / NS))) for k in range(NS)])
for a, b in zip(rings, rings[1:]):
    if len(a) == 1:
        fs = [bm.faces.new((a[0], b[(k + 1) % NS], b[k])) for k in range(NS)]
    elif len(b) == 1:
        fs = [bm.faces.new((a[k], a[(k + 1) % NS], b[0])) for k in range(NS)]
    else:
        fs = [bm.faces.new((a[k], a[(k + 1) % NS], b[(k + 1) % NS], b[k])) for k in range(NS)]
    for f in fs:
        c = f.calc_center_median()
        if c.y > 0.165:   # head: dark cap above the eye line + malar stripe below the eye, cream cheek/throat
            key = "cap" if c.z > 0.045 or (c.z > -0.005 and abs(c.x) > 0.035 and 0.2 < c.y < 0.25) else "belly"
        else:
            key = "back" if c.z > 0.012 else "belly"   # body rings are too coarse for readable bars; underwing carries them
        FACE_MAT[f] = key

# beak: hooked cone, cere at the base
def cone(base, tip, r, n=8, key="yellow"):
    ax = (Vector(tip) - Vector(base)).normalized(); u = ax.orthogonal().normalized(); v = ax.cross(u)
    ring = [bm.verts.new(Vector(base) + r * (math.cos(2 * math.pi * k / n) * u + math.sin(2 * math.pi * k / n) * v)) for k in range(n)]
    t = bm.verts.new(tip)
    tag([bm.faces.new((ring[k], ring[(k + 1) % n], t)) for k in range(n)], key)
    tag([bm.faces.new(ring[::-1])], key)
cone((0, 0.288, 0.030), (0, 0.322, 0.012), 0.016, key="yellow")
cone((0, 0.318, 0.016), (0, 0.330, -0.004), 0.007, key="cap")   # dark hooked tip

def blob(c, r, key, n=8, m=5):
    vs = []
    for i in range(1, m):
        th = math.pi * i / m
        vs.append([bm.verts.new((c[0] + r * math.sin(th) * math.cos(2 * math.pi * k / n), c[1] + r * math.sin(th) * math.sin(2 * math.pi * k / n), c[2] + r * math.cos(th))) for k in range(n)])
    top = bm.verts.new((c[0], c[1], c[2] + r)); bot = bm.verts.new((c[0], c[1], c[2] - r))
    fs = [bm.faces.new((top, vs[0][k], vs[0][(k + 1) % n])) for k in range(n)]
    for a, b in zip(vs, vs[1:]): fs += [bm.faces.new((a[k], b[k], b[(k + 1) % n], a[(k + 1) % n])) for k in range(n)]
    fs += [bm.faces.new((bot, vs[-1][(k + 1) % n], vs[-1][k])) for k in range(n)]
    tag(fs, key)
for sx in (1, -1):
    blob((sx * 0.040, 0.262, 0.044), 0.0110, "yellow", 8, 4)     # yellow eye-ring
    blob((sx * 0.045, 0.264, 0.045), 0.0080, "eye", 8, 4)        # eye
    blob((sx * 0.022, -0.155, -0.050), 0.016, "yellow", 6, 3)    # tucked feet

# ---------------------------------------------------------------- wings (two-layer aerofoil, pointed falcon planform)
LE = [(0.05, 0.075), (0.14, 0.095), (0.22, 0.100), (0.30, 0.070), (0.38, 0.020), (0.45, -0.045), (0.505, -0.110)]
TE = [(0.05, -0.085), (0.14, -0.110), (0.22, -0.120), (0.30, -0.125), (0.38, -0.130), (0.45, -0.130), (0.505, -0.110)]
def lerp_edge(E, s):
    for (s0, y0), (s1, y1) in zip(E, E[1:]):
        if s <= s1: return y0 + (y1 - y0) * (s - s0) / (s1 - s0)
    return E[-1][1]
SPAN = [0.05 + 0.455 * (i / 14) ** 0.9 for i in range(15)]
NC = 5
def wing(sx):
    top, bot = [], []
    for s in SPAN:
        yl, yt = lerp_edge(LE, s), lerp_edge(TE, s)
        th = 0.016 * (1 - (s - 0.05) / 0.5) + 0.002
        rt, rb = [], []
        for j in range(NC + 1):
            u = j / NC; y = yl + (yt - yl) * u
            camber = math.sin(math.pi * u) * th
            z = 0.012 * (1 - s / 0.5) + 0.004   # slight dihedral at root
            rt.append(bm.verts.new((sx * s, y, z + camber))); rb.append(bm.verts.new((sx * s, y, z - 0.25 * camber - 0.002)))
        top.append(rt); bot.append(rb)
    for i in range(len(SPAN) - 1):
        for j in range(NC):
            q = (top[i][j], top[i + 1][j], top[i + 1][j + 1], top[i][j + 1])
            q2 = (bot[i][j], bot[i][j + 1], bot[i + 1][j + 1], bot[i + 1][j])
            if sx < 0: q, q2 = q[::-1], q2[::-1]
            s = SPAN[i]; ft = bm.faces.new(q); fb = bm.faces.new(q2)
            FACE_MAT[ft] = "tip" if s > 0.36 and j >= 2 else "back"
            FACE_MAT[fb] = "bar" if (i % 3 == 1 and s < 0.38) else ("tip" if s > 0.42 else "under")
        for (a, b, c, d) in ((top[i][0], bot[i][0], bot[i + 1][0], top[i + 1][0]), (top[i][NC], top[i + 1][NC], bot[i + 1][NC], bot[i][NC])):
            f = bm.faces.new((a, b, c, d) if sx > 0 else (d, c, b, a)); FACE_MAT[f] = "back"
    tipf = [*top[-1], *bot[-1][::-1]]
for sx in (1, -1): wing(sx)

# ---------------------------------------------------------------- tail (fan, long and narrow, barred underside)
def tail():
    pts = [(-0.030, -0.170), (-0.055, -0.300), (-0.040, -0.390), (0.040, -0.390), (0.055, -0.300), (0.030, -0.170)]
    tv = [bm.verts.new((x, y, 0.012 + 0.004)) for x, y in pts]; bv = [bm.verts.new((x, y, 0.012 - 0.004)) for x, y in pts]
    tag([bm.faces.new(tv[::-1])], "back"); tag([bm.faces.new(bv)], "bar")
    for k in range(len(pts)):
        tag([bm.faces.new((tv[k], tv[(k + 1) % len(pts)], bv[(k + 1) % len(pts)], bv[k])[::-1])], "tip")
tail()

me = bpy.data.meshes.new("Saqr")
mats = list(FACE_MAT.items())
bm.normal_update()
for f in bm.faces: f.material_index = ORDER.index(FACE_MAT.get(f, "back"))
bm.to_mesh(me); bm.free()
for k in ORDER: me.materials.append(M[k])
for p in me.polygons: p.use_smooth = True
body = bpy.data.objects.new("Saqr", me); scn.collection.objects.link(body)
mod = body.modifiers.new("ws", "WEIGHTED_NORMAL") if hasattr(bpy.types, "WeightedNormalModifier") else None

# ---------------------------------------------------------------- armature
arm_d = bpy.data.armatures.new("SaqrRig"); arm = bpy.data.objects.new("SaqrRig", arm_d); scn.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode="EDIT")
E = arm_d.edit_bones
def bone(n, h, t, parent=None, roll=0.0):
    b = E.new(n); b.head = h; b.tail = t; b.roll = roll
    if parent: b.parent = E[parent]; b.use_connect = False
    return b
bone("root", (0, -0.02, 0), (0, 0.04, 0))
bone("body", (0, -0.14, 0), (0, 0.14, 0), "root")
bone("head", (0, 0.16, 0.02), (0, 0.29, 0.03), "body")
bone("tail", (0, -0.17, 0.012), (0, -0.39, 0.012), "body")
for sx, sfx in ((1, "L"), (-1, "R")):
    bone(f"wing_upper.{sfx}", (sx * 0.05, 0.0, 0.01), (sx * 0.20, 0.0, 0.01), "body")
    bone(f"wing_fore.{sfx}", (sx * 0.20, 0.0, 0.01), (sx * 0.33, -0.02, 0.006), f"wing_upper.{sfx}")
    bone(f"wing_hand.{sfx}", (sx * 0.33, -0.02, 0.006), (sx * 0.505, -0.06, 0.004), f"wing_fore.{sfx}")
bpy.ops.object.mode_set(mode="OBJECT")

# skin weights by region / span coordinate (blended over +-3 cm at each joint)
VG = {n: body.vertex_groups.new(name=n) for n in [b.name for b in arm_d.bones]}
def ramp(s, a, w=0.03): return min(1.0, max(0.0, (s - (a - w)) / (2 * w)))
for v in me.vertices:
    x, y, z = v.co; s = abs(x); sfx = "L" if x > 0 else "R"
    if s > 0.05 and -0.14 < y < 0.11 and abs(z) < 0.05 and not (s < 0.09 and abs(z) > 0.03):
        a, b = ramp(s, 0.20), ramp(s, 0.33)
        w_body = 1 - ramp(s, 0.075, 0.025)
        ws = {"body": w_body, f"wing_upper.{sfx}": (1 - w_body) * (1 - a), f"wing_fore.{sfx}": (1 - w_body) * a * (1 - b), f"wing_hand.{sfx}": (1 - w_body) * a * b}
    elif y > 0.15:
        t = ramp(y, 0.16, 0.02); ws = {"head": t, "body": 1 - t}
    elif y < -0.16 and abs(z) < 0.03 and s < 0.06:
        t = ramp(-y, 0.185, 0.02); ws = {"tail": t, "body": 1 - t}
    else:
        ws = {"body": 1.0}
    for n, w in ws.items():
        if w > 1e-4: VG[n].add([v.index], w, "REPLACE")
body.parent = arm; m = body.modifiers.new("Armature", "ARMATURE"); m.object = arm

# ---------------------------------------------------------------- procedural clips
pb = arm.pose.bones
for p in pb: p.rotation_mode = "XYZ"
arm.animation_data_create()
def clip(name, frames, pose_fn):
    act = bpy.data.actions.new(name); act.use_fake_user = True
    arm.animation_data.action = act
    for f in range(frames + 1):
        t = f / frames
        for p in pb: p.rotation_euler = (0, 0, 0); p.location = (0, 0, 0)
        pose_fn(t)
        for p in pb:
            p.keyframe_insert("rotation_euler", frame=f + 1)
            if p.name == "root": p.keyframe_insert("location", frame=f + 1)
    return act
def wings(up, fore, hand, twist=0.0, sweep=0.0):
    for sfx in ("L", "R"):
        pb[f"wing_upper.{sfx}"].rotation_euler = (up, 0, sweep if sfx == "L" else -sweep)
        pb[f"wing_fore.{sfx}"].rotation_euler = (fore, twist * 0.5 * (1 if sfx == "L" else -1), 0)
        pb[f"wing_hand.{sfx}"].rotation_euler = (hand, twist * (1 if sfx == "L" else -1), 0)

def flap(t):   # 20-frame wingbeat (1.5 Hz), wingtip lags the upper arm, body bobs against the stroke
    ph = 2 * math.pi * t
    wings(0.12 + 0.70 * math.sin(ph), 0.18 * math.sin(ph - 0.7), 0.42 * math.sin(ph - 1.2), twist=0.28 * math.cos(ph), sweep=0.10 * math.cos(ph))
    pb["root"].location = (0, 0, -0.018 * math.sin(ph - 0.4))
    pb["body"].rotation_euler = (0.05 * math.cos(ph), 0, 0)
    pb["head"].rotation_euler = (-0.05 * math.cos(ph), 0, 0)               # head stabilised against the bob
    pb["tail"].rotation_euler = (0.06 * math.sin(ph + 0.8), 0, 0)
def glide(t):  # 90-frame soaring pose: flat wings, gentle undulation, head scanning the city
    ph = 2 * math.pi * t
    wings(0.10 + 0.025 * math.sin(ph), -0.04, -0.10 + 0.03 * math.sin(ph + 1.0), sweep=-0.05)
    pb["root"].location = (0, 0, 0.006 * math.sin(ph))
    pb["head"].rotation_euler = (0.10, 0, 0.35 * math.sin(ph))
    pb["tail"].rotation_euler = (0, 0.05 * math.sin(ph * 2), 0.06 * math.sin(ph))
def look(t):   # 60-frame arrival beat: brake, look down at the landmark, settle
    e = math.sin(math.pi * t) ** 2
    wings(0.10 + 0.35 * e, 0.10 * e, 0.25 * e, sweep=0.30 * e, twist=-0.2 * e)
    pb["body"].rotation_euler = (-0.25 * e, 0, 0)
    pb["head"].rotation_euler = (0.55 * e, 0, 0.45 * math.sin(2 * math.pi * t))
    pb["tail"].rotation_euler = (-0.25 * e, 0, 0)

acts = [clip("flap", 20, flap), clip("glide", 90, glide), clip("look", 60, look)]
for a in acts:   # glTF exporter: every action becomes an animation; keep them as NLA strips too
    tr = arm.animation_data.nla_tracks.new(); tr.name = a.name; tr.strips.new(a.name, 1, a); tr.mute = True
arm.animation_data.action = acts[1]
scn.frame_start, scn.frame_end = 1, 91

# ---------------------------------------------------------------- preview contact sheet (Cycles CPU)
if PREVIEW:
    import os, tempfile
    cam_d = bpy.data.cameras.new("cam"); cam = bpy.data.objects.new("cam", cam_d); scn.collection.objects.link(cam); scn.camera = cam
    cam_d.lens = 50
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN")); sun.data.energy = 3.5; scn.collection.objects.link(sun)
    sun.rotation_euler = (math.radians(50), 0, math.radians(30))
    w = bpy.data.worlds.new("w"); scn.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (0.55, 0.62, 0.72, 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = 0.9
    scn.render.engine = "CYCLES"; scn.cycles.samples = 24; scn.cycles.device = "CPU"
    scn.render.resolution_x, scn.render.resolution_y = 480, 360
    shots = [("flap", 1, (0.9, 1.1, 0.55)), ("flap", 6, (0.9, 1.1, 0.55)), ("flap", 11, (0.9, 1.1, 0.55)), ("flap", 16, (0.9, 1.1, 0.55)),
             ("glide", 1, (0.0, -1.3, 0.55)), ("glide", 23, (0.0, 0.9, -0.8)), ("look", 31, (1.2, 0.3, 0.3)), ("glide", 1, (0.0, 0.0, 1.5))]
    tmp = tempfile.mkdtemp(); files = []
    for i, (an, fr, pos) in enumerate(shots):
        arm.animation_data.action = bpy.data.actions[an]; scn.frame_set(fr)
        cam.location = pos; d = Vector((0, 0, 0)) - Vector(pos)
        cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
        scn.render.filepath = os.path.join(tmp, f"{i}.png"); bpy.ops.render.render(write_still=True); files.append(scn.render.filepath)
    imgs = [bpy.data.images.load(f) for f in files]
    W, H = 480, 360; sheet = bpy.data.images.new("sheet", W * 4, H * 2)
    import numpy as np
    px = np.zeros((H * 2, W * 4, 4), np.float32)
    for i, im in enumerate(imgs):
        a = np.array(im.pixels[:], np.float32).reshape(H, W, 4); r, c = 1 - i // 4, i % 4
        px[r * H:(r + 1) * H, c * W:(c + 1) * W] = a
    sheet.pixels[:] = px.ravel(); sheet.filepath_raw = PREVIEW; sheet.file_format = "PNG"; sheet.save()
    arm.animation_data.action = acts[1]

# ---------------------------------------------------------------- export
for o in list(scn.objects):
    if o.type in ("CAMERA", "LIGHT"): bpy.data.objects.remove(o)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_animations=True, export_animation_mode="ACTIONS",
                          export_skins=True, export_apply=False, export_yup=True, export_force_sampling=True)
print("wrote", OUT, "verts", len(me.vertices), "tris", sum(len(p.vertices) - 2 for p in me.polygons))
