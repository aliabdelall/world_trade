import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Pipeline } from './post.js'; import { Machine, sections, noiseTex, U } from './machine.js'; import { studio, snow, wake, seabed, wreckage } from './world.js'; import { sample } from './story.js'; import { Sound } from './sound.js';
import P from '../../model/parts.json'; import SRC from './source.json';
const $ = s => document.querySelector(s), body = document.body, qs = new URLSearchParams(location.search), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = Math.min(screen.width, screen.height) < 700, touch = matchMedia('(pointer: coarse)').matches, still = qs.has('shot'), partQ = +(qs.get('part') || 0);
const Q = phone ? { msaa: 4, steps: 7, volDiv: 3, taps: 14, dpr: 1.5, snow: 2600, shadow: 1024, file: 'light' } : touch ? { msaa: 4, steps: 9, volDiv: 3, taps: 18, dpr: 1.5, snow: 4500, shadow: 1024, file: 'light' } : { msaa: 4, steps: 12, volDiv: 2, taps: 26, dpr: 1.6, snow: 7000, shadow: 2048, file: 'heavy' };
if (qs.get('q')) Q.file = qs.get('q');
$('#spec').innerHTML = [['Parts', SRC.parts], ['Fasteners', SRC.fasteners], ['Source triangles', SRC.tris]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b.toLocaleString('en')}</dd></div>`).join('');
$('#poster').style.backgroundImage = 'linear-gradient(90deg,rgba(2,5,8,.7),transparent 65%),url(poster.jpg)';
let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: false, powerPreference: 'high-performance', stencil: false }); } catch { body.className = 'flat'; }
if (renderer) start().catch(e => { console.error(e); body.className = 'flat'; });

async function start() {
  renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.setClearColor(0, 1);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(36, 1, .05, 90), pipe = new Pipeline(renderer, Q), aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()); scene.environment = studio(renderer); U.detail.value = noiseTex();
  // key from above and ahead, cold rim from behind, lamp, belly pair, glow off the LED clusters
  const key = new THREE.DirectionalLight(0xf2f7ff, 1); key.position.set(-4.5, 7, 4.5); key.castShadow = true; key.shadow.mapSize.set(Q.shadow, Q.shadow); Object.assign(key.shadow.camera, { left: -3.6, right: 3.6, top: 3.6, bottom: -3.6, near: 1, far: 18 }); key.shadow.bias = -.0004; key.shadow.normalBias = .012; key.shadow.radius = 2;
  const rim = new THREE.DirectionalLight(0xbdd8f6, 1); rim.position.set(6, 4.5, -7); const rim2 = new THREE.DirectionalLight(0xcfe0f2, .5); rim2.position.set(-3, -2.5, -6);
  const lamp = new THREE.SpotLight(0xf3f8ff, 1, 46, .42, .75, 1.6); lamp.castShadow = true; lamp.shadow.mapSize.set(Q.shadow, Q.shadow); lamp.shadow.camera.near = .25; lamp.shadow.bias = -.0006; lamp.shadow.normalBias = .02;
  const belly = new THREE.SpotLight(0xffe9c8, 1, 18, .5, .8, 1.7), glow = new THREE.PointLight(0xdcebff, 1, 5, 1.8); scene.add(key, rim, rim2, lamp, lamp.target, belly, belly.target, glow);
  const flakes = snow(Q.snow, pipe.cones); scene.add(flakes);
  const mgr = { a: 0, b: 0 }, bar = () => $('#load i').style.setProperty('--p', Math.round(100*(mgr.a*.75+mgr.b*.25))+'%'); const gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); const base = new URL('./assets3d/', document.baseURI).href;
  const get = (f, k, root) => new Promise((ok, no) => gl.load(base+f, g => { mgr[k] = 1; bar(); g.rootName = root; ok(g); }, e => { mgr[k] = Math.min(1, e.loaded/(e.total || 14e6)); bar(); }, no)); const tl = new THREE.TextureLoader(), tx = n => tl.loadAsync(base+n);
  const heavy = get(`gulper_${Q.file}.glb`, 'a', 'GULPER'), late = Promise.all([get(`wreck_${Q.file}.glb`, 'b', 'WRECK'), tx('sand_diff.jpg'), tx('sand_nor_gl.jpg'), tx('sand_rough.jpg')]);
  const M = new Machine(sections(await heavy, { petal: 20, link: 24, joint: 28, lamp: 32, nozzle: 36, prop: 40, claw: 44, blade: 48 }), P, aniso); scene.add(M.group); const trail = wake(phone ? 700 : 1700); M.rig.add(trail);
  const [wg, map, normalMap, roughnessMap] = await late, bed = seabed({ map, normalMap, roughnessMap }), floor = new THREE.Group(); floor.add(bed, wreckage(sections(wg, { rock0: 40, rock1: 46, rock2: 52 }), bed, aniso)); scene.add(floor);
  const v3 = (x, y, z) => new THREE.Vector3(x, z, -y);
  // scroll -> story time: a section's own span plays its two keys, the overlap with the next one flies between them
  const secs = [...document.querySelectorAll('section')], links = [...document.querySelectorAll('nav a')]; let tops = []; const measure = () => { tops = secs.map(s => ({ t: +s.dataset.t, y: s.offsetTop, h: s.offsetHeight })); };
  const storyAt = y => { const vh = innerHeight; let i = 0; while (i < tops.length-1 && y >= tops[i+1].y-vh*.12) i++; const a = tops[i], nx = tops[i+1]; if (!nx) return 8; const hold = a.h-vh, u = (y-a.y)/Math.max(1, hold*.72), last = a.t === 7 ? .5 : .45; if (u <= 1) return a.t+Math.max(u, i ? -.0 : 0)*last; const e = Math.min(1, (y-a.y-hold*.72)/(nx.y-a.y-hold*.72)); return a.t+last+(1-last)*e; };
  const labels = [['Jaws', -3.1, -1.55], ['Face', -4.1, -1.25], ['Cage', .9, -2.05], ['Hull', 4.0, -1.0], ['Drive', 7.5, -.95], ['Lure', -1.8, 4.1]].map(([n, x, z]) => { const e = document.createElement('span'); e.textContent = n; $('#labels').append(e); return { e, p: v3(x, 0, z) }; });
  labels[0].p = v3(-2.8, 0, -1.75); labels[1].p = v3(-4.3, 0, -1.15);
  let W = 0, H = 0, scale = 1; const size = () => { W = innerWidth; H = $('#c').clientHeight || innerHeight; const d = still ? +(qs.get('dpr') || 1) : Math.min(devicePixelRatio, Q.dpr)*scale; renderer.setPixelRatio(d); renderer.setSize(W, H, false); pipe.size(Math.round(W*d), Math.round(H*d)); flakes.material.uniforms.h.value = trail.material.uniforms.h.value = H*d*1.4; measure(); };
  addEventListener('resize', size); size(); document.fonts?.ready.then(measure);
  let mx = 0, my = 0, tx_ = 0, ty_ = 0; addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { tx_ = e.clientX/W-.5; ty_ = e.clientY/H-.5; } });
  // film: the same story on a clock, letterboxed
  let film = 0, filmT = 0, filmAt = 0; const sound = new Sound(); const endFilm = () => { if (!film) return; film = 0; body.classList.remove('filming'); const y = cur > 7.9 ? document.documentElement.scrollHeight : scrollFor(cur); scrollTo({ top: y, behavior: 'instant' }); };
  const scrollFor = t => { let best = 0, bd = 9; const max = document.documentElement.scrollHeight-innerHeight; for (let y = 0; y <= max; y += 24) { const d = Math.abs(storyAt(y)-t); if (d < bd) { bd = d; best = y; } } return best; };
  $('#film').onclick = e => { e.stopPropagation(); film = 1; filmT = 0; filmAt = performance.now(); body.classList.add('filming'); sound.on(); syncSnd(); }; for (const ev of ['wheel', 'touchmove', 'keydown', 'pointerdown']) addEventListener(ev, () => film && performance.now()-filmAt > 600 && endFilm(), { passive: true });
  const syncSnd = () => { $('#snd').textContent = sound.live ? 'Sound on' : 'Sound off'; $('#snd').setAttribute('aria-pressed', sound.live); }; $('#snd').onclick = () => { sound.live ? sound.off() : sound.on(); syncSnd(); }; let part = partQ; $('#parts').onclick = e => { part ^= 1; e.target.setAttribute('aria-pressed', !!part); }; $('#again').onclick = () => scrollTo({ top: 0, behavior: calm ? 'instant' : 'smooth' });
  for (const a of document.querySelectorAll('header a')) a.addEventListener('click', e => { e.preventDefault(); const s = $(a.getAttribute('href')); const n = tops[secs.indexOf(s)]; scrollTo({ top: n ? n.y+(n.h-innerHeight)*.3 : 0, behavior: calm ? 'instant' : 'smooth' }); });
  let cur = still ? +qs.get('shot') : storyAt(scrollY), clock = +(qs.get('time') || 3), last = performance.now(), born = 0, frame = 0, slow = [], vis = true, fallen = 0, boot = 0; const rnd = new THREE.Vector3(), look = new THREE.Vector3(), foc = new THREE.Vector3();
  document.addEventListener('visibilitychange', () => { vis = !document.hidden; last = performance.now(); if (vis) requestAnimationFrame(tick); });
  function apply(s, dt) {
    const port = Math.max(0, Math.min(1, (1.25-W/H)/.6)); cam.aspect = W/H; const wide = Math.max(1, Math.min(1.95, 1.42/cam.aspect)); cam.fov = 2*Math.atan(Math.tan(s.fov*Math.PI/360)*Math.pow(wide, .74))*180/Math.PI;
    cam.position.copy(v3(s.px, s.py, s.pz)); look.copy(v3(s.tx, s.ty, s.tz)); cam.position.sub(look).multiplyScalar(1+port*(s.explode*.85+s.wreck*.4)).add(look); const dist = cam.position.distanceTo(look); if (!calm) { const k = dist*.007; cam.position.x += Math.sin(clock*.37)*k; cam.position.y += Math.sin(clock*.29+1)*k; } cam.lookAt(look); rnd.set(mx*dist*.09, -my*dist*.05, 0).applyQuaternion(cam.quaternion); cam.position.add(rnd); cam.lookAt(look);
    cam.setViewOffset(W, H, -s.sx*W*(1-port), (s.sy+(Math.abs(s.sx) > .01 || s.wreck > .5 ? .11*port : 0))*H, W, H); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    if (!calm) { M.group.position.y = Math.sin(clock*.52)*.035; M.group.rotation.set(Math.sin(clock*.41)*.010, 0, Math.sin(clock*.33+1)*.012); }
    const on = Math.min(1, boot/1.1), L = on*(boot < 1.5 && !still ? (Math.sin(boot*47)*Math.sin(boot*23) > -.25 ? 1 : .15) : 1); s.led *= on; s.cob = 24*L*Math.min(1.5, .06+s.lamp*.8); s.retina *= on; s.ripple *= calm ? 0 : 1; M.update({ ...s, yaw: s.yaw, lampYaw: s.ly, lampPitch: s.lp, arm: [s.a0, s.a1, s.a2, s.a3, s.a4] }, dt, clock);
    const kI = .25+.75*Math.min(1, boot/3); key.intensity = 2.5*s.key*kI; rim.intensity = 3.4*s.rim*kI; rim2.intensity = .9*s.rim*kI; scene.environmentIntensity = .62*(.35+.65*Math.min(1.4, s.key))*kI;
    lamp.position.copy(M.lampPos); lamp.target.position.copy(M.lampPos).addScaledVector(M.lampDir, 5); lamp.intensity = 95*s.lamp*L; belly.position.copy(M.belly[0]).lerp(M.belly[1], .5); belly.target.position.copy(belly.position).addScaledVector(M.bellyDir, 4); belly.intensity = 26*s.belly*on; glow.position.copy(v3(-1.7-3.1*s.explode, 0, 0)); glow.intensity = 1.1*s.led;
    const c = pipe.cones, set = (i, p, d, k, a, b) => { c.cPos.value[i].copy(p); c.cDir.value[i].copy(d); c.cCol.value[i].set(...k); c.cCos.value[i].set(Math.cos(a), Math.cos(b)); }; const k = s.lamp*L*9.5; set(0, M.lampPos, M.lampDir, [.86*k, .97*k, 1.05*k], .42, .12); const b = s.belly*on*3; set(1, M.belly[0], M.bellyDir, [b, .92*b, .76*b], .46, .12); set(2, M.belly[1], M.bellyDir, [b, .92*b, .76*b], .46, .12);
    floor.visible = s.floor > -10.5; floor.position.y = s.floor; pipe.vol.uniforms.water.value.set(.0032, .0105, .0155).multiplyScalar(s.water*(.3+.7*Math.min(1, boot/3)));
    flakes.material.uniforms.time.value = trail.material.uniforms.time.value = clock; flakes.material.uniforms.drift.value.set(0, (s.floor+13)*-.45, 0); trail.material.uniforms.k.value = s.thrust; U.part.value += ((part && s.explode > .5 ? 1 : 0)-U.part.value)*(still ? 1 : Math.min(1, dt*5));
    foc.copy(v3(s.focx, s.focy, s.focz)).applyMatrix4(cam.matrixWorldInverse); const X = still ? 1 : Math.max(0, Math.min(1, (s.explode-.86)/.12))*(film ? 0 : 1);
    for (const l of labels) { const q = l.p.clone().project(cam); l.e.style.opacity = X; l.e.style.transform = `translate(${(q.x*.5+.5)*W}px,${(-q.y*.5+.5)*H}px) translateX(-50%)`; if (still && s.explode < .9) l.e.style.opacity = 0; }
    return { time: clock, sigma: s.sigma, floorY: s.floor, silt: s.silt, lamp, focus: Math.max(.2, -foc.z), aper: s.aper, expo: 1.35*s.expo, bloom: .30, fade: still ? 1 : Math.min(1, boot/1.4) };
  }
  function copy() { const vh = innerHeight; tops.forEach((n, i) => { const hold = Math.max(1, n.h-vh), u = (scrollY-n.y)/hold, end = i === tops.length-1, a = !i || (end && scrollY >= document.documentElement.scrollHeight-vh-vh*.3) ? 1 : Math.min(1, Math.max(0, (u+(end ? .12 : .02))*6)), z = i === tops.length-1 ? 1 : 1-Math.min(1, Math.max(0, (u-.72)*5)); const el = secs[i].firstElementChild, o = Math.min(a, z); if (el._o !== o) { el._o = o; el.style.opacity = o; el.style.transform = `translateY(${(1-a)*22-(1-z)*22}px)`; el.style.visibility = o < .01 ? 'hidden' : 'visible'; } const k = links[i-1]; if (k) k.classList.toggle('on', o > .3); }); }
  function copyAt(t) { secs.forEach((n, i) => { const on = Math.abs(t-tops[i].t) < .55 && t >= tops[i].t-.05; n.firstElementChild.style.cssText = on ? 'opacity:1;position:fixed;inset:0 0 auto' + (n.firstElementChild.classList.contains('r') ? ' auto' : '') : 'display:none'; if (on && n.firstElementChild.classList.contains('r')) n.firstElementChild.style.right = 0; }); }
  function tick(now) {
    if (!vis) return; if (!still) requestAnimationFrame(tick); const raw = (now-last)/1000, dt = Math.min(.05, raw); last = now; clock += dt; boot += still ? 9 : dt; mx += (tx_-mx)*dt*3; my += (ty_-my)*dt*3;
    if (film) { filmT += dt; const t = filmT/6.6; cur = Math.min(8, t); if (t > 8.35) endFilm(); } else if (!still) { const g = storyAt(scrollY); cur += (g-cur)*(calm ? 1 : 1-Math.exp(-dt*4.2)); copy(); }
    const s = sample(cur), o = apply(s, dt); renderer.shadowMap.needsUpdate = still || frame%(phone ? 3 : 2) === 0; pipe.render(scene, cam, o); sound.set(s, Math.abs(cur-(sound.p ?? cur))/Math.max(dt, .001)); sound.p = cur; frame++; if (still) copyAt(cur);
    if (!still && frame > 40 && raw < .3) { slow.push(raw); if (slow.length === 50) { slow.sort((a, b) => a-b); const m = slow[25]; slow = []; if (m > 1/40 && scale > .5) { scale = Math.max(.5, scale*.84); size(); } else if (m < 1/57 && scale < 1 && fallen++ < 2) { scale = Math.min(1, scale*1.08); size(); } } }
  }
  await renderer.compileAsync(scene, cam).catch(() => {}); body.classList.remove('loading'); window.__g = { M, scene, cam, pipe, sample, storyAt, scrollFor, info: renderer.info, get cur() { return cur; }, get scale() { return scale; } };
  if (still) { body.classList.add('still'); tick(performance.now()); tick(performance.now()+30); window.__done = 1; } else requestAnimationFrame(t => { last = t; tick(t); });
}
