"""Assemble the metre-scale study scene from the same modules as live.html.

Run in Blender 4.3+ with Node and the project's vendor directory available:
    blender -b --factory-startup --python-exit-code 1 --python shore_scene.py
The original river_boat.blend is opened read-only and saved under a new name.
The glass is a static optical proxy. Numerical flow is a live-engine pass.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
from math import radians, tan
import subprocess
import json
import sys
import bpy
import numpy as np
from mathutils import Vector

ROOT = Path(__file__).resolve().parent
with TemporaryDirectory() as tmp:
    subprocess.run(['node', '--no-warnings', '--experimental-loader', str(ROOT / 'resolver.mjs'),
                    str(ROOT / 'shore-export.mjs'), tmp], cwd=ROOT, check=True)
    path = Path(tmp)
    meta = json.loads((path / 'bank.json').read_text(encoding='utf8'))
    raw = (path / 'bank.bin').read_bytes()
    pine = np.fromfile(path / 'needles.rgba', 'u1').astype('f4').reshape(-1, 4) / 255.

bpy.ops.wm.open_mainfile(filepath=str(ROOT/'river_boat.blend'), load_ui=False)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.name = 'Winter inlet · B-03'
scene['web_passes'] = 'Real-time flow, mirror, snow, caustics and camera-dependent glass run in live.html.'
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1.
objects = bpy.data.objects
mesh_groups = {}


def link(name, data, group):
    if group not in mesh_groups:
        collection = bpy.data.collections.new(group)
        scene.collection.children.link(collection)
        mesh_groups[group] = collection
    obj = objects.new(name, data)
    mesh_groups[group].objects.link(obj)
    return obj


def node(tree, kernel, x, y):
    n = tree.nodes.new('ShaderNode' + kernel)
    n.location = (x, y)
    return n


def start_material(name):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    graph = mat.node_tree
    return mat, graph, graph.nodes.get('Principled BSDF')


# Three is y-up. Its +z points toward the viewer, mapped here to -y.
sampan = link('Sampan', None, '00 · Sampan')
sampan.location = (2.28, 1.45, 0)
sampan.rotation_euler.z = .13
for name in ['Hull', 'Angler', 'Lantern']:
    objects[name].parent = sampan
# Lift the moon-facing paint in the wide shot. Keep the boat study untouched.
for name in ('LappedCedar', 'Gunwale', 'MooringHemp', 'StrawRaincoat',
             'ReedBundles', 'WovenHat', 'FishingPole', 'AnglerFaceHands'):
    obj = objects[name]
    mat = obj.data.materials[0].copy()
    obj.data.materials[0] = mat
    scale = 5.5 if name == 'FishingPole' else 3.25
    for nd in mat.node_tree.nodes:
        if nd.type == 'MIX_RGB' and not nd.inputs[1].is_linked:
            c = nd.inputs[1].default_value
            nd.inputs[1].default_value = [scale*c[i] for i in range(3)] + [1.]
objects['Reef'].location = (-1.56, -3.65, 0)
objects['Reef'].scale = (1.36, 1.34, 1.34)
bpy.context.view_layer.update()

needle_image = bpy.data.images.new('PineCutout', width=512, height=512, alpha=True)
needle_image.colorspace_settings.name = 'sRGB'
needle_image.pixels.foreach_set(pine.ravel())
needle_image.update()
needle_image.pack()
images = {img.name: img for img in bpy.data.images}


def local_image(key):
    name = key + '.webp'
    if name not in images:
        folder = ROOT if key.startswith('shore-') else ROOT/'textures'
        img = bpy.data.images.load(str(folder/name), check_existing=True)
        if not key.endswith('-color'):
            img.colorspace_settings.name = 'Non-Color'
        img.pack()
        images[name] = img
    return images[name]


def habitat_material(entry, color):
    cfg = entry['props']
    tile = cfg['tile']
    mat, graph, shader = start_material(entry['name'] + '_PBR')
    mat.diffuse_color = [*color, 1.]
    link_nodes = graph.links.new
    pigment = node(graph, 'VertexColor', -980, 450)
    pigment.layer_name = 'Pigment'
    tex = node(graph, 'TexImage', -1120, 254)
    tex.image = needle_image if tile == 'pine' else local_image(tile + '-color')
    multiply = node(graph, 'MixRGB', -655, 332)
    multiply.blend_type = 'MULTIPLY'
    multiply.inputs[0].default_value = 1.
    link_nodes(pigment.outputs['Color'], multiply.inputs[1])
    link_nodes(tex.outputs['Color'], multiply.inputs[2])
    link_nodes(multiply.outputs[0], shader.inputs['Base Color'])
    shader.inputs['Metallic'].default_value = cfg.get('metal', 0)
    shader.inputs['Roughness'].default_value = cfg['roughness']
    if tile == 'pine':
        test = node(graph, 'Math', -572, 117)
        test.operation = 'GREATER_THAN'
        test.inputs[1].default_value = .21
        link_nodes(tex.outputs['Alpha'], test.inputs[0])
        link_nodes(test.outputs[0], shader.inputs['Alpha'])
    else:
        surf = node(graph, 'TexImage', -1120, -70)
        surf.image = local_image(tile + '-surface')
        sep = node(graph, 'SeparateColor', -830, -70)
        link_nodes(surf.outputs['Color'], sep.inputs[0])
        rough = node(graph, 'Math', -581, -64)
        rough.operation = 'MULTIPLY'
        rough.inputs[1].default_value = cfg['roughness']
        link_nodes(sep.outputs[1], rough.inputs[0])
        link_nodes(rough.outputs[0], shader.inputs['Roughness'])
        bump = node(graph, 'TexImage', -1120, -376)
        bump.image = local_image(cfg['relief'] + '-normal')
        normal = node(graph, 'NormalMap', -560, -348)
        normal.inputs['Strength'].default_value = cfg['normal']
        link_nodes(bump.outputs['Color'], normal.inputs['Color'])
        link_nodes(normal.outputs['Normal'], shader.inputs['Normal'])
    return mat


def rotate(points):
    return points[:, [0, 2, 1]] * np.array([1., -1., 1.], 'f4')


def import_mesh(entry):
    def channel(key, n=3):
        fmt = '<u4' if key == 'f' else '<f4'
        count = entry['faces'] if key == 'f' else entry['count']
        data = np.frombuffer(raw, dtype=fmt, count=count*n, offset=entry[key]).reshape(-1, n)
        assert np.isfinite(data).all(), (entry['name'], key)
        return data

    p, n = rotate(channel('p')), rotate(channel('n'))
    f, uv, shade = channel('f'), channel('uv', 2), channel('shade')
    assert f.max() < len(p)
    # Pole rings can coincide when a swept profile reaches zero radius.
    area = np.linalg.norm(np.cross(p[f[:, 1]]-p[f[:, 0]], p[f[:, 2]]-p[f[:, 0]]), axis=1)
    f = f[area > 1.e-12]
    mesh = bpy.data.meshes.new(entry['name'])
    mesh.from_pydata(p.tolist(), [], f.tolist())
    if mesh.validate(verbose=False):
        raise RuntimeError('Invalid topology ' + mesh.name)
    mesh.update()
    n[np.linalg.norm(n, axis=1) < .1] = [0, 0, 1]
    n /= np.linalg.norm(n, axis=1)[:, None]
    mesh.polygons.foreach_set('use_smooth', np.ones(len(f), dtype=bool))
    mesh.normals_split_custom_set_from_vertices(n.tolist())
    mesh.uv_layers.new(name='UVMap').data.foreach_set('uv', uv[f].ravel())
    color = mesh.color_attributes.new('Pigment', 'FLOAT_COLOR', 'POINT')
    rgba = np.ones((len(shade), 4), dtype='f4')
    rgba[:, :3] = np.maximum(shade, 0)
    color.data.foreach_set('color', rgba.ravel())
    mesh.materials.append(habitat_material(entry, np.mean(rgba[:, :3], axis=0)))
    obj = link(mesh.name, mesh, entry['group'])
    obj['label'] = entry['label']
    print('B03 assembled', obj.name, len(p), len(f), flush=True)


for record in meta['list']:
    import_mesh(record)

# Closed water volume built from the identical 130 shoreline spans as the bank.
# The front and side panels stay planar, only the surface carries a ripple normal.
points, faces = [], []
for i, (x, z) in enumerate(meta['shoreLine']):
    points += [(x, -z, 0), (6.3, -z, 0), (6.3, -z, -2.1), (x, -z, -2.1)]
    a = i * 4
    if i:
        for b in range(4):
            c = (b+1) % 4
            faces.append((a-4+b, a+b, a+c, a-4+c))
faces.extend([(0, 1, 2, 3), (a+3, a+2, a+1, a)])
mesh = bpy.data.meshes.new('GlassVolume')
mesh.from_pydata(points, [], faces)
mesh.update()
assert not mesh.validate(verbose=False)
water = link(mesh.name, mesh, '04 · Optical proxy')
water['water_depth_m'] = 2.1
water['optical_model'] = 'Closed proxy with surface bump, transmission and spectral attenuation'
water.display_type = 'WIRE'
mat, graph, shader = start_material('Optical water')
shader.inputs['Base Color'].default_value = (.78, .951, .984, 1.)
shader.inputs['Roughness'].default_value = .038
shader.inputs['Transmission Weight'].default_value = 1.
shader.inputs['IOR'].default_value = 1.333
absorb = node(graph, 'VolumeAbsorption', -180, -634)
absorb.inputs['Color'].default_value = (.08, .57, .654, 1.)
absorb.inputs['Density'].default_value = .50
graph.links.new(absorb.outputs[0], graph.nodes['Material Output'].inputs['Volume'])
coords = node(graph, 'TexCoord', -1358, -110)
noise = node(graph, 'TexNoise', -1045, -104)
noise.inputs['Scale'].default_value = 6.
noise.inputs['Detail'].default_value = 4.
graph.links.new(coords.outputs['Object'], noise.inputs['Vector'])
geo = node(graph, 'NewGeometry', -1200, 415)
split = node(graph, 'SeparateXYZ', -930, 358)
graph.links.new(geo.outputs['Normal'], split.inputs[0])
amp = node(graph, 'Math', -712, 308)
amp.operation = 'MULTIPLY'
amp.inputs[1].default_value = .091
graph.links.new(split.outputs['Z'], amp.inputs[0])
bump = node(graph, 'Bump', -415, -12)
bump.inputs['Distance'].default_value = .045
graph.links.new(noise.outputs['Fac'], bump.inputs['Height'])
graph.links.new(amp.outputs[0], bump.inputs['Strength'])
graph.links.new(bump.outputs[0], shader.inputs['Normal'])
mesh.materials.append(mat)
water.visible_shadow = False
bevel = water.modifiers.new('Meniscus', 'BEVEL')
bevel.width, bevel.segments = .012, 3

# The same 26 degree vertical gate as the browser. An editable rig keeps the
# original lantern transmitter, aiming and angle independent of the boat study.
def aim(obj, eye, at):
    obj.location = eye
    obj.rotation_euler = (Vector(at) - obj.location).to_track_quat('-Z', 'Y').to_euler()


camera = scene.camera
camera.name = 'B03 · 26°'
camera.data.sensor_fit = 'VERTICAL'
camera.data.lens = camera.data.sensor_height * .5 / tan(radians(13.))
aim(camera, (10.55, -24.5, 6.86), (-.47, -.4, -.39))
for i, (where, watts, size, rgb) in enumerate([
        ((-6, -5, 9), 1650, 5, (.74, .85, 1.)),
        ((4, 8, 5), 2140, 4, (.52, .76, 1.)),
        ((2, -10, -.2), 460, 6, (.67, .89, 1.))]):
    lamp = objects['Studio_%d' % i]
    aim(lamp, where, (0, 0, 0))
    lamp.data.energy, lamp.data.size, lamp.data.color = watts, size, rgb
    if i == 1:
        lamp.visible_glossy = False
lamp = objects['Studio_3']
lamp.data.type = 'POINT'
lamp.parent = objects['Lantern']
lamp.location = (0, 0, -.36)
lamp.data.energy = 4.3
lamp.data.shadow_soft_size = .106
lamp.data.color = (1., .41, .105)
lamp['nominal_kelvin'] = 2400
scene.world.color = (.035, .076, .097)
scene.render.engine = 'CYCLES'
scene.cycles.samples = 48
scene.cycles.use_denoising = False
scene.render.resolution_x, scene.render.resolution_y = 3840, 2160
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.filepath = '//shore-render.png'
bpy.context.view_layer.update()
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type != 'VIEW_3D':
            continue
        space = area.spaces.active
        space.region_3d.view_perspective = 'CAMERA'
        space.region_3d.view_camera_zoom = 6
        space.shading.color_type = 'MATERIAL'
        space.overlay.show_overlays = False
bpy.ops.file.pack_all()
assert all(img.packed_file for img in bpy.data.images if img.source == 'FILE' and img.users)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'shore_scene.blend'), compress=True, relative_remap=True)
if '--' in sys.argv:
    target = Path(sys.argv[sys.argv.index('--')+1])
    scene.render.resolution_percentage = 20
    scene.cycles.samples = 3
    scene.render.filepath = str(target.resolve())
    bpy.ops.render.render(write_still=True)
