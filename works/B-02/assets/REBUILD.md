# 海绵城市 · 五层剖面重建与检查

## 运行时的两条路径

默认加载 `sponge_city.glb`。其中有五个父级、45 个静态网格、Draco 几何、WebP 材质和乘入顶点色的环境遮蔽。动态蓄水、暗渠流面、雨丝、风动、反射和水尺由浏览器接管。原生工程保存的是静态建模基准，Blender 中的摄影棚灯和检查相机不导入作品。

以 `?asset=procedural` 运行时，浏览器从 `../src/surface.js` 和 `../src/strata.js` 生成相同的几何，从 `../src/materials.js` 读取同源的贴图与遮蔽，无需解码 GLB。模型、脚本、材质和缓存需一起部署。网格增删、改名、换序或改形后请整体重建。仅改运行时降雨参数无须烘焙。

## 坐标与资产分层

场地受雨投影为 12.6 m × 12.2 m。浏览器采用 Y 向上、正 Z 朝剖面，Blender 对应坐标为 (x, −z, y)，单位为米。管口、螺栓等伸出观察面的构件不计入集水面积。各静态部件原点保持在模型原点，顶点使用世界坐标。导出 glTF 时 V 轴翻转，程序化路径的贴图沿用 Three.js 的翻转约定。

| 父级 | 标高区间 / m | 建模内容 |
|---|---|---|
| L1 | −0.50 至地表以上 | 透水街角、园池、鸢尾、观测亭、计量装置 |
| L2 | −0.86 至 −0.50 | 水泥多孔垫层与切口磨损 |
| L3 | −1.31 至 −0.86 | 0.45 m 蓄层，四侧 1,112 颗离散级配石料，内部暗色衬芯 |
| L4 | −3.30 至 −1.31 | 三个贯穿孔、铸铁内壁、法兰、16 组螺栓与蓝黄套管 |
| L5 | −4.20 至 −3.30 | 暗色页岩、倾斜解理、切口凿痕 |

暗渠可视口中心为 x = 2 m，y = −2.31 m。内半径 0.77 m，底标高 −3.08 m，法兰外半径 0.97 m。展示口帮助辨认管内水面，水文计算单独使用教学模型规定的 0.15 m 有效管径。碎石为观察面上的视觉级配，体积平衡不以网格空隙测量值代替。

## 在项目副本中重建

入口目录是 `works/B-02/assets/`，请保持上级总工程的相对位置。工具会改写本目录下的资产及哈希清单。运行成品只需要总工程的本地服务，下面的 Python、Blender 和压缩依赖只用于制作。

本次环境为 Blender 4.3.2、Node.js 24.24.0 和 Python 3.12。Blender 使用随附的 NumPy 与 glTF 导出器。Node 由 `resolver.mjs` 将模块映射到总工程的 Three.js r187，不安装第二份 Three.js。

若保留现有 WebP，可跳过以下纹理生成步骤。重新生成贴图时在工程外创建虚拟环境，使用带 WebP 编码支持的 Pillow。

```sh
work="$(mktemp -d)"
python3 -m venv "$work/env"
"$work/env/bin/python" -m pip install numpy==2.3.5 scipy==1.17.0 pillow==13.0.0
"$work/env/bin/python" -c 'from PIL import features; assert features.check("webp")'
"$work/env/bin/python" textures.py
```

带 Draco 库的官方 Blender 可直接在资产目录执行以下命令。

```sh
blender --background --factory-startup --python-exit-code 1 --python build_assets.py
```

本次 Linux 发行版的 glTF 插件缺少原生 Draco 库。遇到这一情况，脚本先生成无损中间文件，再运行 `compress.mjs` 压缩、回读并核对网格。请先在工程外备好以下工具。若采用离线环境，可将已安装依赖的工具目录复制到同平台再指定 `CITY_COMPRESSOR`。

```sh
tools="$(mktemp -d)"
cp compress.mjs "$tools/"
npm install --prefix "$tools" --no-save --no-audit --no-fund @gltf-transform/core@4.3.0 @gltf-transform/extensions@4.3.0 @gltf-transform/functions@4.3.0 draco3dgltf@1.5.7 gltf-validator@2.0.0-dev.3.10
export CITY_COMPRESSOR="$tools/compress.mjs"
blender --background --factory-startup --python-exit-code 1 --python build_assets.py -- --renders "$tools/views"
```

`--renders` 可选，会额外生成四张静态检查图。制作时的 `--no-draco` 只供定位压缩误差，会覆盖 GLB 和清单，正式交付前须恢复默认压缩并重建。构建日志中的 `B02 glb` 应以 `True` 结束。

## 贴图与遮蔽

`textures.py` 以固定种子生成十套周期性材质，集合名见 `asset-manifest.json` 的 `tiles`。各套均有 sRGB 的 color、切线空间 normal 和线性 surface 三张 WebP。surface 的 G 分量乘粗糙度、B 分量乘金属度，R 保持满量程。发光平面、标线等纯色材质保留解析着色。

`geometry.mjs` 按父级输出原始位置、法线、UV、顶点色及索引。Blender 创建真实网格和材质，按全部三角面建立 BVH，沿每个顶点法线的余弦加权半球发射 12 条射线，半径 0.36 m，起点沿法线偏移 0.9 mm。每条命中射线按距离衰减。每个原始顶点在 `vertex-ao.bin` 中占一个无符号字节，除以 255 后与线性顶点色相乘。按 `meshes[名称].start` 和 `count` 取值。Blender 中该合成结果为 `BakedShade`，在 GLB 中为 `COLOR_0`。UV 接缝拆点和 Draco 重排会改变解码后的顶点序列，不能再按缓存索引二次叠加。

## 复核

本版有 250,402 个源顶点，285,060 个三角面。以下脚本逐项重算资产摘要，也检查遮蔽缓存和三角面汇总。不同版本的压缩器与 Blender 工程元数据会影响二进制结果。重建后的清单只反映此次重建，核对交付文件请用原始清单。

```sh
python3 - <<'PY'
import hashlib,json
from pathlib import Path
m=json.loads(Path('asset-manifest.json').read_text(encoding='utf-8'))
assert m['draco'] and m['layers']==['L1','L2','L3','L4','L5']
assert m['vertices']==len(Path('vertex-ao.bin').read_bytes())==sum(r['count'] for r in m['meshes'].values())
assert m['triangles']==sum(r['triangles'] for r in m['meshes'].values())
for r in m['files']:
    b=Path(r['path']).read_bytes()
    assert len(b)==r['bytes'] and hashlib.sha256(b).hexdigest()==r['sha256'],r['path']
print(len(m['files']),len(m['meshes']),m['triangles'])
PY
```

Khronos glTF Validator 2.0.0-dev.3.10 的独立检查命令如下，依赖上面的工具目录。

```sh
NODE_PATH="$tools/node_modules" node <<'JS'
const fs=require('node:fs')
require('gltf-validator').validateBytes(fs.readFileSync('sponge_city.glb'),{uri:'sponge_city.glb'}).then(({issues:i})=>{
  console.log(i.numErrors,i.numWarnings,i.numInfos)
  if(i.numErrors||i.numWarnings) process.exitCode=1
})
JS
```

本版检查结果为 0 错误、0 警告、68 条信息。其中 1 条提示验证器不支持 Draco，11 条涉及纯色材质的切线，56 条涉及可能未使用的对象。还需在浏览器中分别读取默认与程序化路径，核对来源、网格、三角面及画面。出版帧由章节的 `verify.mjs` 生成。
