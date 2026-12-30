# 子夜水闸 · 观澜守夜

格物工坊 G-I 独立兼容版 R2 · 无字闸徽。解压后保留 labs 与 special 的相对位置。成品只写入这两个目录里的 recoil-risk 和 tide-station 支线。

## 本地启动

在解压根目录打开终端。使用 Node.js 24 或更新版本。

```sh
node special/tide-station/serve.mjs
```

- 打开 [水闸入口](http://127.0.0.1:8080/special/tide-station/) 或 [临界微台](http://127.0.0.1:8080/labs/recoil-risk/)。
- 端口已占用时，在命令末尾加空格与新的端口号，例如 8090。服务器只监听本机。按 Ctrl+C 退出。
- 已有静态服务器也可直接托管解压根目录。ES 模块、解码器和二进制资源需要 HTTP，双击 HTML 会受浏览器本地文件限制。运行作品无需 npm 下载、外网、账号或建模环境。

## 第一次守闸

1. 在微台点“双轨对比”（窄屏为“对比重放”），看完两股水。分别调一次阻尼与阶梯，点击金核两次后按 B。右上角进入实景会带上两个旋钮的值。
2. 入口选择“守闸”。六秒内先看上方翻牌，按空格或点红杆提前启波。鼠标直接点目标可以稳控，拖动是转头。空格、F、J 按准星发射。命中金核加倍，断木要打两次。撞闸会冲掉待入账分，入库的分保留到本局结束。
3. 攒到 ×2 就能完成第一次存分任务。按 B 随时都能收手。点进阶提示或顶部阶段名切换为三闸，每次切换阶段都开新局。看闸徽上方的青玉水珠辨认闸门。中央一颗，左侧两颗，右侧三颗。
4. 三闸时用 G 直接抛导流标，或选 3 后发射。光圈每 18 秒换位。2 投出减速锚，落水后穹顶维持 4.2 秒。切回 1 点射。×5 起每击充四分之一，满后按 T 缓流 7.5 秒。B 存分保留电量。
5. 观摩中拖动、点画面或按玩法键即可接管。建筑漫游没有异常体。拱顶的守闸总牌与手持背屏始终属于场景本身。

| 操作 | 效果 |
| --- | --- |
| WASD、方向键、Q / E | 移动与转向。漫游可左右走满 20 米 |
| L、Esc | 请求或退出指针锁。默认无需锁定 |
| 触屏、手柄 | 单指拖动转头，点按稳控，双指辅助移动。左摇杆移动，右摇杆转头，右扳机稳控，A 存分，B 聚流，Y 过载 |
| Tab、P | 开合守闸卷、暂停。打开手册期间不补算旧时间 |
| C、H、X | 声音字幕、隐藏界面、教学剖面 |
| Shift+P | 按 3840×2160 重新绘制，下载带本局信息的 PNG |
| 守闸卷内的静止档 | 停止转头滞后、步行晃动、翻牌晃动和镜头后坐，抑制闪电 |

浏览器通常要等一次点击或按键才允许出声。声场完全在本机计算。若系统没有离线中文朗读声线，站内播报使用双音提示和字幕。声音字幕默认开启。无声展览时可把六轨都拉到零。手柄、触屏硬件、真实展厅声压与独立显卡需现场确认。

## 入口和数据

- [单闸守夜](./?mode=play&stage=single-gate)、[三闸观摩](./?mode=watch&stage=multi-gate)、[今日同种](./?mode=play&daily=1)、[建筑漫游](./?mode=explore)、[临界剖面](./?mode=play&xray=1)、[原理与考据](explainer.html)。live.html 保留查询参数跳转。
- 可指定 tier=high、med、low。默认按逻辑核心数选中档或低档。自动缩放只调整绘制像素，不改视场比例。fixed=1 禁止自动缩放。backend=webgl2 强制 GLSL，默认优先 WebGPU。实际选择见 X。
- daily=1 按 UTC+8 当地日期取种，普通局可用 seed 指定。今日同种只固定生成序列，不上传成绩。asset=procedural 从工艺图重建，复用本地贴图。
- KNOBS.json 每项依次是中文名、下限、上限、初值和步长。examples/preset.json 是单闸参数。examples/replay.json 以秒为时间单位，事件间用 advance 推进固定步，再调用同名动作。它演示两次点核与一次存分。
- 水闸的 window.__TIDE_STATION__ 提供 mode、stage、armed、tool、activeTargets、beaconActive、ledger 和 telemetry。可调用 setMode、setStage、setTool、setTier、setXray、setOptics、arm、spawnNow、fireAtNearest、deployBeacon、bank、triggerOverdrive。setOptics(0) 关闭全部光效，或传入含 drops、vignette、dispersion、bloom、volume、lightning 的部分对象。manual=1 暂停自动循环，advance(seconds) 推进模拟，render() 立即重绘，measure(n) 等待各帧绘制完成并采样。
- 微台的 window.__RECOIL_LAB__ 有 getState、fireFirstTarget 与 bank。两端共用 labs/recoil-risk/sim.js 的纯函数。

## 合并与复验

本轮采用独立兼容包。默认从 runtime 读取 Three.js r187、解码器、输入与品牌模块。合入已有工程后可加 base=project，改读工程的 vendor/three/build、vendor/three/examples/jsm、shared/ext 和 portal/brand.js。共享扩展按导出签名选择，缺少契约时回到随包实现。原工程未随本轮提供，合并方的目录约定、原版清单与参考作对照没有联验。

从解压根目录运行下列检查。本地清单校验器只检查本支线资产、Draco 分组、顶点数、旋钮与入口。完整验机需要本机已有 Playwright 与 Chromium，在无图形设备的测试机上可加 --software 复现 SwiftShader 路径。可用 CHROMIUM_PATH 指向浏览器。执行完整验机会刷新 EVIDENCE.json 与 evidence 下的试片，建议在副本操作。

```sh
node special/tide-station/tests/unit.mjs
node special/tide-station/verify.mjs --unit
node special/tide-station/runtime/portal/manifest.mjs --check
node special/tide-station/verify.mjs
```

分组复验可传 --only=test、--only=engine、--only=mount 或 --only=shots，各组结果写入 run-组名.json。发行包将各组的原始读数、警告与截帧哈希汇总到 EVIDENCE.json。主场统计在后处理之前读取，WebGPU 排除自动输出三角形。低档和全零光效不提交自定义后处理，中高档即使光效归零仍保留独立镜像。单项雨滴、暗角、色散和闪电在最终合成着色器内按开关移除，统计的是实际提交的趟数。

本次验机由 Chromium 在 SwiftShader 上完成。WebGL2 与 WebGPU 分别在中档和低档采样。帧时间从发起绘制到读取像素或等待队列完成，包含同步开销。4K 剖面留有当前软件设备的实测数字。其余固定步截图的 samples 为零，表示只取画面。展机帧率仍需在硬件上实测，核显目标为 30 fps。卸载检查覆盖应用持有的画布、动画循环、事件监听和 Three.js 的几何体与纹理计数，未做驱动级内存分析。

## R2 原生画面

本次截图用固定种子 1503 与 120 Hz 子步调度。截图脚本运行发行页面，在高档 WebGL2 下将视窗、主画布和 PNG 同时核对为 3840 × 2160。没有合成界面或对图像放大。具体操作顺序见 verify.mjs 的 shots 部分。

| 画面 | 复现场景 |
| --- | --- |
| [首帧入口](evidence/landing.png) | 资源就绪后的第一屏，保留签牌与总牌 |
| [实战守夜](evidence/game.png) | 进入三闸，脚本调用出怪和近目标稳控，先入库一次，再积攒至 ×2 |
| [X 白盒剖面](evidence/xray.png) | 同一局按 X，把阻尼调至 0.36，按 G 聚流，读取 4 个完整渲染帧的统计值 |
| [金核命中](evidence/dissolve.png) | 单闸按 H 隐藏界面，侧移后对准金核，用空格命中，推进 0.14 秒 |

assets/previews 中另存本轮美术审阅用的仪器、守闸卷、临界台、开闸与三枚闸徽特写。开闸与闸徽特写保留审阅时的机位，拍摄于垂缆净空调整前。闸徽为卷浪浮雕与青玉镶座。重建流程见 [资产说明](assets/REBUILD.md)。若修改代码或模型，请在副本重新生成读数与预览。
