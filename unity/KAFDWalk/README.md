# KAFD Walk — Unity 6 first-person exploration game

Walk around King Abdullah Financial District (Riyadh), find and "visit" real venues from OpenStreetMap.

## What is in the game

| Feature | Implementation |
|---|---|
| District geometry | 2.4 × 2.4 km crop around KAFD from the Blender pipeline (`riyadh_render/v2`): 18 meshes, 22,730 faces, MeshColliders on everything |
| Scale check | Builder measures PIF Tower bounds and rescales the city if it is off 385 m by > 3 % |
| Geographic north | Read from exported `axis_north`/`axis_east` empties (no handedness assumptions) |
| Materials | Standard shader; procedural facade tiles (1 bay × 1 floor, UVs in metres), metallic/smoothness masks, tileable ground noise |
| Vegetation | 2,468 OSM/procedural tree positions → low-poly palms/broadleaf combined per 300 m cell |
| Player | CharacterController 1.75 m, step 0.45 m; WASD, mouse look, Shift sprint, Space jump, F fly mode |
| Venues | 73 OSM POIs (42 shops, 10 cafés, 4 banks, 4 restaurants, 3 mosques, 3 pharmacies, 2 stations, 2 fast food, cinema, conference centre) + PIF Tower landmark; beacon + trigger; E = visit (persisted in PlayerPrefs) |
| HUD | IMGUI: compass with nearest unvisited venues, heading-up minimap, venue card (EN/AR name, type, opening hours, website), Tab directory with filters, T teleport |
| Ambience | 40 wandering pedestrians, procedural sky, sun from SW at 32°, dust-haze fog, realtime reflection probe |

## Build

The scene is **generated**, not hand-authored: `Assets/Editor/KafdBuilder.cs` creates it from `Assets/KAFD/KAFD.fbx` + `Assets/Resources/venues.json`.

```bash
# needs an activated Unity licence (Personal is fine)
Unity -batchmode -quit -projectPath unity/KAFDWalk \
      -executeMethod KAFD.EditorTools.KafdBuilder.BuildAll -logFile -
# -> Build/WebGL/  and  Build/Linux/KAFDWalk.x86_64
```
In the editor: menu **KAFD → Build Scene**, then press Play.

CI: `.github/workflows/unity-kafd.yml` (GameCI, manual trigger) — needs `UNITY_LICENSE`, `UNITY_EMAIL`, `UNITY_PASSWORD` secrets.

## Regenerating the data

`Tools/export_kafd.py` (run with Blender 5.x Python, `pip install bpy`):
```bash
python Tools/export_kafd.py riyadh.blend scene.pkl kafd_poi.json out/
```

## Verification status (be precise about what was and was not tested)

* ✅ All C# compiled with Unity 6000.3.30f1's bundled Roslyn against its UnityEngine/UnityEditor assemblies — 0 errors, 0 warnings.
* ✅ FBX round-trip (re-imported in Blender): PIF Tower = 385.0 m, axis markers at +100 m N/E, 18 meshes, 2,545 empties.
* ❌ Not yet executed inside the Unity editor (no licence in the build container) — import, scene generation, play-mode and player builds are **untested**. Expect a first-run fix pass.

## Known limitations

* Building heights: only a minority of KAFD towers have OSM heights; the rest use rule-based estimates (85–225 m for untagged KAFD towers).
* Interiors are not modelled; "visiting" is at the entrance beacon.
* Venue positions are OSM node/centroid coordinates — some sit inside building footprints; the beacon is grounded on whatever surface is above it.
* Pedestrians are capsules; no animation rig.

Data © OpenStreetMap contributors (ODbL).
