"""Uri: Chariot of Fire. "...behold, there appeared a chariot of fire, and horses of fire..." 2 Kings 2:11 (KJV)"""
from play import *
import heroes, team
EXTRA = [200, 201]
RIDE = dict(hipsAt=(0, 0, -0.12), footL=(0.15, -0.14, 0), footR=(-0.15, 0.16, 0), chest=(0, 12, 0), handL=(0.14, -0.50, -0.26), handR=(-0.14, -0.50, -0.26), gripL=95.0, gripR=95.0, bladeL=(-1, 0, 0.1), bladeR=(1, 0, 0.1), elbowL=(0.7, 0.4, -0.6), elbowR=(-0.7, 0.4, -0.6), head=(0, -6, 0))


def act(T):
    e = T.add(heroes.Uri()); H = [team.Horse('horse a', '#ff9a2a'), team.Horse('horse b', '#f2601c')]; C = team.Chariot(); R = team.Reins(); fire = [*H, C, R]
    def show(on): [o.show(on) for o in fire]
    def points():
        for i, h in enumerate(H): T.points.update({f'{k}_{i}': v.copy() for k, v in h.pts.items()})
        T.points['axle'] = C.M.translation + Vector((0, 0, 0.6)); T.points['carL'] = C.M @ Vector((0, -0.62, 0.0)); T.points['carB'] = C.M @ Vector((-0.4, 0, 0.7))
    def team_at(ph, x=0.0, y=0.0, yaw=0.0, rear=0.0, tilt=0.0, gap=0.44):
        r = Matrix.Rotation(math.radians(yaw), 3, 'Z')
        for i, h in enumerate(H): p = r @ Vector((2.55 + 0.12 * i, (-1 + 2 * i) * gap, 0)); h.set(ph + 0.13 * i, (x + p.x, y + p.y, 0), yaw, rear, 0)
        C.set((x, y, 0.02 * math.sin(ph * 25)), yaw, ph * 560, tilt); return r
    def both(f):   # Uri and what burns, each its own layer
        show(False); T.shoot(f, 'fig'); e.show(False); show(True); points(); T.shoot(f, 'team'); e.show(True)
    show(False)
    run(T, e, [
        # arms crossed, then flung wide: fire round him
        Shot(0, 24, [(0, {'yaw': 10.0, 'hipsAt': (0, 0, -0.16), 'chest': (0, 26, 0), 'head': (0, 16, 0), 'handL': (-0.16, -0.36, -0.06), 'handR': (0.16, -0.40, -0.10), 'gripL': 90.0, 'gripR': 90.0, 'footL': (0.24, -0.06, 0), 'footR': (-0.24, 0.06, 0)}), (11, {'hipsAt': (0, 0, -0.20)}, 'lin'), (15, {'hipsAt': (0, 0, -0.06), 'chest': (0, -14, 0), 'head': (0, -8, 0), 'handL': (0.56, -0.08, 0.10), 'handR': (-0.56, -0.08, 0.10), 'gripL': 20.0, 'gripR': 20.0, 'palmDirL': (0, -0.8, 0.5), 'palmDirR': (0, -0.8, 0.5)}, 'snap'), (24, {'hipsAt': (0, 0, -0.03)}, 'lin')],
             lambda f, k, h: ((0, 0, 1.06), (0.35, -3.1 + 0.2 * k, 0.40), 28), ((0.4, -1, -0.5), (-0.5, 1, 0.6)), lambda f, k: (0, 1, 2) if f < 12 else (7, 5, 5))])
    # out of the fire toward us, horses first
    ride = {**human.BASE, **RIDE}
    if any(T.wanted(f) for f in range(24, 46)):
        for f in range(24, 46):
            k = (f - 24) / 21; ph = f / 11; yaw = -62.0; x, y = -1.9 + 1.2 * k, 5.4 - 2.8 * k; r = team_at(ph, x, y, yaw); p = {**ride, 'pos': (x - 0.06, y, 0.62), 'yaw': yaw + 90}
            e.begin(p, (0, 0, 0)) if f == 24 else e.step(p, T.dt, r @ Vector((-13, 2 * math.sin(f), 2))); reins(R, e, H); T.look((0.10, 1.2, 1.38), (0.95, -2.9, 0.42), 27, -5 + 3 * k); T.light((0.6, -1, 0.3), (-0.7, 0.8, 0.5)); T.mark(e); both(f)
    # beside them at the gallop
    if any(T.wanted(f) for f in range(46, 78)):
        tr = Track((46, {}), (58, {}), (64, {'handR': (-0.20, -0.16, 0.50), 'chest': (0, -4, 0), 'bladeR': (0.2, 0.2, 1)}), (72, {}), (76, {'handR': (-0.12, -0.60, 0.16), 'chest': (10, 18, 0), 'bladeR': (0, -1, 0.3)}, 'snap'), base=ride)
        for f in range(46, 78):
            k = (f - 46) / 31; ph = f / 11; team_at(ph, -1.75, 0, 0); p = {**tr(f), 'pos': (-1.80, 0, 0.62 + 0.03 * math.sin(ph * 25)), 'yaw': 90.0}
            e.begin(p, (-8, 0, 0)) if f == 46 else e.step(p, T.dt, (-15, 1.5 * math.sin(f * 1.3), 1.5)); reins(R, e, H, right=f < 60); T.look((0.42 - 0.35 * k, 0, 1.26), (1.0 - 1.4 * k, -6.4 + 0.5 * k, 0.75), 31, -3); T.light((0.6, -1, 0.7), (-0.9, 0.7, 0.4)); T.mark(e); both(f)
    show(False)
    run(T, e, [
        Shot(92, 120, [(92, {'yaw': -22.0, 'handL': (0.30, -0.16, -0.38), 'handR': (-0.34, -0.10, -0.42), 'gripL': 40.0, 'gripR': 85.0, 'footL': (0.17, -0.10, 0), 'footR': (-0.17, 0.12, 0), 'head': (8, 14, 0), 'hipsAt': (0, 0, -0.03)}), (104, {}), (114, {'head': (16, -6, 0)})],
             lambda f, k, h: ((-0.72, 0, 1.10), (-0.3, -3.05 + 0.15 * k, 0.55), 30), ((-0.8, -0.9, 0.4), (0.9, 0.9, 0.5)), (7, 6, 3))])
    # the team going up, small, for the last picture
    for i in range(2):
        team_at(0.1 + 0.5 * i, -1.7, 0, 0); e.begin({**ride, 'pos': (-1.75, 0, 0.62), 'yaw': 90.0}, (-10, 0, 1)); reins(R, e, H); show(True); T.look((0.3, 0, 1.2), (0.3, -8, 1.3), 42); T.shoot(200 + i)


def reins(R, e, H, right=True):
    L, r = e.grip('L').translation, e.grip('R').translation if right else e.grip('L').translation; bit = [h.pts['nose'] + (h.pts['eye'] - h.pts['nose']) * 0.25 for h in H]
    R.set([(L, bit[1]), (r, bit[0]), (L, bit[0]), (r, bit[1])])
