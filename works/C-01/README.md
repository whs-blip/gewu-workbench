# 格物工坊　·　第 13 章 C-01

活态文创五器 · 混光腔原理台 ⇄ 黄昏书房长案　｜　Pack-13　R2

## R2 先看这里

- 从原理页的“馆藏与工艺”进入 records.html，查看七页对读图册。馆藏图、开放实拍素材、当代影人和织锦图样各有来源说明。未经现场测绘或实物打样。
- Hierarchy 新增“近看做法”。可选灵凫、节气灯、茶席、戏匣、茶承。灵凫旁能看到原器的馆藏侧照。五个近景均在原场景里转动，图册内的近景也能回到对应机位。
- 请将 R2 当作完整目录使用，保留 R1 副本。总表修订仍为小写 r2，案例和本次 12 项指标为大写 R2。脚本保留 R1 历史指标，不动 figures。
- Blender 的材质审看布景内嵌九份图像，独立于网页渲染。实际操作、三态证据、时间轴和交互仍以 live.html 为准。

## 启动

保留解压得到的 works/C-01 层级。进入 works/C-01 后，用 Node.js 22 或更新版运行以下命令。正常浏览、单元测试和验包都无需安装 npm 依赖。

```sh
node serve.mjs --open
```

服务只监听本机，自动选空闲端口。若未自动弹出浏览器，打开终端打印的地址。也可运行 `node serve.mjs 8080` 固定端口。请通过本机服务访问，直接双击 HTML 会受模块加载限制。停止服务按 Ctrl+C。

并入总工程时把 works/C-01 放在 Pack-00 的 works 目录下。页面沿用公共 vendor/three、vendor/addons、mark.svg 和 portal/index.html。独立服务找不到公共库时，将同样的请求映射到包内 runtime，并把入口链接导向本案原理页。解码器、木音和贴图均在本地。三维库自带的许可地址和注释不发起网络访问。使用本机中文字体。

## 先做一次

1. 留在小原理台。取 1 毫米，再退到 7 毫米。检验窗左侧始终为 0.6 毫米近贴样，右侧随手调整。点“近看光腔”，再看透视 X。旋动纸厚查看 Profiler。右侧面板可独立滚动。
2. 连线盘出厂已接两路。再接两路触发红线，拆掉一路，然后按行首动作试验。点圆点接线时先演示这一个回应。拦截时暂停所有动力表现。书房收起连线盘，采用固定的日常动作。
3. 切到黄昏书房。拖动窗外天色，或选“看天色渐暗”。开声后拂过宋锦，靠近木鸟，点水。坐标由鼠标射线投到桌面计算，45 厘米为虚拟案面距离。触屏可点器物或 Hierarchy。选择“用麦克风轻吹”才会请求麦克风，授权后最多监听四秒，仅检测音量，不存储或上传。环境声也可能触发。拒绝授权时可照常点水。
4. 鼠标拖动转案，滚轮远近，按坐标轴回正。Scene 显示基准网格，Game 看成品，Dissolve 看球形切面，透视 X 区分古今。Inspector 中可调球心、半径与边缘，保存或读入配方和回放。Console 看操作记录，Profiler 看模型读数。原理页内还可单独调光、试接线。
5. 按 H 隐藏或恢复工作台，按 C 切换声音字幕，Shift+P 直接用 3840×2160 绘图缓冲留影。Still 停止自动播放并抑制点头和位移。可单步看数值。视口左下角的帧率和帧间隔按实际动画帧计算，暂停或样本不足时显示横线。绘制和面数来自当前渲染器计数，包括阴影等绘制过程。

## 深链接

在 live.html 后附加查询串，多项用 & 连接。

| 示例 | 用途 |
| --- | --- |
| ?pose=duck | 近看灵凫。可换为 lamp、silk、opera、bowl 或 bench |
| ?stage=lab | 小原理台，全案机位 |
| ?stage=world&clean=1 | 直接进入无面板书房 |
| ?stage=lab&mode=dissolve&clean=1&tick=360 | 复现试片取景。另两种模式取 game、xray |
| ?asset=procedural | 跳过 GLB，按同一几何定义重建，并读取顶点遮蔽 |
| ?renderer=glsl | WebGL2 · GLSL，默认路径 |
| ?renderer=webgpu | 优先 WebGPU · TSL，浏览器适配器不可用时由三维库尝试 WebGL2 · TSL |
| ?renderer=tsl | 强制 WebGL2 · TSL |
| ?still=1&cc=0 | 静态打开并关闭声音字幕 |

状态按每秒 120 步计算。演示循环 12 秒，每段切景 108 步。播放中按实际时间累计整步，长帧最多纳入 250 毫秒。拖动时间轴会暂停并静音定位。普通记录保留当前 12 秒段，跨段沿用参数，先保存再跨段。暂停或静态切景直接落到终点。演示回放按 events 还原，读入从头播放。声音仅在正向越过触发点时播放，回拖不补发。

## 验收和入册

```sh
node unit.mjs
node verify.mjs
node register.mjs
```

- unit 重算 141 个深度样点、三档纸厚的颜色区间、0 至 48 路供电、48 种配对、灵凫外包尺寸和 1441 个时间点。
- verify 校验整份 EVIDENCE.json 的 SHA-256、包内文件、模型和试片，再把原始浏览器记录与重算结果逐项核对。摘要文件用于检测内容变动，不代表审签。evidence 内保留四张浏览器 4K 原图、五张近景、独立 Cycles 审看图和浏览器原始记录。三态试片均为默认 Lab 机位第 360 步，3.000 秒，像素比 1，直接由浏览器绘制。预览文件不作为验收输入。
- 无参数 register 只打印预演。正式接入前，请确认总目录已有 r2 总表与第 13 章 C-01。运行 `node register.mjs --apply` 重新校验，匹配 schemaVersion 2.0、revision r2 和唯一条目，原位更新案例，按 caseId、revision、metricId 合并本案指标，保留其他记录和全部 figures。锁文件防止同脚本重复写入，临时文件落盘并复核原始内容后同目录改名。未知结构、损坏或并发变更会停止写入。指标状态为 pending-review。
- KNOBS.json 按名称、下限、上限、步长和初值列出中文五元组。schemas 使用 JSON Schema 2020-12 语义。证据值和指标输入可沿 JSON Pointer 对照。数据表中的声级、电压、匀光与眩光代理均由模型推算，色温为设计设定，不能替代仪表。青绿轮廓为据藏品观察绘出的示意线，只有外包尺寸和高长比做数值检验。

## 从副本重新取证

构建说明见 assets/REBUILD.md。以下命令会覆盖副本里的证据。测试环境另需 Playwright 与可用 Chromium、ImageMagick。可设置 CHROME_BIN 指向本机 Chromium。录制前安装中文字体。实测环境为 Chromium 149 与 SwiftShader，测试指定软件渲染以便在无显示器的环境里运行。P6 统计同一 WebGL2 渲染器十轮装卸时的几何、纹理、音源和音频上下文，未检查系统总内存。没有使用物理麦克风或独显验收。

```sh
node browser-test.mjs all
for m in game dissolve xray world
do
  magick "evidence/$m.png" -resize 1280x720 -quality 93 "assets/previews/$m.webp"
done
for m in duck lamp silk opera bowl
do
  magick "evidence/detail-$m.png" -quality 92 "assets/previews/$m.webp"
done
node assets/preview.mjs
node collect.mjs
node verify.mjs
```

单跑时可将 all 换为 cycles、shots、studies 或 probes。collect 仅在原始记录和单元断言全部通过时生成证据与摘要。请勿对收到的交付包直接重签摘要。无需重新生成证据就能运行案例及预演注册。
