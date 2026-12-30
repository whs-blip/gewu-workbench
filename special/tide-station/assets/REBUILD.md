# 重建闸站

所有长度以米计。脚本按浏览器的 Y 向上坐标设计，在写入 Blender 时转成 Z 向上。以本目录为工作目录。在独立副本中执行下列步骤，避免覆盖已审查的资产。

## 所用工具

成品运行不需要建模工具。重建使用 Blender 4.3.2、Python 3.12、NumPy 2.3.5、SciPy 1.17、Pillow 13、Node 24、draco3d 1.5.7，以及 @gltf-transform/core、extensions、functions 4.5.1。按列出的版本预装后可离线构建。

```sh
python textures.py
blender --background --factory-startup --python-exit-code 1 --python build_assets.py
node compress.mjs
```

## 无字闸徽

共用浪纹来自手绘的 tide-relief.svg。常规构建直接读取 tide-relief.json，水珠、包边与镶座由 build_assets.py 生成。中央闸嵌一颗，左闸两颗，右闸三颗。若编辑了浪纹母版，先在该目录执行 python forge_wave.py 再重建 Blender 资产。重算浪纹需要 Python 3.12、svgpathtools 和 Shapely 2.1 以上版本。

## 模型与纹理

build_assets.py 通过 bmesh 切割倒角、分块拱石、车削截面与管道。按运动轴和材质合批。导出前各组处在其装配原点，场景装配位置由 world.js、effects.js 指定。保存的 Guanlan.blend 将各组摆开供检查，使用材质底色。浏览器在运行时绑定外置 PBR，直接在查看器里打开 GLB 不会显示整套灯光与贴图。

textures.py 用可平铺的多尺度噪声分别生成水痕、划痕、氧化物和基材。每类 1024²，五张 WebP。Albedo 走 sRGB，Normal 为切线空间，Roughness 读绿通道，Metallic 读蓝通道。Patina-weather 红通道记录氧化，绿通道记录润湿度，蓝通道记录局部明暗。氧化已进入底色，润湿度还会在加载时降低局部粗糙度。

## 顶点遮蔽与回退

每个构件组对合并后的 BVH 做八条半球射线的距离衰减遮蔽采样。结果以线性顶点色进入 raw.glb。这是几何环境遮蔽，不含多次反弹的辐照度光照图。compress.mjs 用 Draco 量化并压缩，再次解码后写出 ao-index.json 和每点一个字节的 vertex-ao.bin。三者必须配套替换。浏览器按分组名、偏移与点数检查后上传颜色。

patterns.json 存放建模脚本产出的母型轮廓与变换。程序化入口根据轮廓面、位姿矩阵重新拼装网格、三角化并重算法线与投影纹理坐标，复用本地表面贴图，不走 GLB、Draco 或顶点遮蔽索引匹配。回退的法线与缝隙遮蔽会有差别。

## 复核

raw.glb 是构建中间件，无需分发。修改后在独立副本执行 node ../runtime/portal/manifest.mjs --write，再执行 node ../runtime/portal/manifest.mjs --check。重新跑验机与截图后应再生成清单。不同平台的浮点与压缩器实现可能影响二进制哈希。
