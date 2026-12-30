# 清水美术馆 · 来源与制作记录

## 题签、空间与工效依据

- 题签“官知止而神欲行”出自《庄子·内篇·养生主》庖丁答文惠君一段，转为简体。展厅以清水混凝土的模板分格与狭缝光研究空间尺度，无特定建筑的测绘或复原主张。
- Edward T. Hall，*The Hidden Dimension*，Doubleday，1966。书中讨论人际距离的文化语境。本章借用亲密、个人、社交、公共四分区，以 0.45、1.20、3.60 m 作近似刻度，便于在地面上比较人与幕的尺度。各区不代表观展安全限值。
- David A. Winter，*Biomechanics and Motor Control of Human Movement*，第 4 版，Wiley，2009，表 4.1，DOI 10.1002/9780470549148。上臂、前臂和手的质量占比分别取 0.028、0.016、0.006，质心距近端占段长分别为 0.436、0.430、0.506。
- Juan David Hincapié-Ramos 等，*Consumed Endurance: A Metric to Quantify Arm Fatigue of Mid-Air Interactions*，ACM CHI 2014，DOI 10.1145/2556288.2557130。采用肩关节相对力矩与耐力时间的关系，取文中的男性参考肘端力 101.6 N。原研究使用骨架追踪，本章使用给定运动轨迹。

工效计算见 `src/ergo.js`。80 kg 参考体、15° 屈肘和匀角速往返轨迹均为本展项设定。热力显示使用往返平均力矩，同时保留端点静态力矩。低于 16% 相对力矩的线性延拓、40% 和 80% 两档消耗预算，以及幕顶仰角 25° 的提示线均为教学选择。输出供比较交互方案，不能用来诊断疲劳或决定个体安全时长。

## 原创资产与分工

委托方指定第 12 章的教学内容、舞台尺寸与交付标准。OpenAI Codex 辅助建模、编程、编写文档并开展验证。所有展厅模型、默认人偶、展幕图形、材质与音色均为本章制作。

| 文件或部件 | 制作方法与范围 |
|---|---|
| `assets/gallery.blend`、`assets/gallery.glb` | Blender 4.3.2 原创单厅与剖面，包括对拉孔、微孔橡木墙、隔振支座及分路线槽。静态构件见 `assets/README.md` |
| `assets/gallery-maps/`、`assets/gallery-ao.bin` | 九套程序生成的 WebP 材质与压缩前顶点遮挡烘焙。浏览器直接使用 GLB 中的纹理和顶点色 |
| `assets/visitor.blend`、`assets/visitor_rig.glb` | 本章原创刚性关节人偶，含自遮蔽、独立肩壳材质与眼位标记，见 `assets/visitor.md`。自行换入的角色须单独核对来源及使用许可 |
| 展幕与声景 | `src/art.js` 绘制四幕图形，`src/score.js` 编排错峰时序，`src/music.js` 用 Web Audio 振荡器、噪声和合成脉冲响应生成声场，无录音采样 |
| 界面与试片 | 工作台、原理页及图解由本章代码绘制，字体取本机系统字库。浏览器输出的画面与对应模式、时刻和摘要见 `EVIDENCE.json` |

## 准出依据与软件许可

- W3C，*Web Content Accessibility Guidelines (WCAG) 2.2*，成功准则 1.4.3。采用相对亮度对比度检查普通字号文字的 4.5∶1 门槛。样本色对的读数只说明所测组合。
- GB 45438—2025《网络安全技术 人工智能生成合成内容标识方法》。展映提示和随附标识字段供人工复核。发行时仍应核对实际服务主体、传播编号及目标媒介中的显式和隐式标识。
- 总工程提供 `shared/renderer.js`、`shared/clock.js`、`portal/brand.js` 与运行依赖。Three.js r187、TSL 和插件遵循 MIT 许可，Google Draco 解码器遵循 Apache-2.0，Chen, Yi-Cyuan 的 js-sha256 遵循 MIT 许可。许可原文依次见总工程 `vendor/licenses/THREE.txt`、`vendor/licenses/DRACO.txt`、`vendor/sha256/LICENSE.txt`。
- Blender、Draco 编码工具、Node.js、Playwright 和 Chromium 用于制作与验证。案例包不分发这些工具的安装程序。
