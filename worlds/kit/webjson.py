"""python3 webjson.py out.json file root ao  name:collection:px ...   (glow1..3 become lights)"""
import sys, json
o, f, root, ao, *S = sys.argv[1:]
json.dump({"model": {"file": f+".glb", "root": root, "sections": {n: {"collection": c, "triangles": 600000, "atlas_px": int(p)} for n, c, p in (s.split(':') for s in S)}, "emissive": {f"glow{i}": {"materials": [f"glow{i}"], "color": [1, 1, 1]} for i in range(1, 1+int(__import__('os').environ.get('GLOWS', 3)))}, "loose_max": .0008, "cull": "section", "ao_distance": float(ao), "normals": True}}, open(o, 'w'), indent=1)
