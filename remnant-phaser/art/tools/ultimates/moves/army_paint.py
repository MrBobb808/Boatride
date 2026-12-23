from fx import *
LENGTH = 116
NAME, REF, VERSE = 'An Exceeding Great Army', 'Ezekiel 37:10', 'they lived, and stood up upon their feet, an exceeding great army.'
INK = dict(shade=(0.30, 0.30, 0.50), rim=(0.62, 0.95, 1), dark=0.35, width=2.4)
CY, PALE, DEEP, NAVY, GOLD, INKD = '#48c8f4', '#e4fbff', '#123a68', '#0a1430', '#ffd98a', '#070a18'
DRAW = sorted({f for f in range(LENGTH) if 14 <= f < 28 or 58 <= f < 90 or f >= 112 or f % 2 == 0})
CUES = [(0, 'charge', 0.6), (19, 'bossSlam', 1.0), (28, 'rally', 0.8), (36, 'rally', 0.5), (58, 'swingHeavy', 1.0), (63, 'dash', 1.0), (68, 'hitHeavy', 0.8), (73, 'hitHeavy', 0.8), (78, 'hitHeavy', 0.9), (83, 'execute', 1.0), (87, 'bossSlam', 0.9)]


def foe(f):
    if 63 <= f < 70: return dict(x=930, y=462, h=230, tilt=4, look='ink', rim=CY)
    if 70 <= f < 86: j = f - 70; return dict(x=610 + j * 3 + (f % 2) * 10, y=470, h=300, tilt=4 + j * 0.9, look='lit' if j >= 13 else 'ink', rim=CY)


def valley(P, t, hy=330, a=1.0):
    sky(P, '#050a20', '#123f74', '#5cc4e4', '#0a1c44', t=t * 0.6, sc=(2.2, 5.5), amt=0.75)
    g = R(3)
    for c, y, h in (('#0f2c58', hy, 120), ('#0a1c40', hy + 14, 74)):
        q = [(0, H), (0, y)]; x = 0
        while x < W: x += g.uniform(30, 90); q.append((x, y - g.uniform(0, h) * (0.35 + abs(x - W / 2) / W * 1.4)))
        poly(P, q + [(W, H)], c)


def ghost(n, near=False): return stamp(n, '#58c4f0' if near else '#2f86c4', 0.62 if near else 0.80, PALE if near else CY, 3)


def paint(f, L, cam, say):
    fig = L.get('fig'); P = Page(INKD); t = f / 24; g = R(9)
    if f < 26:
        valley(P, t, 380); hit = f >= 19; c = (590, 300)
        if not hit:
            tip = cam('tip'); k = f / 18; rays(P, tip, CY, n=8, t=t * 2, w=0.5, a=0.25 + 0.3 * k, r0=20); glow(P, tip, 90 + 160 * k, CY, 0.9)
            for i in range(26): q = (g.uniform() + t * 1.6) % 1; an = g.uniform(0, 6.28); r = (1 - q) * 520; taper(P, [tip + np.array([math.cos(an), math.sin(an)]) * r, tip + np.array([math.cos(an + 0.1), math.sin(an + 0.1)]) * (r + 40 + 60 * q)], 3 + 4 * q, PALE, q)
            P.put(fig); star(P, tip, 60 + 90 * k, a=0.95, glowc=PALE)
        else:
            s = f - 19; c = cam('tip'); poly(P, [(0, c[1] - 30), (W, c[1] - 30), (W, H), (0, H)], '#0b1836'); crack(P, c, 13, 4, 200 + 130 * s, NAVY, 14, 0.30, light=PALE)
            for i in range(3): r = s * 110 - i * 90; r > 0 and ring(P, c, r, 16 - 4 * i, PALE if i == 0 else CY, 1 - s / 9, 0.30)
            glow(P, c, 420, CY, 1.0 - s / 9); column(P, c[0], c[1], 40 + s * 5, 90 + s * 12, CY, 0.35, PLUS, f); column(P, c[0], c[1], 16, 40, PALE, 0.7, PLUS, f + 1); shards(P, c, 26, 6, 90 + 70 * s, 20, ['#22406e', '#3a6a9c', '#132a50'], ang=(190, 350), spin=s * 0.5); x, y = shake(f, 12 - s * 1.6); outline(P, fig, PALE, 3, x=x, y=y); P.put(fig, x, y)
        tone(P, NAVY, 6, 0.3, lo=0.4); vignette(P, 0.6)
        if f in (19, 20): impact(P, INKD, PALE, 0.5)
    elif f < 58:   # behind him: the valley, and they stand up
        s = f - 26; hy = 262; valley(P, t, hy); glow(P, (576, hy), 520, CY, 0.55); poly(P, [(0, hy), (W, hy), (W, H), (0, H)], '#0b1a3a'); base = cam((0, 0, 0))
        for i in range(24): x = 576 + (i - 11.5) * 34; taper(P, [(x, hy), (576 + (x - 576) * 5, H + 60)], 5, '#1d4a82', 0.8, head=0.9)
        rows = 9
        for r in range(rows):   # far to near
            k = r / (rows - 1); y = hy + 8 + 170 * k ** 1.7; h = 34 + 150 * k ** 1.5; n = int(17 - 9 * k); gap = W / n * 1.06
            for i in range(n):
                x = 576 + (i - (n - 1) / 2) * gap + (r % 2) * gap * 0.4
                if abs(x - 576) < 40 + 120 * k: continue
                up = clamp((s - 3 - (rows - r) * 1.3 - g.uniform(0, 3.5) - abs(x - 576) / 260) / 5); g.uniform()
                if up <= 0: continue
                e = ease(up, 'out'); P.c.save(); P.c.clipRect(skia.Rect.MakeLTRB(0, 0, W, y + 3)); spear(P, x + h * 0.26, y + h * (1 - e), h * 1.25, CY, PALE); stand(P, ghost(207, k > 0.55), x, y + h * (1 - e), h, a=0.95); P.c.restore()
                ring(P, (x, y), h * (0.16 + 0.35 * up), 3, PALE, (1 - up) * 0.9 + 0.12, 0.28)
                if up < 1: column(P, x, y, h * 0.14, h * 0.05, PALE, 0.8 * (1 - up), PLUS, i + r * 20, y1=y - h * 1.5, n=8)
        c = cam('tip'); glow(P, c, 260, CY, 0.8); ring(P, c, 60 + (s * 26) % 420, 6, PALE, 0.7 * (1 - ((s * 26) % 420) / 420), 0.26); column(P, c[0], c[1], 10, 46, PALE, 0.45, PLUS, f); outline(P, fig, PALE, 3); P.put(fig)
        embers(P, 70, 6, t, PALE, up=(0.05, -0.9), size=(1, 3.4), speed_=0.7); tone(P, NAVY, 6, 0.28, lo=0.55); vignette(P, 0.6)
    elif f < 86:   # the charge
        s = f - 58; sky(P, '#0a1c44', '#1f78b4', '#a8ecff', '#0c2a5c', t=t * 5, sc=(1.4, 7), amt=0.7); streaks(P, 0, PALE, 40, 3, t * 5, w=(1, 6), ln=(260, 800), a=0.6); ground(P, 430, '#0a1734', PALE, tone_='#2a6aa4', sweep=-s * 150)
        clash = s >= 12; x, y = shake(f, 8 if clash else 0)
        if s >= 4:
            lays = ((440, 170, 9, 2600, 0.8, False), (462, 250, 8, 3200, 0.95, False), (492, 350, 6, 3900, 0.97, True)) if clash else ((436, 130, 11, 1700, 0.8, False), (452, 185, 9, 2300, 0.9, False), (474, 260, 7, 3000, 0.95, True))
            for lay, (y0, h, n, v, a, near) in enumerate(lays):
                for i in range(n):
                    q = (g.uniform(0, 0.1) + (s - 4) / 24 * (1.5 if clash else 1) + i / n) % 1 if clash else g.uniform(0, 0.55) + (s - 4) / 24 - i * 0.075; x1 = -360 + q * (W + 720) if clash else -260 + q * v
                    if q < 0 or x1 > W + 360: continue
                    stand(P, ghost(200 + (int(f * 0.8) + i * 2 + lay) % 6, near), x1 + x, y0 + y, h, a=a, rot=3); taper(P, [(x1 - h * 1.6, y0 - h * 0.45), (x1 - h * 0.5, y0 - h * 0.5), (x1 - h * 0.2, y0 - h * 0.5)], h * 0.16, PALE, 0.5, head=0.8)
        if not clash: outline(P, fig, PALE, 3, x=x - 150, y=y + 6); P.put(fig, x - 150, y + 6)
        else:
            c = (foe(f)['x'], 320); an = f * 53 % 180; d = np.array([math.cos(math.radians(an)), math.sin(math.radians(an))]) * 330; slash(P, c - d, c + d, 26, '#ffffff', CY, bow=0.1 * (-1) ** f); star(P, c + d * 0.3, 90, PALE, rot=f * 37, glowc=CY); shards(P, c, 16, f, 280, 15, [PALE, CY, DEEP], ang=(-60, 60))
        speed(P, (620, 300) if clash else (900, 300), NAVY, 46, 520, seed=f // 2, w=(2, 10), a=0.75); tone(P, NAVY, 7, 0.3, lo=0.5); vignette(P, 0.45)
        if s in (5, 12): impact(P, INKD, PALE, 0.5)
        if f >= 83: flash(P, PALE, (f - 82) / 3.2)
    else:   # it is done; they stand, and are light again
        s = f - 86; k = s / 30; valley(P, t, 300); rays(P, (576, 250), PALE, n=10, t=t * 1.5, w=0.48, a=0.5, r0=40); glow(P, (576, 250), 620, PALE, 0.75 - 0.4 * k); poly(P, [(0, 392), (W, 392), (W, H), (0, H)], '#0c1d40'); taper(P, [(-40, 392), (576, 390), (W + 40, 392)], 8, PALE)
        for r, (y, h, n) in enumerate(((400, 170, 12), (420, 220, 9), (452, 290, 6))):
            for i in range(n):
                x = 576 + (i - (n - 1) / 2) * W / n * 1.12; q = clamp((s - 8 - g.uniform(0, 10)) / 12)
                if abs(x - 576) > 90 and q < 1: spear(P, x + h * 0.26, y - 60 * q ** 2, h * 1.25, CY, PALE, 1 - q); stand(P, ghost(206, r == 2), x, y - 60 * q ** 2, h, a=0.95 * (1 - q))
        embers(P, 130, 8, t, PALE, up=(0.08, -0.9), size=(1.2, 5), speed_=0.9, a=min(1, s / 10)); outline(P, fig, PALE, 3); P.put(fig); tone(P, NAVY, 6, 0.25, lo=0.5); vignette(P, 0.45)
        if s < 6: flash(P, PALE, 1 - s / 6)
        if f >= 112: flash(P, PALE, (f - 111) / 4)
    return P.pil()
