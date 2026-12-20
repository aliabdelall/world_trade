"""Build a rigged, animated superhero character from Meta's Momentum Human Rig
(MHR v1.2.2, Apache-2.0) and export a GLB.

No Epic / MetaHuman / Unreal data is used.  Inputs are MHR `rig.npz` + `lod3.npz`.

    MHR_ASSETS=/path/to/assets blender -b --factory-startup \
        --python make_hero_mhr.py -- out.glb [preview_dir]

How the figure is built
  1. Physique: the 117 MHR identity shape vectors are driven by coefficients solved
     in tools/solve.py against measured anthropometric targets (shoulder breadth,
     chest depth, limb girths) rather than chosen by eye.  See hero/README.md.
  2. Proportion: a piecewise-linear vertical remap lengthens the legs and torso and
     holds the head nearly fixed, taking the figure from 7.6 to ~8.2 heads tall.
     The SAME remap is applied to the mesh and to the joint rest positions, so the
     bind pose stays consistent.
  3. Costume: the body mesh IS the suit (material regions, no offset shell, so there
     is no poke-through).  Separate geometry only for the cape, belt and emblem.
  4. Cape: four extra bones chained off c_spine3, with a travelling-wave animation.
  5. Clips: `idle` (4 s loop), `fly` (2 s loop), `land` (1.2 s, one-shot).
"""
import bpy, os, sys, math
import numpy as np
from mathutils import Matrix, Vector

A = os.environ.get("MHR_ASSETS", "/root/Humanoit/PrivateAssets/Models/Momentum/assets")
HERE = os.path.dirname(os.path.abspath(__file__))
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = argv[0] if argv else "/tmp/hero.glb"
PREVIEW = argv[1] if len(argv) > 1 else None

rig = np.load(os.path.join(A, "rig.npz"))
lod = np.load(os.path.join(A, "lod3.npz"))
NAMES = [str(n) for n in rig["joint_names"]]
PAR = rig["joint_parents"].astype(int)
IBP = rig["inverse_bind_pose"].astype(np.float64)


def qrot(q, v):
    u, w = q[:3], q[3]
    return v + 2 * np.cross(u, np.cross(u, v) + w * v)


# ------------------------------------------------- physique + proportion ---
# joint rest positions in MHR space (cm, y-up, facing +z)
JM = np.array([-qrot(np.r_[-b[3:6], b[6]], b[:3]) / b[7] for b in IBP])
VM = lod["base_shape"].astype(np.float64)
SV = lod["shape_vectors"].astype(np.float64)

cpath = os.path.join(HERE, "shape_coeffs.npy")
if os.path.exists(cpath):
    C = np.load(cpath)
    VM = VM + np.tensordot(C, SV, axes=1)
    print(f"HERO physique: {int((np.abs(C) > 0.05).sum())} shape vectors active, "
          f"|c|={np.linalg.norm(C):.2f}, max|c|={np.abs(C).max():.2f}")
else:
    print("HERO WARNING: shape_coeffs.npy missing, using the average MHR body")

NI = {n: i for i, n in enumerate(NAMES)}

# ---- anatomical sculpt ----------------------------------------------------
# The MHR identity space is a space of REAL human variation and cannot reach comic
# proportions: solve.py shows no shape vector raises the shoulder:waist ratio, and the
# best fit within +-3 sd tops out at V = 1.26 against a heroic ~1.5.  The remaining
# silhouette is therefore built explicitly, as muscle-group displacement fields.
FACES = lod["faces"].astype(int)
SIDX, SWT = lod["skin_indices"].astype(int), lod["skin_weights"].astype(np.float64)
DOMJ = np.array([NAMES[SIDX[i, SWT[i].argmax()]] for i in range(len(VM))])


def _fold(n):
    for t in ("_twist0_proc", "_twist1_proc", "_twist2_proc", "_twist3_proc",
              "_twist4_proc", "_twist"):
        n = n.replace(t, "")
    for f in ("pinky", "ring", "middle", "index", "thumb"):
        if f in n:
            return n[:2] + "wrist"
    return n[:-5] if n.endswith("_null") else n


SEGN = np.array([_fold(n) for n in DOMJ])


def vnormals(V, F):
    N = np.zeros_like(V)
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    for k in range(3):
        np.add.at(N, F[:, k], fn)
    L = np.linalg.norm(N, axis=1, keepdims=True)
    return N / np.maximum(L, 1e-9)


def _sstep(t):
    t = np.clip(t, 0.0, 1.0)
    return t * t * (3 - 2 * t)


def bulge(V, N, centre, radius, amount, segs=None, direction=None, aniso=(1, 1, 1)):
    d = (V - np.asarray(centre, float)) / np.asarray(aniso, float)
    w = _sstep(1.0 - np.linalg.norm(d, axis=1) / radius)
    if segs is not None:
        w = w * np.isin(SEGN, segs)
    if w.max() <= 0:
        return V
    dirs = N if direction is None else np.broadcast_to(np.asarray(direction, float), V.shape)
    return V + dirs * (amount * w)[:, None]


def lateral(V, centre, radius, amount, segs=None, aniso=(1, 1, 1)):
    """push outward in +-x: the main V-taper driver (lats, deltoids)"""
    d = (V - np.asarray(centre, float)) / np.asarray(aniso, float)
    w = _sstep(1.0 - np.linalg.norm(d, axis=1) / radius)
    if segs is not None:
        w = w * np.isin(SEGN, segs)
    out = V.copy()
    out[:, 0] += np.sign(V[:, 0]) * amount * w
    return out


def sculpt(V):
    TORSO_S = ["root", "c_spine0", "c_spine1", "c_spine2", "c_spine3"]
    ysp3, ysp1, ysp0 = JM[NI["c_spine3"], 1], JM[NI["c_spine1"], 1], JM[NI["c_spine0"], 1]
    # waist taper first, about the body axis
    w = _sstep(1.0 - np.abs(V[:, 1] - (ysp0 + ysp1) / 2) / 13.0) * np.isin(SEGN, TORSO_S)
    V = V.copy()
    V[:, 0] *= (1 - 0.085 * w)
    V[:, 2] *= (1 - 0.075 * w)
    for _ in range(2):                                   # two light passes
        N = vnormals(V, FACES)
        for s in (1, -1):
            ua = JM[NI[("l" if s > 0 else "r") + "_uparm"]]
            la = JM[NI[("l" if s > 0 else "r") + "_lowarm"]]
            wr = JM[NI[("l" if s > 0 else "r") + "_wrist"]]
            ul = JM[NI[("l" if s > 0 else "r") + "_upleg"]]
            ll = JM[NI[("l" if s > 0 else "r") + "_lowleg"]]
            ft = JM[NI[("l" if s > 0 else "r") + "_foot"]]
            sd = ("l" if s > 0 else "r")
            V = bulge(V, N, ua, 8.5, 1.25, [f"{sd}_uparm", f"{sd}_clavicle"] + TORSO_S)
            V = lateral(V, ua, 10.5, 1.9, [f"{sd}_uparm", f"{sd}_clavicle"])
            V = bulge(V, N, [s * 6.5, ysp3 - 6.0, 8.0], 9.5, 0.85, TORSO_S)      # pec
            V = lateral(V, [s * 10.0, ysp3 - 13.0, -1.0], 12.5, 1.45, TORSO_S)   # lat
            V = bulge(V, N, [s * 5.0, ysp3 + 2.0, -3.0], 8.0, 0.55, TORSO_S)     # trap
            V = bulge(V, N, (ua + la) / 2, 6.2, 0.70, [f"{sd}_uparm"])           # bicep
            V = bulge(V, N, la + (wr - la) * 0.30, 5.2, 0.52, [f"{sd}_lowarm"])  # forearm
            V = bulge(V, N, ul + (ll - ul) * 0.40, 9.5, 0.75, [f"{sd}_upleg"])   # quad
            V = bulge(V, N, ll + (ft - ll) * 0.28, 7.0, 0.70, [f"{sd}_lowleg"])  # calf
    return V


VM = sculpt(VM)
try:
    sys.path.insert(0, HERE)
    import anthro
    _b, _h = anthro.measure(anthro.BASE), anthro.measure(VM)
    print("HERO physique vs the average MHR male (cm, before the proportion remap):")
    for _k in ("shoulder_br", "chest_br", "chest_dp", "waist_br", "waist_dp", "hip_br",
               "uparm_g", "forearm_g", "thigh_g", "calf_g", "bideltoid", "V_ratio"):
        print(f"   {_k:12s} {_b[_k]:7.2f} -> {_h[_k]:7.2f}  ({_h[_k]-_b[_k]:+.2f})")
except Exception as _e:
    print("HERO measurement skipped:", _e)
Y_ROOT = JM[NI["root"], 1]
Y_SP3 = JM[NI["c_spine3"], 1]
Y_MIN, Y_MAX = VM[:, 1].min(), VM[:, 1].max()
S_LEG, S_TORSO, S_HEAD = 1.165, 1.105, 1.015    # vertical stretch per region
S_GIRTH = 1.085                                  # x/z, keeps the figure from going lanky
S_SKULL = 1.015 / 1.085                          # head shrunk relative to the body


def remap_y(y):
    """continuous piecewise-linear vertical stretch, anchored at the feet"""
    y = np.asarray(y, dtype=np.float64)
    a = np.clip(y, Y_MIN, Y_ROOT) - Y_MIN
    b = np.clip(y, Y_ROOT, Y_SP3) - Y_ROOT
    c = np.clip(y, Y_SP3, None) - Y_SP3
    return Y_MIN + S_LEG * a + S_TORSO * b + S_HEAD * c


def smoothstep(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


Y_NECK = JM[NI["c_neck"], 1]
Y_HEADJ = JM[NI["c_head"], 1]


def proportion(P):
    """apply the same remap to any point set: mesh vertices or joint positions"""
    P = np.array(P, dtype=np.float64)
    out = P.copy()
    out[:, 1] = remap_y(P[:, 1])
    out[:, 0] *= S_GIRTH
    out[:, 2] *= S_GIRTH
    # shrink the skull about the neck so the head reads smaller => taller-looking figure
    t = smoothstep((P[:, 1] - Y_NECK) / max(Y_HEADJ - Y_NECK, 1e-6))[:, None]
    piv = np.array([0.0, remap_y(Y_NECK), 0.0])
    f = 1.0 + t * (S_SKULL - 1.0)
    out = piv + (out - piv) * f
    return out


VM = proportion(VM)
JM = proportion(JM)
print(f"HERO stature {VM[:,1].max()-VM[:,1].min():.1f} cm")


def conv(p):  # MHR cm, y-up, +z forward -> Blender m, z-up, -y forward
    p = np.asarray(p, dtype=np.float64)
    return np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1) / 100.0


JPOS = conv(JM)
V = conv(VM)
F = lod["faces"].astype(int)
SI, SW = lod["skin_indices"].astype(int), lod["skin_weights"].astype(np.float64)

SIDES = ("l", "r")
MHR_KEEP = ["root", "c_spine0", "c_spine1", "c_spine2", "c_spine3", "c_neck", "c_head"]
for s in SIDES:
    MHR_KEEP += [f"{s}_clavicle", f"{s}_uparm", f"{s}_lowarm", f"{s}_wrist",
                 f"{s}_upleg", f"{s}_lowleg", f"{s}_foot", f"{s}_ball"]
NCAPE = 4
CAPE_B = [f"cape{i}" for i in range(NCAPE)]
KEEP = MHR_KEEP + CAPE_B
KI = {n: i for i, n in enumerate(KEEP)}


def kept_of(j):
    while j >= 0 and NAMES[j] not in KI:
        j = PAR[j]
    return KI[NAMES[j]] if j >= 0 else KI["root"]


JMAP = np.array([kept_of(j) for j in range(len(NAMES))])
KPAR = {}
for n in MHR_KEEP:
    j = PAR[NAMES.index(n)]
    KPAR[n] = MHR_KEEP[kept_of(j)] if (j >= 0 and n != "root") else None
KPOS = {n: Vector(JPOS[NAMES.index(n)]) for n in MHR_KEEP}

# ---- cape bone chain: hangs off the upper back, below the shoulder line
NECK_Z = KPOS["c_neck"].z
BACK_Y = max(V[:, 1]) * 0.45                     # +y is behind the figure
CAPE_TOP = Vector((0.0, BACK_Y, NECK_Z - 0.02))
CAPE_LEN = CAPE_TOP.z - min(KPOS["l_lowleg"].z, KPOS["r_lowleg"].z) * 0.55
for i, n in enumerate(CAPE_B):
    KPOS[n] = CAPE_TOP + Vector((0, 0.012 * i, -CAPE_LEN * i / NCAPE))
    KPAR[n] = "c_spine3" if i == 0 else CAPE_B[i - 1]

# ----------------------------------------------------------------- scene ---
bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene
scn.render.fps = 30

# ------------------------------------------------------------- armature ---
arm_data = bpy.data.armatures.new("HeroRig")
arm = bpy.data.objects.new("HeroRig", arm_data)
scn.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode="EDIT")
TAIL = {"root": "c_spine0", "c_spine0": "c_spine1", "c_spine1": "c_spine2",
        "c_spine2": "c_spine3", "c_spine3": "c_neck", "c_neck": "c_head"}
for s in SIDES:
    TAIL.update({f"{s}_clavicle": f"{s}_uparm", f"{s}_uparm": f"{s}_lowarm",
                 f"{s}_lowarm": f"{s}_wrist", f"{s}_upleg": f"{s}_lowleg",
                 f"{s}_lowleg": f"{s}_foot", f"{s}_foot": f"{s}_ball"})
for i in range(NCAPE - 1):
    TAIL[CAPE_B[i]] = CAPE_B[i + 1]
for n in KEEP:
    eb = arm_data.edit_bones.new(n)
    h = KPOS[n]
    if n in TAIL:
        t = KPOS[TAIL[n]]
        if (t - h).length < 0.02:
            t = h + Vector((0, 0, 0.1))
    elif n == "c_head":
        t = h + Vector((0, 0, 0.19))
    elif n == CAPE_B[-1]:
        t = h + Vector((0, 0.012, -CAPE_LEN / NCAPE))
    elif n.endswith("_wrist"):
        t = h + (h - KPOS[f"{n[0]}_lowarm"]).normalized() * 0.09
    else:
        t = h + Vector((0, -0.07, 0))
    eb.head, eb.tail = h, t
for n in KEEP:
    if KPAR[n]:
        arm_data.edit_bones[n].parent = arm_data.edit_bones[KPAR[n]]
bpy.ops.object.mode_set(mode="OBJECT")

# ---------------------------------------------------------- body weights ---
NV = len(V)
W = np.zeros((NV, len(KEEP)))
for k in range(SI.shape[1]):
    np.add.at(W, (np.arange(NV), JMAP[SI[:, k]]), SW[:, k])
W /= W.sum(1, keepdims=True)
DOM = W.argmax(1)


def bset(*names):
    return np.isin(DOM, [KI[n] for n in names])


HEADV = bset("c_head")
HANDS = bset("l_wrist", "r_wrist")
FEETV = bset("l_foot", "r_foot", "l_ball", "r_ball")
LOWARM = bset("l_lowarm", "r_lowarm")
LOWLEG = bset("l_lowleg", "r_lowleg")
TORSOV = bset("root", "c_spine0", "c_spine1", "c_spine2", "c_spine3")

# ------------------------------------------------------- material regions ---
MAT_SKIN, MAT_SUIT, MAT_DARK, MAT_GOLD, MAT_CAPE, MAT_EYE = range(6)

# face opening: an ellipse on the front of the head, in head-local coordinates
hv = V[HEADV]
hz_top, hz_bot = hv[:, 2].max(), hv[:, 2].min()
cz = hz_bot + 0.56 * (hz_top - hz_bot)
fy = hv[:, 1].min()                               # most forward point (-y is forward)
face = np.zeros(NV, bool)
ex, ez = 0.082, 0.072
q = ((V[:, 0] / ex) ** 2 + ((V[:, 2] - cz) / ez) ** 2)
face[HEADV & (q < 1.0) & (V[:, 1] < fy + 0.085)] = True

# a mask band across the eyes stays dark, so the cowl reads as a mask not a hood
eyeband = HEADV & (np.abs(V[:, 2] - (cz + 0.034)) < 0.013) & (V[:, 1] < fy + 0.080) \
    & (np.abs(V[:, 0]) < 0.075) & (q < 1.35)

# gauntlets: hands plus the lower third of the forearm
t_arm = np.zeros(NV)
for s in SIDES:
    a, b = KPOS[f"{s}_lowarm"], KPOS[f"{s}_wrist"]
    u = (b - a); L = u.length; u = u / L
    sel = DOM == KI[f"{s}_lowarm"]
    t_arm[sel] = ((V[sel] - np.array(a)) @ np.array(u)) / L
GLOVE = HANDS | (LOWARM & (t_arm > 0.62))

# boots: feet plus the lower half of the shin
t_leg = np.zeros(NV)
for s in SIDES:
    a, b = KPOS[f"{s}_lowleg"], KPOS[f"{s}_foot"]
    u = (b - a); L = u.length; u = u / L
    sel = DOM == KI[f"{s}_lowleg"]
    t_leg[sel] = ((V[sel] - np.array(a)) @ np.array(u)) / L
BOOT = FEETV | (LOWLEG & (t_leg > 0.45))

# belt band at the waist
z_waist = KPOS["c_spine0"].z
BELT = TORSOV & (np.abs(V[:, 2] - z_waist) < 0.045)

vmat = np.full(NV, MAT_SUIT)
vmat[GLOVE] = MAT_DARK
vmat[BOOT] = MAT_DARK
vmat[BELT] = MAT_GOLD
vmat[face] = MAT_SKIN
vmat[eyeband] = MAT_EYE
# face material wins per-face only if the whole face is skin, else the cowl colour
fm = np.where((vmat[F[:, 0]] == vmat[F[:, 1]]) & (vmat[F[:, 1]] == vmat[F[:, 2]]),
              vmat[F[:, 0]], MAT_SUIT)
print(f"HERO regions: face {face.sum()}  glove {GLOVE.sum()}  boot {BOOT.sum()}  belt {BELT.sum()}")

parts = [(V, F, W, fm, np.zeros((NV, 2)))]

# ----------------------------------------------------------------- cape ---
NU, NVv = 23, 15
cv, cf, cw = [], [], []
sh_v = V[(np.abs(V[:, 2] - KPOS["c_spine3"].z) < 0.07)]
sh_x = (np.abs(sh_v[:, 0]).max() if len(sh_v) else 0.22) * 0.80
for j in range(NVv):
    t = j / (NVv - 1)
    halfw = sh_x * (0.82 + 0.85 * t ** 1.5)                # clasp at the shoulders, flares below
    z = CAPE_TOP.z - CAPE_LEN * t
    for i in range(NU):
        u = i / (NU - 1) * 2 - 1
        x = u * halfw
        # wrap the cape around the back, and let the hem drift further out
        y = BACK_Y + 0.055 * (1 - u * u) * (1 - 0.55 * t) + 0.09 * t ** 2
        # vertical folds, deepening toward the hem, so it reads as cloth not card
        y += 0.020 * math.sin(3.5 * math.pi * u) * t ** 1.3
        z2 = z + 0.012 * (1 - u * u) * (1 - t) - 0.025 * (1 - u * u) * t ** 2
        cv.append((x, y, z2))
        f = min(t * NCAPE, NCAPE - 1e-6)      # the hem must keep full weight on the last bone
        i0 = min(int(f), NCAPE - 1)
        fr = f - i0
        row = np.zeros(len(KEEP))
        if i0 + 1 < NCAPE:
            row[KI[CAPE_B[i0]]] = 1 - fr
            row[KI[CAPE_B[i0 + 1]]] = fr
        else:
            row[KI[CAPE_B[i0]]] = 1.0
        # the top of the cape is pinned to the shoulders
        a = smoothstep((0.17 - t) / 0.17)
        row *= (1 - a)
        row[KI["c_spine3"]] += a
        cw.append(row / row.sum())
for j in range(NVv - 1):
    for i in range(NU - 1):
        a = j * NU + i
        cf.append((a, a + 1, a + NU + 1, a + NU))
cv = np.array(cv)
parts.append((cv, np.array(cf), np.array(cw), np.full(len(cf), MAT_CAPE),
              np.zeros((len(cv), 2))))

# ------------------------------------------------------- emblem + buckle ---
def plate(pts2d, centre, normal, up, thick=0.006, bone="c_spine2", mat=MAT_GOLD):
    """a flat badge standing slightly off the body surface"""
    n = np.array(normal, float); n /= np.linalg.norm(n)
    up = np.array(up, float); up -= n * (up @ n); up /= np.linalg.norm(up)
    right = np.cross(up, n)
    P = [np.array(centre) + right * p[0] + up * p[1] for p in pts2d]
    vs = [p + n * thick for p in P] + [p - n * thick * 0.4 for p in P]
    m = len(P)
    fs = [tuple(range(m))] + [tuple(range(2 * m - 1, m - 1, -1))]
    for i in range(m):
        j = (i + 1) % m
        fs.append((i, j, j + m, i + m))
    w = np.zeros((len(vs), len(KEEP)))
    w[:, KI[bone]] = 1
    return np.array(vs), fs, w, np.full(len(fs), mat), np.zeros((len(vs), 2))


chest = V[TORSOV & (V[:, 2] > KPOS["c_spine2"].z) & (V[:, 1] < 0)]
cy = chest[:, 1].min() if len(chest) else -0.12
cz_e = KPOS["c_spine3"].z - 0.055
S = 0.052
bolt = [(-0.45, 1.0), (0.42, 0.30), (0.08, 0.22), (0.55, -1.0),
        (-0.40, -0.18), (-0.06, -0.10)]
parts.append(plate([(x * S * 1.5, y * S * 1.5) for x, y in bolt],
                   (0, cy - 0.004, cz_e), (0, -1, 0), (0, 0, 1), bone="c_spine3"))
buck = [(-0.9, 0.5), (0.9, 0.5), (1.05, 0), (0.9, -0.5), (-0.9, -0.5), (-1.05, 0)]
bz = z_waist
by = V[TORSOV & (np.abs(V[:, 2] - bz) < 0.03)][:, 1].min()
parts.append(plate([(x * 0.035, y * 0.035) for x, y in buck],
                   (0, by - 0.004, bz), (0, -1, 0), (0, 0, 1), bone="c_spine0"))

# ------------------------------------------------------------ materials ---
def mat(name, rgb, rough=0.8, metal=0.0, double=False, emit=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bs = m.node_tree.nodes["Principled BSDF"]
    bs.inputs["Base Color"].default_value = (*rgb, 1)
    bs.inputs["Roughness"].default_value = rough
    bs.inputs["Metallic"].default_value = metal
    if emit:
        bs.inputs["Emission Color"].default_value = (*emit, 1)
        bs.inputs["Emission Strength"].default_value = 1.4
    m.use_backface_culling = not double
    return m


MATS = [None] * 6
MATS[MAT_SKIN] = mat("Skin", (0.47, 0.30, 0.21), 0.62)
MATS[MAT_SUIT] = mat("Suit", (0.055, 0.085, 0.26), 0.42, metal=0.15)
MATS[MAT_DARK] = mat("Gauntlets", (0.020, 0.028, 0.075), 0.35, metal=0.35)
MATS[MAT_GOLD] = mat("Emblem", (0.78, 0.56, 0.11), 0.26, metal=0.85)
MATS[MAT_CAPE] = mat("Cape", (0.44, 0.045, 0.075), 0.58, double=True)
MATS[MAT_EYE] = mat("Mask", (0.015, 0.02, 0.05), 0.3)

# ------------------------------------------------------------- assemble ---
allV, allF, allW, allM, allUV = [], [], [], [], []
base = 0
for pv, pf, pw, pm, puv in parts:
    allV.append(np.asarray(pv))
    allF += [list(np.asarray(f) + base) for f in pf]
    allW.append(np.asarray(pw))
    allM.append(np.asarray(pm))
    allUV.append(puv)
    base += len(pv)
AV_, AW_, AUV = np.concatenate(allV), np.concatenate(allW), np.concatenate(allUV)
AM = np.concatenate(allM)
me = bpy.data.meshes.new("Hero")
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
ob = bpy.data.objects.new("Hero", me)
scn.collection.objects.link(ob)
for k, n in enumerate(KEEP):
    vg = ob.vertex_groups.new(name=n)
    for i in np.where(AW_[:, k] > 1e-4)[0]:
        vg.add([int(i)], float(AW_[i, k]), "REPLACE")
ob.parent = arm
ob.modifiers.new("Armature", "ARMATURE").object = arm
tris = sum(len(p.vertices) - 2 for p in me.polygons)
print(f"HERO verts={len(me.vertices)} tris={tris}")

# ------------------------------------------------------------ animation ---
BMAT = {b.name: b.matrix_local.to_3x3() for b in arm_data.bones}
D2R = math.pi / 180
Rx = lambda a: Matrix.Rotation(a * D2R, 3, "X")
Ry = lambda a: Matrix.Rotation(a * D2R, 3, "Y")
Rz = lambda a: Matrix.Rotation(a * D2R, 3, "Z")
FOOT_REST = {n: KPOS[n].z for s in SIDES for n in (f"{s}_foot", f"{s}_ball")}


def apply_pose(D, root_loc, pin=True):
    G = {}
    for n in KEEP:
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
    if pin:
        d = min(arm.pose.bones[n].head.z - FOOT_REST[n] for n in FOOT_REST)
        pr.location = BMAT["root"].inverted() @ (Vector(root_loc) - Vector((0, 0, d)))
        bpy.context.view_layer.update()


def key_all(f):
    for n in KEEP:
        arm.pose.bones[n].keyframe_insert("rotation_quaternion", frame=f)
    arm.pose.bones["root"].keyframe_insert("location", frame=f)


ARM_DOWN = 52       # rest arms sit ~35 deg below horizontal; this drops them to the sides


def cape(D, ph, base_pitch, amp, phase=0.0, lead=0.9):
    """travelling wave down the cape chain"""
    for i, n in enumerate(CAPE_B):
        D[n] = Rx(base_pitch + amp * math.sin(ph - lead * i + phase))


def idle_pose(ph):
    """weight on both feet, chest out, fists closed, slow breathing"""
    D = {}
    b = math.sin(2 * ph)
    D["root"] = Ry(0.9 * math.sin(ph))
    D["c_spine0"] = Rx(-2.0)
    D["c_spine1"] = Rx(-2.4 - 0.7 * b)
    D["c_spine2"] = Rx(-1.6 - 0.9 * b)
    D["c_head"] = Rx(2.0) @ Rz(2.5 * math.sin(ph + 0.8))
    for s in SIDES:
        sg = 1 if s == "l" else -1
        D[f"{s}_upleg"] = Ry(-sg * 3.2) @ Rx(-1.5)
        D[f"{s}_lowleg"] = Rx(2.0)
        D[f"{s}_clavicle"] = Ry(sg * 9) @ Rz(-sg * 2)
        D[f"{s}_uparm"] = Rx(-5) @ Ry(sg * (ARM_DOWN - 11))
        D[f"{s}_lowarm"] = Rx(-21)
        D[f"{s}_wrist"] = Rx(-6)
    cape(D, ph, 4.0, 3.0)
    return D, (0.006 * math.sin(ph), 0, 0), True


def fly_pose(ph):
    """body pitched forward and horizontal, one arm extended, cape streaming"""
    D = {}
    s2 = math.sin(ph)
    D["root"] = Rx(-74) @ Rz(3 * s2)
    D["c_spine1"] = Rx(5)
    D["c_spine2"] = Rx(7)
    D["c_spine3"] = Rx(6)
    D["c_neck"] = Rx(22)
    D["c_head"] = Rx(16 + 2 * s2)
    # lead arm forward, trailing arm back along the body
    D["r_clavicle"] = Ry(-16) @ Rz(10)
    D["r_uparm"] = Ry(-(ARM_DOWN - 46)) @ Rx(-150 + 3 * s2) @ Rz(-6)
    D["r_lowarm"] = Rx(-10)
    D["l_clavicle"] = Ry(10)
    D["l_uparm"] = Ry(ARM_DOWN - 16) @ Rx(26 + 3 * s2)
    D["l_lowarm"] = Rx(-24)
    for s in SIDES:
        sg = 1 if s == "l" else -1
        D[f"{s}_upleg"] = Rx(6 + sg * 5 + 2 * s2) @ Ry(-sg * 3)
        D[f"{s}_lowleg"] = Rx(10 + sg * 9 + 3 * math.sin(ph + sg))
        D[f"{s}_foot"] = Rx(-26)
    cape(D, ph, 66.0, 13.0, lead=1.15)
    return D, (0, 0, 0.02 * math.sin(ph)), False


def land_pose(u):
    """one-shot: drop, three-point impact, rise. u in [0,1]"""
    if u < 0.34:                      # falling
        k = u / 0.34
        crouch, lean, armf = 0.10 * (1 - k), 16, -104 + 20 * k
        drop = 0.55 * (1 - k) ** 2
    elif u < 0.52:                    # impact
        k = (u - 0.34) / 0.18
        crouch, lean, armf = 0.30 * math.sin(k * math.pi * 0.8), 40 - 6 * k, -24 - 44 * k
        drop = 0.0
    else:                             # rise to the idle stance
        k = smoothstep_f((u - 0.52) / 0.48)
        crouch, lean, armf = 0.26 * (1 - k), 36 * (1 - k) + 2, -66 * (1 - k) - 5
        drop = 0.0
    D = {}
    D["root"] = Rx(-lean * 0.55)
    D["c_spine1"] = Rx(-lean * 0.20)
    D["c_spine2"] = Rx(-lean * 0.22)
    D["c_head"] = Rx(lean * 0.65)
    th = crouch * 300
    for s in SIDES:
        sg = 1 if s == "l" else -1
        D[f"{s}_upleg"] = Rx(-th * 0.72) @ Ry(-sg * (4 + crouch * 26))
        D[f"{s}_lowleg"] = Rx(th * 1.30)
        D[f"{s}_foot"] = Rx(th * 0.52)
        D[f"{s}_clavicle"] = Ry(sg * 9)
        D[f"{s}_uparm"] = Rx(armf * (1.0 if s == "r" else 0.45)) @ Ry(sg * (ARM_DOWN - 13))
        D[f"{s}_lowarm"] = Rx(-30 - crouch * 40)
    cape(D, u * 7.0, 10 + 54 * (1 - min(u / 0.4, 1.0)), 10.0, lead=1.0)
    return D, (0, 0, drop), (u >= 0.34)


def smoothstep_f(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


arm.animation_data_create()
LOOPS = {"idle": (idle_pose, 120), "fly": (fly_pose, 60)}
for name, (fn, N) in LOOPS.items():
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    arm.animation_data.action = act
    for f in range(N + 1):
        D, loc, pin = fn(2 * math.pi * f / N)
        apply_pose(D, loc, pin)
        key_all(f)
    tr = arm.animation_data.nla_tracks.new()
    tr.name = name
    tr.strips.new(name, 0, act)

NL = 36
act = bpy.data.actions.new("land")
act.use_fake_user = True
arm.animation_data.action = act
for f in range(NL + 1):
    D, loc, pin = land_pose(f / NL)
    apply_pose(D, loc, pin)
    key_all(f)
tr = arm.animation_data.nla_tracks.new()
tr.name = "land"
tr.strips.new("land", 0, act)
arm.animation_data.action = None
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
                          export_materials="EXPORT", export_extras=False,
                          export_def_bones=True)
print("HERO wrote", OUT, os.path.getsize(OUT), "bytes")

# -------------------------------------------------------------- preview ---
if PREVIEW:
    os.makedirs(PREVIEW, exist_ok=True)
    scn.render.engine = "BLENDER_WORKBENCH"
    scn.display.shading.light = "STUDIO"
    scn.display.shading.color_type = "MATERIAL"
    scn.render.resolution_x, scn.render.resolution_y = 900, 1200
    scn.world = bpy.data.worlds.new("W")
    cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
    scn.collection.objects.link(cam)
    scn.camera = cam
    cam.data.lens = 60

    def shoot(path, loc, target=(0, 0, 1.0)):
        cam.location = loc
        cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        scn.render.filepath = path
        bpy.ops.render.render(write_still=True)

    arm.animation_data.action = bpy.data.actions["idle"]
    scn.frame_set(0)
    shoot(f"{PREVIEW}/idle_front.png", (0.5, -5.0, 1.35))
    shoot(f"{PREVIEW}/idle_side.png", (5.0, -0.6, 1.25))
    shoot(f"{PREVIEW}/idle_back.png", (-0.8, 4.8, 1.45))
    shoot(f"{PREVIEW}/head.png", (0.30, -1.05, 1.86), (0, 0, 1.78))
    arm.animation_data.action = bpy.data.actions["fly"]
    for f in (0, 15, 30):
        scn.frame_set(f)
        shoot(f"{PREVIEW}/fly_{f:02d}.png", (2.6, -4.3, 1.5))
    arm.animation_data.action = bpy.data.actions["land"]
    for f in (12, 20, 30):
        scn.frame_set(f)
        shoot(f"{PREVIEW}/land_{f:02d}.png", (1.6, -4.6, 1.15))
