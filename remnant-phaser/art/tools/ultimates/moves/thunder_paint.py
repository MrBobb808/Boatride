from fx import *
from lightnings_paint import night, crawl, LIMB, NIGHT, NAVY, BLUE, VIO, EL, PALE, AMB
LENGTH = 120
NAME, REF, VERSE = 'The Thunder of His Power', 'Job 26:14', 'but the thunder of his power who can understand?'
INK = dict(shade=(0.24, 0.24, 0.50), rim=(0.6, 0.92, 1), dark=0.35, width=2.4)
DRAW = sorted({f for f in range(LENGTH) if f < 20 or 48 <= f < 100 or f >= 116 or f % 2 == 0})
CUES = [(0, 'swing', 0.5), (6, 'charge', 0.8), (13, 'thunder', 0.9), (24, 'jump', 0.6), (38, 'galeCharge', 1.0), (48, 'dash', 1.0), (66, 'dash', 0.8), (76, 'execute', 1.0), (77, 'thunder', 1.0), (92, 'rumble', 0.8)]


def foe(f):
    if 66 <= f < 76: return dict(x=600, y=478, h=150, tilt=0, look='ink', rim=EL)
    if 76 <= f < 88: j = f - 76; return dict(x=600, y=470, h=250 - j * 5, tilt=(-1) ** f * 4, look='lit' if j < 4 else 'ink', rim=PALE)


def moon(P, at, r): glow(P, at, r * 3.2, EL, 0.5); disc(P, at, r * 1.06, EL); disc(P, at, r, PALE); [disc(P, (at[0] + x * r, at[1] + y * r), q * r, '#c4e6f6') for x, y, q in ((-0.35, -0.2, 0.2), (0.25, 0.3, 0.26), (0.4, -0.35, 0.12), (-0.2, 0.5, 0.1))]


def paint(f, L, cam, say):
    fig = L.get('fig'); P = Page(NIGHT); t = f / 24
    if f < 24:
        h = cam('handR'); hit = f >= 13; k = clamp((f - 13) / 9); night(P, t * (1 if not hit else 2), hy=492, bright=0.25 if hit else 0)
        for i in range(8): bank(P, [(i * 160 + 30 - (30 if i % 2 else 0), 6 + 26 * (i % 2), 92)], '#27357a' if not hit else '#4a6cc8', '#0c1338', '#03050f', seed=i)
        if hit:
            x, y = shake(f, 10 * (1 - k)); P.c.save(); P.c.translate(x, y); rays(P, h, EL, n=9, t=t * 3, w=0.5, a=0.30, r0=60); w = 24 * (1 - 0.6 * k)
            [bolt(P, (h[0] + d, -30), h, 20 + i + (f // 2) * 5, w * s, PALE, c, 0.12, 5) for i, (d, s, c) in enumerate(((160, 0.45, VIO), (-190, 0.45, VIO), (30, 1, EL)))]; outline(P, fig, PALE if f < 16 else EL, 4); P.put(fig); glow(P, h, 150, EL, 0.6); star(P, h, 150 - 60 * k, PALE, rot=f * 9); [ring(P, h, 50 + ((f - 13) * 26 + i * 60) % 240, 8, PALE, 0.8 * (1 - ((f - 13) * 26 + i * 60) % 240 / 240)) for i in range(3)]; crawl(P, cam, f, LIMB, 11, 120, 3.2); crack(P, (cam('footL') + cam('footR')) / 2 + (0, 12), 11, 4, 130 + 330 * k, '#02030a', 8, 0.16, 1, EL); P.c.restore()
        else: outline(P, fig, EL, 3); P.put(fig); f > 5 and crawl(P, cam, f, ('handR', 'gripR'), 4, 60, 2.4); f > 8 and [bolt(P, (h[0] + d, 60), (h[0] + d * 0.6, 60 + (f - 8) * 16), f + d, 3, PALE, EL, 0.2, 2, 0.8) for d in (-220, 140)]
        tone(P, '#0b1650', 6, 0.32, lo=0.5); vignette(P, 0.55)
        if f == 13: impact(P, NIGHT, PALE, 0.42)
        if f > 21: flash(P, EL, (f - 21) / 5)
    elif f < 48:   # over the clouds, under the moon
        s = f - 24; sky(P, '#04061a', '#141c62', '#4f58c8', '#070b26', t=t * 0.5, sc=(1.6, 3.4), amt=0.5); stars(P, 130, 4, t, 0.9); up = 260 * (1 - ease(s / 9, 'out')); moon(P, (330, 180 + up * 0.35), 122)
        for lay, (y, cl, dk, r) in enumerate(((372, '#5a72d8', '#2a3796', 74), (430, '#8fb0f4', '#3c50b8', 100))): bank(P, [(i * 150 - 60 + 60 * lay - s * (0.8 + lay), y + up * (0.7 + 0.3 * lay) + 18 * math.sin(i * 2.1 + lay), r) for i in range(10)], cl, dk, '#070b26', seed=lay + 2)
        if s < 8: lights(P, [cam('hips') + (0, 40), (cam('hips')[0] - 10, 560)], EL, 26 * (1 - s / 8))
        h = cam('handR'); k = clamp((s - 10) / 13); k > 0 and glow(P, h, 120 + 170 * k, EL, 0.7); outline(P, fig, EL, 3); P.put(fig); crawl(P, cam, f, LIMB, 4, 80, 2.4)
        if k > 0: [bolt(P, h + np.array([math.cos(a), math.sin(a)]) * (90 + 260 * k), h, f // 2 * 11 + i, 2.5 + 4 * k, PALE, EL if i % 3 else VIO, 0.2, 2, 0.95) for i, a in enumerate(np.linspace(0, 6.28, 9)[:-1] + s * 0.13)]; disc(P, h, 10 + 20 * k, EL); disc(P, h, 7 + 15 * k, '#ffffff'); star(P, h, 60 + 150 * k, PALE, rot=f * 6, glowc=EL)
        bank(P, [(i * 230 - 40 - s * 5, 536 + up, 104) for i in range(7)], '#d6e6ff', '#6a86e0', '#070b26', seed=9); tone(P, '#141c62', 6, 0.28, lo=0.5); vignette(P, 0.45)
        if s < 4: flash(P, EL, 0.6 - s * 0.15)
    elif f < 66:   # down through them
        s = f - 48; k = s / 17; c = (590, 210); sky(P, '#0a1040', '#2a3cb0', '#6f8cf0', '#060a26', t=t * 6, sc=(1.5, 2.5), amt=0.7); rays(P, c, EL, n=11, t=t * 5, w=0.45, a=0.4, r0=30); g = R(8)
        for i in range(10): q = (g.uniform() + s * 0.07) % 1; th = g.uniform(0, 6.28); r = 60 + 900 * q ** 2.2; bank(P, [(c[0] + math.cos(th) * r, c[1] + math.sin(th) * r * 0.7, 24 + 150 * q ** 1.6)], '#c4d8ff', '#4a62cc', '#060a26', seed=i, w=3)
        speed(P, c, PALE, 40, 130, seed=f, w=(1, 7), a=0.7); speed(P, c, NIGHT, 70, 210 + 130 * k, seed=f + 40, w=(3, 18), a=0.95)
        for sg in (-1, 1): bolt(P, c, (576 + sg * 640, 30 + 60 * sg), f // 2 + sg, 8, PALE, EL, 0.14, 4)
        x, y = shake(f, 3 + 7 * k); outline(P, fig, EL, 4, x=x, y=y); P.put(fig, x, y); h = cam('gripR'); glow(P, h, cam.size('handR', 0.40), EL, 0.5); crawl(P, cam, f, ('gripR', 'handR', 'gripR', 'chest'), 5, cam.size('handR', 0.24), 2 + 2 * k)
        for i in range(3): r = cam.size('handR', 0.20 + 0.12 * i + 0.04 * (f % 3)); ring(P, h, r, 5 + 5 * k, PALE if i == 0 else EL, 0.8 - 0.2 * i, 0.9)
        tone(P, '#0a1040', 7, 0.3, lo=0.5); vignette(P, 0.45); s < 2 and flash(P, EL, 0.35 - 0.15 * s)
    elif f < 76:   # a line drawn from heaven to earth
        s = f - 66; k = (s + 1) / 10; night(P, t, hy=476, bright=0.15); bank(P, [(i * 130 - 20, 34 + 14 * (i % 2), 92) for i in range(10)], '#4a62cc', '#141c62', '#03050f', seed=3); head = np.array([600 + 250 * (1 - k), 20 + 300 * k ** 1.7]); a = np.array([866.0, -30.0]); disc(P, (840, 44), 86, EL, 0.5, 30); rays(P, (840, 30), EL, n=8, t=t, w=0.4, a=0.25)
        taper(P, [a, (a + head) / 2, head], 74, BLUE, 1, None, 0, 0.9); taper(P, [a, (a + head) / 2, head], 44, EL, 1, None, 0, 0.92); taper(P, [a, (a + head) / 2, head], 20, '#ffffff', 1, None, 0, 0.94); [bolt(P, a, head, f * 3 + i, 4, PALE, EL if i else VIO, 0.16, 4) for i in range(2)]; star(P, head, 150 + 90 * k, PALE, rot=f * 17, glowc=EL); glow(P, (600, 478), 130 + 420 * k, EL, 0.5 * k); g = R(6)
        for i in range(16): shards(P, (g.uniform(350, 850), 476 - g.uniform(0, 150) * k), 1, i, 1, g.uniform(6, 15), [NAVY, BLUE], spin=s * 0.3 + i, line=EL)
        crack(P, (600, 484), 9, 8, 60 + 240 * k, '#02030a', 7, 0.14, 1, EL); tone(P, '#0b1650', 6, 0.3, lo=0.5); vignette(P, 0.5)
    elif f < 88:   # it arrives
        s = f - 76; c = (600, 470); k = ease(s / 11, 'out'); x, y = shake(f, 16 - s); P.c.save(); P.c.translate(x, y); sky(P, NAVY, BLUE, EL, NIGHT, t=t * 4, sc=(1.5, 3), amt=0.6); rays(P, c, PALE, n=12, t=t * 5, w=0.45, a=0.35, r0=60); column(P, 600, 480, 90 * (1 - k * 0.6), 74 * (1 - k * 0.6), EL, 1, None, f, 0.10); column(P, 600, 480, 52 * (1 - k * 0.6), 40 * (1 - k * 0.6), '#ffffff', 1, None, f + 5, 0.10); r = 130 + 400 * k
        P.c.save(); P.c.clipRect(skia.Rect(-50, -200, W + 50, 480)); disc(P, c, r + 16, BLUE); disc(P, c, r, EL, 0.92); disc(P, c, r * 0.80, '#8fe6ff'); disc(P, c, r * 0.55, PALE)
        for i in range(12): a = math.pi + math.pi * (i + 0.5) / 12 + 0.06 * math.sin(f + i); d = np.array([math.cos(a), math.sin(a)]); bolt(P, np.array(c) + d * 60, np.array(c) + d * (r + 30), f // 2 * 13 + i, 5, '#ffffff', VIO if i % 3 == 0 else BLUE, 0.16, 3)
        for i in range(9): a = math.pi * 1.05 + i * 0.36; b = a + 0.36; q = lambda z: np.array(c) + np.array([math.cos(z), math.sin(z)]) * r; bolt(P, q(a), q(b), f + i, 7, '#ffffff', EL, 0.10, 2)
        P.c.restore(); poly(P, [(-40, 478), (W + 40, 474), (W + 40, H + 30), (-40, H + 30)], NIGHT); taper(P, [(-60, 478), (600, 476), (W + 60, 474)], 13, PALE); crack(P, (600, 486), 15, 8, 300 + 420 * k, '#02030a', 11, 0.10, 1, EL); shards(P, (600, 460), 34, 7, 150 + 520 * k, 30, [NAVY, BLUE, NIGHT], ang=(195, 345), spin=s * 0.35, line=EL); P.c.restore(); speed(P, (600, 400), NIGHT, 50, 520, seed=f, w=(3, 14), a=0.8); tone(P, '#0b1650', 7, 0.28, lo=0.55)
        if s in (1, 2): impact(P, NIGHT, PALE, 0.42)
        if s > 7: flash(P, PALE, (s - 7) / 4.4)
    else:   # the clouds driven back in a ring, and he gets up
        s = f - 88; k = ease(s / 24, 'out'); hy = 408; sky(P, '#060a26', '#16206e', '#4f7ce0', '#050818', t=t * 0.4, sc=(1.7, 3.6), amt=0.5); stars(P, 120, 4, t, 0.9 * k, box=(150, 0, 1000, 230)); glow(P, (576, 110), 420, EL, 0.35); n = 30
        for half in (0, 1):
            Q = [(576 + math.cos(a) * (300 + 290 * k) , 120 + math.sin(a) * (54 + 46 * k), 72 + 14 * math.sin(a)) for a in np.linspace(math.pi, 2 * math.pi, 17) + (math.pi if half else 0)]; bank(P, Q, '#a8c4ff' if half else '#6a86e0', '#33469c', '#050818', seed=half + 1)
        [bolt(P, (x, 170), (x + d, hy), int(f // 3) * 5 + i, 4, PALE, VIO, 0.14, 3, 0.9) for i, (x, d) in enumerate(((170, 30), (1010, -40))) if (f // 3 + i) % 3 == 0]
        poly(P, [(0, hy), (W, hy - 4), (W, H), (0, H)], NIGHT); taper(P, [(-40, hy), (576, hy - 2), (W + 40, hy - 4)], 6, EL); ring(P, (576, 470), 250 + 60 * k, 20, '#02030a', 1, 0.20); ring(P, (576, 466), 250 + 60 * k, 6, EL, 1, 0.20); crack(P, (576, 474), 17, 12, 620, '#02030a', 9, 0.12, 1, EL); q = cam('handR')
        s < 14 and [bank(P, [(576 + sg * (210 + 130 * k + 74 * i), 478 - 16 * k, max(4, (72 - 5 * i) * (1 - s / 15))) for i in range(6)], '#8fb4e8', BLUE, NIGHT, seed=5 + sg, a=1) for sg in (-1, 1)]
        outline(P, fig, EL, 3); P.put(fig); s < 16 and glow(P, q, 170 * (1 - s / 17), EL, 0.8); crawl(P, cam, f, LIMB, 7 if s < 14 else 3, 90, 2.6)
        g = R(5)
        for i in range(18): z = (g.uniform() + t * 0.35) % 1; shards(P, (g.uniform(120, 1030), 480 - 330 * z), 1, i, 1, g.uniform(5, 13), [NAVY, BLUE], spin=t * 2 + i, line=EL, a=1 - z)
        tone(P, '#0b1650', 6, 0.3, lo=0.5); vignette(P, 0.5)
        if s < 5: flash(P, PALE, 1 - s / 5)
        if f >= 116: flash(P, PALE, (f - 115) / 4)
    return P.pil()
