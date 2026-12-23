// Synthesised, no samples: pressure rumble, hull hum, thruster wash that follows the scroll, a distant ping
export class Sound {
  live = false;
  on() { if (!this.c) this.build(); this.c.resume(); this.live = true; this.m.gain.setTargetAtTime(.55, this.c.currentTime, .8); this.ping(); }
  off() { this.live = false; this.m?.gain.setTargetAtTime(0, this.c.currentTime, .25); clearTimeout(this.k); }
  build() {
    const c = this.c = new (window.AudioContext || window.webkitAudioContext)(), m = this.m = c.createGain(); m.gain.value = 0; m.connect(c.destination);
    const n = c.createBuffer(1, c.sampleRate*4, c.sampleRate), d = n.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = (b+.02*(Math.random()*2-1))/1.02; d[i] = b*3.2; }
    const loop = (f, q, g, type = 'lowpass') => { const s = c.createBufferSource(), F = c.createBiquadFilter(), G = c.createGain(); s.buffer = n; s.loop = true; s.playbackRate.value = .7+Math.random()*.6; F.type = type; F.frequency.value = f; F.Q.value = q; G.gain.value = g; s.connect(F).connect(G).connect(m); s.start(0, Math.random()*3); return [F, G]; };
    loop(130, .4, .9); this.wash = loop(420, .8, 0, 'bandpass'); for (const [f, g] of [[48, .05], [72.4, .025], [96.7, .012]]) { const o = c.createOscillator(), G = c.createGain(); o.frequency.value = f; G.gain.value = g; o.connect(G).connect(m); o.start(); } this.servo = c.createOscillator(); this.servo.type = 'triangle'; this.sg = c.createGain(); this.sg.gain.value = 0; this.servo.connect(this.sg).connect(m); this.servo.start();
    const e = this.echo = c.createDelay(2), f = c.createGain(); e.delayTime.value = .62; f.gain.value = .45; e.connect(f).connect(e); e.connect(m);
  }
  ping() { clearTimeout(this.k); if (!this.live) return; const c = this.c, t = c.currentTime+.6, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(1180, t); o.frequency.exponentialRampToValueAtTime(1120, t+1.2); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.028, t+.015); g.gain.exponentialRampToValueAtTime(.0001, t+1.6); o.connect(g); g.connect(this.m); g.connect(this.echo); o.start(t); o.stop(t+1.7); this.k = setTimeout(() => this.ping(), 9000+Math.random()*5000); }
  set(s, v) { if (!this.live) return; const t = this.c.currentTime; this.wash[1].gain.setTargetAtTime(.1+s.thrust*1.1, t, .3); this.wash[0].frequency.setTargetAtTime(260+s.thrust*520, t, .3); const k = Math.min(1, v*1.4); this.sg.gain.setTargetAtTime(k*.018, t, .12); this.servo.frequency.setTargetAtTime(150+k*170, t, .15); }
}
