# 重新制件与验收

从 works/C-02 执行以下命令。把临时目录放在案例目录外。离线运行本成品无需 Blender、Python 或 Playwright。

## 造型与材料

基准工具为 Node 24、Blender 5.0.1、Python 3.12、NumPy、SciPy、Pillow。将 Blender 命令换为本机的 5.x 路径。原包内的实拍木纹、法线、粗糙度、环境图、竹林、音效、字体和馆藏图是本地输入。textures.py 使用固定种子重算纸张、金属包浆和焦边。无需下载外部文件。

```sh
mkdir -p ../../fu-results
python3 assets/textures.py
python3 assets/patina.py
node assets/tones.cjs
node --experimental-loader ./assets/resolve.mjs assets/export.mjs ../../fu-results/form.json
blender -b -t 6 -noaudio --python-exit-code 1 -P assets/build_assets.py -- ../../fu-results/form.json
```

form.mjs 是几何母版。网页版按需直接建模，离线脚本把同一组顶点、三角面和 UV 导入 Blender。单位为毫米。网页坐标为 X 长、Y 高、Z 宽。Blender 文件采用 X、−Z、Y，场景单位比例 0.001。坐标在导出时换回网页轴向。装配零位包络为 132 × 58 × 112 毫米。16 位 Draco 量化后允许单边 0.01 毫米的数值误差。木片、口沿、提梁、羽翼与装饰是静态源件，动作、机构、书房、光线和雕窗由 engine.mjs 与 room.mjs 增建。

用组装状态的三角面构建 BVH。每个顶点向 24 个球面方向发射上半球有效射线，按法向余弦和遮挡距离估算漫反射可见度与回光下限。以顶点色及 vertex-ao.bin 双存，作为静态间接明暗。它不包含动态多次反弹的路径追踪解。二进制依次为 FU01、四字节小端顶点数、逐点小端三组 int16 坐标和一个 uint8 遮蔽值。坐标单位为 0.01 毫米。运行时按空间位置匹配 Draco 重排顶点。光路变化由实时阴影和环境反射承担。GLB 仅内嵌基础色和顶点色，PBR 贴图由网页按网格名称绑定，源文件内打包木纹与环境贴图。

## 重新导出贴腹翼与对读图

tones.cjs 需要 sharp 模块，可安装到案例外的祖先目录。patina.py 使用种子 1540 生成铜色蚀斑和凹凸图。portrait.py 读取已存的场景，仅保留贴腹翼和器身，独立 GLB 的顶点从毫米转为米并内嵌贴图。对照图以 600 × 450 为参考坐标，等比例放大四倍。正交投影每毫米对应原图 2.791 像素，方位角 0.3047 弧度，俯角 0.188 弧度，模型原点投至原图 (296,390)。这些参数由照片轮廓比对选取。没有根据背景或签条自动评分。

```sh
for m in walnut bronze
do
  blender -b assets/lingfu.blend -t 6 -noaudio --python-exit-code 1 -P assets/portrait.py -- "${m}glb" "$PWD/assets/$m.glb" 0 0
  blender -b assets/lingfu.blend -t 7 -noaudio --python-exit-code 1 -P assets/portrait.py -- "$m" "$PWD/../../fu-results/$m.png" 2400 24
  magick "../../fu-results/$m.png" -resize 1800x1350 -quality 95 "assets/previews/$m.webp"
done
```

## 浏览器复测

使用已安装 Playwright 和 Chromium 的 Node 环境。把依赖装在案例外的祖先目录。CHROME 可设浏览器可执行文件绝对路径。若用软件渲染，按需设 CPU_RENDER=1。取消该变量使用机器默认后端。WebGPU 不可用时页面会报告实际路径，验收不会把 WebGL2 当作 WebGPU。

```sh
export FU_OUTPUT="$(cd ../../fu-results && pwd)"
node browser-test.mjs
node browser-test.mjs --life
node browser-test.mjs --capture
for m in game dissolve xray
do
  magick "$FU_OUTPUT/$m.png" -resize 1280x720 -quality 90 "assets/previews/$m.webp"
done
node collect.mjs "$FU_OUTPUT"
node unit.mjs
node verify.mjs
node register.mjs
```

--capture 调用与 Shift+P 相同的原生 4K 渲染和暗角合成逻辑。桌面、光线、相机、矩阵、32 号时间步和连杆位置一起保存。浏览器分别走双场景、三路径、20 个布局状态和纯程序回退。--life 每条路径重建 10 次，创建真实音频上下文与声音节点，等图形命令提交后销毁。collect.mjs 会覆盖包内三张证据、材质清单、EVIDENCE.json 及摘要。只在本地重建副本执行。运行静态验收可保留原始记录。不同浏览器、字体、驱动与 Blender 版本可能造成像素或压缩结果差异。
