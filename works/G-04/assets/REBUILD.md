# 重建原始资产

所有成品已带入工程。请在工程副本中重建，以免覆盖发布素材。下列路径相对于工程根目录。

## 领鸟

```sh
blender --background --factory-startup --python-exit-code 1 --python assets/build_assets.py -- --save assets/tern.blend
```

已用 Blender 4.3.2 执行。脚本在空场景中扫掠剖面、计算顶点遮蔽、检查网格与朝向并导出 GLB、剖面 JSON 和 WebP。文件 `tern.blend` 为关节部件的静止原形，动画由 `src/flock.js` 驱动，环境街区由浏览器建造。进入 assets 目录也可以运行 `blender --background --python build_assets.py`。

有些 Blender 构建未附 Draco 编码器，这时脚本仍能导出可读取的未压缩版本。重建压缩件可在副本中安装以下额外工具。

```sh
npm install --no-save --package-lock=false @gltf-transform/core@4.3.0 @gltf-transform/extensions@4.3.0 @gltf-transform/functions@4.3.0 draco3dgltf@1.5.7
node assets/tern-compress.mjs assets/tern.glb
```

只对未压缩件执行第二行。压缩后会回读网格。编解码器版本和平台差异可能改变二进制摘要。

## 环境

- 使用带 NumPy 和 Pillow 的 Python 运行 `python assets/atmosphere.py`，会生成天幕、柏油颜色、法线、粗糙度和潮湿扰动，共 5 张 WebP。
- 安装项目测试依赖与 Playwright Chromium 后运行 `node assets/street-atlas.mjs`。需要可用的中文宋体。它会从 `src/street.js` 的画布绘制函数重建六间店铺图集。发布版包含图集，即使用户本地没有同款宋体，招牌依然可读。
- 其他街道部件、光晕、车把贴图与城市窗格在载入时生成。重建后如需单文件，重新运行 `node tools/standalone.mjs 熄灯以北.html`。
