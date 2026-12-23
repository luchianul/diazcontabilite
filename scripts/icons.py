"""Draws the Diaz Comptabilité icon (a "D" with chart bars inside) without any source image.
   python3 scripts/icons.py            -> build/icon.png (Windows)
   python3 scripts/icons.py --android  -> also the Android launcher icons (after `cap add android`)
"""
import os, sys
from PIL import Image, ImageDraw

NAVY, WHITE, TEAL = (18, 48, 77, 255), (255, 255, 255, 255), (62, 198, 160, 255)
ROOT = os.path.join(os.path.dirname(__file__), "..")


def logo(size, bg=True, scale=1.0):
    S = 4 * size  # draw big, shrink for smooth edges
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if bg:
        d.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.22), fill=NAVY)
    u = S * scale / 100  # the drawing is made on a 100 x 100 grid around the middle
    P = lambda x, y: (S / 2 + (x - 50) * u, S / 2 + (y - 50) * u)

    def dshape(x0, y0, x1, y1, r, fill):  # square on the left, round on the right
        a, b = P(x0, y0), P(x1, y1)
        d.rounded_rectangle([*a, *b], radius=r * u, fill=fill, corners=(False, True, True, False))

    mask = Image.new("L", (S, S), 0)
    dshape(23, 20, 80, 80, 30, WHITE)
    # the opening of the D is cut out, so the background shows through
    m = ImageDraw.Draw(mask)
    m.rounded_rectangle([*P(33, 30), *P(70, 70)], radius=20 * u, fill=255, corners=(False, True, True, False))
    im.paste(NAVY if bg else (0, 0, 0, 0), (0, 0), mask)
    for x, top in ((37.5, 56), (46.5, 48), (55.5, 39)):
        d.rectangle([*P(x, top), *P(x + 6, 65)], fill=TEAL)
    return im.resize((size, size), Image.LANCZOS)


os.makedirs(os.path.join(ROOT, "build"), exist_ok=True)
logo(512).save(os.path.join(ROOT, "build", "icon.png"))
print("build/icon.png")

if "--android" in sys.argv:
    res = os.path.join(ROOT, "android", "app", "src", "main", "res")
    dens = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}
    for name, k in dens.items():
        folder = os.path.join(res, "mipmap-" + name)
        os.makedirs(folder, exist_ok=True)
        icon = logo(int(48 * k))
        icon.save(os.path.join(folder, "ic_launcher.png"))
        icon.save(os.path.join(folder, "ic_launcher_round.png"))
        # adaptive icon foreground: 108dp canvas, art inside the 66dp safe zone
        logo(int(108 * k), bg=False, scale=0.72).save(os.path.join(folder, "ic_launcher_foreground.png"))
    with open(os.path.join(res, "values", "ic_launcher_background.xml"), "w") as f:
        f.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#12304D</color>\n</resources>\n')
    print("android icons")
