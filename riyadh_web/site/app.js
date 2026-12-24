// Riyadh 3D explorer: MapLibre GL (map, terrain, extrusions) + three.js custom layer (hand-modelled landmark towers)
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { initHandControl } from "./hand.js";
import { initRace } from "./race.js";
import { initWalk } from "./walk.js";
import { initTrees3D } from "./trees3d.js";

const ORIGIN = [46.685, 24.730];                 // local model origin (metres, x east / y north)
const SUN = { az: 164, el: 33 };                  // measured from Kingdom Centre's shadow in satellite imagery
const BOX = [46.620, 24.680, 46.750, 24.785];     // 3D building coverage
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const LANDMARKS = [
  { id: "kc", name: "Kingdom Centre", ar: "برج المملكة", ll: [46.67441, 24.71135], h: "302 m", yr: "2002",
    text: "Ellerbe Becket with Omrania. The inverted-parabola opening is crossed by a 300 m-high sky bridge.", cam: { zoom: 16.2, pitch: 68, bearing: 150 } },
  { id: "fa", name: "Al Faisaliah Tower", ar: "برج الفيصلية", ll: [46.68501, 24.69020], h: "267 m", yr: "2000",
    text: "Foster + Partners. Saudi Arabia's first skyscraper; the golden glass sphere sits near the top of the tapering frame.", cam: { zoom: 16.3, pitch: 66, bearing: -20 } },
  { id: "pif", name: "PIF Tower", ar: "برج صندوق الاستثمارات العامة", ll: [46.64153, 24.76369], h: "385 m", yr: "2020s",
    text: "HOK. The tallest building in Riyadh, at the centre of the King Abdullah Financial District.", cam: { zoom: 15.8, pitch: 70, bearing: 40 } },
  { id: "kafd", name: "King Abdullah Financial District", ar: "مركز الملك عبدالله المالي", ll: [46.64055, 24.76552], h: "",
    text: "Dense business district of towers linked by shaded skywalks and a monorail loop.", cam: { zoom: 15.2, pitch: 62, bearing: -35 } },
  { id: "dc", name: "Riyadh Digital City", ar: "المدينة الرقمية", ll: [46.63427, 24.74118], h: "",
    text: "Mixed-use technology district on the western edge of the model.", cam: { zoom: 15.6, pitch: 58, bearing: 20 } },
  { id: "ksp", name: "King Salman Park", ar: "حديقة الملك سلمان", ll: [46.72325, 24.71893], h: "",
    text: "Planned as one of the largest urban parks in the world, on the former Riyadh air base. Under construction: what you see is the satellite view, not the finished park.", cam: { zoom: 14.3, pitch: 55, bearing: 10 } },
  { id: "rac", name: "Royal Arts Complex", ar: "المجمع الملكي للفنون", ll: [46.70877, 24.71824], h: "",
    text: "Cultural complex planned inside King Salman Park (under construction).", cam: { zoom: 15.8, pitch: 60, bearing: -10 } },
];

// ------------------------------------------------------------------ map style
const style = {
  version: 8,
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  sources: {
    s2: { type: "raster", tileSize: 256, maxzoom: 14, tiles: ["https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg"],
          attribution: '<a href="https://s2maps.eu">Sentinel-2 cloudless 2016 by EOX</a> (CC BY 4.0, contains Copernicus data)' },
    esri: { type: "raster", tileSize: 256, maxzoom: 19, tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
            attribution: "Imagery: Esri, Maxar, Earthstar Geographics" },
    dem: { type: "raster-dem", encoding: "terrarium", tileSize: 256, maxzoom: 14, tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"],
           attribution: "Terrain: SRTM via AWS Terrain Tiles" },
    ofm: { type: "vector", url: "https://tiles.openfreemap.org/planet" },
    buildings: { type: "geojson", data: "data/buildings.geojson", generateId: true, maxzoom: 16, tolerance: 0.3,
                 attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, Microsoft Building Footprints (ODbL)' },
    trees: { type: "geojson", data: { type: "FeatureCollection", features: [] }, maxzoom: 16 },
    pois: { type: "geojson", data: "data/pois.geojson" },
    landmarks: { type: "geojson", data: { type: "FeatureCollection", features: LANDMARKS.map(l => ({ type: "Feature", properties: { id: l.id, name: l.name }, geometry: { type: "Point", coordinates: l.ll } })) } },
    box: { type: "geojson", data: { type: "Feature", geometry: { type: "LineString", coordinates: [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]], [BOX[0], BOX[1]]] } } },
  },
  layers: [
    { id: "bg", type: "background", paint: { "background-color": "#cbb999" } },
    { id: "img-s2", type: "raster", source: "s2", paint: { "raster-saturation": -0.05, "raster-contrast": 0.08 } },
    { id: "img-esri", type: "raster", source: "esri", layout: { visibility: "none" } },
    { id: "box", type: "line", source: "box", paint: { "line-color": "#ffffff", "line-opacity": 0.55, "line-width": 1.5, "line-dasharray": [3, 3] } },
    { id: "roads-lbl", type: "symbol", source: "ofm", "source-layer": "transportation_name", minzoom: 13,
      layout: { "symbol-placement": "line", "text-field": ["coalesce", ["get", "name:en"], ["get", "name_en"], ["get", "name"]], "text-font": ["Noto Sans Regular"], "text-size": 12 },
      paint: { "text-color": "#fff", "text-halo-color": "rgba(30,25,18,.85)", "text-halo-width": 1.4 } },
    { id: "place-lbl", type: "symbol", source: "ofm", "source-layer": "place", filter: ["in", ["get", "class"], ["literal", ["suburb", "neighbourhood", "quarter", "city", "town"]]],
      layout: { "text-field": ["coalesce", ["get", "name:en"], ["get", "name_en"], ["get", "name"]], "text-font": ["Noto Sans Bold"], "text-size": ["interpolate", ["linear"], ["zoom"], 10, 12, 15, 15], "text-transform": "uppercase", "text-letter-spacing": 0.08 },
      paint: { "text-color": "#fff", "text-halo-color": "rgba(30,25,18,.8)", "text-halo-width": 1.6 } },
    { id: "trees", type: "fill-extrusion", source: "trees", minzoom: 13.5,
      paint: { "fill-extrusion-color": "#3f5f26", "fill-extrusion-height": ["get", "h"], "fill-extrusion-base": ["get", "b"], "fill-extrusion-opacity": 0.95 } },
    { id: "bld", type: "fill-extrusion", source: "buildings",
      paint: { "fill-extrusion-color": ["case", ["boolean", ["feature-state", "sel"], false], "#e2571b", COLOR_LOOK()],
               "fill-extrusion-height": ["get", "h"], "fill-extrusion-base": ["coalesce", ["get", "mh"], 0],
               "fill-extrusion-opacity": 1, "fill-extrusion-vertical-gradient": true } },
    { id: "pois", type: "circle", source: "pois", minzoom: 14,
      paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 14, 3, 18, 7], "circle-color": GROUP_COLOR(), "circle-stroke-color": "#fff", "circle-stroke-width": 1.2, "circle-pitch-alignment": "viewport" } },
    { id: "pois-lbl", type: "symbol", source: "pois", minzoom: 16.5,
      layout: { "text-field": ["get", "n"], "text-font": ["Noto Sans Regular"], "text-size": 12, "text-offset": [0, 1.1], "text-anchor": "top", "text-max-width": 9 },
      paint: { "text-color": "#fff", "text-halo-color": "rgba(30,25,18,.85)", "text-halo-width": 1.3 } },
    { id: "lm-lbl", type: "symbol", source: "landmarks",
      layout: { "text-field": ["get", "name"], "text-font": ["Noto Sans Bold"], "text-size": 14, "text-anchor": "bottom", "text-offset": [0, -0.6], "text-allow-overlap": false, "symbol-sort-key": ["match", ["get", "id"], "kafd", 9, "dc", 8, 0] },
      paint: { "text-color": "#fff", "text-halo-color": "#e2571b", "text-halo-width": 2 } },
  ],
  sky: { "sky-color": "#9fb6c9", "horizon-color": "#e4d8c3", "fog-color": "#e9dcc6", "sky-horizon-blend": 0.6, "horizon-fog-blend": 0.7, "fog-ground-blend": 0.85 },
  light: { anchor: "map", position: [1.4, SUN.az, 90 - SUN.el], intensity: 0.42, color: "#fff4e2" },
};
function COLOR_LOOK() {   // sandstone/stucco by class, glass for towers; slight per-height lift
  return ["match", ["get", "c"],
    "glass", "#7f97a3", "office", "#a9aaa6", "wtc", "#c9b48f", "rac", "#cdb38c", "mosque", "#f1ece1", "villa", "#e6d7bd", "apt", "#ddc9a8",
    "stone", "#d6c2a0", "low", "#cbb999", "carport", "#bdb7ab", "#d9c7a6"];
}
function COLOR_QUALITY() {
  return ["match", ["get", "s"], 0, "#2f9e44", 1, "#e8a33d", 2, "#d9693b", 3, "#7c4dff", "#999"];
}
function GROUP_COLOR() {
  return ["match", ["get", "g"], "food", "#f08c00", "shop", "#c2255c", "worship", "#f5d142", "health", "#e03131", "education", "#1c7ed6",
    "finance", "#2f9e44", "visit", "#ffffff", "leisure", "#66a80f", "office", "#868e96", "#adb5bd"];
}

const map = new maplibregl.Map({
  container: "map", style, center: [46.664, 24.722], zoom: 13.3, pitch: 62, bearing: -28, maxPitch: 85,
  maxBounds: [[46.2, 24.45], [47.15, 25.05]], hash: true, attributionControl: false,
  customAttribution: "Landmark models hand-built; heights mostly estimated",
});
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "bottom-right");
map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
map.addControl(new maplibregl.GeolocateControl({ trackUserLocation: false }), "bottom-right");
try { maplibregl.setRTLTextPlugin("https://cdn.jsdelivr.net/npm/@mapbox/mapbox-gl-rtl-text@0.2.3/mapbox-gl-rtl-text.min.js", true); } catch (e) {}

// ------------------------------------------------------------------ trees: points -> small octagonal canopies (3D on terrain)
async function loadTrees() {
  const fc = await getJSON("data/trees.geojson");
  const k = 1 / (111320 * Math.cos(24.73 * Math.PI / 180)), kl = 1 / 110574;
  let seed = 7, feats_i = 0; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const feats = fc.features.map(f => {
    const [x, y] = f.geometry.coordinates, r = 2.2 + rnd() * 1.6, ring = [];
    for (let i = 0; i <= 8; i++) { const a = i * Math.PI / 4; ring.push([x + Math.cos(a) * r * k, y + Math.sin(a) * r * kl]); }
    return { type: "Feature", properties: { h: 6 + rnd() * 5, b: 2.5, i: feats_i++ }, geometry: { type: "Polygon", coordinates: [ring] } };
  });
  map.getSource("trees").setData({ type: "FeatureCollection", features: feats });
  // near the camera the same points are drawn as instanced 3D trees (trees3d.js), and these octagons are filtered out there
  const pts = new Float64Array(fc.features.length * 2);
  fc.features.forEach((f, i) => { pts[2 * i] = f.geometry.coordinates[0]; pts[2 * i + 1] = f.geometry.coordinates[1]; });
  window.__trees3d = initTrees3D({ map, hero: heroLayer, points: pts });
}

// ------------------------------------------------------------------ landmark towers (three.js custom layer)
// a dropped download is tried three times; after that the map says what is missing instead of failing silently
const missing = new Set();
function lost(what) { missing.add(what); let n = $("lost"); if (!n) { n = Object.assign(document.createElement("p"), { id: "lost", className: "lost" }); n.setAttribute("role", "status"); document.body.append(n); } n.textContent = `Could not load: ${[...missing].join(", ")}. Reload the page to try again.`; }
async function getJSON(url, n = 3) { for (let i = 1; ; i++) { try { const r = await fetch(url); if (!r.ok) throw new Error(`HTTP ${r.status}`); return await r.json(); } catch (e) { if (i >= n) throw e; await new Promise(s => setTimeout(s, 700 * i)); } } }
function loadModel(url, ok, what, i = 1) { new GLTFLoader().load(url, ok, undefined, () => i < 3 ? setTimeout(loadModel, 700 * i, url, ok, what, i + 1) : lost(what)); }
const heroLayer = (() => {
  let renderer, scene, camera, groups = {}, m_;
  // Saqr, the guide falcon (data/saqr.glb: skinned, clips flap / glide / look, faces -Z, ~0.62 m long)
  const bird = { obj: null, mixer: null, act: {}, cur: null, show: true, t: 0, prev: null, brg: null, roll: 0, pitch: 0, hs: 0, vs: 0, flapT: 0, nextBurst: 4, gltf: null, geo: null, scale: 1 };
  const hooks = new Set();   // per-frame callbacks (race rings, ghost); return true to keep repainting
  const mc = maplibregl.MercatorCoordinate.fromLngLat(ORIGIN, 0), s = mc.meterInMercatorCoordinateUnits();
  const base = new THREE.Matrix4().makeTranslation(mc.x, mc.y, mc.z).scale(new THREE.Vector3(s, -s, s)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
  const SITES = { kc: [46.67441, 24.71135], fa: [46.68501, 24.69020], pif: [46.64153, 24.76369] };
  const siteOf = n => n.includes("kingdom") || n.includes("kc_") ? "kc" : n.includes("fa") ? "fa" : "pif";
  return {
    id: "heroes", type: "custom", renderingMode: "3d",
    onAdd(m, gl) {
      m_ = m; camera = new THREE.Camera(); scene = new THREE.Scene();
      const d = new THREE.DirectionalLight(0xfff1dc, 2.6);
      const az = SUN.az * Math.PI / 180, el = SUN.el * Math.PI / 180;   // model space: x east, y up, z south
      d.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); scene.add(d);
      scene.add(new THREE.HemisphereLight(0xcfe0ff, 0xb59c74, 0.9));
      renderer = new THREE.WebGLRenderer({ canvas: m.getCanvas(), context: gl, antialias: true });
      renderer.autoClear = false;
      const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
      loadModel("data/landmarks.glb", g => {
        for (const k of Object.keys(SITES)) { groups[k] = new THREE.Group(); scene.add(groups[k]); }
        [...g.scene.children].forEach(o => groups[siteOf(o.name.toLowerCase())].add(o));
        this.updateElevation(); m.triggerRepaint();
      }, "landmark towers");
      loadModel("data/saqr.glb", g => {
        bird.gltf = g; bird.obj = g.scene; bird.obj.visible = false; bird.obj.rotation.order = "YXZ"; scene.add(bird.obj);
        bird.obj.traverse(o => { if (o.isMesh) o.frustumCulled = false; });   // skinned bounds lag the animation
        bird.mixer = new THREE.AnimationMixer(bird.obj);
        for (const c of g.animations) bird.act[c.name] = bird.mixer.clipAction(c);
        bird.act.look.setLoop(THREE.LoopOnce, 1); bird.act.look.clampWhenFinished = false;
        bird.mixer.addEventListener("finished", () => this.play("glide", 0.6));
        this.play("glide", 0);
      }, "the falcon");
    },
    updateElevation() {
      for (const [k, ll] of Object.entries(SITES)) if (groups[k]) groups[k].position.y = (map.getTerrain() ? map.queryTerrainElevation(ll) : 0) || 0;
    },
    play(name, fade = 0.35) {
      const a = bird.act[name]; if (!a || bird.cur === a) return;
      a.reset().setEffectiveWeight(1).play();
      if (bird.cur) bird.cur.crossFadeTo(a, fade, false);
      bird.cur = a;
    },
    get bird() { return bird; },
    get scene() { return scene; },
    get geo() { return bird.geo; },           // {lng, lat, alt (m ASL), brg} of the falcon, updated every frame in fly mode
    get birdScale() { return bird.scale; },
    addHook(fn) { hooks.add(fn); m_?.triggerRepaint(); return () => hooks.delete(fn); },
    // lng/lat/altitude above sea level -> custom-layer coordinates (x east, y up relative to centre terrain, z south)
    toLayer(lng, lat, alt) {
      const e0 = map.getTerrain() ? map.transform.elevation || 0 : 0, p = maplibregl.MercatorCoordinate.fromLngLat([lng, lat], alt - e0);
      return [(p.x - mc.x) / s, p.z / s, (p.y - mc.y) / s];
    },
    cue(name) { if (bird.obj?.visible) this.play(name, 0.25); },
    toggleBird(v) { bird.show = v ?? !bird.show; m_.triggerRepaint(); return bird.show; },
    // place the bird a fixed fraction of the way down the view ray, so it keeps a constant screen size at any altitude
    updateBird() {
      const now = performance.now() / 1000, dt = Math.min(0.1, bird.t ? now - bird.t : 0); bird.t = now;
      const flying = window.__fly?.on || touring, active = bird.show && flying;
      if (bird.obj) bird.obj.visible = active;
      if (!flying) { bird.prev = null; bird.geo = null; return false; }
      // With terrain on, MapLibre's custom-layer space measures height relative to the terrain under the screen
      // centre (transform.elevation); queryTerrainElevation() uses the same datum. MapLibre 4 has no
      // getFreeCameraOptions(), so take the camera from transform.getCameraPosition() (altitude above sea level).
      const cam = map.transform.getCameraPosition(), c = map.getCenter(), e0 = map.getTerrain() ? map.transform.elevation || 0 : 0;
      const cp = maplibregl.MercatorCoordinate.fromLngLat(cam.lngLat, cam.altitude - e0);
      const tc = maplibregl.MercatorCoordinate.fromLngLat(c, 0);
      const F = 0.16, p = { x: cp.x + (tc.x - cp.x) * F, y: cp.y + (tc.y - cp.y) * F, z: cp.z + (tc.z - cp.z) * F };
      const dist = Math.hypot(tc.x - cp.x, tc.y - cp.y, tc.z - cp.z) * F / s;          // metres camera -> bird
      p.z -= dist * 0.05 * s;                                                           // sit a little below the screen centre
      const gm = new maplibregl.MercatorCoordinate(p.x, p.y, p.z), gl_ = gm.toLngLat();
      bird.geo = { lng: gl_.lng, lat: gl_.lat, alt: gm.toAltitude() + e0, brg: map.getBearing() };
      bird.scale = dist * 0.2;
      if (!bird.obj) return true;
      bird.obj.position.set((p.x - mc.x) / s, p.z / s, (p.y - mc.y) / s);
      bird.obj.scale.setScalar(bird.scale);
      // motion cues from the camera itself: turn rate -> bank, climb rate -> pitch and wingbeats
      const brg = map.getBearing();
      if (bird.prev && dt > 0) {
        let dB = brg - bird.brg; dB = ((dB + 540) % 360) - 180;
        const hs = Math.hypot(cp.x - bird.prev.x, cp.y - bird.prev.y) / s / dt, vs = (cp.z - bird.prev.z) / s / dt;
        const k = Math.min(1, dt * 3);
        bird.roll += (Math.max(-0.75, Math.min(0.75, -dB / dt * 0.012)) - bird.roll) * k;
        bird.pitch += (Math.max(-0.35, Math.min(0.35, vs / Math.max(30, hs) * 0.8)) - bird.pitch) * k;
        const accel = (hs - bird.hs) / dt; bird.hs += (hs - bird.hs) * k; bird.vs += (vs - bird.vs) * k;
        const moving = bird.hs > 3;
        if (moving) bird.nextBurst -= dt;
        if (bird.vs > 4 || accel > 20 || (moving && bird.nextBurst < 0)) { bird.flapT = 1.4; bird.nextBurst = 5 + Math.random() * 4; }
        if (bird.cur !== bird.act.look) this.play((bird.flapT -= dt) > 0 ? "flap" : "glide", 0.5);
      }
      bird.prev = { x: cp.x, y: cp.y, z: cp.z }; bird.brg = brg;
      bird.obj.rotation.set(bird.pitch, -brg * Math.PI / 180, bird.roll);
      bird.mixer.update(dt);
      return true;
    },
    render(gl, matrix) {
      if (!renderer) return;
      this.updateElevation();   // heights are relative to the terrain under the screen centre, which changes as the camera moves
      let animating = this.updateBird();
      for (const h of hooks) if (h()) animating = true;
      // Relative-to-centre rendering: fold the (float64) offset of the map centre into the projection matrix and
      // shift the scene by the opposite amount, so the float32 values uploaded to the GPU stay small. Without this,
      // at street-level zooms (z > 20) geometry kilometres from ORIGIN jitters by hundreds of pixels or vanishes.
      const cc = maplibregl.MercatorCoordinate.fromLngLat(map.getCenter(), 0), ox = (cc.x - mc.x) / s, oz = (cc.y - mc.y) / s;
      scene.position.set(-ox, 0, -oz);
      camera.projectionMatrix = new THREE.Matrix4().fromArray(matrix).multiply(base).multiply(new THREE.Matrix4().makeTranslation(ox, 0, oz));
      renderer.resetState(); renderer.render(scene, camera);
      if (animating) map.triggerRepaint();   // keep the wingbeat running while the map is otherwise still
    },
  };
})();

// ------------------------------------------------------------------ UI
const $ = id => document.getElementById(id);
const card = $("card");
const SRC = ["measured (OSM height tag)", "estimated (OSM footprint, rule by type and size)", "estimated (Microsoft footprint, rule by size)", "estimated (KAFD tower rule, 85–225 m)"];
function showCard(html) { card.innerHTML = `<button class="x" aria-label="Close">×</button>${html}`; card.hidden = false; card.querySelector(".x").onclick = closeCard; }
let selId = null;
function closeCard() { card.hidden = true; if (selId !== null) map.setFeatureState({ source: "buildings", id: selId }, { sel: false }); selId = null; }
function landmarkCard(l) {
  showCard(`<h2>${esc(l.name)}</h2><div class="ar">${esc(l.ar)}</div>${l.h ? `<span class="tag">${esc(l.h)} · ${esc(l.yr)}</span>` : ""}<p>${esc(l.text)}</p>`);
}
function flyToLandmark(l, dur = 2600) { map.flyTo({ center: l.ll, ...l.cam, duration: dur, essential: true }); }

$("landmarks").innerHTML = LANDMARKS.map((l, i) => `<li data-i="${i}" tabindex="0"><span class="h">${esc(l.h || "")}</span><b>${esc(l.name)}</b><span>${esc(l.text.split(".")[0])}</span></li>`).join("");
$("landmarks").addEventListener("click", e => { const li = e.target.closest("li"); if (!li) return; const l = LANDMARKS[+li.dataset.i]; flyToLandmark(l); landmarkCard(l); collapse(); });
$("landmarks").addEventListener("keydown", e => { if (e.key === "Enter") e.target.click(); });

document.querySelectorAll(".tabs button").forEach(b => b.onclick = () => {
  document.querySelectorAll(".tabs button").forEach(x => x.setAttribute("aria-selected", x === b));
  document.querySelectorAll(".tab").forEach(t => t.hidden = t.id !== "tab-" + b.dataset.tab);
  expand();
});
const panel = $("panel");
const expand = () => panel.dataset.open = "true", collapse = () => { if (matchMedia("(max-width:700px)").matches) panel.dataset.open = "false"; };
$("grab").onclick = () => panel.dataset.open = panel.dataset.open === "true" ? "false" : "true";

// layers
document.querySelectorAll("input[name=img]").forEach(r => r.onchange = () => {
  map.setLayoutProperty("img-s2", "visibility", r.value === "s2" ? "visible" : "none");
  map.setLayoutProperty("img-esri", "visibility", r.value === "esri" ? "visible" : "none");
});
let META = null;
document.querySelectorAll("input[name=bcol]").forEach(r => r.onchange = () => {
  const q = r.value === "quality";
  map.setPaintProperty("bld", "fill-extrusion-color", ["case", ["boolean", ["feature-state", "sel"], false], "#e2571b", q ? COLOR_QUALITY() : COLOR_LOOK()]);
  $("legend").hidden = !q;
});
$("t-terrain").onchange = e => { map.setTerrain(e.target.checked ? { source: "dem", exaggeration: 1 } : null); setTimeout(() => { heroLayer.updateElevation(); window.__trees3d?.refresh(); map.triggerRepaint(); }, 600); };
$("t-trees").onchange = e => { map.setLayoutProperty("trees", "visibility", e.target.checked ? "visible" : "none"); window.__trees3d?.refresh(); };
$("t-pois").onchange = e => ["pois", "pois-lbl"].forEach(id => map.setLayoutProperty(id, "visibility", e.target.checked ? "visible" : "none"));
$("t-labels").onchange = e => ["roads-lbl", "place-lbl"].forEach(id => map.setLayoutProperty(id, "visibility", e.target.checked ? "visible" : "none"));

// search: landmarks + 1,719 OSM places (client side)
let POIS = [];
const q = $("q"), res = $("results");
q.addEventListener("input", () => {
  const s = q.value.trim().toLowerCase();
  if (s.length < 2) { res.hidden = true; return; }
  const hits = [...LANDMARKS.filter(l => (l.name + " " + l.ar).toLowerCase().includes(s)).map(l => ({ t: "lm", l, n: l.name, k: "landmark" })),
    ...POIS.filter(p => ((p.properties.n || "") + " " + (p.properties.ar || "") + " " + p.properties.k).toLowerCase().includes(s)).slice(0, 30).map(p => ({ t: "poi", p, n: p.properties.n, k: p.properties.k + " · " + near(p.geometry.coordinates) }))].slice(0, 25);
  res.innerHTML = hits.length ? hits.map((h, i) => `<li data-i="${i}" tabindex="0"><span>${esc(h.n)}</span><small>${esc(h.k)}</small></li>`).join("") : `<li>No match in the 3D area</li>`;
  res.hidden = false;
  res.onclick = e => { const li = e.target.closest("li[data-i]"); if (!li) return; const h = hits[+li.dataset.i]; res.hidden = true; q.value = h.n;
    if (h.t === "lm") { flyToLandmark(h.l); landmarkCard(h.l); } else { map.flyTo({ center: h.p.geometry.coordinates, zoom: 17.2, pitch: 60, duration: 2200 }); poiCard(h.p.properties); }
    collapse(); };
});
q.addEventListener("keydown", e => { if (e.key === "Enter") res.querySelector("li[data-i]")?.click(); if (e.key === "Escape") res.hidden = true; });

function near([x, y]) {   // "1.2 km NE of Kingdom Centre" to tell same-name places apart
  let best = null;
  for (const l of LANDMARKS) { const dx = (x - l.ll[0]) * 101170, dy = (y - l.ll[1]) * 110574, d = Math.hypot(dx, dy); if (!best || d < best.d) best = { d, dx, dy, l }; }
  const dir = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(((Math.atan2(best.dx, best.dy) * 180 / Math.PI) + 360) % 360 / 45) % 8];
  return best.d < 250 ? "at " + best.l.name : `${(best.d / 1000).toFixed(1)} km ${dir} of ${best.l.name}`;
}
function poiCard(p) {
  const web = p.web && /^https?:\/\//.test(p.web) ? `<dt>Web</dt><dd><a href="${esc(p.web)}" target="_blank" rel="noopener">${esc(p.web.replace(/^https?:\/\//, ""))}</a></dd>` : "";
  showCard(`<h2>${esc(p.n)}</h2>${p.ar && p.ar !== p.n ? `<div class="ar">${esc(p.ar)}</div>` : ""}<span class="tag">${esc(p.k)}${p.cu ? " · " + esc(p.cu.replace(/_/g, " ")) : ""}</span>
    <dl>${p.hrs ? `<dt>Hours</dt><dd>${esc(p.hrs)}</dd>` : ""}${web}<dt>Source</dt><dd><a href="https://www.openstreetmap.org/${esc(p.o)}" target="_blank" rel="noopener">OpenStreetMap ${esc(p.o)}</a></dd></dl>`);
}

// clicks
map.on("click", "lm-lbl", e => { const l = LANDMARKS.find(x => x.id === e.features[0].properties.id); landmarkCard(l); e.preventDefault(); });
map.on("click", "pois", e => { if (e.defaultPrevented) return; poiCard(e.features[0].properties); e.preventDefault(); });
map.on("click", "bld", e => {
  if (e.defaultPrevented) return;
  const f = e.features[0], p = f.properties;
  if (selId !== null) map.setFeatureState({ source: "buildings", id: selId }, { sel: false });
  selId = f.id; map.setFeatureState({ source: "buildings", id: selId }, { sel: true });
  const measured = p.s === 0;
  showCard(`<h2>${esc(p.n || "Building")}</h2><span class="tag">${measured ? "measured" : "estimated"} height</span>
    <dl><dt>Height</dt><dd>${measured ? "" : "≈ "}${Math.round(p.h)} m${p.mh ? ` (from ${Math.round(p.mh)} m)` : ""}</dd><dt>Source</dt><dd>${SRC[p.s]}</dd><dt>Type</dt><dd>${esc(p.c)}</dd>
    ${p.id ? `<dt>OSM</dt><dd><a href="https://www.openstreetmap.org/way/${esc(p.id)}" target="_blank" rel="noopener">way/${esc(p.id)}</a></dd>` : ""}</dl>`);
});
for (const id of ["lm-lbl", "pois", "bld"]) { map.on("mouseenter", id, () => map.getCanvas().style.cursor = "pointer"); map.on("mouseleave", id, () => map.getCanvas().style.cursor = ""); }

// guided tour
let touring = false;
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function tour() {
  touring = true; $("caption").hidden = false; collapse(); closeCard();
  for (const l of LANDMARKS) {
    if (!touring) break;
    $("cap-text").textContent = `${l.name}${l.h ? " · " + l.h : ""}: ${l.text}`;
    flyToLandmark(l, 5200); await sleep(5400);
    if (!touring) break;
    heroLayer.cue("look");
    map.easeTo({ bearing: map.getBearing() + 70, duration: 6000, easing: t => t }); await sleep(6200);
  }
  touring = false; $("caption").hidden = true;
}
$("tour").onclick = tour;
$("stop").onclick = () => { touring = false; map.stop(); $("caption").hidden = true; };

// load
map.on("load", async () => {
  document.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show");
  map.setTerrain({ source: "dem", exaggeration: 1 });
  map.addLayer(heroLayer, "pois");
  map.on("terrain", () => heroLayer.updateElevation());
  // MapLibre 4.7.1 locks the ground height when easeTo starts and only flyTo and dragging unlock it again. If the terrain had not
  // loaded by then, the height stayed 0 (Riyadh is ~600 m up) and the camera flew below the city. Unlock after every move.
  map.on("moveend", () => { if (map._elevationFreeze && !map.isEasing() && !map.handlers?._terrainMovement) { map._elevationFreeze = false; map.triggerRepaint(); } });
  map.once("idle", () => { heroLayer.updateElevation(); map.triggerRepaint(); });
  loadTrees().catch(() => lost("trees"));
  try {
    META = await getJSON("data/meta.json");
    const c = META.height_source_counts, n = META.buildings, pct = v => (100 * v / n).toFixed(v / n < 0.01 ? 2 : 1) + "%";
    $("pct-measured").textContent = pct(c.osm);
    $("legend").innerHTML = [["#2f9e44", "Measured (OSM tag)", c.osm], ["#e8a33d", "Estimated, OSM footprint", c.rule], ["#d9693b", "Estimated, Microsoft footprint", c.ms_rule], ["#7c4dff", "Estimated, KAFD tower rule", c.kafd_rule]]
      .map(([col, t, v]) => `<div><i style="background:${col}"></i>${t}<em>${v.toLocaleString()} · ${pct(v)}</em></div>`).join("");
    $("facts").innerHTML = [["Buildings in 3D", n.toLocaleString()], ["Measured heights", `${c.osm} (${pct(c.osm)})`], ["Trees detected from imagery", META.trees.toLocaleString()],
      ["Places (OpenStreetMap)", META.pois.toLocaleString()], ["3D area", "11.7 × 13.1 km"], ["Sun direction for shading", `${SUN.az}° az, ${SUN.el}° el`]]
      .map(r => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join("");
  } catch (e) {}
  try { POIS = (await getJSON("data/pois.geojson")).features; } catch (e) { lost("places for search"); }
});
map.on("sourcedata", e => { if (e.sourceId === "buildings" && e.isSourceLoaded) $("loading").hidden = true; });
setTimeout(() => $("loading").hidden = true, 20000);

// ------------------------------------------------------------------ fly mode (keyboard, joystick + buttons on touch)
const fly = (() => {
  const keys = new Set();
  const touch = { fwd: 0, side: 0, up: 0, left: 0, right: 0, down: 0, tiltup: 0, tiltdown: 0 };
  const vel = { fwd: 0, side: 0, turn: 0, climb: 0, tilt: 0 };   // smoothed
  const ext = { fwd: 0, side: 0, turn: 0, climb: 0, boost: 0 };   // external input: webcam hand control, race autopilot
  const stopHooks = new Set(); let freeze = false, simMs = 0;   // simMs: simulated flight time (dt-capped), the race clock
  let on = false, last = 0, hudT = 0, raf = 0;
  const KEYMAP = {   // e.code is layout-independent (works with Arabic keyboards)
    fwd: ["KeyW", "ArrowUp"], back: ["KeyS", "ArrowDown"], left: ["KeyA"], right: ["KeyD"],
    turnL: ["KeyQ", "ArrowLeft"], turnR: ["KeyE", "ArrowRight"], up: ["KeyR", "PageUp"], down: ["KeyF", "PageDown"],
    tiltUp: ["KeyT"], tiltDown: ["KeyG"], boost: ["ShiftLeft", "ShiftRight"],
  };
  const pressed = a => KEYMAP[a].some(k => keys.has(k)) ? 1 : 0;
  const ALL = new Set(Object.values(KEYMAP).flat());
  const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);

  // camera altitude above the ground at the screen centre (MapLibre default fov ≈ 36.87°)
  function altitude() {
    const c = map.getCenter(), z = map.getZoom(), H = map.getCanvas().clientHeight;
    const ppm = 512 * 2 ** z / (40075016.686 * Math.cos(c.lat * Math.PI / 180));
    const dist = (H / 2) / Math.tan(0.6435 / 2) / ppm;
    return dist * Math.cos(map.getPitch() * Math.PI / 180);
  }

  function frame(t) {
    if (!on) return;
    const dt = Math.min(0.1, (t - (last || t)) / 1000); last = t; simMs += dt * 1000;
    const boost = (pressed("boost") || ext.boost > 0.5) && !freeze ? 3 : 1;
    const target = freeze ? { fwd: 0, side: 0, turn: 0, climb: 0, tilt: 0 } : {
      fwd: pressed("fwd") - pressed("back") + touch.fwd + ext.fwd,
      side: pressed("right") - pressed("left") + touch.side + ext.side,
      turn: pressed("turnR") - pressed("turnL") + touch.right - touch.left + ext.turn,
      climb: pressed("up") - pressed("down") + touch.up - touch.down + ext.climb,
      tilt: pressed("tiltUp") - pressed("tiltDown") + touch.tiltup - touch.tiltdown,
    };
    const k = Math.min(1, dt * 5);   // ~200 ms ease in/out
    for (const a in vel) vel[a] += (Math.max(-1, Math.min(1, target[a])) - vel[a]) * k;

    const alt = altitude();
    const speed = Math.max(15, Math.min(900, alt * 0.25)) * boost;    // m/s, scales with height
    const brg = map.getBearing(), b = brg * Math.PI / 180, c = map.getCenter();
    const dN = (vel.fwd * Math.cos(b) - vel.side * Math.sin(b)) * speed * dt;
    const dE = (vel.fwd * Math.sin(b) + vel.side * Math.cos(b)) * speed * dt;
    const moving = Object.values(vel).some(v => Math.abs(v) > 0.002);
    if (moving) {
      // Yaw about the falcon, not the screen centre: MapLibre rotates the camera around the centre, which
      // would swing the bird (16% down the view ray) sideways on a ~1 km arc instead of turning it in place.
      let center = [c.lng + dE / (111320 * Math.cos(c.lat * Math.PI / 180)), c.lat + dN / 110574];
      const dB = vel.turn * 55 * dt;
      if (Math.abs(dB) > 1e-6) {
        const M = maplibregl.MercatorCoordinate, cm = M.fromLngLat(map.transform.getCameraPosition().lngLat), tm = M.fromLngLat(center);
        const bx = cm.x + (tm.x - cm.x) * 0.16, by = cm.y + (tm.y - cm.y) * 0.16, vx = tm.x - bx, vy = tm.y - by;
        const r = dB * Math.PI / 180, co = Math.cos(r), si = Math.sin(r);
        const ll = new M(bx + vx * co - vy * si, by + vx * si + vy * co, 0).toLngLat(); center = [ll.lng, ll.lat];
      }
      map.jumpTo({
        center,
        bearing: brg + dB,
        zoom: Math.max(11, Math.min(19, map.getZoom() - vel.climb * 0.9 * dt)),
        pitch: Math.max(0, Math.min(85, map.getPitch() + vel.tilt * 35 * dt)),
      });
    }
    if (t - hudT > 120) {
      hudT = t;
      $("hud-alt").textContent = `${Math.round(alt).toLocaleString()} m`;
      const h = ((map.getBearing() % 360) + 360) % 360;
      $("hud-hdg").textContent = `${Math.round(h)}° ${["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(h / 45) % 8]}`;
      $("hud-spd").textContent = `${Math.round(Math.hypot(vel.fwd, vel.side) * speed * 3.6)} km/h`;
    }
    raf = requestAnimationFrame(frame);
  }

  function start() {
    if (on) return;
    touring = false; map.stop(); $("caption").hidden = true; closeCard(); $("results").hidden = true;
    on = true; last = 0; document.body.classList.add("flying"); $("flyhud").hidden = false;
    map.keyboard.disable();                       // our own keys replace MapLibre's arrow-key panning
    if (map.getPitch() < 55 || map.getZoom() < 14) map.easeTo({ pitch: 72, zoom: Math.max(map.getZoom(), 15.2), duration: 1200 });
    document.activeElement?.blur?.(); map.getCanvas().focus();
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    if (!on) return;
    on = false; cancelAnimationFrame(raf); keys.clear();
    Object.keys(touch).forEach(k => touch[k] = 0); Object.keys(vel).forEach(k => vel[k] = 0);
    document.body.classList.remove("flying"); $("flyhud").hidden = true; map.keyboard.enable();
    freeze = false; Object.keys(ext).forEach(k => ext[k] = 0); stopHooks.forEach(f => f());
    $("knob").style.transform = ""; document.querySelectorAll(".pad button").forEach(b => b.classList.remove("on"));
  }

  addEventListener("keydown", e => {
    if (!on || typing(e) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === "Escape") { stop(); return; }
    if (e.code === "KeyB" && !e.repeat) { birdBtn(heroLayer.toggleBird()); return; }
    if (e.code === "KeyH" && !e.repeat) { window.__hand?.toggle(); return; }
    if (ALL.has(e.code)) { keys.add(e.code); e.preventDefault(); }
  });
  addEventListener("keyup", e => keys.delete(e.code));
  addEventListener("blur", () => keys.clear());   // no stuck keys after alt-tab
  document.addEventListener("visibilitychange", () => { if (document.hidden) { keys.clear(); Object.keys(touch).forEach(k => touch[k] = 0); } });

  // joystick: up = forward, sideways = slide
  const stick = $("stick"), knob = $("knob"); let sid = null;
  const moveStick = e => {
    const r = stick.getBoundingClientRect(), R = r.width / 2;
    let x = e.clientX - r.left - R, y = e.clientY - r.top - R; const d = Math.hypot(x, y), m = R - 18;
    if (d > m) { x *= m / d; y *= m / d; }
    knob.style.transform = `translate(${x}px,${y}px)`;
    const dz = v => Math.abs(v) < 0.12 ? 0 : v;   // dead zone
    touch.fwd = dz(-y / m); touch.side = dz(x / m);
  };
  stick.addEventListener("pointerdown", e => { sid = e.pointerId; stick.setPointerCapture(sid); moveStick(e); e.preventDefault(); });
  stick.addEventListener("pointermove", e => { if (e.pointerId === sid) moveStick(e); });
  const endStick = e => { if (e.pointerId !== sid) return; sid = null; touch.fwd = touch.side = 0; knob.style.transform = ""; };
  stick.addEventListener("pointerup", endStick); stick.addEventListener("pointercancel", endStick);

  // hold-to-act buttons
  document.querySelectorAll(".pad button").forEach(btn => {
    const ctl = btn.dataset.ctl;
    const down = e => { touch[ctl] = 1; btn.classList.add("on"); btn.setPointerCapture(e.pointerId); e.preventDefault(); };
    const up = () => { touch[ctl] = 0; btn.classList.remove("on"); };
    btn.addEventListener("pointerdown", down);
    ["pointerup", "pointercancel", "lostpointercapture"].forEach(ev => btn.addEventListener(ev, up));
    btn.addEventListener("contextmenu", e => e.preventDefault());
  });

  const birdBtn = v => { $("fly-bird").textContent = v ? "Falcon: on" : "Falcon: off"; $("fly-bird").setAttribute("aria-pressed", String(v)); };
  $("fly-bird").onclick = () => birdBtn(heroLayer.toggleBird());
  $("fly").onclick = start; $("fly-fab").onclick = start; $("fly-exit").onclick = stop;
  return { start, stop, get on() { return on; }, ext, altitude, onStop: f => stopHooks.add(f),
    get freeze() { return freeze; }, set freeze(v) { freeze = !!v; }, get simMs() { return simMs; } };
})();
window.__fly = fly; window.__hero = heroLayer; window.__map = map;
const hand = initHandControl({ fly, $ }); window.__hand = hand;
window.__race = initRace({ map, fly, hero: heroLayer, hand, $, esc });
window.__walk = initWalk({ map, hero: heroLayer, fly, $ });
