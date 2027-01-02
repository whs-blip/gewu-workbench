# 格物工坊 · Gewu Workbench

> **国家级新形态教材《智能艺术与创新设计》随书实时三维交互引擎、白盒原理微台与跨媒介数字展馆**  
> `WebGPU + TSL / WebGL 2` · `120 Hz 确定性物理` · `零外部 CDN 离线运行` · `SHA-256 逐字节门禁核验`

### 🌐 在线直接试玩（免下载 · 浏览器点开即玩全部 42 个 3D 案例）

- **🏛️ 《格物工坊》在线总门户展馆**：**https://whs-blip.github.io/gewu-workbench/portal/index.html**
- **🔦 最新升维旗舰 `Pack-UP1`《刹那风灯 · 照到哪儿时间才流动》R3**：**https://whs-blip.github.io/gewu-workbench/special/still-lantern/index.html**（时间锥微台：**[labs/time-cone](https://whs-blip.github.io/gewu-workbench/labs/time-cone/index.html)**）
- **🐉 《檐兽 · 青釉螭吻》五分件斜缝实时 3D 拆装展台**：**https://whs-blip.github.io/gewu-workbench/portal/yanshou/live.html**
- **🔔 `Pack-00`《听瓷 · 青釉悬钟》共享校准台**：**https://whs-blip.github.io/gewu-workbench/live.html**
- **👑 全书序曲 `B-00`《凤衔珠 · 第九只凤》（九龙九凤冠 R2）**：**https://whs-blip.github.io/gewu-workbench/special/phoenix-crown/index.html**
- **🎬 《千禧旅馆 1999 · Hôtel de l’An 2000》R9 七层三维油画长镜**：**https://whs-blip.github.io/gewu-workbench/special/hotel-1999/index.html**（穿门漫游：**[passage.html](https://whs-blip.github.io/gewu-workbench/special/hotel-1999/passage.html)**）
- **🏝️ 《点彩成岛 · 细彩版》画作粒子化漫游与 3D 打印工坊**：**https://whs-blip.github.io/gewu-workbench/special/pointcloud-island/index.html**
- **📖 全部 42 个案例在线直玩总表**：见 **[CATALOG.md](CATALOG.md)**（点每行右侧 `在线试玩 ↗` 即可直接运行，请勿在 GitHub 代码列表直接点 `.html` 源码文件）

![格物工坊总门户](docs/views/portal.png)

---

## 一、快速启动（零 npm 安装即可本地运行）

需 **Node.js ≥ 20** 及开启硬件加速的现代浏览器（Chrome / Edge / Safari）：

| 操作系统 | 启动方式 |
| :--- | :--- |
| **macOS** | 双击根目录 `start.command`，或在终端运行 `npm start`（即 `node serve.mjs --open`） |
| **Windows** | 双击根目录 `start.bat`，或在终端运行 `node serve.mjs --open` |
| **Linux / 命令行** | 运行 `node serve.mjs` 后浏览器打开 `http://127.0.0.1:4173/portal/index.html` |

- **总门户展馆**：`http://127.0.0.1:4173/portal/index.html`
- **Pack-00《听瓷》共享校准台**：`http://127.0.0.1:4173/live.html`（详细校准操作见 [docs/PACK00_GUIDE.md](docs/PACK00_GUIDE.md)）

---

## 二、仓库分类框架：四纵层 × 五横域（共 42 个交互与工业资产单元）

为便于随书教学检索与后续在 GitHub 持续实时更新，全仓严格按 **「四层工程定位（决定目录落位）× 五大学科领域（决定章节归属）」** 组织，所有单元完整名录见 **[CATALOG.md](CATALOG.md)**（机器可读索引见 [docs/catalog.json](docs/catalog.json)）：

```mermaid
flowchart TB
    subgraph L0["L0 · 共享内核与门户治理层 (根目录 / shared / vendor / portal)"]
        P0["Pack-00《听瓷》校准台 · Three.js r187 WebGPU/TSL · EngineShell · SHA-256 离线门禁"]
    end

    subgraph L1["L1 · 教材 17 章正选主干层 (works/ · 17 座标准展台)"]
        W_B["[B] 导论篇 4 案<br/>works/B-01..B-04"]
        W_G["[G] 游戏篇 4 案<br/>works/G-01..G-04"]
        W_M["[M] 媒体篇 4 案<br/>works/M-01..M-04"]
        W_C["[C] 文创篇 4 案<br/>works/C-01..C-04"]
        W_X["[X] 跨媒介 1 案<br/>works/X-01"]
    end

    subgraph L2["L2 · 单点原理微实验台层 (labs/ · 9 座独立微台 + 2 座内嵌子台)"]
        L_ALL["5 分钟 1-4 个滑块看懂单一临界点<br/>code2video-pool · impasto-hotel · lie-factor · recoil-risk<br/>tray-inertia · diorama-cinema · wing-pcb-fit · paper-fold · action-to-hardware"]
    end

    subgraph L3["L3 · 破箱完整实玩特展与工业资产层 (special/ · 15 座旗舰现场)"]
        S_B["[B] 序曲重器 1 座<br/>phoenix-crown (九龙九凤冠 R2)"]
        S_G["[G] 游戏实玩 4 座<br/>mistport-v8 · tide-station<br/>steady-tray · aftermath-diorama"]
        S_M["[M] 媒体与空间 5 座<br/>hotel-1999 · asia-city · cat-express<br/>scutari-walk · bamboo-atlas"]
        S_C["[C/X] 文创智造与商业资产 5 座<br/>pointcloud-island · lingfu-pcb · banquet-popup<br/>blueprint-brief · yanshou-r2-unity"]
    end

    L0 --> L1
    L1 --> L2
    L2 --> L3
```

### 1. 顶层目录职责速查表

| 顶层目录 / 文件 | 分类层级 | 存放内容与边界约定 |
| :--- | :---: | :--- |
| [`portal/`](portal/) | **L0 门户** | 总门户展馆 UI、17 章状态核验器（`gate.js`）、进阶生命树（`tree-registry.json`）、技能组合器与契约评测 |
| [`shared/`](shared/) & [`vendor/`](vendor/) | **L0 内核** | 17 章共用的 `EngineShell` 操控台、120Hz 时钟、空间溶解着色器、离线打包的 `Three.js r187` 与 Draco 解码器 |
| [`works/`](works/) | **L1 主干** | **教材第 1–17 章正选展台**（`B-01..04`、`G-01..04`、`M-01..04`、`C-01..04`、`X-01`），受 `book_truth.json` 严格锁定 |
| [`labs/`](labs/) | **L2 微台** | **单点原理微实验台**（每目录一个核心机制/视听/造物规律实验，可独立运行，亦可与 `special/` 双向互跳） |
| [`special/`](special/) | **L3 特展** | **破箱完整可玩游戏、长镜三维电影、空间传送门、3D 打印/PCB/刀模直出工坊及 Unity/Blender 工业资产包** |
| [`scripts/`](scripts/) & [`tests/`](tests/) | **自动化** | `npm run sync` 一键分类盘点与 `SHA-256` 清单重签脚本、物理确定性回放测试、门户零外链安全测试 |
| [`docs/`](docs/) & [`schemas/`](schemas/) | **档案** | 自动生成的 `catalog.json` 全仓分类清单、`Pack-00` 校准手册、基准性能遥测与 JSON Schema |

---

### 2. 五大学科领域精选旗舰入口

| 领域代号与篇章 | L1 教材正选主干（`works/`） | L2 原理微台（`labs/`） | L3 破箱完整特展与造物工坊（`special/`） |
| :--- | :--- | :--- | :--- |
| **`[B]` 导论篇**<br/>序曲 & 第 1–4 章 | `B-01` 手性晶格 · `B-02` 海绵城市<br/>`B-03` 寒江涡雪 · `B-04` 百窗复廊 | [`code2video-pool`](labs/code2video-pool/)<br/>一杆清台·代码拍片八步剥层 | [`phoenix-crown`](special/phoenix-crown/) 序曲 B-00《凤衔珠·第九只凤》九龙九凤冠 R2（含 `?lab=pearl` 悬珠余摆微台） |
| **`[G]` 第一篇 · 游戏**<br/>第 5–8 章 | `G-01` 日晷石苑 · `G-02` 沉眠圣所<br/>`G-03` 暗阁守藏人 · `G-04` 熄灯以北 | [`recoil-risk`](labs/recoil-risk/) 倍率回弹<br/>[`tray-inertia`](labs/tray-inertia/) 滑行容错<br/>`G-04/lab/wing` 燕鸥振翅 | [`mistport-v8`](special/mistport-v8/) 雾港夜航开放街区<br/>[`tide-station`](special/tide-station/) 子夜水闸 R2<br/>[`steady-tray`](special/steady-tray/) 端稳了 R2.3<br/>[`aftermath-diorama`](special/aftermath-diorama/) 12.2m 流动沙盘 |
| **`[M]` 第二篇 · 媒体**<br/>第 9–12 章 | `M-01` 飞檐与字骨 · `M-02` 典籍循证<br/>`M-03` 玫瑰与手术刀 · `M-04` 清水美术馆 | [`impasto-hotel`](labs/impasto-hotel/) 油画与门缝声场（含《云上点彩》）<br/>[`diorama-cinema`](labs/diorama-cinema/) 12fps 定格<br/>[`lie-factor`](labs/lie-factor/) 数据谎言台 | [`hotel-1999`](special/hotel-1999/) 千禧旅馆 1999 R9（长镜+穿门）<br/>[`asia-city`](special/asia-city/) 亚洲城市海报穿屏展廊<br/>[`cat-express`](special/cat-express/) 午夜喵专列景箱<br/>[`scutari-walk`](special/scutari-walk/) 1855 红砖数据长廊<br/>[`bamboo-atlas`](special/bamboo-atlas/) 竹境全球三维竹海 |
| **`[C]` 第三篇 · 文创**<br/>第 13–16 章 | `C-01` 活态五器 · `C-02` 宋尊《灵凫》<br/>`C-03` 平静电路 · `C-04` 不倒翁开料 | [`wing-pcb-fit`](labs/wing-pcb-fit/) 翼下接口四步追踪<br/>[`paper-fold`](labs/paper-fold/) 折纸闭合<br/>[`action-to-hardware`](labs/action-to-hardware/) 动作选型 | [`pointcloud-island`](special/pointcloud-island/) 点彩成岛·细彩 3D 打印工坊<br/>[`lingfu-pcb`](special/lingfu-pcb/) 灵凫·翼下藏光自绘 PCB<br/>[`banquet-popup`](special/banquet-popup/) 一拉就开席 R2 立体书<br/>[`blueprint-brief`](special/blueprint-brief/) 檐兽硬件立项台 |
| **`[X]` 第四篇 · 跨媒介**<br/>第 17 章 & 资产 | `X-01` 格物美术馆三厅同源联展 | 多厅同源信号剖面与展陈校核 | [`yanshou-r2-unity`](special/yanshou-r2-unity/) 檐兽·螭吻 R2 五块青釉商业引擎资产包（Blender + Unity） |

---

## 三、持续实时更新与新机克隆工作流

- **新电脑首次克隆后补齐两部 >100 MiB 无损导演成片**（托管于本仓 GitHub Release `v3.2`，免装 `git-lfs` 且不占 1GB LFS 流量额度）：
  ```bash
  npm run fetch:films
  ```
- **日常每次向 `labs/` 或 `special/` 新增/更新案例后，只需 3 条命令实时同步 GitHub**：
  ```bash
  # 1. 自动清理系统杂项、刷新 docs/catalog.json 分类表、检查大文件并重签 release-manifest.json
  npm run sync

  # 2. 提交变更并推送到 GitHub (whs-blip/gewu-workbench)
  git add -A && git commit -m "feat(special): add or update case"
  git push
  ```

详细的**新案例目录归类决策树、命名规范、大影片挂入 GitHub Release 操作步骤**，请参阅 **[CONTRIBUTING.md](CONTRIBUTING.md)**。

---

## 四、合规、文档与自动化核验导航

- **[CATALOG.md](CATALOG.md)**：全量 42 个交互展台、微台与工业资产包完整分类检索总目
- **[CONTRIBUTING.md](CONTRIBUTING.md)**：GitHub 首次推送指南、实时热更新规范与新案例接入决策树
- **[PACK_CONTRACT.md](PACK_CONTRACT.md)**：教材 17 章标准展台（`works/*`）接入协议
- **[CREDITS.md](CREDITS.md)**：开源引擎许可、馆藏公版溯源与 `GB 45438—2025` 生成合成内容透明披露
- **[docs/PACK00_GUIDE.md](docs/PACK00_GUIDE.md)**：`Pack-00`《听瓷》共享调试底座校准与自动化测试完整指南
