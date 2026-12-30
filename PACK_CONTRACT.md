# 后续章节接入协议　/　Pack-00 r3

本页说明如何把独立作品接入工作台。现有可运行范例是 `src/main.js`、`src/calibration.js` 与 `src/bell-motion.js`。请保留根目录校准件作为回归样本。r3 在完全向后兼容 r2 的前提下，新增教学深链接、声音字幕无障碍通道、纯净观展态 4K 留影导出与动态视口自适应契约。

## 1　先登记目录，再核实可用性

`book_truth.json` 的 `cases` 保存章节及依赖，`portal/registry.json` 只规定顺序。以 B-01 为例，作品目录为 `works/B-01/`，入口是 `live.html`，同级至少提供 `explainer.html`、`KNOBS.json`、`SKILL.md`、`CREDITS.md`、`verify.mjs`。将作品的脚本、模型和贴图追加到该案例的 `resources`，路径相对整包根。实装后记录 `revision`、证据路径 `evidence` 及人工复核状态 `reviewed`。未挂载或缺依赖时不借用其他案例的画面。

复用根目录 `live.html` 的 DOM 骨架和控件 ID。在二级作品目录中，公共样式、import map、门户和图标用 `../../` 前缀，作品自己的启动脚本、原理页、参数表仍按当前目录定位。Three.js、TSL 与所有 addons 必须共用同一发行版。品牌改动只在 `portal/brand.js`。

## 2　一次只挂载一个实例

| 调用方 | 契约 |
|---|---|
| `new EngineShell().mount({build,defs,kind,program})` | 等待异步完成。`defs` 读取本章参数，并以同一对象公开为 `window.KNOBS`。`kind` 取 auto、webgpu、nodes、webgl。 |
| `build()` | 返回带稳定且唯一节点名的 Three.js `root`、来源文字 `source`、`pose(state,xray,knobs)`、`snapshot()`、`restore(value)`。可提供辅助层 `overlay`、材质对象 `roughnessTarget`、动态节点 `dynamic`、`moved`、`resetNode`、`onHit`、`captionForHit(hit)`、纯净态题跋 `epigraph` 和 `dispose`。显隐与声部须同步。 |
| `program` | 提供本案 id、Timeline、preset、validate、resetKey、release 和 recipes。控件方案与配方下拉的键对应。课堂用摆动模型见 `shared/timeline.js`。其他物理系统应提供自己的同接口时间轴与编码器，替换相应的校验 Schema。 |
| `Timeline` | 接收首份配方，提供 `s`、`values`、`tape`、`samples` 与 `reset/input/step/seek/load`。步号从零开始。每次固定步返回 `{hit,changed}`。校准模型的状态含 tick、theta、hits 和 last。事件含 id、tick、time、speed、point。 |
| `applyInput(event)` | 支持 knob、mode、strike、seek、play、pause、step。参数事件提交 `key` 和 `value`，机位提交 `value`，跳转提交 `tick`。回放输入保留同一步的 seq 顺序。 |
| `step() / render()` | 外部验收先 `suspend(true)`。每次 `step()` 推进 1/120 秒。`applyInput({type:'step'})` 推进两步并暂停。`render()` 只绘制当前帧，返回真实渲染统计。`suspend(false)` 恢复帧调度。 |
| `snapshot() / restore(s)` | 进程内快照恢复节点变换、材质、镜头、初态、事件序列、累加器和当前步，停在该步，不重发旧声。对外只交换经校验的配方和回放文件。 |
| `getDeepLink(opts)` / `?stage=` | 底座自动解析并生成教学节点深链接，支持 `?stage=<recipeKey>&mode=<scene\|game\|dissolve>&xray=1&clean=1&captions=1`（与 `#p=` 配方锚点完全兼容）。供课堂直达特定工况与二维码分享，且任一直达入口不得出现无反馈“死键”。 |
| `setCaptions(on)` / `emitCaption(text)` | 声音字幕无障碍通道（快捷键 `C` 切换，或通过 `?captions=1` 默认开启）。当静音、听障辅助或 75 dB(A) 展厅环境开启时，物理碰撞、声部试听与环境声床变化以 `aria-live="polite"` 柔和呈现，纯净态下依然可见。 |
| `captureStill(opts)` | 纯净观展态与调试态均支持一键 4K 留影导出（快捷键 `Shift+P`，默认 `3840 × 2160` PNG，可选叠加极克制题跋与配方摘要，不破坏当前视口缓冲、镜头与时间步状态）。 |
| 动态视口自适应 | 底座挂载 `ResizeObserver` 监听 `#viewport` 尺寸变动，横竖屏切换或缩放窗口时即时重算绘图缓冲区与相机宽高比，并在 `dispose()` 时断开观察器。 |
| `await dispose()` | 退出前释放事件、观察器、帧循环、动态注入的观展/字幕节点、声部和独占 GPU 资源，销毁该章 DOM，再挂下一章。当前范例的 `window.remount()` 可供十次回归。 |

每个参数提供 label、min、max、step、default、unit，保持数值类型。沿用扫描和声音控件时保留 radius、cx、cy、cz、azimuth、elevation、noise、burn、volume。世界坐标为米，Y 向上，噪声和位移从 mm 转为 m。为 `shell.profiler` 赋值一个接收 canvas 和 state 的函数可替换分析器绘图，监听自身状态进行直方图、回环或其他测量。没有该回调时显示摆角与碰撞样本。

## 3　交付与核验

`SKILL.md` 的 YAML 元数据给出名称和使用条件，正文分元数据、设计原则、置顶参数表、禁区红线、边界验收断言。署名与许可在 `CREDITS.md` 明列。新增数值用 `caseId + metricId + revision` 登记，公式、设计值与实测分开。图号以 `figure_manifest.json` 为准。

先运行本章验证（含动态视口缩放与十次重挂卸载零泄漏回归），保留旧版可信清单。检查差异并完成版本复核后才运行 `node portal/manifest.mjs` 建立本地发布候选，再用 `node portal/manifest.mjs --check` 独立复算。新建清单不会自动授予出版批准。门户只探测清单中存在的资源，新增作品未登记或未刷新清单时不会误报为可用。`evidence/` 属于本机运行输出，章节若要登记可发布证据，放入随章独立目录并写入 `evidence` 字段。
