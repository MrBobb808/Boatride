"""Capes, coat tails, scarves and braids: a small Verlet cloth, pinned to the body, blown by the wind of the shot and
kept off the body's capsules. Written for drawn-looking sweeps, not for truth: stiff, light and quick to settle."""
import bpy
import numpy as np
from mathutils import Vector


class Sheet:
    """A grid of rows x cols. pin(rig) gives the first row's places in the world; w, h the sheet's size."""

    def __init__(self, name, pin, cols, rows, length, ink, flare=1.0, thick=0.006, weight=1.0, taper=None, trim=None, ragged=0.0, closed=False, drag=0.03, body=True):
        self.pin, self.cols, self.rows, self.weight, self.drag, self.useBody = pin, cols, rows, weight, drag, body
        self.length, self.flare, self.taper = length, flare, taper
        n = cols * rows
        self.rest_v = length / (rows - 1)
        f = []; wrap = cols if closed else cols - 1
        for r in range(rows - 1):
            for c in range(wrap):
                a, b = r * cols + c, r * cols + (c + 1) % cols
                f.append((a, b, b + cols, a + cols))
        me = self.me = bpy.data.meshes.new(name); me.from_pydata([(0, 0, 0)] * n, [], f); me.shade_smooth()
        ob = self.ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
        me.materials.append(ink)
        if trim:
            me.materials.append(trim)
            for i, p in enumerate(me.polygons):
                r, c = divmod(i, wrap)
                if r == rows - 2 or (not closed and c in (0, wrap - 1)): p.material_index = 1
        s = ob.modifiers.new('s', 'SOLIDIFY'); s.thickness = thick; s.offset = 0
        ss = ob.modifiers.new('ss', 'SUBSURF'); ss.levels = ss.render_levels = 1
        self.closed = closed; self.x = None
        rng = np.random.default_rng(len(name) * 7 + cols)
        # An uneven hem: some columns run longer than others.
        self.col_len = 1 + ragged * (rng.random(cols) - 0.5) * 2

    def start(self, rig, wind=(0, 0, 0), down=(0, 0, -1), settle=36):
        top = np.array(self.pin(rig)); d = np.array(down, float); d /= np.linalg.norm(d)
        c = top.mean(0); out = (top - c)
        self.width0 = np.linalg.norm(np.diff(top, axis=0), axis=1)
        x = np.zeros((self.rows, self.cols, 3))
        for r in range(self.rows):
            k = r / (self.rows - 1); sp = 1 + (self.flare - 1) * k
            x[r] = c + out * sp + d * self.length * k * self.col_len[:, None]
        self.x = x; self.old = x.copy(); self.top0 = top
        w = np.linalg.norm(np.diff(x, axis=1), axis=2); self.restH = w
        if self.closed: self.restW = np.linalg.norm(x[:, -1] - x[:, 0], axis=1)
        self.restV = np.linalg.norm(np.diff(x, axis=0), axis=2)
        self.restD = np.linalg.norm(x[2:] - x[:-2], axis=2)
        for i in range(settle): self.step(rig, wind, 1 / 48, t=i * 0.02)
        self.old = self.x.copy()
        self.write()

    def step(self, rig, wind, dt, t=0.0, gravity=6.0, sub=3):
        top = np.array(self.pin(rig)); caps = capsules(rig) if self.useBody else []; x = self.x; W = np.array(wind, float)
        h = dt / sub; t0 = x[0].copy(); rr, cc = np.mgrid[0:self.rows, 0:self.cols]
        for s in range(sub):
            tt = t + s * h
            v = (x - self.old) * (1 - self.drag)
            # Gusts run down the sheet as waves.
            wave = np.sin(tt * 13 - rr * 0.9 + cc * 0.55) * 0.5 + np.sin(tt * 7.3 - rr * 0.5 - cc * 0.35) * 0.5
            a = np.zeros_like(x); a[..., 2] -= gravity * self.weight
            sp = np.linalg.norm(W)
            if sp > 0.01:
                u = W / sp; side = np.cross(u, (0, 0, 1.0)); side = side / (np.linalg.norm(side) + 1e-6); up = np.cross(side, u)
                k = (0.55 + 0.45 * rr / (self.rows - 1))[..., None]
                a += (W * k + (up * wave[..., None] * 0.55 + side * np.roll(wave, 3, 1)[..., None] * 0.35) * sp * k)
            self.old = x.copy(); x = x + v + a * h * h
            pin = t0 + (top - t0) * (s + 1) / sub
            for it in range(10):
                x[0] = pin
                self.hold(x)
                if caps and it % 3 == 0: push(x, caps)
            x[0] = pin
        self.x = x

    def hold(self, x):
        def pull(a, b, rest, wa, wb):
            d = b - a; l = np.linalg.norm(d, axis=-1, keepdims=True) + 1e-9; k = d * (1 - rest[..., None] / l)
            return k * wa, -k * wb
        for s0 in (0, 1):
            a, b = x[s0:-1:2], x[s0 + 1::2]; m = min(len(a), len(b)); r = self.restV[s0::2][:m]
            da, db = pull(a[:m], b[:m], r, 0.5, 0.5); a[:m] += da; b[:m] += db
        for s0 in (0, 1):
            a, b = x[:, s0:-1:2], x[:, s0 + 1::2]; m = min(a.shape[1], b.shape[1]); r = self.restH[:, s0::2][:, :m]
            da, db = pull(a[:, :m], b[:, :m], r, 0.5, 0.5); a[:, :m] += da; b[:, :m] += db
        if self.closed:
            da, db = pull(x[:, -1], x[:, 0], self.restW, 0.5, 0.5); x[:, -1] += da; x[:, 0] += db
        for s0 in range(2):
            a, b = x[s0:-2:2], x[s0 + 2::2]; m = min(len(a), len(b)); r = self.restD[s0::2][:m]
            da, db = pull(a[:m], b[:m], r, 0.08, 0.08); a[:m] += da; b[:m] += db

    def write(self):
        self.me.vertices.foreach_set('co', self.x.reshape(-1).astype(np.float32)); self.me.update()


def capsules(rig):
    B = rig.ob.data.bones; M = rig.M; out = []
    for n, r in (('pelvis', 0.15), ('spine', 0.13), ('chest', 0.15), ('thighL', 0.09), ('thighR', 0.09), ('shinL', 0.065), ('shinR', 0.065), ('upperL', 0.06), ('upperR', 0.06), ('head', 0.1)):
        a = np.array(M[n].translation); b = np.array(M[n] @ Vector((0, B[n].length, 0)))
        if n in ('pelvis', 'spine', 'chest'):
            side = np.array(M[n].to_3x3() @ (rig.rest[n].to_3x3().inverted() @ Vector((0.07, 0, 0))))
            out += [(a + side, b + side, r * 0.86), (a - side, b - side, r * 0.86)]
        else: out.append((a, b, r))
    return out


def push(x, caps):
    for a, b, r in caps:
        ab = b - a; k = np.clip(((x - a) @ ab) / (ab @ ab + 1e-9), 0, 1)[..., None]; c = a + ab * k; d = x - c
        l = np.linalg.norm(d, axis=-1, keepdims=True) + 1e-9; m = l < r
        x[...] = np.where(m, c + d / l * r, x)


class Rope:
    """A braid or a sash's end: a chain hung from one place, drawn as a thick plaited cord."""

    def __init__(self, name, pin, n, length, ink, radius, plait=True, weight=1.0, tip=None, drag=0.03):
        self.pin, self.n, self.len, self.weight, self.drag = pin, n, length / (n - 1), weight, drag
        self.radius = radius; self.ob = None; self.inkm = ink; self.tip = tip
        self.seg = 8; self.ring = 10; self.plait = plait; self.sub = 5
        rings = (n - 1) * self.sub + 1; f = []
        for r in range(rings - 1):
            for c in range(self.ring): a, b = r * self.ring + c, r * self.ring + (c + 1) % self.ring; f.append((a, b, b + self.ring, a + self.ring))
        me = self.me = bpy.data.meshes.new(name); me.from_pydata([(0, 0, 0)] * (rings * self.ring), [], f); me.shade_smooth(); me.materials.append(ink)
        if tip:
            me.materials.append(tip)
            for p in me.polygons:
                r = p.index // self.ring
                if rings * 0.80 < r < rings * 0.86: p.material_index = 1
        self.ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(self.ob); self.rings = rings; self.x = None

    def start(self, rig, wind=(0, 0, 0), settle=36):
        p, d = self.pin(rig); p = np.array(p); d = np.array(d, float)
        self.x = np.array([p + d * self.len * i for i in range(self.n)]); self.old = self.x.copy()
        for i in range(settle): self.step(rig, wind, 1 / 48, t=i * 0.02)
        self.old = self.x.copy(); self.write()

    def step(self, rig, wind, dt, t=0.0, gravity=7.0, sub=4):
        p, d = self.pin(rig); p = np.array(p); d = np.array(d, float); d /= np.linalg.norm(d) + 1e-9; caps = capsules(rig); h = dt / sub; p0 = self.x[0].copy(); i = np.arange(self.n)
        W = np.array(wind, float)
        for s in range(sub):
            v = (self.x - self.old) * (1 - self.drag); a = np.zeros_like(self.x); a[:, 2] -= gravity * self.weight
            wv = np.sin((t + s * h) * 11 - i * 0.7)[:, None]; a += W * 0.9 + np.cross(W, (0, 0, 1.0)) * wv * 0.3; a[:, 2] += wv[:, 0] * np.linalg.norm(W) * 0.35
            self.old = self.x.copy(); x = self.x + v + a * h * h; q = p0 + (p - p0) * (s + 1) / sub
            for it in range(14):
                x[0] = q; x[1] = q + d * self.len
                for k in range(1, self.n - 1):
                    e = x[k + 1] - x[k]; l = np.linalg.norm(e) + 1e-9; c = e * (1 - self.len / l) * 0.5; x[k] += c if k > 1 else 0; x[k + 1] -= c if k > 1 else c * 2
                if it % 4 == 0: push(x[None], caps)
            self.x = x

    def write(self):
        m = self.rings; u = np.linspace(0, self.n - 1, m); i = np.clip(u.astype(int), 0, self.n - 2); f = (u - i)[:, None]
        X = np.vstack([self.x[0] * 2 - self.x[1], self.x, self.x[-1] * 2 - self.x[-2]]); a, b, c, d = X[i], X[i + 1], X[i + 2], X[i + 3]
        P = 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3)
        T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9
        s = np.cross(T, (0.3, 0.2, 1.0)); s /= np.linalg.norm(s, axis=1, keepdims=True) + 1e-9; o = np.cross(s, T); k = np.linspace(0, 1, m)
        th = np.linspace(0, 2 * np.pi, self.ring, endpoint=False)
        rad = self.radius(k) if callable(self.radius) else np.full(m, self.radius)
        out = []
        for j in range(m):
            r = rad[j]
            # Plaits: the cord swells and pinches, each side in turn.
            q = r * (1 + (0.30 * np.sin(j * 1.25 + np.where(np.sin(th) > 0, 0, np.pi)) if self.plait and k[j] < 0.86 else 0))
            out.append(P[j] + np.outer(np.cos(th) * q, s[j]) + np.outer(np.sin(th) * q * 0.8, o[j]))
        self.me.vertices.foreach_set('co', np.array(out).reshape(-1).astype(np.float32)); self.me.update()
