// Falcon time trials + challenge links.
// Rings are passed by the falcon itself (hero.geo), in order, through a vertical disc facing the direction of
// travel. Best runs (time + ghost) live in localStorage; a challenge link carries course, time, name and ghost in
// the URL fragment (deflate-raw + base64url), so nothing is uploaded and no server is needed.
import * as THREE from "three";
import { clone as skelClone } from "three/addons/utils/SkeletonUtils.js";

const FA = [46.68501, 24.69020], KC = [46.67441, 24.71135];
// Easy course: rings placed along the Al Faisaliah -> Kingdom Centre axis (t = 0 at FA, 1 at KC), offset sideways
const along = (t, off, agl) => {
  const lat0 = 24.7, kx = 111320 * Math.cos(lat0 * Math.PI / 180), ky = 110574;
  const ex = (KC[0] - FA[0]) * kx, ny = (KC[1] - FA[1]) * ky, L = Math.hypot(ex, ny), ux = ex / L, uy = ny / L;
  const e = ex * t + uy * off, n = ny * t - ux * off;   // right-hand perpendicular of the travel direction
  return [FA[0] + e / kx, FA[1] + n / ky, agl];
};
export const COURSES = [
  { id: "olaya", name: "Olaya Glide", level: "Easy", R: 150, medals: [0, 0, 0],
    blurb: "Nine wide rings up King Fahd Road, past Al Faisaliah and Kingdom Centre.",
    rings: [along(-0.25, 250, 260), along(0, 260, 300), along(0.2, 180, 260), along(0.4, 90, 230), along(0.6, 120, 250),
            along(0.8, 220, 290), along(1.0, 260, 330), along(1.25, 150, 280), along(1.5, 0, 250)] },
  { id: "towers", name: "Towers Run", level: "Normal", R: 110, medals: [0, 0, 0],
    blurb: "Twelve rings: Al Faisaliah, Kingdom Centre, Digital City, finishing beside PIF Tower.",
    rings: [[46.6880, 24.6850, 220], [46.6870, 24.6905, 290], [46.6830, 24.6975, 200], [46.6790, 24.7045, 160],
            [46.6720, 24.7110, 230], [46.6660, 24.7180, 260], [46.6560, 24.7260, 220], [46.6440, 24.7340, 180],
            [46.6380, 24.7420, 160], [46.6395, 24.7520, 220], [46.6440, 24.7590, 260], [46.6440, 24.7660, 330]] },
  { id: "needle", name: "The Needle", level: "Hard", R: 70, medals: [0, 0, 0],
    blurb: "Tight, low rings around Kingdom Centre, then a climb to thread the sky above PIF Tower.",
    rings: [[46.6800, 24.7000, 140], [46.6785, 24.7040, 110], [46.6760, 24.7075, 90], [46.6772, 24.7108, 120],
            [46.6745, 24.7150, 150], [46.6700, 24.7175, 110], [46.6650, 24.7210, 90], [46.6600, 24.7260, 100],
            [46.6540, 24.7330, 130], [46.6480, 24.7440, 160], [46.6440, 24.7540, 200], [46.64153, 24.76369, 430]] },
];
// medal thresholds in seconds (gold, silver, bronze), set from measured autopilot runs (see README)
const MEDALS = { olaya: [36, 47, 63], towers: [81, 106, 141], needle: [110, 144, 192] };
for (const c of COURSES) c.medals = MEDALS[c.id];

const KY = 110574;
const kx = lat => 111320 * Math.cos(lat * Math.PI / 180);
function frame(course) {   // local metric frame centred on ring 0
  const [lng0, lat0] = course.rings[0], k = kx(lat0);
  return { toXY: (lng, lat) => [(lng - lng0) * k, (lat - lat0) * KY], toLL: (x, y) => [lng0 + x / k, lat0 + y / KY] };
}
function courseGeom(course) {
  const F = frame(course), P = course.rings.map(r => F.toXY(r[0], r[1]));
  const dirs = P.map((p, i) => {   // ring normal: average of incoming and outgoing legs
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
    const v = i === 0 ? [P[1][0] - p[0], P[1][1] - p[1]] : i === P.length - 1 ? [p[0] - a[0], p[1] - a[1]] : [b[0] - a[0], b[1] - a[1]];
    const L = Math.hypot(...v); return [v[0] / L, v[1] / L];
  });
  let len = 0; for (let i = 1; i < P.length; i++) len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
  return { F, P, dirs, len };
}
export const fmt = ms => { const s = ms / 1000, m = Math.floor(s / 60); return `${m}:${(s - m * 60).toFixed(2).padStart(5, "0")}`; };
const medalOf = (c, ms) => { const s = ms / 1000, [g, si, b] = c.medals; return s <= g ? "gold" : s <= si ? "silver" : s <= b ? "bronze" : ""; };

// ---------------------------------------------------------------- ghost + link codec
// samples: [x m, y m, alt m ASL, heading deg] at 5 Hz, relative to ring 0 of the course
const HZ = 5;
async function deflate(bytes) {
  const s = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
async function inflate(bytes, cap = 400000) {
  const r = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
  const parts = []; let n = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > cap) { r.cancel(); throw new Error("too large"); } parts.push(value); }
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}
const b64u = u8 => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const unb64u = s => { const b = atob(s.replace(/-/g, "+").replace(/_/g, "/")); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
export async function encodeRun(run) {   // run: {c, t, n, g: samples}
  const head = new TextEncoder().encode(JSON.stringify({ v: 1, c: run.c, t: Math.round(run.t), n: (run.n || "").slice(0, 20) }));
  const g = run.g || [], buf = new DataView(new ArrayBuffer(2 + head.length + 4 + g.length * 7));
  let o = 0; buf.setUint16(o, head.length, true); o += 2; new Uint8Array(buf.buffer, o, head.length).set(head); o += head.length;
  buf.setUint32(o, g.length, true); o += 4;
  const q = v => Math.max(-32768, Math.min(32767, Math.round(v)));
  for (const s of g) { buf.setInt16(o, q(s[0]), true); buf.setInt16(o + 2, q(s[1]), true); buf.setInt16(o + 4, q(s[2]), true); buf.setUint8(o + 6, Math.round(((s[3] % 360) + 360) % 360 / 360 * 256) & 255); o += 7; }
  return b64u(await deflate(new Uint8Array(buf.buffer)));
}
const BOOT_HASH = location.hash;   // captured before the map replaces it

export async function decodeRun(str) {
  if (typeof str !== "string" || str.length > 20000 || !/^[A-Za-z0-9_-]+$/.test(str)) throw new Error("bad link");
  const u8 = await inflate(unb64u(str)), dv = new DataView(u8.buffer);
  let o = 0; const hl = dv.getUint16(o, true); o += 2; if (hl > 400 || 2 + hl + 4 > u8.length) throw new Error("bad header");
  const h = JSON.parse(new TextDecoder().decode(u8.subarray(o, o + hl))); o += hl;
  const n = dv.getUint32(o, true); o += 4; if (n > 30000 || o + n * 7 !== u8.length) throw new Error("bad samples");
  const g = []; for (let i = 0; i < n; i++, o += 7) g.push([dv.getInt16(o, true), dv.getInt16(o + 2, true), dv.getInt16(o + 4, true), dv.getUint8(o + 6) / 256 * 360]);
  const course = COURSES.find(c => c.id === h.c);
  if (h.v !== 1 || !course || !(h.t >= 5000 && h.t <= 3600000)) throw new Error("bad run");
  return { c: h.c, t: h.t, n: typeof h.n === "string" ? h.n.slice(0, 20) : "", g };
}

// ---------------------------------------------------------------- storage (per-viewer convenience; may be unavailable)
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem("saqr." + k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem("saqr." + k, JSON.stringify(v)); } catch (e) {} },
};

export function initRace({ map, fly, hero, hand, $, esc }) {
  let R = null;                       // active race state
  const panel = $("race-panel"), hud = $("racehud"), cd = $("countdown"), result = $("race-result");
  let audio = null;
  const beep = (f = 880, d = 0.08, v = 0.05) => {
    try { audio ||= new AudioContext(); const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = f; g.gain.value = v;
      o.connect(g).connect(audio.destination); o.start(); g.gain.exponentialRampToValueAtTime(1e-4, audio.currentTime + d); o.stop(audio.currentTime + d); } catch (e) {}
  };

  // ------------------------------------------------ panel
  function renderPanel(note = "") {
    const name = store.get("name") || "";
    $("race-list").innerHTML = COURSES.map(c => {
      const g = courseGeom(c), best = store.get("best." + c.id), m = best ? medalOf(c, best.t) : "";
      return `<li><div class="rc-h"><b>${esc(c.name)}</b><span class="lvl lvl-${c.level.toLowerCase()}">${esc(c.level)}</span></div>
        <p>${esc(c.blurb)}</p><p class="rc-m">${(g.len / 1000).toFixed(1)} km · ${c.rings.length} rings · gold ≤ ${c.medals[0]} s</p>
        <p class="rc-best">${best ? `Your best: <b>${fmt(best.t)}</b>${m ? ` <span class="medal ${m}">${m}</span>` : ""}` : "No time yet"}</p>
        <div class="rc-btns"><button class="primary" data-race="${c.id}">Race</button>${best ? `<button class="primary alt" data-ghost="${c.id}">Race my ghost</button>` : ""}</div></li>`;
    }).join("");
    $("race-name").value = name; $("race-note").textContent = note; $("race-note").hidden = !note;
  }
  function openPanel(note) { renderPanel(note); panel.hidden = false; }
  $("race-open").onclick = () => openPanel();
  $("race-close").onclick = () => panel.hidden = true;
  $("race-name").addEventListener("change", e => store.set("name", e.target.value.trim().slice(0, 20)));
  $("race-list").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.race) start(b.dataset.race, null);
    if (b.dataset.ghost) { const best = store.get("best." + b.dataset.ghost); decodeRun(best.link).then(r => start(r.c, { ...r, mine: true })).catch(() => start(b.dataset.ghost, null)); }
  });

  // ------------------------------------------------ scene objects
  const ringGeo = R0 => new THREE.TorusGeometry(R0, R0 * 0.06, 10, 64);
  const mNext = new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.95, depthWrite: false });
  const mLater = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, depthWrite: false });
  const mBeacon = new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.25, depthWrite: false });
  function build(course) {
    const grp = new THREE.Group(), geo = ringGeo(course.R);
    const rings = course.rings.map(() => { const m = new THREE.Mesh(geo, mLater); m.renderOrder = 5; grp.add(m); return m; });
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(course.R * 0.08, course.R * 0.08, 1500, 8, 1, true), mBeacon);
    grp.add(beacon); hero.scene.add(grp);
    return { grp, rings, beacon };
  }
  function makeGhost() {
    const g = hero.bird.gltf; if (!g) return null;
    const obj = skelClone(g.scene);
    obj.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.material = o.material.clone(); Object.assign(o.material, { transparent: true, opacity: 0.5, depthWrite: false }); o.material.emissive?.set(0x2fb8ff); o.material.emissiveIntensity = 0.6; } });
    obj.visible = true;   // the source scene is the live falcon, hidden whenever fly mode is off
    obj.rotation.order = "YXZ"; hero.scene.add(obj);
    const mixer = new THREE.AnimationMixer(obj), clip = g.animations.find(a => a.name === "glide");
    if (clip) mixer.clipAction(clip).play();
    return { obj, mixer };
  }

  // ------------------------------------------------ start / countdown
  function startPose(course, G) {
    const [lng0, lat0, agl] = course.rings[0], d = G.dirs[0], pitch = 72;
    const birdBack = 500, camAgl = agl / 0.81, D = camAgl * Math.tan(pitch * Math.PI / 180);
    const cx = -d[0] * birdBack + d[0] * 0.84 * D, cy = -d[1] * birdBack + d[1] * 0.84 * D;   // map centre so the bird starts 500 m before ring 1
    const [lng, lat] = G.F.toLL(cx, cy), H = map.getCanvas().clientHeight;
    const zoom = Math.log2((H / 2) / Math.tan(0.6435 / 2) * Math.cos(pitch * Math.PI / 180) / camAgl * 40075016.686 * Math.cos(lat * Math.PI / 180) / 512);
    return { center: [lng, lat], zoom: Math.min(19, zoom), pitch, bearing: Math.atan2(d[0], d[1]) * 180 / Math.PI };
  }
  let early = 0;
  function start(courseId, ghost) {
    const course = COURSES.find(c => c.id === courseId); if (!course) return;
    abort(true); panel.hidden = true; result.hidden = true;
    clearTimeout(early);
    if (!hero.scene) {   // pressed before the map has started: wait for the 3D layer
      cd.hidden = false; cd.classList.add("wait"); cd.textContent = "Loading"; early = setTimeout(start, 200, courseId, ghost); return;
    }
    const G = courseGeom(course);
    if (!fly.on) fly.start();
    map.stop(); map.jumpTo(startPose(course, G));
    fly.freeze = true;
    R = { course, G, i: 0, t0: 0, running: false, prev: null, samples: [], lastS: -1, ghost, ghostObj: null, objs: build(course), missT: 0, asl: course.rings.map(r => null) };
    if (ghost?.g?.length) R.ghostObj = makeGhost();
    hud.hidden = false; $("rh-ghost").hidden = !ghost;
    $("rh-course").textContent = course.name + (ghost ? ` · vs ${ghost.mine ? "your best" : (ghost.n || "challenger")}` : "");
    let n = 3; cd.hidden = false;
    const tick = () => {
      if (!R || R.course !== course) return;
      n--; if (n > 0) { cd.textContent = n; beep(520); R.cdTimer = setTimeout(tick, 800); return; }
      cd.textContent = "GO"; beep(1040, 0.2); R.t0 = fly.simMs; R.running = true; fly.freeze = false;
      R.cdTimer = setTimeout(() => cd.hidden = true, 600);
    };
    // hold the countdown until the start area is there: imagery, buildings and terrain (ground height is 0 until it loads; Riyadh is ~600 m up)
    const mine = R, w0 = performance.now();
    const ready = () => { try { return map.areTilesLoaded() && map.isSourceLoaded("buildings") && (!map.getTerrain() || (map.isSourceLoaded("dem") && map.transform.elevation > 100)); } catch (e) { return true; } };
    const hold = () => {
      if (R !== mine) return;
      if (!ready() && performance.now() - w0 < 12000) { cd.textContent = "Loading"; cd.classList.add("wait"); map.triggerRepaint(); R.cdTimer = setTimeout(hold, 150); return; }
      cd.classList.remove("wait"); map.jumpTo(startPose(course, G));   // again, now that the ground height is known
      cd.textContent = n; beep(520); R.cdTimer = setTimeout(tick, 800);
    };
    R.cdTimer = setTimeout(hold, 60);
    R.unhook = hero.addHook(onFrame);
  }
  function abort(silent) {
    if (!R) return;
    clearTimeout(R.cdTimer); R.unhook?.(); hero.scene.remove(R.objs.grp);
    if (R.ghostObj) hero.scene.remove(R.ghostObj.obj);
    R = null; hud.hidden = true; cd.hidden = true; fly.freeze = false;
    if (!silent) map.triggerRepaint();
  }
  fly.onStop(() => abort());
  $("rh-quit").onclick = () => abort();
  addEventListener("keydown", e => { if (R && e.code === "KeyX" && !e.repeat) { const c = R.course.id, g = R.ghost; start(c, g); } });   // instant restart

  // ------------------------------------------------ per-frame update (called from the three.js layer)
  const arrow = $("rh-arrow");
  function onFrame() {
    if (!R) return false;
    const { course, G } = R, now = performance.now(), geo = hero.geo;
    // race time is simulated flight time, so a device that drops below 10 fps (fly dt cap) is not penalised
    const e0 = map.getTerrain() ? map.transform.elevation || 0 : 0;
    // ring heights: terrain under each ring + course AGL (terrain query shares the centre-relative datum)
    course.rings.forEach((r, j) => {
      const q = map.getTerrain() ? map.queryTerrainElevation([r[0], r[1]]) : 0;
      if (q != null) R.asl[j] = q + e0 + r[2]; else if (R.asl[j] == null) R.asl[j] = e0 + r[2];
      const m = R.objs.rings[j]; m.visible = j >= R.i;
      if (!m.visible) return;
      const [x, y, z] = hero.toLayer(r[0], r[1], R.asl[j]); m.position.set(x, y, z);
      const d = G.dirs[j]; m.rotation.set(0, Math.PI - Math.atan2(d[0], d[1]), 0);
      m.material = j === R.i ? mNext : mLater;
      if (j === R.i) { R.objs.beacon.position.set(x, y + course.R + 750, z); R.objs.beacon.visible = true; }
    });
    if (R.i >= course.rings.length) R.objs.beacon.visible = false;
    const t = R.running ? fly.simMs - R.t0 : (R.final ?? 0);   // hold the final time after the finish

    if (geo) {
      const [x, y] = G.F.toXY(geo.lng, geo.lat), cur = [x, y, geo.alt];
      if (R.running) {
        const si = Math.floor(t / (1000 / HZ));
        if (si > R.lastS) { R.samples.push([x, y, geo.alt, geo.brg]); R.lastS = si; }
        if (R.prev && R.i < course.rings.length) {
          const c = G.P[R.i], n = G.dirs[R.i], ca = R.asl[R.i];
          const s0 = (R.prev[0] - c[0]) * n[0] + (R.prev[1] - c[1]) * n[1], s1 = (cur[0] - c[0]) * n[0] + (cur[1] - c[1]) * n[1];
          if (s0 < 0 && s1 >= 0) {
            const f = s0 / (s0 - s1), px = R.prev[0] + f * (cur[0] - R.prev[0]), py = R.prev[1] + f * (cur[1] - R.prev[1]), pz = R.prev[2] + f * (cur[2] - R.prev[2]);
            const lat = -(px - c[0]) * n[1] + (py - c[1]) * n[0], off = Math.hypot(lat, pz - ca);
            if (off <= course.R) {
              R.i++; beep(R.i === course.rings.length ? 1320 : 990, 0.12);
              if (R.i === course.rings.length) { finish(t); return true; }
            } else { R.missT = now; beep(220, 0.15); }
          }
        }
      }
      R.prev = cur;
      // HUD: next ring direction, distance and height difference
      if (R.i < course.rings.length) {
        const c = G.P[R.i], dx = c[0] - x, dy = c[1] - y, dz = R.asl[R.i] - geo.alt;
        let rel = Math.atan2(dx, dy) * 180 / Math.PI - geo.brg; rel = ((rel + 540) % 360) - 180;
        arrow.style.transform = `rotate(${rel}deg)`;
        $("rh-dist").textContent = `${Math.round(Math.hypot(dx, dy, dz)).toLocaleString()} m`;
        $("rh-dz").textContent = Math.abs(dz) < course.R * 0.5 ? "level" : dz > 0 ? `climb ${Math.round(dz)} m` : `descend ${Math.round(-dz)} m`;
        if (R.autopilot) autopilot(rel, dz, Math.hypot(dx, dy));
      }
    }
    $("rh-time").textContent = fmt(t);
    $("rh-rings").textContent = `${R.i}/${course.rings.length}`;
    $("rh-miss").hidden = now - R.missT > 1500;
    // ghost playback
    if (R.ghostObj) {
      const g = R.ghost.g, ft = (t / 1000) * HZ, i0 = Math.min(g.length - 1, Math.floor(ft)), i1 = Math.min(g.length - 1, i0 + 1), a = ft - Math.floor(ft);
      const s0 = g[i0], s1 = g[i1];
      let dh = s1[3] - s0[3]; dh = ((dh + 540) % 360) - 180;
      const [lng, lat] = G.F.toLL(s0[0] + (s1[0] - s0[0]) * a, s0[1] + (s1[1] - s0[1]) * a);
      const [gx, gy, gz] = hero.toLayer(lng, lat, s0[2] + (s1[2] - s0[2]) * a);
      R.ghostObj.obj.position.set(gx, gy, gz); R.ghostObj.obj.rotation.set(0, -(s0[3] + dh * a) * Math.PI / 180, 0);
      R.ghostObj.obj.scale.setScalar(hero.birdScale); R.ghostObj.mixer.update(1 / 60);
      if (R.running) { const gd = R.ghost.t - t; $("rh-ghost").textContent = i0 >= g.length - 1 ? "ghost finished" : `ghost ${fmt(Math.max(0, gd))} left`; }
    }
    return true;
  }
  // test / demo helper: steer toward the next ring through the same input channel as hand control
  function autopilot(rel, dz, dh) {
    Object.assign(fly.ext, { turn: Math.max(-1, Math.min(1, rel / 20)), climb: Math.max(-1, Math.min(1, dz / 25)),
      fwd: Math.abs(rel) < 70 ? 1 : 0.25, boost: Math.abs(rel) < 12 && dh > 350 ? 1 : 0 });
  }

  // ------------------------------------------------ finish + share
  async function finish(t) {
    const { course, ghost, samples } = R; R.running = false; R.final = t; fly.freeze = false;
    if (R.autopilot) Object.assign(fly.ext, { fwd: 0, turn: 0, climb: 0, boost: 0 });
    const name = store.get("name") || "", run = { c: course.id, t, n: name, g: samples };
    const link = await encodeRun(run);
    const best = store.get("best." + course.id), isBest = !best || t < best.t;
    if (isBest) store.set("best." + course.id, { t, link, at: Date.now() });
    const m = medalOf(course, t);
    let vs = "";
    if (ghost) { const d = (t - ghost.t) / 1000; vs = `<p class="vs ${d < 0 ? "win" : "lose"}">${d < 0 ? "You beat" : "You lost to"} ${ghost.mine ? "your best" : esc(ghost.n || "the challenger")} by ${Math.abs(d).toFixed(2)} s</p>`; }
    result.innerHTML = `<h2>${esc(course.name)}</h2><div class="rr-time">${fmt(t)}</div>
      ${m ? `<span class="medal ${m}">${m}</span>` : `<span class="medal none">gold ≤ ${course.medals[0]} s</span>`}
      ${isBest ? `<p class="nb">New personal best</p>` : `<p>Best: ${fmt(best.t)}</p>`}${vs}
      <div class="rr-btns"><button class="primary" id="rr-share">Challenge a friend</button>
      <button class="primary alt" id="rr-retry">Retry (X)</button><button class="primary alt" id="rr-ghost">Race this ghost</button><button class="primary alt" id="rr-done">Done</button></div>
      <input id="rr-link" class="rr-link" readonly hidden aria-label="Challenge link"><p id="rr-msg" class="rr-msg" hidden></p>`;
    result.hidden = false;
    R.lastRun = run; R.lastLink = link;
    const url = `${location.origin}${location.pathname}#race=${link}`;
    $("rr-share").onclick = async () => {
      const text = `${name ? name + " flew" : "I flew"} ${course.name} over Riyadh in ${fmt(t)}. Can you beat my falcon?`;
      try { if (navigator.share && matchMedia("(pointer:coarse)").matches) { await navigator.share({ title: "Falcon race", text, url }); return; } } catch (e) { if (e?.name === "AbortError") return; }
      const inp = $("rr-link"); inp.value = url; inp.hidden = false; inp.select();
      try { await navigator.clipboard.writeText(url); $("rr-msg").textContent = `Link copied (${url.length.toLocaleString()} characters, ghost included).`; }
      catch (e) { $("rr-msg").textContent = "Copy the link above to send it."; }
      $("rr-msg").hidden = false;
    };
    $("rr-retry").onclick = () => start(course.id, ghost);
    $("rr-ghost").onclick = () => start(course.id, { ...run, mine: true });
    $("rr-done").onclick = () => { result.hidden = true; abort(); };
  }

  // ------------------------------------------------ challenge links
  async function openChallenge(hash) {
    try {
      const run = await decodeRun(hash);
      const c = COURSES.find(x => x.id === run.c);
      $("ch-text").innerHTML = `<b>${esc(run.n || "Someone")}</b> flew <b>${esc(c.name)}</b> (${esc(c.level)}) in <b>${fmt(run.t)}</b>. Race their ghost falcon.`;
      $("challenge").hidden = false;
      $("ch-go").onclick = () => { $("challenge").hidden = true; start(run.c, run); };
      $("ch-no").onclick = () => $("challenge").hidden = true;
    } catch (e) { openPanel("That challenge link could not be read (it may be truncated)."); }
    if (location.hash.startsWith("#race=")) history.replaceState(null, "", location.pathname + location.search);
  }
  const readHash = (h = location.hash) => { const m = h.match(/^#race=([A-Za-z0-9_-]+)$/); if (m) openChallenge(m[1]); };
  // the map's URL-hash sync rewrites location.hash to the camera position on load, so use the hash captured at module load
  if (map.loaded()) readHash(BOOT_HASH); else map.once("load", () => readHash(BOOT_HASH));
  addEventListener("hashchange", () => readHash());

  return { start, abort, get state() { return R; }, set autopilot(v) { if (R) R.autopilot = v; }, encodeRun, decodeRun, COURSES, openPanel };
}
