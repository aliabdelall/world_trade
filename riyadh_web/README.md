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
