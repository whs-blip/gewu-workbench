# 檐兽蓝图立项台 · R2 独立檐兽

## 放进 Unity

1. 把 `Unity/YS_Chiwen_R2` 整个文件夹复制到项目的 `Assets` 下，保留 FBX 和 `Textures` 的相对位置。
2. 等脚本编译完成，在 Project 窗口选中 `YS_Chiwen_R2.fbx`，执行菜单 **Assets → C201 → Build R2 Prefab**。工具按当前项目的 Built-in、URP 或 HDRP 管线建立材质，在 FBX 旁生成新的 `R2_Prefab` 文件夹。再次执行会另建文件夹。
3. 将生成的 `YS_Chiwen_R2.prefab` 拖到自己的台面节点下。移动或等比缩放根节点。选中场景中的根节点，在 Inspector 用「整体展开」「全部复位」或逐件「移出」「复位」检查组装。

只有 FBX 和贴图也能使用。已有抓取系统时，可以不复制两个 C# 文件，按下表设置材质并直接控制五个子节点。材质生成工具只在手动执行时设置本包 FBX 和三张 Unity 贴图的导入参数。包内不含场景、展台、灯光、相机、刚体、碰撞器或交互框架。

## 五个独立网格

四条斜缝贯穿主体。鳞片、卷云、眼睛和枝角跟随所在块。每个轴心位于本件内部区域，组装位置由父节点的局部坐标确定。

| 编号 | FBX / Blender 节点 | 部位 | 三角面 |
| --- | --- | --- | ---: |
| 1 | YS01_Crest | 上部卷脊与鳞纹 | 209,754 |
| 2 | YS02_Watcher | 回首小兽与云纹 | 78,098 |
| 3 | YS03_Haunch | 肩腹与爪 | 65,042 |
| 4 | YS04_Dragon | 主兽、双眼与枝角 | 115,978 |
| 5 | YS05_Jaw | 下颌与须纹 | 24,748 |

装配尺寸约为宽 123.67 mm、高 90.80 mm、厚 33.51 mm，原点高度在底面。FBX 使用米制、Y 向上，共 493,620 个三角面，五件共享一套 UV 和一个材质。此版保留近看细节，建议在目标设备上实测帧率与显存占用。请保留导入的法线和切线，索引格式用 Auto 或 32 bit，避免把五块合并或标为静态批处理。

## 对接自己的交互

根组件是 `C201.RidgeBeast.YSR2Assembly`。编号从 1 开始，脚本只在调用时改变姿态。

| 调用 | 用途 |
| --- | --- |
| `GetPart(id)` | 获取该件 Transform，可添加自己的抓取或点选组件 |
| `SetPart(id, t)` | 只动一件，t 从 0 到 1 沿预设方向抽出，反向推回 |
| `DetachPart(id)` 和 `SnapPart(id)` | 单件移出和归位，归位时恢复父节点、位置、旋转和缩放 |
| `TakePart(id, hand)` | 转交给手柄节点并保持世界姿态，释放时由你的系统调用归位 |
| `GetHomeWorldPosition(id)` 和 `TrySnap(id, range)` | 获取实时装配点，按世界距离判断能否吸附，成功时自动对齐 |
| `SetExploded(t)` 和 `RestoreAll()` | 同步展开五块或全部复位 |

例如，让 4 号主兽跟随进度条时，调用 `assembly.SetPart(4, slider.value)`。整体展开与单件抽出采用不同轨迹，切换前先调用 `RestoreAll()`。自由抓取时请自行处理碰撞和释放。若手柄会被销毁，先将抓取件归位。

## 手动指定贴图

PNG 均为 4096 × 4096。建议使用 Clamp、Mip Maps 和 4096 最大导入尺寸。

| 文件 | 导入 | 连接 |
| --- | --- | --- |
| YS_BaseColor.png | sRGB 开 | Albedo 或 Base Map，颜色乘白色 |
| YS_Normal.png | Normal map | 切线空间 +Y，强度 1，关闭灰度转法线 |
| YS_Mask.png | sRGB 关，保留原始 Alpha | Standard 与 URP 接 Metallic 和 Occlusion 两个槽，光滑度读取 Metallic Alpha。HDRP 接 Mask Map |
| YS_Roughness.png | sRGB 关 | 独立粗糙度，用于自定义着色器或 DCC |

Mask 的 R 为金属度，G 为单件环境遮蔽，B 留空，A 为光滑度，即 1 减去粗糙度。陶质表面的金属度为零。外层 `PBR` 文件夹另附 AO、Metallic、Coat 独立灰度图。Coat 是釉层权重，原材质的釉层粗糙度为 0.265。烘焙时五块分离，接缝间的投影留给引擎实时计算。

## Blender 源文件

用 Blender 4.3 或更高版本打开 `Blender/YS_Chiwen_R2.blend`。源文件保留程序化青釉、露胎和开片节点，以及五块网格的 UV 与装饰顶点组，不依赖外部纹理。用 Cycles 渲染视图检查材质。自定义属性 `pull_mm` 和 `spread_mm` 分别保存单件抽出和整体展开的 Blender 位移向量，单位为毫米。

装配位存放在 Delta Location。物体模式下选中任意件，按 **Alt+G** 复位位置，**Alt+R** 复位旋转，**Alt+S** 复位缩放。保留 `YS_Clay` 属性以让釉色跟随各块。修改源材质或网格后需重新烘焙才能同步到 Unity。

## 分块对照

下图用包内 FBX 重新导入 Blender 后以 Cycles 渲染。按左上至右下依次为 1 至 5 号件。Unity 中的光泽与亮度取决于当前管线和场景灯光。

![五块檐兽的整体展开位置](Assembly.png)
