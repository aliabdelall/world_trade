"""Build the explorer's 3D tree models through MifBlender (an MCP server driving a running Blender).

Outputs site/data/trees/street_tree.glb and site/data/trees/date_palm.glb.

Setup (once):
  - Blender 4.2 LTS; MifBlender 1.5.4 (`pip install mifblender-mcp`, add-on MIT, server free-to-use/source-available)
  - add-on copied to Blender's scripts/addons, a token in ~/.mifbridge/blender_token
  - a headless Blender serving it:
      blender -b --factory-startup --python-expr "import addon_utils; addon_utils.enable('MifBlender');
        import MifBlender; MifBlender.serve_forever(port=8792, token=open('/root/.mifbridge/blender_token').read().strip())"
Run:  <venv>/bin/python make_trees_mifblender.py  (the venv that has mifblender-mcp, which brings the `mcp` client)

Measured (Blender 4.2.17, 2026-12-10):
  street tree: bl_build_tree preset oval, gameReady -> LOD0 2,380 tris (bark 1,130 + 625 leaf cards), LOD1 952 tris (used).
               Asked height 7.5 m, built 9.65 m (the tool's crown envelope overshoots); the app scales instances 0.55-0.9.
  date palm:   no palm preset. bl_build_plant kind fern (26 fronds, 3.3 m x 8.2 m) = 9,072 tris -> bl_build_lod_chain 0.15
               -> 1,360 tris, on a 160-tri tapered, leaning trunk built in bpy. The fern's gameReady impostor (18 tris)
               was tried and rejected: its flat card reads as a mushroom cap from the map's pitch.
"""
import asyncio, json, os, sys
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, "..", "site", "data", "trees"))
TMP = os.environ.get("TREES_TMP", "/tmp/mif_trees")
SERVER = os.environ.get("MIFBLENDER_MCP", os.path.join(os.path.dirname(sys.executable), "mifblender-mcp"))

RESET = """import bpy
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.images): [coll.remove(x) for x in list(coll)]
result = 'clean'"""

TRUNK = """import bpy, bmesh, math
bm = bmesh.new(); H = 9.0; S = 8; R = 10; rings = []
for j in range(R + 1):
    t = j / R; r = 0.36 - 0.1 * t + (0.04 if j % 2 else 0) * (0.2 < t < 0.95); lean = 0.35 * t * t
    rings.append([bm.verts.new((lean + r * math.cos(2 * math.pi * i / S), r * math.sin(2 * math.pi * i / S), H * t)) for i in range(S)])
for j in range(R):
    for i in range(S):
        bm.faces.new((rings[j][i], rings[j][(i + 1) % S], rings[j + 1][(i + 1) % S], rings[j + 1][i]))
me = bpy.data.meshes.new('PalmTrunk'); bm.to_mesh(me); bm.free()
for p in me.polygons: p.use_smooth = True
ob = bpy.data.objects.new('PalmTrunk', me); bpy.context.scene.collection.objects.link(ob)
m = bpy.data.materials.new('PalmTrunk_Bark'); m.use_nodes = True
m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.09, 0.065, 0.045, 1)
me.materials.append(m)
g = bpy.data.objects['PalmCrown_LODGroup']; g.location = (0.35, 0, H - 1.4)
result = {'trunkTris': sum(len(p.vertices) - 2 for p in me.polygons)}"""

EXPORT = """import bpy, os
D, T = %r, %r
def only(names):
    for o in bpy.context.scene.objects: o.select_set(o.name in names)
# leaf card texture: base color + alpha (separate PNGs from the bake) -> one RGBA image
bc = bpy.data.images.load(T + '/T_Conocarpus_LeafCard_BC.png'); al = bpy.data.images.load(T + '/T_Conocarpus_LeafCard_A.png')
w, h = bc.size; px = list(bc.pixels); ap = list(al.pixels)
for i in range(w * h): px[4 * i + 3] = ap[4 * i]
rgba = bpy.data.images.new('tree_leaf_rgba', w, h, alpha=True); rgba.pixels = px
rgba.filepath_raw = T + '/tree_leaf_rgba.png'; rgba.file_format = 'PNG'; rgba.save()
t = bpy.data.objects['Conocarpus_LOD1']; t.parent = None; t.location = (0, 0, 0)
leaf = bpy.data.materials.new('TreeLeaves'); leaf.use_nodes = True; nt = leaf.node_tree; bs = nt.nodes['Principled BSDF']
tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = rgba
nt.links.new(tx.outputs['Color'], bs.inputs['Base Color']); nt.links.new(tx.outputs['Alpha'], bs.inputs['Alpha'])
bs.inputs['Roughness'].default_value = 0.85
bark = bpy.data.materials.new('TreeBark'); bark.use_nodes = True
bark.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.13, 0.1, 0.075, 1)
t.data.materials[0] = bark; t.data.materials[1] = leaf
only({'Conocarpus_LOD1'})
bpy.ops.export_scene.gltf(filepath=D + '/street_tree.glb', use_selection=True, export_format='GLB', export_apply=True,
                          export_attributes=False, export_image_format='AUTO')
c = bpy.data.objects['PalmCrown_LOD2']; mw = c.matrix_world.copy(); c.parent = None; c.matrix_world = mw
fr = bpy.data.materials.new('PalmFronds'); fr.use_nodes = True; p = fr.node_tree.nodes['Principled BSDF']
p.inputs['Base Color'].default_value = (0.16, 0.22, 0.1, 1); p.inputs['Roughness'].default_value = 0.8
c.data.materials.clear(); c.data.materials.append(fr)
tr = bpy.data.objects['PalmTrunk']; only({'PalmCrown_LOD2', 'PalmTrunk'}); bpy.context.view_layer.objects.active = tr
bpy.ops.object.join(); tr.name = 'DatePalm'; only({'DatePalm'})
bpy.ops.export_scene.gltf(filepath=D + '/date_palm.glb', use_selection=True, export_format='GLB', export_apply=True,
                          export_attributes=False)
result = {n: os.path.getsize(D + '/' + n) for n in ('street_tree.glb', 'date_palm.glb')}"""


def calls():
    return [
        ("run_python", {"code": RESET}),
        ("mif_call", {"tool": "bl_build_tree", "args": {
            "name": "Conocarpus", "preset": "oval", "seed": 3, "height": 7.5, "levels": 1, "leaf_shape": "lanceolate",
            "leaf_size": 8, "leaf_count": 160000, "leaves_per_cluster": 16, "leaf_color": [0.05, 0.14, 0.03],
            "leaf_color2": [0.11, 0.22, 0.05], "bark_color": [0.16, 0.13, 0.1], "collision": False,
            "output": "gameReady", "texture_folder": TMP, "texture_size": 512, "lods": [0.4], "triangle_budget": 2400}}),
        ("mif_call", {"tool": "bl_build_plant", "args": {
            "name": "PalmCrown", "kind": "fern", "seed": 5, "height": 330, "width": 820, "count": 26,
            "leaf_color": [0.13, 0.19, 0.07], "leaf_color2": [0.2, 0.25, 0.11]}}),
        ("mif_call", {"tool": "bl_build_lod_chain", "args": {"object": "PalmCrown", "ratios": [0.3, 0.15]}}),
        ("run_python", {"code": TRUNK}),
        ("run_python", {"code": EXPORT % (OUT, TMP)}),
    ]


async def main():
    os.makedirs(TMP, exist_ok=True); os.makedirs(OUT, exist_ok=True)
    env = dict(os.environ, MIF_BLENDER_PORT="8792", MIF_TOOL_PACKS="lean", MIF_HINTS="off", MIF_GENERATIVE="off",
               MIF_BLENDER_TIMEOUT="900")
    async with stdio_client(StdioServerParameters(command=SERVER, args=[], env=env)) as (r, w):
        async with ClientSession(r, w) as s:
            await s.initialize()
            for name, args in calls():
                res = await s.call_tool(name, args)
                txt = "".join(c.text for c in res.content if c.type == "text")
                d = json.loads(txt)
                if not d.get("ok"):
                    sys.exit(f"{name} failed: {txt[:800]}")
                summary = {k: d[k] for k in ("triangles", "result", "lods") if k in d}
                print(name, args.get("tool", ""), json.dumps(summary)[:400])


if __name__ == "__main__":
    asyncio.run(main())
