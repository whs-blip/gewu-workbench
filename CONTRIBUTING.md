# 《格物工坊》GitHub 首次建仓上传与持续实时更新规范

本文档为仓库维护者提供两套标准化工作流：**① 首次将完整 2.4 GB 工程安全上传至 GitHub**，以及 **② 后续每次新增/升级案例时的实时更新规范**。

---

## 一、GitHub 仓库架构与 >100 MiB 大影片托管策略（免 LFS 配额方案）

远程仓库：**`https://github.com/whs-blip/gewu-workbench`**（Public 公开仓库）  
在线直玩展馆（GitHub Pages）：**`https://whs-blip.github.io/gewu-workbench/portal/index.html`**

- **主分支（`main`）直接托管全部 `2,620` 个交互工程与三维资产文件**（均 `< 45 MiB`，无需安装 `git-lfs`，零 LFS 流量扣费）；
- **两部超过 GitHub 单文件 `100 MiB` 硬限制的无损导演成片**（`special/asia-city/film/ASIA-CITY_R2.2_35s.mp4` `154 MiB` 与 `special/hotel-1999/hotel_1999_director_cut.mp4` `135 MiB`）保留在本机原路径供 `http://127.0.0.1:4173` 离线放映，在 [`.gitignore`](.gitignore) 中排除进普通 Git 历史，并作为免费附件托管于本仓库 **GitHub Release `v3.2`**（单文件支持最高 `2 GiB`）：
  - **换新电脑克隆后一键拉回两部原片并校验 SHA-256**：
    ```bash
    npm run fetch:films
    ```
  - **后续若新增超过 `95 MiB` 的无损成片**：将其相对路径加入 `.gitignore` 与 [`scripts/fetch-films.mjs`](scripts/fetch-films.mjs)，然后执行 `gh release upload v3.2 <文件路径> -R whs-blip/gewu-workbench --clobber` 即可。

---

## 二、后续每次新增或更新案例：三秒分类决策树

每当做出新案例或收到新的 `Pack-*.zip`，按以下决策树落位，绝不破坏既有工程：

```mermaid
flowchart LR
    NEW["新增 / 更新一个案例"] --> Q1{"它的体量与目标是什么？"}
    Q1 -->|"① 5分钟看懂单一原理<br/>1-4个旋钮对比临界点"| D_LAB["放入 labs/英文短名/<br/>入口: labs/xxx/index.html"]
    Q1 -->|"② 完整游戏 / 三维影片 / 漫游空间<br/>或导出 STL·PCB·SVG·Unity 资产"| D_SPEC["放入 special/英文短名/<br/>入口: special/xxx/index.html"]
    Q1 -->|"③ 双目录标准包 (如 Pack-S3/S5)<br/>同时含 labs/ 与 special/"| D_DUAL["直接解压至仓库根目录<br/>自动落入 labs/xxx 与 special/yyy"]
    Q1 -->|"④ 修订纸书 17 章正选主干展台"| D_WORK["更新 works/B|G|M|C|X-0x/<br/>并核对 book_truth.json"]
```

### 目录命名与离线合规四条铁律

1. **统一 `kebab-case` 小写连字符目录名**：如 `special/pointcloud-island/`、`special/hotel-1999/`、`labs/code2video-pool/`（避免空格、中文路径或大写混排导致跨平台 URL 转义问题）。
2. **100% 离线零外链红线（`portal/gate.js` 自动拦截）**：
   - 运行时代码（`.html / .js / .mjs / .css / .json / .svg`）**严禁**引用任何外部 CDN（如 `unpkg.com`、`jsdelivr.net`、`googleapis.com`）或远端图片/字体/API；
   - Three.js 统一通过相对路径复用 `../../vendor/three/three.webgpu.js`（或包内自带 `runtime/`），音频首次进入**默认静音**；
   - 严禁在任何文件中硬编码 API Key / Token（`sk-...`、`ghp_...`、`AIza...`）。
3. **必备自包含文件**：每个新增的 `special/<slug>/` 建议包含：
   - `index.html`（主交互入口）
   - `explainer.html`（教学原理/工艺讲义页）
   - `preview.webp`（门户卡片缩略图，建议 `16:10` 或 `16:9`）
   - `CREDITS.md`（至少包含 3 个 `## ` 二级标题：来源溯源、开源许可、`GB 45438—2025` 生成合成标识，且不含 `待填` 等占位词）
4. **登记门户与分类表（可选但推荐）**：
   - 在 [`scripts/sync-catalog.mjs`](scripts/sync-catalog.mjs) 的 `UNIT_DOMAIN_MAP` 中为新目录标明所属篇章（`'B' | 'G' | 'M' | 'C' | 'X'`）；
   - 如需展示在总门户首屏画廊与进阶生命树，同步在 [`portal/index.html`](portal/index.html) 的 `.playable-grid` 增加一张展卡，并在 [`portal/tree-registry.json`](portal/tree-registry.json) 增加对应支线条目，最后补入 [`CATALOG.md`](CATALOG.md)。

---

## 三、日常实时更新到 GitHub 的标准三步口令

每次改完代码、换完模型或放入新案例目录后，只需在根目录运行：

```bash
# 第一步：一键清理 .DS_Store、刷新 docs/catalog.json、重签 SHA-256 清单并跑通离线门禁核验
npm run sync

# 第二步：查看变更并提交
git status
git add -A && git commit -m "feat(special): 新增/更新 <案例名称>"

# 第三步：实时推送到 GitHub
git push
```

> 只要 `npm run sync` 输出 **`[3/3] 格物工坊 GitHub 同步预检全部通过！`**，就代表全仓 2,600+ 个文件的离线完整性、零外链门禁、SHA-256 发布清单与 GitHub Actions CI 检查已 100% 闭合。
