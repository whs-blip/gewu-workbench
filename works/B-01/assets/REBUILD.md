# B-01 资产重建说明　/　手性晶格与宋瓷冰裂

运行作品不需要建模软件。随包交付两条几何路径：

- **默认**：浏览器读取 `chiral_celadon.glb`（Draco 压缩，含 `COLOR_0` 顶点 AO、切线与法线）和同目录 WebP 贴图。GLB 不内嵌图片；运行时按材质名把几何挂到 `src/materials.js` 的 PBR 材质库。
- **参数化降级**：`?asset=procedural` 时，`src/procedural-assets.js` 用同一组尺寸、剖面与晶簇种子重建全部主体、光具座与样品，并读取同一批 WebP。程序化路径使用解析 AO 近似；GLB 路径使用烘焙的顶点 AO。两条路径都得到 `Blender GLB · Draco`／`同源参数化` 的来源标记。

## 1　资产源与工具

| 文件 | 用途 | 运行/构建依赖 |
|---|---|---|
| `textures.py` | 生成天青釉、多孔玄武岩、锤纹黄铜、石英、灰胎 WebP 贴图，并输出 `textures/crackle-topology.json` | Python 3.9+、NumPy、SciPy、支持 WebP 的 Pillow（`requirements.txt`） |
| `build_assets.py` | 生成几何、装配、烘焙 AO、保存 `.blend`、导出 Draco GLB、写 `asset-manifest.json` | Blender 4.5 LTS（`bpy`、`bmesh`、`mathutils`；不需要 PIL） |
| `vertex-ao.bin` | 61,830 个装配态顶点的 8 bit 线性遮蔽原始流；顺序见 `asset-manifest.json` 的 `aoOrder` | 无；GLB 内以 `COLOR_0` 同步携带 |
| `chiral_celadon.blend` | 可编辑工程；保留四边面与已打包的材质贴图节点 | Blender 4.5 LTS |
| `chiral_celadon.glb` | 运行时几何；42 个三角化 surface，以 10 个材质名导出，没有内嵌贴图 | Three.js r187、Draco 解码器 |

本次构建环境：Blender 4.5.3 LTS；系统 Python 3.9.6 + NumPy 2.0.2 + SciPy 1.13.1 + Pillow 11.3.0。材质和遮蔽数值为视觉设计/程序化设计值，不是汝窑釉料或某件馆藏器物的材料实测。

## 2　重建命令

在 `assets/` 目录中依次运行：

```sh
python3 -m pip install -r requirements.txt
python3 textures.py
blender --background --factory-startup --python-exit-code 1 --python build_assets.py
```

如果 `blender` 不在 `PATH` 中，可使用 Blender 官方安装路径，例如 macOS 的 `/Applications/Blender.app/Contents/MacOS/Blender`。`textures.py` 必须在 `build_assets.py` 之前运行：前者生成 16 张 WebP 与 `crackle-topology.json`，后者会把它们和 `.glb`、`vertex-ao.bin` 一起计算摘要并写入 `asset-manifest.json`。脚本不联网、不下载资产、不读取外部图片。

重建会覆盖本目录的 `chiral_celadon.blend`、`chiral_celadon.glb`、`vertex-ao.bin`、`asset-manifest.json` 与 `textures/` 输出。建议在副本中进行；如只需要改运行时代码，不需要重建资产。

## 3　坐标、尺寸与程序化剖面

- 场景：米制，Blender 中 Z 向上，导出后网页 Y 向上。范围约为 X −0.560…+0.560 m、Z −0.560…+0.560 m、Y −0.090…+0.349 m；瓶身高约 0.349 m。
- 瓶：`VaseBody` 以 Catmull-Rom 剖面绕 Z 轴旋成，192 等分；外壁有 5 道由几何位移生成的弦纹，另叠加 < 0.4 mm 的非轴对称手作扰动。内膛单独保留 `CapEnd`，口沿有真实厚度；圈足是独立的灰胎无釉环。
- 玄武岩台：最大半径 0.560 m、厚 0.090 m；一周围黄铜嵌线在半径 0.532 m 处。
- 光具座：台面顶 0.062 m；光轴 Y = 0.115 m、Z = −0.040 m；发光面在 X ≈ +0.010 m；两个样品台在 X = 0.105 / 0.205 m，台面顶 0.074 m；检偏环中心 X = 0.280 m；探测器 X = 0.325 m。
- 晶簇种子与谱系在 `src/shape.js` 中与 `build_assets.py` 保持一致；右旋簇通过镜像种子并反转端面偏斜生成，非晶体学指数模型。

## 4　UV、通道与贴图

| 贴图 | 大小 | 说明 |
|---|---:|---|
| `celadon-color.webp` | 2048² | 天青釉 sRGB albedo；两层 Voronoi 开片（宽、细、超细）与少量铁斑 |
| `celadon-normal.webp` | 2048² | 开片沟槽 + 釉面波纹 + 细孔；切线空间 |
| `celadon-surface.webp` | 2048² | R = AO（1），G = 粗糙度系数，B = 金属度（0） |
| `celadon-coat-normal.webp` | 2048² | 清漆层的更浅开片与微波纹 |
| `basalt-color/normal/surface.webp` | 2048² | 多级孔隙、细颗粒与矿物脉；表面非常粗糙 |
| `brass-color/normal/surface.webp` | 1024² | 118 个冲击坑的锤纹、拉丝、氧化包浆与高温色差 |
| `quartz-color/normal/surface.webp` | 1024² | 乳浊絮体、生长纹与解理纹；供石英与酒石酸共用 |
| `stoneware-color/normal/surface.webp` | 1024² | 灰胎颗粒、铁点与露足粗糙面 |
| `crackle-topology.json` | — | 74 个周期种子的 Voronoi 棱线（242 条 UV 线段），供溶解态的应力骨架叠加层映射到瓶表 |

运行时贴图的 `flipY = false`、`wrapS/wrapT = RepeatWrapping`；`color` 使用 sRGB，其余按数据贴图处理。`surface` 通道约定与 Pack-00 底座一致。所有 WebP 颜色字节由固定种子产生，不依赖任何外部图像。

## 5　遮蔽、包围与检查

- 遮蔽：装配态静态烘焙；每个顶点 10 条余弦加权射线，最大距离 0.070 m，线性值存为 `FLOAT_COLOR`，经 GLB 导出为 `COLOR_0`；同时按 `aoOrder` 写入 `vertex-ao.bin`。移动部件不存在（本案无铰链机构）。
- 构建脚本内置断言：
  - 装置整体高度与 `hi.z` 容差；
  - 除玄武岩台本身外，任何顶点不低于台面 −2 mm（零浮空/零穿台）；
  - `VaseFoot`、`WatchGlass` 接地（最低点低于 0.008 m）；
  - 每件网格导出前统一重新计算面法线，并以带符号体积校正整体朝向；
  - GLB 中必需节点存在、每个 primitive 都有 `COLOR_0`、没有内嵌图片。
- 导出后 `asset-manifest.json` 记录 Draco 状态、总三角面、顶点/图元数、两侧坐标范围、AO 布局与 19 个文件的 SHA-256；`verify.mjs --unit` 会从 GLB 二进制重新复算三角面与摘要。
- 本工程有独立 `.blend`：保存时保留剖面四边面；为 GLB 计算切线空间前再统一三角化。资产通过上述几何、法线和摘要断言，不宣称通过了未列出的第三方认证。

## 6　浏览器验收

从总工程根目录运行（需要根目录已安装 Playwright；不需要在线 CDN）：

```sh
node works/B-01/verify.mjs --unit
npm ci --ignore-scripts
npx playwright install chromium
node works/B-01/verify.mjs
```

如使用系统 Chrome/Chromium，可设置 `CHROME_PATH`。验收会：

- 以 `?backend=webgl`、`?backend=nodes`，设备开放 WebGPU 时再以 `?backend=webgpu` 分别加载；
- 以 `?backend=webgl&asset=procedural` 检查同源参数化降级；
- 在真实 GPU 画布上以 160×90 下采样复算低明度留白、直方图与对比；保存 `assets/optical-metrics.json`；
- 在 3840×2160 视口、同一 120 Hz tick 与同一导演机位导出 `evidence/game.png`、`evidence/dissolve.png`、`evidence/xray.png`，并生成 `assets/previews/*.webp` 供解释页使用；
- 连续 `window.remount()` 10 次以检查释放与重挂。

## 7　读数和安全边界

- 2400 K 光源是黑体艺术光源，不是钠灯；三维中的检偏指针按 `[α]D = +12.0°`（20% w/v 水溶液、l = 1 dm、c = 0.20 g/mL，代表值）计算，是教学示意，不是仪器测量。
- `[α]D` 规格范围 +11.5°～+13.5° 来自 PubChem CID 444305 / EU 231/2012。热失配模型中的 E = 70 GPa、ν = 0.22、Δα、ΔT 与参考阈值是量级示例，不是汝窑釉料的实测参数。
- 本作品为数字教学案例，不提供化学合成、偏光仪操作或高温烧成指导；真实实验请遵循所在机构的安全规范。
