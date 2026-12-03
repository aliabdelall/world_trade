"""Crop the KAFD district out of riyadh.blend and export a Unity-ready FBX + venues.json.
python export_kafd.py <riyadh.blend> <scene.pkl> <kafd_poi.json> <out_dir>
- 2.4 km square around KAFD, recentred at the origin (Blender Z-up metres; FBX baked to Y-up).
- Game materials: flat PBR colours named M_<class> (Unity rebuilds them with procedural window textures).
- Empties: venue_<i> (OSM POIs), tree_<kind>_<i>, spawn_player. Metadata in venues.json.
"""
import bpy, bmesh, json, math, pickle, sys
from mathutils import Vector

BLEND, PKL, POI, OUT = sys.argv[-4:]
bpy.ops.wm.open_mainfile(filepath=BLEND)
sc = bpy.context.scene
C = bpy.data.objects["pt_kafd"].location.copy(); C.z = 0
HALF = 1200.0
LAT0, LON0 = 24.730, 46.685
R = 6371008.8 * math.pi / 180; KX, KY = R * math.cos(math.radians(LAT0)), R
def P(lat, lon): return Vector(((lon - LON0) * KX, (lat - LAT0) * KY, 0))

keep_prefix = ("bld_", "hero_", "roads", "paths", "area_", "kafd_skywalks", "elevated_rail", "piers", "mosque_domes")
COLORS = {"villa": (0.86, 0.76, 0.62), "apt": (0.82, 0.74, 0.62), "stone": (0.80, 0.70, 0.56), "office": (0.62, 0.64, 0.66),
          "low": (0.70, 0.68, 0.64), "glass": (0.30, 0.42, 0.48), "wtc": (0.78, 0.72, 0.62), "mosque": (0.95, 0.93, 0.88),
          "rac": (0.90, 0.82, 0.66), "road": (0.16, 0.16, 0.16), "concrete": (0.70, 0.69, 0.66), "path": (0.80, 0.74, 0.64),
          "grass": (0.20, 0.36, 0.10), "water": (0.05, 0.20, 0.24), "pitch": (0.15, 0.40, 0.12), "parking": (0.30, 0.30, 0.29),
          "dirt": (0.55, 0.43, 0.30), "urban": (0.66, 0.60, 0.52), "ground": (0.74, 0.66, 0.54), "pif": (0.32, 0.45, 0.52),
          "kc": (0.46, 0.52, 0.58), "roof": (0.78, 0.76, 0.72), "alu": (0.78, 0.79, 0.80), "skywalk": (0.55, 0.68, 0.74), "dome": (0.94, 0.92, 0.86)}
MAT = {}
def gm(name):
    if name not in MAT:
        m = bpy.data.materials.new("M_" + name); m.use_nodes = True
        b = m.node_tree.nodes["Principled BSDF"]
        for l in list(b.inputs["Base Color"].links): m.node_tree.links.remove(l)
        b.inputs["Base Color"].default_value = (*COLORS.get(name, (0.7, 0.7, 0.7)), 1)
        b.inputs["Metallic"].default_value = 0.6 if name in ("glass", "pif", "kc", "skywalk", "alu") else 0.0
        b.inputs["Roughness"].default_value = 0.15 if name in ("glass", "pif", "kc", "skywalk", "water") else 0.8
        MAT[name] = m
    return MAT[name]
def game_mat_for(obj, slot_mat):
    n = obj.name; mn = slot_mat.name if slot_mat else ""
    if n.startswith("bld_"): return n[4:]
    if n == "hero_pif_tower": return "pif"
    if n.startswith("hero_"): return "alu" if any(k in n for k in ("leg", "spire", "bridge", "skybridge")) else ("kc" if "kingdom" in n else "glass")
    if n.startswith("area_"): return n[5:]
    if n == "roads": return "road" if mn == "road" else "concrete"
    if n == "paths": return "path"
    if n == "kafd_skywalks": return "skywalk"
    if n == "mosque_domes": return "dome"
    return "concrete"

out_objs = []
for o in list(sc.objects):
    if o.type != "MESH" or not o.name.startswith(keep_prefix) or o.modifiers: continue
    me = o.data.copy(); me.transform(o.matrix_world)
    bm = bmesh.new(); bm.from_mesh(me)
    dead = [f for f in bm.faces if abs(f.calc_center_median().x - C.x) > HALF or abs(f.calc_center_median().y - C.y) > HALF]
    bmesh.ops.delete(bm, geom=dead, context="FACES")
    if not bm.faces: bm.free(); continue
    bmesh.ops.translate(bm, vec=-C, verts=bm.verts)
    names = [game_mat_for(o, m) for m in me.materials]
    is_bld = o.name.startswith(("bld_", "hero_"))
    if is_bld:  # roofs get their own material so facade textures don't tile across them
        roof_idx = len(names); names.append("roof")
        bm.normal_update()
        for f in bm.faces:
            if f.normal.z > 0.7: f.material_index = roof_idx
    bm.to_mesh(me); bm.free()
    me.materials.clear()
    for n in names: me.materials.append(gm(n))
    # keep only UVMap + needed attributes
    for a in [a.name for a in me.attributes if a.name in ("rnd", "bh", "wall", "rw", "major", "desert")]: me.attributes.remove(me.attributes[a])
    nm = o.name; o.name = nm + "__src"   # free the name so the exported object keeps it exactly (no .001 suffix)
    no = bpy.data.objects.new(nm, me); out_objs.append(no)

# ground slab for the crop
bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=HALF)
me = bpy.data.meshes.new("ground"); bm.to_mesh(me); me.materials.append(gm("ground"))
uv = me.uv_layers.new(name="UVMap")
for l in me.loops: v = me.vertices[l.vertex_index].co; uv.data[l.index].uv = (v.x, v.y)
out_objs.append(bpy.data.objects.new("ground", me))

D = pickle.load(open(PKL, "rb"))
markers = []
def empty(name, loc):
    e = bpy.data.objects.new(name, None); e.location = loc; markers.append(e); return e
k = 0
for x, y, kind in D["trees"]:
    if abs(x - C.x) < HALF and abs(y - C.y) < HALF:
        empty(f"tree_{'palm' if 'palm' in kind or kind == 'osm' else 'broad'}_{k}", Vector((x - C.x, y - C.y, 0))); k += 1

# venues from OSM POIs
pois = json.load(open(POI))["elements"]
want_amen = {"restaurant", "cafe", "fast_food", "place_of_worship", "cinema", "theatre", "arts_centre", "conference_centre",
             "bank", "pharmacy", "fitness_centre", "library", "events_venue"}
venues = []
for e in pois:
    t = e.get("tags", {}); nm = t.get("name:en") or t.get("name")
    if not nm: continue
    kind = t.get("amenity") if t.get("amenity") in want_amen else ("shop" if t.get("shop") else t.get("tourism") or
            ("station" if t.get("railway") == "station" or t.get("public_transport") == "station" else None))
    if not kind: continue
    c = e.get("center") or e
    p = P(c["lat"], c["lon"]) - C
    if abs(p.x) > HALF or abs(p.y) > HALF: continue
    if any((Vector(v["_p"]) - p.xy).length < 4 and v["name"] == nm for v in venues): continue
    venues.append(dict(name=nm, name_ar=t.get("name") if t.get("name") != nm else "", kind=kind,
                       subtype=t.get("shop") or t.get("cuisine") or t.get("religion") or "",
                       hours=t.get("opening_hours", ""), website=t.get("website", t.get("contact:website", "")),
                       osm=f"{e['type']}/{e['id']}", _p=(p.x, p.y)))
landmarks = [("PIF Tower", "landmark", "385 m, HOK / Omrania - tallest building in Riyadh", "pt_pif"),
             ("KAFD World Trade Center", "landmark", "304 m, Gensler - stone 'cleft rock' facade, public observatory", None),
             ("KAFD Grand Mosque", "landmark", "Omrania - 'desert rose' form, stone ridges shade the building", None)]
pif = bpy.data.objects.get("pt_pif")
if pif: venues.insert(0, dict(name="PIF Tower", name_ar="برج صندوق الاستثمارات العامة", kind="landmark", subtype="", hours="",
                              website="", osm="way/1318596527", info="385 m - HOK / Omrania. Faceted crystalline curtain wall with diagonal fins.",
                              _p=((pif.location - C).x + 30, (pif.location - C).y - 30)))
for i, v in enumerate(venues):
    empty(f"venue_{i}", Vector((v["_p"][0], v["_p"][1], 0)))
# spawn on the plaza south of PIF Tower
sp = (pif.location - C) + Vector((60, -90, 0)) if pif else Vector((0, 0, 0))
empty("spawn_player", Vector((sp.x, sp.y, 2)))
# reference axes: Unity derives north/east from these instead of assuming the FBX handedness conversion
empty("axis_origin", Vector((0, 0, 0))); empty("axis_north", Vector((0, 100, 0))); empty("axis_east", Vector((100, 0, 0)))

# new clean scene for export
exp = bpy.data.scenes.new("export")
for o in out_objs + markers: exp.collection.objects.link(o)
bpy.context.window_manager.windows[0].scene = exp if bpy.context.window_manager.windows else None
for s in list(bpy.data.scenes):
    if s != exp: bpy.data.scenes.remove(s)
bpy.ops.object.select_all(action="SELECT")
import os; os.makedirs(OUT, exist_ok=True)
bpy.ops.export_scene.fbx(filepath=os.path.join(OUT, "KAFD.fbx"), use_selection=False, object_types={"MESH", "EMPTY"},
                         apply_scale_options="FBX_SCALE_ALL", axis_forward="-Z", axis_up="Y", bake_space_transform=True,
                         mesh_smooth_type="FACE", use_mesh_modifiers=False, add_leaf_bones=False, path_mode="STRIP")
for v in venues:
    v["info"] = v.get("info") or ""
    v.pop("_p")
json.dump(dict(venues=venues, source="OpenStreetMap contributors (ODbL)", crop_half_m=HALF,
               origin_local_m=[C.x, C.y], pif_height_m=385.0), open(os.path.join(OUT, "venues.json"), "w"), ensure_ascii=False, indent=1)
tri = sum(len(o.data.polygons) for o in out_objs)
print("EXPORT objects", len(out_objs), "faces", tri, "trees", k, "venues", len(venues), "->", OUT)
