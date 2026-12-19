// Validated bistable V_mem model for a gap-junction-coupled cell sheet.
// Form follows Cervera/Pai/Levin/Mafe: two voltage-gated conductances with opposite
// feedback give each cell two stable resting potentials; gap junctions couple neighbours.
// Parameters were fitted (tools/scan2.js) so that:
//   - the stable states are -71.2 mV (polarized) and -20.4 mV (depolarized), the values
//     reported for quiescent/differentiated vs proliferative/depolarized non-neural cells
//   - the unstable threshold sits at -46.1 mV
//   - the Maxwell integral between the stable states is ~0, so a domain wall is stationary
//     and mixed patterns persist instead of one state sweeping the sheet
export const RTF = 25.44;                                  // mV, 22 C
export const nernst = (z, cIn, cOut) => (RTF / z) * Math.log(cOut / cIn);
export const ION = { K: { z: 1, cIn: 140, cOut: 5 }, Na: { z: 1, cIn: 12, cOut: 145 }, Cl: { z: -1, cIn: 10, cOut: 110 } };
export const E = { K: nernst(1, 140, 5), Na: nernst(1, 12, 145), Cl: nernst(-1, 10, 110) };  // -84.8, +63.4, -61.0

export const BASE = {
  gKleak: 0.15, gPol: 0.30, Vpol: -47, sPol: 2.5,   // nS, mV
  gDep: 0.12, Vdep: -62, sDep: 13,
  gLeak: 0.015, Eleak: -20,
  C: 12.6,                                           // pF: 20 um cell at 1 uF/cm^2
  ggj: 0.25,                                         // nS per cell-cell junction. MEASURED CONSEQUENCE (tools/fb5.mjs):
  //   at 0.25 nS (lambda ~0.7 cells) a locally rewritten domain stays put; at >=1 nS the
  //   depolarization escapes and the whole sheet flips. Pattern stability is set by lambda.
  // Slow transcriptional feedback (HYPOTHESIS, not measured): a cell that stays depolarized
  // raises its depolarizing-channel density and lowers its K channels, and vice versa.
  // Without this the sheet has no slow variable at all: fronts run at ~15 cells/s and any
  // pattern is erased within seconds, so voltage alone cannot hold a memory for days.
  feedback: 0,                                       // 0 = off, 1 = on
  tauExpr: 20000,   // in vivo this is hours; the viz scales it so the user can watch it                                    // ms, time constant of the expression change
  gExpr: 0.02,                                       // nS, how much conductance the feedback can add
};
export const gPol = (V, p) => p.gKleak + p.gPol / (1 + Math.exp((V - p.Vpol) / p.sPol));
export const gDep = (V, p) => p.gDep / (1 + Math.exp((p.Vdep - V) / p.sDep));
export const Iion = (V, p) => gPol(V, p) * (V - E.K) + gDep(V, p) * (V - E.Na) + p.gLeak * (V - p.Eleak);

export function restStates(p) {
  const r = []; let prev = Iion(-110, p);
  for (let V = -109.8; V <= 40; V += 0.2) {
    const c = Iion(V, p);
    if (prev * c < 0) { let a = V - 0.2, b = V; for (let k = 0; k < 50; k++) { const m = (a + b) / 2; (Iion(a, p) * Iion(m, p) <= 0 ? b = m : a = m); } const Vr = (a + b) / 2; r.push({ V: Vr, stable: Iion(Vr + 0.05, p) - Iion(Vr - 0.05, p) > 0 }); }
    prev = c;
  }
  return r;
}

// Sheet: V in mV, per-cell conductance multipliers, per-cell gap-junction factor
export class Sheet {
  constructor(w, h, p = BASE) {
    this.w = w; this.h = h; this.p = { ...p }; this.n = w * h;
    this.V = new Float64Array(this.n).fill(restStates(p).filter(s => s.stable)[0].V);
    this.dK = new Float64Array(this.n);      // added K conductance (nS): Kir/K-leak misexpression
    this.dNa = new Float64Array(this.n);     // added depolarizing conductance (nS)
    this.gjf = new Float64Array(this.n).fill(1);  // gap-junction factor, 0 = fully blocked
    this.s = new Float64Array(this.n);            // slow expression state, 0 = K-rich, 1 = Na-rich
    this.tmp = new Float64Array(this.n);
  }
  step(dtMs, substeps = 4) {
    const { w, h, n, V, dK, dNa, gjf, tmp, p } = this, dt = dtMs / substeps;
    for (let s = 0; s < substeps; s++) {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x, v = V[i];
        const sx = p.feedback ? this.s[i] : 0;
        const gp = gPol(v, p) + dK[i] + (p.feedback ? (1 - sx) * p.gExpr : 0);
        const gd = gDep(v, p) + dNa[i] + (p.feedback ? sx * p.gExpr : 0);
        let I = gp * (v - E.K) + gd * (v - E.Na) + p.gLeak * (v - p.Eleak);
        let c = 0;
        if (x > 0) c += (V[i - 1] - v) * Math.min(gjf[i], gjf[i - 1]);
        if (x < w - 1) c += (V[i + 1] - v) * Math.min(gjf[i], gjf[i + 1]);
        if (y > 0) c += (V[i - w] - v) * Math.min(gjf[i], gjf[i - w]);
        if (y < h - 1) c += (V[i + w] - v) * Math.min(gjf[i], gjf[i + w]);
        tmp[i] = v + (-I + p.ggj * c) / p.C * dt;
      }
      V.set(tmp);
      if (p.feedback) {
        const k = dt / p.tauExpr;
        for (let i = 0; i < n; i++) {
          const target = 1 / (1 + Math.exp(-(V[i] + 46.1) / 4));   // threshold at the unstable state
          this.s[i] += (target - this.s[i]) * k;
        }
      }
    }
  }
  setExpressionToState() { for (let i = 0; i < this.n; i++) this.s[i] = 1 / (1 + Math.exp(-(this.V[i] + 46.1) / 4)); }
}
