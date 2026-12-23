from fx import *
from seven_paint import fring, HOT, BLACK, CRIM, OR, YEL, PALE
LENGTH = 120
NAME, REF, VERSE = 'Chariot of Fire', '2 Kings 2:11', 'behold, there appeared a chariot of fire, and horses of fire'
INK = dict(shade=(0.46, 0.18, 0.26), rim=(1, 0.76, 0.34), dark=0.35, width=2.4)
DRAW = sorted({f for f in range(LENGTH) if 10 <= f < 20 or 24 <= f < 98 or f >= 116 or f % 2 == 0})
CUES = [(0, 'fire', 0.6), (13, 'fire', 1.0), (24, 'execute', 0.9), (28, 'dash', 0.9), *[(46 + 5 * i, 'hoof', 0.8) for i in range(6)], (58, 'swing', 0.6), (74, 'swingHeavy', 1.0), (78, 'execute', 1.0), (79, 'bossSlam', 1.0), (92, 'fire', 1.0)]


def foe(f):
    if 58 <= f < 78: k = (f - 58) / 20; return dict(x=1500 - 470 * k ** 0.7, y=458, h=250, tilt=0, look='ink', rim=OR)
    if 78 <= f < 86: j = f - 78; return dict(x=640 + j * 8, y=450, h=290, tilt=10 + j * 3, look='lit' if j < 4 else 'ink', rim=PALE)


def mane(P, cam, i, t, s):
    """Fire where the mane and the tail would be: tongues that stream back."""
    q = [cam(k + '_' + str(i)) for k in ('poll', 'crest', 'withers')]; d = cam('dock_' + str(i)); back = cam('withers_' + str(i)) - cam('nose_' + str(i)); back /= np.linalg.norm(back) + 1e-6; up = np.array([0.0, -1.0])
    for m, c in ((1.0, HOT[0]), (0.78, HOT[1]), (0.5, HOT[2]), (0.24, HOT[3])):
        for j in range(9):
            u = j / 8 * 2; a = int(min(1, u)); b = q[a] + (q[a + 1] - q[a]) * (u - a); l = s * (0.85 + 0.35 * math.sin(j * 2.1 + i)) * m; w = math.sin(t * 17 + j * 1.3) * 0.16
            taper(P, [b - back * s * 0.05, b + (back * 0.75 + up * (0.42 + w)) * l * 0.5, b + (back * 1.15 + up * (0.16 - w)) * l], s * 0.34 * m, c, 1, head=0.25)
        for j in range(5):
            l = s * (1.5 + 0.4 * math.sin(j * 1.7 + i)) * m; w = math.sin(t * 13 + j) * 0.22; taper(P, [d, d + (back + up * (0.32 - j * 0.12 + w)) * l * 0.45, d + (back * 1.0 + up * (-0.02 - j * 0.10 - w)) * l], s * 0.36 * m, c, 1, head=0.3)


def burning(team, t):
    """The team with fire running over it."""
    Q = Page('#ff8a24'); Q.shade(FIRE, t=t * 1.6, dir=(2.2, 0.5), sc=1.5, lo=0.18, c0=rgb('#e0401a'), c1=rgb('#ff7a1e'), c2=rgb('#ffb02e'), c3=rgb('#fff3b8'), o=(576, 260), ext=(1200, 700), mode=0)
    a = Q.array()[..., :3].astype(np.float32); k = team.astype(np.float32); al = k[..., 3:] / 255; lum = (k[..., :3].max(-1, keepdims=True) / 255) / np.maximum(al, 0.01); out = team.copy(); out[..., :3] = (k[..., :3] * 0.45 + a * al * 0.55 * lum.clip(0, 1)).clip(0, 255); return out


def paint(f, L, cam, say):
    fig, tm = L.get('fig'), L.get('team'); P = Page(BLACK); t = f / 24
    if f < 24:
        c = cam((0, 0, 0)); go = f >= 12; k = clamp((f - 12) / 8); sky(P, '#1c070c', '#5c0f18', '#c8401a', '#2c0910', t=t, sc=(2.0, 4.0), amt=0.75); y = min(500, c[1] - 14); ground(P, y, BLACK, OR, tone_='#4a1418'); glow(P, (c[0], y), 520, OR, 0.35 + 0.4 * k)
        if go: fire(P, (576, y + 10), (330 + 420 * k, 560 * k), t * 2.4, HOT, sc=1.0, lo=0.24, mode=1); [fire(P, (x, y + 20), (150, 420 * k), t * 2.8 + x, HOT, sc=1.4, lo=0.22, mode=1) for x in (150, 1000)]
        fring(P, (c[0], y + 4), 90 + 400 * k if go else 70 + f * 7, t * 3, 14, 0.16, part=1 if go else clamp(f / 8), seed=2, flames=24); x, yy = shake(f, 8 if 12 <= f < 18 else 0); outline(P, fig, YEL, 3, x=x, y=yy); P.put(fig, x, yy); fring(P, (c[0], y + 6), 90 + 400 * k if go else 70 + f * 7, t * 3, 10, 0.16, part=0.5, seed=3, flames=20, start=0)
        embers(P, 70, 5, t, YEL, up=(0.1, -1), speed_=1.2); tone(P, '#3a0a12', 6, 0.32, lo=0.45); vignette(P, 0.5)
        if f == 12: impact(P, BLACK, PALE, 0.42)
        if f >= 21: flash(P, PALE, (f - 20) / 4)
    elif f < 46:
        s = f - 24; k = s / 21; c = (420, 180); sky(P, '#5c0f18', '#d2421a', '#ffb02e', '#8e1420', t=t * 3, sc=(1.4, 3.2), amt=0.7); rays(P, c, YEL, n=9, t=t * 4, w=0.5, a=0.45, r0=60); fire(P, (400, 540), (760, 640), t * 2.6, HOT, sc=0.8, lo=0.32, mode=1); poly(P, [(0, 452), (W, 436), (W, H), (0, H)], '#2c0910'); glow(P, (500, 440), 560, OR, 0.6); x, y = shake(f, 6); P.c.save(); P.c.translate(x, y)
        P.put(fig); b = burning(tm, t); S = cam.size('poll_0', 0.62); [mane(P, cam, i, t, cam.size(f'poll_{i}', 0.62)) for i in (1, 0)]; outline(P, tm, PALE, 3); P.put(b)
        for i in (0, 1): e = cam(f'eye_{i}'); star(P, e, cam.size(f'eye_{i}', 0.16), '#ffffff', glowc=PALE); n = cam(f'nose_{i}'); [puff(P, n + np.array([20 + 26 * j, 14 + 16 * j]), 11 + 8 * j, f // 3 + j, '#ffd9a0', '#d2601e', CRIM, 0.8, n=6, w=2) for j in range(2) if (f // 4 + i) % 2 == 0]
        for i in (0, 1):
            for h in range(4): q = cam(f'hoof{h}_{i}'); fire(P, q + (0, 16), (34, 80), t * 4 + h, HOT, sc=3, lo=0.3, mode=1)
        P.c.restore(); speed(P, c, BLACK, 60, 540, seed=f // 2, w=(3, 14), a=0.8); embers(P, 90, 6, t, PALE, up=(0.7, -0.4), size=(1.5, 5.5), speed_=2.0); tone(P, '#6a0f16', 7, 0.3, lo=0.5); vignette(P, 0.45)
        if s < 4: flash(P, PALE, 1 - s / 4)
    elif f < 78:
        s = f - 46; sky(P, '#2c0910', '#a8241a', '#ff8a24', '#5c0f18', t=t * 7, sc=(0.8, 7), amt=0.75); g = R(4); hy = 418
        for lay, (cl, v, hh) in enumerate((('#5c1018', 26, 150), ('#340a12', 46, 95))): q = [(0, hy), *[(x, hy - hh * (0.35 + 0.65 * abs(math.sin((x + s * v) * 0.0061 * (lay + 1) + lay)) * (0.6 + 0.4 * math.sin((x + s * v) * 0.021)))) for x in range(0, W + 20, 20)], (W, hy)]; poly(P, q, cl)
        streaks(P, 180, '#ffd08a', 26, 3, t * 5, w=(1, 5), ln=(260, 800), a=0.5, band=300); ground(P, hy, BLACK, YEL, tone_='#8a2a1a', sweep=-s * 170); x, y = shake(f, 4); P.c.save(); P.c.translate(x, y); S = cam.size('poll_0', 0.62); car = cam('carB')
        # the road burns behind the wheels
        for j in range(16): z = j / 16; fire(P, (car[0] - 40 - z * 560, 466), (74, 120 + 110 * math.sin(z * 3.0) + 20 * math.sin(f + j * 2)), t * 3 + j, HOT, sc=1.7, lo=0.26, mode=1)
        mane(P, cam, 1, t, S); P.put(fig); outline(P, fig, YEL, 2); P.put(fig); outline(P, tm, PALE, 3); P.put(burning(tm, t)); mane(P, cam, 0, t, S)
        for i in (1, 0):
            for h in range(4):
                q = cam(f'hoof{h}_{i}')
                if q[1] > 425: fire(P, q + (-8, 14), (46, 90), t * 4 + h, HOT, sc=2.6, lo=0.26, mode=1); star(P, q, 26, PALE, rot=f * 31)
            e = cam(f'eye_{i}'); i == 0 and star(P, e, 22, '#ffffff', glowc=PALE)
        P.c.restore(); embers(P, 90, 6, t, PALE, up=(-1.6, -0.25), size=(1.5, 5), speed_=2.4); speed(P, (900, 260), BLACK, 40, 600, seed=f // 2, w=(2, 10), a=0.7); tone(P, '#3a0a12', 7, 0.3, lo=0.5); vignette(P, 0.45)
    elif f < 92:   # through them
        s = f - 78; c = (640, 290); x, y = shake(f, 14 - s); P.c.save(); P.c.translate(x, y); sky(P, '#8e1420', '#ff7a1e', '#ffc83a', '#d2421a', t=t * 5, sc=(1.4, 3), amt=0.7); rays(P, c, PALE, n=12, t=t * 7, w=0.46, a=0.7, r0=40); fire(P, c, (380 + 60 * s, 300 + 40 * s), t * 3, HOT, sc=0.8, lo=0.20 + 0.02 * s); u = np.linspace(0, 1, 40); a = -2.6 + u * (2.2 + s * 0.5)
        for w, cl in ((120, HOT[0]), (88, HOT[1]), (54, HOT[2]), (22, '#ffffff')): taper(P, [(-120 + 1500 * v * min(1, 0.3 + s / 5), 420 - 150 * math.sin(v * 3.1)) for v in u], w * (1 - s / 22), cl, 1, head=0.75)
        for i in range(6): th = i * 1.05 + s * 0.4; d = np.array([math.cos(th), math.sin(th)]); taper(P, [np.array(c) + d * 60, np.array(c) + d * (190 + 40 * s)], 34, YEL if i % 2 else PALE, head=0.2)
        shards(P, c, 34, 3, 150 + 62 * s, 26, [BLACK, CRIM, OR], spin=s * 0.4); P.c.restore(); speed(P, c, BLACK, 70, 330, seed=f, w=(3, 16), a=0.85); tone(P, '#6a0f16', 7, 0.3, lo=0.5)
        if s in (1, 2): impact(P, BLACK, PALE, 0.42)
        if s > 9: flash(P, PALE, (s - 9) / 4.5)
    else:   # up by the whirlwind
        s = f - 92; k = ease(s / 27, 'out'); cx = 800; sky(P, '#3a0c1c', '#b8301c', '#ffb02e', '#6a1220', t=t, sc=(1.8, 4.0), amt=0.7); glow(P, (cx, 300), 560, OR, 0.7); poly(P, [(0, 452), (W, 444), (W, H), (0, H)], BLACK); taper(P, [(0, 452), (cx, 446), (W, 444)], 8, YEL, head=0.68)
        for half in (0, 1):   # the far side of each turn, then the near
            for i in range(9): z = i / 8; r = 60 + 190 * z ** 1.2; q = (cx + 46 * math.sin(z * 4 + t * 3), 446 - 470 * z); fring(P, q, r, t * 4 + i, 13 + 9 * z, 0.24, part=0.52, seed=i, flames=30, start=180 * half + (f * 9) % 1 - 4)
            if half == 0: z = 0.15 + 0.75 * k; u = z * 9.5; q = (cx + math.cos(u) * (70 + 150 * z), 440 - 420 * z); st = stamp(200 + (f // 2) % 2, '#ffd36a', 0.45, PALE, 5); stand(P, st, *q, 120 * (1 - 0.35 * z), flip=math.sin(u) > 0, rot=(16 if math.sin(u) > 0 else -16))
        embers(P, 100, 6, t, PALE, up=(0.1, -1), size=(1.4, 5), speed_=1.4); outline(P, fig, YEL, 3); P.put(fig); tone(P, '#3a0a12', 6, 0.3, lo=0.5); vignette(P, 0.45)
        if s < 5: flash(P, PALE, 1 - s / 5)
        if f >= 116: flash(P, PALE, (f - 115) / 4)
    return P.pil()
