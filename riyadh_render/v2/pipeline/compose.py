"""Label final renders and build A/B comparison images.  python compose.py <final_dir>"""
import re, sys, os
from PIL import Image, ImageDraw, ImageFont

F = sys.argv[1]
times = {}
for line in open(os.path.join(F, "times.log")):
    m = re.match(r"(\w+) RENDER_TIME (\w+) ([\d.]+)", line)
    if m: times[(m.group(2), m.group(1))] = float(m.group(3))
BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
REG = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

def label(img, title, sub, corner="bl"):
    d = ImageDraw.Draw(img, "RGBA"); W, H = img.size
    ft, fs = ImageFont.truetype(BOLD, int(H * 0.034)), ImageFont.truetype(REG, int(H * 0.022))
    tw = max(d.textlength(title, font=ft), d.textlength(sub, font=fs)); pad = int(H * 0.018)
    bh = int(H * 0.034) + int(H * 0.022) + 3 * pad
    x0, y0 = pad, H - bh - pad
    d.rounded_rectangle([x0, y0, x0 + tw + 2 * pad, y0 + bh], radius=pad, fill=(0, 0, 0, 150))
    d.text((x0 + pad, y0 + pad), title, font=ft, fill=(255, 255, 255, 255))
    d.text((x0 + pad, y0 + 2 * pad + int(H * 0.034)), sub, font=fs, fill=(230, 230, 230, 255))
    return img

CAPS = {
    "kafd_golden": ("KAFD from the south-east", "OSM footprints + PIF Tower hero model, morning light"),
    "kafd_close": ("KAFD tower cluster", "faceted PIF Tower, curtain-wall shaders, skywalks"),
    "glass_canyon": ("Glass canyon", "towers mirroring towers: 8 glossy bounces"),
    "godrays": ("Dust & sun shafts", "true scattering volume, every tower casts a volumetric shadow"),
    "night_trails": ("Olaya at night, 1.5 s exposure", "15k street lamps, 53k moving cars, lit windows - all real emitters"),
    "ksp_golden": ("King Salman Park toward Olaya", "procedural landscape: 70k trees, lakes, xeriscape"),
    "olaya_dusk": ("Kingdom Centre & Olaya, blue hour", "HDRI sky + physically lit city"),
}
os.makedirs(os.path.join(F, "labeled"), exist_ok=True)
for shot, (t, s) in CAPS.items():
    p = os.path.join(F, f"{shot}_full.png")
    if not os.path.exists(p): continue
    tm = times.get((shot, "full"))
    img = label(Image.open(p).convert("RGB"), t, s + (f"  |  {tm/60:.1f} min on 4 CPU cores" if tm else ""))
    img.save(os.path.join(F, "labeled", f"{shot}.jpg"), quality=92)

for shot in ("kafd_close", "glass_canyon"):
    a, b = os.path.join(F, f"{shot}_raster.png"), os.path.join(F, f"{shot}_full.png")
    if not (os.path.exists(a) and os.path.exists(b)): continue
    A = label(Image.open(a).convert("RGB"), "Real-time style: direct sun + sky only",
              f"no inter-reflection, no bounce light  |  {times.get((shot, 'raster'), 0)/60:.1f} min")
    B = label(Image.open(b).convert("RGB"), "Path traced (Cycles): full light transport",
              f"multi-bounce GI + reflections of the city  |  {times.get((shot, 'full'), 0)/60:.1f} min")
    W, H = A.size; out = Image.new("RGB", (W * 2 + 12, H), (20, 20, 20)); out.paste(A, (0, 0)); out.paste(B, (W + 12, 0))
    out.resize((out.width // 2, out.height // 2), Image.LANCZOS).save(os.path.join(F, "labeled", f"AB_{shot}.jpg"), quality=92)
print(sorted(os.listdir(os.path.join(F, "labeled"))), times)
