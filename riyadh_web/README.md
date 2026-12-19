# Riyadh 3D — public web explorer

Static site (no build step): `site/` can be served by any static host.
`python3 -m http.server -d riyadh_web/site 8765` → http://localhost:8765

## Stack
- MapLibre GL JS 4.7.1: map, SRTM terrain (AWS terrarium tiles), fill-extrusion buildings and trees, vector labels (OpenFreeMap).
- three.js 0.169 custom layer: hand-modelled Kingdom Centre, Al Faisaliah, PIF Tower (`data/landmarks.glb`, 857 KB, 9.6k faces), placed on terrain via `queryTerrainElevation`.
- Imagery: EOX Sentinel-2 cloudless 2016 (CC BY 4.0, ~10 m, native z14) by default. The "High resolution (Esri)" toggle is the Esri World Imagery basemap; public production use needs an ArcGIS Location Platform key and Esri attribution terms.

## Data (`site/data/`, built by `tools/build_web_data.py` from the aerial pipeline's `scene.pkl` / `canopy.pkl`)
| file | raw | gzip | features |
|---|---|---|---|
| buildings.geojson | 19.6 MB | 3.1 MB | 75,464 |
| trees.geojson | 3.65 MB | 214 KB | 36,965 |
| pois.geojson | 382 KB | 63 KB | 1,719 |

Height provenance (shown in-app under Layers → "Colour by height source"):
181 measured OSM tags (0.24%), 40,746 OSM footprints with rule-based heights (54.0%), 34,509 Microsoft footprints with rule-based heights (45.7%), 28 KAFD towers by rule.
Individual heights are therefore approximate; the UI states this rather than hiding it.

## Saqr, the guide falcon (`site/data/saqr.glb`, 98 KB, built by `tools/make_guide_falcon.py`)
Original stylised falcon, modelled, rigged (10-joint skin) and animated procedurally in Blender (bpy), following the
brief → stills → motion gates of the procedural-blender-animation skill (MIT, remi-kailli). Clips: `flap` (20 f, 1.5 Hz),
`glide` (90 f), `look` (60 f). In fly mode and the guided tour it rides 16% of the way down the view ray at a constant
screen size, banks with the turn rate, pitches with the climb rate, flaps on climbs / acceleration / every 5–9 s, and
plays `look` on arrival at each tour stop. Toggle: HUD button or <kbd>B</kbd>.

## Falcon race: time trials, challenge links, hand control (`site/race.js`, `site/hand.js`)
- **Courses**: Olaya Glide (easy, 9 rings, R 150 m), Towers Run (normal, 12, R 110 m), The Needle (hard, 12, R 70 m).
  Ring heights are metres above the terrain under each ring. A ring counts when the falcon crosses its plane, in
  order, within R of its centre; a crossing outside R shows "Missed".
- **Clock**: simulated flight time (the fly loop's dt, capped at 0.1 s per frame), not wall time, so a device that
  drops below 10 fps is slowed down but not penalised.
- **Medals** (gold / silver / bronze = 0.80 / 1.05 / 1.40 × one autopilot run, headless): Olaya Glide 36 / 47 / 63 s
  (autopilot 44.9 s), Towers Run 81 / 106 / 141 s (100.7 s), The Needle 110 / 144 / 192 s (137.0 s). One run per
  course from a simple pursuit autopilot (`window.__race.autopilot = true`), so these are a first calibration, not
  human data; revisit once real times exist.
- **Challenge links**: a finished run is encoded as `#race=<base64url(deflate-raw(header + 5 Hz samples))>`;
  samples are int16 x/y/alt (m, relative to ring 1) + uint8 heading. Opening the link offers to race that run as a
  translucent ghost. Nothing is sent to a server; best times live in `localStorage` (`saqr.best.<course>`).
- **Hand control** (<kbd>H</kbd>, or the HUD / race-panel button): MediaPipe Hand Landmarker (tasks-vision
  0.10.14, Apache-2.0; model self-hosted at `data/models/hand_landmarker.task`, 7.8 MB, loaded on first use) runs
  on the device; video is never uploaded. Open hand = fly forward, fist = hover, move hand left/right = turn,
  up/down = climb/descend, pinch = boost. Neutral position auto-calibrates (hold still ~20 frames); <kbd>C</kbd>
  or Recentre re-calibrates. Controls release if no hand is seen for 400 ms.
- Fly-mode turns now pivot on the falcon rather than the screen centre (MapLibre's rotation centre), which had
  swung the bird along a ~1 km arc and made rings near the centre unreachable by turning.

## 3D trees (`site/trees3d.js`, `site/data/trees/`, built by `tools/make_trees_mifblender.py`)
From zoom 15, the 36,965 satellite-detected tree points nearest the screen centre (up to 3,500; 1,200 on touch devices)
are drawn as instanced 3D models instead of octagonal extrusions; the extrusions stay for the rest.
- Models were built in Blender through [MifBlender](https://github.com/mifsopo1/MifBlender) 1.5.4 (an MCP server that
  drives a running Blender; add-on MIT, server free to use, source-available), headless here:
  - **Street tree** (`street_tree.glb`, 952 tris, 137 KB): `bl_build_tree` preset `oval` (a Conocarpus-like dense
    upright crown), `gameReady` output: leaf clusters baked onto 625 alpha cards, then LOD1 at 40%. The tool built it
    9.65 m tall for a requested 7.5 m; instances are scaled 0.55–0.9.
  - **Date palm** (`date_palm.glb`, 1,520 tris, 190 KB): MifBlender has no palm preset. Crown = `bl_build_plant` fern
    (26 fronds, 3.3 × 8.2 m, 9,072 tris) reduced by `bl_build_lod_chain` to 1,360 tris, on a 160-tri tapered trunk.
    The fern's 18-tri game-ready impostor was rejected: from the map's pitch it reads as a flat cap.
- **Species are illustrative**: the detector finds canopies, not species, so each point is a palm or a broadleaf tree
  by a hash of its coordinates (about half each).
- Leaf-card texture is sampled without mipmaps: mipmapping averaged the ~20% alpha cover below the 0.5 cutoff, which
  removed the leaves from every tree beyond a few hundred metres.
- Cost: re-selecting and placing 3,500 instances takes 13–20 ms (headless CPU), at most every 350 ms while moving.

## Walk around KAFD (`site/walk.js`, `site/data/walker.glb`, built by `tools/make_walker_mhr.py`)
- **Figure.** Body mesh, skeleton and skin weights come from Meta's Momentum Human Rig (MHR v1.2.2, Apache-2.0; licence in `site/data/licenses/MHR-LICENSE.txt`). The script uses the LOD3 mesh (4,899 vertices) and folds MHR's 127 joints into 23 deform bones (twist, finger and face joints merge into their nearest kept ancestor and their skin weights are summed). No Epic/MetaHuman data is used. The script reads MHR's `rig.npz` and `lod3.npz` (`mhr-download-assets --release v1.2.2 --lod 3`); those files are not in the repo.
- **Clothing.**
  - Thobe: the torso and arm surface offset along its normals; sleeves loosen from 1.5 cm to 3.5 cm toward the wrist.
  - Skirt: lofted from waist to ankle. Its weights are blended toward the pelvis and smoothed around each ring so the hem doesn't tear between the legs.
  - Ghutra: a cap shell plus a drape open at the front, with a red and white check texture.
  - Agal: two cords.
  - Body faces hidden by the clothing are deleted.
- **Animation.** Two in-place clips: `walk` (1.0 s loop) and `idle` (4.0 s loop). Each frame, the pelvis height is adjusted so the lowest foot touches the ground.
  - Over the frames where the lower foot is the stance foot, it moves back at 1.0–1.8 m/s.
  - The game uses 1.3 m/s at timeScale 1 (median 1.25 over all frames). Foot slide is visible at other speeds.
- **Size.** 10,766 triangles, 445 KB GLB, 4 bone influences per vertex.
- **Controls.**
  - Keyboard: W/S walk, A/D turn, Shift run (3.4 m/s), R/F or the mouse wheel for camera distance, T/G for camera pitch.
  - Touch: a joystick (up to walk, sideways to turn) and a Run toggle.
- **Collision.**
  - Building outlines come from the map's own `buildings` source (`querySourceFeatures`), so the 19.5 MB GeoJSON is not fetched again.
  - They are binned in a 25 m grid and tested as a 0.35 m body circle against each polygon.
  - If the full step is blocked, the walker slides along the wall by trying each axis separately.
- **Street-level camera: three measured MapLibre limits.**
  1. With terrain on, the camera never goes below about 16 m above the ground (16.1–16.3 m at z21–22.5, at any field of view). Walk mode therefore turns terrain off and restores it on exit. The 30 m DEM is flat at this scale anyway.
  2. Overzoomed building extrusions stop drawing above z22 (drawn at z22, none at z22.5 or z23.4). Zoom is capped at 22 and the camera gets closer by widening the field of view, up to 70°. That gives a camera distance of about 6 m on a phone and about 9 m on a 750 px tall window.
  3. Float32 precision: at z22 the world is about 2.1e9 px wide. The three.js layer now folds the map-centre offset into the projection matrix in float64 and shifts the scene by the opposite amount (relative-to-centre rendering). This also benefits the trees and the falcon.
- **Ground.** At street level the ground is the 10 m Sentinel-2 image (blurry). The Esri imagery layer looks much sharper here.

## Riyadh Ultra (`site/ultra/`, WebGPU)
Prebuilt static output of `../riyadh_ultra` (see that folder for the generator and engine patches); linked from the Places tab.

## Verified (headless Chromium + SwiftShader)
Extrusions, terrain, trees, POIs, landmark GLB placement, building/POI cards, search (with distance hints to disambiguate same-name places), height-source legend, phone bottom sheet. No page errors.

## Known limits
- Sentinel-2 at 10 m blurs below ~z15; buildings carry the close-up views.
- First load fetches ~3.4 MB gzipped GeoJSON; vector tiles (PMTiles) would cut this if the area grows.
- Landmark models are approximations, not survey-grade.
- With terrain on, MapLibre's custom-layer heights are relative to the terrain under the screen centre; the landmark
  groups and the falcon are therefore re-placed every frame.
