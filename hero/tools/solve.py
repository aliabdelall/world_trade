import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
"""Solve for identity-shape coefficients giving a heroic physique.
Measurements are near-linear in the coefficients for small |c|, so build the Jacobian
from the per-vector deltas and solve a ridge-regularised least squares, then verify
non-linearly by re-measuring the actual solved mesh."""
import numpy as np, json
from anthro import BASE, SV, measure, KEYS

d=json.load(open("anthro.json")); base=d["base"]; dl=d["delta"]
USE=["shoulder_br","chest_br","chest_dp","waist_br","waist_dp","hip_br","uparm_g","forearm_g","thigh_g","calf_g"]
W   =np.array([3.0,       2.0,       1.5,       4.0,       5.0,      1.5,     2.5,      1.5,       2.0,     1.5])
# Target change in cm from the MHR average male. waist_dp carries the largest weight:
# the first solve left it unconstrained and the figure gained a belly (+5.7 cm).
T=np.array([ +5.0,      +4.0,      +2.0,      -3.0,      -3.0,     -2.0,    +5.0,     +2.5,      +4.0,    +2.5])
J=np.array([[dl[str(i)][k] for k in USE] for i in range(len(SV))]).T   # (m, 117)

print(f"Jacobian {J.shape}, condition {np.linalg.cond(J):.1f}")
print("\n lambda   |c|_2   max|c|   " + "".join(f"{k[:9]:>10s}" for k in USE))
best=None
for lam in [0.05,0.1,0.2,0.5,1.0,2.0,5.0]:
    A=np.vstack([W[:,None]*J, lam*np.eye(len(SV))])
    b=np.concatenate([W*T, np.zeros(len(SV))])
    c=np.linalg.lstsq(A,b,rcond=None)[0]
    pred=J@c
    print(f" {lam:5.2f}  {np.linalg.norm(c):6.2f}  {np.abs(c).max():6.2f}   "
          +"".join(f"{p:+10.2f}" for p in pred))
    if np.abs(c).max()<=3.0 and best is None: best=(lam,c)
print("\ntarget                        "+"".join(f"{t:+10.2f}" for t in T))
lam,c=best
print(f"\nchosen lambda={lam}  (first with max|c| <= 3.0, i.e. within ~3 sd of the mean human)")
nz=np.argsort(-np.abs(c))[:10]
print("largest coefficients: "+"  ".join(f"#{i}:{c[i]:+.2f}" for i in nz))

V=BASE+np.tensordot(c,SV,axes=1)
got=measure(V); b0=measure(BASE)
print("\nVERIFIED on the actual solved mesh (non-linear check):")
print(f"  {'measure':12s} {'base':>8s} {'hero':>8s} {'delta':>8s} {'target':>8s}")
tg=dict(zip(USE,T))
for k in KEYS:
    if np.isnan(b0[k]): continue
    t=tg.get(k)
    print(f"  {k:12s} {b0[k]:8.2f} {got[k]:8.2f} {got[k]-b0[k]:+8.2f} "
          +(f"{t:+8.2f}" if t is not None else "       -"))
np.save("shape_coeffs.npy",c)
print("\nsaved shape_coeffs.npy")
