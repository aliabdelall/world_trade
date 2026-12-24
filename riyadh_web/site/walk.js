// Walk mode: a third-person walker (data/walker.glb, built from Meta's MHR, Apache-2.0) around KAFD.
// The figure lives in the hero three.js layer; the MapLibre camera follows it at street level.
// Buildings block movement: footprints come from the map's own `buildings` source (querySourceFeatures),
// tested as circle-vs-polygon (body radius 0.35 m) with wall sliding.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const START = [46.6406, 24.7636];   // KAFD central spine (open plaza near the monorail station)
const WALK_SPEED = 1.3;             // m/s at animation timeScale 1 (measured from the clip's stance foot)
const RUN_SPEED = 3.4;
const R_BODY = 0.35;

export function initWalk({ map, hero, fly, $ }) {
  const st = {
    on: false, ll: null, hdg: 0, camBrg: 0, v: 0, dist: 6, pitch: 78, run: false,
    gltf: null, obj: null, mixer: null, act: {}, cur: null, raf: 0, last: 0, hudT: 0, unhook: null,
    saved: null, blocked: 0,
  };
  const keys = new Set(), touch = { fwd: 0, turn: 0 };
  const KEYMAP = { fwd: ["KeyW", "ArrowUp"], back: ["KeyS", "ArrowDown"], left: ["KeyA", "ArrowLeft", "KeyQ"],
    right: ["KeyD", "ArrowRight", "KeyE"], run: ["ShiftLeft", "ShiftRight"], tiltUp: ["KeyT"], tiltDown: ["KeyG"],
    zin: ["KeyR", "Equal"], zout: ["KeyF", "Minus"] };
  const ALL = new Set(Object.values(KEYMAP).flat());
  const pr = a => KEYMAP[a].some(k => keys.has(k)) ? 1 : 0;

  // ---------------------------------------------------------------- model
  let loading = null;
  function load() {
    const scene = new Promise(r => { const f = () => hero.scene ? r() : setTimeout(f, 200); f(); });   // the 3D layer starts with the map
    return loading ??= scene.then(() => new Promise((res, rej) => new GLTFLoader().load("data/walker.glb", g => {
      st.gltf = g; st.obj = g.scene;
      st.obj.traverse(o => { if (o.isMesh) { o.frustumCulled = false; } });   // skinned bounds lag the animation
      st.mixer = new THREE.AnimationMixer(st.obj);
      for (const c of g.animations) st.act[c.name] = st.mixer.clipAction(c);
      st.obj.visible = false; hero.scene.add(st.obj);
      play("idle", 0); res();
    }, undefined, rej))).catch(e => { loading = null; throw e; });   // a failure is not remembered, so the button can be pressed again
  }
  function play(name, fade = 0.25) {
    const a = st.act[name]; if (!a || st.cur === a) return;
    a.reset().setEffectiveWeight(1).play();
    if (st.cur) st.cur.crossFadeTo(a, fade, false);
    st.cur = a;
  }

  // ---------------------------------------------------------------- collision
  // local metric frame around a reference point
  let ref = null, rings = [], grid = new Map(), qAt = null, qT = 0;
  const CELL = 25;
  const toXY = ll => [(ll[0] - ref[0]) * 111320 * Math.cos(ref[1] * Math.PI / 180), (ll[1] - ref[1]) * 110574];
  function refreshObstacles(force) {
    const now = performance.now();
    if (!force && qAt && Math.hypot(...toXY(st.ll).map((v, i) => v - qAt[i])) < 120 && now - qT < 4000) return;
    ref = st.ll.slice(); qAt = [0, 0]; qT = now; rings = []; grid = new Map();
    let feats = [];
    try { feats = map.querySourceFeatures("buildings"); } catch { /* source not ready */ }
    for (const f of feats) {
      const g = f.geometry, polys = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
      for (const p of polys) for (const r of p.slice(0, 1)) {   // outer ring only: courtyards are not walkable targets
        const pts = r.map(toXY); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
        if (x1 < -800 || x0 > 800 || y1 < -800 || y0 > 800) continue;
        const ring = { pts, x0: x0 - R_BODY, y0: y0 - R_BODY, x1: x1 + R_BODY, y1: y1 + R_BODY }, id = rings.push(ring) - 1;
        for (let cx = Math.floor(ring.x0 / CELL); cx <= Math.floor(ring.x1 / CELL); cx++)
          for (let cy = Math.floor(ring.y0 / CELL); cy <= Math.floor(ring.y1 / CELL); cy++) {
            const k = cx + "," + cy; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(id);
          }
      }
    }
  }
  function blockedAt(ll) {
    if (!ref) return false;
    const [x, y] = toXY(ll), ids = grid.get(Math.floor(x / CELL) + "," + Math.floor(y / CELL));
    if (!ids) return false;
    for (const id of ids) {
      const r = rings[id]; if (x < r.x0 || x > r.x1 || y < r.y0 || y > r.y1) continue;
      const P = r.pts; let inside = false, d2 = Infinity;
      for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
        const [xi, yi] = P[i], [xj, yj] = P[j];
        if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
        const dx = xj - xi, dy = yj - yi, L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - xi) * dx + (y - yi) * dy) / L));
        d2 = Math.min(d2, (xi + t * dx - x) ** 2 + (yi + t * dy - y) ** 2);
      }
      if (inside || d2 < R_BODY * R_BODY) return true;
    }
    return false;
  }
  const offset = (ll, dN, dE) => [ll[0] + dE / (111320 * Math.cos(ll[1] * Math.PI / 180)), ll[1] + dN / 110574];
  function freeSpot(ll) {
    if (!blockedAt(ll)) return ll;
    for (let r = 3; r <= 240; r += 3) for (let a = 0; a < 360; a += 15) {
      const p = offset(ll, r * Math.cos(a * Math.PI / 180), r * Math.sin(a * Math.PI / 180));
      if (!blockedAt(p)) return p;
    }
    return ll;
  }

  // ---------------------------------------------------------------- camera
  // MapLibre stops drawing overzoomed fill-extrusions above z22 (measured: buildings at z22, none at z22.5/23.4),
  // so the zoom is capped at 22 and the remaining approach comes from a wider field of view (max 70°).
  const FOV0 = 36.87, MAXZ = 22;
  function camFor(dist) {
    const H = map.getCanvas().clientHeight, lat = st.ll[1] * Math.PI / 180;
    const ppmAt = z => 512 * 2 ** z / (40075016.686 * Math.cos(lat));
    let fov = FOV0, zoom = Math.log2((H / 2) / Math.tan(FOV0 * Math.PI / 360) / dist * 40075016.686 * Math.cos(lat) / 512);
    if (zoom > MAXZ) {
      zoom = MAXZ;
      fov = Math.min(70, 2 * Math.atan((H / 2) / (ppmAt(MAXZ) * dist)) * 180 / Math.PI);
    }
    return { zoom, fov };
  }
  function follow() {
    const { zoom, fov } = camFor(st.dist);
    if (Math.abs(map.transform.fov - fov) > 0.05) map.transform.fov = fov;
    // aim a little ahead of the walker so the figure sits in the lower half with the street ahead visible
    const b = st.camBrg * Math.PI / 180, ahead = st.dist * 0.3;
    map.jumpTo({ center: offset(st.ll, Math.cos(b) * ahead, Math.sin(b) * ahead), bearing: st.camBrg, pitch: st.pitch, zoom });
  }

  // ---------------------------------------------------------------- per-frame
  function hook() {
    if (!st.on || !st.obj) return false;
    const e0 = map.getTerrain() ? map.transform.elevation || 0 : 0;
    const g = map.getTerrain() ? map.queryTerrainElevation(st.ll) || 0 : 0;   // relative to e0
    const [x, y, z] = hero.toLayer(st.ll[0], st.ll[1], g + e0);
    st.obj.position.set(x, y, z);
    st.obj.rotation.y = Math.PI - st.hdg * Math.PI / 180;   // model faces +Z; layer z points south
    return true;
  }
  function frame(t) {
    if (!st.on) return;
    const dt = Math.min(0.1, (t - (st.last || t)) / 1000); st.last = t;
    const fwd = Math.max(-1, Math.min(1, pr("fwd") - pr("back") + touch.fwd));
    const turn = Math.max(-1, Math.min(1, pr("right") - pr("left") + touch.turn));
    const run = pr("run") || st.run;
    const target = fwd * (fwd > 0 ? (run ? RUN_SPEED : WALK_SPEED) : WALK_SPEED * 0.6);
    st.v += (target - st.v) * Math.min(1, dt * 6);
    st.hdg = (st.hdg + turn * (run ? 120 : 95) * dt + 360) % 360;
    st.pitch = Math.max(45, Math.min(85, st.pitch + (pr("tiltUp") - pr("tiltDown")) * 30 * dt));
    st.dist = Math.max(3.5, Math.min(40, st.dist * Math.exp((pr("zout") - pr("zin")) * 1.2 * dt)));

    if (Math.abs(st.v) > 0.01) {
      refreshObstacles(false);
      const b = st.hdg * Math.PI / 180, s = st.v * dt;
      const dN = Math.cos(b) * s, dE = Math.sin(b) * s;
      // try the full step, then slide along each axis
      const cand = [offset(st.ll, dN, dE), offset(st.ll, dN, 0), offset(st.ll, 0, dE)];
      const ok = cand.find(p => !blockedAt(p));
      if (ok) st.ll = ok; else { st.v *= 0.5; st.blocked++; }
    }
    // animation: walk clip speed follows ground speed (negative = backwards)
    const sp = Math.abs(st.v);
    if (st.mixer) {
      if (sp > 0.12) { play("walk", 0.25); st.act.walk.timeScale = Math.sign(st.v) * Math.max(0.5, sp / WALK_SPEED) / (sp > 2 ? 1.35 : 1); }
      else play("idle", 0.35);
      st.mixer.update(dt);
    }
    // camera trails the heading smoothly
    let d = ((st.hdg - st.camBrg + 540) % 360) - 180;
    st.camBrg = (st.camBrg + d * Math.min(1, dt * 5) + 360) % 360;
    follow();
    if (t - st.hudT > 150) {
      st.hudT = t;
      $("walk-spd").textContent = `${(sp * 3.6).toFixed(1)} km/h`;
      const h = Math.round(st.hdg);
      $("walk-hdg").textContent = `${h}° ${["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(h / 45) % 8]}`;
    }
    st.raf = requestAnimationFrame(frame);
  }

  // ---------------------------------------------------------------- start / stop
  const INTER = ["dragPan", "dragRotate", "scrollZoom", "keyboard", "touchZoomRotate", "doubleClickZoom", "boxZoom", "touchPitch"];
  async function start(at = START) {
    if (st.on) return;
    if (fly.on) fly.stop();
    st.on = true; document.body.classList.add("flying", "walking"); $("walkhud").hidden = false;
    $("walk-status").textContent = "Loading walker…";
    // MapLibre keeps the camera ~16 m above terrain (measured: 16.1-16.3 m at z21-22.5, any fov), which makes a
    // street-level view impossible; the 30 m DEM is flat at this scale anyway, so terrain is off while walking.
    const tc = $("t-terrain");
    st.saved = { maxZoom: map.getMaxZoom(), terrain: !!map.getTerrain() };
    if (st.saved.terrain && tc) { tc.checked = false; tc.dispatchEvent(new Event("change")); }
    INTER.forEach(k => map[k]?.disable());
    map.setMaxZoom(24);
    st.ll = at.slice(); st.hdg = st.camBrg = 335;   // looking up the spine toward the PIF tower
    map.jumpTo({ center: st.ll, zoom: 17.5, pitch: 60, bearing: st.camBrg });
    await Promise.all([load().catch(() => null), new Promise(r => { map.once("idle", r); setTimeout(r, 5000); })]);
    if (!st.on) return;
    if (!st.obj) { $("walk-status").textContent = "Could not load the walker model."; return; }
    refreshObstacles(true); st.ll = freeSpot(st.ll); refreshObstacles(true);
    $("walk-status").textContent = "";
    st.obj.visible = true; st.unhook = hero.addHook(hook);
    document.activeElement?.blur?.(); map.getCanvas().focus();
    st.last = 0; st.raf = requestAnimationFrame(frame);
  }
  function stop() {
    if (!st.on) return;
    st.on = false; cancelAnimationFrame(st.raf); keys.clear(); touch.fwd = touch.turn = 0; st.v = 0; st.run = false;
    $("walk-run").setAttribute("aria-pressed", "false");
    if (st.obj) st.obj.visible = false;
    st.unhook?.(); st.unhook = null;
    document.body.classList.remove("walking"); if (!fly.on) document.body.classList.remove("flying");
    $("walkhud").hidden = true; $("walk-knob").style.transform = "";
    INTER.forEach(k => map[k]?.enable());
    map.transform.fov = FOV0;
    map.setMaxZoom(st.saved?.maxZoom ?? 22);
    const tc = $("t-terrain");
    if (st.saved?.terrain && tc && !tc.checked) { tc.checked = true; tc.dispatchEvent(new Event("change")); }
    map.easeTo({ zoom: 16.5, pitch: 65, duration: 900 });
  }

  addEventListener("keydown", e => {
    if (!st.on || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === "Escape") { stop(); return; }
    if (ALL.has(e.code)) { keys.add(e.code); e.preventDefault(); e.stopPropagation(); }
  }, true);
  addEventListener("keyup", e => keys.delete(e.code));
  addEventListener("blur", () => keys.clear());
  map.getCanvas().addEventListener("wheel", e => {
    if (!st.on) return;
    st.dist = Math.max(3.5, Math.min(40, st.dist * Math.exp(e.deltaY * 0.0015))); e.preventDefault();
  }, { passive: false });

  // touch: joystick (up = walk, sideways = turn) + run toggle
  const stick = $("walk-stick"), knob = $("walk-knob"); let sid = null;
  const moveStick = e => {
    const r = stick.getBoundingClientRect(), R = r.width / 2;
    let x = e.clientX - r.left - R, y = e.clientY - r.top - R; const d = Math.hypot(x, y), m = R - 18;
    if (d > m) { x *= m / d; y *= m / d; }
    knob.style.transform = `translate(${x}px,${y}px)`;
    const dz = v => Math.abs(v) < 0.15 ? 0 : v;
    touch.fwd = dz(-y / m); touch.turn = dz(x / m);
  };
  stick.addEventListener("pointerdown", e => { sid = e.pointerId; stick.setPointerCapture(sid); moveStick(e); e.preventDefault(); });
  stick.addEventListener("pointermove", e => { if (e.pointerId === sid) moveStick(e); });
  const end = e => { if (e.pointerId !== sid) return; sid = null; touch.fwd = touch.turn = 0; knob.style.transform = ""; };
  stick.addEventListener("pointerup", end); stick.addEventListener("pointercancel", end);
  $("walk-run").onclick = () => { st.run = !st.run; $("walk-run").setAttribute("aria-pressed", String(st.run)); };
  $("walk").onclick = () => start(); $("walk-exit").onclick = stop;
  // starting flight while walking: end the walk first (capture runs before the fly button's own handler)
  ["fly", "fly-fab", "race-open"].forEach(id => $(id)?.addEventListener("click", stop, true));

  return { start, stop, get on() { return st.on; }, get state() { return st; }, blockedAt, refreshObstacles };
}
