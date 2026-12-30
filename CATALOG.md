# 《格物工坊》全量单元分类检索总目（42 Units Master Catalog）

本总目按 **「四纵层（`L0 底座` / `L1 核心 17 章` / `L2 原理微台` / `L3 破箱特展与工业资产`）× 五横域（`B 导论` / `G 游戏` / `M 媒体` / `C 文创` / `X 跨媒介`）」** 统一编目。每次运行 `npm run sync` 会同步更新机器可读索引 [docs/catalog.json](docs/catalog.json) 与字节校验清单 [release-manifest.json](release-manifest.json)。

---

## 〇、`L0` 共享内核与门户治理层（1 座底座 + 门户系统）

| 编号 | 单元名称 | 仓库路径 / 运行入口 | 核心职责 |
| :--- | :--- | :--- | :--- |
| **`Pack-00`** | **《听瓷 · 青釉悬钟》共享调试工作台** | [`live.html`](live.html) · [`explainer.html`](explainer.html) | `Three.js r187` 双后端（WebGPU+TSL / WebGL2）、`120 Hz` 确定性步进、三态空间溶解与模态合成音基准台 |
| **`Portal`** | **《格物工坊》实时数字展馆与门禁中枢** | [`portal/index.html`](portal/index.html) | 17 章主干展柜、16 座破箱特展画廊、进阶生命树（`tree-registry.json`）、本地 `SHA-256` 零外链核验与技能组合器 |

---

## 一、`L1` 教材 17 章正选主干层（`works/` · 17 / 17 全部实装）

> 与纸质教材《智能艺术与创新设计》第 1–17 章严格一一对应，共享 `shared/engine-shell.js` 操控台，元数据锁定于 [book_truth.json](book_truth.json)。

| 领域 | 编号 | 对应章次 | 作品名称 | 入口路径 |
| :---: | :---: | :---: | :--- | :--- |
| **`[B]` 导论** | `B-01` | 第 1 章 | 手性晶格与宋瓷冰裂 | [`works/B-01/live.html`](works/B-01/live.html) |
| **`[B]` 导论** | `B-02` | 第 2 章 | 海绵城市 | [`works/B-02/live.html`](works/B-02/live.html) |
| **`[B]` 导论** | `B-03` | 第 3 章 | 寒江涡雪 · 流体与孤舟调音台（前言 5 分钟破冰首站） | [`works/B-03/live.html`](works/B-03/live.html) |
| **`[B]` 导论** | `B-04` | 第 4 章 | 百窗复廊 · 建筑构件实例化（38,352 实例）与跨工具审校工坊 | [`works/B-04/live.html`](works/B-04/live.html) |
| **`[G]` 游戏** | `G-01` | 第 5 章 | 日晷石苑 · 晴昼五律机关台 | [`works/G-01/live.html`](works/G-01/live.html) |
| **`[G]` 游戏** | `G-02` | 第 6 章 | 沉眠圣所 · 白垩石膏与枯木遗迹垂直高塔 | [`works/G-02/live.html`](works/G-02/live.html) |
| **`[G]` 游戏** | `G-03` | 第 7 章 | 天一阁 · 暗阁守藏人（受控记忆与红队防越界） | [`works/G-03/live.html`](works/G-03/live.html) |
| **`[G]` 游戏** | `G-04` | 第 8 章 | 熄灯以北（雨夜江城三分钟骑行 + 内嵌 [`lab/wing`](works/G-04/lab/wing/index.html) 128 点燕鸥捕捉台） | [`works/G-04/live.html`](works/G-04/live.html) |
| **`[M]` 媒体** | `M-01` | 第 9 章 | 飞檐与字骨 · 斗拱举折与动态字形令牌 | [`works/M-01/live.html`](works/M-01/live.html) |
| **`[M]` 媒体** | `M-02` | 第 10 章 | 典籍循证策展 · 宣纸善本玻璃灯箱光桌 | [`works/M-02/live.html`](works/M-02/live.html) |
| **`[M]` 媒体** | `M-03` | 第 11 章 | 玫瑰与手术刀 · 红砖营房 × 光学亚克力玫瑰仪 | [`works/M-03/live.html`](works/M-03/live.html) |
| **`[M]` 媒体** | `M-04` | 第 12 章 | 清水美术馆 · 安藤风狭缝光与具身工效舱 | [`works/M-04/live.html`](works/M-04/live.html) |
| **`[C]` 文创** | `C-01` | 第 13 章 | 活态文创五器 · 7mm 混光腔原理台 ⇄ 黄昏书房长案 | [`works/C-01/live.html`](works/C-01/live.html) |
| **`[C]` 文创** | `C-02` | 第 14 章 | 《灵凫》宋错金银凫尊 · 0.85 描骨四连杆台 ⇄ 午后窗边书桌 | [`works/C-02/live.html`](works/C-02/live.html) |
| **`[C]` 文创** | `C-03` | 第 15 章 | 器物呼吸与平静电路 · 双阈值迟滞台 ⇄ 书斋一日四时 | [`works/C-03/live.html`](works/C-03/live.html) |
| **`[C]` 文创** | `C-04` | 第 16 章 | 不倒翁手感与真机开料 · 重心试梳台 ⇄ 桌面拨推与 1:1 刀模 | [`works/C-04/live.html`](works/C-04/live.html) |
| **`[X]` 跨媒介** | `X-01` | 第 17 章 | 格物美术馆联展 · 同源信号剖面台 ⇄ 第一人称推门看展 | [`works/X-01/live.html`](works/X-01/live.html) |

---

## 二、`L2` 单点原理微实验台层（`labs/` · 9 座独立微台 + 子印画室）

> 每座微台聚焦单一核心物理/视觉/硬件临界点，提供直觉交互对照，并与对应 `special/` 旗舰现场双向互通。

| 领域 | 目录名 | 微台名称与核心实验 | 关联章次与配对特展 | 入口路径 |
| :---: | :--- | :--- | :--- | :--- |
| **`[B/M]`** | `code2video-pool` | **一杆清台 · 代码拍片（Code-to-Video）八步剥层微台**（1–8 号彩球拆解网格、错峰、缓动、1920Hz 60 杆寻优、TSL 木纹、模态合成音、按帧总控与宏块） | 第 4 章 × 第 10 章 | [`labs/code2video-pool/index.html`](labs/code2video-pool/index.html) |
| **`[G]`** | `recoil-risk` | **倍率与回弹临界台**（0s/6s 缓冲、二阶阻尼与止盈过载拐点） | 第 5 章 ⇄ `special/tide-station` | [`labs/recoil-risk/index.html`](labs/recoil-risk/index.html) |
| **`[G]`** | `tray-inertia` | **滑行、容错与惯性微台**（纸球 vs 汤碗松手滑行、83.3 vs 91.7 ms 宽容窗、静音去分盲测） | 第 5–8 章 ⇄ `special/steady-tray` | [`labs/tray-inertia/index.html`](labs/tray-inertia/index.html) |
| **`[M]`** | `impasto-hotel` | **油画笔触着色、铁艺电梯转场与门缝声场微台**（含 [`00-START.html`](labs/impasto-hotel/00-START.html) 合订总目录与 [`points/`](labs/impasto-hotel/points/index.html) 34.3 万点**《云上点彩》**双岛印画室） | 第 10 / 12 章 ⇄ `special/hotel-1999` | [`labs/impasto-hotel/index.html`](labs/impasto-hotel/index.html) |
| **`[M]`** | `diorama-cinema` | **尺度、定格抽帧与声画发条微台**（移轴微距、12fps vs 60fps 盲比、跳轴修复、1.5s 发条余韵） | 第 10 章 ⇄ `special/cat-express` | [`labs/diorama-cinema/index.html`](labs/diorama-cinema/index.html) |
| **`[M]`** | `lie-factor` | **一秒戳穿数据谎言台**（开方半径 `LF=1.000` vs 线性半径 `LF=2.778`、透视误差、SHA-256 篡改拦截） | 第 11 章 ⇄ `special/scutari-walk` | [`labs/lie-factor/index.html`](labs/lie-factor/index.html) |
| **`[C]`** | `action-to-hardware` | **动作到硬件选型微台**（手势/距离/敲击动作与传感器选型盲测） | 第 13 / 15 章 ⇄ `special/blueprint-brief` | [`labs/action-to-hardware/index.html`](labs/action-to-hardware/index.html) |
| **`[C]`** | `wing-pcb-fit` | **翼下显隐、接口追踪与光色微台**（5200K 切割垫风、A/B/C 三态、丝印压字 DRC、J1–J4 四步追踪） | 第 14–16 章 ⇄ `special/lingfu-pcb` | [`labs/wing-pcb-fit/index.html`](labs/wing-pcb-fit/index.html) |
| **`[C]`** | `paper-fold` | **折纸机关与闭合微台**（起折刚度、V折/滑轨/转盘闭合、8mm 错折越边与纸厚余量） | 第 13–16 章 ⇄ `special/banquet-popup` | [`labs/paper-fold/index.html`](labs/paper-fold/index.html) |

---

## 三、`L3` 破箱完整实玩特展与工业资产层（`special/` · 15 座旗舰单元）

> 撤去单点实验方盒，交付完整可玩游戏、长镜三维电影、空间传送门、真机智造文件（`.STL / .PLY / .SVG / .kicad_pcb / .pdf`）直出工坊及商业引擎资产包。

### 0. `[B]` 全书序曲与物性切口特展（1 座）

| 目录名 | 作品名称与版本 | 核心亮点与教学锚点 | 入口路径 |
| :--- | :--- | :--- | :--- |
| `phoenix-crown` | **《凤衔珠 · 第九只凤》明孝端皇后九龙九凤冠 R2（B-00）** | 立体花丝九龙与放射点翠羽丝 R2 重构、回眸寻冠后低头衔珠的第九只凤、漆竹冠胎透视与分层拆解、`?lab=pearl` 120Hz 悬珠余摆 vs 贴牢对照（前言 × 第 1/14 章） | [`special/phoenix-crown/index.html`](special/phoenix-crown/index.html) |

### 1. `[G]` 创新游戏设计特展（4 座）

| 目录名 | 作品名称与版本 | 核心亮点与教学锚点 | 入口路径 |
| :--- | :--- | :--- | :--- |
| `mistport-v8` | **《雾港夜航 V8》**雨夜海港开放街区 | 完整港城步行/飞车/进店对话、60 段离线语音、`X` 键性能三档与防重播剖面（第 5–8 章综合参照） | [`special/mistport-v8/index.html`](special/mistport-v8/index.html) |
| `tide-station` | **《子夜水闸 · 观澜守夜》R2** | 159 部件 Blender Draco GLB、真实镜面水、多部件黄铜稳控仪、单闸渐进三闸联防与观摩接管（第 5 章） | [`special/tide-station/index.html`](special/tide-station/index.html) |
| `steady-tray` | **《端稳了！》小满饭庄跑堂街机 R2.3** | 暖阳手绘三关（大厅/窄道/急转角）、120Hz 二阶汤面摆、`X` 判定框与 `U/I` 差一步救碗慢放（第 5–8 章） | [`special/steady-tray/index.html`](special/steady-tray/index.html) |
| `aftermath-diorama` | **《流动沙盘 · 12.2 米无限路》IV** | 双段流式地质管线剖面、倒车种子原位记忆、68 行 TSL 实时压草物理 + [`minitool/`](special/aftermath-diorama/minitool/index.html) 959KB 移动端对照（第 4/6 章） | [`special/aftermath-diorama/index.html`](special/aftermath-diorama/index.html) |

### 2. `[M]` 智能媒体、三维影像与空间叙事特展（5 座）

| 目录名 | 作品名称与版本 | 核心亮点与教学锚点 | 入口路径 |
| :--- | :--- | :--- | :--- |
| `hotel-1999` | **《千禧旅馆 1999 · Hôtel de l’An 2000》R9 九版合订** | 七层法式厚涂油画 `90s` 一镜到底三维电影 + [`passage.html`](special/hotel-1999/passage.html) 双相机空间光圈连穿七境 + `135 MiB` 导演成片 MP4 + 11 幅 4K 图版（第 10/12 章） | [`special/hotel-1999/index.html`](special/hotel-1999/index.html) |
| `asia-city` | **《ASIA CITY · 海报突破纸面》R2.2.1** | 12 幅国际海报动态星环、黑骆驼破纸而出、穿屏降落拱顶双壁正字展廊 + `154 MiB` 展厅无损影片同源双态（第 9/12 章） | [`special/asia-city/index.html`](special/asia-city/index.html) |
| `cat-express` | **《午夜喵专列》黄铜景箱定格剧场 R1** | 100:1 键盘桌面微缩奇旅、四层景箱拆解、12fps 偶人律动、四轨手作拟音与 16:9 ⇄ 9:16 窥视匣重构图（第 10 章） | [`special/cat-express/index.html`](special/cat-express/index.html) |
| `scutari-walk` | **《1855 长廊 · 1854.04—1856.03》R1** | 120 米 24 拱红砖数据长廊、1858 原始统计月表 SHA-256 验真、`L` 键错误线性虚影刺破穹顶（第 11 章） | [`special/scutari-walk/index.html`](special/scutari-walk/index.html) |
| `bamboo-atlas` | **《竹境 · Bamboo Atlas》全球三维竹海** | 6 大洲 23 处实时三维竹林、14,438 条 GBIF 标本、五卷双语金绢《竹境纲目》与 SIGGRAPH 2×2m 申报范本（第 12/17 章） | [`special/bamboo-atlas/index.html`](special/bamboo-atlas/index.html) |

### 3. `[C / X]` 智能文创、增材智造与商业引擎资产（5 座）

| 目录名 | 作品名称与版本 | 核心亮点与教学锚点 | 入口路径 |
| :--- | :--- | :--- | :--- |
| `pointcloud-island` | **《点彩成岛 · 细彩版》画作立体块与 3D 打印工坊** | `0.32×` 哑光细彩/圆珠/方块（最高 `92,545` 点）、任意画作/照片本地导入转立体块微雕、`R` 键画中漫游、`2560px PNG` / 全彩 `.PLY` / `114,240` 面水密 `.STL` / 五层 `.SVG` 直出（第 9/12/16 章） | [`special/pointcloud-island/index.html`](special/pointcloud-island/index.html) |
| `lingfu-pcb` | **《灵凫 · 翼下藏光》自绘羽脉 PCB 工坊 R1** | 5200K 白昼实验桌、开翼 75° 深青沉金羽脉板、`Rev.A` 撞杆漏光 vs `Rev.B`（`+4.12mm` 净距）对照、`1:1 SVG` 与 KiCad/BOM 直出（第 14–16 章） | [`special/lingfu-pcb/index.html`](special/lingfu-pcb/index.html) |
| `banquet-popup` | **《一拉就开席》三跨页无电家宴立体书 R2** | 手绘木刻家宴、拉签入座/抽条上菜/转盘读菜序、`12s` 巡演、`X` 印前四层套准、`2×A3` 彩样 PDF 与 `9×A3` 刀模 SVG（第 13–16 章） | [`special/banquet-popup/index.html`](special/banquet-popup/index.html) |
| `blueprint-brief` | **《檐兽》开源硬件产品蓝图立项台** | 端侧伴侣硬件立项书、供电/热功耗预算、单套试作 vs 小批量双轨 BOM 算账台（第 13/16 章） | [`special/blueprint-brief/index.html`](special/blueprint-brief/index.html) |
| `yanshou-r2-unity` | **《檐兽 · 螭吻 R2》五块青釉商业引擎资产包** | 对标商业游戏管线的 Blender 原生雕塑、4K PBR 法线/遮罩贴图与 Unity `YS_Chiwen_R2.fbx` 预制体标准包（第 16/17 章） | [`special/yanshou-r2-unity/README.md`](special/yanshou-r2-unity/README.md) |
