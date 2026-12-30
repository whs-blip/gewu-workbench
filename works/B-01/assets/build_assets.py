"""B-01 · 手性晶格与宋瓷冰裂 — Blender 程序化资产与烘焙

用法（Blender 4.5 LTS）：
  blender --background --factory-startup --python-exit-code 1 --python build_assets.py

脚本重写本目录的 chiral_celadon.glb、vertex-ao.bin、asset-manifest.json，
并保存可编辑工程 chiral_celadon.blend。所有几何与遮蔽均由本脚本生成，
不依赖外部模型、扫描或贴图；贴图由同目录 textures.py 先行生成。
坐标：Blender 中 Z 向上、单位米；导出后网页坐标系 Y 向上。造型为课程原创
再设计，不是馆藏文物的三维复原，也不声称材料参数为实物实测。
"""
from pathlib import Path
from math import pi, sin, cos, sqrt, exp, radians
import argparse, math, hashlib, json, struct, sys
import bpy, bmesh
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

parser = argparse.ArgumentParser()
parser.add_argument("--no-draco", action="store_true")
parser.add_argument("--save", type=Path, default=None)
opt = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
OUT = Path(__file__).resolve().parent
TEX = OUT / "textures"
SEED = 20210410

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.unit_settings.scale_length = 1.0
scene.render.engine = "CYCLES"
scene.cycles.samples = 48

# ──────────────────────────────────────────────────────────────
# 基础工具
# ──────────────────────────────────────────────────────────────

def srgb(h):
    values = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [((v + .055) / 1.055) ** 2.4 if v > .04045 else v / 12.92 for v in values] + [1.0]


def material(name, hexcolor, metallic, roughness, transmission=0.0, emission=None,
             coat=0.0, coat_rough=0.03, ior=1.5, alpha=1.0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = srgb(hexcolor)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = srgb(hexcolor)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["IOR"].default_value = ior
    try: bsdf.inputs["Coat Weight"].default_value = coat
    except Exception: pass
    try: bsdf.inputs["Coat Roughness"].default_value = coat_rough
    except Exception: pass
    try: bsdf.inputs["Transmission Weight"].default_value = transmission
    except Exception: pass
    try: bsdf.inputs["Alpha"].default_value = alpha
    except Exception: pass
    if emission:
        try:
            bsdf.inputs["Emission Color"].default_value = srgb(emission)
            bsdf.inputs["Emission Strength"].default_value = 5.0
        except Exception: pass
    return mat


MAT = {
    "Celadon": material("Celadon", "9bb6ac", 0.0, .14, coat=.94, coat_rough=.055, ior=1.52),
    "Stoneware": material("Stoneware", "8a7862", 0.0, .68),
    "Quartz": material("Quartz", "e5f2ef", 0.0, .07, transmission=.72, ior=1.544),
    "Tartrate": material("Tartrate", "f3efe4", 0.0, .10, transmission=.62, ior=1.495),
    "Brass": material("Brass", "b58a52", .88, .26, coat=.16, coat_rough=.18),
    "Basalt": material("Basalt", "2d3338", .02, .85),
    "Glass": material("Glass", "d8eeee", 0.0, .045, transmission=.86, ior=1.47),
    "Polaroid": material("Polaroid", "132025", .18, .10, transmission=.20, ior=1.52),
    "DarkMetal": material("DarkMetal", "2b241d", .72, .42),
    "Source2400K": material("Source2400K", "ffb066", .0, .2, emission="ff9b52"),
}

root = bpy.data.objects.new("B01", None)
scene.collection.objects.link(root)
root["label"] = "手性晶格与宋瓷冰裂 · B-01"
groups = {}
mesh_objects = []


def group(name, label, parent=root):
    obj = bpy.data.objects.new(name, None)
    scene.collection.objects.link(obj)
    obj.parent = parent
    obj["label"] = label
    groups[name] = obj
    return obj


def make_obj(name, verts, faces, mat=None, parent=None, label=None, smooth=False,
             sharp=None, location=None, rotation=None):
    mesh = bpy.data.meshes.new(name + "_mesh")
    mesh.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
    mesh.validate(verbose=False)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bm.calc_volume(signed=True) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    if mat:
        mesh.materials.append(MAT[mat])
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    obj.parent = parent
    obj["label"] = label or name
    if location is not None:
        obj.location = location
    if rotation is not None:
        obj.rotation_euler = rotation
    if smooth:
        for p in mesh.polygons:
            p.use_smooth = True
    if sharp is not None:
        try:
            mesh.set_sharp_from_angle(angle=sharp)
        except Exception:
            pass
    if mat:
        mesh_objects.append(obj)
    return obj


def catmull(points, steps=4):
    """开放 Catmull-Rom，首尾点精确保留。"""
    pts = [Vector((p[0], 0.0, p[1])) for p in points]
    out = []
    for i in range(len(pts) - 1):
        p0 = pts[max(i - 1, 0)]
        p1 = pts[i]
        p2 = pts[i + 1]
        p3 = pts[min(i + 2, len(pts) - 1)]
        for j in range(steps):
            t = j / steps
            q = .5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                      + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t)
            out.append((max(0.0, q.x), q.z))
    out.append((pts[-1].x, pts[-1].z))
    return out


def set_vertex_uv(mesh, uv_list):
    """uv_list 与顶点顺序一一对应。"""
    layer = mesh.uv_layers.new(name="UVMap")
    for poly in mesh.polygons:
        for li in poly.loop_indices:
            vi = mesh.loops[li].vertex_index
            layer.data[li].uv = uv_list[vi]


def box_uv(obj, scale=.8):
    """按面主法线做世界尺度盒式投影（周期/重复贴图）。"""
    mesh = obj.data
    layer = mesh.uv_layers.get("UVMap") or mesh.uv_layers.new(name="UVMap")
    m = obj.matrix_world
    nm = m.to_3x3()
    for poly in mesh.polygons:
        n = (nm @ poly.normal).normalized()
        axes = [abs(n.x), abs(n.y), abs(n.z)]
        major = axes.index(max(axes))
        for li in poly.loop_indices:
            co = m @ mesh.vertices[mesh.loops[li].vertex_index].co
            if major == 0:
                uv = (co.y / scale, co.z / scale)
            elif major == 1:
                uv = (co.x / scale, co.z / scale)
            else:
                uv = (co.x / scale, co.y / scale)
            layer.data[li].uv = uv


def lathe(name, profile, sides, mat, parent, label, center=(0.0, 0.0), caps=(False, False),
          closed_profile=False, smooth=True, uv="cyl"):
    """绕 Z 轴旋转。profile 为 (r,z) 列表。接缝列重复，保留连续 UV。"""
    cx, cy = center
    rows = len(profile)
    # 行弧长参数
    arc = [0.0]
    for i in range(1, rows):
        a, b = profile[i - 1], profile[i]
        arc.append(arc[-1] + ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** .5)
    if closed_profile:
        a, b = profile[-1], profile[0]
        arc.append(arc[-1] + ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** .5)
    total = max(arc[-1], 1e-9)
    verts, uvs, faces = [], [], []
    for j, (r, z) in enumerate(profile):
        v = arc[j] / total
        for i in range(sides + 1):
            t = 2 * pi * i / sides
            verts.append((cx + r * cos(t), cy + r * sin(t), z))
            uvs.append((i / sides, v))
    strips = rows if closed_profile else rows - 1
    for j in range(strips):
        j2 = (j + 1) % rows
        for i in range(sides):
            a = j * (sides + 1) + i
            b = a + 1
            c = j2 * (sides + 1) + i + 1
            d = c - 1
            faces.append((a, b, c, d))
    if not closed_profile:
        if caps[0]:
            faces.append(tuple(i for i in range(sides)))
        if caps[1]:
            start = (rows - 1) * (sides + 1)
            faces.append(tuple(start + i for i in range(sides - 1, -1, -1)))
    obj = make_obj(name, verts, faces, mat, parent, label, smooth=smooth)
    if uv == "cyl":
        set_vertex_uv(obj.data, uvs)
    else:
        box_uv(obj)
    return obj


def add_box(name, size, loc, mat, parent, label, bevel=.0015, rot=(0, 0, 0), sharp=math.radians(35)):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= size[0]; v.co.y *= size[1]; v.co.z *= size[2]
    me = bpy.data.meshes.new(name + "_mesh")
    bm.to_mesh(me); bm.free()
    me.materials.append(MAT[mat])
    obj = bpy.data.objects.new(name, me)
    scene.collection.objects.link(obj)
    obj.parent = parent; obj["label"] = label
    obj.location = loc; obj.rotation_euler = rot
    mesh_objects.append(obj)
    if bevel:
        mod = obj.modifiers.new("bevel", "BEVEL")
        mod.width = bevel; mod.segments = 2; mod.limit_method = "ANGLE"; mod.angle_limit = math.radians(40)
        bpy.context.view_layer.objects.active = obj
        for o in scene.objects: o.select_set(False)
        obj.select_set(True)
        bpy.ops.object.modifier_apply(modifier=mod.name)
    for p in obj.data.polygons: p.use_smooth = True
    try: obj.data.set_sharp_from_angle(angle=sharp)
    except Exception: pass
    box_uv(obj)
    return obj


def add_cylinder(name, radius, depth, loc, mat, parent, label, vertices=72, axis="Z",
                 bevel=.0006, radius2=None, uv_scale=.55, smooth=True):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=vertices,
                          radius1=radius, radius2=radius if radius2 is None else radius2, depth=depth)
    me = bpy.data.meshes.new(name + "_mesh")
    bm.to_mesh(me); bm.free()
    me.materials.append(MAT[mat])
    obj = bpy.data.objects.new(name, me)
    scene.collection.objects.link(obj)
    obj.parent = parent; obj["label"] = label
    obj.location = loc
    if axis == "X": obj.rotation_euler = (0, pi / 2, 0)
    elif axis == "Y": obj.rotation_euler = (pi / 2, 0, 0)
    mesh_objects.append(obj)
    if bevel:
        mod = obj.modifiers.new("bevel", "BEVEL")
        mod.width = bevel; mod.segments = 2; mod.limit_method = "ANGLE"; mod.angle_limit = math.radians(40)
        bpy.context.view_layer.objects.active = obj
        for o in scene.objects: o.select_set(False)
        obj.select_set(True)
        bpy.ops.object.modifier_apply(modifier=mod.name)
    if smooth:
        for p in obj.data.polygons: p.use_smooth = True
        try: obj.data.set_sharp_from_angle(angle=math.radians(35))
        except Exception: pass
    box_uv(obj, uv_scale)
    return obj


def add_torus(name, major, minor, loc, mat, parent, label, rot=(0, 0, 0), majseg=96, minseg=12):
    bpy.ops.mesh.primitive_torus_add(major_segments=majseg, minor_segments=minseg,
                                     major_radius=major, minor_radius=minor,
                                     location=loc, rotation=rot, generate_uvs=True)
    obj = bpy.context.object
    obj.name = name; obj.data.name = name + "_mesh"
    obj.parent = parent; obj["label"] = label
    obj.data.materials.clear(); obj.data.materials.append(MAT[mat])
    for p in obj.data.polygons: p.use_smooth = True
    # 小倒角可柔化轮廓；失败时保留原环。
    try:
        mod = obj.modifiers.new("bevel", "BEVEL"); mod.width = min(minor * .22, .0012); mod.segments = 1
        bpy.context.view_layer.objects.active = obj
        for o in scene.objects: o.select_set(False)
        obj.select_set(True)
        bpy.ops.object.modifier_apply(modifier=mod.name)
    except Exception:
        pass
    mesh_objects.append(obj)
    box_uv(obj, .5)
    return obj


def join_named(names, new_name, new_label):
    """把同材质的微小零件合并为一个网格，减少真实 DrawCall 与层级噪音。"""
    targets = [bpy.data.objects[n] for n in names if n in bpy.data.objects and bpy.data.objects[n].type == "MESH"]
    if not targets:
        return None
    for o in scene.objects: o.select_set(False)
    for o in targets: o.select_set(True)
    bpy.context.view_layer.objects.active = targets[0]
    bpy.ops.object.join()
    merged = bpy.context.object
    merged.name = new_name; merged.data.name = new_name + "_mesh"; merged["label"] = new_label
    for t in targets:
        if t in mesh_objects: mesh_objects.remove(t)
    if merged not in mesh_objects: mesh_objects.append(merged)
    try: merged.data.set_sharp_from_angle(angle=math.radians(35))
    except Exception: pass
    return merged


# ──────────────────────────────────────────────────────────────
# 1　玄武岩台与黄铜嵌线
# ──────────────────────────────────────────────────────────────
altar = group("Altar", "玄武岩台 · 低明度留白")
profile = catmull([
    (.535, -.090), (.548, -.088), (.557, -.074), (.560, -.052), (.560, -.018),
    (.558, -.006), (.551, .000), (.540, .000)
], steps=4)
table = lathe("BasaltAltar", profile, 160, "Basalt", altar, "多孔玄武岩暗台", caps=(True, True),
              smooth=True, uv="box")
# 补一圈嵌线，呼应古代器座的金属包边，同时是尺度地标（直径 1.06 m）。
trim = add_torus("AltarTrim", .532, .0008, (0, 0, .0010), "Brass", altar, "台面黄铜嵌线",
                 majseg=144, minseg=8)

# ──────────────────────────────────────────────────────────────
# 2　汝窑风弦纹长颈瓶（厚釉、弦纹与灰胎圈足）
# ──────────────────────────────────────────────────────────────
vase = group("CeladonVase", "天青釉弦纹长颈瓶 · 程序化再设计")
VC = (-.170, .015)
outer_ctrl = [
    (.0500, .0100), (.0515, .0125), (.0505, .0205), (.0493, .0300), (.0502, .0410),
    (.0540, .0550), (.0610, .0710), (.0700, .0900), (.0780, .1120), (.0835, .1340),
    (.0865, .1560), (.0870, .1720), (.0850, .1900), (.0800, .2070), (.0720, .2220),
    (.0620, .2350), (.0520, .2460), (.0430, .2560), (.0350, .2670), (.0290, .2790),
    (.0248, .2910), (.0228, .3040), (.0226, .3160), (.0248, .3260), (.0292, .3350),
    (.0345, .3420), (.0388, .3470), (.0398, .3482),
]
inner_ctrl = [
    (.0380, .3487), (.0364, .3480), (.0332, .3450), (.0285, .3370), (.0250, .3230),
    (.0218, .3070), (.0224, .2940), (.0255, .2810), (.0320, .2680), (.0410, .2570),
    (.0520, .2470), (.0610, .2370), (.0300, .2260), (.0008, .2220),
]
outer = catmull(outer_ctrl, 4)
# 颈与肩的弦纹（全周细凸线），不是贴图假装。
ridge_centres = [(.2285, .0012), (.2792, .0014), (.2912, .0015), (.3032, .0015), (.3152, .0014)]
shaped = []
for r, z in outer:
    for zc, amp in ridge_centres:
        r += amp * exp(-((z - zc) / .00125) ** 2)
    shaped.append((r, z))
outer = shaped
inner = catmull(inner_ctrl, 4)
profile_v = outer + inner[1:]
rows = len(profile_v)
body = lathe("VaseBody", profile_v, 192, "Celadon", vase, "天青厚釉 · 蝉翼冰裂", center=VC,
             caps=(True, True), smooth=True, uv="cyl")
# 手工拉坯的微弱非轴对称性（<0.4 mm）：按行/列索引改外壁，保持拓扑与接缝 UV。
for j in range(rows):
    r0, z = profile_v[j]
    for i in range(193):
        vi = j * 193 + i
        theta = 2 * pi * i / 192
        w = .00032 * min(1.0, max(0.0, (z - .05) / .08)) * (sin(3 * theta + 1.2) + .45 * sin(5 * theta + z * 38))
        if j < len(outer) - 1 and z > .05:
            rr = r0 + w
            body.data.vertices[vi].co.x = VC[0] + rr * cos(theta)
            body.data.vertices[vi].co.y = VC[1] + rr * sin(theta)
body.data.update()

foot_ctrl = [
    (.0398, .0000), (.0550, .0000), (.0566, .0012), (.0570, .0056), (.0558, .0104),
    (.0540, .0118), (.0470, .0120), (.0420, .0116), (.0402, .0082), (.0398, .0032),
]
foot = lathe("VaseFoot", foot_ctrl, 128, "Stoneware", vase, "灰胎露足 · 无釉垫圈", center=VC,
             closed_profile=True, smooth=True, uv="cyl")

# ──────────────────────────────────────────────────────────────
# 3　黄铜偏振分光镜架 / 准直光源
# ──────────────────────────────────────────────────────────────
pol = group("Polarimeter", "旧黄铜偏振分光镜架 · 2400 K 准直光路")
DECK_Z = .062
DECK_Y = .040
# 台座脚：深色金属四足
for i, (fx, fy) in enumerate([(-.040, .000), (-.040, .080), (.300, .000), (.300, .080)]):
    add_cylinder(f"BenchFoot{i+1}", .016, .050, (fx + .005, fy, .025), "DarkMetal", pol,
                 f"镜架脚 {i+1}", vertices=40, axis="Z", bevel=.0012)
    add_cylinder(f"BenchPad{i+1}", .021, .004, (fx + .005, fy, .002), "Brass", pol,
                 f"镜架脚垫 {i+1}", vertices=40, axis="Z", bevel=.0008)
deck = add_box("PolarimeterDeck", (.414, .112, .012), (.150, DECK_Y, DECK_Z - .006), "Brass", pol,
               "锤纹黄铜光具座", bevel=.0035)
# 刻度尺：一列细黄铜嵌点，标出光轴位置
z_rail = DECK_Z + .002
for k in range(29):
    x = -.045 + k * .0142
    add_box(f"RailTick{k+1:02d}", (.0032, .0009, .0005), (x, -.0105, z_rail), "DarkMetal", pol,
            f"光具座刻度 {k+1:02d}", bevel=.00015)
# 滑轨两条
for i, y in enumerate((DECK_Y - .036, DECK_Y + .036)):
    add_box(f"Rail{i+1}", (.360, .0048, .0042), (.154, y, DECK_Z + .002), "Brass", pol, "光具座导轨",
            bevel=.0009)

BEAM_Z = .115

def saddle(name, x, y, z0, z1, sx, sy, label):
    return add_box(name, (sx, sy, z1 - z0), (x, y, (z0 + z1) / 2), "Brass", pol, label, bevel=.0012)

# 准直筒（轴向 X）
lamp_x = -.020
lamp = add_cylinder("Collimator", .0245, .058, (lamp_x, DECK_Y, BEAM_Z), "Brass", pol,
                    "2400 K 准直筒", vertices=72, axis="X", bevel=.0012, uv_scale=.25)
for i, xx in enumerate((-.0415, -.0065)):
    add_torus(f"CollimatorBand{i+1}", .0252, .0014, (xx, DECK_Y, BEAM_Z), "Brass", pol,
              "准直筒滚花箍", rot=(0, pi / 2, 0), majseg=64, minseg=8)
add_cylinder("CollimatorRear", .019, .010, (lamp_x - .034, DECK_Y, BEAM_Z), "DarkMetal", pol,
             "准直筒尾盖", vertices=56, axis="X", bevel=.0008)
add_cylinder("LampEmitter", .0186, .0035, (lamp_x + .0300, DECK_Y, BEAM_Z), "Source2400K", pol,
             "2400 K 暖光发射面", vertices=72, axis="X", bevel=.0009, uv_scale=.3)
saddle("CollimatorSaddle", lamp_x, DECK_Y, DECK_Z, BEAM_Z - .024, .046, .050, "准直筒托座")

# 固定起偏环
pol_x = .035
add_torus("PolarizerRing", .041, .0056, (pol_x, DECK_Y, BEAM_Z), "Brass", pol, "固定起偏镜框",
          rot=(0, pi / 2, 0), majseg=96, minseg=14)
add_cylinder("PolarizerLens", .034, .0022, (pol_x, DECK_Y, BEAM_Z), "Polaroid", pol, "起偏镜片",
             vertices=72, axis="X", bevel=.0003, uv_scale=.3)
add_box("PolarizerStem", (.010, .014, .018), (pol_x, DECK_Y, DECK_Z + .006), "Brass", pol,
        "起偏镜立座", bevel=.0015)
# 分解/起偏环的夹紧螺栓
for side in (-1, 1):
    add_cylinder(f"PolarizerBolt{side}", .006, .010, (pol_x, DECK_Y, BEAM_Z + side * .047), "Brass",
                 pol, "起偏镜锁紧钮", vertices=24, axis="Z", bevel=.0008)

# 样品台（两个，承托左右对映石英簇）
stage_x = (.105, .205)
for i, xx in enumerate(stage_x):
    add_cylinder(f"SampleStage{i+1}", .040, .012, (xx, DECK_Y, DECK_Z + .006), "Brass", pol,
                 f"样品台 {i+1} · 对映晶体", vertices=64, axis="Z", bevel=.0016, uv_scale=.28)
    add_torus(f"SampleStageRim{i+1}", .0394, .0018, (xx, DECK_Y, DECK_Z + .0124), "Brass", pol,
              "样品台防滑圈", majseg=72, minseg=8)
    add_box(f"SampleStageClamp{i+1}", (.012, .010, .006), (xx, DECK_Y + .043, DECK_Z + .010),
            "DarkMetal", pol, "样品台夹块", bevel=.0008)

STAGE_TOP = DECK_Z + .012
# 检偏环与刻度盘
ana_x = .280
add_torus("AnalyzerRing", .046, .0062, (ana_x, DECK_Y, BEAM_Z), "Brass", pol, "旋转检偏镜框",
          rot=(0, pi / 2, 0), majseg=100, minseg=14)
add_torus("AnalyzerBezel", .0535, .0020, (ana_x, DECK_Y, BEAM_Z), "DarkMetal", pol, "检偏刻度盘外圈",
          rot=(0, pi / 2, 0), majseg=100, minseg=8)
add_cylinder("AnalyzerLens", .037, .0022, (ana_x, DECK_Y, BEAM_Z), "Polaroid", pol, "检偏镜片",
             vertices=76, axis="X", bevel=.0003, uv_scale=.3)
add_box("AnalyzerStem", (.012, .018, .024), (ana_x, DECK_Y, DECK_Z + .010), "Brass", pol,
        "检偏镜立座", bevel=.0015)
add_cylinder("AnalyzerKnob", .0085, .022, (ana_x, DECK_Y, BEAM_Z + .060), "Brass", pol, "检偏镜转钮",
             vertices=32, axis="Z", bevel=.001)
# 刻度盘 36 个短刻线（深色），绕 X 轴分布于 YZ 平面
for k in range(36):
    ang = 2 * pi * k / 36
    rad = .050
    y = DECK_Y + rad * cos(ang)
    z = BEAM_Z + rad * sin(ang)
    if k % 9 == 0:
        add_box(f"AnalyzerTick{k:02d}", (.0018, .0046, .0015), (ana_x - .0015, y, z), "Brass", pol,
                "检偏镜主刻度", bevel=.0003, rot=(ang, 0, 0))
    else:
        add_box(f"AnalyzerTick{k:02d}", (.0011, .0024, .0009), (ana_x - .0015, y, z), "Brass", pol,
                "检偏镜刻度", bevel=.0002, rot=(ang, 0, 0))

# 指针：原点在检偏环中心，围绕 X 轴旋转；初值在 +Z 方向。
needle = add_box("AnalyzerNeedle", (.0014, .0026, .040), (0, 0, 0), "DarkMetal", pol,
                 "检偏指针 · 光学旋转", bevel=.0004)
needle.location = (ana_x + .004, DECK_Y, BEAM_Z)
needle.rotation_euler = (0, 0, 0)
# 指针几何放在本地 +Z：上方 add_box 的尺寸轴为 Z；把网格平移到原点起点。
for v in needle.data.vertices:
    v.co.z += .020
needle.data.update()

# 探测器
det_x = .325
add_cylinder("DetectorBody", .018, .026, (det_x, DECK_Y, BEAM_Z), "Brass", pol, "光电探测器",
             vertices=56, axis="X", bevel=.001)
add_cylinder("DetectorLens", .011, .002, (det_x - .014, DECK_Y, BEAM_Z), "Polaroid", pol, "探测器入光窗",
             vertices=48, axis="X", bevel=.0004)
add_box("DetectorPost", (.012, .012, .035), (det_x, DECK_Y, DECK_Z + .0175), "Brass", pol,
        "探测器支座", bevel=.0012)
saddle("AnalyzerSaddle", ana_x, DECK_Y, DECK_Z, BEAM_Z - .044, .036, .030, "检偏镜托座")

# ──────────────────────────────────────────────────────────────
# 4　左右对映的 α-石英晶簇与酒石酸样品
# ──────────────────────────────────────────────────────────────

def crystal_mesh_data(length, radius, sides=6, taper=.94, apex_offset=.12, seed=0, skew=0.0):
    """底面 z=0 的晶柱 + 偏斜的菱面端。返回 (verts, faces)。"""
    body_h = length * .70
    verts, faces = [], []
    for ring in range(2):
        z = 0.0 if ring == 0 else body_h
        rr = radius * (1.0 if ring == 0 else taper)
        for i in range(sides):
            a = 2 * pi * i / sides + (0.0 if sides != 3 else .3)
            verts.append((rr * cos(a), rr * sin(a) * (1 + skew * (ring - .5)), z))
    # 顶端斜切：六条顶棱以不同高度连向偏置顶点，形成镜像可辨的手性端面。
    ax = apex_offset * radius * .9
    ay = apex_offset * radius * .35
    apex_index = len(verts)
    verts.append((ax, ay, length))
    for i in range(sides):
        a0 = i
        b0 = (i + 1) % sides
        faces.append((a0, b0, sides + b0, sides + a0))
        faces.append((sides + a0, sides + b0, apex_index))
    faces.append(tuple(range(sides - 1, -1, -1)))
    return verts, faces


def rotate_z(v, q):
    return q @ v


def transform_mesh(verts, faces, loc=(0, 0, 0), quat=None, scale=None):
    out = []
    for v in verts:
        p = Vector(v)
        if scale is not None:
            p = Vector((p.x * scale[0], p.y * scale[1], p.z * scale[2]))
        if quat is not None:
            p = quat @ p
        p = p + Vector(loc)
        out.append(tuple(p))
    return out, list(faces)


def quartz_cluster(name, world_base, mirrored=False):
    from mathutils import Quaternion
    # (dx,dy, tilt_deg, azim_deg, length, radius, twist_deg)
    seeds = [
        (.000, .000, 3, 0, .128, .0150, 8),
        (.018, .006, 17, 18, .094, .0120, 31),
        (-.019, .010, 15, 112, .086, .0112, 57),
        (-.007, -.018, 22, 248, .076, .0100, 12),
        (.021, -.015, 25, 308, .066, .0096, 75),
        (-.027, -.007, 28, 192, .055, .0085, 44),
        (.004, .022, 30, 72, .058, .0088, 23),
        (.031, .008, 34, 352, .047, .0078, 61),
        (-.012, .027, 18, 132, .070, .0090, 37),
        (.009, -.030, 36, 285, .039, .0070, 16),
        (-.033, .019, 34, 160, .045, .0072, 68),
    ]
    verts, faces = [], []
    for i, (dx, dy, tilt, az, L, rad, twist) in enumerate(seeds):
        if mirrored:
            dx = -dx
            az = 180 - az
            twist = -twist
        tilt_r, az_r = radians(tilt), radians(az)
        direction = Vector((sin(tilt_r) * cos(az_r), sin(tilt_r) * sin(az_r), cos(tilt_r)))
        q = Vector((0, 0, 1)).rotation_difference(direction) @ Quaternion((0, 0, 1), radians(twist))
        cv, cf = crystal_mesh_data(L, rad, 6, taper=.93, apex_offset=.17 if not mirrored else -.17,
                                   seed=i, skew=.03)
        cv, _ = transform_mesh(cv, cf, (dx, dy, 0.0), q)
        off = len(verts)
        verts.extend(cv)
        faces.extend([tuple(off + j for j in f) for f in cf])
    return make_obj(name, verts, faces, "Quartz", groups["QuartzR" if mirrored else "QuartzL"],
                    "右旋 α-石英晶簇" if mirrored else "左旋 α-石英晶簇",
                    smooth=False, location=None)


# Group empties for the two enantiomorphic crystal clusters.
qL = group("QuartzL", "左旋 α-石英 · 对映晶簇")
qR = group("QuartzR", "右旋 α-石英 · 对映晶簇")
qL_ob = quartz_cluster("QuartzL_Crystals", (stage_x[0], DECK_Y, STAGE_TOP), mirrored=False)
qL_ob.location = (stage_x[0], DECK_Y, STAGE_TOP)
qL_ob.data.update()
qR_ob = quartz_cluster("QuartzR_Crystals", (stage_x[1], DECK_Y, STAGE_TOP), mirrored=True)
qR_ob.location = (stage_x[1], DECK_Y, STAGE_TOP)
qR_ob.data.update()
# 细倒角让晶面在 4K 下仍能读到高光。使用修改器后重新计算 AO。
for ob in (qL_ob, qR_ob):
    mod = ob.modifiers.new("crystal-bevel", "BEVEL")
    mod.width = .00055; mod.segments = 2; mod.limit_method = "ANGLE"; mod.angle_limit = radians(24)
    bpy.context.view_layer.objects.active = ob
    for o in scene.objects: o.select_set(False)
    ob.select_set(True)
    bpy.ops.object.modifier_apply(modifier=mod.name)
    for p in ob.data.polygons: p.use_smooth = True
    try: ob.data.set_sharp_from_angle(angle=radians(26))
    except Exception: pass

# 酒石酸样品：前景玻璃皿与斜方晶簇
tar = group("TartrateSpecimen", "L-(+)-酒石酸晶簇 · 旋光样品")
TC = (.155, -.155)
glass = lathe("WatchGlass", catmull([(.072, .0000), (.075, .0028), (.071, .0052), (.060, .0057), (.0008, .0050)], 3),
              96, "Glass", tar, "硼硅玻璃表面皿", center=TC, caps=(True, True), smooth=True, uv="box")
# 合并酒石酸晶体为一个网格对象，避免对象碎片化。
tv, tf = [], []
for i, (dx, dy, tilt, az, L, rad, tw) in enumerate([
    (.0, .0, 38, 24, .046, .011, 18), (.022, -.008, 62, 132, .035, .009, 52),
    (-.018, .014, 55, 256, .039, .010, 77), (.005, .026, 70, 310, .030, .008, 31),
    (-.026, -.016, 72, 198, .028, .0075, 64), (.030, .020, 48, 64, .032, .008, 9),
    (-.004, -.028, 76, 278, .025, .007, 43),
]):
    direction = Vector((sin(radians(tilt)) * cos(radians(az)), sin(radians(tilt)) * sin(radians(az)), cos(radians(tilt))))
    q = Vector((0, 0, 1)).rotation_difference(direction) @ __import__("mathutils").Quaternion((0, 0, 1), radians(tw))
    cv, cf = crystal_mesh_data(L, rad, 5, taper=.86, apex_offset=.22 * (1 if i % 2 else -1), skew=.14)
    cv, _ = transform_mesh(cv, cf, (TC[0] + dx, TC[1] + dy, .0088), q)
    off = len(tv); tv.extend(cv); tf.extend([tuple(off + j for j in f) for f in cf])
tart = make_obj("TartrateCrystals", tv, tf, "Tartrate", tar, "L-(+)-酒石酸晶簇",
                smooth=False)
mod = tart.modifiers.new("crystal-bevel", "BEVEL")
mod.width = .00045; mod.segments = 2; mod.limit_method = "ANGLE"; mod.angle_limit = radians(25)
bpy.context.view_layer.objects.active = tart
for o in scene.objects: o.select_set(False)
tart.select_set(True)
bpy.ops.object.modifier_apply(modifier=mod.name)
for p in tart.data.polygons: p.use_smooth = True
try: tart.data.set_sharp_from_angle(angle=radians(26))
except Exception: pass

# 合并刻度与脚垫：保持同名分组语义，同时把真实绘制调用从 111 降到约 45。
join_named([f"BenchFoot{i}" for i in range(1, 5)], "BenchFeet", "四足 · 深色金属支座")
join_named([f"BenchPad{i}" for i in range(1, 5)], "BenchPads", "四足 · 黄铜脚垫")
join_named([f"RailTick{i:02d}" for i in range(1, 30)], "BenchScale", "光具座刻度尺")
join_named([f"AnalyzerTick{i:02d}" for i in range(36)], "AnalyzerScale", "检偏刻度盘 · 36 分度")
bpy.context.view_layer.update()

# ──────────────────────────────────────────────────────────────
# 5　名义尺寸与零浮空检查
# ──────────────────────────────────────────────────────────────
def world_bounds():
    lo = Vector((1e9, 1e9, 1e9)); hi = Vector((-1e9, -1e9, -1e9))
    for obj in mesh_objects:
        for v in obj.data.vertices:
            p = obj.matrix_world @ v.co
            for k in range(3):
                lo[k] = min(lo[k], p[k]); hi[k] = max(hi[k], p[k])
    return lo, hi

lo, hi = world_bounds()
assert abs(hi.z - .3488) < .02, hi.z
# 除岩台本身外，最低点不得高于台面（零浮空）；所有物件亦不得落入台内超过 2 mm。
mins = {o.name: min((o.matrix_world @ v.co).z for v in o.data.vertices) for o in mesh_objects if o is not table}
stand = min(mins.values())
print("LOWEST", sorted(mins.items(), key=lambda kv: kv[1])[:8], flush=True)
assert stand >= -.002, stand
# 接地件（脚垫/圈足/玻璃皿）应低于 0.012 m。
touching = [obj.name for obj in mesh_objects if min((obj.matrix_world @ v.co).z for v in obj.data.vertices) < .008]
assert {"VaseFoot", "WatchGlass"} <= set(touching), touching

# ──────────────────────────────────────────────────────────────
# 6　装配态顶点 AO（10 条余弦加权射线，最大 70 mm）
# ──────────────────────────────────────────────────────────────
allv, allf = [], []
for obj in mesh_objects:
    off = len(allv)
    allv.extend(obj.matrix_world @ v.co for v in obj.data.vertices)
    allf.extend(tuple(off + i for i in p.vertices) for p in obj.data.polygons)
tree = BVHTree.FromPolygons(allv, allf, all_triangles=False)
DIRS = []
for i in range(10):
    u = (i + .5) / 10
    a = i * pi * (3 - sqrt(5))
    DIRS.append(Vector((sqrt(u) * cos(a), sqrt(u) * sin(a), sqrt(1 - u))))
MAXD = .070
ao_bytes = bytearray()
ao_layout = []
print(f"BVH: {len(allv)} vertices / {len(allf)} polygons", flush=True)
for obj in mesh_objects:
    mesh = obj.data
    if "uv_layers" not in mesh or not mesh.uv_layers:
        box_uv(obj)
    ao_layout.append(dict(name=obj.name, start=len(ao_bytes), count=len(mesh.vertices)))
    col = mesh.color_attributes.get("Occlusion") or mesh.color_attributes.new(name="Occlusion",
                                                                                 type="FLOAT_COLOR", domain="POINT")
    mesh.color_attributes.active_color = col
    rot = obj.matrix_world.to_3x3()
    for v in mesh.vertices:
        no = (rot @ v.normal).normalized()
        p = obj.matrix_world @ v.co + no * .00016
        spin = Vector((0, 0, 1)).rotation_difference(no)
        loss = 0.0
        for d in DIRS:
            hit = tree.ray_cast(p, spin @ d, MAXD)[3]
            if hit is not None:
                loss += 1 - hit / MAXD
        val = round(255 * max(.20, 1 - .82 * loss / len(DIRS)))
        ao_bytes.append(val)
        col.data[v.index].color = (val / 255, val / 255, val / 255, 1.0)
    mesh.update()
    print("AO", obj.name, len(mesh.vertices), len(mesh.polygons), flush=True)
(OUT / "vertex-ao.bin").write_bytes(ao_bytes)

# ──────────────────────────────────────────────────────────────
# 7　Blender 工程中的可见材质（GLB 只携带几何 + AO + 占位材质）
# ──────────────────────────────────────────────────────────────
def attach_texture_material(mat, base, rough_value, metal_value, coat_value=0.0):
    nt = mat.node_tree; nodes = nt.nodes; links = nt.links
    bsdf = nodes.get("Principled BSDF")
    # 清理旧的图像节点
    for n in list(nodes):
        if n.type in {"TEX_IMAGE", "NORMAL_MAP", "SEPARATE_COLOR", "MIX_RGB", "VERTEX_COLOR", "MATH"}:
            nodes.remove(n)
    def image(name, srgb_color):
        img = bpy.data.images.load(str(TEX / name), check_existing=True)
        img.colorspace_settings.name = "sRGB" if srgb_color else "Non-Color"
        return img
    color = nodes.new("ShaderNodeTexImage"); color.image = image(base + "-color.webp", True)
    vc = nodes.new("ShaderNodeVertexColor"); vc.layer_name = "Occlusion"
    mix = nodes.new("ShaderNodeMixRGB"); mix.blend_type = "MULTIPLY"; mix.inputs[0].default_value = 1.0
    links.new(color.outputs["Color"], mix.inputs[1]); links.new(vc.outputs["Color"], mix.inputs[2])
    links.new(mix.outputs[0], bsdf.inputs["Base Color"])
    normal = nodes.new("ShaderNodeTexImage"); normal.image = image(base + "-normal.webp", False)
    nm = nodes.new("ShaderNodeNormalMap")
    links.new(normal.outputs["Color"], nm.inputs["Color"]); links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    surface = nodes.new("ShaderNodeTexImage"); surface.image = image(base + "-surface.webp", False)
    sep = nodes.new("ShaderNodeSeparateColor"); links.new(surface.outputs["Color"], sep.inputs["Color"])
    rm = nodes.new("ShaderNodeMath"); rm.operation = "MULTIPLY"; rm.inputs[1].default_value = rough_value
    links.new(sep.outputs["Green"], rm.inputs[0]); links.new(rm.outputs[0], bsdf.inputs["Roughness"])
    mm = nodes.new("ShaderNodeMath"); mm.operation = "MULTIPLY"; mm.inputs[1].default_value = metal_value
    links.new(sep.outputs["Blue"], mm.inputs[0]); links.new(mm.outputs[0], bsdf.inputs["Metallic"])
    if coat_value:
        try:
            bsdf.inputs["Coat Weight"].default_value = coat_value
            bsdf.inputs["Coat Roughness"].default_value = .055
            if (TEX / (base + "-coat-normal.webp")).exists():
                cn = nodes.new("ShaderNodeTexImage"); cn.image = image(base + "-coat-normal.webp", False)
                cnm = nodes.new("ShaderNodeNormalMap")
                links.new(cn.outputs["Color"], cnm.inputs["Color"])
                if "Coat Normal" in bsdf.inputs:
                    links.new(cnm.outputs["Normal"], bsdf.inputs["Coat Normal"])
        except Exception:
            pass


attach_texture_material(MAT["Celadon"], "celadon", .14, 0.0, coat_value=.94)
attach_texture_material(MAT["Basalt"], "basalt", .85, .02)
attach_texture_material(MAT["Brass"], "brass", .26, .88, coat_value=.16)
attach_texture_material(MAT["Quartz"], "quartz", .07, 0.0)
attach_texture_material(MAT["Tartrate"], "quartz", .10, 0.0)
attach_texture_material(MAT["Stoneware"], "stoneware", .68, 0.0)
# 世界底色
world = bpy.data.worlds.new("B01_World")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (.008, .011, .013, 1)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = .35

# ──────────────────────────────────────────────────────────────
# 8　保存 .blend 与导出 Draco GLB
# ──────────────────────────────────────────────────────────────
blend_path = opt.save if opt.save is not None else OUT / "chiral_celadon.blend"
bpy.ops.wm.save_as_mainfile(filepath=str(blend_path.resolve()))
# 打包图像，使 .blend 可直接打开；GLB 仍只导出占位材质与几何，贴图由网页按 manifest 加载。
try:
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_mainfile()
except Exception as e:
    print("pack images skipped:", e)

# 为 GLB 切线空间烘焙统一三角化；可编辑 .blend 已在上一步保留四边面。
for obj in mesh_objects:
    mod = obj.modifiers.new("export-triangulate", "TRIANGULATE")
    mod.quad_method = "BEAUTY"; mod.ngon_method = "BEAUTY"
    bpy.context.view_layer.objects.active = obj
    for o in scene.objects: o.select_set(False)
    obj.select_set(True)
    bpy.ops.object.modifier_apply(modifier=mod.name)
bpy.context.view_layer.update()

glb = OUT / "chiral_celadon.glb"
kwargs = dict(filepath=str(glb), export_format="GLB", export_yup=True, export_tangents=True,
              export_animations=False, export_extras=True, export_cameras=False, export_lights=False,
              export_apply=True, export_materials="EXPORT", export_image_format="NONE",
              export_vertex_color="ACTIVE", export_all_vertex_colors=True,
              export_active_vertex_color_when_no_material=True)
props = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
if not opt.no_draco and "export_draco_mesh_compression_enable" in props:
    kwargs.update(export_draco_mesh_compression_enable=True,
                  export_draco_mesh_compression_level=6,
                  export_draco_position_quantization=15,
                  export_draco_normal_quantization=12,
                  export_draco_texcoord_quantization=13,
                  export_draco_color_quantization=8)
bpy.ops.export_scene.gltf(**kwargs)

# ──────────────────────────────────────────────────────────────
# 9　读取 GLB 复核三角形/色彩通道并写 manifest
# ──────────────────────────────────────────────────────────────
raw = glb.read_bytes()
magic, ver, total = struct.unpack_from("<4sII", raw, 0)
assert magic == b"glTF" and ver == 2
jlen, jtype = struct.unpack_from("<II", raw, 12)
assert jtype == 0x4E4F534A
g = json.loads(raw[20:20 + jlen].decode("utf-8"))
triangles = 0
prims = 0
for m in g["meshes"]:
    for p in m["primitives"]:
        prims += 1
        triangles += g["accessors"][p["indices"]]["count"] // 3
        assert "COLOR_0" in p["attributes"], "缺少顶点 AO: " + m["name"]
assert len(g.get("images", [])) == 0, "GLB 不应内嵌贴图"
names_present = {n.get("name") for n in g["nodes"]}
for required in ["B01", "CeladonVase", "VaseBody", "QuartzL", "QuartzR", "Polarimeter",
                 "AnalyzerNeedle", "Collimator", "LampEmitter", "BasaltAltar", "TartrateCrystals"]:
    assert required in names_present, "GLB 缺少节点 " + required

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

files = []
for rel in ["chiral_celadon.glb", "vertex-ao.bin"] + sorted("textures/" + p.name for p in TEX.glob("*.webp")) + ["textures/crackle-topology.json"]:
    p = OUT / rel
    files.append(dict(path=rel, bytes=p.stat().st_size, sha256=digest(p)))
manifest = dict(
    scene="B01", authoring="Blender 4.5.3 LTS", unit="m", up="Y", seed=SEED,
    triangles=triangles, vertices=len(allv), primitives=prims, draco=not opt.no_draco,
    ao=f"10 cosine-weighted rays per vertex, max 70 mm, linear COLOR_0; raw stream {len(ao_bytes)} bytes",
    aoOrder=ao_layout,
    boundsRuntimeYUp=dict(x=[round(lo.x, 4), round(hi.x, 4)], y=[round(lo.z, 4), round(hi.z, 4)],
                          z=[round(-hi.y, 4), round(-lo.y, 4)]),
    supports=["CeladonVase", "QuartzL", "QuartzR", "TartrateSpecimen", "Polarimeter", "Altar"],
    notes="程序化课程再设计，不是馆藏文物测绘；材质参数为设计值。",
    files=files,
)
(OUT / "asset-manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print("wrote", glb.name, glb.stat().st_size, "bytes;", triangles, "triangles;", len(files), "assets", flush=True)
print("bounds (Blender Z up):", lo, hi, flush=True)
