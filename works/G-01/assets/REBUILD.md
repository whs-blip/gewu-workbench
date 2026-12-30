# 日晷石苑 · 本地重建与资产复核

随章已有制作原档、压缩几何、贴图与环境遮蔽。浏览器直接使用这些资产，不调用 Blender 或安装工具。本页命令供教材编者在可写副本中重建，工作目录为总工程的 `works/G-01/assets/`。同名资产会被覆盖。

## 造型与尺寸

本章以米为单位。Three.js 的 (x, y, z) 对应 Blender 的 (x, −z, y)。脚本同时变换顶点坐标与局部矩阵，保留人物关节、铜镜面心、守卫转台和齿轮轴心。摄影机以垂直视角 26° 取景。主光太阳仰角 34°，颜色按 4500 K 目标设置，另设冷色天光与地底反弹光。

| 层 | 主要结构和可复核位置 |
|---|---|
| Cutaway | 12.6 × 12.2 m，地坪为 y = 0。基岩上依次为齿槽室、露出的赭黄赤褐层理与风化铺地。桥跨的碰撞尺寸取自 `src/layout.js`。 |
| SunHall | 半圆拱由 19 枚楔石构成，主拱内净宽约 2.6 m。石门随开度沿竖轴升起。石柱和阶梯厚度可在原档逐面检查。 |
| Gnomon | 三座镜子的转轴通过盘心。反射面法线取局部 +Z，金属度 0.92，粗糙度 0.14。日晷刻度按 96 等分制作，接收器与求解器共用目标坐标。 |
| Custodians | 两组兽形雕像分别有独立转轴和琥珀眼材质，检测扇区取自运行中的游戏状态。 |
| Drive | 正面可视的轮系齿数为 36、20、28，模数 0.052 m，节圆半径依次为 0.936、0.520、0.728 m，轴距 1.456、1.248 m。中轮反向并偏半齿。轮轴转角由游戏时钟驱动，曲柄半径 0.393 m，连杆长 1.100 m。连杆与滑块服从闭合几何约束。齿廓为展示用收尖齿，不能作为加工图。 |
| Desert | 两丛沙棘以静止坐标和固定时钟计算弯折，近根部权重为零。碎砂岩和苔块与植株分别成批。 |
| Pilgrim | 原创行者关节层级由 `src/walker.js` 生成。保留关节原点，浏览器按 `src/motion.js` 在本地驱动步态及腕下灯摆。 |

原档 `MirrorPool` 是 2.8 × 1.1 × 0.12 m 的水体检查件。它随 `.blend` 保存，浏览器改用独立反射通道。实时光束、沙流、薄尘、界面与标注在浏览器合成。原档的检查相机供建模复核使用，出版试片从实机视口获取。

## 图形生成与烘焙

`src/court-form.js` 使用种子 501，按相同参数生成运行时和离线网格。`geometry.mjs` 与 `resolver.mjs` 读取总工程 Three.js，提取节点层级、局部与世界矩阵、顶点、法线、色彩、UV 和索引。Blender 以世界空间合并的 BVH 检查遮蔽，每顶点沿法线偏移 0.46 mm，采样 12 条余弦加权射线，距离上限 0.23 m。`vertex-ao.bin` 按生成器的顶点顺序保存线性无符号单字节因子。网格起点和数量见 `asset-manifest.json`。原档 BakedShade 与 glTF COLOR_0 已乘入该因子，程序分支按原始顶点序号复用同一缓存。Draco 会重排顶点，因此不对解码模型二次叠加该缓存。

贴图由 Python、NumPy、SciPy 和 Pillow 从固定种子生成。砂岩、层理、玄武岩、铜锈和亚麻五套 WebP 均有色彩、法线与表面图，色彩为 sRGB，法线和表面为线性数据。表面图 G、B 通道分别乘入粗糙度和金属度。

```sh
python3 textures.py
blender --background --factory-startup --python-exit-code 1 --python build_assets.py
```

制作时使用 Blender 4.3.2 与 Node.js 24。Blender 若带可用的 Draco 编码库，将在导出时直接压缩。否则，需在本地制作工具目录独立安装 glTF Transform 与 Draco，浏览器无此依赖。可使用已预装这些工具的目录，或在工作站联网准备构建工具。工具目录和 node_modules 不随作品分发。

```sh
tools="$(mktemp -d)"
cp compress.mjs "$tools/"
npm install --prefix "$tools" @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 draco3dgltf@1.5.7
COURT_COMPRESSOR="$tools/compress.mjs" blender --background --factory-startup --python-exit-code 1 --python build_assets.py
node "$tools/compress.mjs" sundial_court.glb
```

`compress.mjs` 遇到已压缩模型时跳过压缩，逐个解码检查索引、网格数量及各属性有限性。未压缩文件会被原位改写，保留原件前请先复制。检查四个静态建模机位时，在 Blender 命令末尾加 `-- --renders /可写目录`，按总览、地下轮系、日晷和行者机位输出预览。

## 核对清单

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
print(m['vertices'],m['triangles'])
PY
```

更换建模脚本后应重建全部几何及 AO。不同的 Blender、Draco 和 WebP 编码器可能改变文件校验值，发布前应复核新的清单。运行时在入口追加 `?asset=procedural` 可核对未量化的程序网格。
