# 五器重建 · R2

在工程副本中进入 works/C-01。需 Node.js 22 或更新版、Blender 5.0.1（含 glTF 与 Draco）和带 NumPy、SciPy、Pillow、WebP 编码器的 Python 3。命令会覆盖同名资产。

```sh
python3 assets/textures.py
blender -b --factory-startup --python-exit-code 1 --python assets/build_assets.py
blender -b --factory-startup --python-exit-code 1 --python assets/contact.py
blender -b assets/five.blend --python-exit-code 1 --python assets/studio.py
blender -b assets/five.blend --python-expr "import bpy; s=bpy.context.scene; s.render.filepath='//../evidence/studio.png'; bpy.ops.render.render(write_still=True)"
node assets/preview.mjs
node unit.mjs
```

1. 木材的颜色、法线、粗糙度以及灰泥、扇面、茶席和皮影图样、园景、环境光与两件馆藏对读图均为离线源素材。保留这些文件。textures.py 用固定随机种子 1301 生成纸张纤维底色、做旧粗糙度和丝面法线。finish.mjs 叠加纤维、细拉丝与透光渐变。木材和纸张使用 sRGB 颜色空间，法线与粗糙度为线性数据。
2. build_assets.py 通过 source.mjs 调用 forms.mjs，以毫米建模。转到 Blender 米制坐标时取 (x, −z, y) 并除以 1000。模型的几何、主材、UV 和顶点色先存盘，再输出 five.glb。网页根据分组装配动态部件。
3. 先给每个器物建立几何加速树。每顶点按球面 20 个方向和表面余弦加权，遮挡搜索限 46 毫米。近似明顶、暗地和局部回光。vertex-ao.bin 按压缩前顶点顺序每点写一个无符号字节。asset-manifest.json 的 aoSpans 记起始字节和个数。网页程序几何采用这个顺序。Draco 重排顶点，GLB 使用随顶点传送的 COLOR_0。位置、法线、纹理坐标分别量化至 15、10、14 位。
4. contact.py 用各器物的真实网格，在四个水平面上各点取 48 条半球射线，最大距离 119 毫米。receiver-ao.bin 依次为底板 682 × 390、左台 330 × 290、右台 356 × 280、书案 570 × 390，每像素 1 字节。场景过渡会淡出或淡入这些静态数据。
5. studio.py 在导出后添加 Blender 专用的审看布景、相机、灯具与 9 个内嵌图像。请按上面顺序运行一次。打开 five.blend 后按 F12，即可用 Cycles 检查木料、织物、陶釉与金属。审看版采用静态示意窗和实体侧面照明，无网页铭牌、动态电路与交互。五器主体共用几何，网页的书房家具、光腔图解、波纹和 UI 由 scene.mjs、finish.mjs 与 main.mjs 实时装配。审看图不代替三态验收图。
6. 在上级 README 的流程中重拍四张 4K 画面与五个近景，再用 preview.mjs 刷新清单。原声来自随包的 silk.wav。不同版本的二进制封装、显卡和字体可能有差异，重建后须重新取证。
