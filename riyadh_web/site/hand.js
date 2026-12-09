// Webcam hand control for fly mode. MediaPipe Hand Landmarker runs on this device (WASM + WebGL);
// video frames never leave the browser. Model: data/models/hand_landmarker.task (Apache-2.0, Google MediaPipe).
//
//   open hand visible  -> fly forward          hand left / right -> turn
//   hand up / down     -> climb / descend      pinch (thumb + index) -> boost
//   fist               -> hover (no forward)   no hand for 0.4 s -> all controls released
//
// The neutral point is taken from the first steady second of tracking; "Recentre" (or C) resets it.
const VISION = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
const MODEL = "data/models/hand_landmarker.task";

const d2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = v => Math.max(-1, Math.min(1, v));
const dead = (v, z = 0.18) => Math.abs(v) < z ? 0 : Math.sign(v) * (Math.abs(v) - z) / (1 - z);

// pure mapping, exported for tests. pts: 21 normalised landmarks (x right in the *camera* image, y down).
export function handToControls(pts, neutral) {
  const palm = 9, size = d2(pts[0], pts[palm]) || 1e-6;
  const hx = 1 - pts[palm].x, hy = pts[palm].y;                       // mirror: the user's right is +x
  const tips = [8, 12, 16, 20].reduce((a, i) => a + d2(pts[i], pts[0]), 0) / 4 / size;
  const fist = tips < 1.3, pinch = !fist && d2(pts[4], pts[8]) / size < 0.3;
  const n = neutral || { x: 0.5, y: 0.55 };
  return {
    turn: clamp(dead((hx - n.x) / 0.16)),
    climb: clamp(dead((n.y - hy) / 0.14)),
    fwd: fist ? 0 : 1, boost: pinch ? 1 : 0, fist, pinch, hx, hy, openness: tips,
  };
}

export function initHandControl({ fly, $ }) {
  let lm = null, stream = null, on = false, starting = false, raf = 0, lastVT = -1, lastSeen = 0, neutral = null, calib = [];
  const box = $("handbox"), video = $("hand-video"), cv = $("hand-canvas"), status = $("hand-status"), ctx = cv.getContext("2d");
  const btns = () => document.querySelectorAll("[data-hand-toggle]");
  const setBtns = () => btns().forEach(b => { b.setAttribute("aria-pressed", String(on)); b.textContent = on ? "Hand control: on" : "Hand control"; });
  const say = t => { status.textContent = t; };
  const release = () => { Object.assign(fly.ext, { fwd: 0, turn: 0, climb: 0, side: 0, boost: 0 }); };

  async function load() {
    if (lm) return lm;
    const { FilesetResolver, HandLandmarker } = await import(`${VISION}/vision_bundle.mjs`);
    const files = await FilesetResolver.forVisionTasks(`${VISION}/wasm`);
    const opts = d => ({ baseOptions: { modelAssetPath: MODEL, delegate: d }, runningMode: "VIDEO", numHands: 1,
      minHandDetectionConfidence: 0.6, minHandPresenceConfidence: 0.6, minTrackingConfidence: 0.5 });
    try { lm = await HandLandmarker.createFromOptions(files, opts("GPU")); }
    catch (e) { lm = await HandLandmarker.createFromOptions(files, opts("CPU")); }   // some browsers lack the WebGL path
    return lm;
  }

  function draw(pts, c) {
    ctx.clearRect(0, 0, cv.width, cv.height);
    const W = cv.width, H = cv.height, n = neutral || { x: 0.5, y: 0.55 };
    ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.lineWidth = 1.5;     // dead zone around the neutral point (canvas is mirrored by CSS)
    ctx.strokeRect((1 - n.x) * W - 0.18 * 0.16 * W, n.y * H - 0.18 * 0.14 * H, 2 * 0.18 * 0.16 * W, 2 * 0.18 * 0.14 * H);
    if (!pts) return;
    ctx.fillStyle = c.fist ? "#e2571b" : c.pinch ? "#ffd23f" : "#3ddc97";
    for (const i of [0, 4, 8, 12, 16, 20, 9]) { ctx.beginPath(); ctx.arc(pts[i].x * W, pts[i].y * H, i === 9 ? 5 : 3, 0, 7); ctx.fill(); }
  }

  function loop() {
    if (!on) return;
    raf = requestAnimationFrame(loop);
    if (video.readyState < 2 || video.currentTime === lastVT) return;
    lastVT = video.currentTime;
    const res = lm.detectForVideo(video, performance.now());
    const pts = res.landmarks?.[0];
    const now = performance.now();
    if (!pts) {
      if (now - lastSeen > 400) { release(); say(neutral ? "Show your hand to fly" : "Hold an open hand in the frame"); }
      draw(null); return;
    }
    lastSeen = now;
    if (!neutral) {                                         // calibrate on ~1 s of steady open hand
      const c0 = handToControls(pts, null);
      if (!c0.fist) calib.push({ x: c0.hx, y: c0.hy });
      if (calib.length >= 20) {
        const sx = calib.slice(-15).reduce((a, p) => a + p.x, 0) / 15, sy = calib.slice(-15).reduce((a, p) => a + p.y, 0) / 15;
        neutral = { x: sx, y: sy }; say("Calibrated: fly!");
      } else { say("Hold still to calibrate…"); draw(pts, c0); return; }
    }
    const c = handToControls(pts, neutral);
    Object.assign(fly.ext, { fwd: c.fwd, turn: c.turn, climb: c.climb, boost: c.boost });
    say(c.fist ? "Fist: hovering" : c.pinch ? "Pinch: boost" : c.turn || c.climb ? "Steering" : "Flying straight");
    draw(pts, c);
  }

  async function enable() {
    if (on || starting) return;
    if (!navigator.mediaDevices?.getUserMedia) { alert("This browser does not expose a camera to web pages."); return; }
    starting = true; box.hidden = false; say("Starting camera… (video stays on this device)");
    try {
      if (!fly.on) fly.start();
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 320 }, height: { ideal: 240 } }, audio: false });
      video.srcObject = stream; await video.play();
      cv.width = video.videoWidth || 320; cv.height = video.videoHeight || 240;
      say("Loading hand tracker (7.8 MB, once)…");
      await load();
      on = true; neutral = null; calib = []; lastSeen = 0; setBtns(); say("Hold an open hand in the frame");
      loop();
    } catch (e) {
      say(e?.name === "NotAllowedError" ? "Camera permission was denied." : e?.name === "NotFoundError" ? "No camera found." : "Hand tracking failed: " + (e?.message || e));
      stopStream(); setTimeout(() => { if (!on) box.hidden = true; }, 3500);
    } finally { starting = false; }
  }
  function stopStream() { stream?.getTracks().forEach(t => t.stop()); stream = null; video.srcObject = null; }
  function disable() {
    if (!on && !stream) return;
    on = false; cancelAnimationFrame(raf); stopStream(); release(); box.hidden = true; setBtns();
  }
  const toggle = () => on ? disable() : enable();

  btns().forEach(b => b.addEventListener("click", toggle));
  $("hand-recentre").onclick = () => { neutral = null; calib = []; say("Hold still to calibrate…"); };
  $("hand-off").onclick = disable;
  addEventListener("keydown", e => { if (on && e.code === "KeyC" && !e.repeat && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) $("hand-recentre").click(); });
  fly.onStop(disable);
  document.addEventListener("visibilitychange", () => { if (document.hidden) release(); });
  return { enable, disable, toggle, get on() { return on; }, handToControls };
}
