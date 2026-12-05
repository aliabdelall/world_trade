"""Fetch + mosaic + reproject web-mercator tiles (imagery, DEM) onto the local metre grid defined in config.json.
Output per layer: <name>.jpg (imagery) or <name>.npy (DEM, metres) covering rect_m at res_m. Tiles are cached."""
import json, math, os, sys, io, time, concurrent.futures as cf, urllib.request
import numpy as np
from PIL import Image
CFG = json.load(open(sys.argv[1])); OUT = sys.argv[2]; CACHE = os.path.join(OUT, "tiles"); os.makedirs(CACHE, exist_ok=True)
LAT0, LON0 = CFG["anchor"]["lat"], CFG["anchor"]["lon"]
R = 6371008.8 * math.pi / 180; KX, KY = R * math.cos(math.radians(LAT0)), R
URL = {"img": "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
       "dem": "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"}
def ll(x, y): return LAT0 + y / KY, LON0 + x / KX
def merc(lat, lon, z):  # global pixel coords at zoom z (256-px tiles)
    n = 256 * 2 ** z
    return (lon + 180) / 360 * n, (1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2 * n
def get(kind, z, x, y):
    p = os.path.join(CACHE, f"{kind}_{z}_{x}_{y}" + (".jpg" if kind == "img" else ".png"))
    if not os.path.exists(p):
        for a in range(5):
            try:
                req = urllib.request.Request(URL[kind].format(z=z, x=x, y=y), headers={"User-Agent": "riyadh-aerial-research/1.0"})
                data = urllib.request.urlopen(req, timeout=30).read(); open(p, "wb").write(data); break
            except Exception as e:
                if a == 4: print("FAIL", kind, z, x, y, e); return None
                time.sleep(1.5 * (a + 1))
    return p
def layer(kind, L):
    z, (x0, y0, x1, y1), res = L["zoom"], L["rect_m"], L["res_m"]
    # tile range covering the rect (corners in mercator)
    lats, lons = zip(*[ll(x, y) for x in (x0, x1) for y in (y0, y1)])
    px0, py0 = merc(max(lats), min(lons), z); px1, py1 = merc(min(lats), max(lons), z)
    tx0, ty0, tx1, ty1 = int(px0 // 256), int(py0 // 256), int(px1 // 256), int(py1 // 256)
    jobs = [(tx, ty) for tx in range(tx0, tx1 + 1) for ty in range(ty0, ty1 + 1)]
    t = time.time()
    with cf.ThreadPoolExecutor(8) as ex: paths = dict(zip(jobs, ex.map(lambda j: get(kind, z, *j), jobs)))
    W, H = (tx1 - tx0 + 1) * 256, (ty1 - ty0 + 1) * 256
    mos = np.zeros((H, W, 3), np.uint8)
    for (tx, ty), p in paths.items():
        if p is None: continue
        im = np.asarray(Image.open(p).convert("RGB"))
        mos[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = im
    missing = sum(p is None for p in paths.values())
    # reproject: output pixel centres in local metres (row 0 = north) -> mercator pixel -> bilinear sample
    nx, ny = int(round((x1 - x0) / res)), int(round((y1 - y0) / res))
    xs = x0 + (np.arange(nx) + 0.5) * res; ys = y1 - (np.arange(ny) + 0.5) * res
    lon = LON0 + xs / KX; lat = LAT0 + ys / KY
    n = 256 * 2 ** z
    mx = (lon + 180) / 360 * n - tx0 * 256
    my = (1 - np.log(np.tan(np.radians(lat)) + 1 / np.cos(np.radians(lat))) / np.pi) / 2 * n - ty0 * 256
    def samp(arr):
        """bilinear sampling in 256-row strips (keeps peak memory ~ O(strip), the full mosaic stays uint8)"""
        chans = arr.shape[2] if arr.ndim == 3 else 1
        out = np.zeros((ny, nx, chans), np.float32)
        x0i = np.clip(np.floor(mx - 0.5).astype(int), 0, arr.shape[1] - 2); fx = np.clip(mx - 0.5 - x0i, 0, 1)[None, :, None]
        for r0 in range(0, ny, 256):
            r1 = min(ny, r0 + 256)
            y0i = np.clip(np.floor(my[r0:r1] - 0.5).astype(int), 0, arr.shape[0] - 2); fy = np.clip(my[r0:r1] - 0.5 - y0i, 0, 1)[:, None, None]
            def g(yy, xx):
                v = arr[yy[:, None], xx[None, :]]
                return (v if v.ndim == 3 else v[..., None]).astype(np.float32)
            out[r0:r1] = (g(y0i, x0i) * (1 - fx) * (1 - fy) + g(y0i, x0i + 1) * fx * (1 - fy)
                          + g(y0i + 1, x0i) * (1 - fx) * fy + g(y0i + 1, x0i + 1) * fx * fy)
        return out
    if kind == "img":
        out = np.clip(samp(mos), 0, 255).astype(np.uint8); del mos
        Image.fromarray(out).save(os.path.join(OUT, L["name"] + ".jpg"), quality=92)
    else:
        m = mos.astype(np.float32); elev = m[..., 0] * 256 + m[..., 1] + m[..., 2] / 256 - 32768; del m
        out = samp(elev)[..., 0]; np.save(os.path.join(OUT, "dem_" + L["name"] + ".npy"), out)
        print(f"   DEM {L['name']}: min {out.min():.0f} p5 {np.percentile(out,5):.0f} median {np.median(out):.0f} p95 {np.percentile(out,95):.0f} max {out.max():.0f} m")
    print(f"{kind} {L['name']} z{z}: {len(jobs)} tiles ({missing} missing) -> {nx}x{ny} px @ {res} m  [{time.time()-t:.0f}s]", flush=True)
for L in CFG["dem"]["layers"]: layer("dem", L)
for L in CFG["imagery"]["layers"]: layer("img", L)
