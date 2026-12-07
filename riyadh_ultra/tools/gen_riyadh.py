"""Procedural high-detail Olaya / KAFD for webgpu-virtual-mesh.

Every building gets real geometry for windows (glass + sun-shade lintel), floor slabs, parapets, rooftop water tanks
and AC units; towers get curtain-wall mullions; mosques get domes and minarets. Plus terrain, roads, skywalks,
the hand-modelled landmark towers and an instanced date palm.

Output: one .vmesh2 per asset (VMS2: has_uvs, positions, normals, uvs, per-vertex AO, indices) + scene.json
(asset list, palm instances, bookmarks) + atlas textures. Engine units: 1 unit = 10 m, Y up, X east, Z south.

python gen_riyadh.py scene.pkl dem_city.npy heroes.npz OUTDIR [--frac 1.0]
"""
import sys, os, math, json, pickle, struct, time
import numpy as np
import shapely
from shapely.geometry import Polygon, Point

SCENE, DEM, HEROES, OUT = sys.argv[1:5]
FRAC = float(sys.argv[sys.argv.index("--frac") + 1]) if "--frac" in sys.argv else 1.0
os.makedirs(OUT, exist_ok=True)
RNG = np.random.default_rng(20261207)

LAT0, LON0 = 24.730, 46.685
RDEG = 6371008.8 * math.pi / 180
KX = RDEG * math.cos(math.radians(LAT0))
BOX = (46.625, 24.683, 46.700, 24.772)              # lon/lat of the detailed area (Olaya, KAFD, Digital City)
X0, X1 = (BOX[0] - LON0) * KX, (BOX[2] - LON0) * KX
Y0, Y1 = (BOX[1] - LAT0) * RDEG, (BOX[3] - LAT0) * RDEG
CX, CY = (X0 + X1) / 2, (Y0 + Y1) / 2
UNIT = 10.0                                          # metres per engine unit

# ---------------------------------------------------------------- atlas (4x4 regions of 512 px)
REGION = dict(plaster=0, stone=1, concrete=2, glass=3, gold=4, alu=5, roof=6, asphalt=7, asphalt_lane=8,
              paver=9, sand=10, grass=11, trunk=12, frond=13, tank=14, kcglass=15)
INSET = 6 / 2048                                     # keep mip filtering inside each region
def region_uv(r):
    cx, cy = r % 4, r // 4
    u0, v0 = cx / 4 + INSET, cy / 4 + INSET
    return u0, v0, u0 + 0.25 - 2 * INSET, v0 + 0.25 - 2 * INSET

# ---------------------------------------------------------------- terrain
dem = np.load(DEM).astype(np.float64)                # 900x900, 20 m, covering +-9000 m (row 0 = north)
DN = dem.shape[0]; DSTEP = 18000.0 / DN
ZBASE = None
def ground(x, y):
    """bilinear DEM height (m) at local metres x (east), y (north); vectorised"""
    x = np.asarray(x, float); y = np.asarray(y, float)
    c = (x + 9000) / DSTEP - 0.5; r = (9000 - y) / DSTEP - 0.5
    c = np.clip(c, 0, DN - 1.001); r = np.clip(r, 0, DN - 1.001)
    c0 = np.floor(c).astype(int); r0 = np.floor(r).astype(int); fc = c - c0; fr = r - r0
    z = (dem[r0, c0] * (1 - fc) * (1 - fr) + dem[r0, c0 + 1] * fc * (1 - fr)
         + dem[r0 + 1, c0] * (1 - fc) * fr + dem[r0 + 1, c0 + 1] * fc * fr)
    return z
# light smoothing of the 20 m SRTM (removes 1-2 m stair noise that would show under buildings)
from numpy.lib.stride_tricks import sliding_window_view
pad = np.pad(dem, 2, mode="edge"); k = np.array([1, 4, 6, 4, 1.0]); k /= k.sum()
dem = sliding_window_view(pad, 5, axis=0) @ k; dem = sliding_window_view(dem, 5, axis=1) @ k
gx = np.linspace(X0, X1, 50); gy = np.linspace(Y0, Y1, 50)
ZBASE = float(ground(*np.meshgrid(gx, gy)).min()) - 2.0

def to_engine(p):
    """local metres (x east, y north, z elevation) -> engine units (X east, Y up, Z south)"""
    p = np.asarray(p, np.float64)
    return np.stack([(p[..., 0] - CX) / UNIT, (p[..., 2] - ZBASE) / UNIT, -(p[..., 1] - CY) / UNIT], -1)

# ---------------------------------------------------------------- mesh accumulator
class Mesh:
    def __init__(self, name):
        self.name = name; self.P = []; self.N = []; self.UV = []; self.AO = []; self.I = []; self.nv = 0; self.nt = 0
    def quads(self, Q, region, ao=None, uvq=None):
        """Q: (n,4,3) corners in local metres, counter-clockwise seen from the front. region: int or (n,)"""
        Q = np.asarray(Q, np.float64)
        if Q.size == 0: return
        n = Q.shape[0]
        e = to_engine(Q.reshape(-1, 3)).reshape(n, 4, 3)
        nrm = np.cross(e[:, 1] - e[:, 0], e[:, 3] - e[:, 0])
        nrm2 = np.cross(e[:, 2] - e[:, 1], e[:, 0] - e[:, 1]) * 0 + np.cross(e[:, 3] - e[:, 2], e[:, 1] - e[:, 2])
        nrm = nrm + nrm2; ln = np.linalg.norm(nrm, axis=1, keepdims=True); nrm = nrm / np.maximum(ln, 1e-12)
        reg = np.broadcast_to(np.asarray(region), (n,))
        rb = np.array([region_uv(r) for r in range(16)])[reg]          # (n,4) u0 v0 u1 v1
        base = np.array([[0, 0], [1, 0], [1, 1], [0, 1]], float) if uvq is None else uvq
        base = np.broadcast_to(base, (n, 4, 2))
        uv = np.empty((n, 4, 2)); uv[..., 0] = rb[:, None, 0] + base[..., 0] * (rb[:, None, 2] - rb[:, None, 0])
        uv[..., 1] = rb[:, None, 1] + base[..., 1] * (rb[:, None, 3] - rb[:, None, 1])
        ao = np.ones((n, 4)) if ao is None else np.broadcast_to(np.asarray(ao, float), (n, 4))
        keep = ln[:, 0] > 1e-9
        e, nrm, uv, ao = e[keep], nrm[keep], uv[keep], ao[keep]; n = len(e)
        self.P.append(e.reshape(-1, 3).astype(np.float32)); self.N.append(np.repeat(nrm, 4, 0).astype(np.float32))
        self.UV.append(uv.reshape(-1, 2).astype(np.float32)); self.AO.append(ao.reshape(-1).astype(np.float32))
        o = self.nv + np.arange(n)[:, None] * 4
        self.I.append((o + np.array([0, 1, 2, 0, 2, 3])).reshape(-1).astype(np.uint32))
        self.nv += 4 * n; self.nt += 2 * n
    def tris(self, T, region, ao=1.0, uvt=None):
        """T: (n,3,3) local metres, CCW from the front"""
        T = np.asarray(T, np.float64)
        if T.size == 0: return
        n = T.shape[0]; e = to_engine(T.reshape(-1, 3)).reshape(n, 3, 3)
        nrm = np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]); ln = np.linalg.norm(nrm, axis=1, keepdims=True)
        keep = ln[:, 0] > 1e-10; e, nrm, ln = e[keep], nrm[keep], ln[keep]; n = len(e)
        reg = np.broadcast_to(np.asarray(region), keep.shape)[keep]
        rb = np.array([region_uv(r) for r in range(16)])[reg]
        if uvt is None:   # planar map of the triangle into its region (tile = 1 region per ~10 m)
            loc = T[keep][..., :2]; mn = loc.min(1, keepdims=True); f = (loc - mn) / 10.0
            base = np.clip(f, 0, 1)
        else: base = np.broadcast_to(uvt, (n, 3, 2))
        uv = np.empty((n, 3, 2)); uv[..., 0] = rb[:, None, 0] + base[..., 0] * (rb[:, None, 2] - rb[:, None, 0])
        uv[..., 1] = rb[:, None, 1] + base[..., 1] * (rb[:, None, 3] - rb[:, None, 1])
        self.P.append(e.reshape(-1, 3).astype(np.float32)); self.N.append(np.repeat(nrm / ln, 3, 0).astype(np.float32))
        self.UV.append(uv.reshape(-1, 2).astype(np.float32))
        self.AO.append(np.broadcast_to(np.asarray(ao, np.float32), (n * 3,)).copy())
        self.I.append((self.nv + np.arange(n * 3)).astype(np.uint32)); self.nv += 3 * n; self.nt += n
    def write(self):
        P = np.concatenate(self.P); N = np.concatenate(self.N); UV = np.concatenate(self.UV)
        AO = np.concatenate(self.AO); I = np.concatenate(self.I)
        path = os.path.join(OUT, self.name + ".vmesh2")
        with open(path, "wb") as f:
            f.write(b"VMS2"); f.write(struct.pack("<3I", 1, len(P), len(I) // 3))
            for a in (P, N, UV, AO, I): f.write(np.ascontiguousarray(a).tobytes())
        lo, hi = P.min(0), P.max(0)
        print(f"  {self.name}: {len(I)//3:,} tris, {len(P):,} verts, {os.path.getsize(path)/2**20:.1f} MB, bounds {lo.round(1)} {hi.round(1)}")
        return dict(id=self.name, tris=len(I) // 3, bmin=lo.tolist(), bmax=hi.tolist())

def box(m, cx, cy, z0, w, d, h, yaw, region, top_region=None, ao_bottom=0.8):
    """axis box centred (cx,cy) rotated by yaw, 5 faces (no bottom)"""
    c, s = math.cos(yaw), math.sin(yaw)
    pts = [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]
    B = [(cx + x * c - y * s, cy + x * s + y * c) for x, y in pts]
    Q = []
    for i in range(4):
        a, b = B[i], B[(i + 1) % 4]
        Q.append([(a[0], a[1], z0), (b[0], b[1], z0), (b[0], b[1], z0 + h), (a[0], a[1], z0 + h)])
    m.quads(Q, region, ao=[ao_bottom, ao_bottom, 1, 1])
    m.quads([[(x, y, z0 + h) for x, y in B]], region if top_region is None else top_region)

def cylinder(m, cx, cy, z0, r, h, n, region, cap=True):
    a = np.linspace(0, 2 * np.pi, n + 1)
    x, y = cx + r * np.cos(a), cy + r * np.sin(a)
    Q = [[(x[i], y[i], z0), (x[i + 1], y[i + 1], z0), (x[i + 1], y[i + 1], z0 + h), (x[i], y[i], z0 + h)] for i in range(n)]
    m.quads(Q, region, ao=[0.8, 0.8, 1, 1], uvq=None)
    if cap: m.tris([[(cx, cy, z0 + h), (x[i], y[i], z0 + h), (x[i + 1], y[i + 1], z0 + h)] for i in range(n)], region)

def dome(m, cx, cy, z0, r, region, n=16, rings=6):
    for j in range(rings):
        t0, t1 = j / rings * np.pi / 2, (j + 1) / rings * np.pi / 2
        r0, r1, z_0, z_1 = r * math.cos(t0), r * math.cos(t1), z0 + r * math.sin(t0), z0 + r * math.sin(t1)
        a = np.linspace(0, 2 * np.pi, n + 1)
        Q = [[(cx + r0 * math.cos(a[i]), cy + r0 * math.sin(a[i]), z_0), (cx + r0 * math.cos(a[i + 1]), cy + r0 * math.sin(a[i + 1]), z_0),
              (cx + r1 * math.cos(a[i + 1]), cy + r1 * math.sin(a[i + 1]), z_1), (cx + r1 * math.cos(a[i]), cy + r1 * math.sin(a[i]), z_1)] for i in range(n)]
        m.quads(Q, region)

# ---------------------------------------------------------------- building styles
STYLE = {   # floor h, bay width, window w, window h, sill h, window probability, wall region, slab bands
    "villa":   (3.5, 5.4, 1.4, 1.6, 1.0, 0.42, "plaster", False),
    "stone":   (3.4, 4.2, 1.5, 1.8, 0.9, 0.70, "stone", False),
    "apt":     (3.3, 3.2, 1.6, 1.8, 0.9, 0.95, "concrete", True),
    "low":     (3.6, 5.0, 1.6, 1.6, 1.0, 0.5, "stone", False),
    "carport": (3.0, 99, 1, 1, 1, 0.0, "concrete", False),
    "office":  (3.9, 3.0, 2.2, 2.4, 0.8, 1.0, "concrete", True),
    "mosque":  (5.0, 4.0, 1.3, 2.6, 1.4, 0.8, "plaster", False),
    "wtc":     (4.0, 1.5, 1.5, 3.0, 0.5, 1.0, "glass", True),
    "glass":   (4.0, 1.5, 1.5, 3.0, 0.5, 1.0, "glass", True),
}

def ring_edges(poly):
    p = poly.simplify(0.35, preserve_topology=True)
    if p.is_empty or p.geom_type != "Polygon": return None
    xy = np.asarray(p.exterior.coords)[:-1]
    if not p.exterior.is_ccw: xy = xy[::-1]
    return xy

def roof_tris(poly, z):
    try:
        t = shapely.constrained_delaunay_triangles(poly.simplify(0.35, preserve_topology=True))
    except Exception:
        return np.zeros((0, 3, 3))
    T = []
    for g in t.geoms:
        c = np.asarray(g.exterior.coords)[:3]
        if (c[1][0] - c[0][0]) * (c[2][1] - c[0][1]) - (c[1][1] - c[0][1]) * (c[2][0] - c[0][0]) < 0: c = c[::-1]
        T.append([(c[0][0], c[0][1], z), (c[1][0], c[1][1], z), (c[2][0], c[2][1], z)])
    return np.array(T) if T else np.zeros((0, 3, 3))

def building(m, b, tower, detail=True):
    poly = b["poly"]; cls = b["cls"] if b["cls"] in STYLE else "stone"
    if not detail:   # far-field: coarser outline (0.8 m) -- ~110 -> ~45 tris per building
        sp = poly.simplify(0.8, preserve_topology=True)
        if sp.geom_type == "Polygon" and not sp.is_empty and sp.area > 0.6 * poly.area: poly = sp
    h = float(b["h"]); mh = float(b.get("mh") or 0.0)
    if tower and cls not in ("glass", "wtc"): cls = "office"
    fh, bay, ww, wh, sill, prob, wreg, slabs = STYLE[cls]
    xy = ring_edges(poly)
    if xy is None or len(xy) < 3: return
    gz = float(ground(*poly.centroid.coords[0]))
    z0 = gz - 1.0 + mh; zt = gz + h
    if cls in ("glass", "wtc") or (cls == "office" and h > 45): wreg_i = REGION["glass"]; curtain = True
    else: wreg_i = REGION[wreg]; curtain = False
    parapet = 0.0 if (curtain or not detail) else (1.1 if cls in ("villa", "stone", "apt", "low") else 0.6)
    nfl = max(1, int((h - mh) / fh))
    E0 = xy; E1 = np.roll(xy, -1, 0)
    walls = []; glass = []; lint = []; slabQ = []; fins = []
    for a, bb in zip(E0, E1):
        d = bb - a; L = float(np.hypot(*d))
        if L < 0.6: continue
        t = d / L; nrm = np.array([t[1], -t[0]])          # outward for a CCW ring
        walls.append([(a[0], a[1], z0), (bb[0], bb[1], z0), (bb[0], bb[1], zt + parapet), (a[0], a[1], zt + parapet)])
        if curtain:
            nf = int(L / 1.5)
            if nf >= 1:   # vertical mullion fins over full height
                s = (np.arange(nf) + 0.5) * L / nf
                for si in s:
                    p = a + t * si; o = nrm * 0.35; w2 = t * 0.06
                    fins.append([(p[0] - w2[0] + o[0], p[1] - w2[1] + o[1], gz + 4), (p[0] + w2[0] + o[0], p[1] + w2[1] + o[1], gz + 4),
                                 (p[0] + w2[0] + o[0], p[1] + w2[1] + o[1], zt), (p[0] - w2[0] + o[0], p[1] - w2[1] + o[1], zt)])
                    fins.append([(p[0] - w2[0], p[1] - w2[1], gz + 4), (p[0] - w2[0] + o[0], p[1] - w2[1] + o[1], gz + 4),
                                 (p[0] - w2[0] + o[0], p[1] - w2[1] + o[1], zt), (p[0] - w2[0], p[1] - w2[1], zt)])
                    fins.append([(p[0] + w2[0] + o[0], p[1] + w2[1] + o[1], gz + 4), (p[0] + w2[0], p[1] + w2[1], gz + 4),
                                 (p[0] + w2[0], p[1] + w2[1], zt), (p[0] + w2[0] + o[0], p[1] + w2[1] + o[1], zt)])
        if slabs and nfl > 1 and detail:   # floor slab bands, every floor
            for k in range(1, nfl):
                z = gz + mh + k * fh; o = nrm * (0.45 if curtain else 0.18); hb = 0.22 if curtain else 0.16
                A = (a[0] + o[0], a[1] + o[1]); B = (bb[0] + o[0], bb[1] + o[1])
                slabQ.append([(A[0], A[1], z), (B[0], B[1], z), (B[0], B[1], z + hb), (A[0], A[1], z + hb)])      # front
                slabQ.append([(a[0], a[1], z + hb), (A[0], A[1], z + hb), (B[0], B[1], z + hb), (bb[0], bb[1], z + hb)])  # top
                slabQ.append([(bb[0], bb[1], z), (B[0], B[1], z), (A[0], A[1], z), (a[0], a[1], z)])                  # bottom
        if curtain or not detail or L < bay * 0.8: continue
        nb = int(L / bay)
        floors = np.arange(nfl)
        cen = (np.arange(nb) + 0.5) * L / nb
        F, C = np.meshgrid(floors, cen, indexing="ij"); F = F.ravel(); C = C.ravel()
        keepw = RNG.random(F.size) < prob
        if cls == "villa": keepw &= F < 3
        F, C = F[keepw], C[keepw]
        if F.size == 0: continue
        zb = gz + mh + F * fh + sill; ztop = zb + wh
        if np.any(ztop > zt - 0.3):
            ok = ztop <= zt - 0.3; F, C, zb, ztop = F[ok], C[ok], zb[ok], ztop[ok]
            if F.size == 0: continue
        wwi = min(ww, L / nb - 0.6)
        if wwi < 0.6: continue
        pa = a[None] + t[None] * (C - wwi / 2)[:, None]; pb = a[None] + t[None] * (C + wwi / 2)[:, None]
        go = nrm * 0.04
        G = np.stack([np.c_[pa + go, zb], np.c_[pb + go, zb], np.c_[pb + go, ztop], np.c_[pa + go, ztop]], 1)
        glass.append(G)
        # sun-shade lintel above each window (front face only: the top is rarely seen and costs 1/3 of facade tris)
        lo = nrm * (0.45 if cls != "villa" else 0.3); ex = t * 0.15
        A0 = pa - ex; B0 = pb + ex; A1 = A0 + lo; B1 = B0 + lo; zl = ztop + 0.05; zh = ztop + 0.25
        lint.append(np.stack([np.c_[A1, zl], np.c_[B1, zl], np.c_[B1, zh], np.c_[A1, zh]], 1))
    if not walls: return
    W = np.array(walls); aow = np.array([0.62, 0.62, 1, 1.0])
    m.quads(W, wreg_i, ao=aow)
    if glass: m.quads(np.concatenate(glass), REGION["glass"], ao=0.85)
    if lint: m.quads(np.concatenate(lint), REGION["concrete"] if cls != "villa" else REGION["plaster"], ao=0.9)
    if slabQ: m.quads(np.array(slabQ), REGION["alu"] if curtain else REGION["concrete"], ao=0.92)
    if fins: m.quads(np.array(fins), REGION["alu"], ao=0.95)
    # roof + parapet inner faces
    inner = poly.simplify(0.35, preserve_topology=True)
    if parapet > 0:
        ib = inner.buffer(-0.25, join_style=2)
        if ib.geom_type == "Polygon" and not ib.is_empty and ib.area > 4:
            ixy = np.asarray(ib.exterior.coords)[:-1]
            if not ib.exterior.is_ccw: ixy = ixy[::-1]
            I0, I1 = ixy, np.roll(ixy, -1, 0)
            m.quads([[(p[0], p[1], zt + parapet), (q[0], q[1], zt + parapet), (q[0], q[1], zt), (p[0], p[1], zt)] for p, q in zip(I0, I1)],
                    wreg_i, ao=[1, 1, 0.7, 0.7])   # inner face (faces inward)
            # parapet cap between outer ring and inner ring
            T = roof_tris(inner.difference(ib), zt + parapet)
            if len(T): m.tris(T, REGION["concrete"], ao=1.0)
            inner = ib
    T = roof_tris(inner, zt)
    if len(T): m.tris(T, REGION["roof"], ao=0.95)
    # rooftop equipment
    area = inner.area
    if cls in ("villa", "stone", "apt", "low") and area > 40 and (detail or RNG.random() < 0.35):
        core = inner.buffer(-1.6)
        if not core.is_empty and core.area > 4:
            minx, miny, maxx, maxy = core.bounds
            ntank = 1 + (area > 300) + (area > 900)
            for _ in range(int(ntank * 3)):
                px, py = RNG.uniform(minx, maxx), RNG.uniform(miny, maxy)
                if not core.contains(Point(px, py)): continue
                if RNG.random() < 0.55:
                    cylinder(m, px, py, zt, 0.75, 1.5, 8, REGION["tank"])        # water tank
                else:
                    box(m, px, py, zt, 1.1, 0.8, 0.8, RNG.uniform(0, np.pi), REGION["alu"])   # AC unit
                ntank -= 0.34
                if ntank <= 0: break
    elif curtain or cls == "office":
        core = inner.buffer(-max(2.0, math.sqrt(area) * 0.2))
        if not core.is_empty and core.geom_type == "Polygon" and core.area > 10:
            c = core.centroid; w = math.sqrt(core.area) * 0.8
            box(m, c.x, c.y, zt, w, w * 0.7, 3.2, 0.0, REGION["concrete"], REGION["roof"])
    if cls == "mosque":
        c = inner.centroid; r = min(9.0, math.sqrt(area) * 0.28)
        cylinder(m, c.x, c.y, zt, r, 2.0, 16, REGION["plaster"], cap=False)
        dome(m, c.x, c.y, zt + 2.0, r, REGION["plaster"])
        mx, my = np.asarray(poly.exterior.coords)[0]
        cylinder(m, mx, my, gz, 1.6, h + 22, 8, REGION["plaster"])
        cylinder(m, mx, my, gz + h + 22, 2.2, 1.2, 8, REGION["stone"])
        cylinder(m, mx, my, gz + h + 23.2, 1.2, 4.0, 8, REGION["plaster"])

# ---------------------------------------------------------------- main
t0 = time.time()
S = pickle.load(open(SCENE, "rb"))
H = np.load(HEROES)
inbox = lambda x, y: X0 < x < X1 and Y0 < y < Y1
hero_polys = [Polygon(p).buffer(6) for p in S["heroes"].values()]
blds = [b for b in S["buildings"] if inbox(*b["poly"].centroid.coords[0])]
blds = [b for b in blds if not any(hp.contains(b["poly"].centroid) for hp in hero_polys)]
if FRAC < 1: blds = [b for b in blds if RNG.random() < FRAC]
print(f"buildings {len(blds):,} | box {X1-X0:.0f} x {Y1-Y0:.0f} m | zbase {ZBASE:.1f} m")

# spatial tiles: 3 x 4 for ordinary buildings (keeps each streamed asset < ~30 MB)
TX, TY = 3, 4
# detail tier: full facades near the Faisaliah -> Kingdom Centre -> KAFD corridor or for mid/high-rise;
# elsewhere walls + roof + parapet only (keeps the full city inside the ~100 MB static budget)
from shapely.geometry import LineString
CORR = LineString([((lon - LON0) * KX, (lat - LAT0) * RDEG) for lon, lat in
                   [(46.68501, 24.69020), (46.67441, 24.71135), (46.6560, 24.7400), (46.64153, 24.76369)]])
DETAIL_M = float(os.environ.get("DETAIL_M", "600"))
ndet = 0
tiles = {(i, j): Mesh(f"ry_city_{i}{j}") for i in range(TX) for j in range(TY)}
towers = Mesh("ry_towers")
for k, b in enumerate(blds):
    c = b["poly"].centroid
    tower = b["h"] > 40 or b["cls"] in ("glass", "wtc")
    det = b["h"] > 20 or CORR.distance(c) < DETAIL_M; ndet += det
    if tower: building(towers, b, True, det)
    else:
        i = min(TX - 1, int((c.x - X0) / (X1 - X0) * TX)); j = min(TY - 1, int((c.y - Y0) / (Y1 - Y0) * TY))
        building(tiles[(i, j)], b, False, det)
    if k % 5000 == 0: print(f"  {k:,}/{len(blds):,} buildings, {sum(t.nt for t in tiles.values()) + towers.nt:,} tris, {time.time()-t0:.0f}s")

print(f"  detailed facades: {ndet:,}/{len(blds):,}")
# landmarks: hand-modelled towers + skywalks + elevated rail guideways
lm = Mesh("ry_landmarks")
T = H["tris"].astype(np.float64); R = H["region"]
# the Blender towers are modelled on a zero datum: drop each one onto the terrain at its own site
SITES = {k: ((lon - LON0) * KX, (lat - LAT0) * RDEG) for k, (lon, lat) in
         dict(kc=(46.67441, 24.71135), fa=(46.68501, 24.69020), pif=(46.64153, 24.76369)).items()}
cen = T.mean(1)[:, :2]; sx = np.array(list(SITES.values()))
near = np.argmin(((cen[:, None, :] - sx[None]) ** 2).sum(-1), 1)
for i, (k, (sx_, sy_)) in enumerate(SITES.items()):
    sel = near == i
    if sel.any():
        T[sel, :, 2] += float(ground(sx_, sy_)) - 0.5 - T[sel, :, 2].min()
        print(f"  hero {k}: {sel.sum():,} tris, height {T[sel,:,2].max()-T[sel,:,2].min():.0f} m")
lm.tris(T, R, ao=1.0, uvt=np.array([[0, 0], [1, 0], [0.5, 1]]))
for sw in S["skywalks"]:
    pts = np.asarray(sw["pts"]); z = 12.0 * float(sw.get("layer", 1) or 1)
    for a, bb in zip(pts[:-1], pts[1:]):
        if not (inbox(*a) or inbox(*bb)): continue
        d = bb - a; L = np.hypot(*d)
        if L < 1: continue
        n = np.array([-d[1], d[0]]) / L * 2.2; ga = float(ground(*a)) + z; gb = float(ground(*bb)) + z
        A0, A1, B0, B1 = a - n, a + n, bb - n, bb + n
        lm.quads([[(A0[0], A0[1], ga), (B0[0], B0[1], gb), (B0[0], B0[1], gb + 3.5), (A0[0], A0[1], ga + 3.5)],
                  [(B1[0], B1[1], gb), (A1[0], A1[1], ga), (A1[0], A1[1], ga + 3.5), (B1[0], B1[1], gb + 3.5)]], REGION["glass"], ao=0.9)
        lm.quads([[(A0[0], A0[1], ga + 3.5), (B0[0], B0[1], gb + 3.5), (B1[0], B1[1], gb + 3.5), (A1[0], A1[1], ga + 3.5)],
                  [(A1[0], A1[1], ga), (B1[0], B1[1], gb), (B0[0], B0[1], gb), (A0[0], A0[1], ga)]], REGION["alu"], ao=0.85)
for rl in S["rails"]:
    pts = np.asarray(rl["pts"] if isinstance(rl, dict) else rl)
    if len(pts) < 2: continue
    # resample every 25 m: box beam at +9 m on round piers
    seg = np.r_[0, np.cumsum(np.hypot(*np.diff(pts, axis=0).T))]
    if seg[-1] < 30: continue
    s = np.arange(0, seg[-1], 25.0); P2 = np.c_[np.interp(s, seg, pts[:, 0]), np.interp(s, seg, pts[:, 1])]
    for a, bb in zip(P2[:-1], P2[1:]):
        if not (inbox(*a) or inbox(*bb)): continue
        d = bb - a; L = np.hypot(*d); n = np.array([-d[1], d[0]]) / L * 1.6
        ga = float(ground(*a)) + 9; gb = float(ground(*bb)) + 9
        A0, A1, B0, B1 = a - n, a + n, bb - n, bb + n
        lm.quads([[(A0[0], A0[1], ga), (B0[0], B0[1], gb), (B0[0], B0[1], gb + 1.8), (A0[0], A0[1], ga + 1.8)],
                  [(B1[0], B1[1], gb), (A1[0], A1[1], ga), (A1[0], A1[1], ga + 1.8), (B1[0], B1[1], gb + 1.8)],
                  [(A0[0], A0[1], ga + 1.8), (B0[0], B0[1], gb + 1.8), (B1[0], B1[1], gb + 1.8), (A1[0], A1[1], ga + 1.8)],
                  [(A1[0], A1[1], ga), (B1[0], B1[1], gb), (B0[0], B0[1], gb), (A0[0], A0[1], ga)]], REGION["concrete"], ao=0.9)
        cylinder(lm, a[0], a[1], ga - 9.5, 0.9, 9.5, 8, REGION["concrete"], cap=False)

# roads: ribbons following the terrain (resampled every 15 m), class-dependent width/height
ROADH = dict(motorway=0.20, trunk=0.18, primary=0.16, secondary=0.14, tertiary=0.12)
rd = Mesh("ry_roads")
for r in S["roads"]:
    if r["cls"] in ("path", "footway", "steps", "track", "cycleway", "pedestrian"): continue
    pts = np.asarray(r["pts"], float)
    if len(pts) < 2 or not any(inbox(*p) for p in pts): continue
    w = float(r["w"]); seg = np.r_[0, np.cumsum(np.hypot(*np.diff(pts, axis=0).T))]
    if seg[-1] < 2: continue
    s = np.unique(np.r_[np.arange(0, seg[-1], 15.0), seg[-1]])
    P2 = np.c_[np.interp(s, seg, pts[:, 0]), np.interp(s, seg, pts[:, 1])]
    d = np.gradient(P2, axis=0); d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
    nrm = np.c_[-d[:, 1], d[:, 0]] * (w / 2)
    lift = ROADH.get(r["cls"].replace("_link", ""), 0.10) + (6.5 * float(r.get("z") or 0) if str(r.get("bridge")) == "True" else 0)
    gz = ground(P2[:, 0], P2[:, 1]) + lift
    Lp, Rp = P2 + nrm, P2 - nrm
    Q = np.stack([np.c_[Rp[:-1], gz[:-1]], np.c_[Rp[1:], gz[1:]], np.c_[Lp[1:], gz[1:]], np.c_[Lp[:-1], gz[:-1]]], 1)
    reg = REGION["asphalt_lane"] if w >= 9 else REGION["asphalt"]
    rd.quads(Q, reg, ao=0.97, uvq=np.array([[0, 0], [0, 1], [1, 1], [1, 0]], float))
    if lift > 1:   # bridge deck sides
        Qs = np.stack([np.c_[Lp[1:], gz[1:] - 1.2], np.c_[Lp[:-1], gz[:-1] - 1.2], np.c_[Lp[:-1], gz[:-1]], np.c_[Lp[1:], gz[1:]]], 1)
        rd.quads(Qs, REGION["concrete"], ao=0.85)
        Qs = np.stack([np.c_[Rp[:-1], gz[:-1] - 1.2], np.c_[Rp[1:], gz[1:] - 1.2], np.c_[Rp[1:], gz[1:]], np.c_[Rp[:-1], gz[:-1]]], 1)
        rd.quads(Qs, REGION["concrete"], ao=0.85)

# terrain: 30 m grid (Riyadh is flat at this scale), sand / grass from OSM areas
gt = Mesh("ry_ground")
G = float(os.environ.get("GROUND_M", "30"))
xs = np.arange(X0 - 200, X1 + 200 + G, G); ys = np.arange(Y0 - 200, Y1 + 200 + G, G)
XX, YY = np.meshgrid(xs, ys); ZZ = ground(XX, YY) - 0.05
from matplotlib.path import Path as MPath
greens = [a["poly"] for a in S["areas"] if a["kind"] in ("grass", "grass_park", "pitch") and a["poly"].geom_type == "Polygon"]
cx_, cy_ = (XX[:-1, :-1] + G / 2).ravel(), (YY[:-1, :-1] + G / 2).ravel()
isg = np.zeros(cx_.size, bool)
for gp in greens:
    mnx, mny, mxx, mxy = gp.bounds; sel = (cx_ > mnx) & (cx_ < mxx) & (cy_ > mny) & (cy_ < mxy)
    if sel.any(): isg[sel] |= MPath(np.asarray(gp.exterior.coords)).contains_points(np.c_[cx_[sel], cy_[sel]])
P00 = np.stack([XX[:-1, :-1], YY[:-1, :-1], ZZ[:-1, :-1]], -1).reshape(-1, 3)
P10 = np.stack([XX[:-1, 1:], YY[:-1, 1:], ZZ[:-1, 1:]], -1).reshape(-1, 3)
P11 = np.stack([XX[1:, 1:], YY[1:, 1:], ZZ[1:, 1:]], -1).reshape(-1, 3)
P01 = np.stack([XX[1:, :-1], YY[1:, :-1], ZZ[1:, :-1]], -1).reshape(-1, 3)
Qg = np.stack([P00, P10, P11, P01], 1)
gt.quads(Qg, np.where(isg, REGION["grass"], REGION["sand"]), ao=1.0)

# palms: one detailed asset, instanced at the street/park palm points (engine instances)
palm = Mesh("ry_palm")
def make_palm(m):
    # trunk: 10 sides x 24 rings with leaf-scar bulges, 9 m tall, origin at base, local metres
    n, rings, Ht = 10, 24, 9.0
    a = np.linspace(0, 2 * np.pi, n + 1)
    for j in range(rings):
        z0, z1 = Ht * j / rings, Ht * (j + 1) / rings
        r0 = 0.24 + 0.03 * (j % 2) - 0.04 * j / rings; r1 = 0.24 + 0.03 * ((j + 1) % 2) - 0.04 * (j + 1) / rings
        m.quads([[(r0 * math.cos(a[i]), r0 * math.sin(a[i]), z0), (r0 * math.cos(a[i + 1]), r0 * math.sin(a[i + 1]), z0),
                  (r1 * math.cos(a[i + 1]), r1 * math.sin(a[i + 1]), z1), (r1 * math.cos(a[i]), r1 * math.sin(a[i]), z1)] for i in range(n)],
                REGION["trunk"], ao=0.75 + 0.25 * j / rings)
    # 22 fronds, each a drooping spine with 14 leaflet pairs (two-sided via both windings)
    for f in range(22):
        yaw = f * 2.39996 + RNG.uniform(-0.1, 0.1); up = 0.75 - 0.9 * (f % 3) / 2 + RNG.uniform(-0.1, 0.1)
        L = RNG.uniform(3.2, 4.2); ss = np.linspace(0, 1, 15)
        cx_ = np.cos(yaw) * L * ss; cy_ = np.sin(yaw) * L * ss
        cz = Ht + L * ss * math.sin(up) - 1.6 * ss ** 2
        side = np.array([-math.sin(yaw), math.cos(yaw)])
        for k in range(14):
            p0 = np.array([cx_[k], cy_[k], cz[k]]); p1 = np.array([cx_[k + 1], cy_[k + 1], cz[k + 1]])
            wl = 0.9 * math.sin(math.pi * (k + 0.5) / 14) + 0.15
            for sgn in (1, -1):
                tip = p0 + np.r_[side * wl * sgn, -0.25 * wl]
                q = [p0, p1, p1 + np.r_[side * wl * 0.7 * sgn, -0.3 * wl], tip]
                m.quads([q], REGION["frond"], ao=0.9)
                m.quads([q[::-1]], REGION["frond"], ao=0.8)
make_palm(palm)
trees = [(x, y, k) for x, y, k in S["trees"] if k in ("palm_street", "park_palm") and inbox(x, y)]
RNG.shuffle(trees); trees = trees[:int(12000 * max(FRAC, 0.05))]
inst = []
for x, y, k in trees:
    z = float(ground(x, y)); s = float(RNG.uniform(0.75, 1.25))
    e = to_engine(np.array([[x, y, z]]))[0]
    inst.append(dict(pos=[round(float(v), 3) for v in e], yaw=round(float(RNG.uniform(0, 2 * np.pi)), 3), s=round(s, 3)))

# ---------------------------------------------------------------- write
meshes = list(tiles.values()) + [towers, lm, rd, gt]
assets = [mm.write() for mm in meshes if mm.nt > 0]
# palm in its own local units (1 unit = 10 m): rescale its vertices around the origin, not the city centre
for i, p in enumerate(palm.P):   # undo city offset: palm was built at local origin
    off = to_engine(np.array([[0.0, 0.0, 0.0]]))[0].astype(np.float32)
    palm.P[i] = p - off
assets.append(palm.write())
def eng(lon, lat, z_above_ground=0.0):
    x, y = (lon - LON0) * KX, (lat - LAT0) * RDEG
    return [round(float(v), 2) for v in to_engine(np.array([[x, y, float(ground(x, y)) + z_above_ground]]))[0]]
landmarks = dict(kc=(46.67441, 24.71135), fa=(46.68501, 24.69020), pif=(46.64153, 24.76369), kafd=(46.64055, 24.76552), dc=(46.63427, 24.74118))
meta = dict(unit_m=UNIT, zbase_m=ZBASE, centre_lonlat=[LON0 + CX / KX, LAT0 + CY / RDEG], box=BOX, assets=assets,
            palms=inst, landmarks={k: dict(ground=eng(*v), top=eng(*v, 150)) for k, v in landmarks.items()},
            buildings=len(blds))
json.dump(meta, open(os.path.join(OUT, "scene.json"), "w"))
tot = sum(a["tris"] for a in assets)
print(f"TOTAL source tris {tot:,} (+ {len(inst):,} palm instances x {palm.nt:,} tris = {len(inst)*palm.nt:,} instanced) in {time.time()-t0:.0f}s")
