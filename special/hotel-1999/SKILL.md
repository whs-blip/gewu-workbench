---
name: minuit-1999
description: 维护千禧旅馆的第一人称轨道、门缝声场与离线实机图版。
---

# 沿着一把钥匙检查旅馆

先打开 index.html 的本地服务页面，走到前台看 CRT 和流苏。拖动接管后检查钥匙是否落在黄铜锁孔，按楼钮试走 SS 到 1F 的越层升降，再在 308 的门槛听一遍音乐的音色变化。

在 runtime/film/reel.mjs 调整轨道。导出和现场都按 sample(t) 计算，位置以米计。通过 runtime/film/decor.js 设置光源和几何，通过 theatre.js 设置投影、铁栅、窗纱、烟花和后处理。音源放在 runtime/film/audio，声学行为在 mix.js，出入门阈值与镜头开合角一同调整。

交付前用 verify.mjs 检查可行走区域及帧间变化，使用 plates.html 对比相同机位的材质。复现工具及对应依赖见 README.md。用户参考图提取的局部画面与自制场景模型应在致谢中分别注明。

## 穿门与点彩
从 passage.html 启动，按 P。确认门后的栏杆在靠近时保持连续，门框滑出视野后没有视角突变，房间声音也没有重启。第一道门之后按 R 回望。连续路线在 runtime/film/traverse.mjs，跨门坐标在 threshold.mjs，合成在 portal.js。通过 labs/impasto-hotel/points/index.html 进入点彩，测试夜景和日景往返，暂停后分别导出两座岛。
