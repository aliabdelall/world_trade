"""Prepare Riyadh study-area data (KAFD - Digital City - Olaya - King Salman Park) for Blender.

Inputs : OSM Overpass tiles (buildings b_*.json, ground g_*.json), OSM API ways (special/*.json),
         Microsoft Global ML Building Footprints quadkey 123022032 (no heights for KSA).
Output : scene.pkl with features projected to local metres (x east, y north) around ORIGIN.

Height provenance is recorded per building: 'osm' (height/levels tag), 'rule' (type/size heuristic),
'kafd_rule' (untagged KAFD tower, heuristic), 'ms_rule' (Microsoft footprint, heuristic).
"""
import gzip, glob, json, math, os, pickle, sys, zlib
from collections import Counter
from shapely.geometry import Polygon, LineString, Point, MultiPolygon
from shapely.ops import linemerge, polygonize, unary_union
from shapely.strtree import STRtree

OSM, MSB, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
LAT0, LON0 = 24.730, 46.685
R = 6371008.8 * math.pi / 180
KX, KY = R * math.cos(math.radians(LAT0)), R
BBOX = (24.680, 46.620, 24.785, 46.750)

def P(lat, lon): return ((lon - LON0) * KX, (lat - LAT0) * KY)
def rnd(i, salt=0): return (zlib.crc32(f"{i}:{salt}".encode()) & 0xffffffff) / 2**32

def ring(geom): return [P(p["lat"], p["lon"]) for p in geom if p]

def load_tiles(pat):
    seen = {}
    for f in glob.glob(os.path.join(OSM, pat)):
        for e in json.load(open(f))["elements"]:
            seen[(e["type"], e["id"])] = e
    return list(seen.values())

def elem_polys(e):
    """Polygons for a way (closed) or multipolygon relation."""
    if e["type"] == "way":
        g = e.get("geometry") or []
        if len(g) < 4 or g[0] != g[-1]: return []
        p = Polygon(ring(g))
        return [p if p.is_valid else p.buffer(0)]
    outers, inners = [], []
    for m in e.get("members", []):
        if m.get("type") != "way" or not m.get("geometry"): continue
        (inners if m.get("role") == "inner" else outers).append(LineString(ring(m["geometry"])))
    if not outers: return []
    po = list(polygonize(linemerge(outers)))
    pi = list(polygonize(linemerge(inners))) if inners else []
    res = []
    for p in po:
        for h in pi:
            if p.contains(h.representative_point()): p = p.difference(h)
        res += list(p.geoms) if isinstance(p, MultiPolygon) else [p]
    return [r for r in res if r.area > 1]

def num(v):
    if v is None: return None
    try: return float(str(v).replace(",", ".").split()[0].replace("m", ""))
    except ValueError: return None

def special(wid):
    d = json.load(open(os.path.join(OSM, "special", f"{wid}.json")))["elements"]
    nodes = {e["id"]: e for e in d if e["type"] == "node"}
    w = [e for e in d if e["type"] == "way"][0]
    return Polygon([P(nodes[n]["lat"], nodes[n]["lon"]) for n in w["nodes"]])

KAFD = special(1220645868); KSP = special(915570666); RAC = special(1340483116)
KSP_PAV = special(1340483146); OASIS = special(328281957)

# ---------------------------------------------------------------- hero landmark footprints (OSM way ids)
HERO = {1318596527: "pif_tower", 264745922: "kingdom_centre", 1445986915: "faisaliyah",
        1355137725: "kafd_wtc"}
HERO_SUPPRESS_R = {"kingdom_centre": 75, "faisaliyah": 45, "pif_tower": 40}

# ---------------------------------------------------------------- buildings (OSM)
B = load_tiles("b_*.json")
parts, outlines = [], []
for e in B:
    t = e.get("tags", {})
    for poly in elem_polys(e):
        poly = poly.simplify(0.25)
        if poly.is_empty or poly.area < 6: continue
        rec = dict(id=e["id"], tags=t, poly=poly)
        (parts if "building:part" in t and "building" not in t else outlines).append(rec)

# outlines whose area is >=30 % covered by building:parts are replaced by the parts (OSM 3D convention)
ptree = STRtree([p["poly"] for p in parts])
keep = []
for o in outlines:
    cov = sum(parts[i]["poly"].intersection(o["poly"]).area for i in ptree.query(o["poly"]))
    if cov < 0.3 * o["poly"].area: keep.append(o)
blds = keep + parts

heroes = {}
for b in outlines + parts:
    if b["id"] in HERO: heroes[HERO[b["id"]]] = b["poly"]

def classify(b):
    t, poly, i = b["tags"], b["poly"], b["id"]
    a = poly.area
    bt = t.get("building") or t.get("building:part") or "yes"
    h = num(t.get("height")); lv = num(t.get("building:levels"))
    mh = num(t.get("min_height")) or ((num(t.get("building:min_level")) or 0) * 3.8)
    src = "osm"
    if h is None and lv is not None: h = lv * 3.8 + 1.5
    c = poly.centroid
    in_kafd = KAFD.contains(c)
    if h is None:
        src = "rule"; r = rnd(i)
        if bt in ("house", "detached", "villa", "semidetached_house", "terrace"): h = 7.5 + 3.5 * r
        elif bt in ("apartments", "residential", "dormitory"): h = 11 + 8 * r
        elif bt in ("carport", "roof", "shed", "garage", "garages", "kiosk", "hut"): h = 3.2
        elif bt == "mosque": h = 9 + 4 * r
        elif bt in ("industrial", "warehouse", "transportation", "train_station"): h = 9 + 6 * r
        elif in_kafd and bt in ("yes", "commercial", "office", "hotel") and 700 < a < 4500 and \
                poly.area / poly.minimum_rotated_rectangle.area > 0.6:
            h = 85 + 140 * r ** 1.4; src = "kafd_rule"          # untagged KAFD tower plot
        elif in_kafd and a >= 4500: h = 18 + 14 * r                # podium / garage / conference
        elif bt in ("commercial", "office", "retail", "hotel", "yes"):
            h = (7 + 5 * r) if a < 300 else (12 + 12 * r) if a < 1500 else (14 + 16 * r)
        else: h = 10 + 8 * r
    bt_cls = bt
    if b["id"] == 1355137725: cls = "wtc"
    elif bt in ("house", "detached", "villa", "semidetached_house", "terrace"): cls = "villa"
    elif bt == "mosque": cls = "mosque"
    elif bt in ("carport", "roof"): cls = "carport"
    elif h >= 50: cls = "glass"
    elif bt in ("apartments", "residential", "dormitory"): cls = "apt"
    elif h >= 22: cls = "office"
    elif bt in ("industrial", "warehouse"): cls = "low"
    else: cls = "stone"
    return dict(poly=poly, h=float(h), mh=float(mh), cls=cls, src=src, rnd=rnd(i, 7), id=i, kafd=in_kafd,
                name=t.get("name:en") or t.get("name") or "")

out_b = []
hero_pts = {k: v.centroid for k, v in heroes.items()}
for b in blds:
    c = b["poly"].centroid
    if KSP.contains(c) and not KSP_PAV.contains(c): continue          # former airbase -> park
    if any(c.distance(hero_pts[k]) < HERO_SUPPRESS_R[k] for k in HERO_SUPPRESS_R if k in hero_pts): continue
    if b["id"] in HERO and HERO[b["id"]] != "kafd_wtc": continue
    out_b.append(classify(b))
print("osm buildings", len(out_b), Counter(x["src"] for x in out_b), Counter(x["cls"] for x in out_b))

# ---------------------------------------------------------------- Microsoft footprints fill-in
tree = STRtree([b["poly"] for b in out_b] + list(heroes.values()))
x0, y0 = P(BBOX[0], BBOX[1]); x1, y1 = P(BBOX[2], BBOX[3])
ms = 0
for k, line in enumerate(gzip.open(MSB, "rt")):
    d = json.loads(line)
    co = d["geometry"]["coordinates"][0]
    lon, lat = co[0]
    if not (BBOX[0] < lat < BBOX[2] and BBOX[1] < lon < BBOX[3]): continue
    poly = Polygon([P(la, lo) for lo, la in co]).simplify(0.3)
    if not poly.is_valid or poly.area < 25: continue
    c = poly.centroid
    if KSP.contains(c) or KAFD.contains(c): continue
    if any(tree.geometries[i].intersects(poly) for i in tree.query(poly)): continue
    a = poly.area; r = rnd(k, 3)
    if a < 450: h, cls = 7.5 + 3.5 * r, "villa"
    elif a < 1500: h, cls = 10 + 9 * r, "apt" if r < 0.6 else "stone"
    else: h, cls = 9 + 10 * r, "low" if r < 0.5 else "stone"
    out_b.append(dict(poly=poly, h=h, mh=0.0, cls=cls, src="ms_rule", rnd=rnd(k, 9), id=-k, kafd=False, name=""))
    ms += 1
print("ms fill-in", ms, "total buildings", len(out_b))

# ---------------------------------------------------------------- ground features
G = load_tiles("g_*.json")
W = dict(motorway=11, trunk=11, primary=10, secondary=8.5, tertiary=7, motorway_link=6.5, trunk_link=6.5,
         primary_link=6, secondary_link=5.5, tertiary_link=5, residential=6, unclassified=6, living_street=5,
         service=3.5, pedestrian=5)
roads, skywalks, rails, areas, trees = [], [], [], [], []
def area_kind(t):
    if t.get("leisure") in ("swimming_pool",) or t.get("natural") == "water" or "water" in t: return "water"
    if t.get("leisure") in ("pitch", "stadium", "track"): return "pitch"
    if t.get("leisure") in ("park", "garden", "golf_course", "playground") or \
       t.get("landuse") in ("grass", "recreation_ground", "village_green", "meadow", "forest", "orchard", "cemetery") or \
       t.get("natural") in ("grassland", "scrub", "wood", "shrubbery"): return "grass"
    if t.get("amenity") == "parking": return "parking"
    if t.get("landuse") in ("construction", "brownfield", "greenfield") or t.get("natural") == "sand": return "dirt"
    if t.get("landuse") in ("residential", "commercial", "retail"): return "urban"
    return None
for e in G:
    t = e.get("tags", {})
    if e["type"] == "node":
        if t.get("natural") == "tree": trees.append((*P(e["lat"], e["lon"]), "osm"))
        continue
    hw, rw = t.get("highway"), t.get("railway")
    g = e.get("geometry") or []
    if e["type"] == "way" and hw:
        pts = ring(g)
        if len(pts) < 2: continue
        layer = num(t.get("layer")) or 0
        if hw in ("footway", "corridor", "steps") and layer >= 1 and \
           (t.get("bridge") or t.get("indoor") == "yes") and KAFD.buffer(150).contains(Point(pts[0])):
            skywalks.append(dict(pts=pts, layer=layer)); continue
        if hw in ("footway", "path", "cycleway") and t.get("tunnel") != "yes":
            roads.append(dict(pts=pts, w=2.0, cls="path", z=0.0, bridge=False)); continue
        if hw not in W or t.get("tunnel") in ("yes", "building_passage"): continue
        w = W[hw] * (1.0 if t.get("oneway") == "yes" or hw.endswith("link") else (1.8 if hw in ("motorway", "trunk", "primary") else 1.0))
        lanes = num(t.get("lanes"))
        if lanes: w = max(w * 0.6, lanes * 3.5 + 1)
        br = t.get("bridge") in ("yes", "viaduct") and layer >= 1
        roads.append(dict(pts=pts, w=w, cls=hw, z=6.5 * layer if br else 0.0, bridge=br,
                          major=hw in ("motorway", "trunk", "primary", "secondary"), oneway=t.get("oneway") == "yes"))
        continue
    if e["type"] == "way" and rw in ("subway", "monorail", "light_rail"):
        if t.get("tunnel") == "yes" or not t.get("bridge"): continue
        rails.append(dict(pts=ring(g), kind=rw, layer=num(t.get("layer")) or 1)); continue
    if t.get("natural") == "tree_row":
        ls = LineString(ring(g))
        for d in range(0, int(ls.length), 9): p = ls.interpolate(d); trees.append((p.x, p.y, "row"))
        continue
    k = area_kind(t)
    if k:
        for poly in elem_polys(e):
            if KSP.contains(poly.centroid): continue
            areas.append(dict(poly=poly.simplify(0.4), kind=k))
print("roads", len(roads), "skywalks", len(skywalks), "rails", len(rails), "areas", Counter(a["kind"] for a in areas), "trees", len(trees))

# ---------------------------------------------------------------- street palms along major roads (median/verge)
for r in roads:
    if not r.get("major") or r["bridge"]: continue
    ls = LineString(r["pts"])
    if ls.length < 30: continue
    step = 14 if r["cls"] in ("primary", "secondary") else 18
    off = r["w"] / 2 + 2.5
    for side in ((-1, 1) if not r["oneway"] else (1,)):
        try: o = ls.offset_curve(side * off)
        except Exception: continue
        for d in range(6, int(o.length), step):
            p = o.interpolate(d); trees.append((p.x, p.y, "palm_street"))

# ---------------------------------------------------------------- King Salman Park: procedural landscape
# OSM maps only the outline (interior unmapped, under construction): lawns, groves, a lake, promenades.
import random
random.seed(11)
park = KSP.buffer(-25)
minx, miny, maxx, maxy = park.bounds
lake_c = park.centroid
def blob(cx, cy, length, width, ang, n=9):
    """organic lake: chain of overlapping circles along a meandering spine, smoothed by buffer in/out"""
    circles = []
    for i in range(n):
        t = i / (n - 1) - 0.5
        x = cx + math.cos(ang) * length * t - math.sin(ang) * width * 0.9 * math.sin(t * 5.5)
        y = cy + math.sin(ang) * length * t + math.cos(ang) * width * 0.9 * math.sin(t * 5.5)
        circles.append(Point(x, y).buffer(width * random.uniform(0.55, 1.0), 32))
    return unary_union(circles).buffer(40).buffer(-40)
lakes = unary_union([blob(lake_c.x + 200, lake_c.y + 150, 1300, 120, 0.45, 11),
                     blob(lake_c.x - 700, lake_c.y - 500, 500, 80, -0.3, 6),
                     blob(lake_c.x + 900, lake_c.y - 700, 380, 60, 1.2, 5)]).intersection(park)
areas.append(dict(poly=park, kind="grass_park"))
for g in getattr(lakes, "geoms", [lakes]): areas.append(dict(poly=g, kind="water"))
# promenade grid (curvy paths)
for k in range(14):
    a = random.uniform(0, math.pi)
    c = Point(random.uniform(minx, maxx), random.uniform(miny, maxy))
    pts = [(c.x + math.cos(a) * s + 120 * math.sin(s / 300), c.y + math.sin(a) * s + 120 * math.cos(s / 260)) for s in range(-2500, 2500, 40)]
    ls = LineString(pts).intersection(park).difference(lakes.buffer(12))
    for g in getattr(ls, "geoms", [ls]):
        if g.length > 50: roads.append(dict(pts=list(g.coords), w=7, cls="promenade", z=0.0, bridge=False))
nt = 0; groves = [Point(random.uniform(minx, maxx), random.uniform(miny, maxy)) for _ in range(140)]
while nt < 70000:
    x, y = random.uniform(minx, maxx), random.uniform(miny, maxy)
    p = Point(x, y)
    if not park.contains(p) or lakes.buffer(8).contains(p) or RAC.buffer(30).contains(p): continue
    near = min(g.distance(p) for g in groves)
    if random.random() < math.exp(-near / 110) + 0.03 + 0.25 * (lakes.distance(p) < 60):
        trees.append((x, y, "park_palm" if random.random() < 0.35 else "park_tree")); nt += 1
# Royal Arts Complex massing (Bofill studio) - outline from OSM, form approximate
out_b.append(dict(poly=RAC.buffer(-20).simplify(1), h=28.0, mh=0.0, cls="rac", src="rule", rnd=0.5, id=1340483116, kafd=False, name="Royal Arts Complex"))

pickle.dump(dict(buildings=out_b, heroes={k: list(v.exterior.coords) for k, v in heroes.items()},
                 roads=roads, skywalks=skywalks, rails=rails, areas=areas, trees=trees,
                 kafd=list(KAFD.exterior.coords), ksp=list(KSP.exterior.coords),
                 bounds=(x0, y0, x1, y1), origin=(LAT0, LON0)), open(OUT, "wb"))
print("trees total", Counter(t[2] for t in trees)); print("heroes", {k: round(v.area) for k, v in heroes.items()}, "-> written", OUT)
