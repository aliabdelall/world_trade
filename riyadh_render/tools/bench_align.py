"""Score a photogrammetry alignment against the ground truth the render knew.

Structure-from-motion recovers a scene only up to a similarity: the whole reconstruction can be
rotated, translated and uniformly rescaled without changing a single reprojection. So comparing
recovered camera positions to truth directly is meaningless. This fits the best similarity
(Umeyama, with scale) from the recovered centres onto the true ones, then reports what is left.
Whatever residual survives that fit is real error.

Usage:
  python3 bench_align.py <truth.json> <colmap-sparse-dir> <out.json> [label]
"""
import json, os, struct, sys
import numpy as np

TRUTH, SPARSE, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
LABEL = sys.argv[4] if len(sys.argv) > 4 else os.path.basename(os.path.dirname(TRUTH))

# ------------------------------------------------------------------ COLMAP reader
# Deliberately independent of the engine's own loader: the benchmark should not share code with
# the thing it is measuring.

def qvec2rot(q):
    w, x, y, z = q
    return np.array([
        [1 - 2 * (y * y + z * z), 2 * (x * y - w * z),     2 * (x * z + w * y)],
        [2 * (x * y + w * z),     1 - 2 * (x * x + z * z), 2 * (y * z - w * x)],
        [2 * (x * z - w * y),     2 * (y * z + w * x),     1 - 2 * (x * x + y * y)]])


def read_images_bin(path):
    out = {}
    with open(path, "rb") as f:
        (n,) = struct.unpack("<Q", f.read(8))
        for _ in range(n):
            _id, qw, qx, qy, qz, tx, ty, tz, cam = struct.unpack("<idddddddi", f.read(64))
            name = b""
            while True:
                c = f.read(1)
                if c == b"\x00":
                    break
                name += c
            (npt,) = struct.unpack("<Q", f.read(8))
            f.read(npt * 24)
            out[name.decode()] = (np.array([qw, qx, qy, qz]), np.array([tx, ty, tz]), cam)
    return out


def read_images_txt(path):
    out = {}
    lines = [l for l in open(path) if l.strip() and not l.startswith("#")]
    for i in range(0, len(lines), 2):            # every second line is the 2D track list
        p = lines[i].split()
        q = np.array([float(x) for x in p[1:5]])
        t = np.array([float(x) for x in p[5:8]])
        out[p[9]] = (q, t, int(p[8]))
    return out


def read_cameras(sparse):
    """Return {camera_id: (model, width, height, params)} from whichever form is present."""
    txt = os.path.join(sparse, "cameras.txt")
    if os.path.exists(txt):
        cams = {}
        for l in open(txt):
            if l.startswith("#") or not l.strip():
                continue
            p = l.split()
            cams[int(p[0])] = (p[1], int(p[2]), int(p[3]), [float(x) for x in p[4:]])
        return cams
    binp = os.path.join(sparse, "cameras.bin")
    if not os.path.exists(binp):
        return {}
    MODELS = {0: ("SIMPLE_PINHOLE", 3), 1: ("PINHOLE", 4), 2: ("SIMPLE_RADIAL", 4),
              3: ("RADIAL", 5), 4: ("OPENCV", 8), 5: ("OPENCV_FISHEYE", 8),
              6: ("FULL_OPENCV", 12), 7: ("FOV", 5), 8: ("SIMPLE_RADIAL_FISHEYE", 4),
              9: ("RADIAL_FISHEYE", 5), 10: ("THIN_PRISM_FISHEYE", 12)}
    cams = {}
    with open(binp, "rb") as f:
        (n,) = struct.unpack("<Q", f.read(8))
        for _ in range(n):
            cid, model, w, h = struct.unpack("<iiQQ", f.read(24))
            name, npar = MODELS.get(model, ("UNKNOWN", 4))
            par = struct.unpack("<" + "d" * npar, f.read(8 * npar))
            cams[cid] = (name, w, h, list(par))
    return cams


def find_sparse(root):
    for dp, _dn, fn in os.walk(root):
        if "images.bin" in fn or "images.txt" in fn:
            return dp
    return None


# ------------------------------------------------------------------ truth
T = json.load(open(TRUTH))
CVFLIP = np.diag([1.0, -1.0, -1.0])      # Blender camera (-Z fwd, +Y up) -> OpenCV (+Z fwd, +Y down)

truth = {}
for im in T["images"]:
    M = np.array(im["matrix_world"], dtype=np.float64)   # camera-to-world, Blender axes
    truth[im["name"]] = (M[:3, 3].copy(), M[:3, :3] @ CVFLIP)

# ------------------------------------------------------------------ estimate
sp = find_sparse(SPARSE)
if sp is None:
    raise SystemExit("no COLMAP sparse model (images.bin/.txt) under " + SPARSE)
est_raw = (read_images_bin(os.path.join(sp, "images.bin"))
           if os.path.exists(os.path.join(sp, "images.bin"))
           else read_images_txt(os.path.join(sp, "images.txt")))
cams = read_cameras(sp)

names = [n for n in sorted(truth) if n in est_raw]
missing = [n for n in sorted(truth) if n not in est_raw]

if len(names) < 3:
    json.dump({"label": LABEL, "total": len(truth), "registered": len(names),
               "missing": missing, "failed": True,
               "reason": "fewer than 3 photos registered; no similarity fit is possible"},
              open(OUT, "w"), indent=1)
    raise SystemExit("only %d/%d registered - wrote failure record" % (len(names), len(truth)))

Ct = np.array([truth[n][0] for n in names])                       # true centres, metres
Rt = np.array([truth[n][1] for n in names])                       # true camera-to-world (CV)

Ce, Re = [], []
for n in names:
    q, t, _c = est_raw[n]
    Rw2c = qvec2rot(q)
    Ce.append(-Rw2c.T @ t)
    Re.append(Rw2c.T)
Ce, Re = np.array(Ce), np.array(Re)

# ------------------------------------------------------------------ Umeyama, with scale
def umeyama(src, dst):
    """Least-squares similarity taking src onto dst. Returns scale, rotation, translation."""
    mu_s, mu_d = src.mean(0), dst.mean(0)
    S, D = src - mu_s, dst - mu_d
    C = (D.T @ S) / len(src)
    U, sig, Vt = np.linalg.svd(C)
    W = np.eye(3)
    if np.linalg.det(U) * np.linalg.det(Vt) < 0:          # keep it a rotation, not a reflection
        W[2, 2] = -1
    R = U @ W @ Vt
    var_s = (S ** 2).sum() / len(src)
    s = float((sig * np.diag(W)).sum() / var_s)
    return s, R, mu_d - s * R @ mu_s


s, R, t = umeyama(Ce, Ct)
Ca = (s * (R @ Ce.T).T) + t                                # recovered centres, in true metres
pos_err = np.linalg.norm(Ca - Ct, axis=1)

rot_err = []
for i in range(len(names)):
    Ra = R @ Re[i]
    M = Ra.T @ Rt[i]
    c = (np.trace(M) - 1.0) / 2.0
    rot_err.append(float(np.degrees(np.arccos(np.clip(c, -1.0, 1.0)))))
rot_err = np.array(rot_err)

# Baseline for context: how big is the survey? An error of 10 cm means something different on a
# 50 m orbit than on a 5 km one.
extent = float(np.linalg.norm(Ct.max(0) - Ct.min(0)))

cam_true = T["camera"]
cam_got = None
for cid, (model, w, h, par) in cams.items():
    cam_got = {"model": model, "width": w, "height": h, "params": par}
    # Which parameter slot holds fy depends on the model. SIMPLE_* share one focal for both axes;
    # PINHOLE and OPENCV carry fx, fy separately, so a solver free to make pixels non-square can
    # absorb reconstruction error into the aspect ratio instead of into the geometry. Reporting
    # only fx hides that, so report both.
    if model in ("SIMPLE_PINHOLE", "SIMPLE_RADIAL", "RADIAL"):
        fx_got = fy_got = par[0]
    elif model in ("PINHOLE", "OPENCV", "FULL_OPENCV", "OPENCV_FISHEYE"):
        fx_got, fy_got = par[0], par[1]
    else:
        fx_got = fy_got = None
    if fx_got is not None:
        cam_got["fx"], cam_got["fy"] = fx_got, fy_got
        cam_got["fx_true"] = cam_true["fx"]
        cam_got["fy_true"] = cam_true.get("fy", cam_true["fx"])
        cam_got["fx_err_pct"] = 100.0 * (fx_got - cam_got["fx_true"]) / cam_got["fx_true"]
        cam_got["fy_err_pct"] = 100.0 * (fy_got - cam_got["fy_true"]) / cam_got["fy_true"]
        cam_got["aspect_got"] = fy_got / fx_got
        cam_got["aspect_true"] = cam_got["fy_true"] / cam_got["fx_true"]
    break

# Where does the surviving error point? A residual that is mostly radial about the orbit centre
# means the recovered orbit has the wrong radius; mostly vertical means the altitude profile is
# wrong; mostly tangential means cameras slid along the path. Random noise spreads over all three.
# This is the difference between a systematic modelling error and measurement scatter, so split it.
resid = Ca - Ct
centre = np.array(T["orbit"]["centre"], dtype=float) if T.get("orbit") else Ct.mean(0)
decomp = None
if len(Ct) >= 3:
    rad = Ct - centre
    rad[:, 2] = 0.0
    n = np.linalg.norm(rad, axis=1, keepdims=True)
    ok = (n[:, 0] > 1e-6)
    if ok.sum() >= 3:
        u_r = np.zeros_like(rad)
        u_r[ok] = rad[ok] / n[ok]
        u_t = np.stack([-u_r[:, 1], u_r[:, 0], np.zeros(len(u_r))], axis=1)
        r_rad = (resid * u_r).sum(1)[ok]
        r_tan = (resid * u_t).sum(1)[ok]
        r_ver = resid[ok, 2]
        rms = lambda a: float(np.sqrt((a ** 2).mean()))
        decomp = {"radial_rms_m": rms(r_rad), "tangential_rms_m": rms(r_tan),
                  "vertical_rms_m": rms(r_ver),
                  "radial_mean_m": float(r_rad.mean()),
                  "vertical_mean_m": float(r_ver.mean()),
                  "note": "residual after similarity alignment, resolved about the orbit centre; "
                          "a non-zero mean is a systematic bias, the rms is the spread"}

pct = lambda a, q: float(np.percentile(a, q))
res = {
    "label": LABEL,
    "failed": False,
    "total": len(truth),
    "registered": len(names),
    "missing": missing,
    "survey": {"extent_m": extent, "orbit": T.get("orbit"), "haze": T.get("haze"),
               "samples": T.get("samples"), "width": T["width"], "height": T["height"]},
    "similarity": {"scale_est_to_true": s,
                   "note": "SfM is scale-free, so this number is the reconstruction's arbitrary "
                           "unit expressed in metres, not an error"},
    "position_m": {"median": float(np.median(pos_err)), "mean": float(pos_err.mean()),
                   "p90": pct(pos_err, 90), "max": float(pos_err.max()),
                   "rms": float(np.sqrt((pos_err ** 2).mean()))},
    "position_rel_ppm": {"median": float(np.median(pos_err)) / extent * 1e6,
                         "max": float(pos_err.max()) / extent * 1e6},
    "rotation_deg": {"median": float(np.median(rot_err)), "mean": float(rot_err.mean()),
                     "p90": pct(rot_err, 90), "max": float(rot_err.max())},
    "camera": cam_got,
    "residual_axes": decomp,
    "frames": [{"name": names[i],
                "pos_err_m": float(pos_err[i]), "rot_err_deg": float(rot_err[i]),
                "true": Ct[i].tolist(), "est": Ca[i].tolist()} for i in range(len(names))],
}
json.dump(res, open(OUT, "w"), indent=1)

print(f"[{LABEL}] registered {len(names)}/{len(truth)}   extent {extent:.0f} m")
print(f"  position  median {np.median(pos_err)*100:.1f} cm   p90 {pct(pos_err,90)*100:.1f} cm   "
      f"max {pos_err.max()*100:.1f} cm   ({np.median(pos_err)/extent*1e6:.0f} ppm of extent)")
print(f"  rotation  median {np.median(rot_err):.4f} deg   p90 {pct(rot_err,90):.4f}   "
      f"max {rot_err.max():.4f}")
if cam_got and "fx_err_pct" in cam_got:
    print(f"  focal     fx {cam_got['fx']:.1f} vs {cam_got['fx_true']:.1f} "
          f"({cam_got['fx_err_pct']:+.2f}%)   "
          f"fy {cam_got['fy']:.1f} vs {cam_got['fy_true']:.1f} "
          f"({cam_got['fy_err_pct']:+.2f}%)")
if decomp:
    print(f"  residual  radial {decomp['radial_rms_m']:.2f} m rms "
          f"(mean {decomp['radial_mean_m']:+.2f})   "
          f"tangential {decomp['tangential_rms_m']:.2f}   "
          f"vertical {decomp['vertical_rms_m']:.2f} (mean {decomp['vertical_mean_m']:+.2f})")
if missing:
    print(f"  not registered: {len(missing)} -> {missing[:6]}")
