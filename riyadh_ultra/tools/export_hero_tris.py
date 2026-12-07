"""Dump the hand-modelled landmark towers from riyadh.blend as world-space triangles with an atlas region per face.
Run with Blender's Python: python export_hero_tris.py riyadh.blend heroes.npz
Coordinates: local metres, origin 24.730N 46.685E, x east, y north, z up (same frame as scene.pkl)."""
import bpy, bmesh, sys, numpy as np
BLEND, OUT = sys.argv[-2:]
bpy.ops.wm.open_mainfile(filepath=BLEND)
# atlas regions (see gen_riyadh.py REGION): 3 glass blue, 4 gold glass, 5 aluminium, 15 KC silver glass
def region(obj_name, mat_name):
    n, m = obj_name.lower(), mat_name.lower()
    if "globe" in n: return 4
    if "leg" in n or "spire" in n: return 5
    if "skybridge" in n or "arch" in m: return 5
    if "kingdom" in n or "kc_" in n: return 15
    if "faisal" in n or "fa_" in n: return 3
    if "pif" in n: return 3
    return 5
dg = bpy.context.evaluated_depsgraph_get()
P, R = [], []
for o in bpy.data.objects:
    if not (o.name.startswith("hero_") and o.type == "MESH"): continue
    me = o.evaluated_get(dg).to_mesh()
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces[:])
    mw = o.matrix_world
    for f in bm.faces:
        mn = o.material_slots[f.material_index].material.name if o.material_slots and o.material_slots[f.material_index].material else ""
        P.append([tuple(mw @ v.co) for v in f.verts]); R.append(region(o.name, mn))
    bm.free(); o.evaluated_get(dg).to_mesh_clear()
P = np.array(P, np.float32); R = np.array(R, np.uint8)
np.savez_compressed(OUT, tris=P, region=R)
print("HERO TRIS", P.shape, np.bincount(R))
