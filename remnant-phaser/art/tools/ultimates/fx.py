"""The painter's box: skies, light, speed, fire, lightning, cuts, smoke and the printed page, all drawn by hand in Skia over
and under the inked figures. Everything takes a seed or a time, so a frame painted twice is the same frame."""
import math
import numpy as np
import skia
from functools import lru_cache
from PIL import Image

W, H = 1152, 520
A = skia.Paint(AntiAlias=True)
PLUS, SCREEN, MULT, OVER = skia.BlendMode.kPlus, skia.BlendMode.kScreen, skia.BlendMode.kMultiply, skia.BlendMode.kSrcOver
def R(seed): return np.random.default_rng(abs(int(seed)))


def col(c, a=1.0):
    if isinstance(c, str): c = tuple(int(c.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4))
    if isinstance(c, (tuple, list)) and all(isinstance(x, float) and x <= 1 for x in c): c = tuple(x * 255 for x in c)
    return skia.Color(int(c[0]), int(c[1]), int(c[2]), int(max(0, min(1, a)) * 255))


def paint(c, a=1.0, blend=None, blur=0, stroke=None, cap=True):
    p = skia.Paint(AntiAlias=True, Color=col(c, a))
    if blend is not None: p.setBlendMode(blend)
    if blur: p.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, blur))
    if stroke: p.setStyle(skia.Paint.kStroke_Style); p.setStrokeWidth(stroke); p.setStrokeJoin(skia.Paint.kRound_Join)
    if stroke and cap: p.setStrokeCap(skia.Paint.kRound_Cap)
    return p


pen = paint   # for the moves, whose own painter is called paint


def lerp(a, b, k): return a + (b - a) * k


def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))


def ease(k, kind='io'):
    k = clamp(k); return {'io': k * k * (3 - 2 * k), 'in': k ** 3, 'out': 1 - (1 - k) ** 3, 'lin': k, 'snap': 1 - (1 - k) ** 6}[kind]


def span(f, a, b, kind='lin'): return ease((f - a) / max(1e-6, b - a), kind)


class Cam:
    """The take's camera: any place in its world, on the picture."""

    def __init__(self, meta): self.m = np.array(meta['cam']); self.pts = meta['pts']; self.eye = np.array(meta['eye'])

    def __call__(self, p):
        p = self.pts[p] if isinstance(p, str) else p; v = self.m @ np.array([*p, 1.0]); w = v[3] if abs(v[3]) > 1e-6 else 1e-6
        return np.array([(v[0] / w * 0.5 + 0.5) * W, (0.5 - v[1] / w * 0.5) * H])

    def depth(self, p): p = self.pts[p] if isinstance(p, str) else p; return float((self.m @ np.array([*p, 1.0]))[3])

    def size(self, p, s=1.0):
        """How many pixels a length s has at p."""
        return s * abs(self.m[1, :3] @ self.m[1, :3]) ** 0.5 * H / 2 / max(0.05, self.depth(p))


class Page:
    """The picture being painted."""

    def __init__(self, base='#000000'): self.s = skia.Surface(W, H); self.c = self.s.getCanvas(); self.c.clear(col(base))

    def image(self): return self.s.makeImageSnapshot()

    def array(self): return self.s.toarray(colorType=skia.kRGBA_8888_ColorType)

    def pil(self): return Image.fromarray(self.array()[..., :3])

    def put(self, arr, x=0, y=0, a=1.0, blend=None, filt=None, scale=1.0, rot=0.0, about=None):
        """Lay a premultiplied RGBA picture down."""
        im = skia.Image.fromarray(np.ascontiguousarray(arr), colorType=skia.kRGBA_8888_ColorType) if isinstance(arr, np.ndarray) else arr; p = skia.Paint(AntiAlias=True, Alphaf=a)
        if blend is not None: p.setBlendMode(blend)
        if filt is not None: p.setImageFilter(filt)
        self.c.save(); about = about or (W / 2, H / 2); self.c.translate(x + about[0], y + about[1]); self.c.rotate(rot); self.c.scale(scale, scale); self.c.translate(-about[0], -about[1])
        self.c.drawImage(im, 0, 0, skia.SamplingOptions(skia.FilterMode.kLinear), p); self.c.restore()

    def shade(self, sksl, alpha_=1.0, blend=None, **u):
        """The whole page through a little program of light."""
        e = effect(sksl); b = skia.RuntimeShaderBuilder(e)
        for k, v in u.items(): b.setUniform(k, float(v) if not isinstance(v, (tuple, list, np.ndarray)) else (skia.V2(*map(float, v)) if len(v) == 2 else skia.V3(*map(float, v)) if len(v) == 3 else skia.V4(*map(float, v))))
        p = skia.Paint(Shader=b.makeShader(), Alphaf=alpha_)
        if blend is not None: p.setBlendMode(blend)
        self.c.drawPaint(p)

    def through(self, sksl, **u):
        """What is painted so far, bent or graded by a program (it reads `src`)."""
        im = self.image(); e = effect(sksl); b = skia.RuntimeShaderBuilder(e); b.setChild('src', im.makeShader(skia.TileMode.kClamp, skia.TileMode.kClamp, skia.SamplingOptions(skia.FilterMode.kLinear)))
        for k, v in u.items(): b.setUniform(k, float(v) if not isinstance(v, (tuple, list, np.ndarray)) else (skia.V2(*map(float, v)) if len(v) == 2 else skia.V3(*map(float, v)) if len(v) == 3 else skia.V4(*map(float, v))))
        self.c.drawPaint(skia.Paint(Shader=b.makeShader(), BlendMode=skia.BlendMode.kSrc))


NOISE = """
float h2(float2 p){ p = fract(p*float2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(float2 p){ float2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+float2(1,0)),f.x),mix(h2(i+float2(0,1)),h2(i+float2(1,1)),f.x),f.y); }
float fbm(float2 p){ float s=0.0,a=0.5; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+17.1; a*=0.5; } return s; }
"""


@lru_cache(64)
def effect(src):
    e = skia.RuntimeEffect.MakeForShader(NOISE + src); return e[0] if isinstance(e, tuple) else e


def rgb(c): c = c.lstrip('#'); return tuple(int(c[i:i + 2], 16) / 255 for i in (0, 2, 4))


# ---------------------------------------------------------------- skies and light

SKY = """uniform float3 a; uniform float3 b; uniform float3 c; uniform float3 ink; uniform float t; uniform float2 sc; uniform float y0; uniform float amt;
half4 main(float2 p){ float2 u=p/float2(1152.0,520.0); float k=clamp((u.y-y0)/(1.0-y0),0.0,1.0); float3 g=mix(a,b,smoothstep(0.0,0.62,u.y)); g=mix(g,c,smoothstep(0.5,1.0,u.y));
 float n=fbm(float2(u.x*sc.x+t, u.y*sc.y - t*0.13)+fbm(u*float2(sc.x*0.7,sc.y*0.8)+t*0.4)*1.4);
 float s=step(0.52,n)*0.55+step(0.61,n)*0.45; float e=smoothstep(0.012,0.0,abs(n-0.52))*0.5; g=mix(g,ink,s*amt); g=mix(g,ink*0.35,e*amt); return half4(half3(g),1.0); }"""


def sky(P, a, b, c, ink, t=0.0, sc=(3.2, 5.0), y0=0.0, amt=0.5, alpha=1.0): P.shade(SKY, alpha, a=rgb(a), b=rgb(b), c=rgb(c), ink=rgb(ink), t=t, sc=sc, y0=y0, amt=amt)


RAYS = """uniform float2 o; uniform float n; uniform float t; uniform float w; uniform float3 k; uniform float r0;
half4 main(float2 p){ float2 d=p-o; float a=atan(d.y,d.x); float v=vn(float2(a*n,t))*0.6+vn(float2(a*n*2.7+9.0,t*1.3))*0.4; float l=length(d); float s=smoothstep(w,w+0.03,v)*smoothstep(r0,r0*2.2+1.0,l); return half4(half3(k*s),s); }"""


def rays(P, at, color, n=9, t=0.0, w=0.55, a=1.0, r0=20, blend=None): P.shade(RAYS, a, blend, o=at, n=n, t=t, w=w, k=rgb(color), r0=r0)


def glow(P, at, r, color, a=1.0, blend=PLUS):
    s = skia.GradientShader.MakeRadial(skia.Point(*map(float, at)), float(max(1, r)), [col(color, a), col(color, a * 0.35), col(color, 0)], [0, 0.35, 1]); P.c.drawPaint(skia.Paint(Shader=s, BlendMode=blend))


def disc(P, at, r, color, a=1.0, blur=0, blend=None): P.c.drawCircle(float(at[0]), float(at[1]), float(r), paint(color, a, blend, blur))


def ring(P, at, r, w, color, a=1.0, squash=1.0, rot=0.0, blend=None, blur=0):
    P.c.save(); P.c.translate(float(at[0]), float(at[1])); P.c.rotate(rot); P.c.scale(1, squash); P.c.drawCircle(0, 0, float(r), paint(color, a, blend, blur, stroke=w)); P.c.restore()


def path(pts, close=True):
    b = skia.Path(); b.moveTo(*map(float, pts[0]))
    for q in pts[1:]: b.lineTo(*map(float, q))
    if close: b.close()
    return b


def poly(P, pts, color, a=1.0, blend=None, blur=0): P.c.drawPath(path(pts), paint(color, a, blend, blur))


def taper(P, pts, w, color, a=1.0, blend=None, blur=0, head=0.5):
    """A brush stroke through points, thin at both ends, fullest at head (0..1)."""
    q = np.array(pts, float); d = np.gradient(q, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-6; n = np.stack([-d[:, 1], d[:, 0]], 1); k = np.linspace(0, 1, len(q))
    s = np.where(k < head, k / max(1e-3, head), (1 - k) / max(1e-3, 1 - head)) ** 0.7 * w / 2; poly(P, np.vstack([q + n * s[:, None], (q - n * s[:, None])[::-1]]), color, a, blend, blur)


# ---------------------------------------------------------------- speed

def speed(P, at, color, n=90, inner=170, seed=0, w=(1.5, 9), a=1.0, long=900, blend=None, jitter=0.5):
    """Lines rushing at a point, as a page draws them."""
    g = R(seed); at = np.array(at, float)
    for i in range(n):
        t = g.uniform(0, 2 * math.pi); r = inner * (1 + g.uniform(0, jitter) ** 1.5 * 2); d = np.array([math.cos(t), math.sin(t)]); m = np.array([-d[1], d[0]]); q = g.uniform(*w) * (r / inner) ** 0.3
        poly(P, [at + d * r, at + d * (r + long) + m * q, at + d * (r + long) - m * q], color, a, blend)


def streaks(P, ang, color, n=60, seed=0, t=0.0, w=(1, 5), ln=(160, 620), a=1.0, blend=None, band=None):
    """Lines all going one way across the page (ang in degrees), moving with t."""
    g = R(seed); d = np.array([math.cos(math.radians(ang)), math.sin(math.radians(ang))]); m = np.array([-d[1], d[0]]); D = 1500
    for i in range(n):
        off = g.uniform(-1, 1) * (band or 560); l = g.uniform(*ln); s = ((g.uniform(0, 1) + t * g.uniform(0.8, 1.6)) % 1) * (D + l) - D / 2 - l; c = np.array([W / 2, H / 2]) + m * off + d * s; q = g.uniform(*w)
        taper(P, [c, c + d * l * 0.5, c + d * l], q, color, a, blend, head=0.8)


def warp_radial(P, at, amt, spin=0.0):
    """The picture smeared outward from a point (a zoom)."""
    P.through("""uniform shader src; uniform float2 o; uniform float k; uniform float s; half4 main(float2 p){ half4 c=half4(0); for(int i=0;i<12;i++){ float u=float(i)/11.0; float2 d=p-o; float z=1.0-k*u; float a=s*u; d=float2(d.x*cos(a)-d.y*sin(a), d.x*sin(a)+d.y*cos(a)); c+=src.eval(o+d*z); } return c/12.0; }""", o=at, k=amt, s=spin)


def smear(P, dx, dy): P.through("""uniform shader src; uniform float2 d; half4 main(float2 p){ half4 c=half4(0); for(int i=0;i<14;i++){ c+=src.eval(p+d*(float(i)/13.0-0.5)); } return c/14.0; }""", d=(dx, dy))


# ---------------------------------------------------------------- cuts, lightning, fire

def slash(P, a, b, w, core='#ffffff', edge='#ffd27a', bow=0.12, alpha=1.0, glowr=16):
    """A cut's crescent from a to b."""
    a, b = np.array(a, float), np.array(b, float); d = b - a; m = np.array([-d[1], d[0]]); k = np.linspace(0, 1, 28)[:, None]; c = a + d * k + m * bow * 4 * k * (1 - k)
    taper(P, c, w * 2.6, edge, alpha * 0.55, PLUS, glowr, 0.6); taper(P, c, w * 1.5, edge, alpha, None, 0, 0.6); taper(P, c, w, core, alpha, None, 0, 0.62)


def bolt_pts(a, b, seed, rough=0.22, depth=6):
    g = R(seed); q = [np.array(a, float), np.array(b, float)]
    for i in range(depth):
        out = [q[0]]
        for u, v in zip(q, q[1:]): d = v - u; out += [(u + v) / 2 + np.array([-d[1], d[0]]) * g.normal(0, rough), v]
        q = out; rough *= 0.86
    return np.array(q)


def bolt(P, a, b, seed=0, w=7, core='#ffffff', edge='#5fd4ff', rough=0.2, forks=5, a_=1.0, depth=6, glowr=14):
    q = bolt_pts(a, b, seed, rough, depth); g = R(seed + 99); L = np.linalg.norm(np.array(b, float) - np.array(a, float))
    todo = [(q, w, 1.0)]
    for i in range(forks):
        j = g.integers(len(q) // 8, len(q) * 7 // 8); d = q[min(len(q) - 1, j + 6)] - q[j]; t = math.atan2(d[1], d[0]) + g.choice([-1, 1]) * g.uniform(0.35, 0.95); l = L * g.uniform(0.12, 0.34); todo.append((bolt_pts(q[j], q[j] + np.array([math.cos(t), math.sin(t)]) * l, seed + 7 * i + 1, rough * 1.2, 5), w * 0.45, 0.9))
    for q, w, k in todo: P.c.drawPath(path(q, False), paint(edge, 0.75 * a_ * k, PLUS, glowr, stroke=w * 2.6))
    for q, w, k in todo:
        s = np.linspace(1, 0.15, len(q)) if w < todo[0][1] else np.ones(len(q)); taper(P, q, w * 2.1, edge, a_, None, 0, 0.12 if w < todo[0][1] else 0.5) if w < todo[0][1] else P.c.drawPath(path(q, False), paint(edge, a_, None, 0, stroke=w * 1.5))
        P.c.drawPath(path(q, False), paint(core, a_, None, 0, stroke=w * 0.62))


FIRE = """uniform float t; uniform float2 dir; uniform float sc; uniform float lo; uniform float3 c0; uniform float3 c1; uniform float3 c2; uniform float3 c3; uniform float2 o; uniform float2 ext; uniform float mode;
half4 main(float2 p){ float2 q=(p-o)/ext; float m;
 if(mode<0.5){ m=1.0-smoothstep(0.0,1.0,length(q)); } else if(mode<1.5){ m=(1.0-smoothstep(0.25,1.0,abs(q.x)))*smoothstep(1.02,0.2,-q.y)*step(q.y,1.0); } else { m=smoothstep(1.0,0.0,1.0-p.y/520.0+q.x*0.0); m=clamp((p.y-o.y)/ext.y,0.0,1.0); }
 float2 u=p*sc/100.0 - dir*t; float n=fbm(u+float2(fbm(u*0.8+t*0.35),fbm(u*0.9-t*0.3))*1.7); float v=m*1.25+(n-0.5)*1.5*smoothstep(0.0,0.22,m)-lo; 
 if(v<0.02) return half4(0.0); float3 c=c0; if(v>0.16)c=c1; if(v>0.36)c=c2; if(v>0.62)c=c3; return half4(half3(c),1.0); }"""
WARM = ('#7a1410', '#e0401a', '#ff9a2a', '#fff0b0')


def fire(P, at, ext, t, pal=WARM, dir=(0, -1.0), sc=1.3, lo=0.35, mode=0, a=1.0, blend=None):
    """Cel fire: 0 a ball, 1 a pillar rising from at (ext: half width, height), 2 the page's foot burning up from y."""
    P.shade(FIRE, a, blend, t=t, dir=(-dir[0], -dir[1]), sc=sc, lo=lo, c0=rgb(pal[0]), c1=rgb(pal[1]), c2=rgb(pal[2]), c3=rgb(pal[3]), o=at, ext=ext, mode=mode)


def tongues(P, at, w, h, t, n=5, pal=WARM, lean=0.0, seed=0, a=1.0):
    """A small fire: licking tongues, inside one another, standing on at."""
    x, y = at
    for m, c in ((1.0, pal[0]), (0.76, pal[1]), (0.48, pal[2]), (0.22, pal[3])):
        for i in range(n):
            u = (i + 0.5) / n * 2 - 1; l = h * m * (1 - 0.45 * abs(u)) * (0.72 + 0.28 * math.sin(t * 15 + i * 2.3 + seed)); s = math.sin(t * 11 + i * 1.7 + seed) * w * 0.16; b = x + u * w * 0.62 * (0.55 + 0.45 * m)
            taper(P, [(b, y), (b + s + lean * l * 0.4, y - l * 0.5), (b - s * 0.6 + lean * l, y - l)], w * 1.5 / n * (0.45 + 0.55 * m) * 1.5, c, a, head=0.26)


def embers(P, n, seed, t, color='#ffb347', box=(0, 0, W, H), up=(0.15, -1.0), size=(1.2, 4.2), speed_=0.5, a=1.0, spark=False):
    g = R(seed); x0, y0, x1, y1 = box
    for i in range(n):
        k = (g.uniform() + t * speed_ * g.uniform(0.6, 1.5)) % 1; x = g.uniform(x0, x1) + up[0] * k * (y1 - y0) + math.sin(t * 6 + i) * 9; y = (y1 if up[1] < 0 else y0) + up[1] * k * (y1 - y0); s = g.uniform(*size) * (1 - k * 0.6); al = a * min(1, k * 8) * (1 - k) ** 0.5
        if spark: P.c.drawLine(x, y, x - up[0] * s * 9, y - up[1] * s * 9, paint(color, al, PLUS, 0, stroke=s * 0.8))
        else: disc(P, (x, y), s, color, al); disc(P, (x, y), s * 2.6, color, al * 0.22, blend=PLUS)


# ---------------------------------------------------------------- smoke, shards, ground, page

def puff(P, at, r, seed, light, dark, line='#120c18', a=1.0, n=9, squash=0.8, w=3.0):
    """A cloud as an inker draws one: round lobes, a shadow side, a black line round it all."""
    g = R(seed); L = [(np.array(at, float) + np.array([math.cos(t), math.sin(t) * squash]) * r * g.uniform(0.35, 0.75), r * g.uniform(0.32, 0.6)) for t in np.linspace(0, 2 * math.pi, n, endpoint=False) + g.uniform(0, 1)] + [(np.array(at, float), r * 0.7)]
    for c, q in L: disc(P, c, q + w, line, a)
    for c, q in L: disc(P, c, q, dark, a)
    for c, q in L: disc(P, c + np.array([-0.14, -0.2]) * q, q * 0.80, light, a)


def bank(P, at, light, dark, line='#120c18', seed=0, w=3.5, a=1.0):
    """A bank of cloud: many heaps (x, y, r) inked as one."""
    g = R(seed); L = []
    for x, y, r in at: L += [(np.array([x + math.cos(t) * r * g.uniform(0.5, 0.95), y + math.sin(t) * r * 0.55]), r * g.uniform(0.34, 0.62)) for t in np.linspace(0, 6.283, 9)] + [(np.array([x, y], float), r * 0.75)]
    for c, q in L: disc(P, c, q + w, line, a)
    for c, q in L: disc(P, c, q, dark, a)
    for c, q in L: disc(P, c + np.array([-0.10, -0.22]) * q, q * 0.82, light, a)


def shards(P, at, n, seed, r, size, colors, spin=0.0, a=1.0, line='#120c18', squash=1.0, inner=0.1, ang=None):
    """Broken pieces thrown out from a point, r far."""
    g = R(seed); at = np.array(at, float)
    for i in range(n):
        t = g.uniform(0, 2 * math.pi) if ang is None else math.radians(g.uniform(*ang)); k = g.uniform(inner, 1) ** 0.7 * r; c = at + np.array([math.cos(t), math.sin(t) * squash]) * k; s = g.uniform(0.35, 1) * size; m = int(g.integers(3, 6)); r0 = g.uniform(0, 6) + spin * g.uniform(-1, 1)
        q = [c + np.array([math.cos(r0 + j * 2 * math.pi / m), math.sin(r0 + j * 2 * math.pi / m)]) * s * g.uniform(0.5, 1.1) for j in range(m)]; p = path(q); P.c.drawPath(p, paint(line, a, stroke=3.5)); P.c.drawPath(p, paint(colors[i % len(colors)], a))


def crack(P, at, n, seed, r, color='#0b0610', w=8, squash=0.32, a=1.0, light=None):
    """The ground broken outward from a point."""
    g = R(seed)
    for i in range(n):
        t = 2 * math.pi * (i + g.uniform(-0.3, 0.3)) / n; l = r * g.uniform(0.55, 1); q = bolt_pts(at, np.array(at, float) + np.array([math.cos(t) * l, math.sin(t) * l * squash]), seed + i, 0.09, 4)
        taper(P, q, w * g.uniform(0.6, 1.2), color, a, None, 0, 0.05)
        if light: taper(P, q, w * 0.4, light, a, PLUS, 0, 0.05)


def splatter(P, at, n, seed, r, color, a=1.0, ang=None, size=(2, 16)):
    g = R(seed)
    for i in range(n):
        t = g.uniform(0, 2 * math.pi) if ang is None else math.radians(g.uniform(*ang)); k = g.uniform(0.05, 1) ** 1.4 * r; s = g.uniform(*size) * (1 - k / r * 0.7); c = np.array(at, float) + np.array([math.cos(t), math.sin(t)]) * k
        disc(P, c, s, color, a)
        if g.uniform() < 0.5: taper(P, [np.array(at, float) + np.array([math.cos(t), math.sin(t)]) * k * 0.55, c], s * 1.1, color, a, None, 0, 0.95)


def tone(P, color, cell=7, a=0.5, ang=25, lo=0.0, hi=1.0, axis=(0, 1), blend=MULT):
    """Printer's dots, growing down the page (or along axis)."""
    P.shade("""uniform float3 k; uniform float s; uniform float2 r; uniform float lo; uniform float hi; uniform float2 ax; half4 main(float2 p){ float2 q=float2(p.x*r.x-p.y*r.y,p.x*r.y+p.y*r.x)/s; float2 c=fract(q)-0.5; float2 u=p/float2(1152.0,520.0); float g=clamp((dot(u,ax)-lo)/(hi-lo),0.0,1.0); float d=smoothstep(0.03,-0.03,length(c)-g*0.62); return half4(half3(k*d),d); }""", a, blend, k=rgb(color), s=cell, r=(math.cos(math.radians(ang)), math.sin(math.radians(ang))), lo=lo, hi=hi, ax=axis)


def vignette(P, a=0.6, color='#05020a'):
    s = skia.GradientShader.MakeRadial(skia.Point(W / 2, H / 2), W * 0.62, [col(color, 0), col(color, 0), col(color, a)], [0, 0.55, 1]); P.c.drawPaint(skia.Paint(Shader=s))


def impact(P, dark='#07040c', light='#ffffff', cut=0.42, flip=False):
    """One frame struck in two colours."""
    P.through("""uniform shader src; uniform float3 a; uniform float3 b; uniform float k; half4 main(float2 p){ half4 c=src.eval(p); float l=dot(c.rgb,half3(0.35,0.5,0.15)); float s=smoothstep(k-0.03,k+0.03,l); return half4(half3(mix(a,b,s)),1.0); }""", a=rgb(light if flip else dark), b=rgb(dark if flip else light), k=cut)


def grade(P, sat=1.0, gain=(1, 1, 1), lift=(0, 0, 0), split=0.0):
    P.through("""uniform shader src; uniform float s; uniform float3 g; uniform float3 l; uniform float d; half4 main(float2 p){ float2 o=(p-float2(576.0,260.0))*d/576.0; float3 c=float3(src.eval(p+o).r,src.eval(p).g,src.eval(p-o).b); float y=dot(c,float3(0.3,0.55,0.15)); c=mix(float3(y),c,s); return half4(half3(clamp(c*g+l,0.0,1.0)),1.0); }""", s=sat, g=gain, l=lift, d=split)


def flash(P, color='#ffffff', a=1.0, blend=None): P.c.drawPaint(paint(color, a, blend))


def shake(f, amp, seed=0): g = R(int(f) * 31 + seed); return float(g.uniform(-1, 1) * amp), float(g.uniform(-1, 1) * amp)


def tint(arr, color, k=1.0):
    """A figure layer turned toward one flat colour (its shape kept)."""
    a = arr[..., 3:].astype(np.float32) / 255; c = np.array(rgb(color), np.float32) * 255; out = arr.astype(np.float32); out[..., :3] = out[..., :3] * (1 - k) + c * a * k; return out.clip(0, 255).astype(np.uint8)


def rimmed(arr, color, w=3, a=1.0):
    """A line of light round a figure."""
    im = skia.Image.fromarray(np.ascontiguousarray(arr), colorType=skia.kRGBA_8888_ColorType); f = skia.ImageFilters.Dilate(w, w); return im, skia.ImageFilters.ColorFilter(skia.ColorFilters.Blend(col(color, a), skia.BlendMode.kSrcIn), f)


def outline(P, arr, color, w=3, blur=0, a=1.0, blend=None, x=0, y=0):
    im = skia.Image.fromarray(np.ascontiguousarray(arr), colorType=skia.kRGBA_8888_ColorType); f = skia.ImageFilters.ColorFilter(skia.ColorFilters.Blend(col(color, a), skia.BlendMode.kSrcIn), skia.ImageFilters.Dilate(w, w))
    if blur: f = skia.ImageFilters.Blur(blur, blur, skia.TileMode.kDecal, f)
    p = skia.Paint(ImageFilter=f)
    if blend is not None: p.setBlendMode(blend)
    P.c.drawImage(im, x, y, skia.SamplingOptions(), p)


def standin(P, f):
    """Somebody to strike, for the preview only: in the game the foe itself is drawn here."""
    if not f: return
    h = f['h']; c = P.c; c.save(); c.translate(f['x'], f['y']); c.rotate(f.get('tilt', 0)); c.scale(h / 100, h / 100); lit = f.get('look') == 'lit'; b, e = ('#ffffff', '#0d0610') if lit else ('#0d0610', f.get('rim', '#ff5a3a'))
    body = path([(-20, 0), (-26, -34), (-34, -58), (-22, -78), (-12, -84), (-16, -100), (-5, -92), (5, -92), (16, -100), (12, -84), (22, -78), (34, -58), (26, -34), (20, 0), (6, 0), (0, -22), (-6, 0)])
    c.drawPath(body, paint(e, 0.9, None, 0, stroke=3)); c.drawPath(body, paint(b)); disc(P, (-5, -84), 1.8, e); disc(P, (5, -84), 1.8, e); c.restore()


DIR = ''


@lru_cache(64)
def stamp(n, color=None, k=1.0, line=None, w=3):
    """One of the take's extra pictures cut out to use many times: (picture, where its feet are in it), turned to one colour
    and lined with light if asked."""
    a = np.load(f'{DIR}/{n:03d}.fig.npy'); ys, xs = np.nonzero(a[..., 3] > 40); m = 14; x0, x1, y0, y1 = max(0, xs.min() - m), min(W, xs.max() + m), max(0, ys.min() - m), min(H, ys.max() + m); a = a[y0:y1, x0:x1]
    feet = (float(xs[ys > ys.max() - 40].mean() - x0), float(ys.max() - y0)); s = skia.Surface(x1 - x0, y1 - y0); c = s.getCanvas(); c.clear(0)
    if line:
        im = skia.Image.fromarray(np.ascontiguousarray(a), colorType=skia.kRGBA_8888_ColorType); c.drawImage(im, 0, 0, skia.SamplingOptions(), skia.Paint(ImageFilter=skia.ImageFilters.ColorFilter(skia.ColorFilters.Blend(col(line), skia.BlendMode.kSrcIn), skia.ImageFilters.Dilate(w, w))))
    c.drawImage(skia.Image.fromarray(np.ascontiguousarray(tint(a, color, k) if color else a), colorType=skia.kRGBA_8888_ColorType), 0, 0); return s.makeImageSnapshot(), feet


def spear(P, x, y, h, color, line, a=1.0, lean=0.0):
    """A soldier's spear, its foot at x, y."""
    t = (x + math.sin(math.radians(lean)) * h, y - math.cos(math.radians(lean)) * h); d = np.array([t[0] - x, t[1] - y]) / h; m = np.array([-d[1], d[0]]); t = np.array(t)
    P.c.drawLine(x, y, *map(float, t), paint(line, a, stroke=max(2.5, h * 0.028))); P.c.drawLine(x, y, *map(float, t), paint(color, a, stroke=max(1.2, h * 0.013))); poly(P, [t + m * h * 0.026, t + d * h * 0.13, t - m * h * 0.026, t - d * h * 0.02], line, a)


def stand(P, st, x, y, h, flip=False, a=1.0, blend=None, rot=0.0):
    """Stand a stamp with its feet at x, y, h pixels tall."""
    im, ft = st; s = h / im.height(); c = P.c; c.save(); c.translate(x, y); c.rotate(rot); c.scale(-s if flip else s, s); c.translate(-ft[0], -ft[1]); p = skia.Paint(AntiAlias=True, Alphaf=a)
    if blend is not None: p.setBlendMode(blend)
    c.drawImage(im, 0, 0, skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear), p); c.restore()


def stars(P, n, seed, t=0.0, a=1.0, color='#ffffff', box=(0, 0, W, H), size=(0.7, 2.4)):
    g = R(seed)
    for i in range(n): x, y, s, q = g.uniform(box[0], box[2]), g.uniform(box[1], box[3]), g.uniform(*size), g.uniform(0, 6); disc(P, (x, y), s, color, a * (0.55 + 0.45 * math.sin(t * 5 + q)))


def star(P, at, r, color='#ffffff', a=1.0, rot=0.0, thin=0.09, glowc=None):
    """A four-pointed star of light."""
    x, y = at
    if glowc: glow(P, at, r * 1.1, glowc, a * 0.8)
    q = []
    for i in range(8): t = math.radians(rot + 45 * i - 90); l = r if i % 2 == 0 else r * thin * 1.4; q.append((x + math.cos(t) * l, y + math.sin(t) * l))
    poly(P, q, color, a)


def ground(P, y, color, line=None, seed=5, n=40, tone_=None, w=6, sweep=0.0):
    """Flat ground from y down, with a lit edge and an inker's strokes that slide with sweep."""
    poly(P, [(0, y), (W, y), (W, H), (0, H)], color); g = R(seed)
    if line: taper(P, [(-60, y), (W / 2, y - 1), (W + 60, y)], w, line, head=0.5)
    if tone_:
        for i in range(n): q = g.uniform(0, 1); x = (g.uniform(0, W + 500) + sweep * (0.4 + q)) % (W + 500) - 250; yy = y + 8 + q * (H - y); l = 50 + 190 * q; taper(P, [(x - l, yy), (x, yy), (x + l, yy)], 1.5 + 5 * q, tone_, 0.9)


def column(P, x, y0, w0, w1, color, a=1.0, blend=None, seed=0, rough=0.06, y1=-20, n=24):
    """A torn-edged pillar from y0 up to y1."""
    g = R(seed); ys = np.linspace(y0, y1, n); k = np.linspace(0, 1, n); ww = w0 + (w1 - w0) * k; L = [(x - q * (1 + g.normal(0, rough)), y) for q, y in zip(ww, ys)]; Q = [(x + q * (1 + g.normal(0, rough)), y) for q, y in zip(ww, ys)]; poly(P, L + Q[::-1], color, a, blend)


def lights(P, pts, color, w, a=1.0, core='#ffffff'):
    """A line of light."""
    P.c.drawPath(path(pts, False), paint(color, 0.5 * a, PLUS, w * 1.6, stroke=w * 2.6)); P.c.drawPath(path(pts, False), paint(color, a, stroke=w * 1.5)); P.c.drawPath(path(pts, False), paint(core, a, stroke=w * 0.7))
