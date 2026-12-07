"""Procedural 2048x2048 PBR atlas (4x4 regions of 512 px) for the Riyadh Ultra city: diffuse, normal, ARM.
Region order must match REGION in gen_riyadh.py. Every region tiles seamlessly (periodic noise).
python gen_atlas.py OUTDIR"""
import sys, os, numpy as np
from PIL import Image
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
N = 512; rng = np.random.default_rng(7)

def pnoise(freq, octaves=4, seed=0):
    """periodic value-ish noise via random Fourier phases (tileable)"""
    r = np.random.default_rng(seed); y, x = np.mgrid[0:N, 0:N] / N
    out = np.zeros((N, N)); amp = 1.0; tot = 0
    for o in range(octaves):
        f = freq * 2 ** o
        for _ in range(6):
            kx, ky = r.integers(-f, f + 1, 2)
            if kx == 0 and ky == 0: continue
            out += amp * np.sin(2 * np.pi * (kx * x + ky * y) + r.uniform(0, 2 * np.pi))
            tot += amp
        amp *= 0.55
    return out / max(tot, 1e-9) * 2.2
def grain(s=0.06, seed=1): return np.random.default_rng(seed).normal(0, s, (N, N))
def col(rgb, var, seed):
    v = 1 + var * pnoise(3, 4, seed) + grain(var * 0.6, seed + 99)
    return np.clip(np.array(rgb)[None, None] / 255.0 * v[..., None], 0, 1)
def lines_h(img, every, width, dark):
    y = np.arange(N) % every < width; img[y] *= dark; return img

R = {}
R[0] = col((233, 221, 198), 0.05, 1)                                   # plaster (villas)
st = col((214, 192, 154), 0.07, 2); st = lines_h(st, 64, 2, 0.86)      # limestone with block courses
st[:, (np.arange(N) % 128) < 2] *= 0.9; R[1] = st
R[2] = col((201, 198, 190), 0.06, 3)                                   # concrete
g = col((58, 84, 101), 0.05, 4); g[:, (np.arange(N) % 256) < 6] = 0.25; g[(np.arange(N) % 256) < 6] = 0.25; R[3] = g   # glass + frame
R[4] = col((190, 152, 82), 0.05, 5)                                    # gold glass
R[5] = col((160, 165, 170), 0.04, 6)                                   # aluminium
R[6] = col((190, 182, 166), 0.10, 7)                                   # roof membrane/concrete with stains
R[7] = col((62, 62, 64), 0.08, 8)                                      # asphalt
a = col((60, 60, 62), 0.08, 9); u = np.arange(N)
dash = ((np.arange(N) // 64) % 2 == 0)[:, None] & (abs(u - N // 2) < 5)[None, :]; a[dash] = 0.9   # dashed centre line
a[:, (u < 10) | (u > N - 11)] = 0.85; R[8] = a                          # edge lines
p = col((207, 195, 173), 0.05, 10); p = lines_h(p, 32, 1, 0.85); p[:, (u % 32) < 1] *= 0.85; R[9] = p   # pavers
R[10] = col((216, 192, 150), 0.09, 11)                                 # sand
R[11] = col((106, 136, 62), 0.12, 12)                                  # grass
t = col((128, 98, 66), 0.12, 13); t = lines_h(t, 21, 5, 0.7); R[12] = t    # palm trunk (leaf scars)
f = col((86, 116, 52), 0.10, 14); f[:, (abs(u - N // 2) < 6)] *= 0.7; R[13] = f   # frond with midrib
R[14] = col((236, 236, 232), 0.03, 15)                                 # water tank
R[15] = col((150, 168, 182), 0.04, 16); R[15][:, (u % 128) < 4] = 0.35; R[15][(u % 64) < 3] = 0.4    # KC silver glass grid

# roughness / metal per region, normal-map strength per region
ROUGH = [0.85, 0.8, 0.85, 0.12, 0.2, 0.35, 0.9, 0.9, 0.9, 0.85, 0.95, 0.9, 0.9, 0.7, 0.5, 0.15]
METAL = [0, 0, 0, 0.55, 0.9, 0.85, 0, 0, 0, 0, 0, 0, 0, 0, 0.1, 0.7]
NSTR = [0.6, 1.2, 0.8, 0.05, 0.05, 0.2, 1.0, 1.4, 1.4, 1.0, 1.8, 1.6, 2.5, 1.0, 0.2, 0.05]

D = np.zeros((2048, 2048, 3)); NM = np.zeros((2048, 2048, 3)); ARM = np.zeros((2048, 2048, 3))
for r in range(16):
    cx, cy = r % 4, r // 4; sl = (slice(cy * N, cy * N + N), slice(cx * N, cx * N + N))
    D[sl] = R[r]
    h = R[r].mean(-1) * NSTR[r]
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)); dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0))
    n = np.dstack([-dx * 2, -dy * 2, np.ones_like(h)]); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    NM[sl] = n * 0.5 + 0.5
    ARM[sl] = np.dstack([np.ones_like(h), np.full_like(h, ROUGH[r]) * (1 + 0.08 * pnoise(4, 2, r)), np.full_like(h, METAL[r])])
# the atlas is sampled with v pointing down the image (row 0 = v 0): regions are laid out row-major from the top
for name, img in (("ry_atlas_diff.jpg", D), ("ry_atlas_nor.jpg", NM), ("ry_atlas_arm.jpg", ARM)):
    Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).save(os.path.join(OUT, name), quality=92)
    print("wrote", name)
