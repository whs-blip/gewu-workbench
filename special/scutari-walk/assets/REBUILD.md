# 重建红砖长廊

从解压目录进入 special/scutari-walk/assets。保留同根的 labs/lie-factor/nightingale-1858.json。离线浏览与单测直接使用随附产物，无需准备建模工具。

本次制备使用 Blender 4.3.2、Python 3.12、NumPy、SciPy、Pillow 及 Node 24。压缩阶段使用 @gltf-transform/core、@gltf-transform/extensions、@gltf-transform/functions 4.5.1 和 draco3d 1.5.7。把依赖放到 Node 可解析的位置。

```sh
python3 textures.py
blender --background --factory-startup --python-exit-code 1 --python build_assets.py
node compress.mjs
cd ../runtime
node portal/manifest.mjs --write
node portal/manifest.mjs --check
```

1. textures.py 用周期噪声、泛碱沉积、湿痕和划痕生成砖、石、铁、黄铜与玻璃的五组 1024 × 1024 WebP。运行时用做旧层的绿色通道调节粗糙度。玻璃另叠加刻线与三色光学表面。
2. build_assets.py 在 Blender 内生成带倒角的型材与逐块券石，按构件组织为独立网格。每个顶点在局部半球向 BVH 投射八条射线。命中距离调节遮蔽，结果先写入顶点色。这是预计算环境遮蔽，窗口投光与体积光在运行时求解。
3. 保留装配用的局部枢轴导出 raw.glb，再按当月数值与间距排出可编辑的 Corridor.blend。Blender 文件含 24 跨链接网格，浏览器复用单跨母件。铭牌字版、入口牌的展示位置、材质与灯光以运行时为准。
4. compress.mjs 把母件编为 vault.glb，使用 Draco 压缩。解码后按新的顶点顺序提取 UNORM8 遮蔽系数，写 vertex-ao.bin 和 ao-index.json。不同版本压缩器可能重排顶点，这三件必须同步更新。
5. patterns.json 保存轮廓、三角化所需的面和装配变换。程序分支绕过 GLB 和解码器，按轮廓重建，保留 24 跨与五组贴图。它用简化 UV 和环境遮蔽，细部高光与主分支有差异。

重建会覆盖资产和清单。raw.glb 与 Blender 自动保存的备份无需发布。改变数据、渲染或模型后，重新运行验机并用真实试片更新 previews，随后刷新清单。
