"""The cel compositor: flat inks, a hard shadow, a rim in the move's colour and a brushed black line, from stage.py's
passes. Written for every frame of every ultimate, so all eight share one hand."""
import OpenEXR, cv2, numpy as np
cv2.setNumThreads(1)


def read(path):
    f = OpenEXR.File(path, separate_channels=True); ch = f.parts[0].channels
    g = lambda *k: np.stack([ch[c].pixels for c in k], -1).astype(np.float32)
    pre = next(k for k in ch if k.endswith('flat.R')).rsplit('flat', 1)[0]
    n = [k for k in ch if 'Normal' in k]; zk = next(k for k in ch if 'Depth' in k)
    p = lambda name: g(*[next(k for k in ch if k.startswith(pre) and k[len(pre):] == f'{name}.{c}') for c in 'RGB'])
    return dict(flat=p('flat'), info=p('info'), key=p('Combined_key')[..., 0], rim=p('Combined_rim')[..., 0],
                n=np.stack([ch[pre + 'Normal.' + c].pixels for c in 'XYZ'], -1).astype(np.float32), z=ch[zk].pixels.astype(np.float32),
                a=ch[pre + 'Combined.A'].pixels.astype(np.float32))


def edges(P, thick=1.0):
    """Where one thing ends and another begins: silhouettes thickest, then regions, then creases."""
    a, z, n, idn = P['a'] > 0.5, np.where(P['a'] > 0.5, P['z'], 1e3), P['n'], np.round(P['info'][..., 0] * 100)
    sil = np.zeros(a.shape, bool); reg = sil.copy(); cre = sil.copy()
    for dy, dx in ((0, 1), (1, 0), (1, 1), (1, -1)):
        r = lambda x: np.roll(x, (dy, dx), (0, 1))
        dz = np.abs(z - r(z)); near = np.minimum(z, r(z))
        s = dz > 0.03 + near * 0.016; sil |= s; reg |= (idn != r(idn)) & (a | r(a)); cre |= ((n * r(n)).sum(-1) < 0.45) & a & r(a) & ~s
    for e in (sil, reg, cre): e[:2] = e[-2:] = False; e[:, :2] = e[:, -2:] = False
    return sil, reg, cre


def cel(P, shade=(0.42, 0.34, 0.5), rim=(1, 1, 1), line=(0.03, 0.02, 0.05), width=2.2, dark=0.0, cut=0.32, ambient=None):
    """RGBA at the render's size. shade multiplies the ink where the key light does not fall; dark pushes the shadow to
    black (0..1); rim is the back light's colour."""
    f, k, m = P['flat'], P['key'], P['a'] > 0.5
    # A curved surface's shadow edge speckles where its facets shade one another: the middle of its neighbours decides.
    k = cv2.medianBlur(k, 5); P = dict(P, rim=cv2.medianBlur(P['rim'], 5))
    shade, rim, line = (np.array(c, np.float32) for c in (shade, rim, line))
    lit = k > cut; deep = k <= 0.001
    glow, gloss = P['info'][..., 1:2], P['info'][..., 2:3]
    c = np.where(lit[..., None], f, f * shade * (1 - dark * 0.75))
    # A half-tone between, only on what is large enough to carry it.
    mid = (k > cut * 0.35) & ~lit; c = np.where(mid[..., None], f * (shade * 0.6 + 0.4) * (1 - dark * 0.5), c)
    hi = (k > 0.86)[..., None] & (gloss > 0.2); c = np.where(hi, f + (1 - f) * gloss * 0.75, c)
    r = (P['rim'] > 0.34)[..., None]; c = np.where(r, f * 0.35 + rim * 0.75, c)
    c = c * (1 - glow) + f * glow
    sil, reg, cre = edges(P)
    # The brush: each line spread to its weight, a little uneven along its length.
    d = lambda e: cv2.distanceTransform((~e).astype(np.uint8), cv2.DIST_L2, 5) if e.any() else np.full(e.shape, 99.0, np.float32)
    h, w = m.shape; yy, xx = np.mgrid[0:h, 0:w]
    wob = 0.75 + 0.25 * np.sin(xx * 0.021 + yy * 0.033) * np.sin(yy * 0.027 - xx * 0.011)
    D = d(sil); L = (D < width * 1.35 * wob) | (d(reg) < width * 0.62 * wob) | (d(cre) < width * 0.4)
    A = (m | (D < width * 1.35 * wob)).astype(np.float32)
    keep = (glow[..., 0] < 0.5) | ~m
    c = np.where((L & keep)[..., None], line, c)
    return np.dstack([np.clip(c, 0, 1), A])


def half(x):
    h, w = x.shape[:2]; h -= h % 2; w -= w % 2; x = x[:h, :w]
    if x.shape[-1] == 4: x = np.dstack([x[..., :3] * x[..., 3:], x[..., 3]])
    return (x[0::2, 0::2] + x[1::2, 0::2] + x[0::2, 1::2] + x[1::2, 1::2]) / 4   # premultiplied
