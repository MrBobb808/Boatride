"""Elior: The Sun Stood Still. "And the sun stood still, and the moon stayed, until the people had avenged themselves upon
their enemies." Joshua 10:13 (KJV)"""
from play import *
LENGTH = 116
import heroes
LOW = dict(hipsAt=(0, 0, -0.24), hips=(-18, 12, 0), spine=(-10, 10, 0), chest=(-22, 12, 0), neck=(15, -8, 0), head=(26, -10, 0), footL=(0.16, -0.46, 0), footR=(-0.2, 0.42, 0), toesR=(-40, 0, 0),
           handR=(0.20, -0.20, -0.46), bladeR=(0.35, 0.95, -0.05), gripR=92.0, elbowR=(-0.5, 0.1, -0.6), handL=(0.30, -0.16, -0.44), gripL=80.0, elbowL=(0.7, 0.5, 0))
STAND = dict(hipsAt=(0, 0, -0.03), footL=(0.14, -0.08, 0), footR=(-0.16, 0.10, 0), handR=(-0.36, -0.10, -0.50), bladeR=(-0.25, -0.35, -0.9), gripR=92.0, gripL=55.0, handL=(0.34, -0.02, -0.46))
CUTS = [   # pose, yaw, camera from (round him, in his own space), lens
    (dict(chest=(-46, 6, 0), hips=(-26, 6, 0), handR=(-0.50, -0.30, 0.02), bladeR=(-0.75, -0.62, 0.05), handL=(0.3, 0.1, -0.25), footL=(0.2, -0.55, 0), footR=(-0.2, 0.45, 0), hipsAt=(0, 0, -0.22), head=(30, 0, 0)), 40, (0.9, -2.6, 0.7), 30),
    (dict(chest=(20, -16, 0), hips=(8, -6, 0), handR=(-0.10, -0.38, 0.50), bladeR=(0.15, -0.35, 1.0), handL=(0.36, 0.2, -0.2), footL=(0.2, -0.3, 0), footR=(-0.2, 0.5, 0.05), hipsAt=(0, -0.05, -0.08), head=(-10, -20, 0)), -30, (-1.5, -2.1, 0.25), 28),
    (dict(chest=(30, 30, 0), hips=(20, 22, 0), handR=(0.12, -0.50, -0.42), bladeR=(0.35, -0.75, -0.65), handL=(0.18, -0.46, -0.46), gripL=90.0, footL=(0.22, -0.5, 0), footR=(-0.22, 0.4, 0), hipsAt=(0, -0.05, -0.30), head=(-15, -26, 0)), 62, (1.3, -2.4, 0.55), 27),
    (dict(chest=(40, 4, 0), hips=(20, 4, 0), handR=(-0.06, -0.62, 0.02), bladeR=(0, -1, 0.02), handL=(0.34, 0.35, -0.10), footL=(0.18, -0.35, 0), footR=(-0.2, 0.62, 0), hipsAt=(0, -0.1, -0.24), head=(-25, 0, 0)), 0, (1.0, -2.3, 0.5), 24),
    (dict(chest=(-60, -4, 0), hips=(-30, -4, 0), handR=(-0.52, 0.10, 0.12), bladeR=(-0.85, 0.35, 0.35), handL=(0.40, -0.35, 0.05), footL=(0.24, -0.45, 0), footR=(-0.24, 0.45, 0), hipsAt=(0, 0, -0.20), head=(55, 0, 0)), 150, (0.7, -2.7, 0.9), 32),
    (dict(chest=(10, -20, 0), hips=(0, -10, 0), handR=(-0.08, -0.10, 0.56), bladeR=(0.10, 0.75, 0.62), handL=(0.04, -0.12, 0.52), gripL=92.0, footL=(0.2, -0.2, 0.55), footR=(-0.15, 0.45, 0.40), hipsAt=(0, 0, 0.42), head=(0, 10, 0)), 20, (0.8, -2.5, -0.25), 26)]


def act(T):
    e = T.add(heroes.Elior()); wind = (0, 0, 0)
    for f in range(LENGTH):
        rim = '#ffd27a'
        if f < 22:   # his face, bowed, then up: the sun behind it
            tr = Track((0, {**STAND, 'yaw': 62.0, 'head': (0, 26, 0), 'neck': (0, 14, 0)}), (9, {}), (14, {'head': (-14, -6, 0), 'neck': (-4, 0, 0)}, 'snap'), (22, {'head': (-15, -8, 0)}, 'lin')); p = tr(f)
            w = (-5, 1.5, 0.6) if f < 12 else (-1.2, 0.3, 0.2)
            e.begin(p, w) if f == 0 else e.step(p, T.dt, w); h = e.rig.M['head'].translation; k = ease(f / 22, 'lin')
            T.look(h + Vector((0.10, 0, 0.055)), h + Vector((0.42 - 0.08 * k, -1.35 + 0.18 * k, -0.10)), 62); T.light((0.9, -0.8, 0.3), (-0.4, 1, 0.5))
        elif f < 38:   # the stance, small before the sun
            tr = Track((22, {**STAND, 'yaw': 90.0}), (30, LOW, 'snap'), (38, {'hipsAt': (0, 0.05, -0.28)}, 'lin')); p = tr(f); w = (-3, 1, 0.4) if f < 28 else (0, 0, 0)
            e.begin(p, w) if f == 22 else e.step(p, T.dt, w); T.look((1.65, 0, 0.95), (1.35, -5.2, 0.30), 30); T.light((0.7, -1, 0.5), (0.1, 1, 0.5))
        elif f < 42:   # gone: the last of him stretched along the ground
            p = Track((38, {**LOW, 'yaw': 90.0, 'chest': (-10, 40, 0), 'hipsAt': (0, 0, -0.30)}))(f); p['pos'] = ((f - 37) * 0.75, 0, 0); e.step(p, T.dt, (-14, 0, 0)); T.look((1.65, 0, 0.95), (1.35, -5.2, 0.30), 30)
        elif f < 66:   # six cuts, four frames each
            i, j = divmod(f - 42, 4); q, yaw, cam, lens = CUTS[i]; a = CUTS[i - 1][0] if i else LOW
            p = Track((0, {**a, 'yaw': yaw - 34.0}), (2, {**q, 'yaw': float(yaw)}, 'snap'), (3, {'yaw': yaw + 5.0}))(j)
            e.begin(p, (0, 3, 1)) if j == 0 else e.step(p, T.dt, (math.sin(i * 2) * 9, math.cos(i * 2) * 9, 2)); c = Vector((0, 0, 0.98 + (0.4 if i == 5 else 0)))
            r = Matrix.Rotation(math.radians(yaw), 3, 'Z'); T.look(c, c + r @ Vector(cam) * (1.0 - 0.02 * j), lens, roll=(-9, 8, -6, 0, 10, -8)[i]); T.light(r @ Vector((0.8, -1, 0.9)), r @ Vector((-0.8, 0.9, 0.4)))
        elif f < 94:   # past them all, his back to it; the blade comes slowly down
            tr = Track((66, {**CUTS[0][0], 'yaw': 70.0, 'hipsAt': (0, 0, -0.32), 'chest': (-50, 14, 0)}), (72, {'chest': (-54, 16, 0)}, 'lin'), (84, {'hipsAt': (0, 0, -0.10), 'chest': (-20, 6, 0), 'hips': (-10, 4, 0), 'handR': (-0.42, -0.40, -0.16), 'bladeR': (-0.62, -0.30, 0.72), 'footL': (0.18, -0.28, 0), 'footR': (-0.18, 0.28, 0)}), (90, {}), (92, {'handR': (-0.40, -0.12, -0.46), 'bladeR': (-0.4, -0.45, -0.8), 'chest': (-26, 4, 0)}, 'snap'))
            p = tr(f); w = (0, 0.0, 0) if f < 90 else (2, -6, 1); g = 0.8 if f < 90 else None
            e.begin(p, (-2, 5, 0.5)) if f == 66 else e.step(p, T.dt * (0.35 if f < 90 else 1), w, gravity=g); k = ease((f - 66) / 26, 'lin'); T.look((-0.80, 0.4, 0.97), (0.95 - 0.14 * k, -3.55 + 0.18 * k, 0.50), 33); T.light((0.9, -0.7, 0.8), (-0.6, 1, 0.35))
        else:   # the burst behind him
            tr = Track((94, {**STAND, 'yaw': 28.0, 'head': (-6, 6, 0), 'handR': (-0.40, -0.12, -0.46), 'bladeR': (-0.4, -0.45, -0.8)}), (116, {'head': (-14, -4, 0), 'chest': (-8, 0, 0)}))
            p = tr(f); w = (-9, -5, 4); e.begin(p, w) if f == 94 else e.step(p, T.dt, w); k = ease((f - 94) / 22, 'out'); T.look((-0.45, 0, 1.12), (0.5, -2.85 - 0.45 * k, 0.55 - 0.1 * k), 31); T.light((0.9, -0.9, 0.5), (-0.3, 1, 0.5))
        T.mark(e); T.shoot(f)
