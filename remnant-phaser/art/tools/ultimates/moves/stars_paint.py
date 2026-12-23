from fx import *
LENGTH = 120
NAME, REF, VERSE = 'The Stars in Their Courses', 'Judges 5:20', 'They fought from heaven; the stars in their courses fought against Sisera.'
INK = dict(shade=(0.34, 0.26, 0.56), rim=(1, 0.90, 0.62), dark=0.35, width=2.4)
NIGHT, VIO, TEAL, GOLD, PALE, INKD = '#0c0a2a', '#3a1f6e', '#1f8f92', '#ffd36a', '#fff8dc', '#08061a'
DRAW = sorted({f for f in range(LENGTH) if 11 <= f < 17 or 20 <= f < 42 or 68 <= f < 102 or f >= 116 or f % 2 == 0})
CUES = [(0, 'charge', 0.5), (13, 'parry', 0.5), (20, 'jump', 1.0), (30, 'bowDraw', 0.8), (37, 'bowRelease', 1.0), (38, 'dash', 0.8), (46, 'markLock', 0.8), (68, 'arrowRain', 0.9), (70, 'swingHeavy', 1.0), *[(79 + 2 * i, 'hitHeavy', 0.7) for i in range(7)], (94, 'execute', 1.0), (96, 'bossSlam', 1.0)]


def foe(f):
    if 78 <= f < 96: j = f - 78; return dict(x=600 + (f % 2) * 8 - 4, y=446, h=230, tilt=(-1) ** (j // 2) * (3 + j * 0.5), look='lit' if j >= 14 else 'ink', rim=GOLD)


def heaven(P, t, spin=0.0, c=(576, 60), a=1.0, dense=220):
    """The night, and the stars going round in it."""
    sky(P, NIGHT, VIO, '#d8587a', '#1c1250', t=t * 0.5, sc=(2.0, 4.5), amt=0.6); g = R(12)
    for i in range(dense):
        r, th, s = 40 + 900 * g.uniform() ** 0.7, g.uniform(0, 6.283) + spin * 0.25, g.uniform(0.8, 2.6); arc = 0.02 + spin * 0.16; q = [(c[0] + math.cos(th - arc * u) * r, c[1] + math.sin(th - arc * u) * r) for u in np.linspace(0, 1, 7)]
        if spin > 0.02: taper(P, q[::-1], s * 1.6, GOLD if i % 5 == 0 else PALE, 0.8 * a, head=0.95)
        disc(P, q[0], s, PALE, a)


FIG = [((-250, 40), (-200, -60), (-120, -130), (0, -160), (120, -130), (200, -60), (250, 40)), ((-250, 40), (0, 80), (250, 40)), ((0, 80), (0, -30), (0, -160), (0, -260)), ((-26, -225), (0, -260), (26, -225))]   # a bow and its shaft


def constellation(P, c, k, s=1.0, rot=0.0, a=1.0):
    """The bow of stars, drawn star to star."""
    th = math.radians(rot); M = np.array([[math.cos(th), -math.sin(th)], [math.sin(th), math.cos(th)]]); n = sum(len(l) - 1 for l in FIG); at = k * n; i = 0
    for l in FIG:
        q = [np.array(c) + M @ (np.array(p) * s) for p in l]
        for u, v in zip(q, q[1:]):
            m = clamp(at - i); i += 1
            if m > 0: lights(P, [u, u + (v - u) * m], GOLD, 2.4, a); star(P, u, 13 * s, PALE, a, glowc=GOLD)
            if m >= 1: star(P, v, 17 * s, PALE, a, glowc=GOLD)


def falling(P, seed, t, n, ang=112, ln=300, w=11, a=1.0, area=(-100, 1300)):
    """Stars coming down as arrows."""
    g = R(seed); d = np.array([math.cos(math.radians(ang)), math.sin(math.radians(ang))])
    for i in range(n):
        k = (g.uniform() + t * g.uniform(2.0, 3.0)) % 1; b = np.array([g.uniform(*area), -200]) + d * k * 980; s = g.uniform(0.5, 1.2); taper(P, [b - d * ln * s, b - d * ln * s * 0.4, b], w * s, GOLD, 0.8 * a, None, 0, 0.92); taper(P, [b - d * ln * s * 0.7, b], w * 0.5 * s, PALE, a, None, 0, 0.92); star(P, b, 24 * s, PALE, a, rot=f_(i), glowc=GOLD)


def f_(i): return (i * 37) % 90


def paint(f, L, cam, say):
    fig = L.get('fig'); P = Page(INKD); t = f / 24
    if f < 20:
        heaven(P, t, t * 0.6, (900, 40)); rays(P, (900, 60), VIO, n=6, t=t, w=0.5, a=0.5); f < 11 and streaks(P, 186, '#a88ae0', 14, 3, t * 1.4, w=(1, 3.5), a=0.6); f >= 12 and speed(P, (640, 240), INKD, 80, 430, seed=f // 2, a=0.9); P.put(fig)
        if 12 <= f < 19: e = cam('eyeL'); k = 1 - abs(f - 14.5) / 4.5; k > 0 and star(P, e, 210 * k, PALE, thin=0.03, glowc=GOLD)
        tone(P, '#1c0f48', 6, 0.4, lo=0.35); vignette(P, 0.6)
        if f == 13: impact(P, INKD, PALE, 0.36)
    elif f < 44:
        s = f - 20; heaven(P, t, 0.4, (760, -40)); tip, nk = cam('arrow'), cam('nock'); gy = cam((0, 0, -0.2))[1]
        streaks(P, 97, '#bba6f0', 40, 4, (-t * 3) % 50, w=(1, 5), ln=(200, 700), a=0.65 * clamp(1 - (s - 4) / 12) + 0.12)
        if s < 17:
            k = clamp((s - 6) / 10); glow(P, tip, 60 + 230 * k, GOLD, 0.9 * k); rays(P, tip, GOLD, n=9, t=t * 3, w=0.5, a=0.5 * k, r0=20)
            for i in range(18): an = i * 0.35 + t * 7; r = (1 - ((i / 18 + t * 2.2) % 1)) * 260 * k; disc(P, tip + np.array([math.cos(an), math.sin(an)]) * r, 3.2, PALE, k)
        outline(P, fig, PALE, 3); P.put(fig)
        if s < 17: star(P, tip, 20 + 80 * clamp((s - 6) / 10), PALE, rot=t * 200, glowc=GOLD)
        else:
            d = np.array([0.42, -1.0]); d /= np.linalg.norm(d); b = cam('gripL'); q = clamp((s - 16) / 3); lights(P, [b, b + d * 900 * q], GOLD, 13 * (1 - (s - 17) / 9), 1); ring(P, b + d * 60, 60 + (s - 17) * 46, 9, PALE, 1 - (s - 17) / 7, 0.35, -23); s < 21 and glow(P, b, 340, PALE, 1 - (s - 17) / 5)
        tone(P, '#1c0f48', 6, 0.35, lo=0.45); vignette(P, 0.5)
        if s == 18: impact(P, INKD, PALE, 0.42)
    elif f < 68:   # heaven answers
        s = f - 44; k = s / 23; c = (576, 176); heaven(P, t, 0.4 + ease(k, 'in') * 7, c, dense=300); s < 6 and glow(P, c, 700, PALE, 1 - s / 6)
        for i, r in enumerate((250, 300, 372)): ring(P, c, r, 2.2, GOLD, 0.75 * clamp((s - 3 - i * 2) / 4)); g = 12 * (i + 2); [P.c.drawLine(*map(float, np.array(c) + np.array([math.cos(u), math.sin(u)]) * r), *map(float, np.array(c) + np.array([math.cos(u), math.sin(u)]) * (r + (16 if j % 3 == 0 else 8))), pen(GOLD, 0.75 * clamp((s - 3 - i * 2) / 4), stroke=2)) for j in range(g) for u in [2 * math.pi * j / g + (t * (0.5 if i % 2 else -0.5))]]
        constellation(P, (c[0], c[1] + 30), clamp((s - 4) / 13), 0.66, rot=180 * ease((s - 17) / 6), a=1); poly(P, [(0, H), (0, 470), (260, 452), (576, 462), (900, 450), (W, 468), (W, H)], INKD); outline(P, fig, GOLD, 2); P.put(fig); tone(P, '#1c0f48', 6, 0.3, lo=0.5); vignette(P, 0.5)
    elif f < 78:
        s = f - 68; heaven(P, t, 1.4, (300, -60)); falling(P, 3, t, 20 if s > 4 else 0, 60, 420, 9); speed(P, (640, 250), INKD, 60, 500, seed=f // 2, a=0.85); x, y = shake(f, 6 if s > 3 else 0); outline(P, fig, GOLD, 3, x=x, y=y); P.put(fig, x, y); tone(P, '#1c0f48', 7, 0.35, lo=0.5); vignette(P, 0.45)
        if s == 4: impact(P, INKD, PALE, 0.42)
    elif f < 96:   # the rain of them
        s = f - 78; x, y = shake(f, 9); P.c.save(); P.c.translate(x, y); heaven(P, t, 2.2, (300, -120)); falling(P, 5, t, 26, 106, 360, 10, 0.75); ground(P, 432, '#140e34', GOLD, tone_='#4a3a86'); g = R(f // 2)
        for i in range(5): q = (g.uniform(300, 900), g.uniform(436, 500)); r = g.uniform(40, 110); glow(P, q, r * 1.6, GOLD, 0.9); poly(P, [(q[0] - r * 0.24, q[1]), (q[0], q[1] - r * 2.4), (q[0] + r * 0.24, q[1])], PALE); ring(P, q, r, 7, PALE, 0.9, 0.26); shards(P, q, 7, f // 2 * 9 + i, r * 1.3, 11, ['#4a3a86', GOLD], ang=(200, 340))
        P.c.restore(); d = np.array([-0.30, 1.0]); d /= np.linalg.norm(d)
        for i in range(7):   # seven strike home
            k = s - 1 - i * 2
            if 0 <= k < 3: a, b = np.array([600.0 + (i - 3) * 22, 330.0]), 0; b = a - d * 900; lights(P, [b, a], GOLD, 15 - 5 * k, 1 - k / 3); star(P, a, 150 - 34 * k, PALE, 1, rot=i * 29, glowc=GOLD)
        speed(P, (600, 320), INKD, 50, 460, seed=f, a=0.7); tone(P, '#1c0f48', 7, 0.3, lo=0.5); vignette(P, 0.45)
        if s >= 14: flash(P, PALE, (s - 13) / 4.5)
    else:
        s = f - 96; k = ease(s / 24, 'out'); c = (420, 262); heaven(P, t, 1.0, (420, 262)); rays(P, c, GOLD, n=11, t=t * 3, w=0.45, a=0.75, r0=50); glow(P, c, 560, GOLD, 1 - 0.5 * k); star(P, c, 420 + 200 * k, PALE, 1 - 0.4 * k, rot=k * 12, thin=0.07, glowc=PALE); star(P, c, 260 + 160 * k, GOLD, 1 - 0.3 * k, rot=45 - k * 14, thin=0.09); ring(P, c, 130 + 620 * k, 24 * (1 - k) + 3, PALE, 1 - 0.6 * k, 0.9)
        g = R(6)
        for i in range(44): th, r = g.uniform(0, 6.28), (120 + 620 * k) * g.uniform(0.35, 1); star(P, (c[0] + math.cos(th) * r, c[1] + math.sin(th) * r), g.uniform(8, 26), PALE if i % 2 else GOLD, 1 - 0.3 * k, rot=g.uniform(0, 90) + k * 90)
        x, y = shake(f, 11 * (1 - k)); outline(P, fig, PALE, 3, x=x, y=y); P.put(fig, x, y); embers(P, 50, 4, t, PALE, up=(-0.1, 0.9), size=(1.2, 4), speed_=0.6); tone(P, VIO, 7, 0.35, lo=0.5); vignette(P, 0.4)
        if s < 4: flash(P, PALE, 1 - s / 4)
        if f >= 116: flash(P, PALE, (f - 115) / 4)
    return P.pil()
