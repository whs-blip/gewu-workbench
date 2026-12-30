# 候息 ｜ 取材、器件与实现

## 原器与书斋
原型为台北国立故宫博物院藏宋《錯金銀鳧尊》，中銅001540N000000000。承续 C-02 根据馆藏登记长 34.5、宽 15.0、高 29.3 厘米和侧面影像拟合的曲木设计。曲颈、斜上扬的流口、提梁、短尾、贴腹纹和双足取势于原器。缩尺 132 × 58 × 112 毫米，背面、木质结构、测距窗、传动和灯光属于当代演绎。未使用馆方扫描件。案头摘句取自《道德经》第十六章。

## 数据与设计依据
Espressif《ESP32-C3 Series Datasheet》的管脚和启动配置表、Arduino-ESP32 的 LEDC 与 Wire 接口文档用于主控配置。SuperMini 采用 18 × 22.52 毫米板身和 2.54 毫米脚距。STMicroelectronics《VL53L0X Time-of-Flight ranging sensor》用于器件外形、940 nm 光源和器件等级索引。TowerPro MG90S 公开尺寸为 22.8 × 12.2 × 28.5 毫米，安装耳、舵盘和内部结构单独绘制。Wokwi 的 ESP32-C3-DevKitM-1 用于虚拟接线。IEEE Std 1789-2015 推荐实践二、GB/T 7247.1—2024《激光产品的安全 第1部分 设备分类和要求》、GB 31241—2022《便携式电子产品用锂离子电池和电池组 安全技术规范》只作设计查阅。设定的窗口、负载、声级、退耦、发光和振动均用于教学，不能推出合规结论。

## 材质、声音与许可
Poly Haven 的 Black Walnut Veneer 02 由 Jenelle van Heerden 制作，Reading Room 环境由 Greg Zaal 制作，均为 CC0。竹景来自本系列用 OpenAI 图像工具制作的窗外背景。木轴和风竹由 OpenAI Sound 生成并作单声道及循环处理，未配乐。其余元件、线描、三维场景、纸纤维、包浆、绿油与编织纹按本案手绘或程序生成。Ma Shan Zheng 字形子集遵循 SIL OFL 1.1，见 assets/Brush-License.txt。Three.js r182 及附加模块遵循 MIT 许可，见 runtime/LICENSE。Draco 许可见 runtime/addons/libs/draco/LICENSE。模型由 Blender 5.0.1 烘焙导出。四幅留影均取自本案例运行画面。
