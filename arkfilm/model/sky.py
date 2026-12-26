"""Poly Haven .hdr -> log-encoded JPEG strips (90 deg up to 6 deg below the horizon) and the sun's direction. x = (2^(8.91 y)-1)/8"""
import numpy as np, json, subprocess, sys
from PIL import Image
def rgbe(p):
    f = open(p, 'rb'); 
    while f.readline().strip(): pass
    _, h, _, w = f.readline().split(); h, w = int(h), int(w); d = np.frombuffer(f.read(), np.uint8); out = np.empty((h, w, 4), np.uint8); i = 0
    for y in range(h):
        i += 4
        for c in range(4):
            x = 0
            while x < w:
                n = int(d[i])
                if n > 128: out[y, x:x+n-128, c] = d[i+1]; x += n-128; i += 2
                else: out[y, x:x+n, c] = d[i+1:i+1+n]; x += n; i += n+1
    e = out[..., 3].astype(np.int32); return out[..., :3].astype(np.float32)*np.where(e > 0, np.exp2(e-136.), 0)[..., None]
S, O = '/root/bt/arkfilm/sky/', '../web/public/a/'
def one(a):
    n, f = a; x = rgbe(S+f+'_4k.hdr'); h, w, _ = x.shape; cut = round(h*96/180); L = x @ [.21, .72, .07]; sky = L[:h//2]; k = 24; m = sky[:h//2//k*k, :w//k*k].reshape(h//2//k, k, w//k, k).mean((1, 3)); j, i = np.unravel_index(m.argmax(), m.shape); th = (j+.5)*k/h*np.pi; u = (i+.5)*k/w
    y = np.log2(1+np.clip(x[:cut], 0, 60)*8)/8.91; im = Image.fromarray((y*255+np.random.default_rng(1).random(y.shape)).clip(0, 255).astype(np.uint8)); im.resize((4096, 1088), 3).save(O+f'sky_{n}.jpg', quality=86, subsampling=0); im.resize((2048, 544), 3).save(O+f'sky_{n}_s.jpg', quality=88, subsampling=0)
    b = x[h//2-40:h//2].mean((0, 1)); return n, dict(u=round(float(u), 4), el=round(90-float(np.degrees(th)), 2), mean=[round(float(v), 3) for v in x[:h//2].mean((0, 1))], horizon=[round(float(v), 3) for v in b], peak=round(float(m.max()), 2))
from concurrent.futures import ProcessPoolExecutor as P
with P(3) as p: r = dict(p.map(one, dict(dusk='belfast_sunset_puresky', gold='kloppenheim_06_puresky', storm='kloppenheim_07_puresky', dawn='evening_road_01_puresky').items()))
json.dump(r, open('../web/src/skies.json', 'w'), indent=1); print(r)
