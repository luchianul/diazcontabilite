"""Paints the night-theme backgrounds (www/img/bg-<theme>.webp): wide silky light ribbons with a soft glow.
One light map is painted once, then coloured for each theme. Needs: pip install cairocffi opencv-python numpy."""
import cairocffi as cairo, numpy as np, cv2, pathlib
W, H = 1920, 1080
OUT = pathlib.Path(__file__).resolve().parent.parent / "www" / "img"

def bez(p, t):
    (x0,y0,x1,y1,x2,y2,x3,y3) = p; u = 1 - t
    return (u**3*x0 + 3*u*u*t*x1 + 3*u*t*t*x2 + t**3*x3, u**3*y0 + 3*u*u*t*y1 + 3*u*t*t*y2 + t**3*y3)

# each ribbon: edge A, edge B (they cross, so the band twists), strength
R = [
 ((-200, 560, 150, 300, 300, 40, 620, -150), (-200, 180, 250, 330, 380, -40, 900, -150), .95),       # top-left fold
 ((-200, 520, 520, 1000, 1150, 420, 2150, 620), (-200, 860, 560, 520, 1250, 980, 2150, 420), 1.0),   # long band through the middle
 ((1150, 230, 1550, -80, 1950, 140, 2150, 600), (1150, 230, 1500, 140, 1850, -140, 2150, 260), 1.0), # top-right arc
 ((1500, 1200, 1700, 760, 1950, 600, 2150, 520), (1300, 1200, 1650, 980, 1950, 840, 2150, 900), .85),# right, lower
 ((-200, 860, 260, 760, 560, 1000, 820, 1250), (-200, 1100, 300, 880, 480, 1200, 900, 1250), .7),   # bottom-left
 ((600, -150, 1000, 200, 1250, 80, 1600, -150), (700, -150, 950, 40, 1350, 240, 1700, -150), .4),   # faint, behind the top
]

def light_map():
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H); c = cairo.Context(s); c.scale(W/1920, H/1080)
    N = 140
    for A, B, k in R:
        for side in range(2):
            pass
        ts = np.linspace(0, 1, N)
        env = np.sin(np.pi*ts)**0.8                      # fades out at both ends
        # soft fill of the band
        for i in range(N-1):
            a0, a1, b0, b1 = bez(A, ts[i]), bez(A, ts[i+1]), bez(B, ts[i]), bez(B, ts[i+1])
            c.move_to(*a0); c.line_to(*a1); c.line_to(*b1); c.line_to(*b0); c.close_path()
            c.set_source_rgba(1, 1, 1, .11*k*env[i]); c.fill()
        # silky strands between the two edges, brighter near edge A
        for j in range(48):
            u = j/47
            pts = [tuple(np.add(np.multiply(bez(A, t), 1-u), np.multiply(bez(B, t), u))) for t in ts]
            for i in range(N-1):
                c.move_to(*pts[i]); c.line_to(*pts[i+1])
                c.set_source_rgba(1, 1, 1, min(1, (.07 + .38*(1-u)**1.8)*k*env[i]))
                c.set_line_width(.9 if j % 6 else 1.6); c.stroke()
        # the bright lit edge
        pts = [bez(A, t) for t in ts]
        for i in range(N-1):
            c.move_to(*pts[i]); c.line_to(*pts[i+1]); c.set_source_rgba(1, 1, 1, .85*k*env[i]**1.4); c.set_line_width(2.6); c.stroke()
    a = np.ndarray((H, W, 4), np.uint8, s.get_data())[:, :, 3].astype(np.float32) / 255
    glow = cv2.GaussianBlur(a, (0, 0), 45) * 2.2 + cv2.GaussianBlur(a, (0, 0), 12) * 1.0
    return np.clip(a * .9 + glow, 0, 1.6)

def hexrgb(h): h = h.lstrip("#"); return np.array([int(h[i:i+2], 16) for i in (0, 2, 4)], np.float32)

def paint(L, name, bg, warm, dark, mid, hi, amount=1.0):
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    base = np.ones((H, W, 3), np.float32) * hexrgb(bg)
    for cx, cy, r, s in ((0.05, 0.05, .55, .9), (0.95, 0.95, .6, .8), (0.6, 0.45, .5, .5)):   # warm ambient light
        d = np.sqrt(((xx/W - cx)*1.6)**2 + (yy/H - cy)**2) / r
        base += hexrgb(warm) * (np.clip(1 - d, 0, 1)**2 * s)[..., None]
    l = np.clip(L * amount, 0, 1.6)[..., None]
    col = np.where(l < .5, hexrgb(dark) + (hexrgb(mid) - hexrgb(dark)) * (l/.5), hexrgb(mid) + (hexrgb(hi) - hexrgb(mid)) * np.clip((l-.5)/1.1, 0, 1))
    img = base + col * np.clip(l*1.15, 0, 1)
    vig = 1 - .35 * np.clip(np.sqrt(((xx/W - .5)*1.3)**2 + ((yy/H - .5)*1.1)**2) - .25, 0, 1)
    img = np.clip(img * vig[..., None], 0, 255).astype(np.uint8)
    cv2.imwrite(str(OUT / f"bg-{name}.webp"), cv2.cvtColor(img, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_WEBP_QUALITY, 82])

if __name__ == "__main__":
    L = light_map()
    T = {  # bg, warm ambient, dark, mid, highlight
     "night-gold":   ("#0e0f11", "#2a1c0c", "#3a2306", "#c98418", "#ffe2a0"),
     "night-green":  ("#08130c", "#0d2a17", "#062512", "#1fa855", "#c8ffd9"),
     "night-orange": ("#151619", "#2a1508", "#3a1504", "#e2580c", "#ffd0a8"),
     "neon-cyan":    ("#0b1524", "#0a2236", "#04283a", "#18a9c9", "#d0f6ff"),
     "neon-purple":  ("#120c24", "#1f1236", "#1f0b3e", "#8a44e0", "#ecd8ff"),
     "neon-orange":  ("#0f0f11", "#241808", "#3a2304", "#d98a0b", "#ffe4a8"),
    }
    for k, v in T.items(): paint(L, k, *v); print(k)
