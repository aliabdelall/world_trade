# Riyadh aerial — staged city build (after the gizmo-labs "Claude Code + Blender city" workflow)

One named camera, one config file, and a pipeline that grows the city in stages, each rendered from the same camera:
**lines → grey → flat → map → ground → final**. All renders are CPU Cycles (4 cores, no GPU).

## Pipeline

| Step | Script | What it does |
|---|---|---|
| Place | `config.json` | Anchor 24.730 N 46.685 E; 1 BU = 1 m, Z up; OSM box 11.7 × 13.1 km; imagery/DEM tiers; named cameras |
| Map data | `../v2/pipeline/fetch.sh`, `prep.py` | OSM via Overpass mirror (Geofabrik is not reachable from this environment), 4×4 tiles |
| Heights | `prep.py` (+ `validate_heights.py`) | tag `height` → `building:levels` → rule by type/size (see findings) |
| Terrain + imagery | `fetch_geo.py` | AWS Terrain Tiles (SRTM) and Esri World Imagery, mosaicked and reprojected Web-Mercator → local metres |
| Check map | `check_map.py` | heights (log scale), height provenance, imagery tiers, camera frusta, detected trees — before any scene build |
| Trees | `canopy.py` | tree detection from RGB imagery (ExG + hue/saturation/brightness + 3×3 majority), one tree per 6 m cell |
| Scene + render | `aerial.py` | drapes the procedural city on the terrain, three-tier satellite ground, satellite roofs (< 45 m), trees, measured sun, HDRI sky (camera-only), shader bevels, camera-only haze; renders a stage |

```bash
python fetch_geo.py config.json geo/
python canopy.py config.json geo/ scene.pkl canopy.pkl
python check_map.py config.json scene.pkl canopy.pkl check_map.png
python aerial.py riyadh.blend config.json geo/ canopy.pkl assets/ final aerial_nw out.png 3840 2160 128
```

## Measured, not assumed

| Quantity | Value | How |
|---|---|---|
| Sun | elevation ≈ 33° ± 3°, azimuth ≈ 164° ± 4° | Kingdom Centre (302 m) shadow in the imagery: ≈ 445 m toward bearing ≈ 344° |
| Terrain relief | 572–702 m a.s.l. in the 18 km city tile; 401–1,082 m in the 140 km region | SRTM (terrarium z14 / z11), 60 m Gaussian to suppress building bumps |
| Imagery tiers | 0.5 m/px over 5.5 km (1,640 tiles) · 2 m/px over 18 km (1,089) · 50 m/px over 140 km (289); 0 missing | `fetch_geo.py` |
| Trees | 11,204 (sharp tier) + 25,761 (mid tier) = 36,965 | `canopy.py` |
| Tree precision | 24/30 = 80 % (Wilson 95 % CI ≈ 63–90 %) are trees; 2 lawns, 4 non-vegetation | manual audit of 30 random detections (seed 2). Recall not measured; trees in deep shadow are missed by design |
| Colour fidelity | nadir render vs photo: R/B 1.21 vs 1.24; mean chroma 18.5 vs 24.9 | sky light strength swept (0.01–0.12) to match |

## Findings that differ from the Rome guide

* **Height data is far thinner than in Rome.** 181 of 75,464 buildings (0.24 %) carry a height/levels tag (Rome outer city: 1.3 % tagged + 12.7 % levels). The guide's
  "median of ≥ 30 tagged buildings within 600 m" rule therefore never fires here; heights are rule-based by building type/size (see `check_map.png`).
* **A satellite-derived height dataset was tested and rejected.** 3D-GloBFP (CC BY 4.0, 2020, grid 1571) covers only 16 % of the buildings in the box, and on the
  29 OSM-tagged buildings it matches, it is *anti*-correlated with the tags (Pearson r = −0.13, MAE 17 m; towers tagged 77–160 m are predicted 7–10 m).
* **Roofs are flat** in Riyadh, so the guide's pitched-roof stage is replaced by projecting the 0.5 m imagery onto low roofs (74,451 roof faces), which also gives
  roof tanks/AC units for free.
* **No visible depth of field.** At ~2–5 km focus, a 40 mm f/5.6 lens has a hyperfocal distance of ~10 m; physically correct DoF is invisible, so none is faked.

## Limitations

* Building heights outside the 0.24 % tagged are estimates; KAFD towers without tags use an 85–225 m rule.
* Outside the OSM box (11.7 × 13.1 km) the city is satellite imagery on terrain only (no 3D buildings) — visible toward the horizon.
* RGB-only tree detection cannot separate palms from broadleaf; species split is an assumed 65/35.
* Satellite imagery contains baked shadows and off-nadir tower lean; the render sun is matched to the photo's sun to minimise the mismatch.

## Licensing

* OSM data © OpenStreetMap contributors (ODbL). SRTM via AWS Terrain Tiles (public domain). HDRI: Poly Haven (CC0).
* **Imagery: Esri World Imagery (Esri, Maxar, Earthstar Geographics).** Usable for demonstration/teaching with attribution; it is **not** licensed for
  commercial use or for redistribution here. Renders that contain the imagery (map / ground / final stages) are therefore **not committed** to this public
  repository. Licensed imagery (e.g. a commercial Maxar/Airbus licence) is required for anything sold or advertised.
