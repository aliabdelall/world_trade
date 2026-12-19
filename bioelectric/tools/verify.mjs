import { E, BASE, restStates, Sheet, Iion } from "./bioelectric.js";
const ok = (name, cond, got) => console.log(`${cond ? "PASS" : "FAIL"}  ${name}  ${got}`);
ok("Nernst E_K  (-85 mV expected)", Math.abs(E.K + 84.8) < 1, E.K.toFixed(1));
ok("Nernst E_Na (+63 mV expected)", Math.abs(E.Na - 63.4) < 1, E.Na.toFixed(1));
const rs = restStates(BASE), st = rs.filter(r => r.stable);
ok("two stable states + one threshold", rs.length === 3 && st.length === 2, rs.map(r => `${r.V.toFixed(1)}${r.stable ? "*" : "u"}`).join(" "));
ok("polarized state near -71 mV", Math.abs(st[0].V + 71.2) < 1, st[0].V.toFixed(1));
ok("depolarized state near -20 mV", Math.abs(st[1].V + 20.4) < 1, st[1].V.toFixed(1));
let A = 0, a = st[0].V, b = st[1].V, nI = 4000, hI = (b - a) / nI;
for (let k = 0; k < nI; k++) A += Iion(a + hI * (k + 0.5), BASE) * hI;
ok("Maxwell integral ~ 0 (stationary domain wall)", Math.abs(A) < 0.1, A.toFixed(3));
// pattern memory: impose a hyperpolarized stripe, remove the cause, check it persists
const S = new Sheet(40, 40); S.V.fill(-20.4);
for (let y = 0; y < 40; y++) for (let x = 15; x < 25; x++) S.dK[y * 40 + x] = 0.5;
for (let t = 0; t < 2000; t += 1) S.step(1);
const inOn = S.V[20 * 40 + 20], outOn = S.V[20 * 40 + 5];
S.dK.fill(0);
for (let t = 0; t < 8000; t += 1) S.step(1);
const inOff = S.V[20 * 40 + 20], outOff = S.V[20 * 40 + 5];
ok("stripe hyperpolarizes while channel is expressed", inOn < -70 && outOn > -25, `in ${inOn.toFixed(1)} out ${outOn.toFixed(1)} mV`);
ok("pattern persists 8 s after the channel is removed", inOff < -65 && outOff > -25, `in ${inOff.toFixed(1)} out ${outOff.toFixed(1)} mV`);
// gap-junction blockade decouples neighbours
const S2 = new Sheet(20, 20); S2.V.fill(-20.4); S2.dK[10 * 20 + 10] = 2.0;
for (let t = 0; t < 3000; t++) S2.step(1);
const spread = S2.V.filter(v => v < -45).length;
const S3 = new Sheet(20, 20); S3.V.fill(-20.4); S3.dK[10 * 20 + 10] = 2.0; S3.gjf.fill(0.02);
for (let t = 0; t < 3000; t++) S3.step(1);
const spread2 = S3.V.filter(v => v < -45).length;
ok("one hyperpolarized cell recruits neighbours through gap junctions", spread > spread2, `coupled ${spread} cells vs blocked ${spread2}`);
