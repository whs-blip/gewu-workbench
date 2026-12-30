# 寒江涡雪 · B-03　/　创作与资料记录

## 类别 I　人类原创立意与审美裁决

《智能艺术与创新设计》课程团队确定以参数、时间步和回退为教学主线，并批准第二版方形悬浮雪湾。审美依据为随任务提供的 v2 视觉确认页。左后雪岸、五层地质、前右玻璃水体、一叶舟与一盏暖灯为本章构图约束。原参考图没有作为天空、背景、模型贴花、渲染序列或交付试片使用。

## 类别 II　人机协同工程实现

| 资产 | 来源及制作方式 |
|---|---|
| 舟、人、渔具与雪礁 | 本案参数造型，见 `src/boat-form.js`、`assets/geometry.mjs`、`assets/build_assets.py`。Blender 组装与离线 AO，Draco 压缩。保留 Blender 文件与可编辑源。 |
| 船板、竹篾、衣料、灯纸、岩石、粉雪与岸壁 | `assets/textures.py`、`assets/shore_tiles.py` 程序生成无缝色彩、法线、表面贴图。松针透明纹理在本地绘制。 |
| 松岸、地层、石阶与岸苔 | `src/shore.js` 与 `src/studio.js` 的确定性几何和程序材质。棚景渐变、柔影为本地生成。 |
| 水体与河床 | `assets/ripple_field.py` 与 `assets/bed_maps.py` 生成波纹与焦散纹理。`src/bed-geometry.js`、`src/bed.js`、`src/glass.js`、`src/river.js` 合成水下物体、光程、镜面与水线。`assets/shore_scene.py` 制作离线总装。 |
| 仿真与证据 | `src/fluid.js`、`src/fluid-gpu.js` 与本章着色器和调度脚本。流场缓存从固定初态数值推演。三态 PNG 为本章实际运行输出，WebP 为对应缩小样。 |
| 声景 | `src/audio.js` 与总工程 WebAudio，上下文在本机建立。通过噪声、滤波器和空间声源生成寒风、拍水、涡声和笠上落雪。无外部采样。 |

## 类别 III　原典、工程依据与开源许可

- 文本出处为《论语·子罕》与《道德经》第二十五章，短句随编者定稿，仅用于纯净视口题签及原理页导语。未引入书影、馆藏复制件、外部美术资产、在线字体或第三方音频。
- 科学方法采用交错网格、有限差分、半拉格朗日平流、MacCormack 修正、SOR 压力投影、涡量限制、雷诺数与斯特劳哈尔数定义。可对照 Harlow 与 Welch（1965）关于自由表面流体的数值计算、Stam（1999）《Stable Fluids》、Fedkiw 等（2001）《Visual Simulation of Smoke》及 Selle 等（2008）《An Unconditionally Stable MacCormack Method》。此处用本章的边界条件和离散实现，未收录论文图表。所有模型读数为本地模拟值。
- 共享底座由课程工程提供。Three.js r187、TSL、OrbitControls、TransformControls、GLTFLoader 和 DRACOLoader 由总工程提供，MIT 原文见 `../../vendor/licenses/THREE.txt`。Draco 解码依照总工程 `../../vendor/licenses/DRACO.txt`。其余公共脚本的署名以 `../../CREDITS.md` 为准。
- 制作和验收工具包括 Blender 4.3.2、Python、NumPy、SciPy、Pillow、Node.js、glTF Transform、Draco、glTF Validator、Playwright 和 Chromium。它们只承担生成、导出或检查，本章未分发这些工具的安装包。浏览器端使用系统字体。

