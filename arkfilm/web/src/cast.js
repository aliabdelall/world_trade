// The animals: who stands where, who walks, who flies. Bodies are moved by animals/walk.js in the vertex shader.
import * as THREE from 'three'; import { makeHerd } from '../../animals/walk.js'; import LIST from './cast.json'; import { U, patch } from './mats.js';
const BY = Object.fromEntries((Array.isArray(LIST) ? LIST : LIST.cast).map(a => [a.name, a])), V = 1.08, rnd = (s => () => { s = (s*16807)%2147483647; return s/2147483647; })(4242);
const MARCH = ['zebra', 'elephant', 'gazelle', 'giraffe', 'horse', 'rhino', 'camel', 'deer', 'cow', 'addax', 'flamingo', 'hippo', 'wolf', 'calf', 'horse', 'giraffe', 'zebra', 'elephant'];
export class Cast {
  constructor(glb, tex, Q) { this.glb = glb; this.low = Q.waves < 20; this.sets = {}; this.walkers = []; this.birds = []; }
  async load() { this.src = {}; await Promise.all(Object.values(BY).map(async a => { this.src[a.name] = (await this.glb(a.files[this.low ? 'l' : 'h'], this.low ? .1 : .3)).scene; })); }
  herd(set, parent, name, list, o) { const a = BY[name]; if (!a || !this.src[name] || !list.length) return null; const h = makeHerd(this.src[name], a, list.length, U.time), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); patch(h.mesh.material, { ao: false, ...o }); h.mesh.material.roughness = Math.max(.7, h.mesh.material.roughness);
    list.forEach((p, i) => { h.mesh.setMatrixAt(i, M.compose(new THREE.Vector3(p[0], p[1], p[2]), q.setFromEuler(e.set(0, p[3] || 0, 0)), new THREE.Vector3(1, 1, 1).multiplyScalar(p[4] || 1))); h.anim.setXYZW(i, rnd(), p[5] || 0, 1, p[6] ?? (rnd()-.5)*.5); }); parent.add(h.mesh); (this.sets[set] ??= []).push(h.mesh); return { ...h, a }; }
  many(set, parent, map, o) { for (const n in map) this.herd(set, parent, n, map[n], o); }
  place({ inner, quay, hold, above, sheer, DH }) {
    const dk = (d, x) => DH*d+sheer(x)*(d/7)**1.6+.02, put = (m, n, ...p) => (m[n] ??= []).push(p), pi = Math.PI;
    // decks behind the planking: side on, so each outline reads
    { const m = {}, A = [['cow', 'horse', 'calf', 'deer', 'cow', 'zebra', 'horse', 'calf', 'addax', 'cow', 'deer', 'horse', 'calf'], ['wolf', 'gazelle', 'deer', 'addax', 'tortoise', 'zebra', 'flamingo', 'gazelle', 'alligator', 'wolf', 'addax', 'gazelle', 'deer']];
      A.forEach((r, d) => r.forEach((n, i) => { const x = -30+5*i, y = dk(d+2, x), small = BY[n].length_m < 1.4; put(m, n, x-(small ? .9 : .15), y, 10.9+(rnd()-.5)*.5, (i%2 ? pi : 0)+(rnd()-.5)*.5); put(m, n, x+(small ? 1 : .35), y, 7.9+(rnd()-.5)*.5, (i%2 ? 0 : pi)+(rnd()-.5)*.6); if (small) put(m, n, x+.3, y, 11.9, rnd()*6); }));
      ['camel', 'giraffe', 'elephant', 'rhino', 'giraffe', 'hippo', 'elephant', 'camel', 'giraffe', 'rhino', 'elephant', 'giraffe', 'hippo'].forEach((n, i) => { const x = -30+5*i, y = dk(4, x), big = BY[n].length_m > 3.3; put(m, n, x+(big ? .1 : -.8), y, 10.0, i%2 ? pi : 0); put(m, n, x+(big ? 0 : .9), y, big ? -8.5 : 7.4, i%2 ? 0 : pi); });
      this.many('decks', inner, m, { inside: 1 }); }
    // the great hold: heads over the rails, facing the aisle
    { const m = {}, L = ['horse', 'giraffe', 'zebra', 'elephant', 'camel', 'giraffe', 'rhino', 'horse', 'elephant', 'addax', 'giraffe', 'hippo', 'camel', 'cow', 'zebra', 'elephant', 'giraffe'], Rr = ['cow', 'camel', 'elephant', 'horse', 'giraffe', 'zebra', 'elephant', 'deer', 'giraffe', 'rhino', 'horse', 'camel', 'rhino', 'giraffe', 'elephant', 'cow', 'zebra'];
      [[L, 1], [Rr, -1]].forEach(([r, s]) => r.forEach((n, i) => { const x = -30+5*i, b = BY[n], z = 5.75+b.length_m*.5+(n === 'giraffe' ? -.2 : 0); if (b.width_m > 1.15) put(m, n, x, .02, s*(z+.2), s*pi/2+(rnd()-.5)*.25, 1, 0, -s*.25*(x > 0 ? 1 : 1.2)); else for (const q of [-1.1, 1.15]) put(m, n, x+q, .02, s*(z+rnd()*.7), s*pi/2+(rnd()-.5)*.35, .95+rnd()*.08, 0, s*(.15+rnd()*.35)); }));
      // out in the aisle for exercise, under the lanterns
      put(m, 'elephant', .5, .02, -2.4, pi+.30, 1, 0, -.1); put(m, 'elephant', 7.5, .02, -.6, pi-.25, .93, 0, .15); put(m, 'deer', -4.6, .02, -4.3, pi-.55, 1, 0, .2); put(m, 'deer', -3.0, .02, -4.6, pi+.35, .92, 0, -.2); put(m, 'camel', 13, .02, 2.4, pi+.2, 1, 0, .2);
      this.many('hold', hold, m, { inside: 1 }); }
    // the march: pairs up the pier and the ramp
    { const n = {}; let s = 0; for (const k of MARCH) { const a = BY[k]; if (!a) continue; const side = a.width_m < 1.25; const L = n[k] ??= []; if (side) { L.push([s, -.95], [s+a.length_m*.18, .95]); s += a.length_m+1.25; } else { L.push([s, 0], [s+a.length_m+.7, 0]); s += 2*a.length_m+1.9; } } this.len = s;
      for (const k in n) { const h = this.herd('march', quay, k, n[k].map(() => [0, 0, 0]), { lamp: 1 }); if (h) this.walkers.push({ h, L: n[k], st: Math.min(1.45, V/h.a.speed_mps) }); } }
    // birds
    const fly = (set, n, list) => { const h = this.herd(set, above, n, list.map(() => [0, 0, 0]), { key: 'b' }); if (h) this.birds.push({ h, list, set }); }, ring = (c, r, y, w, p, k = 1) => ({ c, r, y, w, p, k });
    fly('sky', 'gull', Array.from({ length: 11 }, (_, i) => ring([40+rnd()*30-15, rnd()*30], 24+rnd()*30, 24+rnd()*20, (.16+rnd()*.12)*(i%2 ? 1 : -1), rnd()*6.28))); fly('land', 'crane', Array.from({ length: 14 }, (_, i) => ({ v: [i, Math.ceil(i/2)*(i%2 ? 1 : -1)], y: 34+rnd()*2 }))); fly('land', 'eagle', [ring([-60, 10], 26, 33, .22, 1.2)]);
  }
  show(at, C, k, inner) { const on = { decks: inner && at === 'sea', hold: at === 'hold', march: at === 'quay', sky: (k.set === 'hero' || k.set === 'hull'), land: !!C.birds }; for (const s in this.sets) for (const m of this.sets[s]) m.visible = !!on[s]; this.on = on; }
  tick(t, dt) {
    if (!this.on) return; const M = this.M ??= new THREE.Matrix4(), q = this.q ??= new THREE.Quaternion(), e = this.e ??= new THREE.Euler(), p = this.p ??= new THREE.Vector3(), one = this.one ??= new THREE.Vector3(1, 1, 1);
    if (this.on.march) for (const w of this.walkers) { w.L.forEach(([s, x], i) => { const d = ((s-t*V)%this.len+this.len)%this.len, z = 9+d, u = Math.min(1, Math.max(0, (z-13.9)/32.1)), y = 11-4*u+.03; e.set(0, Math.PI/2, z > 14 && z < 46 ? .124 : 0); M.compose(p.set(-5+x, y, z), q.setFromEuler(e), one); w.h.mesh.setMatrixAt(i, M); w.h.anim.setY(i, 1); w.h.anim.setZ(i, w.st); }); w.h.mesh.instanceMatrix.needsUpdate = w.h.anim.needsUpdate = true; }
    for (const b of this.birds) if (this.on[b.set]) { b.list.forEach((o, i) => { if (o.v) { const a = t*9.5%520, x = -230+a-o.v[0]*1.9+Math.sin(t*.4+i)*.5, z = 22+o.v[1]*2.2+a*.02; e.set(0, 0, 0); M.compose(p.set(x, o.y+Math.sin(t*.6+i*1.7)*.5, z), q.setFromEuler(e), one); b.h.anim.setXYZW(i, i*.13, .85, 1, 0); } else { const a = o.p+t*o.w; p.set(o.c[0]+Math.cos(a)*o.r, o.y+Math.sin(t*.3+i)*2, o.c[1]+Math.sin(a)*o.r); e.set(0, Math.atan2(-Math.cos(a)*o.w, -Math.sin(a)*o.w), 0); M.compose(p, q.setFromEuler(e), one); b.h.anim.setXYZW(i, i*.37, Math.max(0, Math.sin(t*.35+i*2.1))*.9, 1, o.w > 0 ? .35 : -.35); } b.h.mesh.setMatrixAt(i, M); }); b.h.mesh.instanceMatrix.needsUpdate = b.h.anim.needsUpdate = true; }
  }
}
