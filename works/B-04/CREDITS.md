# 百窗复廊 · 来源与使用范围

## 一　原创建筑、图形与声音

《智能艺术与创新设计》提供本章命题、场景尺度、暖阳色温、窗样目录、参数范围、工作台交付约定及教学反例。建筑为依此设计的剖切试样，借鉴苏州园林复廊的空间类型，未采集具体园林的测绘数据。尺寸服务于本章，不用于古建修复。12 种花格由基本曲线、折线、对称与布尔运算重新构图，未临摹馆藏图版。每种窗在本章统一使用 980 mm 外框。

廊架、屋瓦、础石、青砖、植物、石灰雨渍、木纹、透明叶片、摄影棚底色、光影与插图均在工程内生成。三态 PNG 来自运行视口，WebP 为同一帧的缩小版。风、叶、檐铃与木石声由 WebAudio 合成。未使用外购素材、外部录音、远程字体或生成式插画替代实机画面。

## 二　协作制作与工具分工

委托方确定章节、视觉方向与验收要求。制作中由 AI 辅助编写建筑及植物生成代码、参数化花窗、Blender 转换、交互与数值测试。花格几何源、绘制实现和可编辑原件分别见 assets/patterns.py、src/patterns.js、assets/lattice_corridor.blend。资产构建步骤、环境、AO 采样方式和工具依赖载于 assets/REBUILD.md，逐件摘要载于 assets/asset-manifest.json。

浏览器沿用格物工坊公共底座，引用其中 Three.js r187（MIT）与 Draco 解码器（Apache-2.0），保留总工程内的许可文件。Blender、Python 工具、Node.js、Playwright、Chromium 与 glTF Validator 用于制作及核查。本包不分发这些工具或另附公共引擎。程序化路线与模型路线共用构件排列与时间轴。构建工具的输出与测试结论分开归档，检验范围以 EVIDENCE.json 为准。

## 三　文献、题签与参照方法

- 《道德真经取善集》卷五第三十七章，《周易·系辞上》第一章。题签按简体转写，文字仅在纯净画面与原理页出现。
- Three.js 文档，InstancedMesh、BufferAttribute、BufferGeometry、WebGLRenderer 和 WebGPURenderer。绘制计数由本章运行时读取，未挪用性能图表。
- Bndrwe，Bob 项目文档，Modeling 与 Checks。原理页借鉴边界、壳体与体积检查思路，未宣称本章经过 Bob 实体认证。
- Rhizome，ArtBase、Software 和 Conifer Twilight Announcement（2025 年 12 月 15 日）。仅作长期保存案例，没有导入其作品或档案。
- Espressif，ESP32-C3 Series Datasheet，Power Supply 与 DC Characteristics。ESP32-C3 3.3V Logic 为交接标注，本例无接线和上电操作。
