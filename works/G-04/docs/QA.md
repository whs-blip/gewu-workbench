# 熄灯以北 · 复核范围

本次浏览器使用 Linux 环境的 Chromium 158 与软件图形设备。WebGPU 测试获得 WebGPUBackend，WebGL2 测试使用 WebGLRenderer。两者都加载了解码后的 Blender 领鸟。没有用这些结果代替独立显卡、真实手机、Safari、Windows 或 macOS 的现场性能测试。

| 记录 | 复核的内容 |
|---|---|
| [unit.json](../evidence/unit.json) | 初始落帘组合、路口记忆、合法交换、整段飞行、无效回放、反转帘布与门槛 |
| [webgpu.json](../evidence/webgpu.json) 与 [webgl.json](../evidence/webgl.json) | 双后端，浏览器控制台、页面异常、本地资源、输入、回放、参数与显示通道 |
| [offline.json](../evidence/offline.json) | 直接打开独立 HTML，按程序推进到演示的九个时刻，检查无外部请求、片内时刻、绘制调用、结算隐藏状态、输入数与原理页 |
| [capture.json](../evidence/capture.json) | 五张 3840 × 2160 本机 WebGL2 画面的时刻、相机、统计及摘要 |
| [stills-check.json](../evidence/stills-check.json) | 截帧时的控制台与请求异常检查 |
| [show-56.png](../evidence/show-56.png)、[show-68.png](../evidence/show-68.png)、[show-180.png](../evidence/show-180.png) | 导演放映的窗位、渡船与两局地图 |

复核时由自动化工具指定时间步运行画面和剧情，以便在软件图形设备上逐项检查。未逐帧录制三分钟影片，也没有做真实显示器色彩校准。测试记录取自不同制作阶段。最终版新增近景渡船细节，另用离线放映复测。项目源码里可再次运行全部测试。单文件在某些浏览器里可能受到本地脚本、图形设备或弹窗权限限制，可使用本机服务入口。
