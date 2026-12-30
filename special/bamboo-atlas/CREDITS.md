# 《竹境 · Bamboo Atlas》来源署名与制作披露

## 原作信息与科学数据集来源

- **作品名称**：《竹境 · 世界竹林漫游与竹境纲目》（*Bamboo Atlas: A Field Guide in Motion*）
- **主创署名**：王泓舒（Hongshu Wang），随书收录为《智能艺术与创新设计》（《格物工坊》）跨篇数字人文与国际展陈申报教学特展案例。
- **全球木本竹分布模型与馆藏标本数据**：Christopher D. Tyrrell (2025), *Global distribution models for the major bamboo (Poaceae, Bambusoideae) clades*, Biodiversity Data Journal (`DOI: 10.3897/BDJ.13.e153436`，含补充材料 `suppl3` 标本数据与 `suppl4` 5 角分预测栅格)；全球生物多样性信息网络（GBIF，`DOI: 10.15468/dl.u9wq7c`，共 `14,438` 条历史木本竹馆藏标本记录），遵循 `ODC-By 1.0` 开放数据署名许可。
- **地球影像、地理边界与地表纹理**：地球昼夜底图与全球云层来自 NASA Earth Observatory（*Blue Marble Next Generation*、*Black Marble* 及 1 km 真彩色全球云图）；洲际与国界矢量来自 Natural Earth（公有领域）；三维林间地表材质来自 Poly Haven（`CC0` 公有领域）。
- **古典文献与现代植物志参阅**：李时珍《本草纲目》（四库全书本卷二十七、卷三十七选段）、《中国植物志》禾本科竹亚科分册、英国邱园世界植物在线（POWO）及 23 处竹林/保护区/植物园公开管理档案（逐条列于 `folio/classics.json`、`folio/plants.json`、`groves.json` 与 `wildlife.json`）。

## 田野录音、配乐与开源软件许可

- **三维引擎与字体**：实时渲染基于本地离线封装的 `Three.js r170`（MIT License）；界面衬线字体与题跋手书子集基于开源字体项目（含 *Ma Shan Zheng*，`SIL Open Font License 1.1`，许可证原文附于 `folio/silk/brush-license.txt`）。
- **环境声与六段区域配乐**：六段区域配乐采用浏览器原生 Web Audio 合成声部与 Versilian Studios `VSCO 2 Community Edition`（`CC0` 单音采样）；林间环境底噪包含 Wikimedia Commons 两份公有领域田野录音（`stephan · Birdsong_mild_sunny_day.ogg` 与 `barracuda1983 · Birds_forest.ogg`）。
- **14 种野生动物原声节选**：大熊猫、日本猕猴、喜鹊、长尾猕猴、蓝孔雀、赤腹松鼠、绯红金刚鹦鹉、白尾鹿、花旗松鼠、欧亚红松鼠、红领绿鹦鹉、环颈雉、笑翠鸟与威氏吸蜜鸟共 14 段原声节选来自 Wikimedia Commons 与 iNaturalist 开放观察记录，分别遵循 `CC0 1.0`、`CC BY 3.0`、`CC BY 4.0` 与 `CC BY-SA 4.0` 许可；全部原作者、原始标题、剪辑滤波降噪说明与许可链接均完整记录于 `calls/credits.json` 及作品内「查看音乐与录音来源」面板。

## 人机分工与生成式人工智能披露

- **合规标识（依据 `GB 45438—2025`）**：本作品属于“人类策展与工程架构主导 + 生成式 AI 辅助制作”的数字人文交互作品。
- **人类主导部分**：整体博物学交互架构（三维实时漫游现场 ⇄ 五卷一札记《竹境纲目》 ⇄ 全球观测站三维地球仪）、23 处栖息地与古籍交叉检索关系校订、程序化竹秆/竹箨/侧芽/地形/昼夜四时与动物行为状态机编码、离线零外链工程封装以及国际展陈空间规划。
- **AI 辅助部分**：《竹境纲目》中的宋院体金绢风格植物、禽兽与地志插图（`folio/*.webp` 与 `folio/silk/moso.webp`）由生成式图像模型辅助绘制并经人工裁切排版；部分代码模块与双语导览文本在创作过程中使用了编程与写作大模型辅助起草，后经人工逐条核对文献出处。

## 学术诚实边界与国际展陈教学说明

- **艺术模拟与科学实测的严格区分**：23 处竹林三维场景、三地物候演变（安吉春笋出箨、卧龙高山竹丛、拉努马法纳雨林侧芽）及林间动物偶遇均为**阐释性程序化生态模拟（Interpretive Ecological Simulation）**，不代表实地激光测绘地形或现存林地精确面积边界；馆藏标本漫游仅按竹类演化支与历史采集坐标生成示意生境，通用蝴蝶与蜻蜓不推断采集地伴生动物分布；绢本风格 AI 图绘仅供审美与文化对读，不可单独作为植物分类或物种鉴定依据。
- **SIGGRAPH 2027 Art Gallery（CraftWare）申报草案教学定位**：随附 `siggraph-entry/` 目录及《创作解剖与展陈申报卷》（`explainer.html`）保存了本作面向国际顶会艺术画廊撰写的英文策展陈述、2 分 55 秒实机交互录屏分镜表、`2.0 m × 2.0 m` 单屏静观展位平面图与权利核查清单草案，供第 17 章「从课程作业到完整作品」作为真实展赛申报范本教学研读；该草案为投递前工作底稿，不代表已提交回执或入选证明。
