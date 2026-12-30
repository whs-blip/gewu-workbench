# 沉眠圣所 · 石造外壳与活动关卡

## 选择资产

直接播放从工作台进入。要拆解模型，请用 Blender 打开 slumber_tower.blend。只看石构时，隐藏集合 **1024 | Ring walk and machinery**。要改变拓扑，回到工作台切换种子。两种场景使用同一个坐标系和装配器。

| 对象 | 用途 |
|---|---|
| Foundation | 深灰石灰岩条基、碎石砂浆、庭心铺砌 |
| Arcades | 砌石墙身、两立面三层拱券、四叶花窗棂、组合束柱、楼腰、神龛露台 |
| Oculus | 镂空采光环、缺损的穹面以及通往墙柱的七支放射肋拱 |
| Dormancy | 沿转角分叉的枯藤、垂须、碎石和苔衣 |
| Study1024 | 默认种子下的廊阶、托石、拱门、桥扇、配重链条、卷链筒、悬灯与灯芯，保存在独立集合 |

GLB 保留前四组稳定石构，浏览器根据关卡图重建可变部分。单独在模型查看器打开 GLB 时不会看到活动楼梯及吊桥。Blender 集合则提供 #1024 入口时的静止姿态，可逐件隐藏检查。探索者、运动驱动、光柱、空间溶解和教学叠层由浏览器生成。

## 共用几何与尺度

浏览器中 Y 轴向上，单位米。塔楼控制范围为 X、Z 各 −4.8 至 4.8，Y 为 −0.8 至 13。三个主层的标高为 0、4、8。室内右前方剖开。天窗采光环平面中心在 X = −0.9、Z = −0.9，最高一块边石达 Y = 13。Blender 对应坐标为 (x, −z, y)。构建脚本用同一基变换映射顶点、法线与节点矩阵。

- `../src/tower-form.js` 的 carve() 生成稳定外壳和风化细节，使用固定随机种子。拱券由分块楔石构成，拱腹与透空窗格均有真实进深。截断处保留嵌柱、退台和盲拱。
- `../src/assembly.js` 的 assembly() 由当前 KNOBS 默认值装配关卡。建模时先把活动件的局部顶点变换到世界坐标，再写入独立集合，防止压缩包和运行时出现两座桥重叠。原档仅保留这份静态检查姿态。
- `geometry.mjs` 与 `resolver.mjs` 读取总底座 Three.js。模型各子件的色彩、坐标、UV 与材质参数由本地临时二进制传递给 Blender。浏览器的 `?asset=procedural` 直接运行相同的生成器，绕开 Draco 解码。

## 表面与接触阴影

`textures.py` 使用固定种子 6204，输出五套 768 × 768 无缝 WebP。chalk 为白垩石材，limestone 为深灰基石，marl 为灰浆和砾粒，bark 为干藤及风化硬木，bronze 为氧化青铜。颜色图采用 sRGB。法线图和表面图以线性数据采样，后者绿色通道控制粗糙度，蓝色控制金属度。静态 GLB 以 EXT_texture_webp 内嵌四套石构和枝藤贴图，机构使用的 bronze 单独由工作台加载。原档打包全部十五张贴图。

只对不会移动的石构做接触遮蔽。按顶点沿法线偏移 0.46 mm，在真实三角形 BVH 上取 12 条余弦分布的半球射线。遮蔽半径为 0.23 m，按距离折减权重。`vertex-ao.bin` 每个原始顶点占 1 字节，无文件头。偏移和计数见 asset-manifest.json 中的 meshes。Blender 的 BakedShade 与 GLB 的 COLOR_0 已乘入 AO。压缩可能重排顶点，因此只有程序化分支按原顺序读 AO，GLB 路线不会再乘一次。

## 从源码重建

从挂载完成的总工程进入 works/G-02/assets，先备份原件。制作使用 Blender 4.3.2、Node 24 与带 NumPy、SciPy、Pillow 的 Python 3。脚本会重新生成同名资产。仅重建几何时可保留现有的 WebP。

```sh
python3 textures.py
blender --background --factory-startup --python-exit-code 1 --python build_assets.py
```

若 Blender 自带 Draco 工具链，可直接导出。此处系统 Blender 缺少内置的 Draco 库，采用外部离线编码。可将环境变量 TOWER_COMPRESSOR 指向预装好依赖的 compress.mjs。首次在制作机准备工具可用下列命令。依赖目录放在工程之外，不进入发布包。

```sh
tools="$(mktemp -d)"
cp compress.mjs "$tools/"
npm install --prefix "$tools" @gltf-transform/core@4.3.0 @gltf-transform/extensions@4.3.0 @gltf-transform/functions@4.3.0 draco3dgltf@1.5.7
TOWER_COMPRESSOR="$tools/compress.mjs" blender --background --factory-startup --python-exit-code 1 --python build_assets.py
node "$tools/compress.mjs" slumber_tower.glb
```

`compress.mjs` 对未压缩文件进行编码，对已压缩文件直接执行解码复核，逐件检查索引、顶点通道与非有限数。追加 `-- --no-draco` 可生成诊断用未压缩副本。给 Blender 命令追加 `-- --renders /可写目录` 可输出总览、拱廊、天窗、柱身的低采样观察图。书用三态试片来自工作台。

## 核查

```sh
python3 - <<'PY'
from pathlib import Path
import hashlib, json
m = json.loads(Path('asset-manifest.json').read_text())
assert m['draco']
assert len(Path('vertex-ao.bin').read_bytes()) == m['vertices']
assert m['vertices'] == sum(item['count'] for item in m['meshes'].values())
assert m['triangles'] == sum(item['triangles'] for item in m['meshes'].values())
for item in m['files']:
    blob = Path(item['path']).read_bytes()
    assert len(blob) == item['bytes']
    assert hashlib.sha256(blob).hexdigest() == item['sha256']
print(m['vertices'], m['triangles'], len(m['blenderLayout']))
PY
```

Khronos glTF Validator 的容器检查见 `../evidence/gltf-validator.json`。该验证器未直接解析 Draco 载荷，另由解码器执行上述几何复核。工具版本、Blender 存盘路径和原档状态都可能改变文件摘要。改变几何或顶点顺序后须重建 AO、原档和清单，再从工作台重新采集证据。
