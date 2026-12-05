"""Tree detection from RGB satellite imagery (no NIR available).
Vegetation index ExG = 2g - r - b on chromatic coordinates; canopy = ExG > T and dark enough to exclude lawns
(lawns are bright, canopy is shaded). Trees are placed one per CELL x CELL cell whose canopy fraction > FRAC,
at the canopy centroid of that cell. Points on building footprints are removed.
usage: canopy.py config.json geo_dir scene.pkl out.pkl"""
import json, sys, pickle, numpy as np
from PIL import Image
from shapely.strtree import STRtree
from shapely.geometry import Point
Image.MAX_IMAGE_PIXELS = None
CFG = json.load(open(sys.argv[1])); GEO = sys.argv[2]; D = pickle.load(open(sys.argv[3], "rb"))
layers = {L["name"]: L for L in CFG["imagery"]["layers"]}
polys = [b["poly"] for b in D["buildings"]]; tree = STRtree(polys)
def detect(name, cell, frac, down=1, exclude_rect=None):
    L = layers[name]; x0, y0, x1, y1 = L["rect_m"]; res = L["res_m"] * down
    im = Image.open(f"{GEO}/{name}.jpg")
    if down > 1: im = im.resize((im.width // down, im.height // down), Image.BOX)
    a = np.asarray(im).astype(np.float32)
    s = a.sum(2) + 1e-3; r, g, b = a[..., 0] / s, a[..., 1] / s, a[..., 2] / s
    exg = 2 * g - r - b; lum = a.mean(2)
    mx, mn = a.max(2), a.min(2); sat = (mx - mn) / (mx + 1e-3)
    # hue in degrees (green ~ 120); asphalt/shadows are low-saturation, roofs/sand are orange-yellow (hue < 60)
    R_, G_, B_ = a[..., 0], a[..., 1], a[..., 2]
    hue = np.degrees(np.arctan2(np.sqrt(3) * (G_ - B_), 2 * R_ - G_ - B_)) % 360
    gb = G_ / (B_ + 1)
    mask = (exg > 0.09) & (sat > 0.30) & (hue > 72) & (hue < 150) & (lum > 30) & (lum < 95) & (gb > 1.35)
    # 3x3 majority filter: canopy is spatially coherent, JPEG chroma noise is not
    mi = mask.astype(np.uint8); acc = np.zeros(mi.shape, np.uint8)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1): acc += np.roll(np.roll(mi, dy, 0), dx, 1)
    mask = acc >= 5
    k = int(round(cell / res)); H, W = mask.shape; H2, W2 = H // k, W // k
    m = mask[:H2 * k, :W2 * k].reshape(H2, k, W2, k)
    fr = m.mean((1, 3))
    yy, xx = np.mgrid[0:k, 0:k]
    cnt = m.sum((1, 3)) + 1e-6
    cy = (m * yy[None, :, None, :]).sum((1, 3)) / cnt; cx = (m * xx[None, :, None, :]).sum((1, 3)) / cnt
    rows, cols = np.nonzero(fr > frac)
    px = (cols * k + cx[rows, cols] + 0.5) * res + x0
    py = y1 - (rows * k + cy[rows, cols] + 0.5) * res
    pts = []
    for x, y, f in zip(px, py, fr[rows, cols]):
        if exclude_rect and exclude_rect[0] < x < exclude_rect[2] and exclude_rect[1] < y < exclude_rect[3]: continue
        pt = Point(x, y)
        if any(polys[i].contains(pt) for i in tree.query(pt)): continue
        pts.append((float(x), float(y), float(f)))
    print(f"{name}: canopy cover {100*mask.mean():.1f}% of layer, {len(pts)} trees (cell {cell} m, min fraction {frac})")
    return pts, mask
sharp_pts, sharp_mask = detect("sharp", 6.0, 0.35, down=2)       # 1 m/px analysis
mid_pts, _ = detect("mid", 8.0, 0.45, down=1, exclude_rect=layers["sharp"]["rect_m"])
pickle.dump({"sharp": sharp_pts, "mid": mid_pts}, open(sys.argv[4], "wb"))
Image.fromarray((sharp_mask * 255).astype(np.uint8)).save(sys.argv[4].replace(".pkl", "_mask_sharp.png"))
