# 飞檐与字骨

格物工坊 · M-01 · 第 9 章 · R2

## 运行

解压到总工程根目录，保留 works/M-01。页面沿用根目录 vendor/three/ 下的 Three.js r187 构建文件（three.core.js、three.module.js、three.webgpu.js、three.tsl.js）。不含另一份引擎。案例内所有模型、图像、解码器和演示数据均在包内。正文使用系统字体。

从 works/M-01 执行 `node serve.mjs` 开启仅绑定回环地址的读取服务，浏览器打开终端打印的地址。不要双击 live.html。也可沿用总工程的 HTTP 服务。

默认接入 ../../portal/brand.js 与 ../../shared/renderer.js。品牌取 BRAND_NAME。支持 `backend=webgl|webgpu|nodes`、完整程序化九层斗拱回退 `?asset=procedural`，以及教学深链接 `?stage=<baseline|summer|winter|exploded|porcelain|blueprint|cut>&mode=<game|scene|dissolve|xray>&captions=1&clean=1`。浏览器无 WebGPU 适配器时自动选 WebGL2。

## 操作

- 鼠标拖动环视，滚轮调整视距。左栏依次为全景、榫卯、飞檐、字骨。`H` 收起工作台，`Esc` 恢复，`X` 透视，`F` 回到全景，空格暂停，句点单步，`C` 开关声音字幕（静音可见），`Shift+P` 导出 `3840 × 2160` 4K 观展留影。纯净观展态鼠标移入右下角可呼出极简浮标。
- 点选夏至、春秋分、冬至，观察以高 2.40 m 为基准的光线与台面交点。冬季射线可越出台面。教学比例不用于实体建造。
- 将拆解拖到 100%，尝试在包围盒边界不相交的前提下辨认九组构件。收拢时保留检视缝，暗榫为示意凸榫，未模拟真实木料受力或榫眼公差。
- 右栏切换五种媒介和画幅，用反例、修复检查明度。光照受屏幕和材质影响，WCAG 读数仅针对令牌颜色。三维视图直接采样视口。音效开关启用本地合成木音。
- 调整任一空间参数进入溶解。azimuth、elevation 作用于平面，radius 作用于球面，中心、噪声和切边两者共用。
- 配方保存当前 16 个值，回放保留初态与带 tick 的旋钮事件。导入回放后点击播放或拖动 Timeline。暂停时仍可环视。试验台采用 120 Hz 逻辑时钟，每次单步 2 tick。播放回溯只重建配方，视角、界面选择和声音不入轨。实际刷新率由硬件和负载决定。

## 核验

1. `node unit.mjs` 或 `node verify.mjs --unit` 只用 Node 内置模块，计算 P1–P5 和 P6 的布局及回放。表皮 GLB 的包围盒对应 Draco 解码数据，统一取所有网格的纵向极值。
2. 完整验证需要 Node 22、playwright-core 1.59.1 和 Chromium。将 CHROME_PATH 指向浏览器可执行文件。执行 `node verify.mjs`。可指定参数 webgl、webgpu、capture、ui、summary 分阶段执行，按所列顺序完成。无物理 GPU 的受控环境可显式设 SWIFTSHADER=1，使用软件后端。每次重验会覆盖同名记录与试片，先保留原始副本。按实测模式加 --preview 可隔离总工程外层。
3. 截帧使用纯净态同一台透视相机、同 tick、视口 3840 × 2160、DPR 1。预览由原始 PNG 在浏览器内缩小至 1600 × 900。资源统计记录引擎计数、dispose 事件和节点残留，不能代表浏览器进程全部显存。EVIDENCE.json 包含其他交付文件的 SHA-256，自身除外。
4. `node register.mjs` 预演。核对无误再用 `node register.mjs --apply`。仅替换 M-01 的资源列表和本章四个同名指标，原书 revision 必须为 r2，案例表需存在唯一匹配记录，资源路径为字符串数组，指标表为数组。缺失或未知结构会中止写入。先校验包内摘要，再通过同目录临时文件原子替换。

## 主要文件

- src/design.js 与 src/media.js 负责色彩、曲线、天文、点阵与五态排版
- src/model.js、src/stage.js、src/cut.js、src/plates.js 负责模型、光照、剖切与测绘界面
- src/kinetic.js、src/main.js 负责定步、事件和工作台挂载
- assets/REBUILD.md 记录 Blender 母件、纹理与压缩约定
- explainer.html、SKILL.md、CREDITS.md 收录讲义、操作方法、出处与许可说明
- examples 和 schemas 提供配方及回放样例。assets/codec 中的本地 Draco 1.5.7 解码器沿用 Apache-2.0，许可证见同目录 LICENSE。
