from fx import *
LENGTH = 118
NAME, REF, VERSE = 'Seven Times Heated', 'Daniel 3:19', 'heat the furnace one seven times more than it was wont to be heated.'
INK = dict(shade=(0.44, 0.16, 0.24), rim=(1, 0.72, 0.30), dark=0.35, width=2.4)
BLACK, CRIM, OR, YEL, PALE = '#14060a', '#8e1420', '#ff7a1e', '#ffc83a', '#fff6d0'
HOT = ('#a01a14', '#f2541a', '#ffb02e', '#fff3b8'); WHITE = ('#ff8a1e', '#ffc83a', '#fff0a0', '#ffffff')
DRAW = sorted({f for f in range(LENGTH) if 14 <= f < 32 or 60 <= f < 92 or f >= 114 or f % 2 == 0})
CUES = [(0, 'fire', 0.6), (14, 'parry', 0.6), (27, 'swingHeavy', 1.0), *[(28 + 3 * i, 'fire', 0.45 + 0.08 * i) for i in range(7)], (50, 'charge', 0.8), (67, 'parry', 1.0), (72, 'charge', 0.5), (82, 'execute', 1.0), (82, 'bossSlam', 1.0), (90, 'fire', 1.0)]


def foe(f):
    if 50 <= f < 74: return dict(x=822 + (f % 2) * (3 if f < 64 else 7), y=436, h=230, tilt=0, look='ink', rim=OR)
    if 74 <= f < 82: return dict(x=822, y=436, h=230 * (1 - (f - 73) / 60), tilt=0, look='lit', rim=PALE)


def cave(P, t, c, k=1.0):
    sky(P, '#1c070c', '#5c0f18', '#d2421a', '#2c0910', t=t, sc=(2.0, 4.0), amt=0.75); glow(P, c, 620, OR, 0.5 * k)


def fring(P, c, r, t, w=20, squash=1.0, rot=0.0, a=1.0, seed=0, part=1.0, flames=None, start=-90):
    """A ring of fire: a burning band with tongues, drawn as far round as part."""
    n = 72; g = R(seed); th = np.radians(start) + np.linspace(0, 2 * math.pi * part, n); ph = g.uniform(0, 6.28, 4); co, sr = math.cos(math.radians(rot)), math.sin(math.radians(rot))
    def loop(q): x = np.cos(th) * q; y = np.sin(th) * q * squash; return np.stack([c[0] + x * co - y * sr, c[1] + x * sr + y * co], 1)
    fl = flames if flames is not None else w * 1.7
    tongue = lambda s, m: np.abs(np.sin(th * (5 + s) + ph[0] + t * 9)) ** 2.2 * m + np.abs(np.sin(th * (9 + s) - ph[1] - t * 13)) ** 2 * m * 0.6
    if part > 0.02:
        P.c.drawPath(path(loop(r), part > 0.99), pen(OR, 0.5 * a, PLUS, 18, stroke=w * 2.4))
        for m, col_ in ((1.0, HOT[0]), (0.72, HOT[1]), (0.42, HOT[2]), (0.14, HOT[3])):
            o, i = loop(r + w * 0.5 * (0.5 + m) + tongue(0, fl * m)), loop(np.full(n, r - w * 0.5 * (0.35 + m))); poly(P, np.vstack([o, i[::-1]]), col_, a)


def paint(f, L, cam, say):
    fig = L.get('fig'); P = Page(BLACK); t = f / 24
    if f < 24:
        h = cam('handR'); cave(P, t, h); shut = f >= 14
        if not shut: rays(P, h, OR, n=7, t=t * 2, w=0.55, a=0.35, r0=60)
        else: speed(P, (600, 230), BLACK, 90, 400, seed=f // 2, a=0.9)
        P.put(fig); b = h + np.array([10, -30])
        if not shut: fire(P, b + (0, 24), (62, 190), t * 1.6, HOT, sc=2.2, lo=0.26, mode=1); glow(P, b, 210, OR, 0.7); disc(P, b + (0, 4), 17, PALE)
        else:
            k = clamp((f - 14) / 3)
            for i in range(9): th = i * 0.7 + 0.4; d = np.array([math.cos(th), math.sin(th)]); taper(P, [b + d * 20, b + d * (70 + 90 * k)], 16 * (1.3 - k), YEL if i % 2 else PALE)
            glow(P, b, 260, OR, 0.8); e = cam('eyeL'); z = 1 - abs(f - 18) / 4; z > 0 and star(P, e, 220 * z, PALE, thin=0.03, glowc=OR)
        embers(P, 46, 5, t, YEL, up=(0.12, -1), speed_=0.8); tone(P, '#3a0a12', 6, 0.35, lo=0.35); vignette(P, 0.6)
        if f == 14: impact(P, BLACK, PALE, 0.4)
    elif f < 50:   # seven, counted
        s = f - 24; c = (560, 250); cave(P, t, c); rays(P, c, OR, n=8, t=t * 2, w=0.52, a=0.35)
        for i in reversed(range(7)):
            k = clamp((s - 4 - i * 3) / 4); k > 0 and fring(P, c, 96 + i * 70, t * (1 if i % 2 else -1) + i, 15 + i * 2.4, 0.86, seed=i, part=ease(k, 'out'), start=-90 + i * 40)
        outline(P, fig, YEL, 3); P.put(fig); h = cam('handR') + (0, -40); n = int(clamp((s - 4) / 3 + 1, 0, 7)) if s >= 4 else 0
        if s >= 4: glow(P, h, 180 + 14 * n, OR, 0.75); fring(P, h, 70, t * 2, 7, 1, seed=9); star(P, h, 40 + 9 * n, PALE, rot=t * 200)
        for i in range(7): x, y = 388 + i * 63, 484; disc(P, (x, y), 17, BLACK); ring(P, (x, y), 17, 3, YEL if i < n else '#5c2a20'); i < n and [taper(P, [(x, y + 13), (x + 3 * math.sin(f + i), y - 8), (x - 4 * math.sin(f * 1.3 + i), y - m)], q, c_, head=0.28) for c_, q, m in ((OR, 26, 36), (YEL, 17, 24), (PALE, 9, 12))]
        x = s - 4 - 3 * (n - 1)
        if s < 4: smear(P, 0, 40 - s * 9)
        speed(P, c, BLACK, 60, 520, seed=f // 2, a=0.8); tone(P, '#3a0a12', 6, 0.3, lo=0.5); vignette(P, 0.5)
        if s in (4, 5): impact(P, BLACK, PALE, 0.42)
    elif f < 82:
        s = f - 50; c = np.array([822.0, 330.0]); cl = ease((s - 10) / 14, 'in'); cave(P, t, c, 1 - 0.6 * clamp((s - 23) / 3)); ground(P, 432, BLACK, OR if s < 24 else '#5c2a20', tone_='#4a1418'); f_ = min(1, s / 5); gone = s >= 24
        if not gone:
            for i in reversed(range(7)): fring(P, c + (0, -10 * math.sin(t * 3 + i)), (110 + i * 58) * (1 - cl) * f_ + 34 * cl + 4, t * (1.4 if i % 2 else -1.4) + i, (12 + i * 1.8) * (1 - 0.5 * cl), 0.34 + 0.09 * i, rot=(-16 + i * 11) + t * 30 * (1 if i % 2 else -1), seed=i, a=1)
            cl > 0.4 and rays(P, c, YEL, n=12, t=t * 5, w=0.5, a=0.5 * cl, r0=30)
        outline(P, fig, OR if not gone else '#7a3a28', 3); P.put(fig)
        if gone:   # all of it in one point, and not a sound
            j = s - 24; P.c.drawPaint(pen(BLACK, 0.62)); r = 26 - j * 2.6; glow(P, c, 120 + 10 * j, OR, 0.7); disc(P, c, r + 5, YEL); disc(P, c, r, '#ffffff'); star(P, c, 90 + 34 * j, '#ffffff', 1, rot=0, thin=0.03); [taper(P, [c + np.array([math.cos(a), math.sin(a)]) * (300 - j * 30), c + np.array([math.cos(a), math.sin(a)]) * (90 - j * 8)], 4, YEL, 0.8) for a in np.linspace(0, 6.28, 15)[:-1] + j * 0.2]
        else: embers(P, 50, 5, t, YEL, up=(0.1, -1), speed_=0.9)
        tone(P, '#3a0a12', 6, 0.3, lo=0.5); vignette(P, 0.55)
        if s == 18: impact(P, BLACK, PALE, 0.42)
    else:
        s = f - 82; k = ease(s / 20, 'out'); c = (576, 470); x, y = shake(f, 13 * (1 - s / 36)); P.c.save(); P.c.translate(x, y); sky(P, '#5c0f18', '#d2421a', '#ffb02e', '#8e1420', t=t * 4, sc=(1.6, 3.0), amt=0.7); rays(P, (576, 250), YEL, n=10, t=t * 6, w=0.46, a=0.55, r0=60); w = 130 + 210 * k * (1 + 0.04 * math.sin(f * 2))
        fire(P, (576, 560), (w * 1.7, 900), t * 3.2, HOT, sc=0.8, lo=0.16, mode=1); column(P, 576, 540, w * 0.72, w * 0.62, YEL, 1, None, f, 0.10); column(P, 576, 540, w * 0.52, w * 0.42, PALE, 1, None, f + 9, 0.10); column(P, 576, 540, w * 0.26, w * 0.20, '#ffffff', 1, None, f + 5, 0.08)
        for i in range(7): z = (i / 7 + t * 1.3) % 1; fring(P, (576, 500 - z * 560), w * (1.15 + 0.5 * z), t * 3 + i, 13, 0.20, seed=i, a=1 - z * 0.4, flames=14)
        fire(P, (0, 330), (1, 260), t * 2.4, HOT, sc=1.0, lo=0.55, mode=2); shards(P, (576, 420), 30, 7, 140 + 560 * k, 28, [BLACK, '#5c1a18', CRIM], ang=(190, 350), spin=s * 0.2); P.c.restore(); outline(P, fig, YEL, 4, x=x, y=y); P.put(fig, x, y); embers(P, 110, 6, t, PALE, up=(0.1, -1), size=(1.4, 5), speed_=1.8); speed(P, (576, 200), BLACK, 40, 560, seed=f // 2, a=0.7); tone(P, '#6a0f16', 7, 0.3, lo=0.55); vignette(P, 0.4)
        if s < 4: flash(P, '#ffffff', 1 - s / 4)
        if f >= 114: flash(P, PALE, (f - 113) / 4)
    return P.pil()
