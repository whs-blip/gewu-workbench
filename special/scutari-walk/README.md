# 格物工坊 M-III　《1855 长廊 · 1854.04—1856.03》

本表记录的是英军东方军各医院 24 个月的合并月度统计（年化每千人死亡率 = 当月死亡人数 × 12000 ÷ 当月平均兵力）；24 拱红砖长廊属于当代建筑化空间演绎，不代称斯库台里单一医院数据。

## 启动与试读

解压后保留 labs 和 special 的相对位置。系统需安装 Node.js，推荐 22 或 24。进入解压根目录运行下行命令。浏览器从回环地址读取本地资源，无需联网安装前端依赖。直接双击 HTML 时，浏览器可能拒绝读取 ES 模块与原表。

```sh
node special/scutari-walk/serve.mjs
```

- 长廊　http://127.0.0.1:8080/special/scutari-walk/
- 微台　http://127.0.0.1:8080/labs/lie-factor/
- 考据　http://127.0.0.1:8080/special/scutari-walk/explainer.html
- 峰值　http://127.0.0.1:8080/special/scutari-walk/?mode=play&arch=10&still=1
- 导览　http://127.0.0.1:8080/special/scutari-walk/?mode=watch&tier=med
- 六月　http://127.0.0.1:8080/special/scutari-walk/?arch=15&xray=1&still=1

入口标注的第 09 拱为 1854 年 12 月的构图预览。点击步入或导览从第 1 拱开始。导览沿轴线移动，重要月份多停一会儿。每隔 5 米停下一次，每一拱对一行。眼高 1.65 米。第 12 与第 13 拱交界的铜槛就在 60 米处，低头可读。24 拱长约 120 米。尚未与页面交互时，浏览器可能暂停声音。点选入口即可开启合成声场。旁白用字幕呈现。

## 操作

|操作|作用|
|---|---|
|拖动、WASD、方向键、Q / E、滚轮|环视、走动或接管。无需锁定鼠标。触屏可拖动、点月份或左右步进。|
|顶部 01–24、静步|选定月份。静步时按左右键换整拱，关掉起伏。|
|Tab、Q / E|翻开或合上台账。在卷内切换光学、声场。点某月行就到该拱。|
|L、X|叠加错误的线性半径。剖面用本月疫病率与 100 比较，同屏给出真实比、面积比和谎言因子。|
|C、H、P、Esc|切声音字幕、隐藏界面、暂停、返回。|
|Shift + P|步入后签发 3840 × 2160 PNG，记录月份、分卷、三项死亡数和年化每千人率、原表指纹前 12 位。|

深链接可组合 mode=play 或 watch、arch=1 至 24、still=1、xray=1、tier=high 或 med 或 low。live.html 保留参数跳转。backend=webgl2 指定 WebGL2，缺省尝试 WebGPU，再选 WebGL2。asset=procedural 可从构件轮廓重新组装。低档关闭体积光、泛光、暗角与砖尘绘制。中高档支持逐一关闭。X 读数只计主景，合成四边形另计。体积光与泛光各有一趟，暗角与最后合成共用一趟，砖尘由主景提交。只剩砖尘时也无需额外全屏处理。

## 复算与验真

微台先点「复算 9 与 16」，再选两月或点「看六月反弹」，拖动相机或俯仰角并改变截断线。最后改坏一条记录，观察红印，点还原。三个标记独立点亮。步入链接会带着所选的第二个月份进入长廊。

原始表在 labs/lie-factor/nightingale-1858.json。未取得总工程 M-03 文件。由 HistData 的公开转录整理为指定的 24 行，字段顺序固定为 date、Army、Disease、Wounds、Other、Disease.rate、Wounds.rate、Other.rate。JSON.stringify(rows) 的 UTF-8 无尾换行。用本地 vendor/sha256/sha256.js 调用 Web Crypto，与 Node 独立核算的 SHA-256 同为下值。

```text
2fc4f58252175d97cf3f4d6018e3fdbcccaebd8481b1615d77ac3bd63d24d14f
```

随包 JSON 字节与规范串相同。recovery.dat 是逐字节相同的只读恢复副本。读取、重读与教学改动后都会验指纹。校验失败暂停展陈。还原加载已核准副本，不会改写磁盘文件。对已损坏的磁盘可在台账选择「重读文件」再次试验。SHA-256 只校验内容一致性，无法抵御把程序和基准同时改写的情况。指纹无法替代一手史料考据。

## 工程接入

压缩包只向 labs/lie-factor 与 special/scutari-walk 写入文件。独立版把 Three.js r187、Draco、sha256、公共控制与品牌适配放在 special/scutari-walk/runtime 下，不覆盖其他分支。并入原工程后，用总工程的 HTTP 服务并在入口加 base=project，改读根级 vendor/three、vendor/sha256/sha256.js、shared/ext、portal/brand.js 与 works/M-03/src/nightingale-1858.json。项目表预期为 24 项数组，宿主哈希函数预期接受字符串并返回十六进制串。公共控制模块接口不合时使用随包适配。独立版的 serve.mjs 仅开放两个作品目录。总工程文件未随本轮提供，原工程的清单、接口与实机联验留待合并环境确认。

主场接口 window.__SCUTARI_WALK__。读 mode、currentArch、stillMode、showLinearGhost、ledgerStatus、telemetry。调用 setMode、goToArch、setLinearGhost、setTier、setXray、setOptics、triggerTamper、restoreLedger。goToArch 在 1–24 之间。setOptics(0) 关闭四项，也可传入 volume、bloom、dust、vignette 对象，值域 0 至 1。KNOBS.json 的前八个旋钮用百分刻度。校验动作返回 Promise。微台接口 window.__LIE_FACTOR_LAB__。getState 读状态，setPair 接受两个年月字符串或从零起算的下标，setMode 切 classic 或 months，setTruncate 取 0 至 0.65 的比例，triggerTamper 与 restoreLedger 测试指纹。

examples/preset.json 存有六月站位。examples/replay.json 记录验机入口与每步方法和实参。manual=1 只用于验机，按 advance(seconds) 以每秒 120 个子步推进，render() 绘制。正常模式每次推进最多 0.05 秒。台账与暂停期间不追赶已过去的时间。导览接管沿用原位，650 毫秒内同一提示会被拦截，同一趟已播的拱次不再排队。

## 离线检查

在解压根目录执行。单元检查与独立清单检查仅需 Node。

```sh
node special/scutari-walk/tests/unit.mjs
node special/scutari-walk/verify.mjs --unit
cd special/scutari-walk/runtime
node portal/manifest.mjs --check
```

浏览器回归另需可由 Node 解析的 Playwright 与 Chromium，本次使用 Playwright 1.62.1。可在环境变量 CHROMIUM_PATH 指定可执行文件。以下命令从解压根目录运行。会重新生成证据，留存正式版时可在另一份解压目录操作。

```sh
node special/scutari-walk/verify.mjs --software
```

去掉 --software 可用当前硬件跑双后端，两者须实际可用。可用 --only=shots、engine、mount、test、lab、integrity 之一单跑。入口、正常扇面、错误虚影与剖面是浏览器原生 3840 × 2160 试片。其余截图按验机视窗保留。assets/previews 中为缩小的索引图。重建工艺见 assets/REBUILD.md。

EVIDENCE.json 合并分组运行记录。同步计时包含每帧提交后的 GPU 等待，样本量随记录给出。samples 为 0 表示该截帧没有计时样本。部分试片在并发测试下采集。软件渲染帧率不代表展厅设备，30 fps 仅为目标。重挂检查记录 Three.js 几何体和纹理计数、旧画布及监听终止状态，不计浏览器进程常驻内存。独立清单脚本只检查随包分支。
