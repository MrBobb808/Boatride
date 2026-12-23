"""Tirzah: The Arrow of Deliverance. "...The arrow of the LORD'S deliverance..." 2 Kings 13:17 (KJV)"""
from play import *
import heroes
LOW = dict(gripL=90.0, gripR=78.0, bladeL=(0.05, 0.0, 1), handL=(0.24, -0.56, 0.02), handR=(-0.10, -0.12, 0.04), elbowR=(-0.9, 0.25, 0.25), elbowL=(0.5, 0.2, -0.7), hips=(-40, 0, 0), chest=(-52, 0, 0), neck=(34, 0, 0), head=(50, 0, 0), yaw=88.0, hipsAt=(0, 0, -0.20), footL=(0.12, -0.52, 0), footR=(-0.14, 0.44, 0), toesR=(-50, 0, 0))


def act(T):
    e = T.add(heroes.Tirzah())
    run(T, e, [
        # she slides to a stop and draws
        Shot(0, 24, [(0, {**LOW, 'pos': (-1.5, 0, 0), 'handR': (0.0, -0.46, 0.0), 'handL': (0.20, -0.46, -0.20), 'bladeL': (0.5, 0, 1), 'hipsAt': (0, 0, -0.32)}), (9, {'pos': (0, 0, 0)}, 'out'), (12, {'handL': LOW['handL'], 'handR': (-0.02, -0.44, 0.04), 'bladeL': LOW['bladeL'], 'hipsAt': (0, 0, -0.24)}), (22, {'handR': LOW['handR'], 'hipsAt': (0, 0.04, -0.27)}, 'out')],
             lambda f, k, h: ((0.45, 0, 1.0), (0.75, -3.5 + 0.25 * k, 0.42), 27), ((0.8, -0.9, 0.7), (-0.9, 0.7, 0.3)), lambda f, k: (9, 0.5, 0.5) if f < 10 else (-7, 1, 1), draw=lambda f, k: clamp01((f - 11) / 11)),
        # the great bow in the cloud behind her
        Shot(24, 50, [(24, {**LOW, 'yaw': 72.0}), (50, {'handR': (-0.13, -0.09, 0.05)}, 'lin')], lambda f, k, h: ((0.35, 0, 1.72), (0.6, -6.4 + 0.5 * k, 0.32), 28), ((0.6, -0.8, 0.9), (0.2, 1, 0.8)), (-9, 2, 3), draw=lambda f, k: 1.0),
        # the eye along the shaft; the string goes
        Shot(50, 64, [(50, {**LOW, 'yaw': 60.0, 'head': (46, 6, 0)}), (58, {}), (59, {'handR': (-0.26, 0.04, 0.05), 'gripR': 15.0}, 'snap'), (64, {'handR': (-0.32, 0.08, 0.05)}, 'out')],
             lambda f, k, h: (h.rig.M['head'].translation + Vector((0.20, 0, 0.02)), h.rig.M['head'].translation + Vector((0.95 - 0.1 * k, -1.25, -0.05)), 52, 4), ((0.9, -0.9, 0.4), (-0.6, 0.9, 0.5)), lambda f, k: (-5, 1, 1) if f < 58 else (-14, 4, 2), draw=lambda f, k: 1.0 if f < 58 else 0.0),
        # it is done
        Shot(92, 118, [(92, {'yaw': -28.0, 'handL': (0.32, -0.16, -0.40), 'gripL': 90.0, 'bladeL': (0.72, 0.35, 0.62), 'handR': (-0.30, 0.0, -0.46), 'gripR': 35.0, 'hips': (0, 0, 0), 'chest': (0, 4, 0), 'footL': (0.16, -0.10, 0), 'footR': (-0.16, 0.12, 0), 'hipsAt': (0, 0, -0.02), 'head': (12, 8, 0)}), (104, {}), (114, {'head': (26, -8, 0)})],
             lambda f, k, h: ((0.75, 0, 1.12), (0.3, -3.1 + 0.2 * k, 0.60), 31), ((-0.9, -0.8, 0.5), (0.9, 0.9, 0.4)), (-8, 4, 3)),
    ])


def clamp01(x): return max(0.0, min(1.0, x))
