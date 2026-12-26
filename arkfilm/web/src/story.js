// The film as numbers. Metres; +x bow, +z the side that opens. A key is a moment t: section n holds from n to n+.45, then travels to n+1.
// p camera, l look-at, f lens (deg), s screen shift of the subject (x, y)
export const SETS = {
  hero:  { where: 'sea', sky: 'dusk', L: { az: -2.66, k: .17, sun: [3.4, 1.6, .75], el: 4 }, sea: .62, fog: .00035, fogH: 50, fogTint: [.9, .85, .9], expo: 1.12, lift: [.012, .016, .034], gain: [1.02, 1, 1.04], sat: 1.08, con: .38, shaft: .16, lamp: 1, glow: 2.6, fill: 2.4, wake: .8, speed: 4.5 },
  quay:  { where: 'quay', sky: 'gold', L: { az: 3.02, k: .34, sun: [4.6, 1.9, .7], el: 5, tint: [1.18, .92, .74] }, sea: .16, fog: .0022, fogH: 26, fogTint: [1.1, .95, .85], expo: .92, lift: [.01, .0, .0], gain: [1.04, 1, .95], sat: 1.06, con: .3, shaft: .42, lamp: 1, glow: 2.2, wake: 0, speed: 0 },
  hull:  { where: 'sea', sky: 'gold', L: { az: 1.05, k: .6, sun: [6.2, 3.5, 1.7], el: 14, tint: [1.1, .96, .84] }, sea: .45, fog: .0011, fogH: 60, fogTint: [1, .96, .92], expo: .95, lift: [0, 0, .01], gain: [1.04, 1, .97], sat: 1.05, con: .3, shaft: 0, lamp: 1, glow: 1.7, wake: 1, speed: 5 },
  cut:   { where: 'sea', sky: 'storm', L: { az: -1.9, k: .3, sun: [.35, .45, .7], el: 38 }, sea: .16, fog: .0016, fogH: 50, fogTint: [.8, .9, 1.1], expo: 1.7, lift: [0, .004, .02], gain: [1, 1, 1.02], sat: 1.05, con: .3, shaft: 0, lamp: 1, glow: .7, wake: .15, speed: 1 },
  hold:  { where: 'hold', sky: 'storm', L: { az: 0, k: .3, sun: [0, 0, 0] }, sea: 0, fog: .010, fogH: 900, fogTint: [.030, .017, .009], expo: 1.0, lift: [.012, .004, .0], gain: [1.05, 1, .93], sat: 1.05, con: .3, shaft: 0, lamp: 1, glow: 3.2, wake: 0, speed: 0 },
  storm: { where: 'sea', sky: 'storm', L: { az: -2.3, k: .26, sun: [.5, .62, .8], el: 30, tint: [.8, .95, 1.1] }, sea: 1.9, fog: .0062, fogH: 55, fogTint: [.8, .95, 1.1], expo: 1.5, lift: [0, .005, .02], gain: [.96, 1, 1.05], sat: .82, con: .42, shaft: 0, lamp: 1, glow: 2.4, wake: 1, speed: 4, rain: 1 },
  fleet: { where: 'sea', sky: 'dawn', L: { az: .55, k: .62, sun: [7.5, 4.0, 1.9], el: 9, tint: [1.12, .96, .86] }, sea: .42, fog: .0009, fogH: 80, fogTint: [1.1, 1, .95], expo: 1.05, lift: [.0, .004, .012], gain: [1.04, 1, .98], sat: 1.05, con: .3, shaft: .12, lamp: 1, glow: 1.6, wake: 1, speed: 6, far: 1 },
  armada: { where: 'sea', sky: 'dawn', L: { az: .55, k: .62, sun: [7.5, 4.0, 1.9], el: 9, tint: [1.12, .96, .86] }, sea: .42, fog: .00030, fogH: 120, fogTint: [1.1, 1, .95], expo: 1.05, lift: [.0, .004, .012], gain: [1.04, 1, .98], sat: 1.05, con: .3, shaft: .12, lamp: 1, glow: 1.6, wake: 1, speed: 6, far: 1, many: 1 },
  land:  { where: 'sea', sky: 'dusk', L: { az: .10, k: .36, sun: [6.2, 3.3, 1.7], el: 4 }, sea: .24, fog: .00042, fogH: 90, fogTint: [1.05, .95, .95], expo: 1.05, lift: [0, .004, .01], gain: [1.04, 1, 1], sat: 1.05, con: .3, shaft: .34, lamp: .8, glow: 1.8, wake: .5, speed: 3, ridge: 1, birds: 1 },
};
export const WHO = ['hero', 'quay', 'hull', 'cut', 'hold', 'storm', 'fleet', 'armada', 'land', 'land'];
const K = (t, p, l, f, o = {}) => ({ t, p, l, f, s: [0, 0], peel: 0, drop: 0, aper: 0, foc: 0, ...o });
export const KEYS = [
  K(0, [128, 6, 80], [10, 13, 0], 31, { s: [.17, -.02] }), K(.45, [106, 4.5, 78], [10, 13, 0], 32, { s: [.17, -.02] }), K(.8, [92, 9, 70], [8, 14, 0], 34, { s: [.1, 0] }),
  K(.8001, [28, 5.0, 60], [-6, 6.6, 36], 25, { s: [.02, .10] }), K(1, [23, 3.6, 55], [-6, 6.2, 34], 26, { s: [.02, .10] }), K(1.45, [14, 3.2, 48], [-6, 6.4, 31], 30, { s: [.02, .10] }), K(1.8, [8, 4.6, 41], [-7, 7.5, 25], 33, {}),
  K(1.8001, [88, 4, 30], [30, 7, 8], 40, { s: [-.1, 0] }), K(2, [78, 3.6, 27], [22, 7, 9], 42, { s: [-.1, 0] }), K(2.45, [34, 5.6, 27], [-14, 8, 10], 44, { s: [-.08, 0] }), K(2.8, [8, 9, 46], [-14, 9, 6], 40, {}),
  K(2.8001, [34, 12, 92], [0, 9, 4], 36, { drop: 1.5, s: [0, .10] }), K(3, [26, 11, 88], [0, 7, 4], 36, { drop: 4, peel: .18, s: [0, .13] }), K(3.45, [-5, 8, 60], [-2, 6.4, 4], 38, { drop: 5.6, peel: 1, s: [0, .15] }), K(3.8, [-9, 8.6, 32], [-9, 8, 0], 36, { drop: 5.6, peel: 1 }),
  K(3.8001, [-27, 2.0, 1.2], [0, 2.1, -1.0], 52, { aper: .5, foc: 9 }), K(4, [-24, 1.9, 2.2], [-6, 2.2, -4.2], 52, { aper: .4, foc: 10 }), K(4.45, [-13, 1.75, 2.0], [2, 2.3, -5.6], 50, { aper: .4, foc: 9 }), K(4.8, [-7, 1.8, 1.2], [8, 2.3, -5], 48, { aper: .4, foc: 9 }),
  K(4.8001, [126, 5, -52], [18, 12, 0], 34, { s: [-.1, 0] }), K(5, [132, 5, -62], [22, 13, 0], 35, { s: [-.08, -.05] }), K(5.45, [108, 6, -72], [14, 14, 0], 37, { s: [-.08, -.05] }), K(5.8, [80, 8, -60], [6, 14, 0], 37, {}),
  K(5.8001, [-330, 118, 210], [120, 0, -40], 40, { s: [0, .05] }), K(6, [-310, 108, 205], [130, 0, -50], 38, { s: [0, .15] }), K(6.45, [-235, 70, 190], [170, 0, -70], 38, { s: [0, .15] }), K(6.8, [-190, 60, 150], [170, 4, -60], 40, {}),
  K(6.8001, [-240, 74, 200], [170, 0, -60], 38, { s: [0, .15] }), K(7, [-300, 100, 250], [220, 0, -70], 39, { s: [0, .10] }), K(7.45, [-760, 430, 620], [620, 0, -150], 42, { s: [0, .04] }), K(7.8, [-840, 500, 660], [700, 0, -170], 43, { s: [0, .03] }),
  K(7.8001, [-150, 9, 46], [60, 17, 4], 34, { s: [.19, 0] }), K(8, [-142, 8.6, 46], [60, 17, 4], 34, { s: [.19, 0] }), K(8.45, [-118, 9.5, 50], [60, 16, 2], 35, { s: [.19, 0] }),
  K(9, [-250, 26, 96], [140, 30, -10], 32, { s: [.24, .04] }),
];
const L = (a, b, u) => a+(b-a)*u, L3 = (a, b, u) => a.map((x, i) => L(x, b[i], u));
export function sample(t) {
  let i = 0; while (i < KEYS.length-2 && t >= KEYS[i+1].t) i++; const a = KEYS[i], b = KEYS[i+1]; let u = Math.min(1, Math.max(0, (t-a.t)/(b.t-a.t))); const hold = Math.abs(a.t%1) < 1e-6; u = hold ? u : u*u*(3-2*u)*.6+u*.4;
  const n = Math.min(9, Math.floor(t+.2-1e-6)), cut = t-Math.floor(t), edge = Math.floor(t) < 8 ? .8 : 2; const fade = Math.min(1, Math.abs(cut-edge)/.075);
  return { p: L3(a.p, b.p, u), l: L3(a.l, b.l, u), f: L(a.f, b.f, u), s: L3(a.s, b.s, u), peel: L(a.peel, b.peel, u), drop: L(a.drop, b.drop, u), aper: L(a.aper, b.aper, u), foc: L(a.foc, b.foc, u), set: WHO[Math.max(0, n)], fade: t < .5 && cut < .5 ? 1 : fade };
}
