# 海绵城市 · B-02　/　创作与资料记录

## 类别 I　人类原创立意与审美裁决

委托方提出《智能艺术与创新设计》第二章的教学目的，确认首轮街角雨园、五层悬浮剖面、冷色环境中的暖光观测亭、15 与 30 分钟水量对照和 P1–P6 探针。创作依据为委托方定稿与该轮评审意见。首轮 AI 生成方向图用于沟通构图与材质，最终场景由几何、程序贴图和实时光照构成。第二回合的审美判断与出版决定仍由作者作出。

## 类别 II　人机协同工程实现

- OpenAI Codex 辅助编写建模、纹理、动效、水文、声景、教学实验与自动验收程序。Blender 工程、Draco GLB、顶点遮蔽与 WebP 贴图为本章程序生成。制作流程与生成环境见 `assets/REBUILD.md`。场景中无外部照片、录音或商业模型。
- 由本项目第一回合的独立算例移植水量守恒算法，保留 120 Hz 步长，加入逐步输入记录与回放。额外利用圆弧湿周与过水面积推得暗渠水深比。管径、糙率、坡度、分流、排水时间常数和蓄层空隙均是教学假设。放大显示的管廊不可作施工尺寸。
- 雨丝、植物风动和水位由本地程序更新。叶片中脊用稀疏节点表达姿态，未载入第三方生成模型、训练数据或视频动作。雨声用 Web Audio 分层滤波及空间定位生成。数字样本、截图与源模型均按真实运行条件核对，人工审查与技术测试分别记录。

## 类别 III　原典、工程依据与开源许可

- 科学问题线索来自[上海交通大学新闻学术网，2021 年 4 月 12 日](https://news.sjtu.edu.cn/mtjj/20210412/145693.html)刊载的《125 个科学问题》生态学第 4 问。路面积水实验及题干为课堂改编。
- 题签按《道德经》第八章和第六十三章简体转写并分章引用。核对版本为中国哲学书电子化计划《道德经注释》[第八章](https://ctext.org/wiki.pl?chapter=823281&if=gb&remap=gb) 与《道德经》[第六十三章](https://ctext.org/text.pl?if=gb&node=11654&remap=gb&show=parallel)。
- [美国交通部数字馆藏，Manning Equation – Metric Units，第 55 页](https://rosap.ntl.bts.gov/view/dot/41888/dot_41888_DS1.pdf#page=55)，采用 SI 单位的曼宁公式。美国环境保护署 [Storm Water Management Model User’s Manual Version 5.1，第 51 页](https://www.epa.gov/sites/default/files/2019-02/documents/epaswmm5_1_manual_master_8-2-15.pdf#page=52) 说明管流量、过水面积、水力半径与坡度的关系。本章独立推演两仓水量，没有运行 SWMM。
- [NOAA Atlas 14 降雨频率说明](https://www.weather.gov/media/jax/pdf/Atlas_14_JobSheet.pdf) 供理解降雨历时、地点和频率的关系。本章使用合成压力输入，没有套用美国或其他地区的实测降雨曲线。
- 沿用总工程的 Three.js 0.187.0、TSL 和 addons（MIT，见 [Three.js 许可](../../vendor/licenses/THREE.txt)）、Google Draco（Apache-2.0，见 [Draco 许可](../../vendor/licenses/DRACO.txt)）及公共调试工作台。构建和核验工具由开发环境提供。运行时仅使用本机服务和系统字体。上述网址供人工查证，演示与验算均不请求外网。
