# 端稳了！　R2.3

《智能艺术与创新设计》 · 格物工坊 · 第一篇创新游戏双主案之二

完整解压后，双击本目录的 **index.html**。无需登录、联网或安装依赖。保留 labs 和 special 两个目录的相对位置。微台由首页「惯性微台」进入，或打开 ../../labs/tray-inertia/index.html。**explainer.html** 汇集玩法、微台、对照图和三段影片。

## 先端一碗

第一关沿过道向下走。快到招手的食客前先松手，让阿满滑完最后一段。第二关只收窄通道。第三关在空出的右侧通道前停下，等移凳让开再向右走。托盘宽 1.26 米，三关都一样。

| 操作 | 用途 |
| --- | --- |
| 方向键或 WASD | 按住加速，松手滑行。演示中可直接接管 |
| 鼠标按住拖动 | 拖动方向控制移动，松开减速 |
| 单指触屏 | 左侧约三成区域拖动控制方向，右侧按住跟随上移后的目标点 |
| 空格或回车 | 开始、暂停、送达后进下一关、洒汤后再来 |
| R · 1 / 2 / 3 | 重来或切关 |
| M · B · C | 开关总声、单独切配乐、切声音字幕。初始静音 |
| Tab · Esc | 打开手记，两页设定与热区图；退出当前页或暂停 |
| X | 行走中打开教学剖面。换纸块、定格、试错位均可随时恢复 |
| V · H | 近景和全景切换、收起界面 |
| J / K | 急转角抢行与等凳子移开 |
| U / I | 复演只差一个物理步的两次接汤 |

本机首次碰壁、洒汤点仅记录手动回合各自第一次发生的位置，按关卡保留最近 160 条事件。浏览器允许时保存在 localStorage 的 gw.tray.r23 键中。自动寻路和对照脚本另行计算。关闭存储权限仍能游玩。触屏遮挡图使用同一落指点仿真。请勿将其当作真人实验。

## 出版与放映

- evidence/entrance.png、gameplay.png、dissolve.png 分别为入口、大厅、汤花越沿。
- evidence/four-states.png、levels-topdown.png、xray-hitbox.png、touch-compare.png 对应第 5 至 8 章，lab.png 为配套微台。八张文件均为 3840 × 2160。游戏按 3840 × 2160 画布输出，微台按 1920 × 1080 布局和双倍设备像素输出。原画素材有各自的固有分辨率。
- evidence/video/ 内含晚市实机、四倍慢放的新旧动作对照、两次救回时机对照。影片由固定输入驱动游戏录制并剪辑，带混音，不是玩家实测。新旧对照保留前版动作供比较。
- evidence/logs/ 收录镜头及时间记录。assets/audio/masters/ 中的四条 WAV 和总混供剪辑。程序使用同目录上层的本地 MP3。
- assets/art/ 是运行使用的透明角色图集、场景层和插画。assets/previews/ 与微台 preview.webp 为导览缩略图。

## 本地运行与复验

双击模式适合直接试玩。也可以在解压根目录用 Node.js 18 或更新版本执行以下命令。

```sh
node special/steady-tray/serve.mjs
```

游戏为 http://127.0.0.1:4173/special/steady-tray/ ，微台为 http://127.0.0.1:4173/labs/tray-inertia/ 。服务只监听回环地址。已有总工程服务时直接把两个子目录并入即可。为适配便携运行，两端 index.html 均由源文件生成，修改后重新构建。

```sh
node special/steady-tray/build.mjs
node special/steady-tray/verify.mjs --unit
node special/steady-tray/verify.mjs --software
```

构建和单元测试只需 Node。浏览器回归另需可解析的 playwright 和 Chromium。可用 CHROMIUM_PATH 指向本机浏览器。加 --capture 需要 sharp，将重新截取图版并更新 WebP。加 --record 才覆盖 EVIDENCE.json。本轮复验使用 Node 24、Playwright 1.62.1 和 sharp 0.35.6。持续集成可用 tests/unit.mjs 单独校验物理。SHA256SUMS 从解压根目录校验，重建后原校验清单仅适用于交付原件。

## 教学接入

- ?level=3&watch&xray 可直接进入第三关演示并打开剖面。?book 和 ?levels 进入两种手记页。?plate=four-states 支持其余三种教学图版文件名去掉扩展名。
- ?manual 由测试脚本逐步推进。window.__TRAY__ 暴露 setLevel、action、advance、draw、showPlate、telemetry、dispose 和 remount。window.__TRAY_R2__ 兼容演示回放。微台用 window.__TRAY_LAB__.getState() 检查三个练习。
- 物理由 ../../labs/tray-inertia/sim.js 统一定义。src/motion.js、action.js 和 soup.js 管理动作、托盘和汤水表现，foley.js 管理声音，bridge.js 和 lesson.js 连接课堂演示。
- 软件浏览器回归覆盖横竖屏、触控模拟和资源释放。它不代表实体手机的触感、振动、稳定帧率或堆内存表现。
