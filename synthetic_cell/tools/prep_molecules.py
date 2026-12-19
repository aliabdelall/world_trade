"""Fetch real structures for the SpudCell molecule set and reduce them for the web viewer.

For each molecule: Cα (protein) and P (nucleic acid) trace in nm, centred, plus a k-means bead model
(4-80 beads) used for instanced rendering in the mesoscale views.
Sources: RCSB PDB (CC0 1.0) and AlphaFold DB v6 (CC-BY 4.0).
Usage: python3 prep_molecules.py <raw_dir> <out_json>
"""
import json, os, sys, urllib.request
import numpy as np

RAW, OUT = sys.argv[1], sys.argv[2]
# id, source, chains (None = all chains in the first model), what the entry represents
MOLS = [
    ("ribosome", "pdb:7K00", None, "E. coli 70S ribosome"),
    ("trna", "pdb:1EHZ", None, "tRNA-Phe (yeast; canonical tRNA fold)"),
    ("eftu", "pdb:1EFC", ["A"], "EF-Tu (E. coli)"),
    ("efts", "pdb:1EFU", ["B"], "EF-Ts from the EF-Tu·EF-Ts complex (E. coli)"),
    ("efg", "af:P0A6M8", None, "EF-G (E. coli, AlphaFold model)"),
    ("if1", "pdb:1AH9", None, "IF1 (E. coli, NMR model 1)"),
    ("if2", "af:P0A705", None, "IF2 (E. coli, AlphaFold model)"),
    ("if3", "af:P0A707", None, "IF3 (E. coli, AlphaFold model)"),
    ("rf1", "af:P0A7I0", None, "RF1 (E. coli, AlphaFold model)"),
    ("rf2", "pdb:1GQE", ["A"], "RF2 (E. coli)"),
    ("rf3", "pdb:2H5E", ["A"], "RF3 (E. coli)"),
    ("rrf", "pdb:1EK8", ["A"], "RRF (E. coli)"),
    ("mtf", "pdb:1FMT", ["A"], "Methionyl-tRNA formyltransferase (E. coli)"),
    ("metrs", "pdb:1QQT", ["A"], "MetRS (E. coli), representative synthetase"),
    ("asprs", "pdb:1L0W", ["A", "B"], "AspRS dimer, representative synthetase"),
    ("t7rnap", "pdb:1MSW", ["D"], "T7 RNA polymerase (elongation complex, protein only)"),
    ("phi29", "pdb:2PYJ", ["A"], "Phi29 DNA polymerase (protein only)"),
    ("ahl", "pdb:7AHL", None, "α-hemolysin heptamer pore (S. aureus)"),
    ("gfp", "pdb:2B3P", ["A"], "Superfolder GFP"),
    ("ck", "pdb:2CRK", ["A"], "Creatine kinase"),
    ("myk", "pdb:4AKE", ["A"], "Adenylate kinase (myokinase, E. coli)"),
    ("ndk", "pdb:2HUR", None, "Nucleoside-diphosphate kinase (E. coli)"),
    ("ppase", "pdb:2AU7", ["A"], "Inorganic pyrophosphatase (E. coli)"),
]

def fetch(src):
    kind, acc = src.split(":")
    path = os.path.join(RAW, acc + ".cif")
    if not os.path.exists(path):
        url = (f"https://files.rcsb.org/download/{acc}.cif" if kind == "pdb"
               else f"https://alphafold.ebi.ac.uk/files/AF-{acc}-F1-model_v6.cif")
        urllib.request.urlretrieve(url, path)
    return path

def atoms(path, chains):
    """Minimal mmCIF atom_site reader: returns [(x,y,z,kind,chain)] for CA and P atoms of model 1."""
    cols, rows, in_loop = [], [], False
    with open(path) as f:
        for line in f:
            if line.startswith("_atom_site."):
                cols.append(line.split(".", 1)[1].strip()); in_loop = True; continue
            if in_loop and cols and (line.startswith("ATOM") or line.startswith("HETATM")):
                rows.append(line.split())
            elif in_loop and cols and rows and (line.startswith("#") or line.startswith("loop_")):
                break
    ix = {c: i for i, c in enumerate(cols)}
    out = []
    for r in rows:
        if r[0] != "ATOM": continue
        if "pdbx_PDB_model_num" in ix and r[ix["pdbx_PDB_model_num"]] != "1": continue
        name = r[ix["label_atom_id"]].strip('"')
        ch = r[ix.get("auth_asym_id", ix["label_asym_id"])]
        if chains and ch not in chains: continue
        if name == "CA": k = 0
        elif name == "P": k = 1
        else: continue
        alt = r[ix["label_alt_id"]] if "label_alt_id" in ix else "."
        if alt not in (".", "?", "A"): continue
        out.append((float(r[ix["Cartn_x"]]), float(r[ix["Cartn_y"]]), float(r[ix["Cartn_z"]]), k, ch))
    return out

def kmeans(X, k, it=25, seed=0):
    rng = np.random.default_rng(seed)
    C = X[rng.choice(len(X), k, replace=False)]
    for _ in range(it):
        lab = ((X[:, None] - C[None]) ** 2).sum(-1).argmin(1)
        for j in range(k):
            m = lab == j
            if m.any(): C[j] = X[m].mean(0)
    lab = ((X[:, None] - C[None]) ** 2).sum(-1).argmin(1)
    return C, lab

res = {}
for mid, src, chains, desc in MOLS:
    a = atoms(fetch(src), chains)
    X = np.array([p[:3] for p in a]) / 10.0          # Å -> nm
    kinds = np.array([p[3] for p in a])
    chs = sorted(set(p[4] for p in a)); cidx = np.array([chs.index(p[4]) for p in a])
    X -= X.mean(0)
    # orient: principal axes, longest along y
    w, v = np.linalg.eigh(np.cov(X.T)); X = X @ v[:, [1, 2, 0]]
    nprot, nnuc = int((kinds == 0).sum()), int((kinds == 1).sum())
    mass_kda = (nprot * 110 + nnuc * 330) / 1000      # residue-count estimate
    k = int(np.clip(round(len(X) / 14), 4, 90))
    C, lab = kmeans(X, k)
    beads = []
    for j in range(k):
        m = lab == j
        if not m.any(): continue
        r = np.sqrt(((X[m] - C[j]) ** 2).sum(1).mean()) + 0.32
        beads.append([round(float(c), 2) for c in C[j]] + [round(float(r), 2), int(round(kinds[m].mean()))])
    step = max(1, len(X) // 12000)
    trace = [[round(float(c), 2) for c in X[i]] + [int(kinds[i]), int(cidx[i])] for i in range(0, len(X), step)]
    ext = (X.max(0) - X.min(0))
    res[mid] = dict(src=src, desc=desc, residues=nprot, nucleotides=nnuc, mass_kda=round(mass_kda, 1),
                    size_nm=[round(float(e), 1) for e in ext], chains=len(chs), beads=beads, trace=trace, trace_step=step)
    print(f"{mid:8s} {src:12s} CA={nprot:6d} P={nnuc:5d} chains={len(chs):3d} mass~{mass_kda:8.1f} kDa "
          f"size={np.round(ext,1)} nm beads={len(beads)} trace={len(trace)}")
json.dump(res, open(OUT, "w"), separators=(",", ":"))
print("wrote", OUT, os.path.getsize(OUT))
