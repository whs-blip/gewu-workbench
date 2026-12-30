# B-03 寒江涡雪 · 舟、蓑衣与渔灯

## 如何查看

直接打开 `river_boat.blend` 可检查各部件和已内嵌的材质。工程采用米制，摄影机、灯光只供造型检查。打开章节页面时，浏览器从 `river_boat.glb` 加载同一组资产。地址加上 `?asset=procedural` 后，浏览器调用 `../src/boat-form.js` 的 `carve()` 重生网格，并按原始顶点顺序读取 `vertex-ao.bin` 和同源贴图。两条路径都由 `../src/boat.js` 装配。

| 父级 | 结构与核对项 |
|---|---|
| Hull | 船体基线长 4.60 m，舷缘最大宽约 1.10 m。两侧各四道搭接木板，内衬、沥缝、舷缘、横肋、座板、船钉、绑绳和碎雪分别建模。 |
| Angler | 老翁以剪影为主。分层蓑衣沿肩背下降，独立苇束从各层衣缘伸出。斗笠包含径向竹篾、周向编圈和积雪层。左右手的抓点取自同一条弯竹竿曲线，钓丝接到竿尖，末端进入水面以下。 |
| Lantern | 灯轴局部坐标为 (−2.39, 0.72, 0.12) m。灯心相对吊点为 (0, −0.36, 0) m。纸芯外侧 28 根竹篾收于上下口沿，另有四道横向扎圈及金属提梁。浏览器单独旋转吊点并计算光照。 |
| Reef | 六块带斜理的岩石，雪冠取自石面参数，浸水边缘降低反照率。Blender 中将礁组放在舟前便于分开检查，装配时复归局部原点，由场景设置位置。教学圆礁直径与可见石群外包尺寸分开。 |

Three.js 的 (x, y, z) 对应 Blender 的 (x, −z, y)。水位为浏览器坐标 y = 0。不要把检查摄影机、天空或水片烘焙进网格。交互页负责岸体、透明切面、动态江面、雪、涡街、灯摆和反射。定调图未贴入作品。

## 贴图与遮蔽

`textures.py` 使用固定种子生成六套周期纹理。cedar 为木板，reed 为蓑草竹编，cloth 为织物，rice 为灯纸，slate 为青岩，powder 为积雪。每套各有 512 × 512 的 color、normal 和 surface 三张 WebP。色图按 sRGB 解码，切线空间法线和表面数据使用线性数值。surface 的 G 通道乘以材质粗糙度，B 通道乘以金属度。另有纯色金件和钓丝。

`geometry.mjs` 使用总工程 Three.js 生成原始顶点、法线、UV、颜色和三角面索引。Blender 先建立具名网格，再对场景的全部三角面建立 BVH。每个顶点从法线正侧 0.46 mm 出发，在余弦加权半球内发出 12 条射线，搜索半径 0.23 m。遮蔽因距离增大逐渐减弱。每个源顶点对应一个线性无符号字节，位置在 `asset-manifest.json` 的 `meshes[name].start`，字节数由 `count` 给出。缓存值除以 255 后乘入线性顶点色，存为 Blender 的 BakedShade 和 glTF 的 COLOR_0。Draco 可能重排顶点，因此加载 GLB 后不再次乘入缓存。

## 在项目副本上重建

生产浏览器作品无需安装以下依赖。重建会覆盖本目录的模型、缓存和资产清单。修改网格、材质、部件顺序或种子后，需要同时重建全部相关文件。工作目录为 `works/B-03/assets/`，必须保留与总工程 vendor 的相对位置。

制作环境为 Blender 4.3.2、Node.js 24 和 Python 3.12。保留现有 WebP 时可跳过以下步骤。下列命令在本目录运行。

```sh
python3 -m pip install numpy scipy pillow
python3 textures.py
python3 ripple_field.py
python3 bed_maps.py
python3 shore_tiles.py
```

带原生 Draco 的 Blender 可直接执行下列命令。

```sh
blender --background --factory-startup --python-exit-code 1 --python build_assets.py
```

若 Blender 发行版不包含原生 Draco 库，先在工程外准备压缩模块，脚本会将无损中间文件交给该模块压缩并重新解码。已备齐以下依赖时可离线执行。

```sh
tools="$(mktemp -d)"
cp compress.mjs "$tools/"
npm install --prefix "$tools" --no-save --no-audit --no-fund @gltf-transform/core@4.3.0 @gltf-transform/extensions@4.3.0 @gltf-transform/functions@4.3.0 draco3dgltf@1.5.7 gltf-validator@2.0.0-dev.3.10
export BOAT_COMPRESSOR="$tools/compress.mjs"
blender --background --factory-startup --python-exit-code 1 --python build_assets.py -- --renders "$tools/views"
```

`--renders` 可省略。启用后额外生成正侧、背侧、俯视、灯笼、独钓人和礁石六张造型检查图。`--no-draco` 只供对照压缩前的几何，使用后需重新执行默认构建。检查日志中的 B03 glb 行，最后一个字段应为 True。

## 验证

```sh
python3 - <<'PY'
from pathlib import Path
import json, hashlib
m=json.loads(Path('asset-manifest.json').read_bytes())
assert m['draco'] and set(m['layers'])=={'Hull','Angler','Lantern','Reef'}
assert len(Path('vertex-ao.bin').read_bytes())==m['vertices']==sum(r['count'] for r in m['meshes'].values())
assert m['triangles']==sum(r['triangles'] for r in m['meshes'].values())
for item in m['files']:
    data=Path(item['path']).read_bytes()
    assert len(data)==item['bytes'] and hashlib.sha256(data).hexdigest()==item['sha256']
print(len(m['meshes']),m['vertices'],m['triangles'])
PY
```

检查 glTF 可用上一步的工具目录。Khronos 验证器会把不支持的 Draco 检查记为信息，压缩数据仍需在浏览器实解码。

```sh
NODE_PATH="$tools/node_modules" node <<'JS'
const fs = require('node:fs');
require('gltf-validator').validateBytes(fs.readFileSync('river_boat.glb'),{uri:'river_boat.glb'}).then(({issues})=>{
  console.log(issues.numErrors, issues.numWarnings, issues.numInfos);
  if(issues.numErrors||issues.numWarnings)process.exitCode=1;
});
JS
```


## 摄影棚总装

在 `works/B-03/assets/` 中保留上述原生舟体和贴图，执行

```sh
blender --background --factory-startup --python-exit-code 1 --python shore_scene.py
```

`shore-export.mjs` 调用与浏览器相同的三维几何生成器。`shore_scene.blend` 包含岸体、剖面、积雪松、卵石、沉木、草叶、基岩、舟、灯、人、钓丝、铅坠、摄影机与棚光。闭合的水体是静态光学代理，适合检查几何和构图。动态水表、折射深度、探针、焦散、微粒、雪与教学图层由网页求解和合成。正式试片来自网页。修改导出源之后需要重新构建总装，不要把检查用代理水面叠回网页。

岸体、床面与基岩的浏览器入口分别为 `src/shore.js`、`src/bed-geometry.js` 与 `src/studio.js`。岸线由同一个 bank(z) 决定，对应玻璃面和河床的边界。可在浏览器用层级树逐组隐藏可见实体检查截口。
