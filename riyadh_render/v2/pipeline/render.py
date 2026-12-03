"""Render a shot from riyadh.blend.  python render.py <blend> <assets> <shot> <out.png> <res%> <samples> [mode]
mode: full (default) | raster  -- 'raster' = direct light + sky only, no bounces (approximates a default
real-time PBR/shadow-map renderer such as three.js without baked GI) for A/B comparison."""
import bpy, math, sys, time
import numpy as np
from mathutils import Vector

MODE = sys.argv[-1] if sys.argv[-1] in ("full", "raster") else "full"
args = sys.argv[-7:-1] if sys.argv[-1] in ("full", "raster") else sys.argv[-6:]
BLEND, ASSETS, SHOT, OUT, RES, SPP = args
bpy.ops.wm.open_mainfile(filepath=BLEND)
sc = bpy.context.scene
P = {o.name[3:]: o.location.copy() for o in sc.objects if o.name.startswith("pt_")}

SHOTS = {
    # name: (anchor, cam offset, target offset, lens, time-of-day)
    # name: (cam anchor, cam offset, target anchor, target offset, lens, time-of-day, sun azimuth)
    "kafd_golden": ("pif", (1300, -2300, 330), "pif", (-150, 150, 150), 50, "golden", 112),
    "kafd_close":  ("pif", (420, -470, 115), "pif", (-70, 70, 215), 22, "golden", 128),
    "olaya_dusk":  ("kc", (-950, 1500, 470), "kc", (500, -1150, 110), 40, "dusk", 262),
    "ksp_golden":  ("ksp", (1900, -500, 260), "kc", (0, 0, 120), 38, "golden", 100),
    # --- path-tracing showcase ---
    "glass_canyon": ("pif", (150, -230, 18), "pif", (-20, 30, 260), 14, "golden", 140),
    "godrays":     ("pif", (-1500, -1000, 110), "pif", (0, 0, 190), 40, "godrays", 32),
    "night_trails": ("kc", (-420, 650, 140), "kc", (380, -1350, 20), 30, "night", 262),
}
EXTRA = {"glass_canyon": dict(glossy=8), "godrays": dict(volume=True), "night_trails": dict(trails=True)}.get(SHOT, {})
anchor, co, tanchor, to, lens, tod, SUN_AZ = SHOTS[SHOT]
A = P[anchor]

# ------------------------------------------------------------------ sky: HDRI rotated so its sun matches our sun
SUN_EL = {"golden": 8.0, "godrays": 9.0}.get(tod, -3.0)
hdri = f"{ASSETS}/{'kloppenheim_06_puresky' if tod in ('golden', 'godrays') else 'qwantani_dusk_2_puresky'}.hdr"
img = bpy.data.images.load(hdri)
small = img.copy(); small.scale(256, 128)
px = np.array(small.pixels[:], dtype=np.float32).reshape(128, 256, 4)
lum = px[..., :3] @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
day = tod in ("golden", "godrays")
vy, ux = np.unravel_index(np.argmax(lum[64:] if day else lum, axis=None), lum[64:].shape if day else lum.shape)
if day: vy += 64
u, v = (ux + 0.5) / 256, (vy + 0.5) / 128
a = (u - 0.5) * 2 * math.pi
d0 = Vector((-math.cos(a), math.sin(a), 0))                          # HDRI sun azimuth direction (Blender equirect)
t = Vector((math.sin(math.radians(SUN_AZ)), math.cos(math.radians(SUN_AZ)), 0))
theta = math.atan2(d0.y, d0.x) - math.atan2(t.y, t.x)
print("HDRI sun uv", round(u, 3), round(v, 3), "elev", round((v - 0.5) * 180, 1), "rot", round(math.degrees(theta), 1))

w = bpy.data.worlds.new("sky"); sc.world = w; w.use_nodes = True
nt = w.node_tree; N, L = nt.nodes, nt.links
env = N.new("ShaderNodeTexEnvironment"); env.image = img
tc = N.new("ShaderNodeTexCoord"); mp = N.new("ShaderNodeMapping"); mp.inputs["Rotation"].default_value = (0, 0, theta)
L.new(tc.outputs["Generated"], mp.inputs[0]); L.new(mp.outputs[0], env.inputs[0])
bg = N["Background"]; bg.inputs["Strength"].default_value = {"golden": 0.55, "godrays": 0.22, "dusk": 0.9, "night": 0.12}[tod]
L.new(env.outputs[0], bg.inputs[0])

sun = bpy.data.lights.new("sun", "SUN"); so = bpy.data.objects.new("sun", sun); sc.collection.objects.link(so)
td = Vector((math.sin(math.radians(SUN_AZ)) * math.cos(math.radians(SUN_EL)), math.cos(math.radians(SUN_AZ)) * math.cos(math.radians(SUN_EL)), math.sin(math.radians(SUN_EL))))
so.rotation_euler = (-td).to_track_quat("-Z", "Y").to_euler()
if day: sun.energy, sun.color, sun.angle = 5.0, (1.0, 0.72, 0.48), math.radians(0.8)
else: sun.energy = 0.0

# ------------------------------------------------------------------ night switches
night = {"dusk": 0.3, "night": 0.45}.get(tod, 0.0)
for m in bpy.data.materials:
    if not m.node_tree: continue
    for n in m.node_tree.nodes:
        if n.name == "NIGHT": n.outputs[0].default_value = night
    if "night_emit" in m:
        m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = m["night_emit"] * (1.0 if night else 0.0)

# ------------------------------------------------------------------ aerial perspective (camera-only analytic fog)
import bmesh
bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
bmesh.ops.scale(bm, vec=(30000, 30000, 1400), verts=bm.verts); bmesh.ops.translate(bm, vec=(0, 0, 700), verts=bm.verts)
me = bpy.data.meshes.new("haze"); bm.to_mesh(me)
hz = bpy.data.materials.new("haze"); hz.use_nodes = True; hn = hz.node_tree
hn.nodes.remove(hn.nodes["Principled BSDF"])
SIG = {"golden": 0.00007, "godrays": 0.00004, "dusk": 0.00006, "night": 0.00005}[tod]
FOG = (1.0, 0.74, 0.55) if day else (0.30, 0.34, 0.48)
FOGI = {"golden": 0.75, "godrays": 0.6, "dusk": 0.2, "night": 0.04}[tod]
ab = hn.nodes.new("ShaderNodeVolumeAbsorption"); ab.inputs["Color"].default_value = (0, 0, 0, 1); ab.inputs["Density"].default_value = SIG
em = hn.nodes.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (*FOG, 1); em.inputs["Strength"].default_value = SIG * FOGI
ad = hn.nodes.new("ShaderNodeAddShader"); hn.links.new(ab.outputs[0], ad.inputs[0]); hn.links.new(em.outputs[0], ad.inputs[1])
hn.links.new(ad.outputs[0], hn.nodes["Material Output"].inputs["Volume"])
me.materials.append(hz); ho = bpy.data.objects.new("haze", me); sc.collection.objects.link(ho)
ho.visible_shadow = ho.visible_diffuse = ho.visible_glossy = ho.visible_transmission = False

# ------------------------------------------------------------------ camera
cam = bpy.data.cameras.new("cam"); cam.lens = lens; cam.clip_start = 1; cam.clip_end = 40000; cam.sensor_width = 36
c = bpy.data.objects.new("cam", cam); sc.collection.objects.link(c); sc.camera = c
c.location = A + Vector(co); tgt = P[tanchor] + Vector(to)
c.rotation_euler = (tgt - c.location).to_track_quat("-Z", "Y").to_euler()

# ------------------------------------------------------------------ render
r = sc.render; r.engine = "CYCLES"; r.resolution_x, r.resolution_y = 1920, 1080; r.resolution_percentage = int(RES)
cy = sc.cycles; cy.device = "CPU"; cy.samples = int(SPP); cy.use_adaptive_sampling = True; cy.adaptive_threshold = 0.02
cy.use_denoising = True; cy.denoiser = "OPENIMAGEDENOISE"; cy.max_bounces = 4; cy.diffuse_bounces = 2; cy.glossy_bounces = 2
cy.transmission_bounces = 2; cy.volume_bounces = 0; cy.caustics_reflective = cy.caustics_refractive = False
cy.blur_glossy = 1.0; cy.sample_clamp_indirect = 8.0
sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"
sc.view_settings.exposure = {"golden": 0.0, "godrays": -0.4, "dusk": -0.2, "night": 0.3}[tod]
r.filepath = OUT; r.image_settings.file_format = "PNG"
# ------------------------------------------------------------------ showcase features
if EXTRA.get("glossy"):
    cy.max_bounces = 12; cy.glossy_bounces = EXTRA["glossy"]; cy.blur_glossy = 0.2
if EXTRA.get("volume"):
    # true single-scattering dust volume around KAFD: sunlight is occluded by every tower -> volumetric shafts
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(2200, 2200, 420), verts=bm.verts); bmesh.ops.translate(bm, vec=(A.x - 250, A.y - 150, 210), verts=bm.verts)
    vm = bpy.data.meshes.new("dust"); bm.to_mesh(vm)
    dm = bpy.data.materials.new("dust"); dm.use_nodes = True; dn = dm.node_tree; dn.nodes.remove(dn.nodes["Principled BSDF"])
    pv = dn.nodes.new("ShaderNodeVolumePrincipled"); pv.inputs["Color"].default_value = (1.0, 0.86, 0.70, 1)
    pv.inputs["Density"].default_value = 0.0002; pv.inputs["Anisotropy"].default_value = 0.6
    dn.links.new(pv.outputs[0], dn.nodes["Material Output"].inputs["Volume"])
    vm.materials.append(dm); vo = bpy.data.objects.new("dust", vm); sc.collection.objects.link(vo)
    vo.visible_shadow = False  # dust does not dim the sun on the way in (keeps shafts crisp); scatters toward camera
    cy.volume_bounces = 0; cy.volume_step_rate = 4.0; sun.energy = 9.0
    for m in bpy.data.materials:  # night-only emitters stay off; KC arch etc.
        pass
if tod == "night":
    for m in bpy.data.materials:
        if m.name == "kc_arch_light":
            for n in m.node_tree.nodes:
                if n.bl_idname == "ShaderNodeMath" and n.operation == "MULTIPLY" and abs(n.inputs[1].default_value - 30.0) < 1e-6: n.inputs[1].default_value = 9.0
        if m.name.startswith(("fac_glass", "fac_kc", "fac_pif", "fac_fa", "fac_skywalk")):
            for n in m.node_tree.nodes:   # drop the 'dim' random cells, keep sparse lit floors
                if n.bl_idname == "ShaderNodeMath" and n.operation == "MULTIPLY" and abs(n.inputs[1].default_value - 0.15) < 1e-6: n.inputs[1].default_value = 0.0
if EXTRA.get("trails"):
    # cars drive along their heading (Geometry Nodes, scene time) + 1.5 s shutter = long-exposure light trails
    ng = bpy.data.node_groups["cars_gn"]; Nn, Lk = ng.nodes, ng.links
    iop = [n for n in Nn if n.bl_idname == "GeometryNodeInstanceOnPoints"][0]; go = [n for n in Nn if n.bl_idname == "NodeGroupOutput"][0]
    tr = Nn.new("GeometryNodeTranslateInstances"); tr.inputs["Local Space"].default_value = True
    st = Nn.new("GeometryNodeInputSceneTime"); rv = Nn.new("FunctionNodeRandomValue"); rv.data_type = "FLOAT"
    rv.inputs["Min"].default_value = 9.0; rv.inputs["Max"].default_value = 22.0
    mul = Nn.new("ShaderNodeMath"); mul.operation = "MULTIPLY"; Lk.new(st.outputs["Seconds"], mul.inputs[0]); Lk.new(rv.outputs["Value"], mul.inputs[1])
    cx = Nn.new("ShaderNodeCombineXYZ"); Lk.new(mul.outputs[0], cx.inputs[0])
    Lk.new(iop.outputs[0], tr.inputs["Instances"]); Lk.new(cx.outputs[0], tr.inputs["Translation"]); Lk.new(tr.outputs[0], go.inputs[0])
    sc.render.fps = 24; sc.frame_set(48)
    r.use_motion_blur = True; r.motion_blur_shutter = 36.0; r.motion_blur_position = "CENTER"
    for m in bpy.data.materials:
        if m.name.startswith(("headlight", "taillight")): m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 120.0
if MODE == "raster":
    # what a default real-time PBR renderer computes: direct sun + sky (env) lighting, mirror reflections of the
    # environment only, no light bouncing between surfaces, no emissive surfaces lighting the scene
    cy.max_bounces = 0; cy.diffuse_bounces = 0; cy.glossy_bounces = 0; cy.transmission_bounces = 0
t0 = time.time(); bpy.ops.render.render(write_still=True); print("RENDER_TIME", SHOT, round(time.time() - t0, 1))
