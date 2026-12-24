// 3D trees near the camera: the satellite-detected tree points (data/trees.geojson) drawn as instanced models instead of
// extruded octagons when zoomed in. Models built in Blender through MifBlender (tools/make_trees_mifblender.md):
//   data/trees/street_tree.glb  - broadleaf street tree (Conocarpus-like "oval" form), 952 tris, baked leaf cards (alpha mask)
//   data/trees/date_palm.glb    - date palm, fern-frond crown decimated to 1,360 tris + 160-tri trunk
// Species are NOT in the data (the detector finds canopies, not species): each point gets a palm or a broadleaf tree by a
// hash of its coordinates, roughly half each, which is illustrative only.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const MIN_ZOOM = 15;                    // below this the extrusion layer alone is drawn
const coarse = matchMedia("(pointer:coarse)").matches;
const CAP = coarse ? 1200 : 3500;       // instances per frame budget (both models together)

export function initTrees3D({ map, hero, points }) {
  // points: Float64Array [lng0, lat0, lng1, lat1, ...] in the same order as the trees source's feature property i
  const n = points.length / 2, kind = new Uint8Array(n), rot = new Float32Array(n), scl = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const h = Math.sin(points[2 * i] * 12.9898e3 + points[2 * i + 1] * 78.233e3) * 43758.5453, f = h - Math.floor(h);
    kind[i] = f < 0.5 ? 1 : 0;                                   // 1 palm, 0 broadleaf
    rot[i] = (f * 7919) % (2 * Math.PI);
    scl[i] = kind[i] ? 0.75 + ((f * 131) % 1) * 0.35 : 0.55 + ((f * 977) % 1) * 0.35;   // palm 8.3-12 m, tree 5.3-8.7 m tall
  }
  const models = [{ url: "data/trees/street_tree.glb" }, { url: "data/trees/date_palm.glb" }];
  const group = new THREE.Group(); group.name = "trees3d"; group.visible = false;
  let ready = 0, enabled = true, last = null, absE = new Float32Array(n), shown = [];
  const loader = new GLTFLoader();
  const get = (m, k, i = 1) => loader.load(m.url, g => {
    g.scene.updateMatrixWorld(true);
    m.parts = [];
    g.scene.traverse(o => {
      if (!o.isMesh) return;
      const geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
      const mat = o.material;
      if (mat.map) {
        // leaf cards: alpha-tested. Mipmaps average the sparse alpha (about 20% leaf cover) below the cutoff, which made
        // every distant tree lose its leaves, so this texture is sampled without mipmaps.
        mat.alphaTest = 0.5; mat.transparent = false; mat.side = THREE.DoubleSide;
        mat.map.generateMipmaps = false; mat.map.minFilter = THREE.LinearFilter; mat.map.needsUpdate = true;
      }
      if (k === 1 && /frond/i.test(mat.name)) mat.side = THREE.DoubleSide;
      const im = new THREE.InstancedMesh(geo, mat, CAP); im.count = 0; im.frustumCulled = false;
      group.add(im); m.parts.push(im);
    });
    if (++ready === models.length) { last = null; update(); }
  }, undefined, () => { if (i < 3) setTimeout(get, 700 * i, m, k, i + 1); });   // if all three tries fail the simple map trees stay
  models.forEach((m, k) => get(m, k));
  const tryAttach = () => { if (hero.scene) hero.scene.add(group); else setTimeout(tryAttach, 200); };
  tryAttach();

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  function setFilter(ids) {
    if (!map.getLayer("trees")) return;
    map.setFilter("trees", ids && ids.length ? ["!", ["in", ["get", "i"], ["literal", ids]]] : null);
  }
  function update() {
    if (ready < models.length) return;
    const z = map.getZoom(), on = enabled && z >= MIN_ZOOM && map.getLayoutProperty("trees", "visibility") !== "none";
    if (!on) { if (group.visible) { group.visible = false; setFilter(null); shown = []; } return; }
    const c = map.getCenter(), cosl = Math.cos(c.lat * Math.PI / 180);
    // radius: what a tilted view shows at this zoom, capped so the instance budget goes to the trees nearest the centre
    const R = Math.min(3500, 1600 * Math.pow(2, 16 - z) * (1 + map.getPitch() / 60));
    const R2 = R * R, cand = [];
    for (let i = 0; i < n; i++) {
      const dx = (points[2 * i] - c.lng) * 111320 * cosl, dy = (points[2 * i + 1] - c.lat) * 110574, d2 = dx * dx + dy * dy;
      if (d2 < R2) cand.push(d2, i);
    }
    let idx = [];
    for (let j = 0; j < cand.length; j += 2) idx.push(j);
    if (idx.length > CAP) { idx.sort((a, b) => cand[a] - cand[b]); idx.length = CAP; }
    idx = idx.map(j => cand[j + 1]);
    const e0 = map.getTerrain() ? map.transform.elevation || 0 : 0, cnt = [0, 0];
    for (const i of idx) {
      const ll = [points[2 * i], points[2 * i + 1]];
      const q = map.getTerrain() ? map.queryTerrainElevation(ll) : 0;
      absE[i] = (q ?? 0) + e0;                                    // absolute elevation, so the group can follow e0 per frame
      const [x, , zz] = hero.toLayer(ll[0], ll[1], e0);
      const k = kind[i], m = models[k];
      P.set(x, absE[i] - 0.15, zz); Q.setFromAxisAngle(UP, rot[i]); S.setScalar(scl[i]);
      M.compose(P, Q, S);
      for (const part of m.parts) part.setMatrixAt(cnt[k], M);
      cnt[k]++;
    }
    models.forEach((m, k) => m.parts.forEach(p => { p.count = cnt[k]; p.instanceMatrix.needsUpdate = true; }));
    shown = idx; group.visible = true; setFilter(idx);
    last = { lng: c.lng, lat: c.lat, z, R };
  }
  // the layer's y datum is the terrain under the screen centre (transform.elevation): follow it every frame
  hero.addHook(() => { if (group.visible) group.position.y = -(map.getTerrain() ? map.transform.elevation || 0 : 0); return false; });
  let pending = 0;
  const schedule = () => { if (pending) return; pending = setTimeout(() => { pending = 0; maybeUpdate(); }, 350); };
  function maybeUpdate() {
    if (!last) return update();
    const c = map.getCenter(), z = map.getZoom();
    const moved = Math.hypot((c.lng - last.lng) * 111320 * Math.cos(c.lat * Math.PI / 180), (c.lat - last.lat) * 110574);
    if (moved > last.R * 0.2 || Math.abs(z - last.z) > 0.4 || (z >= MIN_ZOOM) !== (last.z >= MIN_ZOOM)) update();
  }
  map.on("move", schedule); map.on("moveend", () => { last = null; schedule(); });
  map.on("terrain", () => { last = null; schedule(); });
  return {
    get enabled() { return enabled; }, set enabled(v) { enabled = !!v; last = null; update(); map.triggerRepaint(); },
    refresh() { last = null; update(); map.triggerRepaint(); },
    get count() { return shown.length; },
  };
}
