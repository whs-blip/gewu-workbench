# 听瓷资产重建说明

运行作品不需要建模工具。随包提供两种资产路径。

- 默认从 `bell.glb` 读取 Draco 压缩几何、内嵌 WebP、切向量、遮蔽和挂接层级。
- 浏览器在 GLB 读取失败时用 `instrument.json` 的参数剖面与三维扫掠路径重新生成网格，读取 `vertex-ao.bin` 和同一批 WebP。网格程序位于 `../src/procedural-assets.js`。两条路径采用一致的节点编号和局部原点，法线的计算方式、压缩精度会产生细小差异。

## 重建模型

在本目录运行下面的命令。脚本依赖随包的 `textures` 目录，会重新写入 GLB、参数剖面、遮蔽与摘要清单。建议在副本中运行。改动交付文件后，门户与原始清单的比较会报告差异。

```sh
blender --background --factory-startup --python-exit-code 1 --python build_assets.py
```

如需带完整材质的 Blender 工程和正、侧、背、斜视检查图，使用下列命令。默认使用 Cycles，设置环境变量 `BELL_RENDERER=BLENDER_EEVEE_NEXT` 可在具备图形支持的 Blender 4.3 主机上使用 EEVEE。检查图使用统一正交尺度，便于核对尺寸与穿插。应用内导演机位另用透视相机。

```sh
blender --background --factory-startup --python-exit-code 1 --python build_assets.py -- --save ../tingci.blend --renders ../art-checks
```

Blender 自带 Draco 时脚本直接调用原生导出。发行版如缺少 `libextern_draco`，默认导出未压缩几何，页面仍能读取。若要重现本包的压缩步骤，可在已获许可的构建机上单独准备以下 Node 开发依赖，放在 `compress.mjs` 所在目录或其上级的 `node_modules`。不需要向项目主目录添加依赖。工具不会自动安装软件，压缩阶段不联网。

- `@gltf-transform/core`、`@gltf-transform/extensions`、`@gltf-transform/functions` 各 4.3.0
- `draco3dgltf` 1.5.7

将 `BELL_COMPRESSOR` 环境变量设为该辅助脚本的绝对路径，再运行上面的命令。在 POSIX 系统中，可使用 `export BELL_COMPRESSOR="$PWD/compress.mjs"`。若刻意需要原始网格，在 Blender 的 `--` 之后加 `--no-draco`。

## 贴图、生成规则与单位

原始图案、曲线、钟架云纹和物理参数均为本项目自制。不存在外部图像、声音或馆藏造型授权依赖。运行 `python3 textures.py` 可从固定种子 8603 重建全部 WebP，需 NumPy、SciPy 与支持 WebP 的 Pillow。随后再运行模型脚本，将相同图像写入 GLB。

| 项目 | 规则 |
|---|---|
| 尺寸 | 参数以毫米表达。Blender 中 Z 向上，导出到网页后 Y 向上，每个场景单位为 1 米。 |
| 青釉 | 2048²。两级可平铺的 Voronoi 边界形成开片，叠加釉云、轮制弦线与微孔。 |
| 黄铜 | 1024²。各向异性纹理控制拉丝方向和轻微氧化斑。 |
| 枣木 | 1024²。弯曲的生长线与纵向木纤维交织，球头直径 36 mm。 |
| 玄武岩 | 1024²。多尺度噪声叠加细孔与淡色矿脉，石座最大半径 320 mm。 |
| 通道 | `color` 按 sRGB 解码后乘以材质基色。`normal` 为切线空间法线。`surface` 的 G 是粗糙度系数，B 是金属度系数。 |
| 遮蔽 | 装配态静态烘焙，每个焊接顶点 14 条余弦分布射线，最大距离 45 mm。线性 RGB 存于 `COLOR_0`。移动部件不会实时重烘焙遮蔽。 |
| 细节层级 | 本校准件各档共用同一精度网格，保持接触与剪影可比较。显示质量由工作台调节。 |
| 运动 | 铰点为 `Mallet`，局部 Z 角等于物理摆角的相反数。`Head` 位于其下方 180 mm。物理测试使用球与钟唇的解析接触，几何变换只用于审图。 |

重建时检查各组件的非流形边、法向连续性、面积、体积及整体包围范围。`asset-manifest.json` 记录导出器版本、三角面数、压缩状态和文件摘要。检查图仅用于造型审阅，不能代作真实浏览器截帧。

## 复现本次构建

下列命令在 POSIX 终端中从本目录运行，会将脚本复制到独立的临时目录。先配置好命令行可用的 Blender 4.3.2、Python 3.12.16 与 Node.js 24.24.0。本次使用的 Linux Blender 未提供内置 Draco 编码器，故使用 Node 辅助压缩。仅安装开发依赖时需要软件源。使用其他构建平台、内置编码器版本或数学库时，同一组参数可能生成字节不同的文件。

```sh
set -e
work=$(mktemp -d)
cp build_assets.py textures.py compress.mjs "$work/"
cd "$work"
python3 -m venv .venv
.venv/bin/python -m pip install numpy==2.3.5 scipy==1.17.0 pillow==13.0.0
.venv/bin/python -c 'from PIL import features; assert features.check("webp")'
.venv/bin/python textures.py
npm install --no-save --no-audit --no-fund @gltf-transform/core@4.3.0 @gltf-transform/extensions@4.3.0 @gltf-transform/functions@4.3.0 draco3dgltf@1.5.7 gltf-validator@2.0.0-dev.3.10
export BELL_COMPRESSOR="$work/compress.mjs"
blender --background --factory-startup -t 5 --python-exit-code 1 --python build_assets.py -- --save "$work/proof.blend" --renders "$work/proofs"
printf '%s\n' "$work"
```

## 校验及读数边界

在包含待检模型、摘要和纹理的目录运行下面两项检查。若核对交付原件，请使用未改动的 `asset-manifest.json`。若核对临时目录，两项检查仅验证此次重建的内部一致性。第二项命令从上述独立目录取得开发工具，需在同一终端中执行。

```sh
python3 - <<'PY'
import hashlib, json
from pathlib import Path
manifest = json.loads(Path('asset-manifest.json').read_text(encoding='utf-8'))
for entry in manifest['files']:
    data = Path(entry['path']).read_bytes()
    assert len(data) == entry['bytes'], entry['path']
    assert hashlib.sha256(data).hexdigest() == entry['sha256'], entry['path']
print(len(manifest['files']), 'files checked')
PY
NODE_PATH="$work/node_modules" node <<'JS'
const fs = require('node:fs')
const gltf = require('gltf-validator')
gltf.validateBytes(fs.readFileSync('bell.glb'), {uri:'bell.glb'}).then(report => {
  fs.writeFileSync('validation-local.json', JSON.stringify(report, null, 2))
  const {numErrors, numWarnings, numInfos} = report.issues
  console.log({numErrors, numWarnings, numInfos})
  if (numErrors || numWarnings) process.exitCode = 1
})
JS
```

交付的 `bell.glb` 为 2,742,356 字节，SHA-256 为 `0ead4f6d34ce1d54e451384d8ef9a6b47cf6feb38c6472a6f2969a368c9d43c8`。Khronos glTF Validator 的原始输出见 `../tests/fixtures/assets-validation.json`。其中 0 个错误、0 个警告、20 条提示。该版本无法直接验证 Draco 扩展，因此列出 1 条未支持扩展和 19 条可能未使用的缓冲视图。每个视图均被压缩网格引用。编码脚本另用 NodeIO 解压回读并核对网格数量。

本次在 Chromium 中分别以 `loadInstrument({procedural:false})` 和 `loadInstrument({procedural:true})` 加载，核对返回的 `source`，避免将降级加载误记为 Draco 解码成功。两条路径均读到 19 个网格、170,048 个三角面，均有顶点遮蔽与法线贴图。装配态范围为 X/Z ±320 mm，Y 从 0 到 480 mm。将摆角设为 `asin(12/180)` 后，球心世界位置约为 (178, 190.40045, 0) mm，沿 X 减去球半径 18 mm 即得接触面位置 160 mm。四向造型检查采用 Cycles CPU，每像素 14 次采样。

## 来源和使用范围

本模型为课程原创校准件。曲面、工艺细节、贴图和烘焙数据来自随包脚本，不对应馆藏编号、实物测绘或材料实验。材质参数是视觉设计取值。未引入外部模型或扫描贴图。项目内容的使用范围见项目授权说明。Blender、Python 库、编码器、解码器和验证工具各自遵循其自身许可。构建环境的工具版本仅用于复现，不表示将这些软件及其许可整体转授给模型使用者。
