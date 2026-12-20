# Kinetic — a superhero figure built from the Momentum Human Rig

A rigged, animated superhero character (`out/hero.glb`, 490 KB) built entirely from
openly licensed inputs. The physique was derived by measurement and least-squares
solve against anthropometric targets, not sculpted by eye.

![contact sheet](preview/sheet.png)

## Why not Humanoit's own pipeline

The request was to use [Humanoit](https://github.com/azakhary/humanoit). Its core
character path depends on Epic MetaHuman assets distributed under the Unreal Engine
EULA — a licence agreement this work will not accept on the user's behalf, and whose
output could not be published here. No Epic, Unreal or MetaHuman data is used in this
model.

What *is* used is Humanoit's other dependency: **Meta's Momentum Human Rig (MHR)
v1.2.2, Apache-2.0**. That is a complete, openly licensed parametric human body, and it
is sufficient on its own. (Note: the `PrivateAssets/Epic/Addons/body/momentum.fmr`
file in the Humanoit tree carries an Apache-2.0 licence despite its directory name —
"Epic" is Humanoit's folder convention. It is MetaHuman *face topology* and is not
needed here, so it was not used either.)

Nothing from the MHR distribution is redistributed: only the derived mesh is published.

## Method

### 1. Measure the parametric body (`tools/anthro.py`)

MHR LOD3 is a 4,899-vertex mesh with 117 identity shape vectors and a 127-joint
skeleton. The script segments vertices by dominant skin weight — folding twist, finger
and face joints onto their nearest kept ancestor — then measures stature, head height,
breadths, depths and limb girths.

Two measurement details matter:

- **Girths are cut perpendicular to the bone axis**, not horizontally. In the A-pose the
  arms hang at ~35°, so a horizontal slab misses the limb entirely; the first attempt
  returned `NaN` for every girth.
- **Girth is a convex-hull perimeter**, not an angular bin sum. Limb segments are sparse
  (102 vertices for a whole upper arm), so 24 angular bins cannot be filled. A hand-written
  Andrew monotone-chain hull is stable down to 5 points. (scipy is not available here.)

The same routine is run once per shape vector to build the Jacobian of each measurement
with respect to each identity coefficient.

### 2. Solve for the physique (`tools/solve.py`)

Ridge-regularised weighted least squares over 10 measurements, sweeping λ and taking the
first value that keeps every coefficient within ±3 SD, so the body stays a statistically
plausible human. λ = 2.0; ‖c‖ = 5.16, max|c| = 2.52, 19 vectors active.

The solve is then **re-measured on the actual resulting mesh**, because the shape space
is only locally linear and the linear prediction is not the deliverable.

> The first solve produced a pot belly. It optimised chest depth while leaving waist
> *depth* unconstrained, which gained +5.7 cm at the gut. Adding waist depth as the
> highest-weighted negative target fixed it.

### 3. Sculpt what the shape space cannot reach

The identity space is built from real human variation, and real humans do not vary
toward comic proportions. Measured: **no shape vector raises the shoulder-to-waist
ratio.** The dominant axis (#0) is body mass, and it widens the waist (+4.57 cm per
unit) faster than the shoulders (+1.38 cm).

So the shape space is taken as far as it honestly goes, and the remaining silhouette is
explicit anatomical displacement: a waist taper, then two passes of per-side bulge and
lateral fields for deltoids, pectorals, lats, traps, biceps, forearms, quadriceps and
calves, with vertex normals recomputed between passes.

### 4. Proportion remap

Comic figures read tall because the head is small relative to the body. A continuous
piecewise-linear vertical remap (anchored at the feet, knotted at the pelvis and upper
spine) stretches legs ×1.165, torso ×1.105 and head ×1.015, with a smoothstep skull
shrink about the neck. 172.5 cm at 7.6 heads → **191.0 cm at ~8.2 heads**.

The remap is applied identically to mesh vertices and joint rest positions, so the bind
pose stays consistent and the skinning does not drift.

### 5. Costume, rig, animation

The costume is **material regions on the body mesh itself** — no offset shell, so nothing
can poke through at a seam. Face, eyeband, gauntlets, boots and belt are selected
geometrically from the measured mesh. Only the cape, chest emblem and buckle are added
geometry. The cape (23 × 15 quads, width driven by the measured shoulder half-width,
with vertical fold displacement) hangs off four extra bones chained to the upper spine.

23 deform bones are kept from the 127 MHR joints, with skin weights summed onto the kept
ancestor; plus 4 cape bones = 27. Three clips: `idle` (4.0 s), `fly` (2.0 s), `land`
(1.2 s). The cape is driven by a travelling wave down its chain.

## Measured result

All figures measured on the finished mesh (cm; breadths/depths/girths before the
proportion remap, which scales girth ×1.085 uniformly).

| Measurement | MHR base | Kinetic | Δ |
|---|---|---|---|
| stature | 172.5 | **191.0** | +18.5 |
| bideltoid breadth | 50.63 | 52.96 | +2.33 |
| chest breadth | 38.71 | 41.25 | +2.54 |
| chest depth | 27.17 | 28.55 | +1.38 |
| waist breadth | 35.22 | 31.13 | −4.09 |
| waist depth | 28.55 | 25.34 | −3.21 |
| hip breadth | 37.85 | 31.95 | −5.90 |
| upper-arm girth | 35.13 | 38.40 | +3.27 |
| forearm girth | 26.04 | 29.75 | +3.71 |
| thigh girth | 54.47 | 55.84 | +1.37 |
| calf girth | 38.05 | 40.79 | +2.74 |
| **shoulder : waist** | **1.44** | **1.70** | +0.26 |

> An earlier version of this analysis used a clavicle-band width as "shoulder breadth"
> and reported a V-ratio of 1.26. That metric was degenerate — it returned *exactly* the
> same number as chest breadth, because both measured the clavicle segment and neither
> could see the deltoids. Bideltoid breadth replaces it; the table above is the corrected
> set.

## Output

`out/hero.glb` — 5,268 vertices, 10,450 triangles, 27 bones, 6 material primitives
(Skin, Suit, Gauntlets, Emblem, Cape, Mask), 3 clips, 490 KB. Verified by loading in
three.js under headless Chromium: zero errors, all three clips present at the expected
durations, height 1.91 m.

## Running it

```
blender --background --python tools/make_hero_mhr.py
```

Requires Blender 4.x and the MHR v1.2.2 assets (`rig.npz`, `lod3.npz`) on disk; the
build script does not download them. `tools/anthro.py` and `tools/solve.py` regenerate
`anthro.json` and `shape_coeffs.npy` and only need numpy.

## Licensing

| Input | Licence |
|---|---|
| Meta Momentum Human Rig v1.2.2 (body mesh, skeleton, shape space) | Apache-2.0 |
| Costume, cape, emblem, sculpting, animation, build scripts | written here, no third-party assets |
| Epic / Unreal / MetaHuman data | **not used** |

The character is invented. It is not modelled on, named after, or derived from any
existing comics character or any real person.
