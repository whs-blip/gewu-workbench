# 二次制作与复验

日常观展无需安装编译环境。以下操作建议在副本内进行。所有命令从解压后的 ASIA-CITY_R2.2 根目录运行。

## 改网页

- `source/screen.html` 管理界面、交互和六个章节入口，`source/index-works.json` 存放作品索引。改完用 `node source/create.cjs` 合成根目录入口。网页将图像、声音和代码内嵌。原始研究链接和备用放映需要保留原文件夹层级。
- `source/layout.js` 存放字标轮廓、首段镜头路径和插值函数。`source/stage.js` 处理字形、环绕、红纸与骆驼。`source/trip.js` 在第 15 秒重建等投影坐标，接管叶面与驼队。`source/hall.js` 延续红线、纸折、门缝、展厅及片尾字标。
- 相机关键帧数组依次为秒数、眼点 xyz、目标 xyz、滚转弧度、垂直半视角正切。改时长时同步更新两段路径、章节、screen.html 的时限、两个声音脚本及输出帧数。
- `source/gpu.js` 和 `source/draw.cpp` 分别为 WebGL 2 与 EGL / OpenGL ES 渲染入口，共用两组 GLSL。每层纹理固定为 568 × 812，按编号定位。更换分层时须同步更新遮罩和 UV，保留透明通道。替换原作后原始一致性测试会提示差异。
- `source/sound15.py` 生成前段混音，`source/sound.py` 在 14.27 秒提前引入环境声并增加后段。原始三段音源在 art 目录。分段拟音与声像自动化可在这两个脚本中编辑。

## 命令

```bash
node source/create.cjs
node source/verify.cjs
node source/verify-server.mjs
python3 source/verify-media.py
bash source/rebuild.sh --smoke
bash source/rebuild.sh --stills
bash source/rebuild.sh --sound
bash source/rebuild.sh --film
```

- 前三条依次生成交互页、运行模拟 DOM 和图形接口下的场景与控制测试、验证本地 HTTP 与视频分段读取。验证独立影片、10 张静帧与响度使用第四条。如需比对 R2.1 前 450 帧，可在第四条后追加旧版 MP4 的绝对路径。
- `--smoke` 渲染 11 张 960 × 540 预览。`--stills` 渲染 10 张全高清 PNG，均输出至 source/build。纹理缓存 tex*.bin 可在渲染结束后移除。
- `--sound` 在 source 生成 first.wav、mix.wav、final.mp3，重新生成网页。交付版本中保留已合成的 final.mp3。独立 WAV 放在 film 中。
- `--film` 重新合成声音并从第 0 帧算到第 1049 帧，写入 source/build/ASIA-CITY_rebuild.mp4。交付时复用已编码的早期画面段，整片重新编码时压缩结果可能有差异。确认后可用重建视频和 mix.wav 更新 film 内的同名交付文件。
- `sha256sum -c SHA256SUMS` 用于原版校验。修改后保留原清单作为对照。

## 复现环境

本地服务和网页合成只用 Node.js 内置模块。测试使用 Node.js 24.24。复算声音与纹理用 Python 3.12、NumPy 2.3.5、SciPy 1.17.0、Pillow 13.0.0 及 FFmpeg / ffprobe 7.1.6。原生渲染环境为 Debian 13、Bash、G++ 14、Mesa 25.0.7、llvmpipe，需 libEGL.so.1 和 libGLESv2.so.2 以及支持四重多采样的 OpenGL ES 3 环境。编码器需具备 libx264、libmp3lame 和 AAC。上述开发工具不随包分发。复验脚本按交付版的时长和规格检查。
