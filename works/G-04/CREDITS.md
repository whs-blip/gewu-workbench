# 熄灯以北　/　制作与来源

《智能艺术与创新设计》随书案例 G-04（第 8 章 · 实机试玩、生理舒适与品质准出）。委托方确认故事方向，依据项目主作分镜完成；代码、三维美术、声音合成、文档与自动化测试由人机协同完成。作品挂载于 `格物工坊_正式总工程`（复用根目录 `../../vendor/` 的 Three.js r187 / TSL / Draco / SHA-256 发行版），完整 1080p 导演放映成片与母带声轨留存于配套特展归档。项目内没有真实人物、真实商户背书或实测鸟群数据。

## 原创制作

| 内容 | 来源与方式 |
|---|---|
| `assets/tern.blend`、`tern.glb`、`tern-sections.json`、`wing-*.webp` | 本包 `assets/build_assets.py` 创建剖面、羽片与九个关节部件。用每个顶点的十二条半球射线烘焙近距离遮蔽，写入顶点颜色。压缩模型与程序化路径使用同一组剖面，飞行动画用 `src/flock.js` 计算。 |
| `assets/street-0.webp` 至 `street-5.webp` | `src/street.js` 与 `assets/street-atlas.mjs` 绘制六块店面图集。中文招牌由本地 Noto Serif CJK SC 栅格化，字体本身依 SIL OFL 发布，工程未附字库。商店名字、地点与码头均为虚构。 |
| `assets/north.webp`、`tar*.webp`、`shore.webp` | `assets/atmosphere.py` 生成云、山脊、月轮、星光、表面噪声、法线与粗糙度。天幕只用于远景，近景街区、桥梁、行车与鸟群为实时三维。 |
| 自行车、仪表、路面、建筑、风旗、渡船与光晕 | `src/bike.js`、`city.js`、`street.js` 生成几何、画布纹理与合批实例。车把上使用程序绘制的镜面环境。 |
| 空间音效、钢琴式音色与乐句 | `src/sound.js` 的振荡器、滤波噪声、声像与混响。无采样录音，无音频下载。 |
| 轨迹、图表、辩词与振翅实验室 | `src/game.js`、`flight.js`、`debrief.js` 与 `lab/wing/` 产生。示例录像为作者设计的输入时间表。内置辩词为规则演示，读入外部模型的输出后单独标注。 |
| 页面图形及交付清样 | 项目自绘 SVG。实机预览采用当前工程本地 4K 渲染导出（`assets/previews/*.webp` 与 `EVIDENCE.json`）。 |

没有使用第三方艺术资产、照片、地图、录音、游戏贴图或电影素材。第三方程序依赖按各自许可证提供。

## 依赖与开源许可

- Three.js r187、TSL、OrbitControls、TransformControls、GLTFLoader、DRACOLoader、SimplexNoise、SkeletonUtils 与 BufferGeometryUtils。three.js authors，MIT，见 [THREE.txt](../../vendor/licenses/THREE.txt)。
- Google Draco glTF 解码器，随 Three.js 分发的 JS、WASM 与包装脚本，Apache-2.0，见 [DRACO.txt](../../vendor/licenses/DRACO.txt)。
- js-sha256（用于振翅动作实验室形态哈希校验），MIT，见 [LICENSE.txt](../../vendor/sha256/LICENSE.txt)。
- 开发环境使用 Blender 4.3.2、Python、NumPy、Pillow、Node.js 与 Chromium。构建压缩另使用 glTF Transform 4.3.0 与 draco3dgltf 1.5.7。未在工程中分发这些开发工具的安装包。

## 适用范围与声明

本作品借夜间迁徙启发设计伦理与可证伪复演讨论。`±8°` 仅为游戏内的规则阈值，灯光权重、运动参数、偏航秒数与两条路线的绕行数据均只描述当前虚拟实验，不具有真实生态预测或现实城市照明评估含义。最终出版署名与使用范围由项目权利人确定。
