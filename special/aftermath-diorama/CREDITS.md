# 《流动沙盘 · Aftermath Living Diorama IV》来源署名与制作披露

## 原作信息与开源代码许可

- **作品名称**：《流动沙盘 · 12.2 米无限路》（*AFTERMATH IV · Living Diorama*）
- **原作署名与许可**：Original code, procedural artwork and generated project assets © 2026 `whs-blip` and AFTERMATH contributors，遵循 `MIT License`（许可证原文保存于同目录 `LICENSE`）；随书收录为《智能艺术与创新设计》（《格物工坊》）第一篇（动态空间生成）与导论第 4 章（跨工具资产管线与轻量化交付）技术美术进阶特展案例。
- **三维图形与解码器许可**：
  - `Three.js r187`（`WebGPURenderer` / `TSL` 节点材质系统 / `WebGL2` 回退后端）：遵循 `MIT License`（`THREE-LICENSE.txt` 及总工程 `vendor/licenses/THREE.txt`）。
  - `Google Draco` 三维网格压缩解码器：遵循 `Apache License 2.0`（`DRACO-LICENSE.txt` 及总工程 `vendor/licenses/DRACO.txt`）。

## 程序化资产与无头三维管线构成

- **无头 Blender 建模与顶点烘焙脚本（`armor.py`）**：基于 `Blender 4.3+` Python API 从零生成原创艺术化履带车辆模型，离线计算环境光遮蔽（Ambient Occlusion）写入顶点色，并通过双材质分层表现棱边金属磨损。
- **路面与岩层程序化纹理脚本（`surface.py` & `pack.mjs`）**：由 Python / NumPy / Pillow 程序化合成沥青路面、法线凹凸、潮湿水膜与地下碎石岩层贴图，经 `@gltf-transform` 与 Draco 压缩封装为 `Leopard.glb` 与 WebP 贴图；配套 `minitool/` 目录保存 `959 KB` 移动端 WebGL2 预解码轻量对照版。
- **纯合成空间声景（`sound.js`）**：全部风声、雨声、引擎低频轰鸣、积水飞溅与卷积混响均由浏览器原生 `Web Audio API` 实时白噪声/布朗噪声滤波与合成冲激响应生成，零外部商业音频采样依赖。

## 人机分工与生成式人工智能披露

- **合规标识（依据 `GB 45438—2025`）**：本作属于“人类架构与程序化算法设计主导 + 智能编程与视觉审校工具协同”的实时三维技术美术作品。
- **协同边界说明**：开发过程中结合 `vitrine` 视觉与声景巡检流程辅助校准五种天气光照过渡、立体声声像定位与跨端打包体积；全部六类模块化街区几何（`blocks.js`）、`12.6 × 12.2 m` 双平面裁剪流式调度（`scene.js`）、`TSL` 折脊草叶挤压回弹着色器（`grass.js`）及履带悬架运动学（`motion.js`）均为确定性白盒程序代码，无黑盒视频生成冒充实时渲染。

## 生理舒适提示与教学定位

- **光敏与突发声效安全提示**：场景内包含闪电亮斑及按时间线触发的撞击、雷鸣声效。遵循本书第 4 章与第 8 章生理舒适与安全准出规范，作品启动**默认处于静音状态**，并在界面底部显式提示观者开启声音（`M` 键）前先调低设备音量；按 `H` 键可随时切换纯净观摩画面。
- **教学定位**：本特展聚焦演示“固定剖面内的无限流式空间复用与确定性种子复现”“68 行 TSL 顶点物理反馈”以及“从无头 Blender 脚本到桌面 WebGPU / 959 KB 移动端双形态离线交付”的工程方法。
