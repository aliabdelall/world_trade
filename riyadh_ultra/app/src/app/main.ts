// Riyadh Ultra — fly through a fully modelled Olaya / KAFD streamed by webgpu-virtual-mesh.
import { VirtualMeshRenderer, setStaticBasePath } from '../engine/index.ts';
import { buildRiyadhScene, RIYADH_BOOKMARKS } from '../world/riyadh-scene.ts';
import { RIYADH_BUILDINGS, RIYADH_PALMS } from '../world/riyadh-data.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const BASE = import.meta.env.BASE_URL; // '/ultra/' in production
const fmt = (n: number) => (n >= 1e9 ? (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(0) + 'k' : String(Math.round(n)));
const fmtMB = (b: number) => (b / 1048576).toFixed(b < 10 * 1048576 ? 1 : 0) + ' MB';

function fail(msg: string) {
  $('loading').hidden = true;
  const f = $('fallback');
  f.hidden = false;
  $('fallback-msg').textContent = msg;
}

async function main() {
  if (!('gpu' in navigator)) return fail('This browser has no WebGPU. Use a recent Chrome, Edge or Safari (iOS 26 / macOS 26).');
  const adapter = await (navigator as any).gpu.requestAdapter().catch(() => null);
  if (!adapter) return fail('WebGPU is present but no GPU adapter is available on this device.');

  setStaticBasePath(BASE + 'static-assets');
  const canvas = $<HTMLCanvasElement>('gpu');
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, matchMedia('(pointer:coarse)').matches ? 1.5 : 2);
    const w = Math.max(1, Math.floor(innerWidth * dpr)), h = Math.max(1, Math.floor(innerHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  };
  resize();
  addEventListener('resize', resize);

  // debug-only (?capture): render into a plain GPU texture instead of the swap chain so headless
  // test browsers (whose WebGPU canvas presentation is broken) can read pixels back via __capture()
  if (new URLSearchParams(location.search).has('capture')) {
    const P = GPUCanvasContext.prototype as any;
    P.configure = function (cfg: GPUCanvasConfiguration) { this.__cfg = cfg; this.__t = null; };
    P.getCurrentTexture = function () {
      const c = this.canvas as HTMLCanvasElement;
      if (!this.__t || this.__t.width !== c.width || this.__t.height !== c.height) {
        this.__t?.destroy();
        this.__t = this.__cfg.device.createTexture({ size: [c.width, c.height], format: this.__cfg.format,
          usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC | GPUTextureUsage.TEXTURE_BINDING });
      }
      return this.__t;
    };
  }
  const renderer = new VirtualMeshRenderer(canvas);
  try { await renderer.init(); } catch (e) { return fail('WebGPU initialisation failed: ' + (e as Error).message); }
  renderer.registerSceneFactory('riyadh_ultra', buildRiyadhScene);
  // shared GPU page pool for all 17 streamed assets. The engine default (24 MB) is sized for single
  // studio scans; at 5M source tris it forces coarse LODs even next to the camera. ?mem=N overrides.
  const memQ = Number(new URLSearchParams(location.search).get('mem'));
  renderer.settings.memoryBudgetMB = memQ > 0 ? memQ : matchMedia('(pointer:coarse)').matches ? 96 : 192;
  try { await renderer.loadAsset('riyadh_ultra'); } catch (e) { return fail('Could not load the city: ' + (e as Error).message); }
  (window as any).__ultra = renderer;
  (window as any).__step = async (n: number) => {
    for (let i = 0; i < n; i++) { renderer.renderFrame(false); await (renderer as any).device.queue.onSubmittedWorkDone(); }
    const t: any = renderer.getTelemetry();
    return { vis: t?.gpuStats?.visibleTriangles, conv: t?.streaming?.isConverged, net: t?.streaming?.totalWireBytes };
  };
  (window as any).__capture = async () => {
    renderer.renderFrame(false);
    const ctx = (renderer as any).context as GPUCanvasContext, dev = (renderer as any).device as GPUDevice;
    const tex = ctx.getCurrentTexture(), w = tex.width, h = tex.height, bpr = Math.ceil((w * 4) / 256) * 256;
    const buf = dev.createBuffer({ size: bpr * h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const enc = dev.createCommandEncoder();
    enc.copyTextureToBuffer({ texture: tex }, { buffer: buf, bytesPerRow: bpr }, [w, h]);
    dev.queue.submit([enc.finish()]);
    await buf.mapAsync(GPUMapMode.READ);
    const src = new Uint8Array(buf.getMappedRange()), out = new Uint8Array(w * h * 4), bgra = tex.format.startsWith('bgra');
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * bpr + x * 4, o = (y * w + x) * 4;
      out[o] = src[i + (bgra ? 2 : 0)]; out[o + 1] = src[i + 1]; out[o + 2] = src[i + (bgra ? 0 : 2)]; out[o + 3] = 255;
    }
    buf.unmap();
    let bin = ''; for (let i = 0; i < out.length; i += 0x8000) bin += String.fromCharCode(...out.subarray(i, i + 0x8000));
    return { w, h, b64: btoa(bin) };
  };
  $('loading').hidden = true;

  const palmCount = RIYADH_PALMS.length / 5;
  $('m-bld').textContent = RIYADH_BUILDINGS.toLocaleString();
  $('m-palms').textContent = palmCount.toLocaleString();

  // ---------------------------------------------------------------- bookmarks + tour
  const stopTour = () => {
    const sr = renderer.sceneRenderer as any;
    if (sr?.tourActive) { sr.tourActive = false; renderer.camera.clearDirectLookAt(); }
    $('tour').setAttribute('aria-pressed', 'false');
  };
  const bm = $('bookmarks');
  for (const b of RIYADH_BOOKMARKS) {
    const btn = document.createElement('button');
    btn.textContent = b.label;
    btn.onclick = () => { stopTour(); (renderer.sceneRenderer as any).applyBookmark(b.id, renderer.camera, false); };
    bm.appendChild(btn);
  }
  $('tour').onclick = () => {
    const sr = renderer.sceneRenderer as any;
    if (sr.tourActive) return stopTour();
    sr.tourActive = true;
    sr.tourTimeSec = 0;
    $('tour').setAttribute('aria-pressed', 'true');
  };

  // ---------------------------------------------------------------- keyboard flight
  const KEYS: Record<string, keyof FlyIn> = {
    KeyW: 'fwd', ArrowUp: 'fwd', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
    KeyE: 'up', KeyR: 'up', PageUp: 'up', KeyQ: 'down', KeyF: 'down', PageDown: 'down', ShiftLeft: 'fast', ShiftRight: 'fast',
  };
  type FlyIn = { fwd: boolean; back: boolean; left: boolean; right: boolean; up: boolean; down: boolean; fast: boolean };
  const keyState: FlyIn = { fwd: false, back: false, left: false, right: false, up: false, down: false, fast: false };
  const touchState: FlyIn = { ...keyState };
  const push = () => {
    const m: any = {};
    for (const k of Object.keys(keyState) as (keyof FlyIn)[]) m[k] = keyState[k] || touchState[k];
    renderer.setFreeFlyInputs(m);
  };
  addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement).tagName === 'INPUT') return;
    const k = KEYS[e.code];
    if (k) { keyState[k] = true; push(); e.preventDefault(); if (k !== 'fast') stopTour(); }
    if (e.code === 'KeyH') $('help').hidden = !$('help').hidden;
  });
  addEventListener('keyup', (e) => { const k = KEYS[e.code]; if (k) { keyState[k] = false; push(); } });
  addEventListener('blur', () => { for (const k of Object.keys(keyState) as (keyof FlyIn)[]) keyState[k] = false; push(); });

  // ---------------------------------------------------------------- look (drag) + zoom (wheel / pinch)
  const pointers = new Map<number, { x: number; y: number }>();
  let lastX = 0, lastY = 0, pinch = 0;
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    stopTour();
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.setPointerCapture(e.pointerId);
    lastX = e.clientX; lastY = e.clientY;
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch > 8 && d > 8) renderer.camera.zoomFactor(Math.max(0.8, Math.min(1.25, pinch / d)));
      pinch = d;
      return;
    }
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    if (e.buttons === 2 || e.shiftKey) renderer.camera.panDelta(dx, dy);
    else renderer.camera.orbitDelta(-dx * 0.0055, dy * 0.0045);
  });
  const up = (e: PointerEvent) => { pointers.delete(e.pointerId); if (pointers.size === 1) { const [r] = [...pointers.values()]; lastX = r.x; lastY = r.y; } };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); stopTour(); renderer.camera.zoomFactor(Math.exp(e.deltaY * 0.0012)); }, { passive: false });

  // ---------------------------------------------------------------- touch joystick + buttons
  const stick = $('stick'), knob = $('knob');
  let sid: number | null = null;
  const moveStick = (e: PointerEvent) => {
    const r = stick.getBoundingClientRect(), R = r.width / 2, m = R - 18;
    let x = e.clientX - r.left - R, y = e.clientY - r.top - R;
    const d = Math.hypot(x, y);
    if (d > m) { x *= m / d; y *= m / d; }
    knob.style.transform = `translate(${x}px,${y}px)`;
    const t = 0.3 * m;
    touchState.fwd = y < -t; touchState.back = y > t; touchState.left = x < -t; touchState.right = x > t;
    touchState.fast = d > 0.95 * m;
    push();
  };
  stick.addEventListener('pointerdown', (e) => { stopTour(); sid = e.pointerId; stick.setPointerCapture(sid); moveStick(e); e.preventDefault(); });
  stick.addEventListener('pointermove', (e) => { if (e.pointerId === sid) moveStick(e); });
  const endStick = (e: PointerEvent) => {
    if (e.pointerId !== sid) return;
    sid = null; knob.style.transform = '';
    touchState.fwd = touchState.back = touchState.left = touchState.right = touchState.fast = false; push();
  };
  stick.addEventListener('pointerup', endStick);
  stick.addEventListener('pointercancel', endStick);
  document.querySelectorAll<HTMLButtonElement>('.pad button').forEach((b) => {
    const k = b.dataset.k as keyof FlyIn;
    const on = (e: PointerEvent) => { stopTour(); touchState[k] = true; b.classList.add('on'); b.setPointerCapture(e.pointerId); push(); e.preventDefault(); };
    const off = () => { touchState[k] = false; b.classList.remove('on'); push(); };
    b.addEventListener('pointerdown', on);
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => b.addEventListener(ev, off));
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  });

  // ---------------------------------------------------------------- frame loop + HUD
  let lastHud = 0;
  const manual = new URLSearchParams(location.search).has('capture'); // test harness drives frames via __step
  const tick = (now: number) => {
    if (!manual) renderer.renderFrame(false);
    if (now - lastHud > 250) {
      lastHud = now;
      const t: any = renderer.getTelemetry();
      if (t) {
        $('m-vis').textContent = fmt(t.gpuStats.visibleTriangles);
        $('m-src').textContent = fmt(t.sourceTriangles);
        $('m-fps').textContent = String(Math.round(t.fps));
        $('m-net').textContent = fmtMB(t.streaming.totalWireBytes) + (t.streaming.isConverged ? '' : ' ↓');
        const eye = renderer.camera.eyePos;
        $('m-alt').textContent = Math.round(Math.max(0, eye[1]) * 10) + ' m';
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

main().catch((e) => fail(String(e?.message || e)));
