"""The name of the game, in three dimensions, with snow on it: draws assets/logo.webp with Blender.

    pip install bpy fonttools brotli pillow numpy
    python tools/logo/make.py            a minute and a half
    python tools/logo/make.py 700 20     a quick one: width, samples
"""
import bpy, math, pathlib, random, sys, tempfile, numpy as np
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from mathutils import Vector, Matrix
from PIL import Image
ASSETS = pathlib.Path(__file__).resolve().parents[2] / 'assets'
W, S = [int(x) for x in sys.argv[1:3]] or (1240, 110); random.seed(4); out = f'{tempfile.mkdtemp()}/logo.png'
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; col = sc.collection
bold = instancer.instantiateVariableFont(TTFont(ASSETS / 'jost.woff2'), {'wght': 900}); bold.flavor = None; bold.save(out + '.ttf'); font = bpy.data.fonts.load(out + '.ttf')
def mat(name, **k):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    for a, v in k.items(): b.inputs[a.replace('_', ' ')].default_value = v
    return m, m.node_tree, b
ink, _, _ = mat('ink', Base_Color=(.5, .68, .93, 1), Roughness=.3, Coat_Weight=.5, Coat_Roughness=.08); ember, _, _ = mat('ember', Base_Color=(.66, .078, .004, 1), Roughness=.36, Coat_Weight=.3, Coat_Roughness=.08); side, _, _ = mat('side', Base_Color=(.004, .009, .028, 1), Roughness=.45); plate, _, _ = mat('plate', Base_Color=(.006, .014, .05, 1), Roughness=.6); frame, _, _ = mat('frame', Base_Color=(.012, .014, .02, 1), Roughness=.25, Coat_Weight=.5)
snow, _, sb = mat('snow', Base_Color=(.97, .985, 1, 1), Roughness=.6, Subsurface_Weight=.5, Subsurface_Scale=.05); sb.inputs['Subsurface Radius'].default_value = (.6, .8, 1)
lens, t, b = mat('lens', Metallic=0., Roughness=.05, Coat_Weight=1.); g = t.nodes.new('ShaderNodeTexCoord'); s = t.nodes.new('ShaderNodeSeparateXYZ'); r = t.nodes.new('ShaderNodeValToRGB'); t.links.new(g.outputs['Generated'], s.inputs[0]); mx = t.nodes.new('ShaderNodeMath'); mx.operation = 'MULTIPLY_ADD'; mx.inputs[1].default_value = .82; mx.inputs[2].default_value = .0; ad = t.nodes.new('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = .18; t.links.new(s.outputs[2], mx.inputs[0]); t.links.new(s.outputs[0], ad.inputs[0]); t.links.new(mx.outputs[0], ad.inputs[2]); t.links.new(ad.outputs[0], r.inputs[0])
e = r.color_ramp.elements; e[0].position, e[0].color = .12, (1, .62, .12, 1); e[1].position, e[1].color = .95, (.1, .2, .75, 1)
for p, c in ((.38, (1, .3, .1, 1)), (.6, (.9, .1, .35, 1)), (.78, (.38, .1, .7, 1))): x = e.new(p); x.color = c
def m_(op, a, b_=None, c=None):
    n = t.nodes.new('ShaderNodeMath'); n.operation = op
    for i, v in enumerate((a, b_, c)):
        if v is None: continue
        if isinstance(v, (int, float)): n.inputs[i].default_value = v
        else: t.links.new(v, n.inputs[i])
    return n.outputs[0]
X, Z = s.outputs[0], s.outputs[2]; far = m_('ADD', m_('MULTIPLY', m_('PINGPONG', m_('MULTIPLY_ADD', X, 2.6, .35), 1), .17), m_('MULTIPLY_ADD', m_('PINGPONG', m_('MULTIPLY_ADD', X, 9.3, .2), 1), .045, .27)); near = m_('ADD', m_('MULTIPLY', m_('PINGPONG', m_('MULTIPLY_ADD', X, 1.7, .72), 1), .2), m_('MULTIPLY_ADD', m_('PINGPONG', m_('MULTIPLY_ADD', X, 7.1, .6), 1), .05, .1))
def over(under, height, rgb):
    k = t.nodes.new('ShaderNodeMix'); k.data_type = 'RGBA'; t.links.new(m_('LESS_THAN', Z, height), k.inputs[0]); t.links.new(under, k.inputs[6]); k.inputs[7].default_value = rgb; return k.outputs[2]
glass = over(over(r.outputs[0], far, (.42, .07, .3, 1)), near, (.1, .03, .2, 1)); t.links.new(glass, b.inputs['Base Color']); t.links.new(glass, b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = .8
SHEAR, DEPTH = .2, .17
def finish(o, *m): 
    for x in m: o.data.materials.append(x)
    return o
def letter(ch, x, z, size, face):
    c = bpy.data.curves.new(ch, 'FONT'); c.body = ch; c.font = font; c.size = size; c.extrude = DEPTH; c.bevel_depth = .022; c.bevel_resolution = 3; c.resolution_u = 24; o = bpy.data.objects.new(ch, c); col.objects.link(o); dep = bpy.context.evaluated_depsgraph_get(); m = bpy.data.meshes.new_from_object(o.evaluated_get(dep)); bpy.data.objects.remove(o)
    n = np.zeros(len(m.vertices) * 3); m.vertices.foreach_get('co', n); n = n.reshape(-1, 3); lo, hi = n[:, 0].min(), n[:, 0].max(); q = np.stack([n[:, 0] - lo + n[:, 1] * SHEAR + x, -n[:, 2], n[:, 1] + z], 1); m.vertices.foreach_set('co', q.ravel()); m.update(); o = bpy.data.objects.new(ch, m); col.objects.link(o); m.materials.clear(); finish(o, face, side)
    for p in m.polygons: p.use_smooth = False; p.material_index = 0 if p.normal.y < -.35 else 1
    c = bpy.data.curves.new(ch, 'FONT'); c.body = ch; c.font = font; c.size = size; c.extrude = DEPTH * .8; c.offset = .062; c.resolution_u = 24; back = bpy.data.objects.new(ch, c); col.objects.link(back); dep = bpy.context.evaluated_depsgraph_get(); w = bpy.data.meshes.new_from_object(back.evaluated_get(dep)); bpy.data.objects.remove(back) # a dark rim, so that it can be read on any sky
    n = np.zeros(len(w.vertices) * 3); w.vertices.foreach_get('co', n); n = n.reshape(-1, 3); q = np.stack([n[:, 0] - lo + n[:, 1] * SHEAR + x, -n[:, 2] + DEPTH * .75, n[:, 1] + z], 1); w.vertices.foreach_set('co', q.ravel()); w.update(); w.materials.clear(); back = bpy.data.objects.new('rim', w); col.objects.link(back); finish(back, plate)
    return o, hi - lo
def goggle(x, z, h): # an O that is a lens
    R = h * .535; cx, cz = x + R * .98 + (h / 2) * SHEAR * .6, z + h / 2; obs = []
    bpy.ops.mesh.primitive_torus_add(major_radius=R * .915, minor_radius=R * .085, major_segments=96, minor_segments=24); o = bpy.context.object; o.matrix_world = Matrix.Translation((cx, -DEPTH * .75, cz)) @ Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Scale(2.6, 4, (0, 0, 1)); finish(o, frame); obs.append(o)
    bpy.ops.mesh.primitive_cylinder_add(radius=R * .97, depth=DEPTH * 1.7, vertices=96); o = bpy.context.object; o.matrix_world = Matrix.Translation((cx, .02, cz)) @ Matrix.Rotation(math.pi / 2, 4, 'X'); finish(o, side); obs.append(o)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=R * .885, segments=96, ring_count=48); o = bpy.context.object; o.matrix_world = Matrix.Translation((cx, -DEPTH * .8, cz)) @ Matrix.Scale(.34, 4, (0, 1, 0)); finish(o, lens); obs.append(o)
    bpy.ops.mesh.primitive_cylinder_add(radius=R * 1.1, depth=DEPTH * 1.6, vertices=96); o = bpy.context.object; o.matrix_world = Matrix.Translation((cx, DEPTH * .75, cz)) @ Matrix.Rotation(math.pi / 2, 4, 'X'); finish(o, plate)
    for q in obs: q.data.shade_smooth(); q.visible_shadow = False # or the next letter would stand in the dark
    return obs, R * 1.96
solid = []
def word(text, x, z, size, face, gap):
    h = size * .7; x0 = x
    for ch in text:
        if ch == 'O': o, w = goggle(x, z, h); solid.extend(o)
        else: o, w = letter(ch, x, z, size, face); solid.append(o)
        x += w + gap + {'OW': -.15, 'OD': -.02, 'DY': -.1, 'NO': -.02}.get(text[text.index(ch):][:2], 0)
    return x - gap - x0
w1 = word('SNOW', 0, 1.02, 1.34, ink, .085); w2 = word('BODY', .42, 0, 1.34, ember, .085)
# snow: many little heaps on whatever looks up, melted into one
bpy.context.view_layer.update(); pts = []
for o in solid:
    m = o.data; M = o.matrix_world; N = M.to_3x3().inverted().transposed()
    for p in m.polygons:
        n = (N @ p.normal).normalized()
        if n.z < .55: continue
        a = [M @ m.vertices[i].co for i in p.vertices]; area = p.area * abs(M.to_3x3().determinant()) ** (2 / 3)
        for k in range(max(0, int(area * 2100 + random.random()))):
            i = random.randrange(1, len(a) - 1); u, v = random.random(), random.random()
            if u + v > 1: u, v = 1 - u, 1 - v
            q = a[0] + (a[i] - a[0]) * u + (a[i + 1] - a[0]) * v; pts.append((q, n.z))
top = {}
for q, nz in pts: key = round(q.x * 14); top[key] = max(top.get(key, -9), q.z)
vs, fs = [], []
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1); ico = bpy.context.object; iv = np.array([v.co[:] for v in ico.data.vertices]); iff = [tuple(p.vertices) for p in ico.data.polygons]; bpy.data.objects.remove(ico)
rng = np.random.default_rng(5); noise = lambda x: .5 + .5 * math.sin(x * 5.1 + 1.3) * math.sin(x * 2.3 + .4)
for q, nz in pts:
    r = (.028 + .036 * noise(q.x + q.z * 1.7)) * (.7 + .5 * rng.random()) * (.55 + .45 * nz); b0 = len(vs); c = np.array([q.x, q.y, q.z + r * .45]); vs.extend((iv * [r * 1.15, r * 1.15, r] + c).tolist()); fs.extend([tuple(i + b0 for i in f) for f in iff])
m = bpy.data.meshes.new('snow'); m.from_pydata(vs, [], fs); o = bpy.data.objects.new('snow', m); col.objects.link(o); d = o.modifiers.new('r', 'REMESH'); d.mode = 'VOXEL'; d.voxel_size = .011; d.use_smooth_shade = True; k = o.modifiers.new('s', 'SMOOTH'); k.factor = .6; k.iterations = 7; tx = bpy.data.textures.new('n', 'CLOUDS'); tx.noise_scale = .05; dp = o.modifiers.new('d', 'DISPLACE'); dp.texture = tx; dp.strength = .012; finish(o, snow)
# light: the low sun of the title, and its sky
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']; tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); rp = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'], sp.inputs[0]); mp = nt.nodes.new('ShaderNodeMapRange'); mp.inputs[1].default_value = -1; nt.links.new(sp.outputs[2], mp.inputs[0]); nt.links.new(mp.outputs[0], rp.inputs[0]); nt.links.new(rp.outputs[0], bg.inputs[0]); c = rp.color_ramp.elements; c[0].position, c[0].color = .3, (.35, .42, .6, 1); c[1].position, c[1].color = .85, (.3, .5, .95, 1); x = c.new(.52); x.color = (1, .85, .68, 1); bg.inputs[1].default_value = .42
def lamp(kind, e, rgb, rot, size=.03): l = bpy.data.lights.new(kind, 'SUN'); l.energy = e; l.color = rgb; l.angle = size; l.use_shadow = False; o = bpy.data.objects.new(kind, l); o.rotation_euler = rot; col.objects.link(o)
lamp('sun', 4.7, (1, .82, .6), (math.radians(48), math.radians(-34), 0), .05); lamp('rim', 1.6, (.6, .75, 1), (math.radians(-60), math.radians(40), 0))
bpy.ops.mesh.primitive_plane_add(size=1.1); o = bpy.context.object; o.matrix_world = Matrix.Translation((.2, -4, 3.4)) @ Matrix.Rotation(math.radians(38), 4, 'X') @ Matrix.Scale(2.2, 4, (1, 0, 0)); soft, _, q = mat('soft', Emission_Color=(1, .97, .92, 1), Emission_Strength=3.2); finish(o, soft); o.visible_camera = False
cam = bpy.data.cameras.new('c'); cam.lens = 74; o = bpy.data.objects.new('c', cam); col.objects.link(o); mid = Vector((max(w1, .42 + w2) / 2 + .14, 0, .97)); o.location = mid + Vector((-.7, -8.6, -.95)); o.rotation_euler = (mid - o.location).to_track_quat('-Z', 'Y').to_euler(); sc.camera = o
sc.render.engine = 'CYCLES'; sc.cycles.samples = S; sc.cycles.use_denoising = True; sc.render.film_transparent = True; sc.render.resolution_x = W; sc.render.resolution_y = int(W * .6); sc.view_settings.view_transform = 'Standard'; sc.render.filepath = out; bpy.ops.render.render(write_still=True)
im = Image.open(out).convert('RGBA'); b = im.getbbox(); im = im.crop((max(0, b[0] - 8), max(0, b[1] - 8), b[2] + 8, b[3] + 8)); im.resize((1040, round(1040 * im.size[1] / im.size[0])), Image.LANCZOS).save(ASSETS / 'logo.webp', quality=86, alpha_quality=92, method=6); print('assets/logo.webp', (ASSETS / 'logo.webp').stat().st_size)
