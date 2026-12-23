"""Uri: Seven Times Heated. "...that they should heat the furnace one seven times more than it was wont to be heated." Daniel 3:19 (KJV)"""
from play import *
import heroes
PALM = dict(gripR=8.0, thumbR=2.0, palmDirR=(0, -1, 0.05), tipsR=(0, -0.1, 1), handR=(-0.10, -0.60, 0.02), elbowR=(-0.8, 0.1, -0.5))


def act(T):
    e = T.add(heroes.Uri())
    run(T, e, [
        # a flame in his hand lights his face from beneath
        Shot(0, 24, [(0, {'yaw': 14.0, 'handR': (-0.04, -0.40, -0.10), 'palmDirR': (0, -0.05, 1), 'tipsR': (0.25, -1, 0), 'gripR': 24.0, 'elbowR': (-0.7, 0.2, -0.7), 'head': (0, 18, 0), 'neck': (0, 10, 0)}), (12, {}), (16, {'head': (-4, 0, 0), 'gripR': 78.0, 'handR': (-0.04, -0.40, -0.08)}, 'snap'), (24, {'head': (-4, -3, 0)}, 'lin')],
             lambda f, k, h: (h.rig.M['head'].translation + Vector((0.10, 0, -0.13)), h.rig.M['head'].translation + Vector((0.42 - 0.08 * k, -1.6 + 0.1 * k, -0.24)), 40), ((0.9, -1, -0.35), (-0.8, 0.8, 0.4)), lambda f, k: (-4, 1.5, 1)),
        # the palm thrown out at them: seven rings
        Shot(24, 50, [(24, {**PALM, 'yaw': 8.0, 'handR': (-0.26, 0.05, -0.05), 'chest': (-40, 4, 0), 'footL': (0.18, 0.35, 0), 'footR': (-0.16, -0.45, 0), 'hipsAt': (0, 0, -0.10)}), (28, {'handR': (-0.42, -0.50, 0.05), 'chest': (26, 10, 0), 'hips': (14, 6, 0), 'head': (-28, -6, 0), 'handL': (0.34, 0.12, -0.30), 'gripL': 85.0, 'hipsAt': (0, -0.05, -0.20)}, 'snap'), (50, {'hipsAt': (0, -0.02, -0.22)}, 'lin')],
             lambda f, k, h: ((0.04, -0.2, 1.12), (-0.34, -1.75, 0.92), 19, -5), ((0.5, -1, -0.3), (-0.6, 1, 0.5)), (0, 7, 3)),
        # he closes his hand, and they close
        Shot(50, 82, [(50, {'yaw': 74.0, **PALM, 'palmDirR': (-0.3, -1, 0), 'handR': (-0.08, -0.58, 0.14), 'chest': (16, 0, 0), 'footL': (0.16, 0.30, 0), 'footR': (-0.16, -0.32, 0), 'hipsAt': (0, 0, -0.10), 'handL': (0.32, 0.05, -0.40)}), (62, {'handR': (-0.10, -0.52, 0.12), 'gripR': 40.0}, 'in'), (68, {'gripR': 96.0, 'thumbR': 50.0, 'handR': (-0.14, -0.40, 0.08), 'hipsAt': (0, 0, -0.16)}, 'snap'), (78, {}, 'lin')],
             lambda f, k, h: ((1.30, 0, 1.15), (1.0, -4.3, 0.95), 30), ((0.9, -0.7, 0.2), (0.6, 0.9, 0.4)), lambda f, k: (-3, 1, 1) if f < 64 else (8, 0, 1)),
        # the furnace
        Shot(82, 118, [(82, {'yaw': 18.0, 'handL': (0.52, -0.02, -0.16), 'handR': (-0.52, -0.02, -0.16), 'palmDirL': (0, -0.3, 1), 'palmDirR': (0, -0.3, 1), 'tipsL': (1, -0.2, 0), 'tipsR': (-1, -0.2, 0), 'gripL': 26.0, 'gripR': 26.0, 'footL': (0.18, -0.10, 0), 'footR': (-0.18, 0.14, 0), 'head': (0, 14, 0), 'hipsAt': (0, 0, -0.03)}), (100, {'handL': (0.56, -0.02, 0.02), 'handR': (-0.56, -0.02, 0.02), 'head': (0, -4, 0)}), (118, {'head': (0, -10, 0)})],
             lambda f, k, h: ((0, 0, 1.10), (0.2, -3.0 - 0.3 * k, 0.45), 28), ((0.6, -1, 0.5), (-0.2, 1, 0.6)), lambda f, k: (-9, 6, 4)),
    ])
