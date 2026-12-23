from fx import *
LENGTH = 118
NAME, REF, VERSE = 'Run Like the Lightnings', 'Nahum 2:4', 'they shall run like the lightnings.'
INK = dict(shade=(0.22, 0.24, 0.50), rim=(0.55, 0.92, 1), dark=0.35, width=2.4)
NIGHT, NAVY, BLUE, VIO, EL, PALE, AMB = '#050818', '#0d1440', '#1c3a9e', '#5b3fd0', '#4fd0ff', '#eafcff', '#ffb52e'
DRAW = sorted({f for f in range(LENGTH) if 14 <= f < 18 or 24 <= f < 100 or f >= 114 or f % 2 == 0})
CUES = [(0, 'galeCharge', 0.8), (14, 'parry', 0.7), (26, 'dash', 1.0), *[(32 + 5 * i, 'dash', 0.6) for i in range(6)], *[(34 + 5 * i, 'galeBolt', 0.8) for i in range(6)], (64, 'dash', 0.9), (78, 'execute', 1.0), (86, 'dash', 0.5), (79, 'thunder', 1.0), (100, 'bossSlam', 0.8)]
C = (576, 300)
# Where he comes from at each blow, on the page.
FROM = [(-60, 300), (1210, 60), (250, 580), (1210, 330), (-60, 210), (800, -40)]
HITS = [(590, 262), (570, 250), (575, 190), (580, 232), (566, 262), (580, 250)]


def foe(f):
    if 26 <= f < 32: return dict(x=600, y=430, h=150, tilt=0, look='ink', rim=EL)
    if 32 <= f < 64:
        i = min(5, (f - 32) // 5); j = f - 32 - 5 * i; push = [(1, 0), (-1, -0.3), (0.2, -1), (-1, 0), (1, 0.1), (-0.3, 1)][i]; k = max(0, j - 1) * 9
        return dict(x=[690, 460, 640, 470, 690, 500][i] + push[0] * k, y=[430, 420, 400, 410, 425, 450][i] + push[1] * k, h=300, tilt=[8, -12, -4, -16, 10, -20][i] * (0.4 + 0.3 * j), look='lit' if j == 2 else 'ink', rim=EL)
    if 78 <= f < 86: j = f - 78; return dict(x=600 + j * 4, y=470, h=330, tilt=6 + j * 2, look='lit' if j < 3 else 'ink', rim=PALE)


def night(P, t, sweep=0.0, hy=420, bright=0.0, storm=0.6):
    sky(P, NIGHT, NAVY, BLUE, '#03050f', t=t, sc=(1.8, 4.2), amt=0.8); glow(P, (576, hy), 640, VIO, 0.30 + bright)
    for lay, (cl, v, hh) in enumerate((('#142056', 0.5, 130), ('#0a1030', 1.0, 80))): poly(P, [(0, hy), *[(x, hy - hh * (0.3 + 0.7 * abs(math.sin((x + sweep * v) * 0.0058 * (lay + 1) + lay * 2)) * (0.6 + 0.4 * math.sin((x + sweep * v) * 0.019)))) for x in range(0, W + 20, 20)], (W, hy)], cl)
    poly(P, [(0, hy), (W, hy - 4), (W, H), (0, H)], NIGHT); taper(P, [(-40, hy), (576, hy - 3), (W + 40, hy - 4)], 5, EL)


def crawl(P, cam, f, names, n=7, r=90, w=3.0, seed=0):
    """Lightning that crawls on him: short arcs off his limbs, new every other frame."""
    g = R(seed + f // 2 * 13)
    for i in range(n): q = cam(names[i % len(names)]) + g.normal(0, 14, 2); a = g.uniform(0, 6.28); bolt(P, q, q + np.array([math.cos(a), math.sin(a)]) * g.uniform(0.5, 1.2) * r, f // 2 * 7 + i, w, PALE, EL, 0.26, 2, 0.95, 5, 7)


LIMB = ('handL', 'handR', 'footL', 'footR', 'chest', 'head', 'hips')


def paint(f, L, cam, say):
    fig = L.get('fig'); P = Page(NIGHT); t = f / 24
    if f < 14:
        k = f / 14; night(P, t * 0.6, hy=455); c = cam('chest'); glow(P, c, 420, EL, 0.25 + 0.35 * k); crack(P, cam('footL') + (0, 10), 9, 3, 120 + 260 * k, '#02030a', 7, 0.18, 1, EL); outline(P, fig, EL, 3); P.put(fig); crawl(P, cam, f, LIMB, 5 + int(6 * k), 80 + 70 * k)
        for i in range(12): z = (i / 12 + t * 1.4) % 1; x = (i * 211) % 1150; shards(P, (x, 470 - z * 330), 1, i, 1, 9, [NAVY, BLUE], spin=t * 3 + i, line=EL)
        tone(P, '#0b1650', 6, 0.35, lo=0.45); vignette(P, 0.55)
    elif f < 26:
        s = f - 14; night(P, t, hy=560); speed(P, (640, 230), NIGHT, 90, 400, seed=f // 2, a=0.9); outline(P, fig, EL, 2); P.put(fig); crawl(P, cam, f, ('head', 'chest'), 5, 260, 3.4, 5)
        for e in ('eyeL', 'eyeR'):
            q = cam(e); k = clamp(s / 4); glow(P, q, 78 * k, EL, 0.75); z = 1 - abs(s - 5) / 4; disc(P, q, 7 * k, PALE, 1, 2); z > 0 and star(P, q, 190 * z, PALE, thin=0.035)
        if s > 5: [taper(P, [cam(e), cam(e) + (-160, -14), cam(e) + (-420, -70)], 12 * (s - 5) / 6, EL, 0.9, PLUS, 2, 0.15) for e in ('eyeL', 'eyeR')]
        tone(P, '#0b1650', 6, 0.3, lo=0.45); vignette(P, 0.55)
        if f == 14: impact(P, NIGHT, PALE, 0.40)
    elif f < 32:   # gone; the bolt crosses the hills
        s = f - 26; night(P, t * 2, sweep=s * 60); st = stamp(200, EL, 0.8, PALE, 3); stand(P, st, 170, 474, 190, a=1 - s / 6); q = [(170, 420), (330, 250), (430, 400), (610, 190), (760, 380), (950, 160), (1220, 330)]; n = min(6, s + 2)
        for i in range(max(0, n - 4), n): bolt(P, q[i], q[i + 1], 40 + i, 11 - 1.8 * (n - 1 - i), PALE, EL, 0.13, 3, 1 - 0.2 * (n - 1 - i))
        glow(P, q[n], 260, EL, 0.7); star(P, q[n], 120, PALE, rot=f * 20, glowc=EL); [puff(P, (150 - i * 40, 470), 30 - i * 5, i, '#8fb4e8', BLUE, NIGHT, 1 - s / 7) for i in range(4)]; tone(P, '#0b1650', 6, 0.3, lo=0.5); vignette(P, 0.5)
    elif f < 64:
        i = min(5, (f - 32) // 5); j = f - 32 - 5 * i; a, b = np.array(FROM[i], float), np.array(HITS[i], float); x, y = shake(f, 9 if j in (2, 3) else 2); P.c.save(); P.c.translate(x, y); night(P, t * 1.5, sweep=f * 46, hy=455, bright=0.05 * i)
        for m in range(i): bolt(P, FROM[m], HITS[m], 60 + m, 6, '#9fd8ff', BLUE, 0.13, 2, 0.75)   # every road he has run still burns
        ang = math.degrees(math.atan2(*(b - a)[::-1])); streaks(P, ang, VIO if i % 2 else BLUE, 34, i * 7 + j, t * 6, w=(2, 12), ln=(220, 700), a=0.85); bolt(P, a, b if j > 1 else a + (b - a) * (0.55 + 0.45 * j), 60 + i, 12, PALE, EL, 0.10, 5)
        if j >= 2: ring(P, b, 60 + 74 * (j - 1), 16 - 3 * j, PALE, 1 - 0.18 * j, 0.9); ring(P, b, 40 + 50 * (j - 1), 8, AMB, 1 - 0.2 * j); star(P, b, 250 - 46 * (j - 2), PALE, rot=i * 31, glowc=EL); shards(P, b, 14, i, 90 + 70 * (j - 1), 15, [EL, PALE, AMB, BLUE], spin=j * 0.4)
        if fig is not None:
            if j == 0: smear_fig(P, fig, (b - a) / np.linalg.norm(b - a) * 150)
            outline(P, fig, PALE if j == 2 else EL, 4); P.put(fig); crawl(P, cam, f, LIMB, 5, 90)
        P.c.restore(); speed(P, b, NIGHT, 50, 420, seed=f, w=(3, 14), a=0.85); tone(P, '#0b1650', 7, 0.3, lo=0.5); vignette(P, 0.45)
        for m in range(i + (j >= 2)): star(P, (456 + m * 48, 492), 15, AMB, rot=45, thin=0.3)
        if j == 2 and i in (2, 5): impact(P, NIGHT, PALE, 0.44)
    elif f < 78:   # at the page
        s = f - 64; k = s / 13; c = (610, 250); night(P, t * 2, hy=470, bright=0.2); rays(P, c, BLUE, n=11, t=t * 5, w=0.5, a=0.7, r0=40); g = R(3)
        for i in range(6): a = i * 1.05 + 0.3; e = np.array([math.cos(a) * 760, math.sin(a) * 420]) + c; bolt(P, np.array(c) + (e - c) * 0.10, e, f // 2 * 3 + i, 5 + 7 * k, PALE, EL if i % 2 else VIO, 0.14, 4, 0.9)
        speed(P, c, NIGHT, 90, 230 + 120 * k, seed=f, w=(3, 18), a=0.95); x, y = shake(f, 3 + 6 * k); outline(P, fig, EL, 4, x=x, y=y); P.put(fig, x, y); h = cam('gripR'); glow(P, h, 110 + 170 * k, EL, 0.5); crawl(P, cam, f, ('gripR', 'handR'), 7, cam.size('handR', 0.34), 2 + 3 * k); tone(P, '#0b1650', 7, 0.3, lo=0.5); vignette(P, 0.45)
        if s >= 12: star(P, h, 230 + 150 * (s - 12), PALE, rot=10, thin=0.05, glowc=EL)
        if s < 2: flash(P, EL, 0.4 - 0.2 * s)
    elif f < 86:
        s = f - 78; c = (600, 280); x, y = shake(f, 15 - 2 * s); P.c.save(); P.c.translate(x, y); night(P, t * 2, bright=0.5); rays(P, c, EL, n=12, t=t * 6, w=0.46, a=0.75, r0=50); disc(P, c, 130 + 34 * s, BLUE); disc(P, c, 104 + 32 * s, EL); disc(P, c, 74 + 28 * s, PALE)
        for i in range(9): a = i * 0.7 + 0.2; bolt(P, c, np.array(c) + np.array([math.cos(a) * 720, math.sin(a) * 430]), 200 + i + s // 2 * 10, 13 - s, PALE, EL if i % 3 else AMB, 0.16, 5)
        shards(P, c, 34, 9, 160 + 70 * s, 26, [NAVY, BLUE, EL, AMB], spin=s * 0.4); P.c.restore(); speed(P, c, NIGHT, 70, 380, seed=f, w=(3, 16), a=0.9); tone(P, '#0b1650', 7, 0.3, lo=0.5)
        if s in (1, 2): impact(P, NIGHT, PALE, 0.42)
        if s > 4: flash(P, PALE, (s - 4) / 3.4)
    else:
        s = f - 86; night(P, t * 0.5, hy=446); boom = f >= 100; k = clamp((f - 100) / 5)
        if boom:   # the sound of it, late, and the sky split from one side to the other
            z = f - 100; glow(P, (400, 120), 760, EL, 0.55 * max(0.35, 1 - z / 16)); q = [(-40, 70), (250, 190), (430, 110), (690, 230), (900, 120), (1200, 210)]
            for i in range(5): i / 5 <= k and bolt(P, q[i], q[i + 1], 300 + i, 17 * max(0.45, 1 - z / 26), PALE, EL, 0.13, 7)
            for i in range(4): i / 4 <= k and bolt(P, q[i + 1], (q[i + 1][0] + (-60, 40, -30, 70)[i], 440), 320 + i, 7 * max(0.4, 1 - z / 22), PALE, VIO, 0.14, 4); glow(P, (q[i + 1][0] + (-60, 40, -30, 70)[i], 440), 130, EL, 0.6 * k)
        ground(P, 446, NIGHT, EL, tone_='#1b2f7a'); x, y = shake(f, 9 * max(0, 1 - (f - 100) / 10) if boom else 0); ft = cam('footL')
        if s < 14:   # the road he stopped on
            taper(P, [(1200, 486), (ft[0] + 200, 488), (ft[0], 488)], 26 * (1 - s / 15), EL, 1, None, 0, 0.7); taper(P, [(1200, 486), (ft[0] + 200, 488), (ft[0], 488)], 11 * (1 - s / 15), PALE, 1, None, 0, 0.7)
            for i in range(6): puff(P, (ft[0] + 60 + i * 74 + s * 8, 486 - i * 5 - s * 2), (40 - i * 4) * (1 - s / 17), i, '#8fb4e8', BLUE, NIGHT, 0.95 * (1 - s / 14))
        outline(P, fig, EL if not boom else PALE, 3, x=x, y=y); P.put(fig, x, y); crawl(P, cam, f, LIMB, 5 if s < 20 else 3, 90, 2.6); embers(P, 40, 6, t, EL, up=(0.1, -1), size=(1, 3.4), speed_=0.8); tone(P, '#0b1650', 6, 0.3, lo=0.5); vignette(P, 0.5)
        if s < 4: flash(P, PALE, 1 - s / 4)
        if f >= 114: flash(P, PALE, (f - 113) / 4)
    return P.pil()


def smear_fig(P, fig, d):
    """The figure drawn out along the way he came."""
    im = skia.Image.fromarray(np.ascontiguousarray(fig), colorType=skia.kRGBA_8888_ColorType)
    for i in range(7): u = 1 - i / 7; P.c.drawImage(im, float(-d[0] * u), float(-d[1] * u), skia.SamplingOptions(), skia.Paint(Alphaf=0.10 + 0.32 * (1 - u), ColorFilter=skia.ColorFilters.Blend(col(EL), skia.BlendMode.kSrcATop)))
