"""Build a low-poly, rigged, animated walker (thobe + ghutra/agal) from Meta's
Momentum Human Rig (MHR, Apache-2.0) and export a GLB for the explorer.

No Epic/MetaHuman data is used.  Inputs: MHR v1.2.2 `rig.npz` + `lod3.npz`
(download with `mhr-download-assets --release v1.2.2 --lod 3`).

    MHR_ASSETS=/path/to/assets blender -b --factory-startup \
        --python make_walker_mhr.py -- out.glb [preview_dir]

What it does
  1. Skeleton: 127 MHR joints -> 23 deform bones (twist/finger/face joints are
     folded into their nearest kept ancestor; skin weights are summed).
  2. Body: LOD3 mesh, cm/y-up -> m/z-up.  Faces hidden by clothing are deleted.
  3. Thobe: torso/arm shell offset along normals (weights copied) + a lofted
     skirt from waist to ankle (weights blended toward the pelvis and smoothed
     so the hem does not tear between the legs).
  4. Ghutra: head cap shell + open-front drape (red/white check texture),
     agal: two black elliptical cords.
  5. Animations (in place): `walk` (1.0 s loop) and `idle` (4.0 s loop).
     Feet are pinned to the ground per frame by adjusting pelvis height.
"""
import bpy, os, sys, math
import numpy as np
from mathutils import Matrix, Vector, kdtree

A = os.environ.get("MHR_ASSETS", "/root/Humanoit/PrivateAssets/Models/Momentum/assets")
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = argv[0] if argv else "/tmp/walker.glb"
PREVIEW = argv[1] if len(argv) > 1 else None

rig = np.load(os.path.join(A, "rig.npz"))
lod = np.load(os.path.join(A, "lod3.npz"))
NAMES = [str(n) for n in rig["joint_names"]]
PAR = rig["joint_parents"].astype(int)
IBP = rig["inverse_bind_pose"].astype(np.float64)


def qrot(q, v):  # q = (x, y, z, w)
    u, w = q[:3], q[3]
    return v + 2 * np.cross(u, np.cross(u, v) + w * v)


def conv(p):  # MHR cm, y-up, facing +z  ->  Blender m, z-up, facing -y
    p = np.asarray(p, dtype=np.float64)
    return np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1) / 100.0


JPOS = conv(np.array([-qrot(np.r_[-b[3:6], b[6]], b[:3]) / b[7] for b in IBP]))

SIDES = ("l", "r")
KEEP = ["root", "c_spine0", "c_spine1", "c_spine2", "c_spine3", "c_neck", "c_head"]
for s in SIDES:
    KEEP += [f"{s}_clavicle", f"{s}_uparm", f"{s}_lowarm", f"{s}_wrist",
             f"{s}_upleg", f"{s}_lowleg", f"{s}_foot", f"{s}_ball"]
KI = {n: i for i, n in enumerate(KEEP)}


def kept_of(j):
    while j >= 0 and NAMES[j] not in KI:
        j = PAR[j]
    return KI[NAMES[j]] if j >= 0 else KI["root"]


JMAP = np.array([kept_of(j) for j in range(len(NAMES))])
KPAR = {}
for n in KEEP:
    j = PAR[NAMES.index(n)]
    KPAR[n] = KEEP[kept_of(j)] if (j >= 0 and n != "root") else None
KPOS = {n: Vector(JPOS[NAMES.index(n)]) for n in KEEP}

# ----------------------------------------------------------------- scene ---
bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene
scn.render.fps = 30

# ------------------------------------------------------------- armature ---
arm_data = bpy.data.armatures.new("WalkerRig")
arm = bpy.data.objects.new("WalkerRig", arm_data)
scn.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode="EDIT")
TAIL = {"root": "c_spine0", "c_spine0": "c_spine1", "c_spine1": "c_spine2",
        "c_spine2": "c_spine3", "c_spine3": "c_neck", "c_neck": "c_head"}
for s in SIDES:
    TAIL.update({f"{s}_clavicle": f"{s}_uparm", f"{s}_uparm": f"{s}_lowarm",
                 f"{s}_lowarm": f"{s}_wrist", f"{s}_upleg": f"{s}_lowleg",
                 f"{s}_lowleg": f"{s}_foot", f"{s}_foot": f"{s}_ball"})
for n in KEEP:
    eb = arm_data.edit_bones.new(n)
    h = KPOS[n]
    if n in TAIL:
        t = KPOS[TAIL[n]]
        if (t - h).length < 0.02:
            t = h + Vector((0, 0, 0.1))
    elif n == "c_head":
        t = h + Vector((0, 0, 0.18))
    elif n.endswith("_wrist"):
        s = n[0]
        t = h + (h - KPOS[f"{s}_lowarm"]).normalized() * 0.08
    else:  # ball
        t = h + Vector((0, -0.06, 0))
    eb.head, eb.tail = h, t
for n in KEEP:
    if KPAR[n]:
        arm_data.edit_bones[n].parent = arm_data.edit_bones[KPAR[n]]
bpy.ops.object.mode_set(mode="OBJECT")

# ---------------------------------------------------------------- body ---
V = conv(lod["base_shape"])
F = lod["faces"].astype(int)
SI, SW = lod["skin_indices"].astype(int), lod["skin_weights"].astype(np.float64)
NV = len(V)
W = np.zeros((NV, len(KEEP)))
for k in range(SI.shape[1]):
    np.add.at(W, (np.arange(NV), JMAP[SI[:, k]]), SW[:, k])
W /= W.sum(1, keepdims=True)
DOM = W.argmax(1)


def bset(*names):
    return np.isin(DOM, [KI[n] for n in names])


TORSO = bset("root", "c_spine0", "c_spine1", "c_spine2", "c_spine3")
ARMS = bset(*[f"{s}_{b}" for s in SIDES for b in ("clavicle", "uparm", "lowarm")])
LEGS = bset(*[f"{s}_{b}" for s in SIDES for b in ("upleg", "lowleg")])
FEET = bset(*[f"{s}_{b}" for s in SIDES for b in ("foot", "ball")])
HEAD = bset("c_head")
Z = V[:, 2]
HEM_Z = 0.13
COVERED = (TORSO | ARMS | LEGS) & (Z > HEM_Z)

me0 = bpy.data.meshes.new("tmp")
me0.from_pydata(V.tolist(), [], F.tolist())
me0.update()
VN = np.array([v.normal[:] for v in me0.vertices])
bpy.data.meshes.remove(me0)

parts = []  # (verts, faces, weights, material index, uv or None)
MAT_SKIN, MAT_CLOTH, MAT_SHEMAGH, MAT_BLACK, MAT_SANDAL = range(5)

# visible body: faces not fully covered
keepf = ~COVERED[F].all(1)
fb = F[keepf]
used = np.unique(fb)
remap = -np.ones(NV, int)
remap[used] = np.arange(len(used))
fmat = np.where(FEET[fb].sum(1) >= 2, MAT_SANDAL, MAT_SKIN)
# sandal only on the sole half of the foot; top of foot stays skin
fmat = np.where((fmat == MAT_SANDAL) & (Z[fb].mean(1) > 0.035), MAT_SKIN, fmat)
parts.append((V[used], remap[fb], W[used], fmat, None))

# thobe upper shell: torso + arms (not legs), above the waist overlap
WAIST_Z = 0.99
SHELL_LO = WAIST_Z - 0.07
shell_v = (TORSO | ARMS) & (Z > SHELL_LO)
fs = F[shell_v[F].all(1)]
su = np.unique(fs)
off = np.full(NV, 0.011)
# sleeves loosen toward the wrist (0.015 at shoulder -> 0.035 at wrist)
for s in SIDES:
    sh, wr = np.array(KPOS[f"{s}_uparm"]), np.array(KPOS[f"{s}_wrist"])
    axis = wr - sh
    t = np.clip(((V - sh) @ axis) / (axis @ axis), 0, 1)
    sel = ARMS & ((V[:, 0] > 0) if s == "l" else (V[:, 0] < 0))
    off[sel] = 0.015 + 0.02 * t[sel] ** 1.5
SV = V + VN * off[:, None]
remap = -np.ones(NV, int)
remap[su] = np.arange(len(su))
parts.append((SV[su], remap[fs], W[su], np.full(len(fs), MAT_CLOTH), None))

# ------------------------------------------------------------ skirt loft ---
NSEG, NRING = 32, 14
band = (TORSO) & (np.abs(Z - WAIST_Z) < 0.025)
cy = SV[band, 1].mean()
ang = np.linspace(0, 2 * np.pi, NSEG, endpoint=False)


def env(pts, cx, cyy, pad):
    """per-angle max radius of pts around (cx,cyy), angle bins of width 2pi/NSEG*1.5"""
    d = pts[:, :2] - [cx, cyy]
    a = np.arctan2(d[:, 1], d[:, 0])
    r = np.hypot(d[:, 0], d[:, 1])
    out = np.zeros(NSEG)
    for i, a0 in enumerate(ang):
        da = np.abs((a - a0 + np.pi) % (2 * np.pi) - np.pi)
        m = da < (np.pi / NSEG) * 1.6
        out[i] = r[m].max() + pad if m.any() else 0
    return out


r_top = env(SV[band], 0, cy, 0.004)
zs = np.linspace(WAIST_Z, HEM_Z, NRING)
rings = []
for i, z in enumerate(zs):
    s = (WAIST_Z - z) / (WAIST_Z - HEM_Z)
    sl = (LEGS | TORSO) & (np.abs(Z - z) < 0.03)
    pad = 0.03 * min(1.0, s / 0.35)
    e = env(V[sl], 0, cy, pad) if sl.any() else np.zeros(NSEG)
    r = np.maximum(r_top, e) if s > 0 else r_top.copy()
    # smooth around the ring (circular)
    for _ in range(2):
        r = 0.25 * np.roll(r, 1) + 0.5 * r + 0.25 * np.roll(r, -1)
    r = (np.maximum(r, r_top) if s > 0 else r_top) + 0.07 * s ** 1.2  # flare toward the hem
    rings.append(np.stack([r * np.cos(ang), cy + r * np.sin(ang), np.full(NSEG, z)], 1))
RG = np.array(rings)
for _ in range(3):
    RG[1:-1, :, :2] = 0.25 * RG[:-2, :, :2] + 0.5 * RG[1:-1, :, :2] + 0.25 * RG[2:, :, :2]
KV = RG.reshape(-1, 3)
KF = []
for i in range(NRING - 1):
    for j in range(NSEG):
        a, b = i * NSEG + j, i * NSEG + (j + 1) % NSEG
        KF.append([a, b, b + NSEG, a + NSEG])
# weights: nearest body vertex (torso/legs) blended toward the pelvis, smoothed
kd = kdtree.KDTree(NV)
for i, p in enumerate(V):
    kd.insert(p, i)
kd.balance()
src = (TORSO | LEGS)
kd2 = kdtree.KDTree(int(src.sum()))
sidx = np.where(src)[0]
for k, i in enumerate(sidx):
    kd2.insert(V[i], k)
kd2.balance()
KW = np.zeros((len(KV), len(KEEP)))
for i, p in enumerate(KV):
    pin = Vector((p[0] * 0.7, cy + (p[1] - cy) * 0.7, p[2]))  # look inward
    _, k, _ = kd2.find(pin)
    s = (WAIST_Z - p[2]) / (WAIST_Z - HEM_Z)
    a = 0.15 + 0.45 * s
    KW[i] = (1 - a) * W[sidx[k]]
    KW[i, KI["root"]] += a
for _ in range(6):
    G = KW.reshape(NRING, NSEG, -1)
    Gs = 0.5 * G + 0.25 * np.roll(G, 1, 1) + 0.25 * np.roll(G, -1, 1)
    Gs[0] = G[0]  # keep the top ring matched to the shell
    KW = Gs.reshape(len(KV), -1)
KW /= KW.sum(1, keepdims=True)
parts.append((KV, np.array(KF), KW, np.full(len(KF), MAT_CLOTH), None))

# ---------------------------------------------------------- ghutra/agal ---
hpos = np.array(KPOS["c_head"])
eye_z = (JPOS[NAMES.index("l_eye"), 2] + JPOS[NAMES.index("r_eye"), 2]) / 2
BROW_Z = eye_z + 0.035
hc = np.array([0.0, V[HEAD & (Z > BROW_Z), 1].mean()])
cap_v = HEAD & (Z > BROW_Z - 0.005)
fc = F[cap_v[F].all(1)]
cu = np.unique(fc)
CV = V + VN * 0.013
remap = -np.ones(NV, int)
remap[cu] = np.arange(len(cu))
cap_uv = np.stack([(CV[cu, 0]) * 18 + 0.5, (CV[cu, 1] - hc[1]) * 18 + 0.5], 1)
cw = np.zeros((len(cu), len(KEEP)))
cw[:, KI["c_head"]] = 1
parts.append((CV[cu], remap[fc], cw, np.full(len(fc), MAT_SHEMAGH), cap_uv))

# drape: open in front (|angle from front| < 48deg), from brow to shoulders
neck_z = KPOS["c_neck"].z
DR_TOP, DR_BOT = BROW_Z + 0.004, neck_z - 0.045
NA, NZ = 22, 11
front = -np.pi / 2  # -y is the face
th = front + np.linspace(np.radians(48), np.radians(360 - 48), NA)
headband = HEAD & (np.abs(Z - DR_TOP) < 0.012)
hd = CV[headband, :2] - hc
ha, hr = np.arctan2(hd[:, 1], hd[:, 0]), np.hypot(hd[:, 0], hd[:, 1])
rt = []
for a0 in th:
    da = np.abs((ha - a0 + np.pi) % (2 * np.pi) - np.pi)
    m = da < 0.25
    rt.append(hr[m].max() + 0.004 if m.any() else 0.09)
rt = np.array(rt)
DV, DUV, DW = [], [], []
for i in range(NZ):
    s = i / (NZ - 1)
    z = DR_TOP + (DR_BOT - DR_TOP) * s
    ex = s ** 1.8
    rx = (1 - ex) * rt * np.abs(np.cos(th)) + ex * 0.19 * np.abs(np.cos(th))
    ry = (1 - ex) * rt * np.abs(np.sin(th)) + ex * 0.135 * np.abs(np.sin(th))
    x = np.sign(np.cos(th)) * rx
    y = hc[1] + 0.015 * ex + np.sign(np.sin(th)) * ry
    for j in range(NA):
        DV.append([x[j], y[j], z])
        DUV.append([j / (NA - 1) * 9.0, s * 4.5])
        w = np.zeros(len(KEEP))
        w[KI["c_head"]] = 1 - 0.85 * s
        w[KI["c_neck"]] = 0.45 * s
        w[KI["c_spine3"]] = 0.4 * s
        DW.append(w)
DF = [[i * NA + j, i * NA + j + 1, (i + 1) * NA + j + 1, (i + 1) * NA + j]
      for i in range(NZ - 1) for j in range(NA - 1)]
parts.append((np.array(DV), np.array(DF), np.array(DW), np.full(len(DF), MAT_SHEMAGH), np.array(DUV)))

# agal: two cords around the cap
for dz, pad in ((0.022, 0.007), (0.038, 0.006)):
    zc = BROW_Z + dz
    bandv = CV[cu][np.abs(CV[cu, 2] - zc) < 0.01]
    rx = np.abs(bandv[:, 0]).max() + pad
    ry0, ry1 = bandv[:, 1].min() - pad, bandv[:, 1].max() + pad
    cyc, ry = (ry0 + ry1) / 2, (ry1 - ry0) / 2
    NU, NVr, tr = 28, 6, 0.0065
    AV, AF = [], []
    for u in range(NU):
        a = 2 * np.pi * u / NU
        c = np.array([rx * np.cos(a), cyc + ry * np.sin(a), zc])
        n = np.array([np.cos(a) / rx, np.sin(a) / ry, 0])
        n /= np.linalg.norm(n)
        for v in range(NVr):
            b = 2 * np.pi * v / NVr
            AV.append(c + tr * (np.cos(b) * n + np.sin(b) * np.array([0, 0, 1])))
    for u in range(NU):
        for v in range(NVr):
            a, b = u * NVr + v, u * NVr + (v + 1) % NVr
            c2, d2 = ((u + 1) % NU) * NVr + (v + 1) % NVr, ((u + 1) % NU) * NVr + v
            AF.append([a, b, c2, d2])
    aw = np.zeros((len(AV), len(KEEP)))
    aw[:, KI["c_head"]] = 1
    parts.append((np.array(AV), np.array(AF), aw, np.full(len(AF), MAT_BLACK), None))

# ------------------------------------------------------------ materials ---
def mat(name, rgb, rough=0.8, tex=None, double=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bs = m.node_tree.nodes["Principled BSDF"]
    bs.inputs["Base Color"].default_value = (*rgb, 1)
    bs.inputs["Roughness"].default_value = rough
    if tex:
        tn = m.node_tree.nodes.new("ShaderNodeTexImage")
        tn.image = tex
        tn.interpolation = "Closest"
        m.node_tree.links.new(tn.outputs["Color"], bs.inputs["Base Color"])
    m.use_backface_culling = not double
    return m


img = bpy.data.images.new("shemagh", 32, 32, alpha=False)
px = np.ones((32, 32, 4))
for yy in range(32):
    for xx in range(32):
        red = ((xx // 4 + yy // 4) % 2 == 0) and not (xx % 8 == 0 or yy % 8 == 0)
        px[yy, xx, :3] = (0.62, 0.05, 0.06) if red else (0.92, 0.92, 0.90)
img.pixels = px.ravel().tolist()
img.filepath_raw = "/tmp/shemagh.png"
img.file_format = "PNG"
img.save()
img.pack()
MATS = [mat("Skin", (0.42, 0.26, 0.17), 0.6),
        mat("Thobe", (0.80, 0.80, 0.78), 0.9, double=True),
        mat("Shemagh", (1, 1, 1), 0.9, tex=img, double=True),
        mat("Agal", (0.02, 0.02, 0.02), 0.5),
        mat("Sandal", (0.22, 0.13, 0.07), 0.7)]

# ------------------------------------------------------------ assemble ---
allV, allF, allW, allM, allUV = [], [], [], [], []
base = 0
for pv, pf, pw, pm, puv in parts:
    allV.append(pv)
    allF += [list(np.asarray(f) + base) for f in pf]
    allW.append(pw)
    allM.append(np.asarray(pm))
    allUV.append(puv if puv is not None else np.zeros((len(pv), 2)))
    base += len(pv)
AV_, AW_, AUV = np.concatenate(allV), np.concatenate(allW), np.concatenate(allUV)
AM = np.concatenate(allM)
me = bpy.data.meshes.new("Walker")
me.from_pydata(AV_.tolist(), [], [list(map(int, f)) for f in allF])
for m in MATS:
    me.materials.append(m)
me.polygons.foreach_set("material_index", AM.astype(np.int32))
me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool))
uvl = me.uv_layers.new(name="UV")
li = np.zeros(len(me.loops), int)
me.loops.foreach_get("vertex_index", li)
uvl.data.foreach_set("uv", AUV[li].ravel())
me.update()
ob = bpy.data.objects.new("Walker", me)
scn.collection.objects.link(ob)
for k, n in enumerate(KEEP):
    vg = ob.vertex_groups.new(name=n)
    nz = np.where(AW_[:, k] > 1e-4)[0]
    for i in nz:
        vg.add([int(i)], float(AW_[i, k]), "REPLACE")
ob.parent = arm
mod = ob.modifiers.new("Armature", "ARMATURE")
mod.object = arm
tris = sum(len(p.vertices) - 2 for p in me.polygons)
print(f"WALKER verts={len(me.vertices)} tris={tris}")

# ------------------------------------------------------------ animation ---
BMAT = {b.name: b.matrix_local.to_3x3() for b in arm_data.bones}
ORDER = KEEP  # parents precede children
D2R = math.pi / 180


def Rx(a): return Matrix.Rotation(a * D2R, 3, "X")
def Ry(a): return Matrix.Rotation(a * D2R, 3, "Y")
def Rz(a): return Matrix.Rotation(a * D2R, 3, "Z")


FOOT_REST = {n: KPOS[n].z for s in SIDES for n in (f"{s}_foot", f"{s}_ball")}


def apply_pose(D, root_loc):
    """D: bone -> world-axis rotation applied after the parent's pose."""
    G = {}
    for n in ORDER:
        Gp = G[KPAR[n]] if KPAR[n] else Matrix.Identity(3)
        Dn = D.get(n, Matrix.Identity(3))
        G[n] = Dn @ Gp
        R = Gp.inverted() @ Dn @ Gp
        B = BMAT[n]
        pb = arm.pose.bones[n]
        pb.rotation_mode = "QUATERNION"
        pb.rotation_quaternion = (B.inverted() @ R @ B).to_quaternion()
    pr = arm.pose.bones["root"]
    pr.location = BMAT["root"].inverted() @ Vector(root_loc)
    bpy.context.view_layer.update()
    # pin: lowest foot contact point returns to its rest height
    d = min(arm.pose.bones[n].head.z - FOOT_REST[n] for n in FOOT_REST)
    root_loc = Vector(root_loc) - Vector((0, 0, d))
    pr.location = BMAT["root"].inverted() @ root_loc
    bpy.context.view_layer.update()


def key_all(f):
    for n in KEEP:
        pb = arm.pose.bones[n]
        pb.keyframe_insert("rotation_quaternion", frame=f)
    arm.pose.bones["root"].keyframe_insert("location", frame=f)


ARM_DOWN = 52  # rest arms are ~35deg below horizontal; this brings them to the sides


def walk_pose(ph):
    D = {}
    D["root"] = Rz(5 * math.sin(ph)) @ Ry(2.5 * math.cos(ph))
    D["c_spine1"] = Rz(-3 * math.sin(ph))
    D["c_spine2"] = Rz(-3 * math.sin(ph)) @ Rx(-3)
    D["c_neck"] = Rz(2 * math.sin(ph))
    for s, p in (("l", ph), ("r", ph + math.pi)):
        th = 21 * math.sin(p)                      # thigh, forward +
        k = 6 + 55 * max(0.0, math.cos(p - 0.6)) ** 1.3  # knee flex in swing
        D[f"{s}_upleg"] = Rx(-th)
        D[f"{s}_lowleg"] = Rx(k)
        toe = -12 * max(0.0, math.sin(p)) ** 2 + 18 * max(0.0, -math.sin(p + 0.6)) ** 4
        D[f"{s}_foot"] = Rx((th - k) * 0.85 + toe)
        sg = 1 if s == "l" else -1
        sw = -16 * math.sin(p)                     # arm swings opposite the leg
        D[f"{s}_clavicle"] = Ry(sg * 6)
        D[f"{s}_uparm"] = Rx(-sw) @ Ry(sg * (ARM_DOWN - 6))
        D[f"{s}_lowarm"] = Rx(-(14 + 10 * max(0.0, -math.sin(p))))
    return D, (0.012 * math.sin(ph), 0, 0)


def idle_pose(ph):
    D = {}
    D["root"] = Ry(1.2 * math.sin(ph))
    b = math.sin(2 * ph)
    D["c_spine1"] = Rx(-0.8 * b)
    D["c_spine2"] = Rx(-1.2 * b)
    D["c_head"] = Rz(6 * math.sin(ph + 0.8)) @ Rx(-2 * math.sin(ph))
    for s in SIDES:
        sg = 1 if s == "l" else -1
        D[f"{s}_upleg"] = Ry(-sg * 1.0)
        D[f"{s}_clavicle"] = Ry(sg * (5 + 0.6 * b))
        D[f"{s}_uparm"] = Rx(-4) @ Ry(sg * (ARM_DOWN - 5))
        D[f"{s}_lowarm"] = Rx(-16)
    return D, (0.01 * math.sin(ph), 0, 0)


arm.animation_data_create()
CLIPS = {"walk": (walk_pose, 30), "idle": (idle_pose, 120)}
foot_track = []
for name, (fn, N) in CLIPS.items():
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    arm.animation_data.action = act
    for f in range(N + 1):
        D, loc = fn(2 * math.pi * f / N)
        apply_pose(D, loc)
        key_all(f)
        if name == "walk":
            foot_track.append([(arm.pose.bones[n].head.y, arm.pose.bones[n].head.z)
                               for n in ("l_foot", "r_foot")])
    tr = arm.animation_data.nla_tracks.new()
    tr.name = name
    tr.strips.new(name, 0, act)
arm.animation_data.action = None

# stride speed: stance foot (the lower one) moves backward at walking speed
ft = np.array(foot_track)  # (31, 2, 2)
v = []
for f in range(30):
    i = int(np.argmin(ft[f, :, 1]))
    v.append((ft[f + 1, i, 0] - ft[f, i, 0]) * 30)
print(f"WALKER walk speed (stance foot) = {np.median(v):.3f} m/s; per-frame {np.round(v, 2).tolist()}")

for pb in arm.pose.bones:
    pb.rotation_quaternion = (1, 0, 0, 0)
    pb.location = (0, 0, 0)

# --------------------------------------------------------------- export ---
bpy.ops.object.select_all(action="DESELECT")
arm.select_set(True)
ob.select_set(True)
bpy.context.view_layer.objects.active = arm
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True,
                          export_animations=True, export_animation_mode="ACTIONS",
                          export_skins=True, export_morph=False, export_apply=False,
                          export_yup=True, export_texcoords=True, export_normals=True,
                          export_materials="EXPORT", export_image_format="AUTO",
                          export_extras=False, export_def_bones=True)
print("WALKER wrote", OUT, os.path.getsize(OUT), "bytes")

# -------------------------------------------------------------- preview ---
if PREVIEW:
    os.makedirs(PREVIEW, exist_ok=True)
    scn.render.engine = "BLENDER_WORKBENCH"
    scn.display.shading.light = "STUDIO"
    scn.display.shading.color_type = "TEXTURE"
    scn.render.resolution_x, scn.render.resolution_y = 1000, 1000
    w = bpy.data.worlds.new("W")
    scn.world = w
    cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
    scn.collection.objects.link(cam)
    scn.camera = cam
    cam.data.lens = 50

    def shoot(path, loc, target=(0, 0, 0.9)):
        cam.location = loc
        d = Vector(target) - Vector(loc)
        cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
        scn.render.filepath = path
        bpy.ops.render.render(write_still=True)

    for name, frames in (("walk", (0, 8, 15, 23)), ("idle", (0,))):
        arm.animation_data.action = bpy.data.actions[name]
        for f in frames:
            scn.frame_set(f)
            shoot(f"{PREVIEW}/{name}_{f:02d}_front.png", (1.2, -4.2, 1.3))
            shoot(f"{PREVIEW}/{name}_{f:02d}_side.png", (4.4, 0, 1.0))
    arm.animation_data.action = bpy.data.actions["idle"]
    scn.frame_set(0)
    shoot(f"{PREVIEW}/head.png", (0.35, -0.9, 1.68), (0, 0, 1.6))
    shoot(f"{PREVIEW}/back.png", (-1.0, 4.0, 1.4))
