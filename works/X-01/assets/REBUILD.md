# 格物美术馆 · 在副本中重建

以下命令从 works/X-01 启动。离线运行成品只需要 Node 与浏览器。重建需 Node 22.12 或更新版本、含 glTF Draco 导出器的 Blender 5.0.1、Python 3、NumPy、SciPy 和 Pillow，重新实跑需 Playwright 与 Chromium。依赖安装在案例目录外。建议输出到工程根的 fu-results，避免混入清单。

## 材质与毫米模型

```sh
mkdir -p ../../fu-results
python3 assets/textures.py
node assets/sfx.mjs
node --experimental-loader ./assets/resolve.mjs assets/export.mjs ../../fu-results/form.json
blender -t 6 -b -noaudio --python-exit-code 1 -P assets/build_assets.py -- "$PWD/../../fu-results/form.json"
```

形体使用 X 长、Y 高、Z 宽，进 Blender 时转换轴向。form.mjs 用实测轮廓参照、截面表和曲线扫掠构造灵凫。鸟的交换尺寸为 132 × 112 × 58 mm，按 X、Y、Z 顺序。展桌等长展示用 0.345/132 作为缩放因子。翅膀和头部分组单独绕支点旋转。hall.mjs 按米绘制，导出以 1:100 模型摆在灵凫旁，坐标乘 10 再沿 X 平移 165。运行时按分组逆变换。展台、混凝土楼板、木构、侧墙与屋顶存入 Draco 网格。门扇、游戏水殿、灯、画、地贴、图表与动态管线由 room.mjs 装配。

Blender 先建三角网格加速树。以 24 个方向中朝向法线一侧的样本按余弦加权，在 29 个交换单位内估计遮蔽。在命中点向参考光源检查可见性，以表面反照率估一次漫反射。初版日志记录 177192 个顶点，104900 个间接光命中样本。这个中性烘焙只近似静态明暗，移动部件和实时光源在浏览器内另算。vertex-ao.bin 的 FU01 后接小端 uint32 计数，每条记录为三个小端 int16，表示百分之一交换单位坐标，再接一个 uint8 明暗值。Draco 级别 6，位置量化 16 位，纹理坐标 14 位。压缩改变编号，浏览器按位置查找，未命中时优先使用顶点颜色。

textures.py 创建混凝土灰阶、螺栓孔、水磨石碎粒、抛光、微焦切边和青铜拉丝层。diff、nor_gl、rough、room.hdr、brush.woff、馆藏侧照和原创山水底画是本地输入。山水底画为生成式绘画素材，长卷经过 3840 × 2160 画布排版并附加独立的考据图层和数值扇面。它和运行中原生 4K 摄影输出分开。入口未就绪时暂用 entrance、threshold、painting 及近景底图，交互画面与留影用真实三维重绘。sfx.mjs 固定种子生成木响与摩擦声，音量和字幕由状态控制。

## 实跑与留影

```sh
export FU_OUTPUT="$PWD/../../fu-results"
node browser-test.mjs
node browser-test.mjs --life
node browser-test.mjs --capture
node tests/island.mjs
for mode in game dissolve xray world
do
  magick "$FU_OUTPUT/$mode.png" -resize 1280x720 -quality 93 "assets/previews/$mode.webp"
done
magick "$FU_OUTPUT/bird.png" -resize 1280x720 -quality 94 assets/previews/bird.webp
sha256sum CREDITS.md > CREDITS.sha256
node collect.mjs "$FU_OUTPUT"
node unit.mjs
node verify.mjs
node register.mjs
```

CHROME 可指定本地 Chromium 完整路径。设 CPU_RENDER=1 可使用 Chromium 软件渲染，实测使用该方式。正式展机请用实际驱动另测。测试各自创建本机服务与临时浏览器。常规测试包含一次完整 30 秒计时，空白栏位不填写。--life 创建和销毁三种后端各十次。--capture 先暂停并定位再读回 PNG。island 在首次加载后关闭上下文网络，验证点火、开声、自治、归位及 4K 近拍。不要并发运行计时任务。四图原片与数值、浏览器、断网和生命周期报告经 collect 汇入证据，所有输出应与同版代码一同归档。

辅助缩图 entryUI、labUI、phoneUI、folioUI、closeUI 记录 UI 外观，测试会在输出目录保存它们。改版后再用 ImageMagick 从相应 PNG 生成 WebP。修改字体覆盖范围需要完整的 Ma Shan Zheng 字库与 fonttools。原图、生成底画与第三方许可见 CREDITS.md。

