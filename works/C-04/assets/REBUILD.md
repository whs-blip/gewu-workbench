# 试榫 · 重建步骤

交付版本可直接离线运行。以下命令从副本 works/C-04 执行，输出和测试依赖放在案例目录外。保留未改动的发行包及其摘要。

## 网格与材质

使用 Node.js 22.12 或更新版本、Python 3、NumPy、Pillow、SciPy，另备自带 glTF 和 Draco 导出器的 Blender 5.0.1。Blender 可执行文件名按本机调整。项目的数值坐标以毫米解释，X 长、Y 高、Z 宽，进入 Blender 时转换轴向。导入其他 CAD 工具时务必用 132 mm 本体长度核尺。

```sh
mkdir -p ../../fu-results
python3 assets/textures.py
node assets/sfx.mjs
node --experimental-loader ./assets/resolve.mjs assets/export.mjs ../../fu-results/form.json
blender -t 6 -b -noaudio --python-exit-code 1 -P assets/build_assets.py -- "$PWD/../../fu-results/form.json"
```

form.mjs 以轮廓曲线、旋转面和变截面构造灵凫。shop.mjs 定义胡桃木底座、等效钢饼、活动机芯、试梳与活页。kitcomb 与 kithinge 交换坐标分别加 (147,36,0) 与 (255,36,0) 以分开展示。钢饼以自身中心建模，运行时放在离桌面 8.5 mm 高处。room.mjs 组装工坊家具、灯具、台架、几何刻度与手边工具。engine.mjs 负责灯光、实时屏幕效果、机械位置、溶解和透视。静态台架与工坊按场景生成，GLB 只存工件。程序回退用同一套形体函数重新造网格。

textures.py 按固定种子生成椴木、焦边、金属、包浆与纸面。diff.webp、nor_gl.webp、rough.webp、room.hdr 和 brush.woff 为随包输入。Blender 源文件内嵌主要材质，运行时将本地 WebP 材质分配给解码后的网格。sfx.mjs 输出两段单声道 44.1 kHz 木腔声。

Blender 建立三角面 BVH，按 24 个球面方向采样，保留法线朝外方向，按夹角加权，遮蔽半径 29 mm。在命中表面另向参考光源求可见性，按反照率和受光角度估一次漫反射。R1 烘焙日志记录顶点 202419 个，间接光样本 122426 个。vertex-ao.bin 以 FU01 和小端 uint32 顶点数开头，每条为三个小端 int16 坐标，单位 0.01 mm，再接 uint8 明暗值。Draco 压缩级别 6，位置量化 16 位，纹理坐标 14 位。解码会改变顶点编号，运行时按位置找回烘焙值。

## 开料图与边界检查

```sh
node cut/write.mjs
python3 tests/outline.py > cut/audit.json
node --input-type=module - <<'JS'
import {die} from './die.mjs'
import {writeFileSync} from 'node:fs'
for (let k of [0,.24]) for (let t of [2.85,3.15])
  writeFileSync('../../fu-results/edge-'+k+'-'+t+'.svg',die(k,t))
JS
python3 tests/outline.py ../../fu-results/edge-*.svg > cut/bounds.json
```

独立路径复核使用 svgpathtools。只运行网页或 unit.mjs 无需安装 Python。改动工艺参数后还应重做同批试片。

## 浏览器、4K 与证据

Playwright 和 Chromium 只用于重新实跑。把 Playwright 装在工程根或可由 Node 解析的上级目录。已安装 Playwright 对应浏览器时，可省略 CHROME。软件环境复现实测可设 CPU_RENDER=1。测试启动临时本机服务、拒绝外网访问并采集请求。重新留影后用 ImageMagick 生成预览，保留原始 4K 数据。界面缩图为辅助操作示例。

```sh
export FU_OUTPUT="$PWD/../../fu-results"
node browser-test.mjs
node browser-test.mjs --life
node browser-test.mjs --capture
for mode in game dissolve xray world
do
  magick "$FU_OUTPUT/$mode.png" -resize 1280x720 -quality 92 "assets/previews/$mode.webp"
done
node collect.mjs "$FU_OUTPUT"
node unit.mjs
node verify.mjs
node register.mjs
```

collect.mjs 将浏览器结果、原始四图和数值探针汇总，重建资源清单和全文摘要。请如实记录重建工具版本、路径与实测环境。修订案例需区分新旧证据，不能用旧测试替代新场景。注册时的 SHA-256 用于一致性检查，不能代替有独立信任来源的签名。

