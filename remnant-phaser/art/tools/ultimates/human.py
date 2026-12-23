"""The body every hero is built on: Blender Studio's CC0 human base mesh, its joints read from the mesh's own regions,
a skeleton with fingers, and a pose solver that is told where the hands and feet are and works the limbs out."""
import bpy, math, os
import numpy as np
from mathutils import Vector, Matrix, Quaternion, Euler

BUNDLE = os.path.expanduser('~') + '/tools/hbm/human-base-meshes-bundle-v1.4.1/human_base_meshes_bundle.blend'
# The base mesh's face sets (the male and the female share one topology): its regions, on the figure's left (+x).
TORSO, HIPS, BELLY = 1, 18, 19
L = dict(upper=21, fore=12, hand=9, thigh=24, shin=15, foot=14, ball=25, eye=2, ear=4)
R = dict(upper=20, fore=11, hand=10, thigh=23, shin=16, foot=13, ball=26, eye=3, ear=5)
FINGERS_L = dict(thumb=(81, 82, 83), index=(77, 78, 79), middle=(73, 74, 75), ring=(69, 70, 71), little=(65, 66, 67))
FINGERS_R = dict(thumb=(85, 86, 87), index=(89, 90, 91), middle=(93, 94, 95), ring=(97, 98, 99), little=(101, 102, 103))
KNUCKLE_L = dict(thumb=80, index=76, middle=72, ring=68, little=64)
KNUCKLE_R = dict(thumb=84, index=88, middle=92, ring=96, little=100)


def load(kind='male'):
    name = f'GEO-body_{kind}_realistic'
    with bpy.data.libraries.load(BUNDLE) as (a, b):
        b.objects = [n for n in a.objects if n in (name, name + '.eye.L', name + '.eye.R')]
    body = next(o for o in b.objects if o.name.startswith(name) and '.eye' not in o.name)
    eyes = [o for o in b.objects if '.eye' in o.name]
    for o in b.objects: bpy.context.scene.collection.objects.link(o)
    body.modifiers.clear()
    off = Vector((body.location.x, 0, 0))
    for e in eyes: e.location -= off if e.parent is None else Vector()
    body.location = (0, 0, 0)
    me = body.data
    me.shade_smooth()
    fs = np.array([d.value for d in me.attributes['.sculpt_face_set'].data])
    return body, eyes, fs


class Rig:
    """Joints from the regions' borders, bones between them, automatic weights."""

    def __init__(self, body, fs, scale=1.0):
        self.body, self.fs = body, fs
        me = body.data
        self.co = np.array([v.co[:] for v in me.vertices])
        self.sets = {}
        for p, k in zip(me.polygons, fs): self.sets.setdefault(int(k), set()).update(p.vertices)
        J = self.J = {}
        for s, F, K, S in (('L', FINGERS_L, KNUCKLE_L, L), ('R', FINGERS_R, KNUCKLE_R, R)):
            sx = 1 if s == 'L' else -1
            J['shoulder' + s] = self.at(S['upper'], TORSO)
            J['elbow' + s] = self.at(S['upper'], S['fore'])
            J['wrist' + s] = self.at(S['fore'], S['hand'])
            J['knee' + s] = self.at(S['thigh'], S['shin'])
            J['ankle' + s] = self.at(S['shin'], S['foot']) + np.array([0, 0.0, 0.0])
            th = self.co[list(self.sets[S['thigh']])]
            J['hip' + s] = np.array([sx * abs(th[:, 0]).mean() * 0.86, 0.0, th[:, 2].max() + 0.06])
            ball = self.co[list(self.sets[S['ball']])]; J['ball' + s] = np.array([ball[:, 0].mean(), ball[:, 1].mean() + 0.02, 0.022])
            toe = self.co[list(self.sets[S['foot']])]; toes = [k for k in (36, 38, 39) if s == 'R'] or [46, 50, 54]
            t = self.co[list(set().union(*[self.sets[k] for k in toes]))]; J['toe' + s] = np.array([t[:, 0].mean(), t[:, 1].min(), 0.016])
            for f in F:
                a, b, c = F[f]
                # The sets run knuckle, first bone, middle bone, tip; the thumb the same.
                J[f + '1' + s] = self.at(S['hand'], K[f])
                J[f + '2' + s] = self.at(K[f], a)
                J[f + '3' + s] = self.at(a, b)
                J[f + '4' + s] = self.co[list(self.sets[c])].mean(0)
        neck = self.at(TORSO, 17)
        J['neck'] = np.array([0, neck[1] + 0.035, neck[2] - 0.035]); head = self.co[list(self.sets[17])]
        J['head'] = np.array([0, neck[1] + 0.02, neck[2] + 0.075]); J['crown'] = np.array([0, head[:, 1].mean(), head[:, 2].max()])
        J['pelvis'] = np.array([0, 0.0, (J['hipL'][2] + 0.02)])
        be = self.at(BELLY, HIPS); J['spine'] = np.array([0, be[1] + 0.02, be[2]])
        ch = self.at(BELLY, TORSO); J['chest'] = np.array([0, ch[1] + 0.02, ch[2] + 0.04])
        for s, sx in (('L', 1), ('R', -1)): J['clav' + s] = np.array([sx * 0.025, J['neck'][1] - 0.03, J['neck'][2] - 0.035])
        self.build()

    def at(self, a, b):
        i = self.sets[a] & self.sets[b]
        if not i: raise ValueError(f'regions {a} and {b} do not meet')
        return self.co[list(i)].mean(0)

    def build(self):
        J = self.J
        arm = bpy.data.armatures.new('rig'); ob = self.ob = bpy.data.objects.new('rig', arm)
        bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob
        bpy.ops.object.mode_set(mode='EDIT')
        def bone(name, a, b, parent=None, deform=True):
            e = arm.edit_bones.new(name); e.head, e.tail = Vector(J[a]), Vector(J[b]); e.use_deform = deform
            if parent: e.parent = arm.edit_bones[parent]
            return e
        J['root0'] = np.array([0, 0, 0.0]); J['root1'] = np.array([0, 0, 0.2])
        bone('root', 'root0', 'root1', deform=False)
        bone('pelvis', 'pelvis', 'spine', 'root'); bone('spine', 'spine', 'chest', 'pelvis'); bone('chest', 'chest', 'neck', 'spine')
        bone('neck', 'neck', 'head', 'chest'); bone('head', 'head', 'crown', 'neck')
        for s in 'LR':
            bone('clav' + s, 'clav' + s, 'shoulder' + s, 'chest'); bone('upper' + s, 'shoulder' + s, 'elbow' + s, 'clav' + s)
            bone('fore' + s, 'elbow' + s, 'wrist' + s, 'upper' + s); bone('hand' + s, 'wrist' + s, 'middle1' + s, 'fore' + s)
            for f in FINGERS_L:
                for part, a, b, par in (('A', '1', '2', 'hand'), ('B', '2', '3', f + 'A'), ('C', '3', '4', f + 'B')): bone(f + part + s, f + a + s, f + b + s, par + s)
            bone('thigh' + s, 'hip' + s, 'knee' + s, 'pelvis'); bone('shin' + s, 'knee' + s, 'ankle' + s, 'thigh' + s)
            bone('foot' + s, 'ankle' + s, 'ball' + s, 'shin' + s); bone('toe' + s, 'ball' + s, 'toe' + s, 'foot' + s)
        bpy.ops.object.mode_set(mode='OBJECT')
        for o in bpy.context.selected_objects: o.select_set(False)
        self.body.select_set(True); ob.select_set(True)
        bpy.ops.object.parent_set(type='ARMATURE_AUTO')
        for p in ob.pose.bones: p.rotation_mode = 'QUATERNION'
        self.rest = {b.name: b.matrix_local.copy() for b in arm.bones}
        self.names = [g.name for g in self.body.vertex_groups]
        W = np.zeros((len(self.co), len(self.names)))
        for v in self.body.data.vertices:
            for g in v.groups: W[v.index, g.group] = g.weight
        self.W = W; self.dom = np.array(self.names)[W.argmax(1)]


# ---------------------------------------------------------------- the pose solver

def euler(e):
    """(yaw, pitch, roll) in degrees: yaw turns to the figure's left, pitch leans it forward, roll tips it to its left."""
    y, p, r = (math.radians(a) for a in e)
    return (Matrix.Rotation(y, 3, 'Z') @ Matrix.Rotation(p, 3, 'X') @ Matrix.Rotation(r, 3, 'Y'))


def two_bone(a, t, l1, l2, pole):
    """The elbow or knee between a and t, bent toward the pole; t is brought within reach."""
    d = t - a; n = max(1e-5, d.length); u = d / n; n = min(n, (l1 + l2) * 0.9995); t = a + u * n
    c = (l1 * l1 + n * n - l2 * l2) / (2 * l1 * n); c = max(-1, min(1, c))
    side = pole - u * pole.dot(u)
    if side.length < 1e-4: side = Vector((0, 0, 1)) - u * u.z
    side.normalize()
    return a + u * (l1 * c) + side * (l1 * math.sqrt(1 - c * c)), t


def turn(rest, head, y, x_hint):
    """A bone's matrix from where its head is, the way it points, and a hint of its side."""
    y = y.normalized(); x = x_hint - y * x_hint.dot(y)
    if x.length < 1e-5: x = Vector((1, 0, 0)) - y * y.x
    x.normalize(); z = x.cross(y)
    m = Matrix((x, y, z)).transposed().to_4x4(); m.translation = head
    return m


GRIP = {'open': 8, 'relax': 28, 'fist': 92, 'grip': 78, 'claw': 45}

BASE = dict(pos=(0, 0, 0), yaw=0.0, hips=(0, 0, 0), hipsAt=(0, 0, 0.0), spine=(0, 6, 0), chest=(0, 4, 0), neck=(0, 4, 0), head=(0, 0, 0),
            handL=(0.30, -0.05, -0.42), handR=(-0.30, -0.05, -0.42), elbowL=(0.6, 0.7, -0.3), elbowR=(-0.6, 0.7, -0.3),
            palmL=(0, 0, 0), palmR=(0, 0, 0), gripL=30.0, gripR=30.0, thumbL=25.0, thumbR=25.0, shrugL=(0, 0, 0), shrugR=(0, 0, 0),
            bladeL=(0, 0, 0), bladeR=(0, 0, 0), palmDirL=(0, 0, 0), palmDirR=(0, 0, 0), tipsL=(0, 0, 0), tipsR=(0, 0, 0),
            footL=(0.13, 0.0, 0.0), footR=(-0.13, 0.0, 0.0), toesL=(12, 0, 0), toesR=(-12, 0, 0), kneeL=(0.25, -1, 0), kneeR=(-0.25, -1, 0))


def grip_frame(rig, s):
    """Where a hilt sits in the closed hand: y the way the blade points, z out through the fingers."""
    J, V = rig.J, lambda k: Vector(rig.J[k])
    a = (V('index1' + s) - V('little1' + s)).normalized(); t = (V('middle1' + s) - V('wrist' + s)).normalized(); t = (t - a * t.dot(a)).normalized()
    n = a.cross(t) * (1 if s == 'R' else -1)
    # The palm's side: the way the thumb's tip lies.
    if (V('thumb4' + s) - V('middle1' + s)).dot(n) < 0: n = -n
    c = (V('index1' + s) + V('little1' + s)) / 2 + n * 0.028 + t * 0.012
    m = Matrix((t.cross(a) * -1, a, t)).transposed(); 
    if m.determinant() < 0: m = Matrix((t.cross(a), a, t)).transposed()
    m = m.to_4x4(); m.translation = c
    return rig.M['hand' + s] @ rig.rest['hand' + s].inverted() @ m


def blend(a, b, t):
    out = {}
    for k in a:
        x, y = a[k], b.get(k, a[k])
        out[k] = tuple(p + (q - p) * t for p, q in zip(x, y)) if isinstance(x, tuple) else x + (y - x) * t if isinstance(x, float) else (y if t >= 0.5 else x)
    return out


def pose(rig, p):
    """Sets the skeleton. Hands are given from the shoulder line's middle in the chest's own space, feet from the ground
    under the figure; both in metres. Returns nothing: read bones back from rig.ob."""
    ob, J, rest = rig.ob, rig.J, rig.rest
    M = {}
    root = Matrix.Translation(Vector(p['pos'])) @ Matrix.Rotation(math.radians(p['yaw']), 4, 'Z')
    M['root'] = root @ rest['root']
    V = lambda k: Vector(J[k])
    def follow(name, parentM, parentRest, joint, rot):
        # The child's rest frame carried by the parent, then turned about its joint in the parent's carried axes.
        carry = parentM @ parentRest.inverted()
        c = carry @ V(joint); base = carry.to_3x3()
        m = (base @ rot).to_4x4(); m.translation = c
        r = rest[name].copy(); r.translation = Vector()
        out = m @ r; out.translation = c
        return out
    hip = root @ (V('pelvis') + Vector(p['hipsAt']))
    m = (root.to_3x3() @ euler(p['hips'])).to_4x4(); m.translation = hip; r = rest['pelvis'].copy(); r.translation = Vector(); M['pelvis'] = m @ r; M['pelvis'].translation = hip
    M['spine'] = follow('spine', M['pelvis'], rest['pelvis'], 'spine', euler(p['spine']))
    M['chest'] = follow('chest', M['spine'], rest['spine'], 'chest', euler(p['chest']))
    M['neck'] = follow('neck', M['chest'], rest['chest'], 'neck', euler(p['neck']))
    M['head'] = follow('head', M['neck'], rest['neck'], 'head', euler(p['head']))
    carry = M['chest'] @ rest['chest'].inverted(); axes = carry.to_3x3(); mid = carry @ ((V('shoulderL') + V('shoulderR')) / 2)
    for s in 'LR':
        sx = 1 if s == 'L' else -1
        M['clav' + s] = follow('clav' + s, M['chest'], rest['chest'], 'clav' + s, euler(p['shrug' + s]))
        sh = M['clav' + s] @ rest['clav' + s].inverted() @ V('shoulder' + s)
        want = mid + axes @ Vector(p['hand' + s]) if not p.get('handWorld' + s) else root @ Vector(p['handWorld' + s])
        l1, l2 = (V('elbow' + s) - V('shoulder' + s)).length, (V('wrist' + s) - V('elbow' + s)).length
        el, wr = two_bone(sh, want, l1, l2, axes @ Vector(p['elbow' + s]))
        # The arm's hinge is square to its own plane; the rest pose's hinge the same.
        hinge = (el - sh).cross(wr - el); hr = (V('elbow' + s) - V('shoulder' + s)).cross(V('wrist' + s) - V('elbow' + s))
        if hinge.length < 1e-4: hinge = axes @ Vector((sx, 0, 0))
        def limb(name, a, b, h, ra, rb):
            rx = Matrix((hr.normalized(), (rb - ra).normalized(), hr.normalized().cross((rb - ra).normalized()))).transposed()
            nx = Matrix((h.normalized(), (b - a).normalized(), h.normalized().cross((b - a).normalized()))).transposed()
            m = ((nx @ rx.inverted()) @ rest[name].to_3x3()).to_4x4(); m.translation = a; return m
        M['upper' + s] = limb('upper' + s, sh, el, hinge, V('shoulder' + s), V('elbow' + s))
        M['fore' + s] = limb('fore' + s, el, wr, hinge, V('elbow' + s), V('wrist' + s))
        M['hand' + s] = follow('hand' + s, M['fore' + s], rest['fore' + s], 'wrist' + s, euler(p['palm' + s]))
        # The hand may be told instead where what it grips points (blade: from the little finger's side to the thumb's), or
        # where its palm faces and its fingertips point; the vector's length is how much it is obeyed.
        acr, tip = (V('index1' + s) - V('little1' + s)).normalized(), (V('middle1' + s) - V('wrist' + s)).normalized()
        def held(want_a, want_t, w):
            a = want_a.normalized(); t = (want_t - a * want_t.dot(a)).normalized(); a0 = acr; t0 = (tip - a0 * tip.dot(a0)).normalized()
            F = lambda x, y: Matrix((x, y, x.cross(y))).transposed()
            m = (F(a, t) @ F(a0, t0).inverted() @ rest['hand' + s].to_3x3()).to_quaternion()
            q = M['hand' + s].to_quaternion().slerp(m, min(1, w)).to_matrix().to_4x4(); q.translation = wr; M['hand' + s] = q
        b, n, tp = (Vector(p[k + s]) for k in ('blade', 'palmDir', 'tips'))
        if b.length > 0.02: held(root.to_3x3() @ b, wr - el, b.length)
        elif n.length > 0.02:
            t = root.to_3x3() @ tp if tp.length > 0.02 else wr - el; nn = root.to_3x3() @ n; t = t - nn * t.dot(nn) / nn.dot(nn)
            held((t.cross(nn) if s == 'L' else nn.cross(t)) * -1, t, n.length)
        for f in FINGERS_L:
            g = p['grip' + s] if f != 'thumb' else p['thumb' + s]
            for part, k, j, up in (('A', 0.85, '1', 'hand'), ('B', 1.15, '2', f + 'A'), ('C', 0.8, '3', f + 'B')):
                nm, pr = f + part + s, up + s
                # A finger folds toward the palm: about the axis across the knuckles.
                across = (V('index1' + s) - V('little1' + s)).normalized()
                if f == 'thumb': across = (V('wrist' + s) - V('middle1' + s)).normalized()
                M[nm] = follow(nm, M[pr], rest[pr], f + j + s, Matrix.Rotation(math.radians(-g * k) * sx, 3, across))
        hj = M['pelvis'] @ rest['pelvis'].inverted() @ V('hip' + s)
        ank = root @ (Vector(p['foot' + s]) + Vector((0, 0, J['ankle' + s][2])))
        l1, l2 = (V('knee' + s) - V('hip' + s)).length, (V('ankle' + s) - V('knee' + s)).length
        kn, ank = two_bone(hj, ank, l1, l2, root.to_3x3() @ Vector(p['knee' + s]))
        hinge = (kn - hj).cross(ank - kn); hr = Vector((1, 0, 0))
        fw = root.to_3x3() @ Vector(p['knee' + s])
        side = (kn - hj).cross(fw) * -1 if hinge.length < 1e-3 else hinge
        if side.dot(M['pelvis'].to_3x3() @ rest['pelvis'].to_3x3().inverted() @ Vector((1, 0, 0))) < 0: side = -side
        M['thigh' + s] = limb('thigh' + s, hj, kn, side, V('hip' + s), V('knee' + s)); M['shin' + s] = limb('shin' + s, kn, ank, side, V('knee' + s), V('ankle' + s))
        fr = (root.to_3x3() @ euler(p['toes' + s])).to_4x4(); r = rest['foot' + s].copy(); r.translation = Vector()
        M['foot' + s] = fr @ r; M['foot' + s].translation = ank
        M['toe' + s] = follow('toe' + s, M['foot' + s], rest['foot' + s], 'ball' + s, Matrix.Identity(3))
    # Pose bones take matrices in the armature's space, parents first.
    order = sorted(M, key=lambda n: len(ob.data.bones[n].parent_recursive))
    local = {}
    for n in order:
        b = ob.data.bones[n]; par = b.parent
        pm = local[par.name][0] @ (par.matrix_local.inverted() @ b.matrix_local) if par else b.matrix_local
        local[n] = (M[n],); ob.pose.bones[n].matrix_basis = pm.inverted() @ M[n]
    rig.M = M
    return M
