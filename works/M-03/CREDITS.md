# 玫瑰与手术刀 · 来源及制作记录

## 历史图版与统计账本

- 早期黑色“蝙蝠翼”见英国皇家委员会报告附录重印本 *Mortality of the British Army at Home and Abroad, and During the Russian War*，Harrison，1858，图 I “Army in the East” 与正文《Description of Diagrams》对应段。Wellcome Collection 馆藏号 xvrq5ur4，数字本索引 mortalityofbriti00lond。图版按径长读数，正文却以黑色面积引导比较。
- 分因扇区图见 Florence Nightingale，*Notes on Matters Affecting the Health, Efficiency, and Hospital Administration of the British Army*，1858，图题 “Diagram of the Causes of Mortality in the Army in the East”。Wellcome Collection 馆藏号 jxwtskzc。勘误条与版本先后依据 Hugh Small 在 1998 年 3 月 18 日 Stats & Lamps Research Conference 上的 *Florence Nightingale’s Statistical Diagrams*。展台线性半径反例采用等角扇区，仅供比较两种编码。早期图的连线多边形有不同的面积公式。
- 数据以 R 包 HistData 的 Nightingale 表为准，取 Rdatasets 中的 `csv/HistData/Nightingale.csv` 所列数字，包手册追溯至 M. Pearson 与 I. Short（2007）*Understanding Uncertainty: Mathematics of the Coxcomb*。本章整理历史统计事实，未嵌入他人的数据处理代码或原图扫描。表名中的年份指出版年代，观测期为 1854 年 4 月至 1856 年 3 月。
- 斯库台卫生工程的叙事参考 *Evidence-based medicine and hospital reform: Tracing origins back to Florence Nightingale*，PMCID PMC4386633。营房为历史背景下的教学推演。东部英军月表无法单独检验一所医院的清淤效果。
- 两则题签分别取《道德经》第六十四章、《庄子·天下》，采用简体及现代句读。

| 月表字段 | 定义及整理 |
|---|---|
| `date` | 由原表日期取年月，按原行序保留 24 个月，不另存行号与重复的年、月列 |
| `Army` | 当月英军平均兵力估计，作为各死因率的分母 |
| `Disease`、`Wounds`、`Other` | 可预防或减轻的疫病、直接战伤、其他原因的月死亡人数 |
| 三项 `.rate` | 同原因月死亡人数乘 12,000 再除以当月平均兵力，按表取一位小数的每千人年化率 |

`src/nightingale-1858.json` 保存转录后的月表。校验对象为按既定顺序执行 `JSON.stringify(rows)` 的 UTF-8 字节流。它与保留文件换行和缩进的整文件摘要分开记录。来源、转录、统计口径与编码仍需分别核查。

## 本章原创制作

委托方提出章节任务与教学要求。OpenAI Codex 辅助完成三维建模、材质、数据交互、实验、文档及验收程序。模型和光效用于教学，不代表馆藏器械原物、测绘尺寸或临床参数。

| 组成 | 分工与来源 |
|---|---|
| `assets/ward.blend`、`assets/ward.glb` | 本次原创 Blender 4.3.2 红砖营房及陈设，浏览器加载导出的三维资产 |
| `assets/ward-maps/` 与 `assets/ward-ao.bin` | 本次程序生成的九套材质图像及压缩前烘焙的顶点明亮系数。分组、纹理与重用说明见 `assets/README.md` |
| 光学仪、月刻度、扇区、位移与图表 | 本章代码生成，读数来自冻结月表。蓝灰、红、象牙白沿用疾病、战伤、其他三类的语义，其中象牙白替代原图的黑色 |
| 巡演声景 | `src/music.js` 通过 Web Audio 程序合成，病亡率越高，基频越低，无外部音乐或录音样本 |
| 原理页、审片页与图解 | 本章原创文字、内联矢量图和交互实验。文字调用本机字体，不分发字体文件。截图文件与版本记录按本章核验结果查阅 |

## 方法与共用软件

- Edward R. Tufte，*The Visual Display of Quantitative Information*，第 2 版，Graphics Press，2001，参照图形诚信与谎言因子的定义。`LF = k + 1` 是本章在线性半径、等角、零内半径条件下的代数推导。
- William S. Cleveland、Robert McGill，*Graphical Perception: Theory, Experimentation, and Application to the Development of Graphical Methods*，1984，*Journal of the American Statistical Association* 79(387)，DOI 10.1080/01621459.1984.10478080。
- 本章复用委托方总工程的品牌、时钟与渲染依赖。Three.js r187 和插件按 MIT 许可使用，Draco 解码工具按 Apache-2.0 许可使用，Chen, Yi-Cyuan 的 js-sha256 按 MIT 许可使用。许可文本分别见总工程 `vendor/licenses/THREE.txt`、`vendor/licenses/DRACO.txt`、`vendor/sha256/LICENSE.txt`。
