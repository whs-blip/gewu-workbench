# 竹境 · Bamboo Atlas

**视频里，镜头追着一片红叶穿过竹海。走进《竹境》，下一步往哪儿走，由你决定。**

[进入竹境](https://bamboo-world-walk.whsnb88.chatgpt.site/?lang=zh) · [Explore Bamboo Atlas](https://bamboo-world-walk.whsnb88.chatgpt.site/?lang=en)

![安吉大竹海的竹林小径](views/0.webp)

《竹境》是一部可以在浏览器里漫游的自然百科。六大洲的 23 处竹林、竹园和保护区，分别以三维场景呈现。林间的光影、声音和动物随地点而变，场景是对真实地点的艺术化模拟。

## 第一次漫游

1. 从安吉大竹海出发。拖动画面环顾四周，用 W、A、S、D 行走，或选「随蝶漫游」跟着蝴蝶往前走。
2. 打开「世界地图」，选定一处地点，点「进入竹林」。试试从京都岚山切换到巴厘岛彭利普兰。
3. 在《竹境纲目》里按地名、竹名或动物名检索，翻阅地志、插图和《本草纲目》选段。
4. 在「声音」中分别调整配乐与环境音。也可以把晨光切换成月夜，在同一条小径上再走一遍。

## 沿途观察

在[安吉](https://bamboo-world-walk.whsnb88.chatgpt.site/?lang=zh)、[卧龙](https://bamboo-world-walk.whsnb88.chatgpt.site/?lang=zh&site=2)或[拉努马法纳](https://bamboo-world-walk.whsnb88.chatgpt.site/?lang=zh&site=11)，点地名上方的「观竹」或按 H。近看笋衣与竹节，对照两坡的出笋先后，或在雨林里寻找枝头的新芽。点击古籍引文可翻阅《本草纲目》，点「记入札记」能留下这一处的观察记录。物候和动物行为均为模拟。

随蝶时看到「驻足静观」，点它停下。让动物在视野内停留片刻，就能记录初遇。札记只存在当前浏览器里，可以从中重访当时的地点、时段和物候。

按 Q、E 转向，Z 变焦，F 随蝶，R 返回起点。B 打开纲目，J 打开札记，M 打开地图。右上角可以切换语言，分享链接会保留当前地点、光照和物候。

## Explore in English

Walk among 23 bamboo landscapes across six continents. Follow the butterfly or choose your own path. Pause to observe wildlife and revisit a sighting from the journal stored in your browser. In Anji, Wolong and Ranomafana, choose Fieldwork (H) to compare seasonal changes at six observation points. The bilingual guide connects 12 bamboo entries, 23 animals, 23 places and nine passages from Li Shizhen’s *Compendium of Materia Medica*.

[Anji at dawn](https://bamboo-world-walk.whsnb88.chatgpt.site/?lang=en) · [Wolong at dusk](https://bamboo-world-walk.whsnb88.chatgpt.site/?lang=en&site=2&time=2) · [Ranomafana](https://bamboo-world-walk.whsnb88.chatgpt.site/?lang=en&site=11)

## 本地运行

项目使用原生 JavaScript 模块与 Three.js。静态资源已包含在仓库中，无需安装前端依赖。可在仓库根目录启动本地静态服务器。

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

用支持 WebGL 2 的浏览器打开 [本地预览](http://127.0.0.1:8000/)。部署时将仓库根目录作为静态站点根目录，保留子目录结构。

## 数据与署名

世界地图的「数据说明」、各条目的资料链接和声音面板列出了来源。标本点、预测分布和漫游地点是不同的数据层。素材沿用各自的授权条件。

- [Three.js 许可](three-license.txt)
- [字体许可](font-license.txt)
- [动物录音来源与许可](calls/credits.json)
