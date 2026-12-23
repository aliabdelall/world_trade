// Shots are plain numbers in Blender metres. track(): a monotone cubic through keys; lerp(): one intro beat
const flat = (o, base) => { const f = { ...base, ...o }; f.foc = f.foc || f.t; for (const n of ['p', 't', 'foc']) { [f[n+'x'], f[n+'y'], f[n+'z']] = f[n]; delete f[n]; } return f; };
export function track(keys, base) {
  const Q = keys.map(([t, o]) => ({ ...flat(o, base), time: t })), K = Object.keys(Q[0]).filter(k => k !== 'time'), n = Q.length;
  const TAN = K.map(k => { const d = [], m = []; for (let i = 0; i < n-1; i++) d.push((Q[i+1][k]-Q[i][k])/(Q[i+1].time-Q[i].time)); m[0] = m[n-1] = 0; for (let i = 1; i < n-1; i++) { const a = Q[i].time-Q[i-1].time, b = Q[i+1].time-Q[i].time; m[i] = d[i-1]*d[i] <= 0 ? 0 : 3*(a+b)/((2*b+a)/d[i-1]+(b+2*a)/d[i]); } return m; });
  return t => { t = Math.min(Math.max(t, 0), Q[n-1].time); let i = 0; while (i < n-2 && t > Q[i+1].time) i++; const a = Q[i], b = Q[i+1], h = b.time-a.time, u = (t-a.time)/h, u2 = u*u, u3 = u2*u, o = {}; K.forEach((k, q) => { o[k] = a[k]*(2*u3-3*u2+1)+b[k]*(3*u2-2*u3)+h*(TAN[q][i]*(u3-2*u2+u)+TAN[q][i+1]*(u3-u2)); }); return o; };
}
// beats: [{ d, a, b, line, ease, black, flash, hit }]. b inherits from a
export function film(beats, base) {
  let t = 0; const B = beats.map(q => { const a = flat({ ...q.a }, base), b = flat({ ...q.a, foc: undefined, ...(q.a.foc && !q.b?.t ? { foc: q.a.foc } : {}), ...q.b }, base), r = { ...q, a, b, at: t }; t += q.d; return r; });
  return { total: t, beats: B, at(time) { let i = B.length-1; while (i > 0 && time < B[i].at) i--; const q = B[i], u = Math.min(1, (time-q.at)/q.d), e = q.ease === 'in' ? u*u : q.ease === 'out' ? 1-(1-u)*(1-u) : q.ease === 'smooth' ? u*u*(3-2*u) : u, o = {}; for (const k in q.a) o[k] = q.a[k]+(q.b[k]-q.a[k])*e; return { s: o, i, u, left: q.at+q.d-time, into: time-q.at, q }; } };
}
