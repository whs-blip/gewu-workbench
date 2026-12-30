"""B-01 · 手性晶格与宋瓷冰裂 — 同源 PBR 贴图生成器

运行：python3 textures.py
依赖：NumPy、SciPy、支持 WebP 的 Pillow。所有图案由固定种子程序生成，
不依赖照片、扫描贴图或任何在线资源。材质数值用于课程视觉设计，
不是馆藏文物的材料实测。通道约定与底座一致：color 为 sRGB；
normal / coat-normal 为切线空间法线；surface 的 R=AO、G=粗糙度系数、
B=金属度系数（运行时再由材质参数相乘）。
"""
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi
from scipy.spatial import cKDTree, Voronoi
from PIL import Image

OUT = Path(__file__).resolve().parent / "textures"
OUT.mkdir(exist_ok=True)
F = np.float32
SEED = 20210410
rng_global = np.random.default_rng(SEED)


def grain(width, height=None, seed=None):
    """周期边界的小网格噪声，双三次升采样到当前纹理尺寸。"""
    h = width if height is None else height
    rng = np.random.default_rng(SEED + (seed if seed is not None else rng_global.integers(1 << 30)))
    tile = rng.standard_normal((h, width), dtype=F)
    if (h, width) != (size, size):
        tile = ndi.zoom(tile, (size / h, size / width), order=3, mode="grid-wrap", grid_mode=True)
    return tile / tile.std()


def warped_coords(seed):
    wx = .0042 * grain(15, seed=seed) + .0012 * grain(47, seed=seed + 1) + .0003 * grain(170, seed=seed + 2)
    wy = .0048 * grain(14, seed=seed + 3) + .0013 * grain(43, seed=seed + 4) + .00028 * grain(160, seed=seed + 5)
    return ((x + wx) % 1).astype(F), ((y + wy) % 1).astype(F)


def crack_network(density, xx, yy, seed, width_px=1.6):
    """周期 Voronoi 边界的距离差；返回细而连续的应力开片遮罩。"""
    pts = np.random.default_rng(seed).random((density, 2)).astype(F)
    tree = cKDTree(pts, boxsize=1)
    diff = np.empty((size, size), dtype=F)
    for i in range(0, size, 128):
        q = np.stack([xx[i:i + 128].ravel(), yy[i:i + 128].ravel()], axis=1)
        d, _ = tree.query(q, k=2, workers=2)
        diff[i:i + 128] = (d[:, 1] - d[:, 0]).reshape(-1, size) * size
    return np.exp(-(diff ** 2) / (2 * width_px ** 2)).astype(F)


def crack_variation():
    return np.clip(.82 + .18 * grain(9, seed=7001), .45, 1.05).astype(F)


def save(name, albedo, rough, height, scale, metal=0.0, coat_height=None, coat_scale=.3):
    def write(kind, channels, quality):
        maps = np.stack(np.broadcast_arrays(*channels), axis=2)
        pixels = np.clip(maps * 255 + .5, 0, 255).astype(np.uint8)
        Image.fromarray(pixels).save(OUT / f"{name}-{kind}.webp", quality=quality, method=5)
    albedo = albedo if isinstance(albedo, (list, tuple)) else [albedo] * 3
    write("color", albedo, 93)
    # R=AO（运行时如启用 aoMap），G=粗糙度系数，B=金属度系数。
    write("surface", [np.ones_like(rough), rough, metal], 88)
    dx = (np.roll(height, 1, 1) - np.roll(height, -1, 1)) * scale
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * scale
    norm = .5 / np.sqrt(1 + dx ** 2 + dy ** 2)
    write("normal", [.5 + dx * norm, .5 + dy * norm, .5 + norm], 94)
    if coat_height is not None:
        cdx = (np.roll(coat_height, 1, 1) - np.roll(coat_height, -1, 1)) * coat_scale
        cdy = (np.roll(coat_height, -1, 0) - np.roll(coat_height, 1, 0)) * coat_scale
        cn = .5 / np.sqrt(1 + cdx ** 2 + cdy ** 2)
        write("coat-normal", [.5 + cdx * cn, .5 + cdy * cn, .5 + cn], 94)


# ──────────────────────────────────────────────────────────────
# 1　天青厚釉：两层冰裂、微孔与窑变云气（2048²）
# ──────────────────────────────────────────────────────────────
size = 2048
y, x = np.mgrid[:size, :size].astype(F) / size
xx, yy = warped_coords(1101)
coarse = crack_network(74, xx, yy, 1111, 2.8) * crack_variation()
fine = crack_network(238, xx, yy, 1123, 1.6)
ultra = crack_network(620, xx, yy, 1139, 1.0)
network = np.clip(coarse + .62 * fine * (0.55 + .45 * np.clip(grain(8, seed=1201) * .5 + .5, 0, 1))
                  + .24 * ultra, 0, 1.15)
cloud = grain(9, seed=1301) * .021 + grain(31, seed=1302) * .012 + grain(90, seed=1303) * .006
rings = grain(4, 170, seed=1304)
speck = ndi.gaussian_filter(np.maximum(0, grain(size, seed=1305) - 2.25), .55)
ice = .672 + cloud + .0024 * rings - .014 * speck
# 天青的 R 低、G 高、B 居中；开片处压暗并略微偏灰绿。
albedo = [ice - .098 + .012 * cloud - .150 * network,
          ice + .004 * cloud - .112 * network,
          ice - .034 + .008 * cloud - .128 * network]
rough = .855 + .040 * cloud + .135 * network + .035 * speck
height = -.110 * network + .032 * grain(26, seed=1306) + .0022 * grain(size, seed=1307) + .005 * rings
# 清漆层法线只保留釉面波纹和较浅的开片，避免把釉下裂纹误读成表面裂缝。
coat = -.030 * network + .0055 * grain(44, seed=1308) + .0012 * grain(size, seed=1309)
save("celadon", albedo, rough, height, 1.05, 0.0, coat, .45)

# ──────────────────────────────────────────────────────────────
# 2　多孔玄武岩台（2048²）
# ──────────────────────────────────────────────────────────────
size = 2048
y, x = np.mgrid[:size, :size].astype(F) / size
xx, yy = warped_coords(2101)
rough_low = grain(10, seed=2102) * .5 + grain(30, seed=2103) * .3 + grain(86, seed=2104) * .2
granite = grain(size, seed=2105)
# 大小两级气孔；用腐蚀抑制均匀噪点，只留下成簇的孔隙。
pores = np.maximum(0, grain(280, seed=2106) - 1.52) * .72
pores += np.maximum(0, grain(74, seed=2107) - 1.95) * .43
pores = ndi.gaussian_filter(pores, .7)
vein = grain(7, seed=2108) + .3 * grain(23, seed=2109)
basalt = .148 + .041 * rough_low + .020 * granite - .12 * pores + .021 * np.exp(-vein ** 2 * 150)
albedo = [basalt * .98 + .005 * rough_low, basalt, basalt * 1.045]
rough = .892 + .028 * granite + .080 * pores + .022 * rough_low
height = -.115 * pores + .020 * granite + .021 * vein + .016 * rough_low
save("basalt", albedo, rough, height, .78, .0)

# ──────────────────────────────────────────────────────────────
# 3　手工锤纹旧黄铜（1024²）
# ──────────────────────────────────────────────────────────────
size = 1024
y, x = np.mgrid[:size, :size].astype(F) / size
# 锤击凹坑：以随机冲击点最近距离形成柔和凹面，再叠加拉丝与氧化斑。
points = np.random.default_rng(3101).random((118, 2)).astype(F)
tree = cKDTree(points, boxsize=1)
dents = np.empty((size, size), dtype=F)
for i in range(0, size, 128):
    q = np.stack([x[i:i + 128].ravel(), y[i:i + 128].ravel()], axis=1)
    d, idx = tree.query(q, k=1, workers=2)
    dd, ii = d.reshape(-1, size), idx.reshape(-1, size)
    radius = .022 + .018 * np.sin(ii.astype(F) * 12.9898) ** 2
    dents[i:i + 128] = np.exp(-(dd / radius) ** 2)
dents = ndi.gaussian_filter(dents, .8)
brush = grain(200, size, seed=3102)
haze = grain(11, seed=3103) * .55 + grain(31, seed=3104) * .34 + grain(91, seed=3105) * .11
patina = np.clip(haze - .86, 0, .65) + .42 * (1 - dents)
patina = np.clip(patina, 0, 1)
scratches = np.maximum(0, grain(165, size, seed=3106) - 1.6) * .4
hammer = dents * .62 + grain(26, seed=3107) * .018
tone = 1 + .055 * haze + .040 * brush - .17 * patina - .035 * scratches
albedo = [.718 * tone - .010 * patina, .545 * tone - .020 * patina, .330 * tone - .030 * patina]
rough = .888 + .035 * brush + .085 * patina + .025 * scratches
height = -hammer * .072 + .004 * brush + .007 * grain(22, seed=3108)
save("brass", albedo, rough, height, .72, .985)

# ──────────────────────────────────────────────────────────────
# 4　石英 / 酒石酸无色晶体（1024²）
# ──────────────────────────────────────────────────────────────
size = 1024
y, x = np.mgrid[:size, :size].astype(F) / size
cloud = grain(9, seed=4101) * .5 + grain(27, seed=4102) * .3 + grain(76, seed=4103) * .2
growth = grain(8, 96, seed=4104)
veil = np.exp(-((grain(13, seed=4105) + .28 * grain(44, seed=4106)) ** 2) * 90)
quartz = .965 + .012 * cloud + .006 * growth - .018 * veil
albedo = [quartz - .012, quartz - .002, quartz + .003]
rough = .880 + .035 * cloud + .050 * veil + .02 * np.abs(growth)
height = .012 * cloud + .0022 * growth - .007 * veil + .0009 * grain(size, seed=4107)
save("quartz", albedo, rough, height, .58, .0)

# ──────────────────────────────────────────────────────────────
# 5　汝窑灰胎露足（1024²）
# ──────────────────────────────────────────────────────────────
size = 1024
y, x = np.mgrid[:size, :size].astype(F) / size
grit = grain(230, seed=5101)
body = grain(16, seed=5102) * .5 + grain(48, seed=5103) * .3 + grain(130, seed=5104) * .2
iron = np.maximum(0, grain(60, seed=5105) - 1.8)
clay = .365 + .050 * body + .017 * grit - .085 * iron
albedo = [clay + .022, clay + .006, clay - .028]
rough = .845 + .055 * body + .07 * grit + .08 * iron
height = .018 * body + .010 * grit + .020 * np.exp(-(grain(9, seed=5106) ** 2) * 70)
save("stoneware", albedo, rough, height, .72, .0)

# ──────────────────────────────────────────────────────────────
# 6　冰裂拓扑：沿周期 Voronoi 棱线导出 UV 线段，供溶解态的应力骨架叠加层使用
# ──────────────────────────────────────────────────────────────
import json
from scipy.spatial import Voronoi

def _clip(a, b):
    x0, y0 = a; x1, y1 = b
    dx, dy = x1 - x0, y1 - y0
    t0, t1 = 0.0, 1.0
    for p, q in ((-dx, x0), (dx, 1 - x0), (-dy, y0), (dy, 1 - y0)):
        if abs(p) < 1e-12:
            if q < 0: return None
        else:
            r = q / p
            if p < 0:
                t0 = max(t0, r)
            else:
                t1 = min(t1, r)
    if t0 >= t1 - 1e-6:
        return None
    return ((x0 + t0 * dx, y0 + t0 * dy), (x0 + t1 * dx, y0 + t1 * dy))


def crackle_segments(n=74, seed=1111):
    pts = np.random.default_rng(seed).random((n, 2))
    tiled = np.vstack([pts + [i, j] for i in (-1, 0, 1) for j in (-1, 0, 1)])
    vor = Voronoi(tiled)
    segments, seen = [], set()
    for (a, b) in vor.ridge_vertices:
        if a < 0 or b < 0:
            continue
        clipped = _clip(vor.vertices[a], vor.vertices[b])
        if clipped is None:
            continue
        (x0, y0), (x1, y1) = clipped
        if (x0 - x1) ** 2 + (y0 - y1) ** 2 < 1e-8:
            continue
        key = tuple(sorted(((round(x0, 4), round(y0, 4)), (round(x1, 4), round(y1, 4)))))
        if key in seen:
            continue
        seen.add(key)
        segments.append([round(x0, 5), round(y0, 5), round(x1, 5), round(y1, 5)])
    return segments


segments = crackle_segments(74, 1111)
(OUT / "crackle-topology.json").write_text(json.dumps(dict(
    caseId="B-01", seed=20210410, density=74, segments=segments,
    note="周期 Voronoi 棱线，用于溶解态的釉面应力骨架叠加层；不是实测裂纹路径。"
), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
print("crackle segments", len(segments))

print("B-01 textures written to", OUT)
