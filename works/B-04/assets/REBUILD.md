# 百窗复廊 · 建筑重建与构件核对

浏览器可以直接读取随包模型。下述命令供教材编者在副本中重做资产，从总工程的 `works/B-04/assets/` 目录执行。重建会覆盖同名文件，请先保留原稿。

## 同一套几何怎样进入两种工具

视口采用米和 Y 轴向上，复廊沿 X 延伸，窗墙穿过 z = 0，正面为 z 正方向。Three.js 的 (x, y, z) 对应 Blender 的 (x, −z, y)。离线脚本对顶点和法线作相同轴变换，对局部、世界及实例矩阵作基变换 C M C⁻¹。

| 部位 | 数据与复核方法 |
|---|---|
| 廊身 | 建筑控制尺寸为 14.4 m × 5.2 m × 4.8 m。廊地 y = 0，基底至约 −0.82 m，脊顶至约 3.98 m。后侧花床点石比台基边线最多伸出约 44 mm，竹梢随叶片姿态局部伸出建筑控制范围。 |
| Foundation | 人字纹青砖用二比一长方砖成对铺装，按步道边界裁切，沿正面降为青石阶。截面包括青砖垫层、灰白三合土、块石条基。 |
| WindowWall | 粉墙厚 240 mm，窗洞 980 mm 见方。12 个洞心高度均为 1.43 m，横向间距 1.12 m。两端有单砖、双砖交替的断面。 |
| Tracery | `../src/tracery.js` 和 SVG 出口共用 `../src/patterns.js` 的闭合环。框、压线、透雕与抹灰各合并为一份网格。引擎根据镜头和太阳坐标计算阴影。 |
| Portico | 柱脚、袖托、短撑、梁檩、檐口、脊饰与铜铃见 `../src/hall-form.js`。屋面保留正坡与脊后压边，便于午后光线从剖切侧穿过窗洞。 |
| 构件布阵 | `../src/parts.js` 生成八组母件、矩阵与逐件色差。Blender 在 `Master_*` 保存母件，在 `Layout_*` 的顶点上保存 HallRotation、HallScale、HallTint，以 Geometry Nodes 的 Instance on Points 组装。选择 Layout 节点即可检查布阵与属性。 |

默认布阵包括筒瓦 6,072、板瓦 6,072、瓦当 132、木椽 96、墙砖 580、竹节 455、竹枝 945 和竹叶 24,000。实际数量由脚本生成后写入 `asset-manifest.json` 的 defaultInstances。每次调整密度，浏览器会重算该组数量。GLB 保存固定部分的 15 份网格，动态母件由浏览器单独挂接。单独查看 GLB 仅显示固定结构，在 Blender 打开原档可查看全构件。Blender 以静止布阵、程序化叶片裁切和本地灯光供复核，实时风动、墙面风化增量、扫描层与读数由工作台生成。

## 颜色、表面与短程遮蔽

`textures.py` 从固定种子 2404 制作 5 组 768 × 768 无缝 WebP。blue 对应青砖与黛瓦，lime 对应石灰抹面，oak 对应木作，stone 对应灰石，earth 对应夯土。颜色图按 sRGB 读取，法线和表面图按线性数据读取。表面图的 G 与 B 分别乘入材质粗糙度和金属度。Blender 原档已打包贴图，GLB 以 EXT_texture_webp 内嵌贴图，程序分支直接加载本地文件。

`geometry.mjs` 与 `resolver.mjs` 从总工程导入 Three.js 并提取场景节点、局部轴、顶点和材料。Blender 在固定建筑的世界空间构建三角形 BVH。每顶点沿法线偏移 0.46 mm 后，取 12 条余弦分布的半球射线，记录 0.23 m 半径内的距离衰减。遮蔽值以线性 u8 写入 `vertex-ao.bin`，按原始顶点顺序每点 1 字节。各网格偏移、顶点与面数见清单 meshes。原档 BakedShade 和 GLB 的 COLOR_0 已乘过遮蔽值。Draco 会调整顶点顺序，运行时只对 `?asset=procedural` 的原序网格使用二进制缓存。

## 重新生成

制作环境为 Blender 4.3.2、Node.js 24 和带 NumPy、SciPy、Pillow 的 Python 3。常规重建无需重新求解花纹。重做花纹时才需 `patterns.py`、Python 3 和系统 GEOS C 库，按该文件说明先更新 `../src/pattern-data.js`。

```sh
python3 textures.py
blender --background --factory-startup --python-exit-code 1 --python build_assets.py
```

Blender 若提供可用的 Draco 编码库，可以直接压缩。制作环境的系统版 Blender 不含该动态库，因此本版使用独立的 glTF Transform 和 Draco 编码器。已备好离线依赖时，将 `CORRIDOR_COMPRESSOR` 指向工具目录内的 `compress.mjs`。需要初次准备工具的工作站可按以下步骤安装。制作工具不由浏览器调用。

```sh
tools="$(mktemp -d)"
cp compress.mjs "$tools/"
npm install --prefix "$tools" @gltf-transform/core@4.3.0 @gltf-transform/extensions@4.3.0 @gltf-transform/functions@4.3.0 draco3dgltf@1.5.7
CORRIDOR_COMPRESSOR="$tools/compress.mjs" blender --background --factory-startup --python-exit-code 1 --python build_assets.py
node "$tools/compress.mjs" lattice_corridor.glb
```

`compress.mjs` 对未压缩文件原位编码，遇到现成压缩流时直接执行解码检查，逐网格核对索引及属性。仅使用 `-- --no-draco` 可生成未压缩的诊断副本。给 Blender 命令追加 `-- --renders /可写目录` 将额外渲染总览、立面、俯视与漏窗近景。书用清样由浏览器实机输出。

## 独立核对

```sh
python3 - <<'PY'
from pathlib import Path
import hashlib, json
m=json.loads(Path('asset-manifest.json').read_text())
assert m['draco']
assert m['vertices']==len(Path('vertex-ao.bin').read_bytes())
assert m['vertices']==sum(d['count'] for d in m['meshes'].values())
assert m['triangles']==sum(d['triangles'] for d in m['meshes'].values())
for row in m['files']:
    b=Path(row['path']).read_bytes()
    assert len(b)==row['bytes']
    assert hashlib.sha256(b).hexdigest()==row['sha256']
print(m['vertices'],m['triangles'],sum(m['defaultInstances'].values()))
PY
```

本次导出另以 Khronos glTF Validator 检查容器，报告见 `../evidence/gltf-validator.json`。验证器没有直接验证 Draco 载荷，因此另用 `compress.mjs` 真实解码。换工具版本后文件摘要可能改变。调整固定网格、窗纹或顶点顺序时重建 AO，并同步更新清单与证据。

用随包建模脚本和现有贴图在隔离副本中重建后，GLB 与顶点 AO 和本次成品逐字节相同，静态几何计数、材质与八组实例数也相同。Blender 原档二进制摘要会因存盘路径、工程状态等而变化，请在原档重开后核对层级、贴图和实例点。
