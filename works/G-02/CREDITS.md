# 沉眠圣所 · 来源与用途

## 一　设计与原创资产

《智能艺术与创新设计》给定任务、建筑控制尺度、光色、关卡主题、交互目标、题签与教材阅读范围。本章以三层拱廊和单向吊桥重新设计动线，塔体、探索者、吊桥、悬灯、采光环、窄阶和枯藤均为本案原创。场景不指涉具体遗址，没有使用遗址扫描、商业资产、游戏图像或外购贴图。

五组表面图来自种子控制的程序材质。石构顶点遮蔽由本案网格的半球采样计算。风、堂音、石响、落锁与绞链声来自浏览器合成，未引用音频采样。纯净态、半溶态和巡检态图像由本章同一浏览器场景直接截取，缩图由对应 PNG 生成。

## 二　制作与技术依赖

本案使用 AI 辅助编写建模脚本、关卡语法、时间轴、着色、交互与验证程序。静态外壳使用 Blender 4.3.2 保存。可编辑的默认机关集合与实时装配器同源，移交方法见 assets/REBUILD.md。工作台根据格点图重建可变结构。结构与机构的尺寸仅用于本教学模型。

复用格物工坊 Pack-00 r2 的本地引擎、门户与校验代码。Three.js r187 及配套模块遵循 MIT 许可，Draco 使用 Apache-2.0 许可。公共依赖和许可留在总工程。本章只提供自己的源码、资产、示例和证据。Blender、Python 数值与图像工具、Node.js、Playwright、Chromium、Draco 编解码工具和 Khronos glTF Validator 用于制作或验收，没有将外部运行程序、第三方字体和在线服务装入本包。

## 三　题签与学术出处

- 《道德经》第十一章，参校美国国会图书馆藏本 WDL 13543 “无用第十一”影页和《太上老子道德经》上卷第十一章。正文转为简体，补现代标点。题签限于观画与原理页导语。
- Jay Appleton, The Experience of Landscape, Wiley, 1975。参阅美国国会图书馆记录 96001681 所列修订版出版说明。瞭望与庇护为观察框架。格点可见率是本课为比较路径自行定义的量。
- Andrew Williams, History of Digital Games: Developments in Art, Design and Interaction, CRC Press, 2017，第 4 章 The Golden Age Arcade (1978–1984)。教材提供的第 79–81 页作延伸阅读定位，未直接核读该版纸本页。游戏设计过程参阅 Nintendo, Iwata Asks: New Super Mario Bros. Wii, Vol. 1, §1。纵向动线的教学拆解为本章分析，没有复刻游戏角色、关卡或音画。
- MIT OpenCourseWare, 15.082J Network Optimization, Fall 2010, Lecture 3, Graph Search Algorithms。搜索与前驱回溯单独实现，以独立的反复边松弛结果交叉核对。
