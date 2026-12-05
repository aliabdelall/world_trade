"""Clip 3D-GloBFP (grid 1571, SA) to the Riyadh box -> globfp_riyadh.pkl [(poly_xy_metres, height_m)]"""
import shapefile, pickle, sys, math, numpy as np
from shapely.geometry import Polygon
SHP, OUT = sys.argv[1], sys.argv[2]
BBOX = (24.680, 46.620, 24.785, 46.750); LAT0, LON0 = 24.730, 46.685
R = 6371008.8 * math.pi / 180; KX, KY = R * math.cos(math.radians(LAT0)), R
r = shapefile.Reader(SHP); print(r.fields[1:])
out = []; hs = []
for sr in r.iterShapeRecords():
    x0, y0, x1, y1 = sr.shape.bbox
    if x1 < BBOX[1] or x0 > BBOX[3] or y1 < BBOX[0] or y0 > BBOX[2]: continue
    pts = sr.shape.points[: (sr.shape.parts[1] if len(sr.shape.parts) > 1 else None)]
    p = Polygon([((lon - LON0) * KX, (lat - LAT0) * KY) for lon, lat in pts])
    if not p.is_valid: p = p.buffer(0)
    if p.is_empty or p.geom_type != "Polygon": continue
    rec = sr.record.as_dict(); h = rec.get("Height") or rec.get("height") or rec.get("H") or list(rec.values())[-1]
    out.append((p, float(h))); hs.append(float(h))
hs = np.array(hs)
print("in box:", len(out), "height pctl 5/25/50/75/95/99/max:", np.percentile(hs, [5, 25, 50, 75, 95, 99]).round(1), hs.max())
pickle.dump(out, open(OUT, "wb"))
