"""Tirzah: The Stars in Their Courses. "They fought from heaven; the stars in their courses fought against Sisera." Judges 5:20 (KJV)"""
from play import *
import heroes
DRAWN = dict(gripL=90.0, gripR=78.0, bladeL=(0.10, 0.0, 1), handL=(0.22, -0.56, 0.02), handR=(-0.08, -0.12, 0.04), elbowR=(-0.9, 0.25, 0.25), elbowL=(0.5, 0.2, -0.7), hips=(-34, 0, 0), chest=(-52, 0, 0), neck=(30, 0, 0), head=(44, 0, 0))
AIR = dict(footL=(0.10, -0.10, 0.55), footR=(-0.14, 0.42, 0.30), hipsAt=(0, 0, 0.36), toesL=(0, -45, 0), toesR=(0, -50, 0), kneeL=(0.3, -1, 0.2))


def act(T):
    e = T.add(heroes.Tirzah()); sky_ = dict(DRAWN, chest=(-40, -6, 0), spine=(0, -4, 0), hips=(-24, 6, 0), head=(30, -14, 0), neck=(20, -6, 0), handL=(0.36, -0.40, 0.30), handR=(-0.06, -0.14, 0.0), bladeL=(-0.3, 0.55, 0.78), yaw=66.0)
    run(T, e, [
        # her eyes, the bow half drawn, night behind her
        Shot(0, 20, [(0, {**DRAWN, 'yaw': 40.0, 'head': (22, 22, 0), 'handR': (-0.10, -0.36, 0.04)}), (8, {}), (13, {'head': (34, 0, 0), 'handR': (-0.08, -0.12, 0.06)}, 'snap'), (20, {'head': (35, -2, 0)}, 'lin')],
             lambda f, k, h: (h.rig.M['head'].translation + Vector((0.06, 0, 0.07)), h.rig.M['head'].translation + Vector((0.62 - 0.1 * k, -1.35, -0.16)), 58), ((0.9, -0.9, 0.5), (-0.7, 0.8, 0.5)), (-4, 1, 0.8), draw=lambda f, k: 0.95),
        # up off the ground, the shaft to heaven
        Shot(20, 44, [(20, {**sky_, **AIR, 'pos': (0, 0, -0.9), 'handR': (-0.10, -0.40, 0.02)}), (30, {'pos': (0, 0, 0.34)}, 'out'), (33, {'handR': (-0.10, -0.06, -0.04), 'pos': (0, 0, 0.40)}, 'out'), (37, {'pos': (0, 0, 0.42)}, 'lin'), (38, {'handR': (-0.32, 0.08, 0.10), 'gripR': 20.0}, 'snap'), (44, {'pos': (0, 0, 0.30), 'handR': (-0.40, 0.14, 0.12)}, 'in')],
             lambda f, k, h: ((0.22, 0, 1.80), (0.90, -3.5, 1.0), 27, 6), ((0.5, -0.9, 1), (-0.8, 0.8, 0.2)), lambda f, k: (0, 0.5, -7 if f < 34 else 2), draw=lambda f, k: 1.0 if f < 37 else 0.0),
        # small, under the turning sky
        Shot(44, 68, [(44, {**DRAWN, 'yaw': 180.0, 'hips': (0, 0, 0), 'chest': (0, -8, 0), 'neck': (0, -8, 0), 'head': (0, -16, 0), 'handL': (0.40, -0.12, -0.34), 'bladeL': (0.4, 0.1, 1), 'handR': (-0.24, -0.42, 0.40), 'gripR': 12.0, 'footL': (0.16, -0.06, 0), 'footR': (-0.16, 0.10, 0)}), (68, {'handR': (-0.16, -0.36, 0.54)})],
             lambda f, k, h: ((0, 0, 2.15), (0, -7.4 + 0.5 * k, 0.55), 30), ((0.3, -0.7, 1), (0.5, 1, 0.6)), (3, -2, 1)),
        # her hand comes down, and they come down
        Shot(68, 78, [(68, {'yaw': 62.0, 'handR': (-0.20, -0.20, 0.58), 'gripR': 8.0, 'handL': (0.34, 0.10, -0.34), 'gripL': 90.0, 'bladeL': (0.2, 0.5, 0.9), 'chest': (10, -10, 0), 'footL': (0.16, -0.2, 0), 'footR': (-0.16, 0.25, 0), 'hipsAt': (0, 0, -0.05)}), (72, {'handR': (-0.10, -0.60, -0.04), 'chest': (30, 12, 0), 'hipsAt': (0, 0, -0.14), 'footR': (-0.18, 0.40, 0)}, 'snap'), (78, {'hipsAt': (0, 0, -0.16)}, 'lin')],
             lambda f, k, h: ((0.25, 0, 1.28), (0.7, -2.35, 0.75), 32, -5), ((0.9, -0.8, 0.9), (-0.8, 0.7, 0.5)), (8, 1, 1)),
        # her back to it
        Shot(96, 120, [(96, {'yaw': 24.0, 'handL': (0.36, -0.10, -0.40), 'gripL': 90.0, 'bladeL': (0.75, -0.25, 0.62), 'handR': (-0.32, 0.02, -0.44), 'gripR': 35.0, 'footL': (0.15, -0.10, 0), 'footR': (-0.15, 0.12, 0), 'head': (-10, 16, 0), 'hipsAt': (0, 0, -0.03)}), (106, {}), (116, {'head': (10, -4, 0)})],
             lambda f, k, h: ((0.62, 0, 1.12), (0.1, -2.95 + 0.2 * k, 0.72), 31), ((-0.8, -0.9, 0.7), (0.6, 1, 0.5)), (5, -6, 3)),
    ])
