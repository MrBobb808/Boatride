"""The stage: flat inks, two lights kept apart, and the passes the cel compositor (ink.py) works from.
Rendered at twice the size with one sample a pixel, so every colour and region stays pure until the inking is done."""
import bpy, math
from mathutils import Vector

INKS = {}


def ink(name, color, glow=0.0, gloss=0.0, line=1.0):
    """A flat ink: its colour (sRGB 0-255 or hex), how much of it burns by itself, how much it catches the light."""
    if name in INKS: return INKS[name][0]
    if isinstance(color, str): color = tuple(int(color.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4))
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); d = nt.nodes.new('ShaderNodeBsdfDiffuse'); d.inputs['Color'].default_value = (1, 1, 1, 1)
    nt.links.new(d.outputs[0], out.inputs[0])
    a = nt.nodes.new('ShaderNodeOutputAOV'); a.aov_name = 'flat'; a.inputs['Color'].default_value = tuple(c / 255 for c in color) + (1,)
    idx = len(INKS) + 1
    b = nt.nodes.new('ShaderNodeOutputAOV'); b.aov_name = 'info'; b.inputs['Color'].default_value = (idx / 100, glow, gloss, 1)
    INKS[name] = (m, idx, line)
    return m


def setup(w, h, ss=2):
    sc = bpy.context.scene; r = sc.render
    r.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = 1; c.use_denoising = False; c.use_adaptive_sampling = False
    c.max_bounces = 0; c.diffuse_bounces = 0; c.pixel_filter_type = 'BOX'; c.filter_width = 0.01; c.seed = 0
    r.film_transparent = True; r.resolution_x, r.resolution_y, r.resolution_percentage = w * ss, h * ss, 100
    r.use_persistent_data = True; r.use_compositing = False; r.use_sequencer = False
    sc.view_settings.view_transform = 'Raw'
    vl = bpy.context.view_layer; vl.use_pass_normal = True; vl.use_pass_z = True; vl.use_pass_combined = True
    for n in ('flat', 'info'):
        a = vl.aovs.add(); a.name = n; a.type = 'COLOR'
    for n in ('key', 'rim'): vl.lightgroups.add(name=n)
    r.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; r.image_settings.color_depth = '16'; r.image_settings.exr_codec = 'NONE'
    sc.world = sc.world or bpy.data.worlds.new('w'); sc.world.use_nodes = False; sc.world.color = (0, 0, 0)
    out = {}
    for n in ('key', 'rim'):
        l = bpy.data.lights.new(n, 'SUN'); l.energy = math.pi; l.angle = 0; o = bpy.data.objects.new(n, l); sc.collection.objects.link(o); o.lightgroup = n; out[n] = o
    cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co; cam.clip_start = 0.02; cam.clip_end = 500
    out['cam'] = co
    return out


def aim(o, frm):
    """Light from that direction."""
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector(frm).normalized().to_track_quat('Z', 'Y')


def look(cam, at, frm, lens=50, roll=0.0):
    cam.location = Vector(frm); q = (Vector(at) - Vector(frm)).to_track_quat('-Z', 'Y')
    cam.rotation_mode = 'QUATERNION'; from mathutils import Quaternion
    cam.rotation_quaternion = q @ Quaternion((0, 0, 1), math.radians(roll)); cam.data.lens = lens


def shoot(path):
    bpy.context.scene.render.filepath = path; bpy.ops.render.render(write_still=True)
