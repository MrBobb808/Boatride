from fx import *
LENGTH = 118
NAME, REF, VERSE = 'The Arrow of Deliverance', '2 Kings 13:17', "The arrow of the LORD'S deliverance"
INK = dict(shade=(0.24, 0.36, 0.48), rim=(1, 0.95, 0.70), dark=0.35, width=2.4)
DEEP, TEAL, MINT, GOLD, PALE, INKD = '#0a2a3a', '#17827e', '#7fe0c0', '#ffd36a', '#fffbe0', '#061620'
DRAW = sorted({f for f in range(LENGTH) if f < 14 or 56 <= f < 96 or f >= 114 or f % 2 == 0})
CUES = [(0, 'dash', 0.9), (12, 'bowDraw', 0.8), (24, 'rally', 0.9), (34, 'bowCreak', 0.8), (36, 'charge', 0.8), (58, 'bowRelease', 1.0), (58, 'deliverance', 0.8), (59, 'execute', 0.8), (64, 'dash', 1.0), (70, 'swingHeavy', 0.8), (76, 'swingHeavy', 0.9), (84, 'hitHeavy', 1.0), (86, 'bossSlam', 1.0), (92, 'execute', 0.9)]


def foe(f):
    if 64 <= f < 84: k = ((f - 64) / 20) ** 2.6; return dict(x=812, y=300 + 170 * k, h=34 + 290 * k, tilt=0, look='ink', rim=GOLD)
    if 84 <= f < 92: j = f - 84; return dict(x=812 + j * 9, y=470, h=324, tilt=8 + j * 2, look='lit' if j < 3 else 'ink', rim=PALE)


def dawn(P, t, hy=360, c=(820, 330), amt=0.65, bright=0.0):
    sky(P, '#07202e', '#12706e', '#f6d98a', '#0a3a48', t=t, sc=(1.7, 5.0), amt=amt); glow(P, c, 520, GOLD, 0.6 + bright)


def wind(P, c, t, n=14, r=(120, 420), color=PALE, a=0.7, squash=0.42, seed=4):
    """Air drawn into a turning ring round c."""
    g = R(seed)
    for i in range(n): th, q, l = g.uniform(0, 6.28) + t * g.uniform(3, 6), g.uniform(*r), g.uniform(0.7, 1.7); u = np.linspace(th, th + l, 14); taper(P, [(c[0] + math.cos(v) * q, c[1] + math.sin(v) * q * squash) for v in u], g.uniform(3, 9), color, a, head=0.85)


def greatbow(P, c, s, k, draw=1.0, a=1.0, tipk=0.0):
    """A bow of light as tall as the sky, bent toward the right; k 0..1 draws it into being."""
    n = 40; L = []
    for i in range(n + 1): u = -1 + 2 * i / n; v = abs(u); L.append((c[0] + s * (0.30 - 0.52 * v ** 1.7 + 0.42 * max(0, v - 0.74) * v * 2), c[1] + u * s))
    m = max(2, int((n + 1) * clamp(k * 1.4) / 2)); mid = n // 2; q = L[max(0, mid - m):mid + m + 1]
    P.c.drawPath(path(q, False), pen(GOLD, 0.35 * a, PLUS, 26, stroke=46)); taper(P, q, s * 0.12, '#c98a22', a, head=0.5); taper(P, q, s * 0.085, GOLD, a, head=0.5); taper(P, q, s * 0.035, PALE, a, head=0.5)
    if k > 0.7:
        z = clamp((k - 0.7) / 0.3); h = (c[0] - s * (0.22 + 0.62 * draw), c[1]); lights(P, [L[0], h, L[-1]], PALE, 3.2, a * z); e = (c[0] + s * 0.56, c[1]); lights(P, [h, (h[0] + (e[0] - h[0]) * z, c[1])], GOLD, 9, a); poly(P, [(e[0] - 16, c[1] - 26), (e[0] + 62, c[1]), (e[0] - 16, c[1] + 26), (e[0] - 2, c[1])], PALE, a * z)
        for j in range(3): x = h[0] + 14 + j * 22; [poly(P, [(x, c[1]), (x - 26, c[1] + sg * 30), (x - 8, c[1] + sg * 30), (x + 18, c[1])], GOLD, a * z) for sg in (-1, 1)]
        return np.array(e) + (50, 0)
    return np.array((c[0], c[1]))


def paint(f, L, cam, say):
    fig = L.get('fig'); P = Page(INKD); t = f / 24
    if f < 24:
        dawn(P, t * 0.6); rays(P, (900, 330), GOLD, n=7, t=t, w=0.54, a=0.3); y = cam((0, 0, 0))[1]; ground(P, min(H - 26, y - 16), DEEP, MINT, tone_='#1f6a70', sweep=-900 * ease(min(1, f / 9), 'out'))
        if f < 10: smear(P, 70 - f * 7, 0); streaks(P, 0, PALE, 30, 3, t * 5, w=(1, 5), a=0.6)
        for s in 'LR':
            q = cam('foot' + s)
            for i in range(4 if f < 13 else 0): puff(P, q - (40 + i * 40 + f * 3, 8 - i * 6), 34 - i * 5, i * 5 + f // 2, '#d8efe0', '#5a9a98', INKD, 0.95 * (1 - f / 13))
        if f > 11: k = (f - 11) / 12; wind(P, cam('nock'), t, 16, (90, 460 - 140 * k), a=0.75 * k); tip = cam('arrow'); glow(P, tip, 170 * k, GOLD, 0.9)
        outline(P, fig, PALE, 3); P.put(fig)
        if f > 13: star(P, cam('arrow'), 90 * (f - 13) / 10, PALE, rot=t * 90, glowc=GOLD)
        tone(P, '#0c3844', 6, 0.35, lo=0.45); vignette(P, 0.55)
    elif f < 50:
        s = f - 24; c = (560, 210); dawn(P, t * 1.4, c=(700, 210), amt=0.8, bright=0.2); rays(P, (700, 210), GOLD, n=9, t=t * 1.6, w=0.5, a=0.15 + 0.35 * s / 26, r0=40); wind(P, c, t * 0.8, 22, (260, 640), MINT, 0.55, 0.5)
        for i, (x, y, r) in enumerate(((90, 400, 120), (1080, 380, 140), (300, 452, 90), (900, 450, 100))): puff(P, (x + s * (1.4 if x > 576 else -1.4), y), r, i + 3, '#bfe8d4', '#2f8a88', INKD, n=11)
        tip = greatbow(P, c, 205, clamp(s / 13), draw=0.5 + 0.5 * ease((s - 9) / 12)); s > 13 and star(P, tip, 70 + 110 * (s - 13) / 12, PALE, rot=t * 80, glowc=GOLD); poly(P, [(0, 488), (380, 470), (760, 480), (W, 466), (W, H), (0, H)], INKD); outline(P, fig, PALE, 3); P.put(fig); embers(P, 50, 5, t, PALE, up=(0.5, -0.5), size=(1.2, 3.6), speed_=1.1); tone(P, '#0c3844', 6, 0.3, lo=0.5); vignette(P, 0.5)
        if s < 4: flash(P, PALE, 0.6 - s * 0.15)
    elif f < 64:
        s = f - 50; go = f >= 59; dawn(P, t, c=(1000, 240), bright=0.2 if not go else 0.5); speed(P, cam('eyeL') + (130, 10), INKD, 90, 400, seed=f // 2, a=0.9); outline(P, fig, GOLD, 2); P.put(fig); g_ = cam('gripL')
        if not go: e = cam('eyeL'); k = 1 - abs(s - 4) / 4; k > 0 and star(P, e, 230 * k, PALE, thin=0.03, glowc=GOLD); glow(P, g_, 160 + s * 14, GOLD, 0.8)
        else: j = f - 59; a = cam('head'); b = g_ + (g_ - cam('gripR')) * 4; lights(P, [g_ - (b - g_) * 0.25, b], GOLD, 26 - 5 * j, 1 - j / 6); [ring(P, g_ + (70 * i + 40 * j, -6 * i), 80 + 46 * j - 12 * i, 10, PALE, 1 - j / 5, 1.0) for i in range(3)]; j < 3 and glow(P, g_, 420, PALE, 1 - j / 3)
        tone(P, '#0c3844', 6, 0.35, lo=0.4); vignette(P, 0.55)
        if f == 59: impact(P, INKD, PALE, 0.42)
    elif f < 84:   # with the arrow
        s = f - 64; k = s / 20; fo = foe(f); v = np.array([fo['x'], fo['y'] - fo['h'] * 0.55]); dawn(P, t * 3, c=v, bright=0.3); speed(P, v, PALE, 50, 90 + 120 * k, seed=f, w=(1, 9), a=0.55); speed(P, v, DEEP, 60, 150 + 200 * k, seed=f + 50, w=(3, 16), a=0.95)
        g = R(8)
        for i in range(9): q = (g.uniform() + s * 0.085) % 1; th = g.uniform(0, 6.28); r = 40 + 980 * q ** 2.4; puff(P, v + np.array([math.cos(th), math.sin(th) * 0.7]) * r, 14 + 180 * q ** 2, i, '#c8f0dc', '#3f9a94', INKD, 0.95, n=8)
        for i in range(4): q = (i / 4 + s * 0.11) % 1; ring(P, v + (np.array([250, 330]) - v) * q ** 1.6 * 0.9, 16 + 330 * q ** 2, 3 + 11 * q, GOLD, 0.9 * (1 - q * 0.6), 0.86, -30)
        tail, head = np.array([120.0, 560.0]), v + (np.array([420, 420]) - v) * (0.95 - 0.55 * k); x, y = shake(f, 4); head = head + (x, y); d = head - tail; d /= np.linalg.norm(d); m = np.array([-d[1], d[0]]); P.c.drawPath(path([tail, head], False), pen(GOLD, 0.7, PLUS, 30, stroke=70)); poly(P, [tail + m * 46, head + m * 7, head - m * 7, tail - m * 46], GOLD); poly(P, [tail + m * 22, head + m * 3, head - m * 3, tail - m * 22], PALE)
        poly(P, [head + d * 88, head + m * 34 - d * 14, head + d * 6, head - m * 34 - d * 14], '#c98a22'); poly(P, [head + d * 78, head + m * 25 - d * 8, head + d * 8, head - m * 25 - d * 8], PALE); star(P, head + d * 84, 110 + 30 * (f % 2), PALE, rot=f * 9, glowc=GOLD)
        tone(P, '#0c3844', 7, 0.3, lo=0.5); vignette(P, 0.45)
    elif f < 92:   # through
        s = f - 84; v = (830, 290); x, y = shake(f, 13 - s); P.c.save(); P.c.translate(x, y); dawn(P, t * 2, c=v, bright=0.5); rays(P, v, PALE, n=12, t=t * 6, w=0.45, a=0.8, r0=60); speed(P, v, INKD, 90, 260, seed=f, w=(3, 16), a=0.9); lights(P, [(-40, 420), (W + 40, 216)], GOLD, 40 - 3 * s); star(P, v, 360 + 30 * s, PALE, rot=8, glowc=GOLD); ring(P, v, 90 + 90 * s, 22 - 2 * s, PALE, 1, 0.9); shards(P, v, 34, 3, 170 + 80 * s, 26, [PALE, GOLD, MINT, TEAL], ang=(-60, 60), spin=s * 0.5); P.c.restore(); tone(P, '#0c3844', 7, 0.3, lo=0.5)
        if s in (1, 2): impact(P, INKD, PALE, 0.42)
        if s > 4: flash(P, PALE, (s - 4) / 3.2)
    else:
        s = f - 92; k = ease(s / 26, 'out'); dawn(P, t * 0.5, c=(330, 300), amt=0.5, bright=0.3); rays(P, (330, 300), PALE, n=9, t=t, w=0.5, a=0.45, r0=40)
        for sg in (-1, 1):   # the clouds stand parted along its road
            g = R(40 + sg); bank(P, [(i * 104 - 40, 262 + sg * (66 + 70 * k + g.uniform(0, 46) + 150 * j), g.uniform(70, 120)) for j in (1, 0) for i in range(13)], '#bfe6cf' if sg < 0 else '#e6f6dc', '#3f9a94', INKD, seed=sg + 5)
        taper(P, [(-60, 268), (300, 266), (W + 80, 258)], 56 * (1 - 0.7 * k), GOLD, 1, None, 0, 0.3); taper(P, [(-60, 268), (300, 266), (W + 80, 258)], 26 * (1 - 0.6 * k), PALE, 1, None, 0, 0.3); s < 14 and star(P, (300, 266), 330 * (1 - s / 16), PALE, 1, rot=k * 20, glowc=GOLD); ring(P, (300, 266), 70 + 420 * k, 18 * (1 - k) + 2, PALE, 1 - 0.7 * k)
        poly(P, [(0, 474), (500, 462), (W, 470), (W, H), (0, H)], INKD); embers(P, 60, 4, t, PALE, up=(-0.6, -0.4), size=(1.2, 4), speed_=0.9); outline(P, fig, PALE, 3); P.put(fig); tone(P, '#0c3844', 6, 0.3, lo=0.5); vignette(P, 0.45)
        if s < 5: flash(P, PALE, 1 - s / 5)
        if f >= 114: flash(P, PALE, (f - 113) / 4)
    return P.pil()
