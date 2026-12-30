# 手性晶格与宋瓷冰裂　/　B-01　·　溯源与分工

## I　人类原创立意与审美裁决

《智能艺术与创新设计》课程作者团队提出方案 A 的三螺旋框架、第 1 章科学之问、古典原典的取舍与“暗房留白—对称破缺—均值坍缩反例”的审美策略，并给出不能逾越的学术、品牌与安全边界。B-01 的具体物件选择（天青釉弦纹长颈瓶、左右对映 α-石英、L-(+)-酒石酸样品、旧黄铜偏振分光镜架、多孔玄武岩台）和“同一机位四帧”的验收方式出自本项目指令。

最终个人署名、出版授权与对外许可由权利人依出版合同确认；本工程包不代替该确认，也不自行授予超出底座的许可。

## II　人机协同工程实现

本包由 DeepSeek Harness 编码智能体在委托方给定的方案 A、Pack-00 底座契约与 Pack-01 指令内完成工程实现，具体包括：

- 以 Blender 4.5.3 LTS 的程序化 Python 脚本构建瓶身、圈足、晶簇、光具座、玄武岩台与部件层级；完成法线/UV、三角化导出、10 射线余弦加权顶点遮蔽与 Draco GLB 烘焙。
- 以 Python 3.9 + NumPy 2.0.2 + SciPy 1.13.1 + Pillow 11.3.0 同源生成天青釉、多孔玄武岩、锤纹黄铜、石英与灰胎 WebP PBR 贴图，并导出供溶解态叠加层使用的 Voronoi 冰裂拓扑线段。
- 实现 Three.js r187 的 WebGPU/TSL 与 WebGL2/GLSL 场景模块、`?asset=procedural` 同源参数化替代网格、X-Ray 光学向量层、溶解态手性点阵与真实 160×90 画布读出分析器。
- 实现 `explainer.html` 的旋光、热失配应力、WCAG 相对亮度与 CIELAB 明度交互实验、预测对照和实测数据可视化；实现 `verify.mjs` 的纯 Node 与浏览器双路径验收。
- 修复底座共享 GLSL 溶解着色器中与 `transmission_fragment` 的局部变量重名（`n` → `scanN`），使石英与玻璃的透射材质在 `Dissolve` 模式下可正常编译；这是局部重命名，不改变 Pack-00 的输出语义。

工程实现没有使用远程图片生成、外部扫描模型、在线字体或 CDN 资产；所有 3D 几何、贴图、页面与试片均由随包脚本和本地渲染生成，或来自既有底座。

## III　一手科学文献、馆藏与开源许可

### 科学与事实来源

1. 上海交通大学国际合作与交流处：《全球125个最受关注的科学问题是哪些？有您感兴趣的吗？今天上海交大携手〈科学〉共同发布》，2021-04-10。查询于 2026-12-22。`https://global.sjtu.edu.cn/news/view/630`
2. Shanghai Jiao Tong University & Science/AAAS, *125 Questions: Exploration and Discovery*（2021 年增刊）。化学第 5 问：*Why does life require chirality?* 具体出版信息以出版方为准。
3. G. Laurent, D. Lacoste & P. Gaspard, “Emergence of homochirality in large molecular systems,” *PNAS* **118**(3), e2012741118 (2021). DOI: `10.1073/pnas.2012741118`。用于同手性、非平衡网络与对称破缺的科学背景；该文不是生命起源的定论。
4. 故宫博物院：《汝窑淡天青釉弦纹三足樽式炉》（故00145444）。查询于 2026-12-22。`https://www.dpm.org.cn/collection/ceramic/226752.html`。用于胎釉膨胀系数差异、开片与“冰裂纹”的表述；该馆藏器形与本作品的程序化长颈瓶不是同一器形，本包未使用馆藏图像。
5. W3C, *Web Content Accessibility Guidelines (WCAG) 2.2* (2023-10-05). `https://www.w3.org/TR/WCAG22/`。用于 sRGB 相对亮度与对比度公式的定义。
6. CIE, *CIE 15:2018 Colorimetry*, 4th ed. (2018)。用于 CIELAB L* 的标准定义。
7. C. Wyman, P.-P. Sloan & P. Shirley, “Simple Analytic Approximations to the CIE XYZ Color Matching Functions,” *Journal of Computer Graphics Techniques* **2**(2), 2013. `https://jcgt.org/published/0002/02/01/`。用于 2400 K 黑体谱的色度近似计算。
8. PubChem CID 444305（L-Tartaric acid）实验性质；欧盟委员会条例 (EU) No 231/2012 中 E 334 的规格。20 ℃、钠 D 线、20% w/v 水溶液的 `[α]D` 规格为 +11.5°～+13.5°，本包取 +12.0° 作代表值。查询于 2026-12-22。`https://pubchem.ncbi.nlm.nih.gov/compound/444305`
9. E. L. Eliel & S. H. Wilen, *Stereochemistry of Organic Compounds*, Wiley (1994)；C. Klein & B. Dutrow, *Manual of Mineral Science*, 23rd ed., Wiley (2008)。用于手性、对映体、旋光与石英形态的概念边界与延伸阅读。
10. 传世原典：王弼本《老子》第十一章“埏埴以为器，当其无，有器之用”；《庄子·人间世》“瞻彼阕者，虚室生白，吉祥止止”。录文以通行本核对；参考公开校对本：`https://zh.wikisource.org/wiki/道德經_(王弼本)` 与 `https://zh.wikisource.org/wiki/莊子/人間世`（原典均属公有领域）。古典引文只作哲学观照，不作现代科学结论的论据。

### 范围、教学模型与数据边界

- **瓶形**：天青釉弦纹长颈瓶是课程原创的程序化再设计，形制灵感来自宋代汝窑青瓷的弦纹、天青釉与开片传统，不对应馆藏文物的三维测绘；贴图中的开片为固定种子生成的程序化纹理，不是汝窑釉料配方或材料试验报告。
- **晶簇**：左右 α-石英簇以镜像参数生成，并以微小的端面偏斜与镜像排布提示对映关系；它们是视觉/教学模型，不是晶体学指数化或实测样品。L-(+)-酒石酸晶簇同样为示意几何。
- **2400 K 光源与旋光**：工作台的 2400 K 黄铜准直灯是黑体艺术光源；X-Ray 中显示的检偏角 α 按钠 D 线比旋度、`l = 1 dm`、`c = 0.20 g/mL` 计算，是教学计算与指针示意，不是该装置或样品的实测旋光值。
- **热失配模型**：`E = 70 GPa`、`ν = 0.22` 等参数是 silicate glass 的示例量级，只用于说明 Δα 与 ΔT 的方向性；不是汝窑天青釉的实测弹性常数或开裂阈值。
- **光学读出对照**：`(Yp98 + 0.05)/(Yp15 + 0.05)` 是把 WCAG 2.2 相对亮度公式用于两个真实像素分位的诊断量，不是对文本/界面合规性的评估；`ΔL*` 为 CIELAB 明度差，与 WCAG 对比度不是同一量。
- **颜色**：360° 之外的古典哲学术语与今天的光学/热学方程之间没有“古人早已提出”的推导关系；“留白”“虚室生白”只作为尺度、节制与功能的观看方式。

### 开源软件与随包许可

- Three.js r187：MIT，许可原文见总工程 `vendor/licenses/THREE.txt`；WebGPU/TSL 与 WebGL2 代码沿 `../../vendor/three/` 引用，不重复分发。
- Draco 解码器：Apache-2.0，许可原文见 `vendor/licenses/DRACO.txt`；压缩几何通过 `../../vendor/draco/` 解码。
- 共享引擎与构建工具：`shared/engine-shell.js`、`shared/dissolve-glsl.js`、`shared/dissolve-shader.js` 及门户样式属于 Pack-00 底座，按总工程约定复用；本包只对共享 GLSL 的局部变量作了不改变语义的重命名修复。
- 测试与构建工具：Playwright（Apache-2.0，仅验收时使用）、Blender 4.5.3 LTS（GPL，工具本身不随包分发，仅生成资产）、NumPy/SciPy（BSD 系）、Pillow（HPND）、Node.js（MIT 系）。各工具的许可与版本以各自发行版为准；本包不把这些工具整体转授给使用者。

### 本包数据与试片的产生

`assets/optical-metrics.json` 与 `evidence/game.png`、`evidence/dissolve.png`、`evidence/xray.png` 由 `verify.mjs` 在本机只读 HTTP 服务与真实 WebGPU/WebGL 渲染路径中生成；4K 试片使用 3840×2160 视口、同一 tick 与同一导演机位。`vertex-ao.bin` 为 Blender 装配态顶点 AO 的原始字节流（按 `asset-manifest.json` 的 `aoOrder` 分对象记录），GLB 同时把同值写入 `COLOR_0` 供运行时使用。浏览器截图与分析器的全部数值不来自硬编码。
