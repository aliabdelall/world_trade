"""Build a 3D Gaussian splat scene of a Riyadh district from the building footprints.

This is NOT a trained splat. It is generated analytically from geometry, so the viewer has
something real and standards-compliant to load while no GPU is available to train one. Every
Gaussian is placed on a surface the building data describes, flattened against that surface and
oriented to it, which is what a trained splat converges toward anyway.

Writes the compact .splat format (32 bytes per Gaussian) and optionally the standard
3DGS binary .ply, so the output opens in any Gaussian splat viewer, not only ours.

Usage:
  python3 make_splat.py <buildings.geojson> <out-basename> [--ply] [--budget N]
"""
import json, math, struct, sys, os
import numpy as np

SRC = sys.argv[1]
OUT = sys.argv[2]
WANT_PLY = "--ply" in sys.argv
BUDGET = int(sys.argv[sys.argv.index("--budget") + 1]) if "--budget" in sys.argv else 190_000

# Kingdom Centre, and a radius that holds the dense Olaya fabric around it.
LON0, LAT0 = 46.67250, 24.71140
RADIUS_M = 850.0

MPD_LAT = 111_320.0
MPD_LON = MPD_LAT * math.cos(math.radians(LAT0))

# Base colours per material class, linear-ish sRGB. Riyadh's palette is limestone and glass.
PALETTE = {
    "stone":    (0.76, 0.69, 0.57),
    "concrete": (0.70, 0.68, 0.64),
    "glass":    (0.42, 0.50, 0.58),
    "metal":    (0.60, 0.62, 0.65),
    "brick":    (0.66, 0.52, 0.42),
}
DEFAULT_COL = (0.73, 0.67, 0.57)
ROOF_TINT = 0.86          # roofs sit in shade relative to sunlit walls
GROUND_COL = (0.60, 0.54, 0.44)

rng = np.random.default_rng(7)


def to_local(lon, lat):
    return (lon - LON0) * MPD_LON, (lat - LAT0) * MPD_LAT


def load():
    d = json.load(open(SRC))
    out = []
    for f in d["features"]:
        g = f["geometry"]
        if g["type"] != "Polygon":
            continue
        ring = g["coordinates"][0]
        xy = np.array([to_local(c[0], c[1]) for c in ring], dtype=np.float64)
        if np.hypot(xy[:, 0].mean(), xy[:, 1].mean()) > RADIUS_M:
            continue
        p = f.get("properties", {})
        h = float(p.get("h") or 8.0)
        out.append((xy, max(h, 2.5), p.get("c") or "stone"))
    return out


def polygon_area(xy):
    x, y = xy[:, 0], xy[:, 1]
    return 0.5 * abs(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1)))


def point_in_poly(px, py, xy):
    """Even-odd test, vectorised over the query points."""
    inside = np.zeros(px.shape, dtype=bool)
    n = len(xy) - 1
    for i in range(n):
        x1, y1 = xy[i]
        x2, y2 = xy[i + 1]
        cond = ((y1 > py) != (y2 > py))
        with np.errstate(divide="ignore", invalid="ignore"):
            xint = (x2 - x1) * (py - y1) / (y2 - y1 + 1e-12) + x1
        inside ^= cond & (px < xint)
    return inside


def quat_from_basis(e1, e2, e3):
    """Quaternion (w,x,y,z) for the rotation whose columns are e1,e2,e3."""
    m = np.stack([e1, e2, e3], axis=-1)                      # (...,3,3)
    t = m[..., 0, 0] + m[..., 1, 1] + m[..., 2, 2]
    q = np.zeros(m.shape[:-2] + (4,))
    s = np.sqrt(np.maximum(t + 1.0, 1e-9)) * 2.0
    q[..., 0] = 0.25 * s
    q[..., 1] = (m[..., 2, 1] - m[..., 1, 2]) / s
    q[..., 2] = (m[..., 0, 2] - m[..., 2, 0]) / s
    q[..., 3] = (m[..., 1, 0] - m[..., 0, 1]) / s
    # The trace branch is enough here: every basis we build is right-handed and well conditioned.
    q /= np.linalg.norm(q, axis=-1, keepdims=True)
    return q


POS, SCL, ROT, COL = [], [], [], []


def emit(pos, e1, e2, e3, s1, s2, s3, col):
    n = len(pos)
    POS.append(pos)
    SCL.append(np.stack([np.full(n, s1) if np.isscalar(s1) else s1,
                         np.full(n, s2) if np.isscalar(s2) else s2,
                         np.full(n, s3) if np.isscalar(s3) else s3], axis=-1))
    ROT.append(quat_from_basis(e1, e2, e3))
    COL.append(col)


def build():
    bld = load()
    print(f"buildings within {RADIUS_M:.0f} m: {len(bld)}")

    # Surface area drives the budget split, so density is uniform across the scene.
    wall_area = sum(float(np.sum(np.linalg.norm(np.diff(xy, axis=0), axis=1))) * h for xy, h, _ in bld)
    roof_area = sum(polygon_area(xy) for xy, _, _ in bld)
    ground_area = math.pi * RADIUS_M ** 2
    total = wall_area + roof_area + ground_area * 0.55
    dens = BUDGET / total                                    # Gaussians per square metre
    print(f"area  walls {wall_area/1e6:.2f} km2  roofs {roof_area/1e6:.2f} km2  "
          f"ground {ground_area/1e6:.2f} km2   density {dens:.3f}/m2")

    spacing = 1.0 / math.sqrt(max(dens, 1e-9))               # mean gap between Gaussians
    up = np.array([0.0, 1.0, 0.0])

    for xy, h, cls in bld:
        base = np.array(PALETTE.get(cls, DEFAULT_COL))
        # Per-building tonal variation, so the fabric does not read as one flat colour.
        base = np.clip(base * rng.normal(1.0, 0.07), 0.03, 1.0)

        # ---- walls
        for i in range(len(xy) - 1):
            a, b = xy[i], xy[i + 1]
            d = b - a
            L = float(np.hypot(*d))
            if L < 0.6:
                continue
            nu = int(max(1, round(L / spacing)))
            nv = int(max(1, round(h / spacing)))
            if nu * nv == 0:
                continue
            u = (np.arange(nu) + 0.5) / nu
            v = (np.arange(nv) + 0.5) / nv
            U, V = np.meshgrid(u, v, indexing="ij")
            U, V = U.ravel(), V.ravel()
            # three.js axes: x east, y up, z south (so z = -north)
            px = a[0] + d[0] * U
            pz = -(a[1] + d[1] * U)
            py = h * V
            pos = np.stack([px, py, pz], axis=-1)
            pos += rng.normal(0.0, spacing * 0.12, pos.shape)

            tang = np.array([d[0], 0.0, -d[1]]) / L
            norm = np.cross(up, tang)
            norm /= np.linalg.norm(norm) + 1e-12
            n = len(pos)
            e1 = np.broadcast_to(tang, (n, 3))
            e2 = np.broadcast_to(up, (n, 3))
            e3 = np.broadcast_to(norm, (n, 3))

            # Sunlit faces: a cheap lambert against a low western sun keeps the scene readable.
            lam = 0.45 + 0.55 * max(0.0, float(np.dot(norm, np.array([-0.80, 0.22, 0.56]))))
            # Windows: darker horizontal banding up the facade.
            band = 0.78 + 0.22 * (np.cos(V * h * (2 * math.pi / 4.2)) * 0.5 + 0.5)
            col = np.clip(base[None, :] * lam * band[:, None], 0.02, 1.0)

            emit(pos, e1, e2, e3, spacing * 0.62, spacing * 0.62, spacing * 0.10, col)

        # ---- roof
        A = polygon_area(xy)
        nr = int(max(1, round(A * dens)))
        if nr > 0:
            lo, hi = xy.min(axis=0), xy.max(axis=0)
            take_x, take_y = [], []
            tries = 0
            while len(take_x) < nr and tries < 12:
                k = int((nr - len(take_x)) * 2.5) + 8
                cx = rng.uniform(lo[0], hi[0], k)
                cy = rng.uniform(lo[1], hi[1], k)
                ok = point_in_poly(cx, cy, xy)
                take_x.extend(cx[ok].tolist())
                take_y.extend(cy[ok].tolist())
                tries += 1
            if take_x:
                cx = np.array(take_x[:nr]); cy = np.array(take_y[:nr])
                n = len(cx)
                pos = np.stack([cx, np.full(n, h) + rng.normal(0, 0.12, n), -cy], axis=-1)
                e1 = np.broadcast_to(np.array([1.0, 0, 0]), (n, 3))
                e2 = np.broadcast_to(np.array([0, 0, 1.0]), (n, 3))
                e3 = np.broadcast_to(up, (n, 3))
                col = np.clip(base[None, :] * ROOF_TINT * rng.normal(1.0, 0.05, (n, 1)), 0.02, 1.0)
                emit(pos, e1, e2, e3, spacing * 0.70, spacing * 0.70, spacing * 0.10, col)

    # ---- ground, thinned toward the rim so the disc edge is not a hard ring
    ng = int(ground_area * 0.55 * dens)
    r = RADIUS_M * np.sqrt(rng.uniform(0, 1, ng))
    th = rng.uniform(0, 2 * math.pi, ng)
    pos = np.stack([r * np.cos(th), np.zeros(ng) - 0.05, r * np.sin(th)], axis=-1)
    e1 = np.broadcast_to(np.array([1.0, 0, 0]), (ng, 3))
    e2 = np.broadcast_to(np.array([0, 0, 1.0]), (ng, 3))
    e3 = np.broadcast_to(up, (ng, 3))
    col = np.clip(np.array(GROUND_COL)[None, :] * rng.normal(1.0, 0.09, (ng, 1)), 0.02, 1.0)
    emit(pos, e1, e2, e3, spacing * 1.05, spacing * 1.05, spacing * 0.10, col)


build()
P = np.concatenate(POS).astype(np.float32)
S = np.concatenate(SCL).astype(np.float32)
R = np.concatenate(ROT).astype(np.float32)
C = np.concatenate(COL).astype(np.float32)
N = len(P)
print(f"gaussians: {N}")
print(f"extent x[{P[:,0].min():.0f},{P[:,0].max():.0f}] "
      f"y[{P[:,1].min():.0f},{P[:,1].max():.0f}] z[{P[:,2].min():.0f},{P[:,2].max():.0f}]")

ALPHA = 0.92

# ---------------------------------------------------------------- .splat (32 bytes each)
buf = bytearray()
rb = np.clip(np.round(R * 128.0 + 128.0), 0, 255).astype(np.uint8)
cb = np.clip(np.round(C * 255.0), 0, 255).astype(np.uint8)
ab = np.uint8(round(ALPHA * 255))
for i in range(N):
    buf += struct.pack("<3f", *P[i])
    buf += struct.pack("<3f", *S[i])
    buf += bytes((cb[i, 0], cb[i, 1], cb[i, 2], ab))
    buf += bytes((rb[i, 0], rb[i, 1], rb[i, 2], rb[i, 3]))
open(OUT + ".splat", "wb").write(bytes(buf))
print(f"wrote {OUT}.splat  {len(buf)/1e6:.1f} MB")

# ---------------------------------------------------------------- 3DGS .ply
if WANT_PLY:
    C0 = 0.28209479177387814
    fdc = (C - 0.5) / C0
    logit = math.log(ALPHA / (1.0 - ALPHA))
    hdr = ("ply\nformat binary_little_endian 1.0\nelement vertex %d\n" % N +
           "".join("property float %s\n" % p for p in
                   ["x", "y", "z", "nx", "ny", "nz", "f_dc_0", "f_dc_1", "f_dc_2", "opacity",
                    "scale_0", "scale_1", "scale_2", "rot_0", "rot_1", "rot_2", "rot_3"]) +
           "end_header\n")
    rec = np.zeros((N, 17), dtype=np.float32)
    rec[:, 0:3] = P
    rec[:, 6:9] = fdc
    rec[:, 9] = logit
    rec[:, 10:13] = np.log(np.maximum(S, 1e-8))
    rec[:, 13:17] = R
    with open(OUT + ".ply", "wb") as f:
        f.write(hdr.encode()); f.write(rec.tobytes())
    print(f"wrote {OUT}.ply  {(len(hdr)+rec.nbytes)/1e6:.1f} MB")
