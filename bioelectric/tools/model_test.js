// Bistable single-cell V_mem model (Cervera/Levin/Mafe family), validated numerically.
// Two voltage-gated conductances with opposite feedback + a leak:
//   g_pol(V): polarizing (K+-like, inward rectifier). Open when hyperpolarized -> drives toward E_K.
//   g_dep(V): depolarizing (Na+-like). Open when depolarized -> drives toward E_Na.
// Each is positive feedback, so the cell has two stable resting states.
const RTF = 25.44;                       // mV at 22 C (8.314*295.15/96485 V)
const nernst = (zi, ci, co) => (RTF / zi) * Math.log(co / ci);
const E_K = nernst(1, 140, 5), E_Na = nernst(1, 12, 145), E_Cl = nernst(-1, 10, 110);
console.log(`E_K=${E_K.toFixed(1)} E_Na=${E_Na.toFixed(1)} E_Cl=${E_Cl.toFixed(1)} mV`);

const P = {
  gKleak: 0.26, gPol: 0.95, Vpol: -42, sPol: 7,   // nS, mV, mV (gKleak: K conductance that stays open when depolarized)
  gDep: 0.20, Vdep: -45, sDep: 8,
  gLeak: 0.045, Eleak: -20,
  C: 12.6,                              // pF  (20 um cell, 1 uF/cm^2)
};
const gPol = (V, p) => p.gKleak + p.gPol / (1 + Math.exp((V - p.Vpol) / p.sPol));
const gDep = (V, p) => p.gDep / (1 + Math.exp((p.Vdep - V) / p.sDep));
// total ionic current (pA) for V in mV, g in nS  (nS*mV = pA)
const I = (V, p) => gPol(V, p) * (V - E_K) + gDep(V, p) * (V - E_Na) + p.gLeak * (V - p.Eleak);

// find roots of I(V)=0 by scanning
function roots(p) {
  const r = [];
  let prev = I(-110, p);
  for (let V = -109.9; V <= 40; V += 0.1) {
    const cur = I(V, p);
    if (prev === 0 || prev * cur < 0) {
      let a = V - 0.1, b = V;
      for (let k = 0; k < 60; k++) { const m = (a + b) / 2; (I(a, p) * I(m, p) <= 0 ? b = m : a = m); }
      const Vr = (a + b) / 2, slope = (I(Vr + 0.05, p) - I(Vr - 0.05, p)) / 0.1;
      r.push({ V: +Vr.toFixed(2), stable: slope > 0 });
    }
    prev = cur;
  }
  return r;
}
console.log("rest states:", roots(P));

// integrate a single cell from several starts
function relax(V0, p, ms = 400, dt = 0.02) { let V = V0; for (let t = 0; t < ms; t += dt) V += -I(V, p) / p.C * dt; return V; }
console.log("from -90:", relax(-90, P).toFixed(1), " from -50:", relax(-50, P).toFixed(1), " from 0:", relax(0, P).toFixed(1));

// time constant near each stable point
for (const r of roots(P).filter(x => x.stable)) {
  const slope = (I(r.V + 0.05, P) - I(r.V - 0.05, P)) / 0.1;  // nS
  console.log(`  tau at ${r.V} mV = ${(P.C / slope).toFixed(1)} ms  (g_tot=${slope.toFixed(3)} nS, R=${(1 / slope).toFixed(2)} GOhm)`);
}

// --- coupled pair: does a gap junction pull two different cells to one state?
function pair(Va, Vb, ggj, ms = 2000, dt = 0.02) {
  for (let t = 0; t < ms; t += dt) {
    const ia = -I(Va, P) + ggj * (Vb - Va), ib = -I(Vb, P) + ggj * (Va - Vb);
    Va += ia / P.C * dt; Vb += ib / P.C * dt;
  }
  return [Va.toFixed(1), Vb.toFixed(1)];
}
for (const g of [0, 0.05, 0.2, 1.0]) console.log(`pair ggj=${g} nS ->`, pair(-85, -15, g));
