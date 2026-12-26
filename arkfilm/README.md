# Two of everything

A scroll-driven film of the Ark, live at `/ark-film/`. The ship is a 140 m civilian livestock carrier in wood; its size, decks and door follow the study in `../ark/`, and its looks are invented.

| Part | What it does |
|---|---|
| `model/lines.py`, `mk.py`, `ship.py` | Hull lines, mesh helpers and the ship itself (1,976 hull planks) in Blender 5.2 |
| `model/parts.py`, `lod.py` | Stalls, stores, hold and pier; the distant fleet ship |
| `model/bake.py`, `pack.mjs` | Bake ambient occlusion, export and compress to GLB |
| `model/sky.py` | Poly Haven skies (CC0) to compact images |
| `animals/` | Scripts that prepare the animals, the vertex-shader walk (`walk.js`) and `credits.json` (all CC BY 4.0) |
| `web/src/story.js` | Every scene's light, sea, fog and camera, as numbers |
| `web/src/sea.js`, `post.js`, `weather.js`, `cast.js`, `sound.js` | Waves and foam, film look, rain and lightning, animals, synthesised sound |

## Rebuild

```
cd model && blender -b --factory-startup -P ship.py
blender -b out/ark.blend --factory-startup -P bake.py -- /tmp/ark_raw.glb ship 24
node pack.mjs /tmp/ark_raw.glb ../web/public/a/ark.glb     # copy out/marks.json to web/src/ if it changed
cd ../web && npm install && npx vite build                 # then copy dist/ to riyadh_web/site/ark-film/
```

A still of any moment: `?shot=4.6&q=high`. The number is the scene and how far through it.
