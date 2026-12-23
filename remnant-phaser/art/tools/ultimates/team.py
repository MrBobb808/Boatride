"""Horses and a chariot, built of rings along curves and moved by hand-set strides. They face +x."""
import bpy, math
import numpy as np
from mathutils import Vector, Matrix
from stage import ink


def curve(P, n):
    """A smooth curve through points (each x, y, z, radius)."""
    P = np.array(P, float); Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); out = []
    for t in np.linspace(0, len(P) - 1 - 1e-6, n):
        i = int(t); u = t - i; a, b, c, d = Q[i:i + 4]; out.append(0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
    return np.array(out)


class Tube:
    def __init__(self, name, mat, n=22, sides=12, wide=1.0):
        self.n, self.s, self.wide = n, sides, wide; F = [[i * sides + j, i * sides + (j + 1) % sides, (i + 1) * sides + (j + 1) % sides, (i + 1) * sides + j] for i in range(n - 1) for j in range(sides)] + [list(range(sides))[::-1], list(range((n - 1) * sides, n * sides))]
        me = bpy.data.meshes.new(name); me.from_pydata(np.zeros((n * sides, 3)).tolist(), [], F); me.materials.append(mat); me.polygons.foreach_set('use_smooth', [True] * len(F)); self.ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(self.ob)

    def set(self, P, M):
        C = curve(P, self.n); p, r = C[:, :3], np.maximum(C[:, 3], 0.004); d = np.gradient(p, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); y = np.array([0.0, 1, 0]); u = np.cross(d, y); u /= np.linalg.norm(u, axis=1, keepdims=True) + 1e-9; v = np.cross(d, u); a = np.linspace(0, 2 * math.pi, self.s, endpoint=False)
        V = p[:, None] + r[:, None, None] * (np.cos(a)[None, :, None] * u[:, None] + self.wide * np.sin(a)[None, :, None] * v[:, None]); me = self.ob.data; me.vertices.foreach_set('co', V.astype(np.float32).reshape(-1)); me.update(); self.ob.matrix_world = M


def leg(root, L, ang):
    """Joints from the root down: lengths L, angles from straight down (degrees, forward is +)."""
    q = [np.array(root, float)]
    for l, a in zip(L, ang): a = math.radians(a); q.append(q[-1] + np.array([math.sin(a) * l, 0, -math.cos(a) * l]))
    return q


# A gallop in eight: (upper, lower, foot) for a foreleg and a hind leg.
FORE = [(52, 20, 40), (34, 30, 38), (8, 12, 20), (-22, -20, -30), (-30, -70, -110), (-4, -96, -150), (34, -70, -120), (56, -14, -30)]
HIND = [(-34, -46, -20), (-20, -64, -70), (14, -66, -110), (44, -30, -70), (58, 6, -10), (40, 8, 16), (10, -10, 2), (-18, -34, -10)]


def at(T, ph): ph = ph % 1 * 8; i = int(ph); u = ph - i; u = u * u * (3 - 2 * u); return [a + (b - a) * u for a, b in zip(T[i % 8], T[(i + 1) % 8])]


class Horse:
    def __init__(self, name, color='#ff8a24'):
        m = ink(name, color, glow=0.55); self.body = Tube(name + ' body', m, 44, 16, 0.80); self.legs = [Tube(f'{name} leg{i}', m, 22, 10, 0.9) for i in range(4)]; self.ears = [Tube(f'{name} ear{i}', m, 6, 6) for i in range(2)]; self.obs = [t.ob for t in (self.body, *self.legs, *self.ears)]; self.pts = {}

    def set(self, ph, at_=(0, 0, 0), yaw=0.0, rear=0.0, pitch=0.0):
        """ph: where in the stride (0..1); rear: how far it stands up on its hind legs."""
        b = math.sin(ph * 2 * math.pi); M = Matrix.Translation(Vector(at_) + Vector((0, 0, 0.09 * b))) @ Matrix.Rotation(math.radians(yaw), 4, 'Z') @ Matrix.Translation((-0.55, 0, 1.1)) @ Matrix.Rotation(math.radians(-(rear * 52 + 7 * math.sin(ph * 2 * math.pi + 1.2) * (1 - rear) + pitch)), 4, 'Y') @ Matrix.Translation((0.55, 0, -1.1))
        n = 0.07 * math.cos(ph * 2 * math.pi); B = [(-0.80, 0, 1.34, 0.08), (-0.66, 0, 1.30, 0.24), (-0.36, 0, 1.32, 0.26), (0.02, 0, 1.24, 0.27), (0.34, 0, 1.24, 0.28), (0.55, 0, 1.38, 0.25), (0.70 + n * 0.5, 0, 1.60 - n * 0.4, 0.185), (0.86 + n, 0, 1.80 - n, 0.135), (0.98 + n, 0, 1.85 - n, 0.125), (1.10 + n, 0, 1.73 - n, 0.112), (1.26 + n, 0, 1.55 - n, 0.072), (1.33 + n, 0, 1.49 - n, 0.045)]
        self.body.set(B, M)
        for i in range(4):
            y = 0.13 if i % 2 else -0.13; lag = 0.10 if i % 2 else 0.0
            if i < 2: a = at(FORE, ph + lag); a = [a[0] * (1 - rear) + rear * (70 + 12 * i), a[1] * (1 - rear) + rear * (-30 - 20 * i), a[2] * (1 - rear) + rear * (-60)]; q = leg((0.44, y, 1.16), (0.40, 0.40, 0.17), a); r = (0.15, 0.075, 0.050, 0.055)
            else: a = at(HIND, ph + lag); a = [a[0] * (1 - rear) + rear * 60, a[1] * (1 - rear) + rear * 14, a[2] * (1 - rear) + rear * 46]; q = leg((-0.56, y, 1.20), (0.44, 0.44, 0.19), a); r = (0.20, 0.095, 0.052, 0.058)
            q[0][1] = y; P = [(*q[0], r[0]), (*((q[0] * 0.45 + q[1] * 0.55)), r[0] * 0.72), (*q[1], r[1]), (*((q[1] + q[2]) / 2), r[2] * 0.95), (*q[2], r[2]), (*q[3], r[3])]; self.legs[i].set(P, M); self.pts[f'hoof{i}'] = M @ Vector(q[3])
        for i, y in enumerate((-0.045, 0.045)): self.ears[i].set([(0.90 + n, y, 1.92 - n, 0.032), (0.89 + n, y * 1.4, 2.00 - n, 0.026), (0.91 + n, y * 1.5, 2.08 - n, 0.004)], M)
        for k, p in dict(poll=(0.92 + n, 0, 1.97 - n), crest=(0.64, 0, 1.76), withers=(0.36, 0, 1.52), dock=(-0.80, 0, 1.38), eye=(1.05 + n, -0.095, 1.82 - n), nose=(1.33 + n, 0, 1.50 - n), chest=(0.62, 0, 1.2), back=(-0.2, 0, 1.55)).items(): self.pts[k] = M @ Vector(p)

    def show(self, on):
        for o in self.obs: o.hide_render = not on


class Chariot:
    """A light two-wheeled car, its floor 0.62 up, its axle at its own origin."""

    def __init__(self):
        g, r, d = ink('car gold', '#ffc23a', glow=0.6), ink('car red', '#d8361a', glow=0.45), ink('car wheel', '#ffe08a', glow=0.7); self.g = []
        def mesh(n, V, F, m): me = bpy.data.meshes.new(n); me.from_pydata([tuple(v) for v in V], [], F); me.materials.append(m); o = bpy.data.objects.new(n, me); bpy.context.scene.collection.objects.link(o); return o
        self.wheels = []
        for y in (-0.62, 0.62):
            V, F = [], []; n = 40
            for i in range(n):
                a = 2 * math.pi * i / n
                for q, w in ((0.60, -0.035), (0.60, 0.035), (0.50, 0.035), (0.50, -0.035)): V.append((math.cos(a) * q, w, math.sin(a) * q))
            for i in range(n): j = (i + 1) % n; F += [[i * 4 + k, j * 4 + k, j * 4 + (k + 1) % 4, i * 4 + (k + 1) % 4] for k in range(4)]
            for s in range(6):
                a = 2 * math.pi * s / 6; u, v = np.array([math.cos(a), 0, math.sin(a)]), np.array([-math.sin(a), 0, math.cos(a)]); b = len(V); V += [tuple(u * q + v * t + np.array([0, w, 0])) for q in (0.05, 0.52) for t in (-0.028, 0.028) for w in (-0.02, 0.02)]; F += [[b, b + 1, b + 5, b + 4], [b + 2, b + 6, b + 7, b + 3], [b, b + 4, b + 6, b + 2], [b + 1, b + 3, b + 7, b + 5]]
            b = len(V); V += [(math.cos(k * math.pi / 5) * 0.11, w, math.sin(k * math.pi / 5) * 0.11) for w in (-0.07, 0.07) for k in range(10)]; F += [[b + k, b + (k + 1) % 10, b + 10 + (k + 1) % 10, b + 10 + k] for k in range(10)] + [[b + k for k in range(10)], [b + 19 - k for k in range(10)]]; self.wheels.append((mesh('wheel', V, F, d), y))
        # The car: a curved breastwork, higher before than behind, with a rail.
        n = 28; V, F = [], []; R = []
        for i in range(n):
            a = math.radians(-115 + 230 * i / (n - 1)); x, y = math.cos(a) * 0.52 + 0.05, math.sin(a) * 0.50; h = 0.62 + 0.52 * (0.35 + 0.65 * max(0, math.cos(a * 0.75))) ; V += [(x, y, 0.58), (x * 1.06, y * 1.06, h), (x * 0.94, y * 0.94, h), (x * 0.90, y * 0.90, 0.58)]; R.append((x, y, h, 0.026))
        F = [[i * 4 + k, i * 4 + 4 + k, i * 4 + 4 + (k + 1) % 4, i * 4 + (k + 1) % 4] for i in range(n - 1) for k in range(4)]; self.car = [mesh('car', V, F, r)]; t = Tube('rail', g, 40, 8); t.set(R, Matrix.Identity(4)); self.car.append(t.ob)
        t = Tube('foot rail', g, 40, 8); t.set([(x, y, 0.60, 0.030) for x, y, h, q in R], Matrix.Identity(4)); self.car.append(t.ob); t = Tube('pole', g, 20, 8); t.set([(0.45, 0, 0.58, 0.04), (1.1, 0, 0.62, 0.035), (1.9, 0, 0.95, 0.032), (2.75, 0, 1.18, 0.028)], Matrix.Identity(4)); self.car.append(t.ob)
        for i, a in enumerate((-60, -20, 20, 60)): a = math.radians(a); t = Tube(f'rib{i}', g, 6, 6); t.set([(math.cos(a) * 0.555 + 0.05, math.sin(a) * 0.535, 0.60, 0.018), (math.cos(a) * 0.575 + 0.05, math.sin(a) * 0.555, 1.02, 0.018)], Matrix.Identity(4)); self.car.append(t.ob)
        self.base = [o.matrix_world.copy() for o in self.car]; self.obs = self.car + [w for w, _ in self.wheels]; self.M = Matrix.Identity(4)

    def set(self, at_=(0, 0, 0), yaw=0.0, turn=0.0, tilt=0.0):
        self.M = Matrix.Translation(Vector(at_)) @ Matrix.Rotation(math.radians(yaw), 4, 'Z') @ Matrix.Translation((0, 0, 0.6)) @ Matrix.Rotation(math.radians(-tilt), 4, 'Y') @ Matrix.Translation((0, 0, -0.6))
        for o in self.car: o.matrix_world = self.M
        for o, y in self.wheels: o.matrix_world = self.M @ Matrix.Translation((0, y, 0.60)) @ Matrix.Rotation(math.radians(turn), 4, 'Y')

    def show(self, on):
        for o in self.obs: o.hide_render = not on


class Reins:
    def __init__(self, n=4): self.t = [Tube(f'rein{i}', ink('rein', '#fff0a8', glow=0.9), 18, 5) for i in range(n)]; self.obs = [t.ob for t in self.t]

    def set(self, pairs):
        for t, (a, b) in zip(self.t, pairs): a, b = Vector(a), Vector(b); m = a.lerp(b, 0.5) - Vector((0, 0, 0.10)); t.set([(*a, 0.008), (*m, 0.008), (*b, 0.008)], Matrix.Identity(4))

    def show(self, on):
        for o in self.obs: o.hide_render = not on
