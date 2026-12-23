"""Draws the Diaz Comptabilité icon (a receipt with a check mark) without any source image.
   python3 scripts/icons.py            -> build/icon.png (Windows)
   python3 scripts/icons.py --android  -> also the Android launcher icons (after `cap add android`)
"""
import os, sys
from PIL import Image, ImageDraw

SEA, PINK, WHITE, GREY = (10, 37, 64, 255), (255, 92, 138, 255), (255, 255, 255, 255), (143, 211, 255, 255)
ROOT = os.path.join(os.path.dirname(__file__), "..")


def receipt(size, bg=True, scale=1.0):
    S = 4 * size  # draw big, shrink for smooth edges
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if bg:
        d.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.22), fill=SEA)
    c, w, h = S / 2, S * 0.46 * scale, S * 0.60 * scale
    x0, y0, x1, y1 = c - w / 2, c - h / 2, c + w / 2, c + h / 2
    teeth, tw = 6, w / 6
    pts = [(x0, y0), (x1, y0), (x1, y1)]
    for i in range(teeth):
        xr = x1 - i * tw
        pts += [(xr - tw / 2, y1 - tw * 0.45), (xr - tw, y1)]
    d.polygon(pts, fill=WHITE)
    for i, f in enumerate([0.75, 0.55, 0.65]):
        yy = y0 + h * (0.18 + i * 0.16)
        d.rounded_rectangle([x0 + w * 0.14, yy, x0 + w * (0.14 + f * 0.72), yy + h * 0.06], radius=int(h * 0.03), fill=GREY)
    r = S * 0.17 * scale
    cx, cy = x1 - r * 0.35, y1 - r * 0.55
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=PINK)
    d.line([(cx - r * 0.45, cy + r * 0.02), (cx - r * 0.1, cy + r * 0.38), (cx + r * 0.5, cy - r * 0.35)], fill=WHITE, width=int(r * 0.24), joint="curve")
    return im.resize((size, size), Image.LANCZOS)


os.makedirs(os.path.join(ROOT, "build"), exist_ok=True)
receipt(512).save(os.path.join(ROOT, "build", "icon.png"))
print("build/icon.png")

if "--android" in sys.argv:
    res = os.path.join(ROOT, "android", "app", "src", "main", "res")
    dens = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}
    for name, k in dens.items():
        folder = os.path.join(res, "mipmap-" + name)
        os.makedirs(folder, exist_ok=True)
        icon = receipt(int(48 * k))
        icon.save(os.path.join(folder, "ic_launcher.png"))
        icon.save(os.path.join(folder, "ic_launcher_round.png"))
        # adaptive icon foreground: 108dp canvas, art inside the 66dp safe zone
        receipt(int(108 * k), bg=False, scale=0.62).save(os.path.join(folder, "ic_launcher_foreground.png"))
    with open(os.path.join(res, "values", "ic_launcher_background.xml"), "w") as f:
        f.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0A2540</color>\n</resources>\n')
    print("android icons")
