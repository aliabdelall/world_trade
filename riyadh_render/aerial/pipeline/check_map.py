"""Pre-flight check map: buildings coloured by height, height provenance, imagery layers, camera footprints, detected trees."""
import json, pickle, sys, math, numpy as np, collections
import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
from matplotlib.collections import PolyCollection
CFG = json.load(open(sys.argv[1])); D = pickle.load(open(sys.argv[2], "rb")); T = pickle.load(open(sys.argv[3], "rb")); OUT = sys.argv[4]
B = D["buildings"]
fig, ax = plt.subplots(1, 2, figsize=(20, 10.5), gridspec_kw=dict(width_ratios=[1.6, 1]))
a = ax[0]; a.set_facecolor("#15171c")
polys = [np.asarray(b["poly"].exterior.coords) for b in B]; H = np.array([b["h"] for b in B])
pc = PolyCollection(polys, array=np.log10(np.clip(H, 3, 400)), cmap="inferno", linewidths=0)
pc.set_clim(np.log10(3), np.log10(400)); a.add_collection(pc)
cb = fig.colorbar(pc, ax=a, fraction=0.03, pad=0.01); ticks = [3, 10, 30, 100, 300]; cb.set_ticks(np.log10(ticks)); cb.set_ticklabels([f"{t} m" for t in ticks])
for kind, col in (("sharp", "#3fd0ff"), ("mid", "#7fff7f")):
    L = [l for l in CFG["imagery"]["layers"] if l["name"] == kind][0]; x0, y0, x1, y1 = L["rect_m"]
    a.plot([x0, x1, x1, x0, x0], [y0, y0, y1, y1, y0], color=col, lw=1.5, label=f"imagery '{kind}' {L['res_m']} m/px")
tx = np.array([p[0] for p in T["sharp"]]); ty = np.array([p[1] for p in T["sharp"]])
a.scatter(tx, ty, s=0.3, c="#4caf50", label=f"trees detected (sharp: {len(tx)})")
for name, c in CFG["cameras"].items():
    loc, tgt = np.array(c["loc"], float), np.array(c["target"], float); d = (tgt - loc)[:2]; d /= np.linalg.norm(d)
    hf = math.atan(18 / c["lens"]); L_ = 9000
    for s in (-1, 1):
        r = np.array([[math.cos(s * hf), -math.sin(s * hf)], [math.sin(s * hf), math.cos(s * hf)]]) @ d
        a.plot([loc[0], loc[0] + r[0] * L_], [loc[1], loc[1] + r[1] * L_], color="white", lw=0.8, ls="--")
    a.plot(*loc[:2], "w^", ms=9); a.annotate(name, loc[:2], color="white", xytext=(6, -12), textcoords="offset points")
a.set_aspect("equal"); x0, y0, x1, y1 = D["bounds"]; a.set_xlim(x0 - 1000, x1 + 1000); a.set_ylim(y0 - 1500, y1 + 500)
a.legend(loc="lower left", fontsize=9, facecolor="#222", labelcolor="white"); a.set_title("Riyadh check map - buildings by height (log), imagery tiers, cameras", fontsize=12)
a.set_xlabel("x east (m from 24.730N 46.685E)"); a.set_ylabel("y north (m)")
# provenance / distribution panel
b = ax[1]; prov = collections.Counter(x["src"] for x in B)
lab = {"osm": "OSM height/levels tag", "rule": "OSM footprint, rule height", "ms_rule": "MS ML footprint, rule height", "kafd_rule": "KAFD tower rule (85-225 m)"}
bins = np.logspace(np.log10(2), np.log10(400), 40)
for k in ("ms_rule", "rule", "kafd_rule", "osm"):
    if k in prov: b.hist([x["h"] for x in B if x["src"] == k], bins=bins, histtype="step", lw=2, label=f"{lab[k]}  n={prov[k]:,} ({100*prov[k]/len(B):.1f}%)")
b.set_xscale("log"); b.set_yscale("log"); b.set_xlabel("height (m)"); b.set_ylabel("buildings"); b.legend(fontsize=9)
b.set_title(f"Height provenance - {len(B):,} buildings; only {100*prov['osm']/len(B):.2f}% measured", fontsize=12)
fig.tight_layout(); fig.savefig(OUT, dpi=110); print("saved", OUT, dict(prov))
