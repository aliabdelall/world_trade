// A small synthesised score, cut to the film's own beats. No samples.
export class Score {
  live = false;
  constructor(o, F) { this.o = { root: 41.2, bpm: 72, scale: [0, 3, 7, 10], bright: 700, wash: 200, ...o }; this.F = F; }
  on() { if (!this.c) this.build(); this.c.resume(); this.live = true; this.m.gain.setTargetAtTime(.6, this.c.currentTime, .4); }
  off() { this.live = false; this.m?.gain.setTargetAtTime(0, this.c.currentTime, .2); }
  build() {
    const c = this.c = new (window.AudioContext || window.webkitAudioContext)(), m = this.m = c.createGain(), k = c.createDynamicsCompressor(); m.gain.value = 0; m.connect(k); k.connect(c.destination);
    const len = c.sampleRate*3.2, ir = c.createBuffer(2, len, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random()*2-1)*Math.pow(1-i/len, 2.6); } this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = .5; this.rev.connect(rg); rg.connect(m);
    const n = this.noise = c.createBuffer(1, c.sampleRate*4, c.sampleRate), d = n.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = (b+.02*(Math.random()*2-1))/1.02; d[i] = b*3.2; }
    const loop = (f, g, type = 'lowpass') => { const s = c.createBufferSource(), F = c.createBiquadFilter(), G = c.createGain(); s.buffer = n; s.loop = true; F.type = type; F.frequency.value = f; G.gain.value = g; s.connect(F).connect(G).connect(m); s.start(0, Math.random()*3); return [F, G]; }; loop(this.o.wash, .55); this.engine = loop(340, 0, 'bandpass');
    this.amb = c.createGain(); this.amb.gain.value = .5; this.amb.connect(m); for (const [q, g] of [[1, .05], [1.5, .022], [2.01, .012]]) { const o = c.createOscillator(), G = c.createGain(); o.frequency.value = this.o.root*q; G.gain.value = g; o.connect(G).connect(this.amb); o.start(); }
  }
  note(t, f, d, g, cut, type = 'sawtooth', bus = this.bus) { const c = this.c, G = c.createGain(), L = c.createBiquadFilter(); L.type = 'lowpass'; L.frequency.setValueAtTime(cut*.35, t); L.frequency.linearRampToValueAtTime(cut, t+d*.5); L.frequency.linearRampToValueAtTime(cut*.3, t+d); G.gain.setValueAtTime(0, t); G.gain.linearRampToValueAtTime(g, t+d*.35); G.gain.linearRampToValueAtTime(0, t+d); for (const x of [-6, 5]) { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = x; o.connect(L); o.start(t); o.stop(t+d+.05); } L.connect(G); G.connect(bus); G.connect(this.rev); }
  boom(t, g = 1) { const c = this.c, o = c.createOscillator(), G = c.createGain(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(this.o.root*.75, t+.5); G.gain.setValueAtTime(.7*g, t); G.gain.exponentialRampToValueAtTime(.001, t+2.4); o.connect(G); G.connect(this.bus); G.connect(this.rev); o.start(t); o.stop(t+2.5); this.hiss(t, .35, .25*g, 1600); }
  hiss(t, d, g, f, up = false) { const c = this.c, s = c.createBufferSource(), F = c.createBiquadFilter(), G = c.createGain(); s.buffer = this.noise; s.loop = true; F.type = 'bandpass'; F.Q.value = .7; F.frequency.setValueAtTime(up ? f*.2 : f, t); F.frequency.exponentialRampToValueAtTime(up ? f : f*.2, t+d); G.gain.setValueAtTime(up ? .0001 : g, t); G.gain.exponentialRampToValueAtTime(up ? g : .0001, t+d); s.connect(F).connect(G); G.connect(this.bus); G.connect(this.rev); s.start(t); s.stop(t+d+.05); }
  tick(t, g, f = 2400) { const c = this.c, o = c.createOscillator(), G = c.createGain(); o.type = 'square'; o.frequency.value = f; G.gain.setValueAtTime(g, t); G.gain.exponentialRampToValueAtTime(.0001, t+.05); o.connect(G); G.connect(this.bus); G.connect(this.rev); o.start(t); o.stop(t+.06); }
  play() {
    this.stop(); const c = this.c, B = this.bus = c.createGain(); B.connect(this.m); const t0 = c.currentTime+.05, { root, bpm, scale, bright } = this.o, T = this.F.total, bar = 240/bpm, st = n => root*Math.pow(2, n/12);
    for (let t = 0, i = 0; t < T-1; t += bar, i++) { const k = t/T, a = scale[[0, 2, 1, 3][i%4]%scale.length]; this.note(t0+t, st(a), bar*1.3, .10+.05*k, bright*(.5+k)); this.note(t0+t, st(a+7), bar*1.3, .045+.04*k, bright*(.6+1.4*k)); if (k > .35) this.note(t0+t, st(a+19), bar*1.2, .02+.03*k, bright*2*k, 'triangle'); }
    for (let t = bar, b = 60/bpm/2, i = 0; t < T-1.5; t += b, i++) { const k = t/T; if (k > .25) this.note(t0+t, st(12+scale[i%scale.length]), b*.9, .012+.035*k, bright*(1+k), 'triangle'); if (k > .5 && i%2 === 0) this.tick(t0+t, .010*k, 1700); }
    for (const q of this.F.beats) { if (q.hit) this.boom(t0+q.at, q.hit); if (q.riser) this.hiss(t0+q.at+q.d-Math.min(q.d, 2.4), Math.min(q.d, 2.4), .22*q.riser, 3200, true); if (q.ping) for (const e of [0, .38]) this.note(t0+q.at+.3+e, st(48), .5, .05*q.ping, 5000, 'sine'); } this.boom(t0+T, 1);
  }
  stop() { if (this.bus) { const b = this.bus; b.gain.setTargetAtTime(0, this.c.currentTime+(this.F ? 0 : 0), .5); setTimeout(() => b.disconnect(), 4000); this.bus = null; } }
  set(s) { if (!this.live) return; const t = this.c.currentTime; this.engine[1].gain.setTargetAtTime((s.thrust || 0)*.9, t, .3); this.engine[0].frequency.setTargetAtTime(240+(s.thrust || 0)*520, t, .3); }
}
