# B-01　手性晶格与宋瓷冰裂

Pack-01 / 第 1 章 · 导论篇　·　技能名 `aesthetic-deconstruct`

从上海交通大学 ×《Science》125 个科学问题（2021）的化学第 5 问 **“Why does life require chirality?”** 出发，把“镜像不可重合”“旋光与对映体过量”“胎釉热失配开冰裂”“真实画布明度与留白”做成同一机位下的实时对照。

- 3D 工作台：[live.html](./live.html)
- 原理实验页：[explainer.html](./explainer.html)
- 3 张同一步原生 4K 试片：[game.png](./evidence/game.png)、[dissolve.png](./evidence/dissolve.png)、[xray.png](./evidence/xray.png)
- 完整自动验收记录：[report.json](./evidence/report.json)；纯 Node 记录：[unit.json](./evidence/unit.json)

![暗房态](assets/previews/game.webp)

## 观看

先按项目根目录的启动方式运行只读服务，再打开 `works/B-01/live.html`。如果从项目根目录使用总工程自带服务：

```sh
node serve.mjs --open
```

常规交互不安装任何依赖；运行时没有 CDN、远程字体或在线 API。

| 操作 | 体验 |
|---|---|
| **显影开片** / 空格 | 从同一初态重新计时；`g(t)=1−exp(−t/2.40 s)`，tick 固定为 1/120 s |
| **暗房 / 溶解 / Scene** | 球形溶解场；球内保留 PBR 器物，球外出现三维手性点阵与 Voronoi 冰裂骨架 |
| **X** 或「透视」 | 三分线、黄金螺旋、2400 K 光路、釉面反射/内部折射向量、镜面对映面与旋光读数 |
| **均值坍缩注入** | 从 0% 连续推到 100%，观察紫/青平光、环境反射与粗糙度均质化如何吞掉留白 |
| **手性对称破缺度** | 对映体过量 ee；驱动互反手性点阵与检偏指针，默认 +0.35 |
| **配方** | baseline / quiet / clean / cut / collapse；cut 可切到平面检测场 |
| **控制台回归** | `window.remount()` 连续 10 次，旧画面、声部和 GPU 资源全部释放 |

## 读数是真的

每 4 帧（4K 采集时每帧）把 GPU 画布真实下采样到 **160 × 90**，读取像素后计算 32 阶 L* 直方图、低明度留白（L* < 22）、`(Y_p98 + 0.05)/(Y_p15 + 0.05)` 分位对比与 CIELAB ΔL*。DOM 题签和林下 HUD 不计入像素。

默认导演机位、tick 360（3.000 s）、3840 × 2160 视口下，`assets/optical-metrics.json` 的实测为：

| 同一相机、同一步 | 暗房态 0% | 均值坍缩 90% |
|---|---:|---:|
| 低明度留白 L* < 22 | **67.51%** | **19.91%** |
| Y 分位对比 | **7.82** | **6.60** |
| 32 阶直方图重心 L* | **13.34** | **42.04** |
| CIELAB ΔL* | **64.89** | **54.66** |

这组数据在本次自动验收中由 `WebGPU · TSL` 路径产生。`(Y_p98+0.05)/(Y_p15+0.05)` 是把 WCAG 2.2 相对亮度公式用于真实像素分位的诊断量，**不是**对文本/界面合规性的判定；CIELAB ΔL* 也不是 WCAG 对比度。

## 科学边界

- 瓶子、左右对映 α-石英簇、酒石酸样品、黄铜偏振仪与玄武岩台是课程原创程序化资产，**不是**馆藏文物测绘或材料试验报告。
- 2400 K 准直灯是黑体艺术光源；X-Ray 中的检偏角按钠 D 线、20% w/v 水溶液、l = 1 dm、c = 0.20 g/mL、`[α]D = +12.0°`（PubChem CID 444305 / EU 231/2012 的代表值）计算，是**教学计算与指针示意**，不是该装置的实测旋光值。
- `E = 70 GPa`、`ν = 0.22` 及其热度对照是 silicate glass 示例量级，仅用于显示 Δα、ΔT 与开裂风险的方向性，不是汝窑釉料实测。
- “埏埴以为器，当其无，有器之用”（《道德经·第十一章》）与“瞻彼阕者，虚室生白，吉祥止止”（《庄子·人间世》）只作哲学观照；本作品不将现代光学、热学或统计方程归为古人预言。

详见 [SKILL.md](./SKILL.md) 与 [CREDITS.md](./CREDITS.md)。

## 验证

本包由 `verify.mjs` 自检；浏览器部分需要项目根目录安装 Playwright。`--unit` 只需要 Node。

```sh
node works/B-01/verify.mjs --unit
node works/B-01/verify.mjs
```

默认完整验收覆盖：

- 旋光、热失配、WCAG / CIELAB、Fresnel 与 2400 K 黑体色度公式；
- 15 个参数、Schema、示例配方与回放；`SKILL.md` 五段与 `CREDITS.md` 三类来源；
- 19 个资产文件的 SHA-256、GLB 的 122,722 个三角面 / 42 个图元 / 49 个节点、10 个材质与 0 张内嵌图；
- 浏览器遍历 GLB：全部非运行时网格挂在六个支撑组下；器足与台面、玻璃皿、石英样品台与台基的接触高度；面积加权法线与逐面法线的一致性；
- WebGL2 · GLSL、WebGPU · TSL、WebGL2 · TSL（nodes）与同源参数化降级；
- 真画布 0% / 90% 光学对照，三态同一步 3840 × 2160 试片与同机位断言；
- `window.remount()` 十次卸载与重建、移动端冒烟、WebAudio 两个合成声部。

最近一次完整验收录入 [report.json](./evidence/report.json) 与 [capture.json](./evidence/capture.json)：13/13 项通过，浏览器日志无错误、无警告、无跳过。不同 GPU/浏览器下像素统计会有小幅差异，本包只声明本次自动记录。

## 目录

| 路径 | 内容 |
|---|---|
| `live.html`、`src/` | 3D 工作台；引擎、场景、材质、时间轴、程序化替代与真实像素分析 |
| `explainer.html`、`src/explainer.js` | 旋光、热失配、WCAG/CIELAB、预测与实测直方图的交互原理页 |
| `assets/` | Blender 工程、构建/贴图脚本、Draco GLB、WebP PBR、`vertex-ao.bin`、`asset-manifest.json`、预览与实测 JSON |
| `examples/`、`schemas/` | 配方、回放与两份 JSON Schema |
| `evidence/` | 4K 试片、相机快照、光学实测与验收记录 |
| `KNOBS.json` | 15 个参数：6 个主旋钮、9 个扫描/声量控制 |
| `SKILL.md`、`CREDITS.md` | 五段式技能文档与三类溯源台账 |
| `verify.mjs` | 纯 Node 单元检查和浏览器验收 |
| `assets/REBUILD.md` | 从 Blender 与程序化贴图重建资产的步骤 |
