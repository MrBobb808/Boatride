"""Blender's side of a take: runs one move's act() frame by frame and shoots what it asks for.
blender -b --factory-startup -P play.py -- <move> <out dir> <frames a,b,c>   (make.py calls it)"""
import sys, os, json, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, 'moves')]
import bpy, importlib, math
import numpy as np
from mathutils import Vector, Matrix
import human, stage

W, H, FPS = 1152, 520, 24


class Take:
    """What a move's act() is given: the stage's lights and camera, and what to call when a frame is ready."""

    def __init__(self, out, want):
        for o in list(bpy.data.objects): bpy.data.objects.remove(o)
        self.S = stage.setup(W, H); self.cam, self.out, self.want = self.S['cam'], out, want
        self.f = 0; self.dt = 1 / FPS; self.points = {}; self.heroes = []; self.ss = 2

    def add(self, hero): self.heroes.append(hero); return hero

    def wanted(self, f): return f in self.want

    def light(self, key, rim): stage.aim(self.S['key'], key); stage.aim(self.S['rim'], rim)

    def look(self, at, frm, lens=50, roll=0.0): stage.look(self.cam, at, frm, lens, roll)

    def shoot(self, f, layer='fig', **say):
        """Render the visible as this frame's layer. say: anything the painter should know (3D points are kept as such)."""
        if not self.wanted(f): return
        for h in self.heroes: h.write()
        bpy.context.view_layer.update(); sc = bpy.context.scene
        P = self.cam.calc_matrix_camera(bpy.context.evaluated_depsgraph_get(), x=W, y=H); V = self.cam.matrix_world.inverted()
        meta = dict(f=f, cam=[list(r) for r in (P @ V)], eye=list(self.cam.location), pts={k: list(v) for k, v in self.points.items()}, say=say)
        p = f'{self.out}/{f:03d}.{layer}'; stage.shoot(p + '.part.exr'); json.dump(meta, open(p + '.json', 'w')); os.rename(p + '.part.exr', p + '.exr')
        # The inkers take the pictures as they come; do not run far ahead of them.
        while len([n for n in os.listdir(self.out) if n.endswith('.exr')]) > 14: time.sleep(0.1)

    def mark(self, hero, name=''):
        """The places the painter hangs his light on: hands, head, feet, chest, the blade's two ends."""
        M = hero.rig.M; n = name
        for k, b in (('chest', 'chest'), ('head', 'head'), ('handL', 'handL'), ('handR', 'handR'), ('footL', 'footL'), ('footR', 'footR'), ('hips', 'pelvis')): self.points[n + k] = M[b].translation.copy()
        for s in 'LR':
            g = hero.grip(s); self.points[n + 'grip' + s] = g.translation.copy()
            if hero.who == 'elior' and s == 'R': self.points[n + 'hilt'] = g @ Vector((0, 0.13, 0)); self.points[n + 'tip'] = g @ Vector((0, 1.11, 0))
        self.points[n + 'eyeL'] = hero.pt('head', hero.co[list(human_eye(hero, 2))].mean(0)); self.points[n + 'eyeR'] = hero.pt('head', hero.co[list(human_eye(hero, 3))].mean(0))
        if hasattr(hero, 'nock'): self.points[n + 'nock'] = hero.nock.copy(); self.points[n + 'arrow'] = hero.nock + hero.aimDir * 0.70


def human_eye(h, k):
    c = h.__dict__.setdefault('_eye', {})
    if k not in c: c[k] = {i for p, f in zip(h.body.data.polygons, h.fs) if f == k for i in p.vertices}
    return c[k]


def ease(k, kind='io'):
    k = max(0.0, min(1.0, k))
    return {'io': k * k * (3 - 2 * k), 'in': k ** 3, 'out': 1 - (1 - k) ** 3, 'lin': k, 'snap': 1 - (1 - k) ** 6, 'hold': 0.0 if k < 1 else 1.0,
            'back': 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2}[kind]


class Track:
    """Key poses: (frame, pose, how it is come to). A pose names only what differs from the one before it."""

    def __init__(self, *keys, base=None):
        self.k = []; p = dict(base or human.BASE)
        for f, q, *e in keys: p = {**p, **q}; self.k.append((f, p, e[0] if e else 'io'))

    def __call__(self, f):
        k = self.k
        if f <= k[0][0]: return k[0][1]
        for a, b in zip(k, k[1:]):
            if f <= b[0]: return human.blend(a[1], b[1], ease((f - a[0]) / (b[0] - a[0]), b[2]))
        return k[-1][1]


class Shot:
    """One camera set-up: frames a..b, the poses, and functions of (f, k 0..1, hero) for the camera (at, from, lens[, roll]),
    the wind and the bow's draw. slow stretches time for the cloth; heavy lets it fall."""

    def __init__(self, a, b, keys, cam, light=((0.9, -0.8, 0.8), (-0.6, 1, 0.5)), wind=(0, 0, 0), slow=1.0, heavy=None, draw=None, layer='fig', say=None, base=None):
        self.a, self.b, self.track, self.cam, self.light, self.wind, self.slow, self.heavy, self.draw, self.layer, self.say = a, b, Track(*keys, base=base), cam, light, wind, slow, heavy, draw, layer, say


def at(v, *a): return v(*a) if callable(v) else v


def run(T, hero, shots):
    for s in shots:
        if not any(T.wanted(f) for f in range(s.a, s.b)): continue
        for f in range(s.a, s.b):
            k = (f - s.a) / max(1, s.b - s.a - 1); p = s.track(f); w = at(s.wind, f, k)
            if s.draw is not None: hero.draw = at(s.draw, f, k)
            if f == s.a: hero.begin(p, w)
            else: hero.step(p, T.dt * s.slow, w, gravity=s.heavy)
            c = at(s.cam, f, k, hero); T.look(*c); T.light(*at(s.light, f, k)); T.mark(hero)
            if s.say: at(s.say, T, f, k, hero)
            T.shoot(f, s.layer)


def mix(a, b, k): return tuple(x + (y - x) * k for x, y in zip(a, b)) if isinstance(a, (tuple, list)) else a + (b - a) * k


if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]; sys.modules['play'] = sys.modules['__main__']; m = importlib.import_module(a[0])
    want = set(int(x) for x in a[2].split(',')) | set(getattr(m, 'EXTRA', ()))   # extra: pictures the painter uses again and again
    os.makedirs(a[1], exist_ok=True); t = time.time(); m.act(Take(a[1], want)); open(a[1] + '/done', 'w').write('ok'); print('played', len(want), 'frames in', round(time.time() - t, 1), 's')
