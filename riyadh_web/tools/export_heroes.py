"""Export the hand-modelled landmark towers (Kingdom Centre, Al Faisaliah, PIF Tower) to one GLB in local metres
(origin 24.730N 46.685E, x east, y north, z up in Blender -> glTF Y-up). python export_heroes.py riyadh.blend out.glb"""
import bpy, sys
BLEND, OUT = sys.argv[-2:]
bpy.ops.wm.open_mainfile(filepath=BLEND)
keep = [o for o in bpy.data.objects if o.name.startswith("hero_") and o.type == "MESH"]
def mat(name, rgb, metal, rough, emit=None):
    m = bpy.data.materials.new(name); b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1); b.inputs["Metallic"].default_value = metal; b.inputs["Roughness"].default_value = rough
    if emit: b.inputs["Emission Color"].default_value = (*emit, 1); b.inputs["Emission Strength"].default_value = 0.6
    return m
GLASS_KC = mat("kc_glass", (0.36, 0.46, 0.55), 0.7, 0.18); GLASS_FA = mat("fa_glass", (0.40, 0.52, 0.58), 0.7, 0.15)
GLASS_PIF = mat("pif_glass", (0.30, 0.44, 0.52), 0.75, 0.12); ALU = mat("alu", (0.78, 0.79, 0.81), 0.9, 0.3)
GOLD = mat("globe", (0.85, 0.70, 0.40), 0.9, 0.2); ARCH = mat("kc_arch", (0.55, 0.62, 0.72), 0.6, 0.25, emit=(0.3, 0.45, 0.8))
for o in keep:
    n = o.name; me = o.data
    for i, s in enumerate(o.material_slots):
        mn = s.material.name if s.material else ""
        if "globe" in n: m = GOLD
        elif "leg" in n or "spire" in n: m = ALU
        elif "skybridge" in n or "arch" in mn: m = ARCH
        elif "kingdom" in n: m = GLASS_KC
        elif "faisal" in n: m = GLASS_FA
        elif "pif" in n: m = GLASS_PIF
        else: m = ALU
        s.link = "DATA"; me.materials[i] = m
bpy.ops.object.select_all(action="DESELECT")
for o in keep: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_apply=True, export_yup=True,
                          export_materials="EXPORT", export_texcoords=False, export_normals=True)
print("HEROES", [o.name for o in keep], sum(len(o.data.polygons) for o in keep), "faces")
