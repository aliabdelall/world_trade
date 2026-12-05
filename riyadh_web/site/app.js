// Riyadh 3D explorer: MapLibre GL (map, terrain, extrusions) + three.js custom layer (hand-modelled landmark towers)
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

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
  container: "map", style, center: [46.664, 24.722], zoom: 13.3, pitch: 62, bearing: -28, maxPitch: 82,
  maxBounds: [[46.2, 24.45], [47.15, 25.05]], hash: true, attributionControl: false,
  customAttribution: "Landmark models hand-built; heights mostly estimated",
});
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "bottom-right");
map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
map.addControl(new maplibregl.GeolocateControl({ trackUserLocation: false }), "bottom-right");
try { maplibregl.setRTLTextPlugin("https://cdn.jsdelivr.net/npm/@mapbox/mapbox-gl-rtl-text@0.2.3/mapbox-gl-rtl-text.min.js", true); } catch (e) {}

// ------------------------------------------------------------------ trees: points -> small octagonal canopies (3D on terrain)
async function loadTrees() {
  const fc = await (await fetch("data/trees.geojson")).json();
  const k = 1 / (111320 * Math.cos(24.73 * Math.PI / 180)), kl = 1 / 110574;
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const feats = fc.features.map(f => {
    const [x, y] = f.geometry.coordinates, r = 2.2 + rnd() * 1.6, ring = [];
    for (let i = 0; i <= 8; i++) { const a = i * Math.PI / 4; ring.push([x + Math.cos(a) * r * k, y + Math.sin(a) * r * kl]); }
    return { type: "Feature", properties: { h: 6 + rnd() * 5, b: 2.5 }, geometry: { type: "Polygon", coordinates: [ring] } };
  });
  map.getSource("trees").setData({ type: "FeatureCollection", features: feats });
}

// ------------------------------------------------------------------ landmark towers (three.js custom layer)
const heroLayer = (() => {
  let renderer, scene, camera, groups = {};
  const mc = maplibregl.MercatorCoordinate.fromLngLat(ORIGIN, 0), s = mc.meterInMercatorCoordinateUnits();
  const base = new THREE.Matrix4().makeTranslation(mc.x, mc.y, mc.z).scale(new THREE.Vector3(s, -s, s)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
  const SITES = { kc: [46.67441, 24.71135], fa: [46.68501, 24.69020], pif: [46.64153, 24.76369] };
  const siteOf = n => n.includes("kingdom") || n.includes("kc_") ? "kc" : n.includes("fa") ? "fa" : "pif";
  return {
    id: "heroes", type: "custom", renderingMode: "3d",
    onAdd(m, gl) {
      camera = new THREE.Camera(); scene = new THREE.Scene();
      const d = new THREE.DirectionalLight(0xfff1dc, 2.6);
      const az = SUN.az * Math.PI / 180, el = SUN.el * Math.PI / 180;   // model space: x east, y up, z south
      d.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); scene.add(d);
      scene.add(new THREE.HemisphereLight(0xcfe0ff, 0xb59c74, 0.9));
      renderer = new THREE.WebGLRenderer({ canvas: m.getCanvas(), context: gl, antialias: true });
      renderer.autoClear = false;
      const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
      new GLTFLoader().load("data/landmarks.glb", g => {
        for (const k of Object.keys(SITES)) { groups[k] = new THREE.Group(); scene.add(groups[k]); }
        [...g.scene.children].forEach(o => groups[siteOf(o.name.toLowerCase())].add(o));
        this.updateElevation(); m.triggerRepaint();
      });
    },
    updateElevation() {
      for (const [k, ll] of Object.entries(SITES)) if (groups[k]) groups[k].position.y = (map.getTerrain() ? map.queryTerrainElevation(ll) : 0) || 0;
    },
    render(gl, matrix) {
      if (!renderer) return;
      camera.projectionMatrix = new THREE.Matrix4().fromArray(matrix).multiply(base);
      renderer.resetState(); renderer.render(scene, camera);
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
$("t-terrain").onchange = e => { map.setTerrain(e.target.checked ? { source: "dem", exaggeration: 1 } : null); setTimeout(() => { heroLayer.updateElevation(); map.triggerRepaint(); }, 600); };
$("t-trees").onchange = e => map.setLayoutProperty("trees", "visibility", e.target.checked ? "visible" : "none");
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
  map.once("idle", () => { heroLayer.updateElevation(); map.triggerRepaint(); });
  loadTrees();
  try {
    META = await (await fetch("data/meta.json")).json();
    const c = META.height_source_counts, n = META.buildings, pct = v => (100 * v / n).toFixed(v / n < 0.01 ? 2 : 1) + "%";
    $("pct-measured").textContent = pct(c.osm);
    $("legend").innerHTML = [["#2f9e44", "Measured (OSM tag)", c.osm], ["#e8a33d", "Estimated, OSM footprint", c.rule], ["#d9693b", "Estimated, Microsoft footprint", c.ms_rule], ["#7c4dff", "Estimated, KAFD tower rule", c.kafd_rule]]
      .map(([col, t, v]) => `<div><i style="background:${col}"></i>${t}<em>${v.toLocaleString()} · ${pct(v)}</em></div>`).join("");
    $("facts").innerHTML = [["Buildings in 3D", n.toLocaleString()], ["Measured heights", `${c.osm} (${pct(c.osm)})`], ["Trees detected from imagery", META.trees.toLocaleString()],
      ["Places (OpenStreetMap)", META.pois.toLocaleString()], ["3D area", "11.7 × 13.1 km"], ["Sun direction for shading", `${SUN.az}° az, ${SUN.el}° el`]]
      .map(r => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join("");
  } catch (e) {}
  try { POIS = (await (await fetch("data/pois.geojson")).json()).features; } catch (e) {}
});
map.on("sourcedata", e => { if (e.sourceId === "buildings" && e.isSourceLoaded) $("loading").hidden = true; });
setTimeout(() => $("loading").hidden = true, 20000);
