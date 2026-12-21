"""Render a synthetic drone survey of the Riyadh scene with exact ground-truth camera poses.

The point of this is that a real drone survey never knows where its cameras actually were:
GPS/RTK is centimetres at best and the orientation is worse. A rendered survey knows exactly,
so the alignment a photogrammetry tool recovers can be scored against truth rather than against
another tool's answer.

Usage:
  blender --background --python tools/survey_render.py -- <outdir> [frames] [samples] [haze]

  frames   number of photos around the orbit (default 72)
  samples  Cycles samples per frame (default 48)
  haze     1 keeps the volumetric haze, 0 removes it (default 1)

Writes <outdir>/images/frame_0000.png ... and <outdir>/truth.json.
"""
import bpy, json, math, os, sys, time
from mathutils import Vector

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = ARGS[0] if ARGS else "/tmp/survey"
NFRAMES = int(ARGS[1]) if len(ARGS) > 1 else 72
SAMPLES = int(ARGS[2]) if len(ARGS) > 2 else 48
HAZE = (ARGS[3] != "0") if len(ARGS) > 3 else True

HERE = os.path.dirname(os.path.abspath(__file__))
SCENE = os.path.join(os.path.dirname(HERE), "riyadh_scene.py")

# Build the city, but stop before the file's own render branches. Splitting on the marker keeps
# this honest: the geometry and materials are exactly the ones the published renders used.
src = open(SCENE).read()
marker = '\nif mode == "still":'
assert marker in src, "riyadh_scene.py changed shape; update the split marker"
sys.argv = ["riyadh_scene.py", "survey", OUT]          # the head reads argv[-2], argv[-1]
ns = {"__name__": "__main__"}
exec(compile(src.split(marker)[0], SCENE, "exec"), ns)

sc, co, cam, tgt, tr = ns["sc"], ns["co"], ns["cam"], ns["tgt"], ns["tr"]

if not HAZE and "haze" in bpy.data.objects:
    bpy.data.objects.remove(bpy.data.objects["haze"], do_unlink=True)

# ---------------------------------------------------------------- capture plan
# A drone orbit over the Olaya corridor. Kingdom Centre sits at the origin and Al Faisaliyah
# about 2.6 km south, so the orbit is centred between them and wide enough to hold both.
# Kingdom Centre stands at the origin; the Olaya fabric runs south from it. A real survey of a
# district flies close, not high and far: at 900 m with a 28 mm lens the tower fills the frame and
# the low-rise blocks around it still carry the parallax that feature matching needs.
CENTRE = Vector((0.0, -200.0, 120.0))
RADIUS = 900.0
ALT_MID, ALT_SWING = 330.0, 70.0      # altitude oscillates so the path is not a planar circle
LENS = 28.0                           # mm on a 36 mm sensor
W, H = 1440, 1080                     # 4:3, drone-like

sc.render.resolution_x, sc.render.resolution_y = W, H
sc.render.resolution_percentage = 100
sc.render.use_motion_blur = False     # motion blur destroys feature matching; drones avoid it too
sc.render.image_settings.file_format = "PNG"
sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = True
cam.lens = LENS
cam.sensor_width = 36.0
cam.sensor_fit = "HORIZONTAL"

# A perfectly circular, perfectly centred orbit is close to a degenerate configuration for
# self-calibration, and no real flight is one. Three turns of altitude and a drifting aim point
# break the symmetry the way a real pilot would, without making the overlap irregular.
def pose(i):
    u = i / NFRAMES
    ang = 2.0 * math.pi * u
    alt = ALT_MID + ALT_SWING * math.sin(3.0 * 2.0 * math.pi * u)
    pos = Vector((CENTRE.x + RADIUS * math.cos(ang),
                  CENTRE.y + RADIUS * math.sin(ang),
                  alt))
    aim = CENTRE + Vector((90.0 * math.sin(2.0 * 2.0 * math.pi * u),
                           90.0 * math.cos(2.0 * 2.0 * math.pi * u),
                           30.0 * math.sin(5.0 * 2.0 * math.pi * u)))
    return pos, aim

os.makedirs(os.path.join(OUT, "images"), exist_ok=True)

# Intrinsics, in pixels. sensor_fit HORIZONTAL means the 36 mm maps onto the width.
fx = LENS * W / 36.0
fy = fx                                  # square pixels
cx, cy = W / 2.0, H / 2.0

frames, t0 = [], time.time()
for i in range(NFRAMES):
    pos, aim = pose(i)
    co.location = pos
    tgt.location = aim
    bpy.context.view_layer.update()      # resolve the TRACK_TO constraint before reading the matrix

    name = "frame_%04d.png" % i
    sc.render.filepath = os.path.join(OUT, "images", name)
    t = time.time()
    bpy.ops.render.render(write_still=True)
    dt = time.time() - t

    M = co.matrix_world.copy()           # camera-to-world, Blender convention (-Z forward, +Y up)
    frames.append({
        "name": name,
        "matrix_world": [list(r) for r in M],
        "location": list(M.translation),
        "aim": list(aim),
        "seconds": round(dt, 1),
    })
    print("SURVEY %d/%d  %.1fs" % (i + 1, NFRAMES, dt), flush=True)

json.dump({
    "scene": "riyadh_scene.py",
    "frames": NFRAMES, "samples": SAMPLES, "haze": HAZE,
    "width": W, "height": H,
    "camera": {"model": "PINHOLE", "lens_mm": LENS, "sensor_mm": 36.0,
               "fx": fx, "fy": fy, "cx": cx, "cy": cy},
    "orbit": {"centre": list(CENTRE), "radius": RADIUS,
              "alt_mid": ALT_MID, "alt_swing": ALT_SWING},
    "convention": "matrix_world is camera-to-world in Blender axes: camera looks down local -Z, "
                  "local +Y is up. For an OpenCV/COLMAP rotation use R_cv = R_blender @ diag(1,-1,-1).",
    "units": "metres",
    "images": frames,
}, open(os.path.join(OUT, "truth.json"), "w"), indent=1)

print("SURVEY_DONE %d frames in %.1fs -> %s" % (NFRAMES, time.time() - t0, OUT))
