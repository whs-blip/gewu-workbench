# 候息 ｜ 在副本中重建

以下命令从 works/C-03 执行。R1 的运行和校验只需要本地浏览器与 Node。修改源资产时建议复制一份目录，在副本中操作。重建输出、新依赖和临时文件放在案例目录之外，避免混入清单。

## 一　毫米网格和材质

使用 Node.js 22.12 或较新的版本、Python 3 及 NumPy、Pillow、SciPy，另备自带 glTF 和 Draco 导出器的 Blender 5.0.1。模型的运行坐标为 X 长、Y 高、Z 宽。鸟体的归一化包围盒为 132 × 112 × 58。电子工位的 kit 分组在交换网格中向 X 平移 147 毫米，加载后移回装配位置。

```sh
mkdir -p ../../fu-results
python3 assets/textures.py
node --experimental-loader ./assets/resolve.mjs assets/export.mjs ../../fu-results/form.json
blender -t 6 -b -noaudio --python-exit-code 1 -P assets/build_assets.py -- "$PWD/../../fu-results/form.json"
```

form.mjs 给出器身、提梁、尾羽、双足、暗窗和活动部件。electronics.mjs 给出电路模型、引脚排布和悬线端点。编织软线沿悬链线采样并在端子处折回。bench.mjs 在浏览器里组装实验台、波形、标注和动态电流点。room.mjs 负责书案、稿纸、灯、窗与时辰。浏览器用同一份形体函数提供程序网格回退。

textures.py 以固定种子生成宣纸、焦边、金属包浆、编织层和阻焊层。胡桃木的 diff、nor_gl、rough 以及竹景、room.hdr、声音和字库属于随包输入，不由该脚本重画。Blender 工程打包主要材质图，运行时由 engine.mjs 给 Draco 几何分配本地 PBR 材质。

Blender 对 189104 个顶点建立三角网格加速树。从 24 个球面方向取朝外样本，按法向夹角加权，在 29 mm 半径内求遮挡。在命中表面再向参考窗投射可见性光线，按反照率亮度与受光角度累加一次漫反射。R1 得到 170407 个可见反射样本。它是静态中性明暗近似，写入 Bounce 与 vertex-ao.bin。窗色、动态阴影和环境反射由运行时计算。该文件头为 FU01 与小端 uint32 顶点数，每条记录为三个小端 int16 坐标，精度 0.01 mm，随后一个 uint8 明暗值。GLB 采用 Draco 压缩级别 6，位置 16 位、纹理坐标 14 位。不能按压缩后的顶点序号直接查原表。

## 二　固件

在 Arduino CLI 可用且已安装 esp32:esp32 3.0.7 的环境下运行。第二条使用本机 C++17 编译器，包含同一份草图，跳过硬件外设入口，核对模拟输入、定时、驱动和亮度。

```sh
arduino-cli compile --fqbn esp32:esp32:esp32c3 --build-path "$PWD/../../fu-results/fw" firmware/houxi
node tests/parity.mjs
```

若改了草图，用新生成的编译输出、核心版本、源文件 SHA-256、二进制文件大小与 SHA-256 更新 firmware/build.json，并将对拍的标准输出写入 firmware/parity.json。编译生成物不进入交付包。不能把主机对拍记为实物测试。

## 三　重跑浏览器

测试依赖 Playwright 与 Chromium，安装在外层工作区即可。生成程序不需要网络。若 Chromium 另有位置，用 CHROME 环境变量指定可执行文件。下面给出 Linux 下复现软件渲染路径的命令。测试服务自动选择本机空闲端口，拦截并记录非本机请求。WebGPU 后端缺失会使指定路径校验失败。

```sh
export CPU_RENDER=1
export FU_OUTPUT="$PWD/../../fu-results"
node browser-test.mjs
node browser-test.mjs --life
node browser-test.mjs --capture
for mode in game dissolve xray world
do
  magick "$FU_OUTPUT/$mode.png" -resize 1280x720 -quality 92 "assets/previews/$mode.webp"
done
```

三轮分别产出 browser.json、life-gl.json / life-gpu.json / life-tsl.json、shots.json 与四张原生 PNG。ImageMagick 只为预览图缩小尺寸。原图使用固定 DPR 1 的 3840 × 2160 渲染缓冲，叠加暗角与典籍原句。三张原理台图冻结同一时刻、相机矩阵和投影。world 用暮色书斋机位。front、lab、phone、scroll 为另存的操作界面预览。

## 四　封存和复核

```sh
node collect.mjs "$FU_OUTPUT"
node unit.mjs
node verify.mjs
node register.mjs
```

collect.mjs 读取以上结果，复制原图、生成资产清单、指标、逐文件 SHA-256 和 EVIDENCE.json 全文摘要。随后不要改动包内文件。核验以这一版证据为准。不同浏览器、GPU 与字体栅格器可能产生不同像素，重拍后需重新封存。
