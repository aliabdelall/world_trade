# Gulper

A scroll-driven 3D page about a fictional deep-sea salvage machine. Built with the two skills in
[cth9191/blender-to-web](https://github.com/cth9191/blender-to-web) (MIT, Chase AI): model by named parts, bake for the web, light it live.

| Path | What |
|---|---|
| `model/parts.json` | The numbers every part is built from. Metres, forward −X, up +Z. |
| `model/build.py`, `kit.py` | Build the machine in Blender 5.2 → `out/gulper.blend`, `out/source.json` |
| `model/wreck.py` | Build the ship's bow and rocks → `out/wreck.blend` |
| `model/preview.py` | Path-traced (Cycles) reference stills of the assembled machine |
| `model/build_web_glb.py` | The skill's bake script, patched to bake ambient occlusion per texel instead of per vertex |
| `model/assets.mjs` | Raw GLB → `*_heavy.glb` (desktop) and `*_light.glb` (phones, tablets) |
| `web/src/story.js` | Every camera shot, as numbers |
| `web/src/machine.js` | The rig: jaws, arm, lamp, iris, propellers, teardown |
| `web/src/post.js` | HDR pipeline: volumetric light, depth of field, bloom, grade |
| `web/src/world.js` | Studio reflections, marine snow, bubbles, seabed, wreck |

## Rebuild

```sh
cd model
blender -b --factory-startup -P build.py && blender -b --factory-startup -P wreck.py
BAKE_SAMPLES=8 blender -b out/gulper.blend --factory-startup -P build_web_glb.py -- web.json --tag heavy
BAKE_SAMPLES=8 blender -b out/wreck.blend --factory-startup -P build_web_glb.py -- web_wreck.json --tag wreck
node assets.mjs web_work/heavy_raw.glb ../web/public/assets3d/gulper 0.45   # needs @gltf-transform/*, meshoptimizer, sharp
node assets.mjs web_work/wreck_raw.glb ../web/public/assets3d/wreck 0.45
cp ../web/tex/*.jpg ../web/public/assets3d/
cd ../web && npm install && npx vite build      # then copy dist/ to riyadh_web/site/gulper/
```

`index.html?shot=<0–8>&q=heavy` draws one still frame of the story, for checking a shot without scrolling.

## Credits

Sand textures: `aerial_beach_01`, Poly Haven (CC0). Typeface: Newsreader (SIL OFL 1.1). three.js (MIT).

## Changing one part

Copy `web.json`, keep only the sections you changed, bake with that file, then
`node swap_section.mjs web_work/heavy_raw.glb web_work/<tag>_raw.glb web_work/final_raw.glb`.
`web_fix.json` is such a copy.
