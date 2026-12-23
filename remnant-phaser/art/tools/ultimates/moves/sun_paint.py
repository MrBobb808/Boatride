from fx import *
LENGTH = 116
INK = dict(shade=(0.40, 0.26, 0.42), rim=(1, 0.86, 0.5), dark=0.35, width=2.4)
GOLD, CREAM, RED, NIGHT, INKD = '#ffc24a', '#fff4d2', '#b01c2c', '#1a0a1e', '#0d0610'
LINES = [((90, 70), (1080, 430)), ((1090, 90), (60, 400)), ((560, -20), (640, 540)), ((40, 250), (1120, 290)), ((250, -20), (880, 540)), ((960, -20), (300, 540)), ((20, 480), (1130, 160)), ((150, 540), (1000, -20)), ((30, 130), (1130, 230))]

NAME, REF, VERSE = 'The Sun Stood Still', 'Joshua 10:13', 'And the sun stood still, and the moon stayed'
CUES = [(0, 'charge', 0.5), (12, 'parry', 0.8), (28, 'rally', 0.6), (38, 'dash', 0.9), *[(42 + 4 * i, 'swingHeavy' if i % 2 else 'swing', 0.8) for i in range(6)], *[(43 + 4 * i, 'hitHeavy', 0.6) for i in range(6)], (92, 'parry', 1.0), (94, 'execute', 1.0), (94, 'shatter', 0.7), (95, 'bossSlam', 0.9)]


def foe(f):
    """Where the one struck stands: feet x, y, height in px, tilt, 'ink' (a dark shape), 'gray' or 'lit' (struck white)."""
    if 22 <= f < 42: return dict(x=1004, y=436, h=176, tilt=0, look='ink')
    if 42 <= f < 66: i, j = divmod(f - 42, 4); return dict(x=(930, 900, 930, 250, 260, 900)[i] + (0, 10, 16, 20)[j], y=(430, 440, 400, 430, 440, 450)[i], h=250, tilt=(8, -14, 16, -10, -16, 12)[i] * (1 + j * 0.3), look='lit' if j == 1 else 'ink')
    if 66 <= f < 94: return dict(x=318, y=446, h=212, tilt=-6, look='lit' if f >= 92 else 'ink')


def sunset(P, sun, r, t, still=0.0, sat=1.0):
    sky(P, '#3a0f2c', '#a8242e', '#f08a34', '#5a1530', t=t, sc=(2.4, 6.0), amt=0.55); rays(P, sun, '#ffb648', n=8, t=t * 2, w=0.5, a=0.34, r0=r * 0.6); glow(P, sun, r * 2.6, '#ff9a30', 0.7)
    disc(P, sun, r * 1.07, '#ff8a24'); disc(P, sun, r, CREAM)


def paint(f, L, cam, say):
    fig = L.get('fig'); P = Page(INKD); t = f / 24
    if f < 22:
        tt = min(t, 0.5); c = (742, 214); sunset(P, c, 205 + f * 1.2, tt); fire(P, c, (330, 330), tt, pal=('#c2401a', '#ff8a24', '#ffc24a', '#fff4d2'), sc=0.9, lo=0.62, a=0.0)
        if f < 12: streaks(P, 176, '#ffd890', 16, 3, t * 1.6, w=(1, 4), a=0.7)
        else: speed(P, (590, 230), INKD, 80, 430, seed=f // 2, a=0.9)
        P.put(fig)
        if 13 <= f <= 19:
            e = cam('eyeL'); k = 1 - abs(f - 15) / 5; taper(P, [e + (-330 * k, 0), e, e + (330 * k, 0)], 11 * k, '#ffffff', 1, None); taper(P, [e + (0, -80 * k), e, e + (0, 80 * k)], 8 * k, '#ffffff'); glow(P, e, 130 * k, GOLD, 0.8)
        tone(P, '#7a2030', 6, 0.35, lo=0.35); vignette(P, 0.6)
        if f in (12, 13): impact(P, INKD, '#fff0c0', 0.38, flip=f == 12)
    elif f < 42:
        still = f >= 28; tt = min(t, 28 / 24); c = (640, 262); sunset(P, c, 218, tt); y = 432
        poly(P, [(0, y), (W, y - 6), (W, H), (0, H)], '#1c0a18'); taper(P, [(0, y), (620, y - 4), (W, y - 6)], 7, '#ffb648', head=0.55)
        g = R(5)
        for i in range(46): x, q = g.uniform(0, W), g.uniform(0, 1); taper(P, [(x - 60 - 160 * q, y + 12 + q * 78), (x, y + 12 + q * 78), (x + 60 + 160 * q, y + 12 + q * 78)], 2 + 5 * q, '#5a2030', 0.9)
        if still:   # the world stops: ash hangs in the air, the colour leaves
            for i in range(60): disc(P, (g.uniform(0, W), g.uniform(20, 470)), g.uniform(1.5, 5), INKD, 0.9)
        if f < 38: P.put(fig)
        else:
            k = (f - 37) / 4; P.put(tint(fig, CREAM, 0.7), a=0.5); a, b = cam((0.1, 0, 0.8)), (W + 200, 330); slash(P, a - (260, -16), (a[0] + (b[0] - a[0]) * min(1, k * 1.4), 338), 20 * (1 - k * 0.5), CREAM, GOLD, bow=-0.015); smear(P, 90, 0)
        if still: grade(P, max(0.12, 1 - (f - 27) / 5), (1.02, 0.98, 0.92))
        if f in (28, 29): flash(P, CREAM, 0.55 if f == 28 else 0.2); ring(P, c, 230 + (f - 27) * 90, 10, CREAM, 0.8)
        tone(P, '#40101c', 6, 0.35, lo=0.5); vignette(P, 0.55)
        if f == 38: impact(P, INKD, CREAM, 0.4)
    elif f < 66:
        i, j = divmod(f - 42, 4); bg, ln, ed = [(RED, INKD, GOLD), (INKD, '#7a1626', GOLD), ('#54123a', INKD, GOLD), ('#f6ead0', INKD, RED), (GOLD, '#c2601a', '#ffffff'), (INKD, '#b01c2c', '#ffffff')][i]   # dark, dark, dark, light, light, dark: never a strobe
        P.c.clear(col(bg)); ctr = [(620, 250), (560, 240), (600, 300), (580, 250), (560, 250), (600, 230)][i]
        disc(P, ctr, 190, CREAM if i != 3 else GOLD, 1); speed(P, ctr, ln, 90, 250, seed=f, w=(3, 15))
        x, y = shake(f, 10 - 3 * j); fg = fig
        if j == 0: smear_fig(P, fg, x, y, i)
        else: outline(P, fg, ed, 4, x=x, y=y); P.put(fg, x, y)
        a, b = LINES[i]; bow = (0.09, -0.10, 0.06, 0.01, -0.08, 0.10)[i]
        if j >= 1: slash(P, a, b, (46, 34, 16)[j - 1], '#ffffff', ed, bow=bow); shards(P, ctr, 10, i * 9 + 1, 170 + 90 * j, 13, [INKD, bg], spin=j)
        tone(P, INKD, 7, 0.22, lo=0.45); P.c.save(); P.c.restore()
        if j == 1: impact(P, INKD, CREAM, 0.45)
    elif f < 94:
        c = (330, 236); P.c.clear(col('#d9d2c4')); s = f - 66
        disc(P, c, 206, '#ffffff'); ring(P, c, 206, 6, INKD); rays(P, c, '#b4aa9c', n=7, t=2.0, w=0.52, a=0.75, r0=130); disc(P, c, 200, '#ffffff'); poly(P, [(0, 446), (W, 438), (W, H), (0, H)], INKD)
        g = R(5)
        for i in range(60): disc(P, (g.uniform(0, W), g.uniform(20, 440)), g.uniform(1.5, 5), INKD, 0.8)
        for i, (a, b) in enumerate(LINES):   # the cuts hang in the air, drawn one after another
            k = clamp((s - i * 0.7) / 2.5); a, b = np.array(a, float) * (0.72, 0.9) - (60, 0), np.array(b, float) * (0.72, 0.9) - (60, 0)
            if k > 0: taper(P, [a, a + (b - a) * k * 0.5, a + (b - a) * k], 5, INKD, 1); taper(P, [a, a + (b - a) * k * 0.5, a + (b - a) * k], 2.4, '#ffffff', 1)
        P.put(fig); grade(P, 0.16, (1.03, 1.0, 0.95)); tone(P, INKD, 6, 0.4, lo=0.3)
        if 80 <= f < 90: e = cam('tip'); k = 1 - abs(f - 85) / 5; q = cam('hilt') + (e - cam('hilt')) * span(f, 80, 90); glow(P, q, 90 * k, '#ffffff', 1); taper(P, [q - (90 * k, 0), q, q + (90 * k, 0)], 7 * k, '#ffffff'); taper(P, [q - (0, 60 * k), q, q + (0, 60 * k)], 6 * k, '#ffffff')
        vignette(P, 0.45)
        if f in (92, 93):
            for a, b in LINES: slash(P, np.array(a) * (0.72, 0.9) - (60, 0), np.array(b) * (0.72, 0.9) - (60, 0), 26 if f == 93 else 14, '#ffffff', GOLD, bow=0.0)
            if f == 93: impact(P, INKD, CREAM, 0.5)
    else:
        s = f - 94; k = ease(s / 22, 'out'); c = (612, 250)
        sky(P, '#7a1424', '#f0641e', '#ffd060', '#ffe9a0', t=t * 2.5, sc=(2.0, 4.0), amt=0.65); rays(P, c, CREAM, n=12, t=t * 5, w=0.42, a=0.85, r0=60)
        fire(P, (c[0], c[1] + 20), (300 + 330 * k, 250 + 230 * k), t * 2.4, sc=0.85, lo=0.22 + 0.25 * k, pal=(RED, '#ff6a1e', GOLD, '#fffbe6')); glow(P, c, 520, '#fff0b0', 0.8 * (1 - k * 0.5)); ring(P, c, 120 + 640 * k, 26 * (1 - k) + 3, '#fffbe6', 1 - k * 0.6, 0.86)
        shards(P, c, 46, 8, 170 + 560 * k, 46 * (1 - 0.35 * k), [CREAM, '#ffd87a', '#ff9a3a'], spin=k * 3, inner=0.35); embers(P, 60, 4, t, '#fff0b0', up=(-0.2, -0.8), size=(1.5, 5), speed_=1.4)
        x, y = shake(f, 12 * (1 - k)); outline(P, fig, CREAM, 3, x=x, y=y); P.put(fig, x, y); speed(P, c, INKD, 50, 520, seed=f // 2, w=(2, 9), a=0.8); tone(P, RED, 7, 0.35, lo=0.5); vignette(P, 0.4)
        if s < 2: flash(P, '#ffffff', 1.0 if s == 0 else 0.55)
        if f >= 112: flash(P, CREAM, (f - 111) / 4)
    if 42 <= f < 66 or f >= 94: grade(P, 1.08, split=2.2 if f % 2 else 1.0)
    return P.pil()


def smear_fig(P, fig, x, y, i):
    """The first frame of a cut: three of him at once, dragged the way he came."""
    d = [(-150, 20), (90, 120), (-110, -140), (-40, 0), (170, 0), (40, 150)][i]
    for k, a in ((1.0, 0.25), (0.62, 0.45), (0.3, 0.7)): P.put(tint(fig, CREAM, 0.35), x + d[0] * k, y + d[1] * k, a)
    P.put(fig, x, y)


# Slow parts are drawn on twos, as an animator would; blows on ones.
DRAW = sorted({f for f in range(LENGTH) if 10 <= f < 18 or 28 <= f < 31 or 38 <= f < 67 or 91 <= f < 100 or f >= 112 or f % 2 == 0})
