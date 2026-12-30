# 日晷石苑 · 创作与资料记录

## 类别 I　课程立意与审美裁决

《智能艺术与创新设计》编者指定暖赭晴昼棚、干旱赤岩与地下传动剖面，以及同一场地的五种游戏体验。题签依据《道德经》第四十二章通行本，原文仅用于纯净视口和原理页导语。编者负责出版前的视觉复核与署名确认。

## 类别 II　人机协作与本章原作

| 部分 | 来源与实现 |
|---|---|
| 石苑、行者、灯具 | 从本章尺寸表与造型设定出发，以 `src/court-form.js`、`src/walker.js` 构造表面，在 Blender 组装层级和枢轴，烘焙顶点环境遮蔽，输出原档与 Draco 模型。制程见 `assets/REBUILD.md`。 |
| 材质与照明 | `assets/textures.py` 生成五组颜色、法线和表面通道。棚景、反射、光柱、浮尘和扫描边由本章着色程序实时计算。未使用图库、模型库、外景图或生成式静帧替代实机试片。 |
| 规则与音画 | `src/mechanics.js` 和 `src/timeline.js` 处理物理、胜负和回放。课内镜头倍率、守卫速度和判拍时限由本章设计。风声、脚步、摩擦、低音脉冲与泛音由 WebAudio 合成。没有导入历史游戏的角色、关卡、音轨或程序。 |
| 工作台与证据 | 沿用本书公共底座和镜头接入方式。截图由 Chromium 的实时工作台按固定步输出，完整性摘要由验真脚本计算。技术复现与人工审稿分别记录。 |

## 类别 III　资料与软件许可

- Andrew Williams, *History of Digital Games: Developments in Art, Design and Interaction*, CRC Press, 2017，第 4 章相关选读，第 71–89 页。用作街机设计史背景。三条教学归纳及关卡参数由本章编写。
- Atari, *I, Robot Operator’s Manual*，Game Overview 中的 Changing Perspective。机位风险与奖励沿用其设计思路。档案生产年和街机发行年的口径见原理页。另参照 *Major Havoc* 的 FIRE / JUMP 控件记录。
- Martin Gardner, “Mathematical Games”, *Scientific American*, 1970 年 10 月，介绍 John H. Conway 的生命游戏。原理页据 B3/S23 规则演算。
- 运行库由总工程提供。Three.js r187 采用 MIT 许可，Draco 采用 Apache-2.0 许可，原文见总工程 `vendor/licenses/THREE.txt`、`vendor/licenses/DRACO.txt`。Blender、Python、Node.js、Playwright、Chromium 和 glTF Validator 用于制作、重建或核验。本包不含其安装程序，字体取自读者系统。
