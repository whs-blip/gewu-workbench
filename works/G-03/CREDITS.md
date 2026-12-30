# 天一阁·暗阁守藏人　来源与使用说明

## 一　模型、纹理与声音

| 资产 | 来源与处理 | 使用说明 |
|---|---|---|
| 守藏人 | 用户上传的 traditional scholar 3d model.glb。元数据标记生成器为 Tripo，原件是含 4,998,904 个三角面的单网格，无骨骼或动作。保留肖像、方巾、长衫与原有材质，经 UV 约束减面、Blender 细化、权重分配与 43 关节绑定制成两档。 | 两档角色及可编辑角色工程均为上传件的衍生作品，未附原件。本次未取得原件授权证明，入库出版、商业使用及再分发前须向提供者核实。 |
| 藏书楼与机关 | 双层木构、干式台基、书梯、书函、滑轨、锁轮和齿轮连杆为本章教学建模，木石、纸布与金属表面由程序生成。 | 主建筑用 Blender 4.3.2 制作。书函、连杆与摄影棚软箱反射环境在运行时生成。未使用外部 HDR 摄影素材。 |
| 物证与器玩 | 残目、铜钥残模、密笺、炭炉及案头器物由程序建模，材质与残损纹理为本章制作。纸面字纹用 Noto Serif CJK SC 栅格化。 | 字体采用 SIL Open Font License 1.1，未附字体文件。物证文字、藏号、卷目与印记均为教学创作。 |
| 声音 | 以浏览器 Web Audio 合成空气声、炭火、纸张、铜锁与机械声，并生成室内脉冲响应。 | 未录用第三方音频或音乐采样。 |

## 二　题签、研究与制度边界

题签节录《道德经》第三十三章与《论语·为政》第二之十七，标点由本章统一。原版来源台账列有美国国会图书馆藏本 WDL 13543 和中国哲学书电子化计划，并列清阮元《宁波范氏天一阁书目序》为分掌锁钥情节的参考。构造、人物、台词与机关动作均为架空教学演绎。本作没有使用馆藏扫描、真实孤本编号或史料人物对白。

环境叙事讨论参考 Henry Jenkins, “Game Design as Narrative Architecture”, 收录于 Noah Wardrip-Fruin 与 Pat Harrigan 编 First Person: New Media as Story, Performance, and Game，MIT Press，2004。个人信息处理的教学提示依据《中华人民共和国个人信息保护法》第六、十三、十七、二十八至三十一条，参校中国人大网与中国网信网公布文本。

## 三　软件与运行依赖

本版沿用用户提供的《格物工坊》G-03 R1 的意图规则、状态锁、对白、时间轴及知识库。作品与讲义共同调用 src/intent.js、src/state-lock.js、src/dialogue.js、src/timeline.js，读取 src/archive-kb.json。原台词保留“东柱”一说，R2 将铜钥模移到前厅案上展示。候答、超时和断网均在本地模拟。

运行依赖沿用格物工坊总工程的 Three.js r187（MIT）及 Google Draco 解码器（Apache License 2.0）。工作台读取公共渲染入口与品牌模块。模型采用 glTF 2.0 二进制容器。主建筑使用 KHR_draco_mesh_compression 与 EXT_texture_webp，物证文件使用 EXT_texture_webp。

制作阶段使用 Blender、NumPy、Pillow、SciPy、meshoptimizer 与 draco3dgltf。其中 meshoptimizer 随 Three.js 示例工具提供，用于角色的 UV 约束减面。外部制作工具及本地 Python 脚本均未随作品分发。

charbaby、Tripo、Humanoit 和 Handcraft 用于说明角色输入与轨道约定。随包角色使用本章编写的转首和双骨手臂控制，未捆绑这些产品的执行程序或第三方动作库。更换角色或引入手部动画时，分别核查模型、纹理、动作与衍生内容的授权。
