# Riyadh 3D — KAFD, Digital City, Olaya, King Salman Park (Blender Cycles, headless)

Renders: `renders/` (1920×1080, labelled; `AB_*` = real-time-style vs path-traced comparison).

## Pipeline
1. `pipeline/fetch.sh b|g` — OSM buildings / ground features via Overpass (4×4 tiles, bbox 24.680–24.785 N, 46.620–46.750 E).
2. `pipeline/prep.py <osm_dir> <ms_footprints.csv.gz> <scene.pkl>` — projects to local metres, merges
   Microsoft Global ML Building Footprints (quadkey 123022032) where OSM has no building, infers heights,
   assigns material classes, generates street palms, cars and the King Salman Park landscape.
3. `pipeline/build.py <scene.pkl> <assets_dir> <riyadh.blend>` — meshes, UV-in-metres facade shaders,
   hero models (PIF Tower, Kingdom Centre, Al Faisaliyah), Geometry-Nodes instancing.
4. `pipeline/render.py <blend> <assets> <shot> <out.png> <res%> <spp> [full|raster]`.
5. `pipeline/compose.py <final_dir>` — labels and A/B sheets.

Assets (Poly Haven, CC0): HDRIs kloppenheim_06_puresky, qwantani_dusk_2_puresky; textures aerial_sand,
aerial_asphalt_01, leafy_grass, beige_wall_001, concrete_pavement, large_sandstone_blocks_01.

## Data provenance and accuracy
- Footprints: © OpenStreetMap contributors (ODbL); Microsoft Global ML Building Footprints (ODbL).
- Heights: only 185 of 75,463 buildings carry OSM height/levels tags (e.g. PIF Tower 385 m, KAFD WTC 304 m,
  Al Majdoul 244 m). All others are **inferred** from type and footprint area (villas 7.5–11 m, etc.);
  28 untagged KAFD tower plots get 85–225 m by rule. Microsoft footprints have no height data for KSA.
- Hero towers are procedural approximations from public dimensions, not architectural drawings.
- King Salman Park: OSM maps only the outline; the interior (lawns, groves, lakes, xeriscape, paths) is a
  procedural design, not the actual masterplan. Former airbase buildings inside the outline are removed.
- Digital City: OSM footprints with inferred heights and generic stone/plaster materials (no design source found).

## Scene statistics
1.36 M unique triangles + 375,554 instances (108k trees, 53k cars, 15k street lamps, 199k rooftop tanks/AC)
≈ 44.8 M effective triangles. Render times on 4 CPU cores, no GPU, 32–48 spp + OIDN: 1.0–5.2 min per frame.
