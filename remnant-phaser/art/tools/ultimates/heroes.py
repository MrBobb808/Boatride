"""The four heroes as inked figures: the base body, their dress cut from its own surface, hair in locks, cloth that moves."""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix, Quaternion
from mathutils.bvhtree import BVHTree
import human, stage
from cloth import Sheet, Rope
from stage import ink

rnd = np.random.default_rng


def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))


class Hero:
    who = ''; kind = 'male'; wide = 1.0; tall = 1.0; skin = '#8a5230'

    def __init__(self, sub=1):
        self.objs, self.fixed, self.cloth, self.extra = [], [], [], {}
        body, eyes, fs = human.load(self.kind); self.body, self.eyes, self.fs = body, eyes, fs
        me = body.data
        for v in me.vertices:
            v.co.x *= self.wide * self.tall; v.co.y *= (self.wide * 0.5 + 0.5) * self.tall; v.co.z *= self.tall
        # Eyes that read at a glance: the lids opened round their middle, wider and taller than life.
        for k in (2, 3):
            i = list({q for p, f in zip(me.polygons, fs) if f == k for q in p.vertices}); c = np.mean([me.vertices[q].co[:] for q in i], 0)
            for v in me.vertices:
                d = np.array(v.co[:]) - c; r = math.hypot(d[0] / 1.5, d[2])
                if d[1] > 0.05 or r > 0.05: continue
                w = math.exp(-(r / 0.0135) ** 2); v.co.z += d[2] * self.open * w; v.co.x += d[0] * 0.22 * w
        self.shape(me)
        self.rig = human.Rig(body, fs); self.J = self.rig.J
        me.materials.clear(); me.materials.append(ink(self.who + 'skin', self.skin))
        self.co = self.rig.co; self.dom = self.rig.dom; self.nor = np.array([v.normal[:] for v in me.vertices])
        self.bvh = BVHTree.FromPolygons([tuple(c) for c in self.co], [tuple(p.vertices) for p in me.polygons])
        self.sub = sub
        for e in eyes: self.eye(e)
        self.dress(); self.hair()
        self.smooth(body)
        self.objs += [body, self.rig.ob] + eyes
        self.t = 0.0
        human.pose(self.rig, human.BASE)

    def shape(self, me): pass

    # ------------------------------------------------ parts
    def smooth(self, ob):
        m = ob.modifiers.new('sub', 'SUBSURF'); m.levels = 0; m.render_levels = self.sub
        ob.cycles.shadow_terminator_offset = 0.15; ob.cycles.shadow_terminator_geometry_offset = 0.15

    def along(self, bone, joints=None):
        """How far each vertex lies along a bone, 0 at its head and 1 at its tail."""
        r = self.rig.ob.data.bones[bone]; a = np.array(r.head_local); b = np.array(r.tail_local); d = b - a
        return (self.co - a) @ d / (d @ d)

    def on(self, bone, lo=-9.0, hi=9.0):
        t = self.along(bone); return (self.dom == bone) & (t >= lo) & (t <= hi)

    def shell(self, name, mask, off, inkm, trim=None, thick=0.006, puff=None, rings=1):
        """Dress cut from the body: the faces under the mask, lifted off the skin, its hem in a second ink."""
        src = self.body.data; keep = [p.index for p in src.polygons if all(mask[i] for i in p.vertices)]
        ob = self.body.copy(); ob.data = src.copy(); ob.name = name; bpy.context.scene.collection.objects.link(ob)
        ob.modifiers.clear(); a = ob.modifiers.new('a', 'ARMATURE'); a.object = self.rig.ob
        for i, v in enumerate(ob.data.vertices):
            o = off + (puff(self.co[i]) if puff else 0); v.co = Vector(self.co[i] + self.nor[i] * o)
        bm = bmesh.new(); bm.from_mesh(ob.data); bm.faces.ensure_lookup_table(); K = set(keep)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.index not in K], context='FACES')
        ob.data.materials.clear(); ob.data.materials.append(inkm)
        if trim:
            ob.data.materials.append(trim); edge = {f for e in bm.edges if e.is_boundary for f in e.link_faces}
            for _ in range(rings - 1): edge |= {g for f in edge for e in f.edges for g in e.link_faces}
            for f in bm.faces: f.material_index = 1 if f in edge else 0
        else:
            for f in bm.faces: f.material_index = 0
        bm.to_mesh(ob.data); bm.free()
        s = ob.modifiers.new('s', 'SOLIDIFY'); s.thickness = thick; s.offset = 1; self.smooth(ob); self.objs.append(ob)
        return ob

    def mesh(self, name, verts, faces, inks, mats=None, smooth=True):
        me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces)
        for i in inks: me.materials.append(i)
        if mats is not None: me.polygons.foreach_set('material_index', mats)
        if smooth: me.shade_smooth()
        ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); self.objs.append(ob); return ob

    def fix(self, ob, bone, local=None):
        """Rides a bone; its mesh is already where it belongs at rest (or local says where)."""
        self.fixed.append((ob, bone, self.rig.rest[bone].inverted() @ (local or Matrix.Identity(4)))); return ob

    def ellipsoid(self, name, c, r, inkm, bone, rot=None, cut=None, seg=20, rng=12, trim=None):
        """A dome: an ellipsoid, or as much of it as lies above cut (-1..1 of its own up)."""
        V, F, G = [], [], []; hi = math.pi if cut is None else math.acos(cut)
        for i in range(rng + 1):
            p = hi * i / rng
            for j in range(seg): a = 2 * math.pi * j / seg; V.append(Vector((math.sin(p) * math.cos(a) * r[0], math.sin(p) * math.sin(a) * r[1], math.cos(p) * r[2])))
        for i in range(rng):
            for j in range(seg): F.append((i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j)[::-1]); G.append(1 if trim and i >= rng - 2 else 0)
        m = rot.to_matrix() if isinstance(rot, Quaternion) else (rot or Matrix.Identity(3)); V = [m @ v + Vector(c) for v in V]
        ob = self.mesh(name, V, F, [inkm] + ([trim] if trim else []), G)
        if cut is not None: s = ob.modifiers.new('s', 'SOLIDIFY'); s.thickness = 0.008; s.offset = 1
        return self.fix(ob, bone)

    def band(self, name, bone, t, r, inkm, tube=0.012, flat=1.0, axis=None, at=None):
        """A ring round a limb or the waist."""
        b = self.rig.ob.data.bones[bone]; a = Vector(b.head_local); d = Vector(b.tail_local) - a; c = Vector(at) if at is not None else a + d * t; y = (Vector(axis) if axis else d).normalized()
        x = y.orthogonal().normalized(); z = x.cross(y); V, F = [], []; n, m = 28, 8; rx, rz = (r if isinstance(r, tuple) else (r, r))
        if axis or at is not None: x = Vector((1, 0, 0)); x = (x - y * x.dot(y)).normalized(); z = x.cross(y)
        for i in range(n):
            A = 2 * math.pi * i / n; o = x * math.cos(A) * rx + z * math.sin(A) * rz; u = o.normalized()
            for j in range(m): B = 2 * math.pi * j / m; V.append(c + o + u * math.cos(B) * tube + y * math.sin(B) * tube * flat)
        for i in range(n):
            for j in range(m): F.append((i * m + j, i * m + (j + 1) % m, ((i + 1) % n) * m + (j + 1) % m, ((i + 1) % n) * m + j))
        return self.fix(self.mesh(name, V, F, [inkm]), bone)

    # ------------------------------------------------ head
    def eye(self, e):
        e.parent = None; me = e.data; k = self.tall
        c = np.array([v.co[:] for v in me.vertices]); mid = (c.min(0) + c.max(0)) / 2; r = (c.max(0) - c.min(0)).max() / 2
        s = 1 if '.eye.L' in e.name else -1
        set_ = human.L['eye'] if s > 0 else human.R['eye']; q = self.co[list({i for p, f in zip(self.body.data.polygons, self.fs) if f == set_ for i in p.vertices})]
        # Seated just behind its own lids.
        lid = q.mean(0); r *= 1.16; at = Vector((lid[0], lid[1] + r * 0.80, lid[2] + 0.0005))
        for v in me.vertices: v.co = Vector((Vector(v.co) - Vector(mid)) * 1.16) + at
        me.materials.clear()
        for n, c in (('white', '#f3ead8'), ('iris', self.iris), ('pupil', '#0a0608')): me.materials.append(ink(self.who + n if n == 'iris' else n, c, glow=0.25 if n != 'pupil' else 0))
        look = Vector((0, -1, -0.02)).normalized()
        for p in me.polygons:
            d = (p.center - at).normalized().dot(look); p.material_index = 2 if d > 0.965 else 1 if d > 0.86 else 0
        me.shade_smooth(); e.matrix_world = Matrix.Identity(4); e.location = (0, 0, 0); self.fix(e, 'head')

    iris = '#5a3216'; open = 0.95

    def scalp(self, az, el, r=0.3):
        """The point of the head that way from its middle (az 0 is the face, 90 its left; el up), and its normal."""
        a, e = math.radians(az), math.radians(el); d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))); c = self.skull()
        p, n, _, _ = self.bvh.ray_cast(c + d * r, -d); return (p, n, d) if p else (c + d * 0.1, d, d)

    def skull(self): j = self.J; return Vector((0, j['head'][1] - 0.035 * self.tall, j['crown'][2] - 0.105 * self.tall))

    @staticmethod
    def line(az, front=50, temple=36, ear=14, nape=-34):
        """The hairline's height by the angle round the head."""
        return float(np.interp(abs((az + 180) % 360 - 180), [0, 45, 78, 100, 135, 180], [front, temple, ear, ear - 6, nape + 14, nape]))

    def cap(self, inkm, lift=0.006, **k):
        c = np.array(self.skull()); d = self.co - c; az = np.degrees(np.arctan2(d[:, 0], -d[:, 1])); el = np.degrees(np.arctan2(d[:, 2], np.hypot(d[:, 0], d[:, 1])))
        lim = np.array([self.line(a, **k) for a in az]); m = (el > lim - 3) & ((self.dom == 'head') | (self.dom == 'neck'))
        ears = np.zeros(len(self.co), bool)
        for p, f in zip(self.body.data.polygons, self.fs):
            if f in (4, 5): ears[list(p.vertices)] = True
        return self.shell(self.who + 'cap', m & ~ears, lift, inkm, thick=0.004)

    def locks(self, name, items, inkm, sides=6, rings=6, tipink=None):
        """items: (root, direction, bend, length, width). Tapered locks, one mesh; each vertex remembers how far out it is."""
        V, F, flex, G = [], [], [], []
        for root, d, bend, ln, w in items:
            d = Vector(d).normalized(); x = d.orthogonal().normalized(); b0 = len(V); p = Vector(root) - d * w * 0.4
            for r in range(rings):
                k = r / (rings - 1); u = (d + Vector(bend) * k * 1.4).normalized(); x = (x - u * x.dot(u)).normalized(); y = u.cross(x)
                rad = w * (1 - k ** 1.6) * (0.75 + 0.6 * math.sin(math.pi * min(1, k * 1.2 + 0.15))) if r < rings - 1 else 0.0004
                for s in range(sides): a = 2 * math.pi * s / sides; V.append(p + (x * math.cos(a) + y * math.sin(a) * 0.62) * rad); flex.append(k * k * ln)
                p = p + u * ln / (rings - 1)
            for r in range(rings - 1):
                for s in range(sides): F.append((b0 + r * sides + s, b0 + r * sides + (s + 1) % sides, b0 + (r + 1) * sides + (s + 1) % sides, b0 + (r + 1) * sides + s)); G.append(1 if tipink and r >= rings - 3 else 0)
        ob = self.mesh(name, V, F, [inkm] + ([tipink] if tipink else []), G); ob.cycles.shadow_terminator_offset = 0.2
        self.fix(ob, 'head'); self.extra.setdefault('sway', []).append((ob, np.array([v[:] for v in V]), np.array(flex))); return ob

    def curls(self, name, pts, inkm):
        bm = bmesh.new()
        for p, r in pts: bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r, matrix=Matrix.Translation(p))
        me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.shade_smooth(); me.materials.append(inkm); ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); self.objs.append(ob); return self.fix(ob, 'head')

    def brows(self, inkm, w=0.0052, frown=0.0045, thick=1.0):
        for s in (1, -1):
            it = []
            q = self.J; c = self.skull()
            for i in range(7):
                k = i / 6; az = s * (8 + 27 * k); el = 11.5 + 5.5 * math.sin(k * 2.3) - 5.5 * (1 - k) * frown / 0.0045 * 0.55
                p, n, d = self.scalp(az, el); u = Vector((s * 1.0, 0.25, 0.25 - 0.6 * k)); it.append((p + n * 0.0015, u, (0, 0.2, -0.2), 0.021 * thick, w * (1.15 - 0.5 * k) * thick))
            self.locks(self.who + f'brow{s}', it, inkm, sides=5, rings=4)

    def props(self, *names): pass

    # ------------------------------------------------ frames
    def grip(self, s): return human.grip_frame(self.rig, s)

    def hold(self, ob, s, shift=(0, 0, 0)): self.extra.setdefault('held', []).append((ob, s, Matrix.Translation(Vector(shift))))

    def begin(self, pose, wind=(0, 0, 0)):
        human.pose(self.rig, pose); self.place(wind)
        for c in self.cloth: c.start(self.rig, wind)
        self.t = 0.0; self.sway = np.zeros(3); self.headAt = None

    def step(self, pose, dt, wind=(0, 0, 0), gravity=None):
        human.pose(self.rig, pose); self.t += dt
        for c in self.cloth: c.step(self.rig, wind, dt, self.t, **({} if gravity is None else {'gravity': gravity}))
        self.place(wind, dt)

    def place(self, wind=(0, 0, 0), dt=0.0):
        M = self.rig.M
        for ob, bone, loc in self.fixed: ob.matrix_world = M[bone] @ loc
        for ob, s, loc in self.extra.get('held', []): ob.matrix_world = self.grip(s) @ loc
        # The hair's tips give to the wind and trail the head.
        h = np.array(M['head'].translation); v = (h - self.headAt) / dt if dt and self.headAt is not None else np.zeros(3); self.headAt = h
        inv = np.array((M['head'].to_3x3() @ self.rig.rest['head'].to_3x3().inverted()).inverted()); w = np.array(wind, float) * 0.022 - v * 0.05
        n = np.linalg.norm(w); w = w / n * min(n, 0.55) if n > 0 else w
        self.sway = getattr(self, 'sway', np.zeros(3)) * 0.6 + w * 0.4 if dt else w
        for ob, V, fx in self.extra.get('sway', []):
            ph = np.sin(self.t * 15 + V[:, 0] * 60 + V[:, 2] * 40) * 0.18 * np.linalg.norm(self.sway); d = inv @ self.sway
            out = V + fx[:, None] * (d[None] + ph[:, None] * np.array([0.3, 0, 1.0])); ob.data.vertices.foreach_set('co', out.reshape(-1).astype(np.float32)); ob.data.update()

    def write(self):
        for c in self.cloth: c.write()

    def show(self, on=True):
        for o in self.objs + [c.ob for c in self.cloth]: o.hide_render = not on

    # Places on the body for cloth to hang from, in the world now.
    def pt(self, bone, p): return self.rig.M[bone] @ self.rig.rest[bone].inverted() @ Vector(p)


def tube(h, name, pts, r, inks, mat=None, sides=10):
    """A tube through points (in its own space)."""
    V, F, G = [], [], []; n = len(pts); P = [Vector(p) for p in pts]
    for i, p in enumerate(P):
        t = (P[min(i + 1, n - 1)] - P[max(i - 1, 0)]).normalized(); x = Vector((1, 0, 0)) if abs(t.x) < 0.9 else Vector((0, 1, 0)); x = (x - t * x.dot(t)).normalized(); y = t.cross(x); q = r(i / (n - 1)) if callable(r) else r
        for s in range(sides): a = 2 * math.pi * s / sides; V.append(p + (x * math.cos(a) + y * math.sin(a)) * q)
    for i in range(n - 1):
        for s in range(sides): F.append((i * sides + s, i * sides + (s + 1) % sides, (i + 1) * sides + (s + 1) % sides, (i + 1) * sides + s)); G.append(mat((i + 0.5) / (n - 1)) if mat else 0)
    F.append(tuple(range(sides))[::-1]); F.append(tuple((n - 1) * sides + s for s in range(sides))); G += [G[0], G[-1]]
    return h.mesh(name, V, F, inks, G)


class Elior(Hero):
    who = 'elior'; wide = 1.09; tall = 1.04; skin = '#83502f'; iris = '#6b3a14'

    def dress(self):
        navy, gold, lea, cloth, boot, red = ink('navy', '#2c3a70'), ink('gold', '#e8b04a', gloss=0.8), ink('leather', '#6a3b24'), ink('dark', '#3a3542'), ink('boot', '#4a2c22'), ink('red', '#c22531')
        D, on = self.dom, self.on; tor = np.isin(D, ['chest', 'spine', 'pelvis', 'clavL', 'clavR'])
        self.shell('ehose', np.isin(D, ['pelvis', 'thighL', 'thighR', 'shinL', 'shinR']), 0.006, cloth)
        self.shell('etunic', tor | on('upperL', hi=0.7) | on('upperR', hi=0.7) | on('neck', hi=0.05), 0.012, navy, gold)
        z = self.co[:, 2]; ch = self.J['chest'][2]
        # The breastplate: high on the chest, cut under the arms.
        self.shell('eplate', np.isin(D, ['chest', 'clavL', 'clavR']) & (z > ch + 0.02) & (abs(self.co[:, 0]) < 0.17 * self.tall), 0.024, ink('plate', '#39488a', gloss=0.6), gold, rings=1, thick=0.01)
        for s in 'LR':
            sx = 1 if s == 'L' else -1
            self.shell('ebrace' + s, on('fore' + s, 0.18, 0.97), 0.014, gold, ink('goldd', '#a86f28'), thick=0.008)
            self.shell('eglove' + s, np.isin(D, ['hand' + s]) | (D == 'fore' + s) & (self.along('fore' + s) > 0.9), 0.003, lea)
            self.shell('eboot' + s, on('shin' + s, 0.12) | np.isin(D, ['foot' + s, 'toe' + s]), 0.013, boot, gold, thick=0.008)
            k = self.J['knee' + s]; self.ellipsoid('eknee' + s, (k[0], k[1] - 0.045, k[2] - 0.01), (0.056, 0.036, 0.075), gold, 'shin' + s, rot=Matrix.Rotation(math.radians(82), 3, 'X'), cut=0.1, trim=ink('goldd', '#a86f28'))
            j = Vector(self.J['shoulder' + s]); up = Vector((sx * 0.75, -0.05, 0.75)).normalized(); q = Vector((0, 0, 1)).rotation_difference(up)
            for i, (o, r) in enumerate(((0.012, 0.115), (-0.030, 0.104), (-0.066, 0.094))): self.ellipsoid(f'epaul{s}{i}', j + up * (o) + Vector((sx * (0.02 + i * 0.012), 0, 0.0)), (r, r * 1.04, 0.075), gold, 'upper' + s if i else 'clav' + s, rot=q, cut=0.12, trim=ink('goldd', '#a86f28') if i else ink('goldd', '#a86f28'))
        w = Vector((0, self.J['spine'][1] - 0.012, self.J['spine'][2] + 0.035)); self.waist = w; T = self.tall
        self.band('ebelt', 'spine', 0, (0.158 * T, 0.128 * T), lea, tube=0.016, flat=1.7, axis=(0, 0, 1), at=w); self.ellipsoid('ebuckle', w + Vector((0, -0.135 * T, 0)), (0.032, 0.014, 0.032), gold, 'spine')
        self.band('escarf', 'neck', 0, (0.088, 0.082), red, tube=0.034, flat=0.8, axis=(0, -0.28, 1), at=Vector(self.J['neck']) + Vector((0, -0.022, 0.035)))
        self.skirt('eskirt', navy, gold, 0.46 * T, 0.55); self.cape(red, 1.28 * T)
        self.sword()

    def skirt(self, name, a, trim, length, spread, panels=((-172, -8), (8, 172)), cols=9, rows=8, ragged=0.0):
        """Coat tails: panels round the hips by angle (0 is the front, positive the left)."""
        T = self.tall; w = self.waist - Vector((0, 0, 0.03)); rx, ry = 0.162 * T, 0.135 * T
        for i, (p, q) in enumerate(panels):
            ang = [math.radians(p + (q - p) * k / (cols - 1)) for k in range(cols)]; loc = [w + Vector((math.sin(t) * rx, -math.cos(t) * ry, 0)) for t in ang]
            sh = Sheet(f'{name}{i}', lambda rig, L=loc: [self.pt('pelvis', v) for v in L], cols, rows, length, a, flare=1 + spread, trim=trim, ragged=ragged, thick=0.007); self.cloth.append(sh)

    def cape(self, a, length, trim=None, cols=13, rows=16, ragged=0.10, flare=1.9):
        n = Vector(self.J['neck']); T = self.tall; loc = []
        for k in range(cols):
            u = k / (cols - 1) * 2 - 1; loc.append(Vector((u * 0.175 * T, n.y + 0.075 * T - abs(u) ** 2.2 * 0.055, n.z - 0.015 - abs(u) ** 2 * 0.03)))
        self.cloth.append(Sheet(self.who + 'cape', lambda rig: [self.pt('chest', v) for v in loc], cols, rows, length, a, flare=flare, ragged=ragged, trim=trim, thick=0.008, weight=0.8))

    def sword(self):
        st, ge, go, gr = ink('steel', '#e9eef6', gloss=1.0), ink('steeld', '#9fb0c9'), ink('gold', '#e8b04a', gloss=0.8), ink('grip', '#3b2030')
        # Blade along +y from the hand; a diamond section with a fuller, tapering to its point.
        V, F, G = [], [], []; n = 12; L = 0.98
        for i in range(n + 1):
            k = i / n; w = 0.030 * (1 - 0.25 * k) if i < n - 1 else 0.030 * 0.42 if i == n - 1 else 0.0005; y = 0.13 + L * k; t = 0.0062 * (1 - 0.4 * k) if i < n else 0.0003
            V += [(w, y, 0), (0, y, t), (-w, y, 0), (0, y, -t)]
        for i in range(n):
            for s in range(4): a = i * 4 + s; b = i * 4 + (s + 1) % 4; F.append((a, b, b + 4, a + 4)); G.append(1 if s in (1, 3) else 0)
        b = self.mesh('sblade', V, F, [st, ge], G, smooth=False)
        g = tube(self, 'sgrip', [(0, -0.12, 0), (0, 0.10, 0)], 0.0145, [gr]); p = tube(self, 'spom', [(0, -0.165, 0), (0, -0.155, 0), (0, -0.14, 0), (0, -0.122, 0)], lambda k: 0.006 + 0.021 * math.sin(math.pi * clamp(k * 0.8 + 0.15)), [go])
        q = tube(self, 'sguard', [(-0.125, 0.135, 0), (-0.10, 0.118, 0), (-0.05, 0.106, 0), (0, 0.104, 0), (0.05, 0.106, 0), (0.10, 0.118, 0), (0.125, 0.135, 0)], lambda k: 0.012 + 0.008 * abs(k * 2 - 1) ** 3, [go])
        self.blade = [b, g, p, q]
        for o in self.blade: self.hold(o, 'R')

    def hair(self):
        wh = ink('white hair', '#f4f1ea', gloss=0.2); self.cap(wh, front=46, temple=34, nape=-30); R = rnd(5); it = []
        for _ in range(230):
            az = R.uniform(-180, 180); lo = self.line(az, front=46, temple=34, nape=-30); el = math.degrees(math.asin(R.uniform(math.sin(math.radians(lo)), 1))); p, n, d = self.scalp(az, el)
            fr = clamp((90 - abs(az)) / 90) ; u = n * (0.55 + 0.5 * fr * clamp(el / 60)) + Vector((0, 0.95, 0.18 + 0.3 * fr)) + Vector(R.normal(0, 0.16, 3)); it.append((p, u, (0, 0.2, -0.42 if el < 40 else -0.12), R.uniform(0.045, 0.088) * (1.12 if el > 45 else 0.9), R.uniform(0.0085, 0.0135)))
        self.locks('ehair', it, wh); self.beard(wh, 0.030, 0.0062, 330); self.brows(ink('grey brow', '#d9d5cc'), thick=1.15)

    def beard(self, inkm, ln, w, count, style='locks', seed=3):
        """The jaw, the chin and the lip: roots taken from the face's own surface."""
        R = rnd(seed); c = self.skull(); T = self.tall; mouth = self.co[list({i for p, f in zip(self.body.data.polygons, self.fs) if f == 22 for i in p.vertices})]; mz = mouth[:, 2].min() + (mouth[:, 2].max() - mouth[:, 2].min()) * 0.40
        lips = [k for k in (22,)]; it, cu = [], []; tries = 0
        while len(it) + len(cu) < count and tries < count * 60:
            tries += 1; az = R.uniform(-98, 98); el = R.uniform(-62, 4); p, n, d = self.scalp(az, el); a = abs(az)
            top = np.interp(a, [0, 14, 30, 50, 75, 98], [mz - 0.020 * T, mz - 0.016 * T, mz + 0.002, mz + 0.012 * T, mz + 0.038 * T, mz + 0.078 * T])
            lip = mz + 0.010 * T < p.z < mz + 0.0235 * T and 2 < a < 23
            if not (p.z < top and n.z > -0.93 and p.z > mz - 0.075 * T and p.y < c.y + 0.045 or lip): continue
            if style == 'curls': cu.append((p + n * 0.001, R.uniform(0.0055, 0.0085))); continue
            u = n * 0.75 + Vector((0, 0, -0.8)) + (Vector((np.sign(az) * 1.2, 0, 0.1)) if lip else Vector()) + Vector(R.normal(0, 0.12, 3)); it.append((p, u, (0, 0.0, -0.3), ln * R.uniform(0.7, 1.15) * (0.75 if lip or a > 60 else 1.25 if a < 25 else 1), w * (0.7 if lip else 1)))
        # Under it the skin itself darkens or whitens, so no gap shows.
        c0 = np.array(c); d = self.co - c0; A = np.abs(np.degrees(np.arctan2(d[:, 0], -d[:, 1]))); T1 = np.interp(A, [0, 14, 30, 50, 75, 98], [mz - 0.020 * T, mz - 0.016 * T, mz + 0.002, mz + 0.012 * T, mz + 0.038 * T, mz + 0.078 * T])
        zz = self.co[:, 2]; self.shell(self.who + 'jaw', np.isin(self.dom, ['head', 'neck']) & (A < 100) & (self.co[:, 1] < c0[1] + 0.05) & (zz > mz - 0.072 * T) & (self.nor[:, 2] > -0.95) & ((zz < T1 + 0.004) | (zz > mz + 0.010 * T) & (zz < mz + 0.022 * T) & (A < 22)), 0.004, inkm, thick=0.003)
        if it: self.locks(self.who + 'beard', it, inkm, sides=5, rings=5)
        if cu: self.curls(self.who + 'beard', cu, inkm)


class Tirzah(Elior):
    who = 'tirzah'; kind = 'female'; wide = 1.0; tall = 1.03; skin = '#7d4a2c'; iris = '#4a2a12'

    def dress(self):
        teal, dk, gold, lea, boot, char = ink('teal', '#1f7a7c'), ink('teald', '#2a3f4c'), ink('gold', '#e8b04a', gloss=0.8), ink('leather', '#6a3b24'), ink('tboot', '#7a4526'), ink('dark', '#3a3542')
        D, on = self.dom, self.on; tor = np.isin(D, ['chest', 'spine', 'pelvis', 'clavL', 'clavR']); z = self.co[:, 2]
        self.shell('those', np.isin(D, ['pelvis', 'thighL', 'thighR', 'shinL', 'shinR']), 0.005, char)
        self.shell('ttunic', tor | on('upperL', hi=0.4) | on('upperR', hi=0.4), 0.010, dk, gold)
        ch = self.J['chest'][2]; self.shell('tbod', np.isin(D, ['chest', 'spine']) & (z < self.J['neck'][2] - 0.07 * self.tall) & (z > self.J['spine'][2] + 0.03), 0.018, teal, gold, thick=0.008)
        for s in 'LR':
            sx = 1 if s == 'L' else -1
            self.shell('tbrace' + s, on('fore' + s, 0.30, 0.97), 0.011, gold, ink('goldd', '#a86f28'), thick=0.007)
            self.shell('tboot' + s, on('shin' + s, 0.10) | np.isin(D, ['foot' + s, 'toe' + s]), 0.011, boot, gold, thick=0.007)
            j = Vector(self.J['shoulder' + s]); up = Vector((sx * 0.8, -0.05, 0.7)).normalized(); q = Vector((0, 0, 1)).rotation_difference(up)
            for i, (o, r) in enumerate(((0.012, 0.082), (-0.022, 0.074))): self.ellipsoid(f'tpaul{s}{i}', j + up * o + Vector((sx * (0.012 + i * 0.010), 0, 0)), (r, r * 1.04, 0.058), gold, 'upper' + s if i else 'clav' + s, rot=q, cut=0.12, trim=ink('goldd', '#a86f28'))
            ear = self.co[list({i for p, f in zip(self.body.data.polygons, self.fs) if f == (4 if s == 'L' else 5) for i in p.vertices})]; e = Vector(ear[ear[:, 2].argmin()]); self.band('tring' + s, 'head', 0, 0.017, gold, tube=0.0028, axis=(1, 0.2, 0), at=e + Vector((sx * 0.004, 0, -0.017)))
        T = self.tall; w = self.waist = Vector((0, self.J['spine'][1] - 0.012, self.J['spine'][2] + 0.03))
        self.band('tbelt', 'spine', 0, (0.140 * T, 0.115 * T), lea, tube=0.014, flat=1.8, axis=(0.12, 0, 1), at=w); self.ellipsoid('tbuckle', w + Vector((0, -0.122 * T, 0)), (0.026, 0.012, 0.026), gold, 'spine')
        self.band('thood', 'neck', 0, (0.078, 0.080), teal, tube=0.034, flat=0.8, axis=(0, -0.3, 1), at=Vector(self.J['neck']) + Vector((0, -0.012, 0.030)))
        self.skirt('tskirt', teal, gold, 0.40 * T, 0.5, panels=((-165, -62), (-50, 30), (55, 165)), cols=7, rows=8); self.cape(teal, 1.05 * T, trim=gold, ragged=0.05, flare=1.7)
        self.bow()

    def shape(self, me): pass

    def sword(self): pass

    def bow(self):
        iv, go, st = ink('ivory', '#f3ead2', gloss=0.6), ink('gold', '#e8b04a', gloss=0.8), ink('string', '#fff6d8', glow=0.6)
        def limb(k):   # a recurve, its belly toward the archer; k -1..1 along +y
            a = abs(k); return Vector((0, k * 0.66, -0.17 * a ** 1.7 + 0.13 * max(0, a - 0.72) * 3.2 * a + 0.02))
        self.tips = [limb(-1), limb(1)]
        b = tube(self, 'bow', [limb(i / 20 - 1) for i in range(41)], lambda k: 0.0155 * (1 - 0.6 * abs(k * 2 - 1) ** 1.5) + 0.002, [iv, go], lambda k: 1 if abs(k - 0.5) < 0.11 or abs(abs(k - 0.5) - 0.30) < 0.02 or abs(k - 0.5) > 0.47 else 0)
        self.string = tube(self, 'bowstring', [self.tips[0], (0, 0, -0.03), self.tips[1]], 0.0022, [st], sides=5); self.bowObs = [b]
        self.hold(b, 'L')
        self.arrow = tube(self, 'arrow', [(0, 0, 0), (0, 0, 0.62), (0, 0, 0.63), (0, 0, 0.70)], lambda k: 0.0045 if k < 0.6 else 0.014 if k < 0.9 else 0.0005, [iv, go], lambda k: 1 if k > 0.5 else 0, sides=6)
        self.draw = 0.0

    def place(self, wind=(0, 0, 0), dt=0.0):
        super().place(wind, dt)
        # The string runs from tip to tip by way of the drawing hand; the arrow lies from that hand over the grip.
        g = self.grip('L'); a, c = (g @ t for t in self.tips); r = self.grip('R').translation; rest = g @ Vector((0, 0, self.tips[0].z)); m = rest.lerp(r, self.draw)
        V = []; 
        for p, q in ((a, m), (m, c), (c, c)): pass
        for p, d in ((a, (m - a)), (m, (c - a)), (c, (c - m))):
            d = d.normalized(); x = d.orthogonal().normalized(); y = d.cross(x)
            for s in range(5): t = 2 * math.pi * s / 5; V.append(p + (x * math.cos(t) + y * math.sin(t)) * 0.0022)
        self.string.data.vertices.foreach_set('co', np.array(V, np.float32).reshape(-1)); self.string.data.update(); self.string.matrix_world = Matrix.Identity(4)
        d = (g @ Vector((0, 0.012, 0.02)) - m).normalized(); self.nock, self.aimDir = m, d; self.arrow.matrix_world = Matrix.Translation(m) @ Vector((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4()
        self.arrow.hide_render = self.draw < 0.05

    def hair(self):
        bk = ink('black hair', '#2a1c22', gloss=0.25); self.cap(bk, lift=0.009, front=52, temple=40, nape=-36); R = rnd(8); it = []
        for i in range(170):
            az = R.uniform(-180, 180); lo = self.line(az, front=52, temple=40, nape=-32); el = math.degrees(math.asin(R.uniform(math.sin(math.radians(lo)), 1))); p, n, d = self.scalp(az, el)
            knot = Vector((0, self.skull().y + 0.115 * self.tall, self.skull().z + 0.05)); u = (knot - p).normalized() + n * 0.35; it.append((p + n * 0.004, u, (0, 0, 0), min(0.10, (knot - p).length * 0.8), 0.0075))
        self.locks('thair', it, bk)
        k = self.skull() + Vector((0, 0.108, 0.045)) * self.tall; gold = ink('gold', '#e8b04a', gloss=0.8); self.band('ttie', 'head', 0, 0.026, gold, tube=0.010, axis=(0, 1, 0.25), at=k + Vector((0, 0.006, 0)))
        self.cloth.append(Rope('tbraid', lambda rig: (self.pt('head', k), (self.pt('head', k + Vector((0, 0.8, 0.35))) - self.pt('head', k)).normalized()), 13, 0.92 * self.tall, bk, lambda q: np.where(q < 0.86, 0.036 - 0.012 * q, 0.030 * np.clip((1 - q) / 0.14, 0.02, 1) ** 0.6), tip=gold))
        for s in (1, -1): self.locks(f'tstrand{s}', [(self.scalp(s * 38, 46)[0], (s * 0.5, -0.55, -0.6), (s * 0.1, 0.4, -0.9), 0.15, 0.006), (self.scalp(s * 46, 40)[0], (s * 0.6, -0.3, -0.7), (0, 0.3, -0.8), 0.12, 0.005)], bk, rings=8)
        self.brows(bk, w=0.0042, thick=0.9)


class Uri(Elior):
    who = 'uri'; wide = 1.03; tall = 1.02; skin = '#7a4426'; iris = '#c9661a'

    def dress(self):
        coat, or_, lea, boot, red, dk = ink('coat', '#463a44'), ink('orange', '#f0962e', gloss=0.5), ink('leather', '#6a3b24'), ink('uboot', '#5a3826'), ink('scarf', '#d8352a'), ink('udark', '#2f2832')
        D, on = self.dom, self.on; tor = np.isin(D, ['chest', 'spine', 'pelvis', 'clavL', 'clavR']); z = self.co[:, 2]
        self.shell('uhose', np.isin(D, ['pelvis', 'thighL', 'thighR', 'shinL', 'shinR']), 0.006, dk)
        self.shell('ucoat', tor | np.isin(D, ['upperL', 'upperR']) | on('foreL', hi=0.55) | on('foreR', hi=0.55), 0.016, coat, or_, thick=0.008)
        # The coat's opening: a bright edge down the breast.
        self.shell('ufront', tor & (abs(self.co[:, 0] + 0.03) < 0.022) & (self.nor[:, 1] < -0.3), 0.024, or_, thick=0.005)
        for s in 'LR':
            self.shell('ucuff' + s, on('fore' + s, 0.42, 0.72), 0.024, or_, ink('oranged', '#b45f1a'), thick=0.007); self.shell('uboot' + s, on('shin' + s, 0.22) | np.isin(D, ['foot' + s, 'toe' + s]), 0.012, boot, or_, thick=0.008)
        T = self.tall; w = self.waist = Vector((0, self.J['spine'][1] - 0.012, self.J['spine'][2] + 0.035)); self.band('ubelt', 'spine', 0, (0.160 * T, 0.130 * T), lea, tube=0.016, flat=1.6, axis=(0, 0, 1), at=w); self.ellipsoid('ubuckle', w + Vector((0, -0.137 * T, 0)), (0.034, 0.014, 0.034), or_, 'spine')
        n = Vector(self.J['neck']); self.band('uscarf', 'neck', 0, (0.090, 0.084), red, tube=0.038, flat=0.85, axis=(0, -0.28, 1), at=n + Vector((0, -0.022, 0.035)))
        for i, (x, ln) in enumerate(((0.05, 0.95), (-0.03, 0.80))):
            loc = [n + Vector((x + u * 0.045, 0.085, 0.03)) for u in (-1, -0.33, 0.33, 1)]; self.cloth.append(Sheet(f'uscarf{i}', lambda rig, L=loc: [self.pt('chest', v) for v in L], 4, 15, ln, red, flare=1.5, weight=0.5, thick=0.007, ragged=0.08))
        self.skirt('uskirt', coat, or_, 0.62 * T, 0.6, panels=((-172, -14), (14, 172)), cols=9, rows=10); self.cape(coat, 0.50 * T, trim=or_, rows=9, flare=1.55, ragged=0.0)

    def hair(self):
        bk = ink('uri hair', '#2b1a1c', gloss=0.2); self.cap(bk, lift=0.012, front=44, temple=33, nape=-28); R = rnd(4); cu = []
        for _ in range(420):
            az = R.uniform(-180, 180); lo = self.line(az, front=44, temple=33, nape=-26); el = math.degrees(math.asin(R.uniform(math.sin(math.radians(lo)), 1))); p, n, d = self.scalp(az, el); up = clamp((el - 10) / 60)
            cu.append((p + n * (0.010 + 0.022 * up * R.uniform(0.6, 1)), R.uniform(0.0105, 0.0165)))
        self.curls('uhair', cu, bk); self.beard(bk, 0, 0, 300, style='curls'); self.brows(bk, thick=1.2)


class Barak(Elior):
    who = 'barak'; wide = 0.97; tall = 0.99; skin = '#6f3f26'; iris = '#38b8ff'

    def dress(self):
        vest, am, wrap, dk, blue = ink('vest', '#343a52'), ink('amber', '#eda02c', gloss=0.4), ink('wrap', '#c9b99a'), ink('bhose', '#2c2e42'), ink('bolt', '#6fe0ff', glow=0.8)
        D, on = self.dom, self.on; tor = np.isin(D, ['chest', 'spine', 'pelvis', 'clavL', 'clavR'])
        self.shell('bhose', np.isin(D, ['pelvis', 'thighL', 'thighR']) | on('shinL', hi=0.45) | on('shinR', hi=0.45), 0.012, dk)
        self.shell('bvest', tor & ~((abs(self.co[:, 0]) < 0.035) & (self.nor[:, 1] < -0.2) & (self.co[:, 2] > self.J['chest'][2] + 0.02)), 0.012, vest, am, thick=0.007)
        for s in 'LR':
            sx = 1 if s == 'L' else -1
            self.shell('bwrap' + s, on('fore' + s, 0.25) | (D == 'hand' + s) & (self.along('hand' + s) < 0.75), 0.006, wrap, blue, thick=0.004); self.shell('bshin' + s, on('shin' + s, 0.40), 0.010, wrap, blue, thick=0.005); self.shell('bshoe' + s, np.isin(D, ['foot' + s, 'toe' + s]), 0.009, dk, am, thick=0.006)
            self.band('barm' + s, 'upper' + s, 0.55, 0.058, am, tube=0.007, flat=1.6)
        T = self.tall; w = self.waist = Vector((0, self.J['spine'][1] - 0.012, self.J['spine'][2] + 0.03)); self.band('bsash', 'spine', 0, (0.146 * T, 0.120 * T), am, tube=0.026, flat=1.5, axis=(0.06, 0, 1), at=w)
        for i, (a, ln) in enumerate(((112, 0.85), (138, 0.70), (-20, 0.42))):
            t = math.radians(a); c = w + Vector((math.sin(t) * 0.158, -math.cos(t) * 0.135, 0)); u = Vector((math.cos(t), math.sin(t), 0)); loc = [c + u * q for q in (-0.05, -0.017, 0.017, 0.05)]
            self.cloth.append(Sheet(f'bsash{i}', lambda rig, L=loc: [self.pt('pelvis', v) for v in L], 4, 14, ln, am, flare=1.6, weight=0.5, thick=0.007, ragged=0.1))
        n = Vector(self.J['neck']); self.band('bcollar', 'neck', 0, (0.080, 0.075), vest, tube=0.024, flat=1.2, axis=(0, -0.28, 1), at=n + Vector((0, -0.02, 0.03)))

    def hair(self):
        wh = ink('barak hair', '#eef3ff', gloss=0.3); tip = ink('barak tips', '#a9d8ff'); self.cap(wh, front=46, temple=36, nape=-26); R = rnd(11); it = []
        for i in range(120):
            az = R.uniform(-180, 180); lo = self.line(az, front=47, temple=36, nape=-26); el = math.degrees(math.asin(R.uniform(math.sin(math.radians(lo)), 1))); p, n, d = self.scalp(az, el); fr = clamp((70 - abs(az)) / 70)
            u = n * 0.8 + Vector((0, 0.75, 0.55)) + Vector(R.normal(0, 0.2, 3)); ln = R.uniform(0.09, 0.19) * (0.65 + 0.5 * clamp(el / 60)); bend = (0, 0.25, -0.25)
            if fr > 0.25 and el < 62 and i % 2: u = n * 0.9 + Vector((R.normal(0, 0.4), -0.2, 0.1)); ln *= 0.62; bend = (R.normal(0, 0.2), 0, -0.8)
            it.append((p, u, bend, ln, R.uniform(0.014, 0.022)))
        self.locks('bhair', it, wh, tipink=tip); self.brows(ink('barak brow', '#d6def2'), thick=1.05)


HEROES = dict(elior=Elior, tirzah=Tirzah, uri=Uri, barak=Barak)
