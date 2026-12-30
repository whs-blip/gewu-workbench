# 《听瓷》 · 来源、分工与使用范围

## 项目依据

《智能艺术与创新设计》Pack-00，工程 2.0.0。使用委托方提供的新版任务书、`Pack-00_第一回合评审稿.pdf` 及确认意见。评审稿第 3、4 页约定几何、镜头与溶解场，第 5、6 页约定门户、真相源和反例。`book_truth.json` 区分设计值、公式推导与待测记录。

原有书图计划中的 103 项保存在 `figure_manifest.json` 的 `figures`。底座清样另列在 `calibration`，原始图号与待核项目保持原状态。17 个作品按编号登记，本包只交付公共底座和独立校准件。

## 作品与制作

委托方提出课程目标、工具要求与交付范围，确认“听瓷”校准方案。OpenAI Codex 辅助完成脚本、程序化资产、交互、文档和自动化测试。以下按实际文件登记，个人姓名、审片和出版许可由权利人另行确认。

| 组成 | 制作依据与分工 | 来源及范围 |
|---|---|---|
| 青釉悬钟、铜架、枣木槌、石座 | `assets/build_assets.py` 生成剖面、装配、刻纹、铰轴、静态顶点遮蔽与导出数据 | 本项目程序生成，未使用外部模型或文物测绘 |
| 釉面、合金、木纹、石材 | `assets/textures.py` 固定随机种子，生成颜色、切线法线及表面通道，保存到 `assets/textures/` | 本项目程序生成的 WebP，未使用外部贴图与照片 |
| 网页网格 | `src/procedural-assets.js` 按 `assets/instrument.json` 与 `assets/vertex-ao.bin` 重建几何与遮蔽 | 与离线模型同源，尺寸和核验步骤见 `assets/REBUILD.md` |
| 导演机位、布光、投影、溶解和透视 | `shared/renderer.js`、`shared/transform.js`、双路径着色器、`src/calibration.js` | 影棚环境贴图、地面和示意线由代码生成，未引入外部 HDR 或影像 |
| 声场 | `shared/audio-engine.js` 使用 Web Audio 合成共振泛音、噪声、混响和声源衰减 | 无录音样本，音色及衰减时间属于设计参数。粉红噪声使用 Paul Kellet 三极点近似的滤波系数 |
| 门户、工作台与原理页 | `portal/`、`shared/`、`explainer.html`、`mark.svg` | 本项目界面、文字、路径图与图标。字体取设备系统字库，未分发字体文件 |
| 技能文档 | `SKILL.md`、`portal/skills/impact-study/`、`portal/skills/section-study/` | 本项目课程用操作说明，未转录第三方技能正文 |
| 核验 | `tests/`、`verify.mjs`、`portal/manifest.mjs` | 自动测试、人工评语和出版批准分别留痕，具体结果以相应执行记录为准 |

## 随包第三方软件

| 内容 | 作者、来源与版本 | 范围及许可文本 |
|---|---|---|
| Three.js、TSL 与 addons | three.js authors，`three@0.187.0`。插件含 OrbitControls、TransformControls、GLTFLoader、DRACOLoader、SimplexNoise、SkeletonUtils、BufferGeometryUtils | `vendor/three/` 与 `vendor/addons/`，MIT，保留 [THREE.txt](vendor/licenses/THREE.txt) |
| Draco 解码器 | Google Draco 项目，采用上述 Three.js 发行包内配套的 glTF 解码文件 | `vendor/draco/` 内 JS、WASM 和包装脚本，Apache-2.0，保留 [DRACO.txt](vendor/licenses/DRACO.txt) |
| SHA-256 | Chen, Yi-Cyuan，`js-sha256@0.11.1`。保留上游源码并增加本地 ESM 适配，以纯 JavaScript 运算 | `vendor/sha256/sha256.js`，MIT，保留 [LICENSE.txt](vendor/sha256/LICENSE.txt) |

三维噪声来自上述 Three.js 插件，其源文件注明参考 Stefan Gustavson 的 *Simplex noise demystified*（2005）。文件摘要按 SHA-256 算法核对，标准依据为 NIST FIPS 180-4。`tests/gate.mjs` 将标准向量和多种字节长度与独立的 Node `crypto` 实现对照。核对摘要不产生数字签名或认证。

## 构建与测试工具

下列工具给出制作分工和可复现版本。安装包、运行时和浏览器均由使用环境提供。

- Blender 4.3.2、Python 3.12.16 用于参数建模、遮蔽烘焙和导出。NumPy 2.3.5、SciPy 1.17.0、Pillow 13.0.0 生成纹理。
- `@gltf-transform/core`、`@gltf-transform/extensions`、`@gltf-transform/functions` 各 4.3.0 及 `draco3dgltf` 1.5.7 用于离线压缩与解压回读。Khronos `gltf-validator` 2.0.0-dev.3.10 检查文件结构，原始结果见 `tests/fixtures/assets-validation.json`。
- Node.js 提供本地只读服务、独立摘要和测试入口。Playwright 与 Playwright Core 1.62.1 用于驱动浏览器。开发依赖版本见 `package-lock.json`，运行机和后端以验证报告为准。
- 编辑器布局与调试操作参考课程指定的 Unity 6 Editor 和 Babylon Inspector 使用习惯。工作台独立实现，未分发其品牌图形、界面截图或程序资产。

## 人工签署与发布范围

| 项目 | 状态 |
|---|---|
| 人工作者及出版署名 | 待填，由实际参与者确认 |
| 原创工程、模型及课程内容的对外授权范围 | 待填，由权利人确认 |
| 画面、实验记录与书稿数据复核 | 待填，由实际审阅者确认 |

本文件记录作品来源与依赖，不代签个人姓名或出版审批。随包第三方软件分别适用上表所列许可。校准件的形制和数值仅供本课实验，未声称历史复原、材料实测或产品安全认证。
