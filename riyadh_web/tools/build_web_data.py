"""Build the static data for the Riyadh 3D web explorer.
python build_web_data.py scene.pkl canopy.pkl pois_raw.json out_dir
Outputs (all WGS84): buildings.geojson, trees.geojson, pois.geojson, meta.json"""
import json, math, pickle, sys, collections
from shapely.geometry import Polygon, mapping
PKL, CAN, POI, OUT = sys.argv[1:5]
LAT0, LON0 = 24.730, 46.685
R = 6371008.8 * math.pi / 180; KX, KY = R * math.cos(math.radians(LAT0)), R
def ll(x, y): return (round(LON0 + x / KX, 6), round(LAT0 + y / KY, 6))
D = pickle.load(open(PKL, "rb"))
HERO = {k: Polygon(v) for k, v in D["heroes"].items() if k in ("pif_tower", "kingdom_centre", "faisaliyah")}
SRC = {"osm": 0, "rule": 1, "ms_rule": 2, "kafd_rule": 3}
feats, skipped = [], 0
for b in D["buildings"]:
    p = b["poly"]
    if any(p.intersection(hp).area > 0.3 * p.area for hp in HERO.values()): skipped += 1; continue
    p = p.simplify(0.3, preserve_topology=True)
    if p.is_empty or p.geom_type != "Polygon": continue
    ring = [list(ll(x, y)) for x, y in p.exterior.coords]
    holes = [[list(ll(x, y)) for x, y in r.coords] for r in p.interiors]
    pr = {"h": round(b["h"], 1), "s": SRC[b["src"]], "c": b["cls"]}
    if b["mh"]: pr["mh"] = round(b["mh"], 1)
    if b.get("name"): pr["n"] = b["name"]
    if b["src"] != "ms_rule": pr["id"] = b["id"]
    feats.append({"type": "Feature", "properties": pr, "geometry": {"type": "Polygon", "coordinates": [ring] + holes}})
json.dump({"type": "FeatureCollection", "features": feats}, open(f"{OUT}/buildings.geojson", "w"), separators=(",", ":"), ensure_ascii=False)
C = pickle.load(open(CAN, "rb"))
tf = [{"type": "Feature", "properties": {}, "geometry": {"type": "Point", "coordinates": list(ll(x, y))}} for x, y, f in C["sharp"] + C["mid"]]
json.dump({"type": "FeatureCollection", "features": tf}, open(f"{OUT}/trees.geojson", "w"), separators=(",", ":"))
KINDS = ("amenity", "shop", "tourism", "leisure", "historic", "office")
pf = []; cnt = collections.Counter()
for e in json.load(open(POI))["elements"]:
    t = e.get("tags", {}); c = e.get("center") or e
    k = next((k for k in KINDS if t.get(k)), None)
    if not k or "lat" not in c: continue
    v = t[k]
    if v in ("parking", "parking_entrance", "bench", "waste_basket", "toilets", "vending_machine", "atm", "fuel", "charging_station", "bicycle_parking"): continue
    group = {"restaurant": "food", "cafe": "food", "fast_food": "food", "ice_cream": "food", "food_court": "food",
             "place_of_worship": "worship", "hospital": "health", "clinic": "health", "pharmacy": "health", "dentist": "health", "doctors": "health",
             "school": "education", "university": "education", "college": "education", "kindergarten": "education", "bank": "finance"}.get(v)
    if not group: group = {"shop": "shop", "tourism": "visit", "historic": "visit", "leisure": "leisure", "office": "office"}.get(k, "service")
    p = {"n": t.get("name:en") or t.get("name"), "ar": t.get("name:ar") or (t.get("name") if t.get("name") != t.get("name:en") else ""),
         "k": v.replace("_", " "), "g": group, "o": f"{e['type']}/{e['id']}"}
    for a, b in (("opening_hours", "hrs"), ("website", "web"), ("contact:website", "web"), ("cuisine", "cu")):
        if t.get(a) and b not in p: p[b] = t[a]
    pf.append({"type": "Feature", "properties": p, "geometry": {"type": "Point", "coordinates": [round(c["lon"], 6), round(c["lat"], 6)]}}); cnt[group] += 1
json.dump({"type": "FeatureCollection", "features": pf}, open(f"{OUT}/pois.geojson", "w"), separators=(",", ":"), ensure_ascii=False)
srcn = collections.Counter(f["properties"]["s"] for f in feats)
json.dump({"buildings": len(feats), "hero_footprints_removed": skipped, "height_source_counts": {k: srcn[v] for k, v in SRC.items()},
           "trees": len(tf), "pois": len(pf), "poi_groups": cnt, "origin": [LON0, LAT0],
           "bbox": [46.620, 24.680, 46.750, 24.785]}, open(f"{OUT}/meta.json", "w"), indent=1)
print(json.load(open(f"{OUT}/meta.json")))
