# 灵凫 · 翼下藏光（Pack-S3 · R1）

《智能艺术与创新设计》 · 格物工坊 · 第三篇智能文创艺术专题（第 14–16 章贯穿 · 改稿清单 38–39 页 / 第 15 章 164–165 页）

解压后保留 `labs/wing-pcb-fit/` 与 `special/lingfu-pcb/` 两个顶层目录并入总工程根目录，或在本目录运行独立离线服务：

```sh
node special/lingfu-pcb/serve.mjs
```

- **三维白昼硬件工坊**：`http://127.0.0.1:4173/special/lingfu-pcb/`（独立运行默认 `4183` 端口）
- **翼下显隐与接口追踪微台**：`http://127.0.0.1:4173/labs/wing-pcb-fit/`
- **完整制板指南与 4K 图版长文**：`http://127.0.0.1:4173/special/lingfu-pcb/explainer.html`

## 核心交互与快捷键

| 快捷键 / 入口 | 功能 |
| :--- | :--- |
| `1` – `5` | 切换五态：日常闭翼态 / 翻翼检修态 75° / Rev.A⇄Rev.B 对照 / X 光与连杆包络 / 1:1 制板直出 |
| `X` | 开启或关闭 X 光分层透视（可独立勾选 `Edge.Cuts`、`F.Cu`、`F.SilkS`、木翼挡光檐、四连杆 360° 禁入区） |
| `B` | 一键拉合北窗百叶帘（5200K 明亮白昼实验室 ⇄ 暗室验光） |
| `R` | 切换 `Rev.A` 初版故障（`-2.40 mm` 撞杆 + `42°` 漏光）与 `Rev.B` 改版（`+4.12 mm` 净距 + `14°` 挡光檐） |
| `N` | 模拟手掌靠近触发 `13.8°` 点首与 `2200 K` 翼缝暖光 |
| `Tab` / `Esc` | 摊开 / 合上《翼下藏光制板与评审卷》（五阶验证、透明成本与通电前四项安全复核） |
| `M` / `C` | 开启/关闭程序化木轴与微舵机声场（默认静音）/ 切换声音字幕 |
| `H` / `Shift+P` | 切换无界面纯净拍摄态 / 导出当前视角原生 4K PNG |

## 出版级 4K 实机图版与 1:1 制造文件
- `evidence/closed-glint.png`、`evidence/open-wing.png`：同机位闭翼掠光与开翼 75° 检修原生 `3840 × 2160` 试片；
- `evidence/pcb-detail.png`：深青沉金羽脉丝印与接口留白微距 4K 特写；
- `evidence/revA-vs-revB.png`：第 15 章图 15-5 左右对照（Rev.A 撞杆漏光 vs Rev.B 卧插挡檐）；
- `evidence/xray-clearance.png`：板框、铜线与四连杆 360° 禁入区 X 光 4K 叠合；
- `evidence/lab.png`：《翼下显隐、接口追踪与光色微台》完整 4K 实机图；
- `exports/lingfu_wing_pcb_1to1.svg`、`.kicad_sch`、`.kicad_pcb`、`_bom.csv`：由 `pcb-kernel.mjs` 实时生成的真实 1:1 制造与课堂纸模文件。

## 本地复验

```sh
node special/lingfu-pcb/tests/unit.mjs
node special/lingfu-pcb/verify.mjs --unit
node special/lingfu-pcb/verify.mjs --software
```
