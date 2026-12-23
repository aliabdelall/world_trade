// Every shot as numbers. Camera in Blender metres (forward -X, up +Z). Values between keys follow a smooth curve through them.
const base = { fov: 36, sx: 0, sy: 0, aper: .25, foc: null, jaw: 24, ripple: 5, iris: 5, retina: .8, a0: 0, a1: 0, a2: 0, a3: 0, a4: 0, yaw: 0, ly: 0, lp: 0, lamp: 1, key: 1, rim: 1, led: 2.4, belly: .5, explode: 0, thrust: .05, grip: 0, floor: -13, sigma: .035, silt: 0, part: 0, water: 1, expo: 1, roll: 0, wreck: 0 };
export const SHOTS = [
  [0.00, { p: [-5.7, -4.75, .85], t: [-.6, 0, .62], fov: 37, sx: .19, key: 1.5, rim: 1.35, jaw: 40, lamp: .7, aper: .12, a0: 2, a1: 13, a2: 20, a3: 17, a4: 3, lp: -4, ly: 4 }],
  [0.45, { p: [-5.3, -4.7, 1.1], t: [-.6, 0, .66], fov: 37, sx: .19, key: 1.5, rim: 1.35, jaw: 32, lamp: .7, aper: .12, a0: 2, a1: 11, a2: 17, a3: 14, a4: 2, lp: -4, ly: 4 }],
  [1.00, { p: [-3.72, -1.75, 2.18], t: [-2.12, 0, 2.5], fov: 33, sx: .13, aper: .8, foc: [-2.2, 0, 2.5], ly: 8, lp: 20, lamp: .20 }],
  [1.42, { p: [-3.55, -1.15, 2.42], t: [-2.15, 0, 2.5], fov: 33, sx: .13, aper: .8, foc: [-2.3, 0, 2.55], ly: 12, lp: 26, a4: -4, lamp: .20 }],
  [2.00, { p: [-5.9, -1.5, .15], t: [-1, 0, .02], fov: 38, sx: -.2, aper: .3, jaw: 138, ripple: 2, iris: 10, retina: .25, lp: 14, lamp: .6 }],
  [2.45, { p: [-5.3, -.7, -.1], t: [-1, 0, .0], fov: 38, sx: -.2, aper: .3, jaw: 14, ripple: 9, iris: 10, retina: .4, lp: 14, lamp: .6, led: 5 }],
  [3.00, { p: [-2.35, -.62, .22], t: [-1.0, 0, .0], fov: 33, sx: .2, aper: 1, foc: [-1.1, -.1, 0], jaw: 12, iris: 26, retina: .6, led: 1.2, lamp: .4, lp: 30 }],
  [3.45, { p: [-1.98, -.26, .10], t: [-1.0, 0, .0], fov: 33, sx: .2, aper: 1, foc: [-1.0, -.1, 0], jaw: 12, iris: 5, retina: .7, led: 1, lamp: .4, lp: 30 }],
  [4.00, { p: [-1.35, -3.15, .95], t: [.05, -.6, .28], fov: 40, sx: -.2, aper: .7, foc: [-.1, -1.0, .4], jaw: 30, lamp: .5, thrust: .1 }],
  [4.45, { p: [.35, -3.0, .85], t: [.75, -.5, .2], fov: 40, sx: -.2, aper: .7, foc: [.8, -1.0, .3], jaw: 30, lamp: .5, thrust: .2 }],
  [5.00, { p: [5.3, -2.5, .75], t: [2.1, -.2, .02], fov: 38, sx: .2, aper: .5, foc: [2.5, -.4, 0], thrust: .35, rim: 1.5 }],
  [5.45, { p: [5.1, -1.35, .35], t: [2.2, -.15, .02], fov: 38, sx: .2, aper: .5, foc: [2.6, -.3, 0], thrust: 1, rim: 1.5 }],
  [6.00, { p: [-8.6, -10.6, 3.0], t: [1.0, 0, .75], fov: 36, sy: -.03, aper: .04, explode: 1, jaw: 20, lamp: .35, belly: 0, key: 1.35, rim: 1.4, sigma: .012 }],
  [6.45, { p: [-3.4, -12.6, 2.5], t: [1.0, 0, .75], fov: 36, sy: -.03, aper: .04, explode: 1, jaw: 20, lamp: .35, belly: 0, key: 1.35, rim: 1.4, sigma: .012 }],
  [7.00, { p: [6.2, -3.9, 2.9], t: [-7, .6, 1.0], fov: 43, sx: -.06, aper: .05, foc: [-6, 0, 1], jaw: 34, a0: 8, a3: 14, lp: 4, lamp: 4.6, key: .5, rim: .9, belly: 1.6, floor: -2.25, sigma: .040, silt: 1, wreck: 1, grip: 1, thrust: .3, water: 1.35, led: 3 }],
  [7.50, { p: [-1.6, -9.0, .2], t: [-6.2, .2, 1.7], fov: 52, sx: 0, aper: .05, foc: [-8, 0, 1], jaw: 34, a0: 10, a3: 12, ly: 7, lp: 8, lamp: 4.6, key: .55, rim: .8, belly: 1.8, floor: -2.25, sigma: .036, silt: 1, wreck: 1, thrust: .15, water: 1.5, led: 3 }],
  [8.00, { p: [-3.6, -13.6, .5], t: [-4.6, .4, .9], fov: 46, sx: 0, sy: .21, aper: .05, foc: [-9, 0, 1], jaw: 34, a0: 10, a3: 12, ly: 3, lp: 13, lamp: 4.6, key: .6, rim: .8, belly: 1.8, floor: -2.25, sigma: .03, silt: 1, wreck: 1, thrust: .1, water: 1.5, led: 3, expo: 1 }],
].map(([t, k]) => { const o = { ...base, ...k }; o.foc ||= o.t; const f = { time: t }; for (const n of ['p', 't', 'foc']) { [f[n+'x'], f[n+'y'], f[n+'z']] = o[n]; delete o[n]; } return Object.assign(f, o); });
const K = Object.keys(SHOTS[0]).filter(k => k !== 'time');
// monotone cubic through the keys (Fritsch-Carlson): eases into holds, never overshoots
const TAN = K.map(k => { const n = SHOTS.length, d = [], m = []; for (let i = 0; i < n-1; i++) d.push((SHOTS[i+1][k]-SHOTS[i][k])/(SHOTS[i+1].time-SHOTS[i].time)); m[0] = 0; m[n-1] = 0; for (let i = 1; i < n-1; i++) { const h0 = SHOTS[i].time-SHOTS[i-1].time, h1 = SHOTS[i+1].time-SHOTS[i].time; m[i] = d[i-1]*d[i] <= 0 ? 0 : 3*(h0+h1)/((2*h1+h0)/d[i-1]+(h1+2*h0)/d[i]); } return m; });
export function sample(t) {
  const n = SHOTS.length; t = Math.min(Math.max(t, 0), SHOTS[n-1].time); let i = 0; while (i < n-2 && t > SHOTS[i+1].time) i++; const a = SHOTS[i], b = SHOTS[i+1], h = b.time-a.time, u = (t-a.time)/h, u2 = u*u, u3 = u2*u, o = {};
  K.forEach((k, q) => { o[k] = a[k]*(2*u3-3*u2+1)+b[k]*(3*u2-2*u3)+h*(TAN[q][i]*(u3-2*u2+u)+TAN[q][i+1]*(u3-u2)); }); return o;
}
