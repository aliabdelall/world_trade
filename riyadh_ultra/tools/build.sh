#!/usr/bin/env bash
# Riyadh Ultra build: procedural city -> .vmesh2 -> .vgm (cluster DAG) -> packed static site (VGS1/WMT1/WTX1).
# Usage: build.sh ENGINE_DIR WORK_DIR PY [FRAC]
#   ENGINE_DIR  a checkout of github.com/ericflo/webgpu-virtual-mesh (Apache-2.0), with `npm install` done
#   WORK_DIR    scratch dir holding scene.pkl, dem_city.npy, heroes.npz (from the aerial pipeline + export_hero_tris.py)
#   PY          python with numpy, shapely>=2.1, pillow, matplotlib
# Output: ENGINE_DIR/dist-static (deploy under /ultra/)
set -euo pipefail
ENG=$(realpath "$1"); WORK=$(realpath "$2"); PY=$3; FRAC=${4:-1.0}
HERE=$(cd "$(dirname "$0")" && pwd); APP=$HERE/../app

# 1. app sources + engine patches (idempotent)
rm -rf "$ENG/src/demo" "$ENG/src/world" && mkdir -p "$ENG/src/world" "$ENG/src/app" "$ENG/assets"
cp "$APP/index.html" "$ENG/index.html"; cp "$APP/src/app/"* "$ENG/src/app/"; cp "$APP/src/world/riyadh-scene.ts" "$ENG/src/world/"
cd "$ENG"
# fly speed proportional to altitude (engine default 55/165 units/s is tuned for ~200-unit worlds; 1 unit = 10 m here)
sed -i 's|const maxSpeed = keys.fast ? 165.0 : 55.0;|const alt = Math.max(0.2, camera.eyePos[1]); const maxSpeed = Math.min(60.0, Math.max(0.9, alt * 0.55)) * (keys.fast ? 3.5 : 1.0);|' src/engine/scene-renderer.ts
# city-scale view distance
sed -i 's|this.camera.far = 950.0;|this.camera.far = 2400.0;|; s|this.camera.maxDistance = 380.0;|this.camera.maxDistance = 900.0;|' src/engine/renderer.ts
# packer: one world (riyadh_ultra), no studio assets
"$PY" - <<'EOF'
import re
p = 'tools/pack-static.mjs'; s = open(p).read()
s = re.sub(r"const worldDefs = \[.*?\];", "const worldDefs = [\n    ['riyadh_ultra', 'riyadh-scene.ts'],\n  ];", s, flags=re.S)
s = s.replace("const studioIds = new Set(['basalt_citadel', 'obsidian_reliquary']);", "const studioIds = new Set();")
open(p, 'w').write(s)
# upstream fix: stale-victim buckets can hold null slots under eviction pressure (full-density city);
# treat a null slot as "not a victim" instead of dereferencing it
sp = 'src/engine/shared-pool.ts'; s = open(sp).read()
if "(!v || vMark" not in s: s = re.sub(r"vMark\[([^\s\[\]]+(?:\[[^\]]+\])?)\.id\] !== vGen", lambda m: f"(!{m[1]} || vMark[{m[1]}.id] !== vGen)", s)
open(sp, 'w').write(s)
v = 'vite.config.ts'; s = open(v).read()
if "base:" not in s: s = s.replace("export default defineConfig({", "export default defineConfig({\n  base: process.env.ULTRA_BASE || '/ultra/',")
open(v, 'w').write(s)
EOF
grep -q "alt \* 0.55" src/engine/scene-renderer.ts && grep -q "far = 2400" src/engine/renderer.ts && grep -q "riyadh_ultra" tools/pack-static.mjs

if [ "${SKIPGEO:-0}" = "1" ]; then "$PY" "$HERE/make_scene_ts.py" "$WORK/gen/scene.json" "$ENG/src/world/riyadh-data.ts" && npx vite build --logLevel warn && node tools/pack-static.mjs && rm -rf dist-static/report && echo "BUILD OK (web only)"; exit 0; fi
# 2. geometry + textures
rm -rf "$WORK/gen" && mkdir -p "$WORK/gen"
"$PY" "$HERE/gen_riyadh.py" "$WORK/scene.pkl" "$WORK/dem_city.npy" "$WORK/heroes.npz" "$WORK/gen" --frac "$FRAC"
"$PY" "$HERE/gen_atlas.py" "$ENG/assets"
"$PY" - "$ENG/assets" <<'EOF'
import sys, numpy as np; from PIL import Image
a = np.array(Image.open(sys.argv[1] + '/ry_atlas_diff.jpg')); n = np.array(Image.open(sys.argv[1] + '/ry_atlas_nor.jpg'))
Image.fromarray(a[1024:1536, 1024:1536]).save(sys.argv[1] + '/ry_floor_diff.jpg', quality=90)   # sand region
Image.fromarray(n[1024:1536, 1024:1536]).save(sys.argv[1] + '/ry_floor_nor.jpg', quality=90)
EOF
"$PY" "$HERE/make_scene_ts.py" "$WORK/gen/scene.json" "$ENG/src/world/riyadh-data.ts"

# 3. cluster DAG per asset
[ -x tools/vgm-builder/vgm-builder ] || npm run build:compiler
rm -f assets/*.vgm
for f in "$WORK"/gen/*.vmesh2; do
  id=$(basename "$f" .vmesh2)
  ./tools/vgm-builder/vgm-builder --vmesh2 "$f" --merge-disconnected --out "assets/$id.vgm" | grep -E "Done in|Source tris|File size|LOD levels"
done

# 4. web bundle + static pack
npx vite build --logLevel warn
node tools/pack-static.mjs
rm -rf dist-static/report
echo "BUILD OK -> $ENG/dist-static"
