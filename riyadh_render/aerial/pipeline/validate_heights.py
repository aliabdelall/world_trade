"""Validate 3D-GloBFP heights against OSM height tags (the only ground truth we have) and report coverage."""
import pickle, sys, numpy as np
from shapely.strtree import STRtree
G = pickle.load(open(sys.argv[1], "rb")); D = pickle.load(open(sys.argv[2], "rb"))
polys = [g[0] for g in G]; H = np.array([g[1] for g in G]); tree = STRtree(polys)
def match(poly):
    """height of the 3D-GloBFP footprint with the largest overlap (>=30% of the OSM footprint)"""
    best, bh = 0, None
    for i in tree.query(poly):
        a = polys[i].intersection(poly).area
        if a > best: best, bh = a, H[i]
    return bh if best >= 0.3 * poly.area else None
B = D["buildings"]
cov = {}
pairs = []
for b in B:
    h = match(b["poly"]); b["gh"] = h
    cov.setdefault(b["src"], [0, 0]); cov[b["src"]][0] += 1; cov[b["src"]][1] += h is not None
    if b["src"] == "osm" and h is not None: pairs.append((b["h"], h, b.get("name") or ""))
print("coverage by provenance:", {k: f"{v[1]}/{v[0]} ({100*v[1]/v[0]:.0f}%)" for k, v in cov.items()})
p = np.array([(a, c) for a, c, _ in pairs])
if len(p):
    err = p[:, 1] - p[:, 0]
    print(f"n={len(p)} OSM-tagged with 3D-GloBFP match | MAE={np.abs(err).mean():.1f} m  bias={err.mean():+.1f} m  "
          f"Pearson r={np.corrcoef(p[:,0],p[:,1])[0,1]:.2f}  Spearman={np.corrcoef(p[:,0].argsort().argsort(),p[:,1].argsort().argsort())[0,1]:.2f}")
    for lo, hi in ((0, 20), (20, 50), (50, 100), (100, 400)):
        m = (p[:, 0] >= lo) & (p[:, 0] < hi)
        if m.any(): print(f"  OSM {lo:>3}-{hi:<3} m: n={m.sum():3d} median OSM={np.median(p[m,0]):6.1f}  median GloBFP={np.median(p[m,1]):6.1f}  median ratio={np.median(p[m,1]/p[m,0]):.2f}")
    for a, c, n in sorted(pairs, key=lambda t: -t[0])[:8]: print(f"   {n[:28]:28s} OSM {a:6.1f}  GloBFP {c:6.1f}")
pickle.dump({b["id"]: b["gh"] for b in B}, open(sys.argv[3], "wb"))
