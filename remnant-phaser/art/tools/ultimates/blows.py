"""Ordinary blows in the ultimates' ink and light: src/assets/ink-blows.webp. Two halves side by side, six 192 px frames
each: on the left the ink (a dark brush shape under the light), on the right the light (white to grey, tinted in the game).
    python3 blows.py [out.webp]"""
import math, sys
import numpy as np, skia
N, F = 192, 6
ROWS = ['cut', 'back', 'heavy', 'rise', 'spin', 'thrust', 'hit', 'burst', 'fell']
P = lambda c, a=1.0: skia.Paint(AntiAlias=True, Color=skia.ColorSetARGB(int(255 * a), *c))
INK, W = (14, 8, 20), (255, 255, 255)
def poly(pts):
    p = skia.Path(); p.moveTo(*pts[0])
    for q in pts[1:]: p.lineTo(*q)
    p.close(); return p
def crescent(cx, cy, rx, ry, a0, a1, w, tilt=0, seed=0, rough=0.0, n=46, lead=.72):
    """A brush stroke along an ellipse: thin where it began, thickest near its leading end; `rough` frays the tail."""
    g = np.random.default_rng(seed); out, inn = [], []
    for i in range(n + 1):
        u = i / n; a = a0 + (a1 - a0) * u
        k = (u / lead) ** 1.35 * (max(0, 1 - u) / (1 - lead)) ** (1.35 * (1 - lead) / lead)
        j = rough * (1 - u) * g.uniform(-.5, 1) if i % 2 else 0
        th = w * k * (1 - .55 * abs(j))
        c, s = math.cos(a), math.sin(a)
        ox, oy = c * rx, s * ry; ix, iy = c * (rx - th), s * (ry - th * ry / rx)
        for l, (x, y) in ((out, (ox, oy)), (inn, (ix, iy))):
            l.append((cx + x * math.cos(tilt) - y * math.sin(tilt), cy + x * math.sin(tilt) + y * math.cos(tilt)))
    return poly(out + inn[::-1])
def dots(c, path, step, r, paint, grow=None):
    """Halftone kept inside a shape."""
    c.save(); c.clipPath(path, True)
    for j in range(int(N / step) + 2):
        for i in range(int(N / step) + 2):
            x, y = i * step + (j % 2) * step / 2, j * step
            q = r if grow is None else r * grow(x, y)
            if q > .3: c.drawCircle(x, y, q, paint)
    c.restore()
def star(cx, cy, r, inner, spikes, seed, rot=0, sq=1.0):
    g = np.random.default_rng(seed); pts = []
    for i in range(spikes * 2):
        a = rot + math.pi * i / spikes; q = r * g.uniform(.62, 1.05) if i % 2 == 0 else r * inner
        pts.append((cx + math.cos(a) * q, cy + math.sin(a) * q * sq))
    return poly(pts)
def drops(c, cx, cy, r0, r1, k, size, seed, paint, a0=0, a1=2 * math.pi):
    g = np.random.default_rng(seed)
    for _ in range(k):
        a, r, s = g.uniform(a0, a1), g.uniform(r0, r1), size * g.uniform(.35, 1)
        x, y, ca, sa = cx + math.cos(a) * r, cy + math.sin(a) * r, math.cos(a), math.sin(a)
        c.drawPath(poly([(x + ca * s * 2.4, y + sa * s * 2.4), (x - sa * s * .7, y + ca * s * .7), (x - ca * s, y - sa * s), (x + sa * s * .7, y - ca * s * .7)]), paint)
ease = lambda u: 1 - (1 - u) ** 3
def sweep(ink, li, f, cx, cy, rx, ry, a0, a1, w, tilt=0, seed=0, big=False):
    """One cut in six frames: the smear, the full stroke, then the stroke thinning from its tail and breaking into flecks."""
    u = [.42, 1, 1, 1, 1, 1][f]; tail = [0, 0, .16, .38, .62, .82][f]; th = w * [.8, 1.12, 1, .78, .5, .24][f]; ro = [0, .15, .45, .8, 1, 1][f]
    b, e = a0 + (a1 - a0) * tail, a0 + (a1 - a0) * u
    if f < 5: ink.drawPath(crescent(cx, cy, rx + 5, ry + 5, b - (.05 if a1 > a0 else -.05), e + (.05 if a1 > a0 else -.05), th + 11, tilt, seed, ro * .6), P(INK, .96 if f < 4 else .8))
    body = crescent(cx, cy, rx, ry, b, e, th, tilt, seed, ro)
    li.drawPath(body, P((168,) * 3 if f else W)); 
    if f:
        core = crescent(cx, cy, rx - th * .1, ry - th * .1 * ry / rx, b + (e - b) * .22, e, th * (.62 if f < 3 else .4), tilt, seed + 1, ro)
        li.drawPath(core, P(W)); dots(li, body, 7, 2.1, P(W, .9))
    if f >= 2:
        m = (b + e) / 2 + tilt
        drops(li, cx, cy, min(rx, ry) * .9, max(rx, ry) + 8 + f * 3, 5 + 2 * f + (6 if big else 0), 3.4 if f < 5 else 2.4, seed + f, P(W), m - .9, m + .9)
        drops(ink, cx, cy, min(rx, ry) * .8, max(rx, ry) + 12 + f * 3, 4 + f + (5 if big else 0), 4.6, seed + 20 + f, P(INK), m - 1, m + 1)
def paint(row, f, ink, li):
    c = N / 2
    if row == 'cut': sweep(ink, li, f, c - 26, c, 84, 62, -1.9, 1.15, 24, -.12, 3)
    if row == 'back': sweep(ink, li, f, c - 24, c + 2, 84, 46, 1.9, -1.0, 21, .16, 7)
    if row == 'heavy': sweep(ink, li, f, c - 30, c, 96, 84, -2.25, 1.45, 40, 0, 11, True)
    if row == 'rise': sweep(ink, li, f, c - 22, c + 10, 74, 92, 1.5, -1.75, 30, 0, 17, True)
    if row == 'spin': sweep(ink, li, f, c, c, 90, 34, -.4 + f * .5, 5.4 + f * .5, 22, 0, 23)
    if row == 'thrust':
        L = [70, 176, 182, 184, 186, 186][f]; b = [4, 0, 26, 66, 110, 146][f]; t = [10, 15, 12, 9, 6, 3][f]
        q = lambda d: poly([(4 + b, c), (4 + L * .72, c - t - d), (6 + L + d, c), (4 + L * .72, c + t + d)])
        if f < 5: ink.drawPath(q(5), P(INK, .95))
        li.drawPath(q(0), P((175,) * 3)); li.drawPath(poly([(10 + b, c), (4 + L * .74, c - t * .45), (2 + L, c), (4 + L * .74, c + t * .45)]), P(W))
        for s in (-1, 1):
            if 0 < f < 5: li.drawPath(poly([(30 + b, c + s * (t + 9)), (L * .7, c + s * (t + 7)), (L * .8, c + s * (t + 10)), (L * .7, c + s * (t + 11))]), P(W, .8))
    if row == 'hit':
        r = [26, 50, 56, 60, 62, 62][f]; q = [.5, .3, .24, .16, .1, .06][f]
        if f < 4: ink.drawPath(star(c, c, r + 9, q + .12, 8, 31, .2), P(INK, .95))
        li.drawPath(star(c, c, r, q, 8, 31, .2), P((185,) * 3 if f else W)); li.drawPath(star(c, c, r * .72, q * .9, 8, 32, .2), P(W))
        if f > 1: drops(li, c, c, 24 + f * 8, 40 + f * 10, 9, 3.6, 40 + f, P(W)); drops(ink, c, c, 20 + f * 8, 44 + f * 10, 7, 5, 50 + f, P(INK))
    if row == 'burst':
        r = [44, 88, 92, 92, 92, 92][f]; q = [.55, .42, .34, .24, .15, .08][f]
        if f < 5: ink.drawPath(star(c, c, min(95, r + 6), q + .16, 13, 61, .1), P(INK, .96)); 
        body = star(c, c, r * .92, q, 13, 61, .1); li.drawPath(body, P((160,) * 3 if f else W))
        dots(li, body, 8, 3.4, P(W), lambda x, y: max(0, 1.25 - math.hypot(x - c, y - c) / (r * .8)))
        li.drawPath(star(c, c, r * .66, q * .9, 11, 62, .3), P(W))
        if 1 <= f <= 3: ink.drawPath(star(c, c, r * .25 * (4 - f) / 3, .3, 6, 63, .5), P(INK)); li.drawPath(star(c, c, r * .2 * f, .35, 7, 64, .7), P(W))
        if f > 1: drops(li, c, c, 40 + f * 7, 64 + f * 6, 14, 4.4, 70 + f, P(W)); drops(ink, c, c, 34 + f * 7, 70 + f * 5, 12, 6.5, 80 + f, P(INK))
    if row == 'fell':
        # The line a killing cut leaves: across the whole cell, opening and closing, ink thrown both ways from it.
        L = [.55, 1, 1, .96, .9, .8][f] * 92; t = [3, 13, 9, 6, 3.4, 1.6][f]; a = -.42; ca, sa = math.cos(a), math.sin(a)
        q = lambda l, w: poly([(c - ca * l, c - sa * l), (c + sa * w, c - ca * w), (c + ca * l, c + sa * l), (c - sa * w, c + ca * w)])
        if f < 5: ink.drawPath(q(L + 3, t + 7), P(INK, .96))
        li.drawPath(q(L, t), P(W))
        if f: 
            for s in (0, math.pi): drops(ink, c, c, 14 + f * 7, 30 + f * 12, 9, 7.5 - f * .7, 90 + f + int(s), P(INK), a + 1.0 + s, a + 2.1 + s)
            drops(li, c, c, 10 + f * 8, 26 + f * 12, 12, 3.6, 99 + f, P(W))
surf = skia.Surface(N * F * 2, N * len(ROWS)); cv = surf.getCanvas(); cv.clear(0)
for r, name in enumerate(ROWS):
    for f in range(F):
        cells = []
        for half in (0, 1):
            s = skia.Surface(N, N); s.getCanvas().clear(0); cells.append(s)
        paint(name, f, cells[0].getCanvas(), cells[1].getCanvas())
        for half in (0, 1): cv.drawImage(cells[half].makeImageSnapshot(), (f + half * F) * N, r * N)
im = surf.makeImageSnapshot().toarray(colorType=skia.kRGBA_8888_ColorType, )
from PIL import Image
out = sys.argv[1] if len(sys.argv) > 1 else 'ink-blows.webp'
I = Image.fromarray(im); I.save(out, quality=82, alpha_quality=90, method=6); print(out, I.size)
if len(sys.argv) > 2:
    # Both halves together over the game's dusk, tinted as a blade's.
    bg = Image.new('RGBA', (N * F, N * len(ROWS)), (46, 42, 66, 255)); bg.alpha_composite(I.crop((0, 0, N * F, N * len(ROWS))))
    l = np.array(I.crop((N * F, 0, N * F * 2, N * len(ROWS)))).astype(float); l[..., :3] *= np.array([255, 214, 130]) / 255; bg.alpha_composite(Image.fromarray(l.astype('uint8'))); bg.convert('RGB').save(sys.argv[2])
