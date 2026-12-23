"""Elior: An Exceeding Great Army. "...and they lived, and stood up upon their feet, an exceeding great army." Ezekiel 37:10 (KJV)"""
from play import *
import heroes
EXTRA = [200, 201, 202, 203, 204, 205, 206, 207]
UP = dict(yaw=18.0, handR=(-0.02, -0.10, 0.50), handL=(0.06, -0.10, 0.43), bladeR=(0.05, 0.25, 1), gripR=92.0, gripL=92.0, elbowR=(-0.9, -0.3, 0.2), elbowL=(0.9, -0.3, 0.2), footL=(0.18, -0.16, 0), footR=(-0.18, 0.18, 0), hipsAt=(0, 0, -0.02), chest=(0, -12, 0), head=(0, -8, 0), shrugL=(0, 0, 0))
DOWN = dict(hipsAt=(0, 0, -0.44), hips=(0, 8, 0), chest=(0, 14, 0), spine=(0, 10, 0), head=(0, 14, 0), handR=(-0.05, -0.44, -0.16), handL=(0.05, -0.44, -0.20), bladeR=(0, -0.05, -1), bladeL=(0, -0.05, -1), footL=(0.20, -0.34, 0), footR=(-0.18, 0.36, 0.02), toesR=(-10, 45, 0), elbowR=(-0.8, 0.2, 0.1), elbowL=(0.8, 0.2, 0.1))
POINT = dict(yaw=78.0, hipsAt=(0, 0, -0.16), hips=(-10, 6, 0), chest=(26, 6, 0), handR=(-0.10, -0.60, 0.10), bladeR=(0, -1, 0.10), handL=(0.34, 0.10, -0.40), gripL=88.0, footL=(0.18, 0.40, 0), footR=(-0.18, -0.42, 0), kneeR=(-0.1, -1, 0), head=(-18, -4, 0), neck=(-6, 0, 0), gripR=92.0)


def runner(i):   # a stride of six: soldiers in the charge
    a = 2 * math.pi * i / 6; q = lambda s: (0.12 * s, -math.cos(a + (0 if s > 0 else math.pi)) * 0.46, max(0, math.sin(a + (0 if s > 0 else math.pi))) * 0.42)
    return dict(yaw=90.0, hipsAt=(0, 0, -0.10 + 0.05 * abs(math.sin(a))), hips=(0, 16, 0), chest=(math.sin(a) * 14, 12, 0), head=(0, -18, 0), footL=q(1), footR=q(-1), toesL=(0, 30 * math.sin(a), 0), toesR=(0, -30 * math.sin(a), 0), handR=(-0.24, -0.16, 0.36 + 0.05 * math.sin(a)), bladeR=(-0.1, -0.35, 1), gripR=92.0, handL=(0.30, -0.34 * math.cos(a + math.pi), -0.28), gripL=85.0)


def act(T):
    e = T.add(heroes.Elior())
    run(T, e, [
        Shot(0, 26, [(0, UP), (15, {'hipsAt': (0, 0, 0.03)}, 'lin'), (19, DOWN, 'in'), (26, {'hipsAt': (0, 0, -0.46)}, 'out')], lambda f, k, h: ((0.05, 0, 1.62 - 0.72 * ease((f - 15) / 5)), (1.15, -3.3 + 0.2 * k, 0.22), 25, -5 * (1 - ease((f - 15) / 5))), ((0.6, -1, -0.1), (-0.5, 1, 0.6)), lambda f, k: (-3, 2, 4) if f < 18 else (-1, 6, 5)),
        Shot(26, 58, [(26, {**DOWN, 'yaw': 180.0}), (58, {'head': (0, 0, 0), 'chest': (0, 10, 0)})], lambda f, k, h: ((0, 0, 1.5), (0, -5.6 - 0.5 * k, 1.55), 30), ((-0.7, -1, 0.9), (0.2, 1, 0.5)), (3.5, -3, 2.5)),
        Shot(58, 86, [(58, {**POINT, 'handR': (-0.34, 0.12, 0.36), 'bladeR': (-0.3, 0.5, 1), 'chest': (-30, 0, 0)}), (63, POINT, 'snap'), (86, {'hipsAt': (0, 0, -0.20)}, 'lin')], lambda f, k, h: ((0.25, 0, 1.22), (0.9 - 0.2 * k, -2.5, 0.85), 33, -4), ((0.9, -0.9, 0.7), (-0.8, 0.8, 0.4)), (9, 1, 1)),
        Shot(86, 116, [(86, {**DOWN, 'yaw': 24.0, 'hipsAt': (0, 0, -0.10), 'footL': (0.17, -0.12, 0), 'footR': (-0.17, 0.12, 0), 'toesR': (-12, 0, 0), 'handR': (-0.04, -0.40, -0.42), 'handL': (0.05, -0.41, -0.46), 'hips': (0, 0, 0), 'spine': (0, 4, 0), 'chest': (0, 6, 0), 'head': (0, 20, 0)}), (100, {}), (112, {'head': (-8, -4, 0)})], lambda f, k, h: ((0, 0, 1.06), (0.35, -3.0 + 0.2 * k, 0.7), 31), ((0.7, -1, 0.7), (-0.2, 1, 0.5)), (-4, 3, 2)),
    ])
    for c in e.cloth: c.ob.hide_render = True
    for i in range(6):
        e.begin({**human.BASE, **runner(i)}, (-12, 0, 2)); T.look((0, 0, 1.12), (0, -6, 1.12), 72); T.light((0.5, -1, 0.9), (-1, 0.6, 0.6)); T.shoot(200 + i)
    att = dict(footL=(0.13, 0, 0), footR=(-0.13, 0, 0), handR=(-0.10, -0.26, -0.12), bladeR=(0.02, -0.05, 1), gripR=92.0, handL=(0.30, -0.02, -0.46), gripL=80.0)
    for i, y in enumerate((0.0, 180.0)): e.begin({**human.BASE, **att, 'yaw': y}, (1, 2, 0)); T.look((0, 0, 1.12), (0, -6, 1.12), 72); T.light((0.7, -1, 0.8), (-0.4, 1, 0.6)); T.shoot(206 + i)
