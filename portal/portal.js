import {BRAND_NAME} from './brand.js';
import {MANIFEST, assessCases, baselineMap, relative, walkDirectory, resolveRegistry} from './gate.js';
import {readSkill, compose} from './composer.js';
import {contract} from './contract.js';

const $=id=>document.getElementById(id);
function el(tag,text='',className='') {
  const item=document.createElement(tag);
  item.textContent=text;
  item.className=className;
  return item;
}
function exportText(name,content) {
  const url=URL.createObjectURL(new Blob([content],{type:name.endsWith('.json')?'application/json':'text/markdown;charset=utf-8'}));
  const a=el('a');a.href=url;a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),3000);
}
async function request(url) {
  const res=await fetch(url,{cache:'no-store'});
  if (!res.ok) throw new Error('资源未挂载。');
  return res.text();
}
for(const item of document.querySelectorAll('[data-brand]')) item.textContent=BRAND_NAME;
function navigate() {
  const nav=[...document.querySelectorAll('nav a')];
  let hash=location.hash;
  const wantCatalog=hash==='#catalog';
  const wantYs=hash==='#gw-ys';
  if(hash==='#w'||wantCatalog||wantYs) hash='#works';
  const current=nav.find(a=>a.hash===hash)??nav[0];
  for (const tab of nav) {
    $(tab.hash.slice(1)).hidden=tab!==current;
    if(tab===current) tab.setAttribute('aria-current','page');
    else tab.removeAttribute('aria-current');
  }
  document.title=BRAND_NAME+' · '+current.textContent;
  if(wantCatalog && $('catalog')) $('catalog').scrollIntoView({behavior:'smooth',block:'start'});
  else if(wantYs && $('gw-ys')) $('gw-ys').scrollIntoView({block:'center'});
  else window.scrollTo(0,0);
}
addEventListener('hashchange',navigate);

// A schematic, kept separate from the instrument's real-time viewport.
for(let i=1;i<9;i++) {
  const rib=document.createElementNS('http://www.w3.org/2000/svg','path');
  const d=i/9;
  rib.setAttribute('d',`M246 90 C`.concat(246+58*d,' 106 ',246+38*d,' 175 ',246+80*d,' ',221-9*d*d));
  $('ribs').append(rib);
}

const PART_NAMES={B:'导论篇',G:'游戏篇',M:'媒体篇',C:'文创篇',X:'跨媒介'};
let registry=[],cases=[],baseline=null,bundled=null,filter='',manifestPaths=new Set(),verses=new Map(),treeData=null,treeDirFilter='';

function workPreviews(id) {
  const base='works/'+id+'/assets/previews/';
  const modes={};
  for (const k of ['game','dissolve','xray']) {
    if (manifestPaths.has(base+k+'.webp')) modes[k]='../'+base+k+'.webp';
  }
  return modes;
}
function workLab(id) {
  const p='works/'+id+'/lab/wing/index.html';
  return manifestPaths.has(p)?'../'+p:null;
}
function workExplainer(c) {
  const p='works/'+c.id+'/explainer.html';
  return manifestPaths.has(p)?'../'+p:null;
}
function shortVerse(id) {
  const raw=verses.get(id);
  if (!raw) return '';
  return raw.split('——')[0].trim();
}

function renderShowcase() {
  const wrap=$('showcaseWrap'),grid=$('showcase');
  const mounted=cases.filter(c=>c.mounted);
  if (!mounted.length) { wrap.hidden=true; return; }
  wrap.hidden=false;
  $('showcaseMeta').textContent=mounted.length+' 座实机展台在线 · WebGPU / TSL';
  grid.replaceChildren();

  for (const c of mounted) {
    const previews=workPreviews(c.id);
    const card=el('article','','exhibit-card');
    card.dataset.mode='game';

    const stage=el('div','','exhibit-stage');
    const mainImg=el('img');
    mainImg.src=previews.game||previews.dissolve||previews.xray||'';
    mainImg.alt=c.title+' 实机渲染预览';
    mainImg.loading='lazy';
    stage.append(mainImg);

    let hoverImg=null;
    if (previews.dissolve && previews.game) {
      hoverImg=el('img','','layer-hover');
      hoverImg.src=previews.dissolve;
      hoverImg.alt=c.title+' 空间溶解预览';
      hoverImg.loading='lazy';
      stage.append(hoverImg);
    }

    const top=el('div','','stage-top');
    const idTag=el('span','CH '+String(c.chapter).padStart(2,'0')+' · '+c.id,'stage-id');
    top.append(idTag);

    const available=[['game','实景'],['dissolve','溶解'],['xray','透视']].filter(([k])=>previews[k]);
    if (available.length>1) {
      const pills=el('div','','mode-pills');
      pills.setAttribute('role','group');
      pills.setAttribute('aria-label',c.title+' 预览模式');
      for (const [k,label] of available) {
        const b=el('button',label);
        b.type='button';
        b.setAttribute('aria-pressed',String(k==='game'));
        b.onclick=e=>{
          e.preventDefault();
          e.stopPropagation();
          card.dataset.mode=k;
          mainImg.src=previews[k];
          for (const btn of pills.children) btn.setAttribute('aria-pressed',String(btn===b));
        };
        pills.append(b);
      }
      top.append(pills);
    }

    const bottom=el('div','','stage-bottom');
    const live=el('span');
    live.append(el('i','','dot'),document.createTextNode('WebGPU · '+(c.revision||'R1')));
    const part=el('span',PART_NAMES[c.id[0]]||'');
    bottom.append(live,part);
    stage.append(top,bottom);

    const body=el('div','','exhibit-body');
    body.append(el('h3',c.title),el('p',c.focus,'exhibit-focus'));
    const verse=shortVerse(c.id);
    if (verse) body.append(el('p',verse,'exhibit-verse'));

    const actions=el('div','','exhibit-actions');
    const open=el('a','进入工作台 ↗','button primary sm');
    open.href='../'+relative(c.entry);
    actions.append(open);

    const exp=workExplainer(c);
    if (exp) {
      const expBtn=el('a','原理长文','button ghost sm');
      expBtn.href=exp;
      actions.append(expBtn);
    }
    const lab=workLab(c.id);
    if (lab) {
      const labBtn=el('a','振翅实验室 ↗','button gold-btn sm');
      labBtn.href=lab;
      actions.append(labBtn);
    }
    body.append(actions);
    card.append(stage,body);
    grid.append(card);
  }
}

const CASE_ALIASES = {
  'B-01': 'BASE-B01 宋瓷 冰裂 审美 视觉秩序 清五凤钿',
  'B-02': 'BASE-B02 海绵城市 效果契约 边界评测',
  'B-03': 'BASE-B03 寒江涡雪 调音台 白盒 参数回退 第一次上课 刹那风灯 时间手电',
  'B-04': 'BASE-B04 百窗复廊 工具桥接 技能封装',
  'G-01': 'GAME-G01 日晷石苑 机制 玩法 宽容窗',
  'G-02': 'GAME-G02 沉眠圣所 灰盒 关卡 空间引导',
  'G-03': 'GAME-G03 天一阁 守藏人 角色 状态锁 NPC',
  'G-04': 'GAME-G04 熄灯以北 燕鸥 试玩 生理防晕 骑行',
  'M-01': 'ARCH-M01 飞檐与字骨 营造法式 设计令牌 视觉系统',
  'M-02': 'ARCH-M02 典籍循证策展 四态 委托 审稿',
  'M-03': 'ARCH-M03 玫瑰与手术刀 南丁格尔 谎言因子 数据叙事',
  'M-04': 'ARCH-M04 清水美术馆 视距 人体工效 声场',
  'C-01': 'CRAFT-C01 活态文创五器 文化转译 材质 桌面',
  'C-02': 'CRAFT-C02 灵凫 凫尊 四连杆 镂空',
  'C-03': 'CRAFT-C03 平静书案 候息 迟滞 呼吸 电路',
  'C-04': 'CRAFT-C04 不倒翁 重心 开料 刀模 激光',
  'X-01': 'CROSS-X01 格物美术馆 联展 一源三态 六滴雨 跨媒介'
};

const EXTRA_CATALOG = [
  { id: 'Pack-00 / P-00', title: '听瓷 · 青釉悬钟校准台', desc: '全书公共底座 · 120Hz 物理钟槌与球形空间溶解', href: '../live.html', status: 'online', keys: '听瓷 Pack-00 P-00 校准台 底座 青釉悬钟' },
  { id: 'BASE-B00 R2', title: '凤衔珠 · 第九只凤（明冠数字演绎 R2）', desc: '序曲 B-00 R2 · 明定陵九龙九凤冠悬珠余摆与拆解', href: '../special/phoenix-crown/index.html', status: 'online', keys: 'BASE-B00 B-00 凤衔珠 凤冠 九龙九凤冠 悬珠 余摆 序曲' },
  { id: 'BASE-B00（纸上）', title: '清五凤钿 · 凤衔珠（第 1 章纸上构思）', desc: '第 1 章纸书物性构思（S1），线上请对照明冠数字演绎 R2', href: '../special/phoenix-crown/index.html', status: 'paper', altLabel: '看明冠 R2 对照 ↗', keys: 'BASE-B00 清五凤钿 五凤钿 凤衔珠 故00012190 纸上' },
  { id: 'GAME-S01 / G-S1', title: '端稳了！小满饭庄跑堂物理街机', desc: '第 5–8 章双主案 #1 · 汤面二阶摆与三关实玩', href: '../special/steady-tray/index.html', status: 'online', keys: 'GAME-S01 G-S1 G-05 端稳了 汤碗 跑堂 小满饭庄 街机' },
  { id: 'GAME-S02 / G-I', title: '子夜水闸 · 观澜守夜', desc: '第一篇 G-I · 风险止盈与三闸联防街机', href: '../special/tide-station/index.html', status: 'online', keys: 'GAME-S02 G-I 子夜水闸 观澜守夜 止盈 回弹' },
  { id: 'GAME-S03 / G-III', title: '雾港夜航 V8 · 雨夜海港开放街区', desc: '第一篇 G-III · 开放街区、步态与角色状态锁', href: '../special/mistport-v8/index.html', status: 'online', keys: 'GAME-S03 G-III 雾港夜航 开放街区' },
  { id: 'GAME-S04 / G-S2', title: '流动沙盘 · 12.2 米无限路', desc: '第 4/6 章 · 双段流式剖面、TSL 压草与 959KB 轻量版', href: '../special/aftermath-diorama/index.html', status: 'online', keys: 'GAME-S04 G-S2 流动沙盘 无限路 压草' },
  { id: 'MEDIA-C01 / C04', title: 'ASIA CITY · 海报突破纸面（R2.2.1）', desc: '第 9/12 章双章主案 · 12 张亚洲海报六幕穿屏展廊', href: '../special/asia-city/index.html', status: 'online', keys: 'MEDIA-C01 MEDIA-C04 M2-01 M2-04 ASIA CITY 亚洲海报 穿屏 拱顶展廊' },
  { id: 'MEDIA-C02 / M2-02', title: '午夜喵专列 · 黄铜微缩定格景箱', desc: '第 10 章主案 · 100:1 移轴尺度、12fps 定格与发条转场', href: '../special/cat-express/index.html', status: 'online', keys: 'MEDIA-C02 M2-02 午夜喵专列 橘猫 定格 景箱 黄铜' },
  { id: 'MEDIA-C03 / M2-03', title: '城市热夜 · 24h 数据新闻与 AI 核查编辑台', desc: '第 11 章界面方案（S1，尚未上线）；实操请进 LAB-L04 与 M-02/M-03', href: '../labs/lie-factor/index.html', status: 'paper', altLabel: '去 LAB-L04 实操 ↗', keys: 'MEDIA-C03 M2-03 城市热夜 热岛 数据新闻 Diff 审稿 纸上方案' },
  { id: 'ARCH-M05 / M-III', title: '1855 长廊 · 24 拱红砖数据长廊', desc: '第 11 章空间数据主案 · 南丁格尔 1858 原档验真', href: '../special/scutari-walk/index.html', status: 'online', keys: 'ARCH-M05 M-III 1855长廊 红砖长廊 南丁格尔 玫瑰图' },
  { id: 'MEDIA-S05 / M-S5', title: '竹境 · Bamboo Atlas', desc: '跨篇数字人文特展 · 23 处三维竹林与金绢《竹境纲目》', href: '../special/bamboo-atlas/index.html?lang=zh', status: 'online', keys: 'MEDIA-S05 M-S5 竹境 Bamboo Atlas 竹林 纲目 SIGGRAPH' },
  { id: 'MEDIA-S07 / M-S7', title: '千禧旅馆 1999 · R9 七层油画电影与传送门', desc: '第 10/12 章 · 90s 一镜到底与实时空间穿门', href: '../special/hotel-1999/index.html', status: 'online', keys: 'MEDIA-S07 M-S7 千禧旅馆 1999 油画 传送门 电梯' },
  { id: 'CRAFT-S03 / C-S3', title: '灵凫 · 翼下藏光（自绘羽脉 PCB 工坊）', desc: '第 14–16 章双主案 #1 · 深青沉金 PCB 与 Rev.A/B 改版', href: '../special/lingfu-pcb/index.html', status: 'online', keys: 'CRAFT-S03 C-S3 灵凫 翼下藏光 PCB 羽脉 电路板' },
  { id: 'CRAFT-S04 / C-S4', title: '一拉就开席 R2 · 无电家宴立体书', desc: '第 13–16 章双主案 #2 · 三跨页折纸机关与 9×A3 刀模', href: '../special/banquet-popup/index.html', status: 'online', keys: 'CRAFT-S04 C-S4 一拉就开席 立体书 纸艺 刀模 家宴' },
  { id: 'CRAFT-S05 / C-S5', title: '点彩成岛 · 细彩版（点云与 3D 打印工坊）', desc: '第 9/12/16 章 · 哑光细彩画作浮岛与 STL/PLY/SVG 导出', href: '../special/pointcloud-island/index.html', status: 'online', keys: 'CRAFT-S05 C-S5 点彩成岛 点云 3D打印 STL 修拉 星夜' },
  { id: 'Pack-UP1 / B-UP1', title: '刹那风灯 · 照到哪儿时间才流动（R3）', desc: '第 3 章高阶升维 × 空间时间锥解谜 · 暴雪怒浪冻结、断桅凝桥与局部时间场 Δt(p)', href: '../special/still-lantern/index.html', status: 'online', keys: 'Pack-UP1 UP1 刹那风灯 时间手电 寒江 局部时间场 冻结 断桅 B-03' },
  { id: 'LAB-UP1', title: '光锥局部时间场、步长封顶与惯性余韵微台', desc: '第 3 章 3.1–3.4 · 400 粒子热力解冻边界、8°–48° 聚焦天平与 dt≤0.05s 封顶', href: '../labs/time-cone/index.html', status: 'online', keys: 'LAB-UP1 time-cone 光锥 时间场 步长封顶 刹那风灯 微台 第3章' },
  { id: 'ST-08 R2 3D / C2-01', title: '檐兽 · 青釉螭吻五分件实时 3D 拆装展台', desc: '第 14/16 章 · 实时转动青釉开片、四道斜缝五件拆合与单件切面近观', href: './yanshou/live.html', status: 'online', keys: 'ST-08 R2 C2-01 檐兽 青釉 螭吻 3D展台 五件拆解 实时3D' },
  { id: 'ST-08 R1 / C2-01', title: '檐兽蓝图立项台 · R1（三轨对照）', desc: '第 13/16 章 · 无电/电路/端侧三轨成本决策与垂脊骨线', href: '../special/blueprint-brief/index.html', status: 'online', keys: 'ST-08 C2-01 檐兽 蓝图立项 三轨 垂脊 去皮盲测' },
  { id: 'ST-08 R2 / C2-01-R2', title: '檐兽 · 五块斜缝青釉雕塑（R2 Unity 资产）', desc: '第 14/16 章 · 五块斜缝网格与 Blender→Unity 规范交接', href: '../special/yanshou-r2-unity/index.html', status: 'online', keys: 'ST-08 R2 C2-01-R2 檐兽 青釉 雕塑 Unity Blender 五分件 YS01' },
  { id: 'LAB-L01', title: '滑行、容错与惯性微台', desc: '第 5 章 5.3 节 · 松手滑行、90ms 宽容窗与去分盲测', href: '../labs/tray-inertia/index.html', status: 'online', keys: 'LAB-L01 L01 滑行 惯性 宽容窗 端稳了 微台 第5章' },
  { id: 'LAB-L02', title: '倍率与回弹临界台', desc: '第 5 章 · 二阶阻尼与风险止盈拐点实验', href: '../labs/recoil-risk/index.html', status: 'online', keys: 'LAB-L02 L02 倍率 回弹 临界台 二阶阻尼 微台' },
  { id: 'LAB-L03', title: '尺度、定格抽帧与声画发条微台', desc: '第 10 章 · 12fps vs 60fps 盲比与发条余韵', href: '../labs/diorama-cinema/index.html', status: 'online', keys: 'LAB-L03 L03 定格 抽帧 12fps 发条 午夜喵专列 微台' },
  { id: 'LAB-L04', title: '一秒戳穿数据谎言台', desc: '第 11 章 · 9 vs 16 面积开方、截轴与 SHA-256 验真', href: '../labs/lie-factor/index.html', status: 'online', keys: 'LAB-L04 L04 谎言因子 数据谎言 LF 开方 截轴 第11章 微台' },
  { id: 'LAB-L05', title: '折纸机关与闭合微台', desc: '第 14 章 · 起折刚度、三机关闭合与纸厚槽余量', href: '../labs/paper-fold/index.html', status: 'online', keys: 'LAB-L05 L05 折纸 闭合 纸厚 一拉就开席 第14章 微台' },
  { id: 'LAB-L06', title: '翼下显隐、接口追踪与光色微台', desc: '第 15 章 15.3 节 · A/B/C 三态、羽脉防压字 DRC 与 J1–J4 追踪', href: '../labs/wing-pcb-fit/index.html', status: 'online', keys: 'LAB-L06 L06 翼下显隐 接口追踪 PCB 羽脉 灵凫 第15章 微台' },
  { id: 'LAB-L07', title: '动作选型与去皮盲测微台', desc: '第 13 章 · 无电 vs 通电动作分界与去皮盲测', href: '../labs/action-to-hardware/index.html', status: 'online', keys: 'LAB-L07 L07 动作选型 去皮盲测 檐兽 第13章 微台' },
  { id: 'LAB-L08（规划中）', title: '诚实图表与 AI 审稿微台', desc: '第 11 章规划态（S1，尚未上线）；课堂请先用 LAB-L04', href: '../labs/lie-factor/index.html', status: 'paper', altLabel: '去 LAB-L04 实操 ↗', keys: 'LAB-L08 L08 诚实图表 审稿 城市热夜 纸上方案' },
  { id: 'LAB-L09', title: '一杆清台 · 代码拍片八步剥层微台', desc: '第 4/10 章 · 1920Hz 60 杆寻优与八步白盒口令', href: '../labs/code2video-pool/index.html', status: 'online', keys: 'LAB-L09 L09 一杆清台 代码拍片 台球 八步剥层 微台' }
];

function buildQuickNode(item) {
  const row = el('div', '', 'quick-item');
  const main = el('div', '', 'quick-item-main');
  main.append(el('strong', item.id + ' · ' + item.title), el('small', item.desc));
  const right = el('div', '', 'quick-item-right');
  const pill = el('span', item.status === 'paper' ? '纸上方案 · S1' : '已上线', item.status === 'paper' ? 'status-paper' : 'status-online');
  right.append(pill);
  if (item.href) {
    const a = el('a', item.altLabel || '打开 ↗', item.status === 'paper' ? 'button ghost sm' : 'button primary sm');
    a.href = item.href;
    right.append(a);
  }
  row.append(main, right);
  return row;
}

function searchAllItems(rawQ) {
  const q = rawQ.trim().toLowerCase();
  if (!q) return [];
  const coreHits = cases
    .filter(c => [c.id, c.title, c.focus, '第' + c.chapter + '章', 'ch' + c.chapter, PART_NAMES[c.id[0]] || '', CASE_ALIASES[c.id] || ''].join(' ').toLowerCase().includes(q))
    .map(c => ({
      id: 'CH ' + String(c.chapter).padStart(2, '0') + ' · ' + c.id,
      title: c.title,
      desc: c.focus,
      href: c.mounted ? '../' + relative(c.entry) : '',
      status: c.mounted ? 'online' : 'paper'
    }));
  const extraHits = EXTRA_CATALOG.filter(x => [x.id, x.title, x.desc, x.keys].join(' ').toLowerCase().includes(q));
  return [...coreHits, ...extraHits];
}

function renderQuickSearch() {
  const input = $('quickSearch'), box = $('quickResults');
  if (!input || !box) return;
  const q = input.value.trim();
  if (!q) { box.hidden = true; box.replaceChildren(); return; }
  const hits = searchAllItems(q);
  box.hidden = false;
  box.replaceChildren();
  if (!hits.length) {
    box.append(el('p', '未找到匹配条目。可尝试：B-03 / BASE-B03 / 凤衔珠 / 端稳了 / L06 / 城市热夜 / 檐兽 / 平静书案', 'meta'));
    return;
  }
  for (const h of hits.slice(0, 12)) box.append(buildQuickNode(h));
}

function showCases() {
  const q=$('query').value.trim().toLowerCase();
  const rows=cases.filter(c=>c.id.startsWith(filter)&&[c.id,c.title,c.focus,c.state,'第'+c.chapter+'章',PART_NAMES[c.id[0]]||'',CASE_ALIASES[c.id]||''].join(' ').toLowerCase().includes(q));
  const mountedCount=cases.filter(c=>c.mounted).length;
  $('mounts').textContent='已上线 '+mountedCount+' / '+cases.length+'　·　当前显示 '+rows.length+' 项';
  const badge=$('liveBadge')?.querySelector('span');
  if (badge) badge.textContent='已上线 '+mountedCount+' / '+cases.length;

  const extraBox = $('extraMatches');
  if (extraBox) {
    const extraHits = q ? EXTRA_CATALOG.filter(x => [x.id, x.title, x.desc, x.keys].join(' ').toLowerCase().includes(q)) : [];
    if (extraHits.length) {
      extraBox.hidden = false;
      extraBox.replaceChildren(el('div', '关联特展、微实验台与纸上方案（' + extraHits.length + ' 项）', 'extra-matches-head'));
      const list = el('div', '', 'extra-matches-list');
      for (const h of extraHits.slice(0, 8)) list.append(buildQuickNode(h));
      extraBox.append(list);
    } else {
      extraBox.hidden = true;
      extraBox.replaceChildren();
    }
  }

  $('cases').replaceChildren();
  for(const c of rows) {
    const card=el('details','',c.mounted?'is-mounted':'is-pending');
    const summary=el('summary','','record');
    const extra=el('div','','details');

    const thumb=el('span','','card-thumb');
    const previews=c.mounted?workPreviews(c.id):{};
    if (previews.game) {
      const img=el('img');
      img.src=previews.game;
      img.alt='';
      img.loading='lazy';
      thumb.append(img);
    } else {
      thumb.append(el('span',String(c.chapter).padStart(2,'0'),'slot-num'));
      thumb.append(el('span',PART_NAMES[c.id[0]]||'','slot-part'));
    }

    const meta=el('span','','record-meta');
    meta.append(el('span',c.id,'case-id'),el('span',c.title,'case-title'));

    const state=el('span',c.state,'badge');
    state.dataset.state=c.state;
    const right=el('span','','record-right');
    right.append(state,el('span','⌄','expand'));

    const focus=el('span',c.focus,'case-focus');
    summary.append(thumb,meta,focus,right);

    extra.append(el('p','第 '+c.chapter+' 章　/　'+(PART_NAMES[c.id[0]]||'')+'　/　依赖　'+c.requires.join('、')));
    const verse=shortVerse(c.id);
    if (verse) extra.append(el('p',verse,'meta'));

    if(c.mounted) {
      extra.append(el('p','版本 '+(c.revision||'未登记')+'　·　证据'+(c.hasEvidence?'已挂载':'待补')+'　·　'+(c.reviewed?'已复核':'待复核'),'meta'));
      const act=el('div','','details-actions');
      const open=el('a','打开作品 ↗','button primary sm');
      open.href='../'+relative(c.entry);
      act.append(open);
      const exp=workExplainer(c);
      if (exp) {
        const expBtn=el('a','原理长文 →','button ghost sm');
        expBtn.href=exp;
        act.append(expBtn);
      }
      const lab=workLab(c.id);
      if (lab) {
        const labBtn=el('a','振翅实验室 ↗','button gold-btn sm');
        labBtn.href=lab;
        act.append(labBtn);
      }
      extra.append(act);
    } else {
      if(c.waiting.length) extra.append(el('p','待接入　'+c.waiting.join('、'),'meta'));
      if(c.missing.length) extra.append(el('p','缺少　'+c.missing.join('、'),'meta'));
    }
    card.append(summary,extra);
    $('cases').append(card);
  }
  if(!rows.length) $('cases').append(el('p','没有符合条件的章节','empty'));
}

function setMatrixView(mode) {
  const m=$('matrix');
  m.classList.toggle('matrix--cards',mode==='cards');
  m.classList.toggle('matrix--list',mode==='list');
  $('viewCards').setAttribute('aria-pressed',String(mode==='cards'));
  $('viewList').setAttribute('aria-pressed',String(mode==='list'));
}
$('viewCards').onclick=()=>setMatrixView('cards');
$('viewList').onclick=()=>setMatrixView('list');

for (const [prefix,label] of Object.entries({'':'全部',B:'导论',G:'游戏',M:'媒体',C:'文创',X:'跨媒介'})) {
  const button=el('button',label);
  button.setAttribute('aria-pressed',prefix===filter);
  button.onclick=()=>{
    filter=prefix;
    for(const b of $('filters').children) b.setAttribute('aria-pressed',b===button);
    showCases();
  };
  $('filters').append(button);
}
$('query').oninput=showCases;
if ($('quickSearch')) $('quickSearch').oninput=renderQuickSearch;

function loadReference(data) {
  const count=data?baselineMap(data).size:0;
  baseline=data;
  $('refStatus').textContent=data?'已读取 '+count+' 个文件的独立摘要（尚未执行目录核验）':'没有可信基准。扫描仅能生成待核草稿。';
}
$('reference').onchange=()=>{
  cancelScan();
  const value=$('reference').value;
  $('baseFile').hidden=value!=='local';
  $('baseline').value='';
  loadReference(value==='built'?bundled:null);
};
$('baseline').onchange=async e=>{
  cancelScan();
  const version=generation;
  loadReference(null);
  const file=e.target.files[0];
  try {
    const data=JSON.parse(await file.text());
    if(version===generation) loadReference(data);
  } catch {
    if(version===generation)$('refStatus').textContent='基准格式错误，请重新选择。';
  }
};

let worker, generation=0;
function resetWorker() {
  worker?.terminate();worker=null;
  $('cancel').hidden=true;
}
function cancelScan() {
  generation++;
  resetWorker();
  $('report').hidden=true;
  $('progress').textContent='未核验（请先选择或拖入本地项目目录）';
}
function displayReport(report) {
  $('report').hidden=false;
  $('verdict').textContent=report.conclusion;
  $('verdict').style.color=report.integrity?'var(--jade)':'var(--warn)';
  $('summary').textContent=report.files.length+' 个文件　·　'+report.total.toLocaleString()+' 字节　·　'+report.issues.length+
    ' 项异常　·　标准向量'+(report.vectors?'一致':'失败');
  const rows=report.issues.map(i=>el('p',i.type+' ｜ '+i.path+(i.line?'　行 '+i.line:'')));
  if(report.missingCredits.length) rows.push(el('p','署名待补 ｜ '+report.missingCredits.join('、')));
  if(report.reviewPending.length) rows.push(el('p','章节待审 ｜ '+report.reviewPending.join('、')));
  $('issues').replaceChildren(...rows);
  $('digests').textContent=report.files.map(f=>f.path+'\n'+f.sha256).join('\n\n');
  $('reportDownload').onclick=()=>exportText('gate-report.json',JSON.stringify(report,null,2));
}
async function runScan(read) {
  cancelScan();
  const n=generation;
  $('cancel').hidden=false;
  $('progress').textContent='正在展开子目录…';
  function fail(message) {resetWorker();$('progress').textContent=message;}
  try {
    const entries=await read();
    if(n!==generation) return;
    worker=new Worker(new URL('./gate-worker.js',import.meta.url),{type:'module'});
    worker.onmessage=({data})=>{
      if(n!==generation)return;
      if(data.failure) return fail(data.failure);
      if(data.report) {
        resetWorker();
        $('progress').textContent='扫描结束。结果见下方报告。';
        displayReport(data.report);
      } else $('progress').textContent='正在核验　'+data.done+' / '+data.count;
    };
    worker.onerror=()=>fail('本地核验线程不可用，未签发结果。');
    worker.postMessage({entries,baseline,registry,protocol:location.protocol});
  } catch { if(n===generation) fail('无法读取该目录。请重新选择完整文件夹。'); }
}
$('cancel').onclick=cancelScan;
function directoryFiles(files) {
  return Array.from(files,file=>({path:relative(file.webkitRelativePath.replace(/^[^/]+\//,'')),file}));
}
$('folder').onchange=e=>{
  const files=Array.from(e.target.files);
  e.target.value='';
  runScan(()=>directoryFiles(files));
};
$('drop').ondragover=e=>{e.preventDefault();$('drop').classList.add('on');};
$('drop').ondragleave=()=>$('drop').classList.remove('on');
$('drop').ondrop=e=>{
  e.preventDefault();$('drop').classList.remove('on');
  const items=e.dataTransfer.items;
  const entry=items.length===1?items[0].webkitGetAsEntry?.():null;
  if(entry?.isDirectory)runScan(()=>walkDirectory(entry));
  else {cancelScan();$('progress').textContent='请拖入单个文件夹，或点击选择目录。';}
};

const skills=[],names=new Map();
function redraw() {
  const active=skills.filter(s=>s.check.checked);
  $('composeDownload').disabled=true;
  $('conflicts').replaceChildren();
  const result=compose(active,names);
  $('bootstrap').textContent=result.markdown??(active.length?'字段定义不一致，请先解决冲突。':'勾选左侧技能。');
  $('composeStatus').textContent='已选 '+active.length+' 项技能，'+result.fields.size+' 个字段，'+result.conflicts.length+' 项冲突';
  for(const {key,ref,existing,definition} of result.conflicts) {
    const desc=d=>d.label+' ['+d.min+', '+d.max+'] '+(d.unit||'无量纲')+'　步长 '+d.step+'　默认 '+d.default;
    const row=el('div'),input=el('input'),button=el('button','应用改名');
    input.placeholder=key+'_2';input.setAttribute('aria-label',ref+' 的新字段名');
    button.onclick=()=>{
      const old=names.get(ref);
      names.set(ref,input.value.trim());
      try {redraw();}
      catch(err){if(old===undefined)names.delete(ref);else names.set(ref,old);redraw();$('skillError').textContent=err.message;}
    };
    row.append(el('p',existing.sources.join('、')+'　'+desc(existing.definition)),el('p',ref+'　'+desc(definition)),input,button);
    $('conflicts').append(row);
  }
  if(result.markdown) {
    $('composeDownload').disabled=false;
    $('composeDownload').onclick=()=>exportText('PROJECT_BOOTSTRAP.md',result.markdown);
  }
}
function addSkill(s,checked=true) {
  if(skills.some(k=>k.source===s.source)) throw new Error('该来源已载入，请勿重复添加。');
  const label=el('label','','choice'),detail=el('span',s.name);
  s.check=el('input');s.check.type='checkbox';s.check.checked=checked;
  s.check.onchange=()=>{$('skillError').textContent='';redraw();};
  detail.append(el('small',s.source+'　·　'+s.definitions.size+' 个参数'));
  label.append(s.check,detail);$('choices').append(label);
  skills.push(s);redraw();
}
$('skillFolder').onchange=async e=>{
  const files=Array.from(e.target.files);
  e.target.value='';$('skillError').textContent='';
  try{
    const map=new Map(files.map(f=>[relative(f.webkitRelativePath),f]));
    const modules=[];
    for (const [path,file] of map) {
      if (!path.endsWith('/SKILL.md')) continue;
      const source=path.slice(0,-9),knobs=map.get(source+'/KNOBS.json');
      if(!knobs) throw new Error('每份 SKILL.md 需有同级 KNOBS.json。');
      const skill=readSkill(source,await file.text(),JSON.parse(await knobs.text()));
      if(skills.some(k=>k.source===source))throw new Error('已有同名来源，请更换目录名。');
      modules.push(skill);
    }
    if(!modules.length) throw new Error('未找到 SKILL.md。');
    modules.forEach(s=>addSkill(s));
  }catch(err){$('skillError').textContent=err instanceof SyntaxError?'KNOBS.json 解析失败。':err.message;}
};
$('recordForm').onsubmit=e=>{
  e.preventDefault();
  try {exportText('contract.md',contract(e.currentTarget));$('formStatus').textContent='记录已导出。';}
  catch(err){$('formStatus').textContent=err.message;}
};
$('blank').onclick=()=>{
  const fields=[...$('recordForm').querySelectorAll('fieldset label')].map(l=>'## '+l.firstChild.textContent+'\n\n待填');
  exportText('contract-template.md','# 可复现契约评测\n\n'+fields.join('\n\n')+'\n');
};

async function boot() {
  const truth=JSON.parse(await request('../book_truth.json'));
  registry=resolveRegistry(JSON.parse(await request('./registry.json')),truth);
  const design=Object.fromEntries(truth.metrics.filter(m=>m.caseId==='Pack-00'&&m.revision===truth.revision&&m.origin==='design')
    .map(m=>[m.metricId,m.value]));
  const dia='Ø '+Math.round(design.lipRadius*2000)+' mm';
  const arm='L '+Math.round(design.length*1000)+' mm';
  const rad='r = '+design.radius+' m';
  $('diameter').textContent=dia;
  $('arm').textContent=arm;
  $('radius').textContent=rad;
  if ($('specDiameter')) $('specDiameter').textContent=dia;
  if ($('specArm')) $('specArm').textContent=arm;
  if ($('specRadius')) $('specRadius').textContent=rad;

  try {
    const refs=JSON.parse(await request('../docs/book_references.json'));
    for (const row of refs?.final_case_matrix||[]) {
      if (row.caseId && row.philosophy_implicit) verses.set(row.caseId,row.philosophy_implicit);
    }
  } catch {}

  try { bundled=JSON.parse(await request('../'+MANIFEST));loadReference(bundled); }
  catch { bundled=null;loadReference(null); }
  const paths=new Set(bundled?.files.map(f=>f.path));
  manifestPaths=new Set(paths);

  // Confirm actual HTTP availability: full file probe on localhost, fast entry-level probe on remote static hosting (avoids 1,370 WAN HEAD round-trips).
  const isLocalHost=/^(?:127\.0\.0\.1|localhost|\[::1\])$/i.test(location.hostname);
  const required=[...new Set(['shared/engine-shell.js',...(isLocalHost
    ? registry.flatMap(c=>[c.entry,...c.resources,c.evidence].filter(Boolean))
    : registry.map(c=>c.entry).filter(Boolean))])].filter(p=>paths.has(p));
  let cursor=0;
  const probe=async()=>{
    while(cursor<required.length){
      const p=required[cursor++];
      try{
        const resource=await fetch('../'+relative(p),{method:'HEAD',cache:isLocalHost?'no-store':'default'});
        const len=resource.headers.get('content-length');
        await resource.arrayBuffer().catch(()=>{});
        if(!resource.ok||(len!==null&&Number(len)<=0))paths.delete(p);
      }catch{if(isLocalHost)paths.delete(p);}
    }
  };
  await Promise.all(Array.from({length:Math.min(12,required.length)},probe));
  cases=assessCases(registry,paths);
  renderShowcase();
  try {
    treeData=JSON.parse(await request('./tree-registry.json'));
    renderAtlas();
  } catch {}
  showCases();
  $('offline').hidden=true;
  navigate();
  const sources=[['Pack-00','..'],['impact-study','./skills/impact-study'],['section-study','./skills/section-study'],
    ...cases.filter(c=>c.mounted).map(c=>[c.id,'../works/'+c.id])];
  for (const [id,dir] of sources) {
    try {
      const text=await request(dir+'/SKILL.md');
      const knobs=JSON.parse(await request(dir+'/KNOBS.json'));
      addSkill(readSkill(id,text,knobs),id==='Pack-00');
    } catch { $('skillError').textContent+='无法读取 '+id+' 的五段文档或参数。'; }
  }
  redraw();
}
if(/^https?:$/.test(location.protocol))boot().catch(err=>{
  console.error(err);
  const pill=$('liveBadge');
  if(pill){ pill.classList.add('is-error'); const sp=pill.querySelector('span'); if(sp) sp.textContent='加载失败'; }
  $('offline').textContent='门户索引加载失败。请检查本地服务、registry.json 和 book_truth.json。';
}); else {
  const pill=$('liveBadge');
  if(pill){ pill.classList.add('is-error'); const sp=pill.querySelector('span'); if(sp) sp.textContent='需本机服务'; }
}

// --- v3.2 Ecosystem Tree, Appendix A Motifs & L0 Shared Extensions ---
function phaseLabel(phase, delivered) {
  if (delivered) return '已交付 · ' + phase;
  if (phase === 'P2-A') return '首期计划 P2-A';
  if (phase === 'P2-B') return '二期计划 P2-B';
  if (phase === 'P3') return '远期储备 P3';
  return '计划中';
}

function switchAtlasTab(which) {
  const map = { tree: ['tabTree', 'paneTree'], motifs: ['tabMotifs', 'paneMotifs'], ext: ['tabExt', 'paneExt'] };
  for (const [k, [btnId, paneId]] of Object.entries(map)) {
    const active = k === which;
    const btn = $(btnId), pane = $(paneId);
    if (btn) { btn.setAttribute('aria-pressed', String(active)); btn.setAttribute('aria-selected', String(active)); }
    if (pane) pane.hidden = !active;
  }
}

function hasEntry(path) {
  return Boolean(path && manifestPaths.has(path.split(/[?#]/, 1)[0]));
}

function renderTreeCards() {
  const grid = $('treeGrid');
  if (!grid || !treeData) return;
  grid.replaceChildren();
  const dirs = treeData.directions.filter(d => !treeDirFilter || d.id === treeDirFilter);
  for (const dir of dirs) {
    const group = el('section', '', 'tree-dir');
    const head = el('div', '', 'tree-dir-head');
    head.append(el('span', dir.part, 'tree-part'), el('h3', dir.name), el('span', dir.domain, 'tree-domain'));
    group.append(head);

    const list = el('div', '', 'branch-list');
    for (const br of dir.branches) {
      const card = el('article', '', 'branch-card');
      const top = el('div', '', 'branch-top');
      top.append(el('span', br.branchId, 'branch-id'), el('strong', br.foundation));
      card.append(top);

      // L1 Core works chips
      const l1Row = el('div', '', 'branch-row');
      l1Row.append(el('span', 'L1 课内主干', 'tier-tag is-live'));
      const coreChips = el('div', '', 'chip-group');
      for (const cid of br.coreIds) {
        const hit = cases.find(c => c.id === cid && c.mounted);
        if (hit) {
          const a = el('a', cid + ' ' + hit.title.split('·')[0].trim() + ' ↗', 'chip chip-link');
          a.href = '../' + relative(hit.entry);
          coreChips.append(a);
        } else {
          coreChips.append(el('span', cid, 'chip'));
        }
      }
      l1Row.append(coreChips);
      card.append(l1Row);

      // L2 Lab + L3 micro-task (never render empty/dead link for planned items)
      const labDelivered = hasEntry(br.lab?.path);
      const l2Row = el('div', '', 'branch-row');
      l2Row.append(el('span', 'L2/L3 基础微台', 'tier-tag ' + (labDelivered ? 'is-live' : 'is-plan')));
      const l2Body = el('div', '', 'branch-detail');
      const l2Head = el('div', '', 'branch-item-head');
      l2Head.append(el('b', br.lab.title), el('span', phaseLabel(br.lab.phase, labDelivered), 'phase-pill ' + (labDelivered ? 'live' : br.lab.phase.toLowerCase())));
      l2Body.append(l2Head, el('p', br.lab.l3Task, 'branch-note'));
      if (labDelivered) {
        const a = el('a', '进入微台 ↗', 'button primary sm');
        a.href = '../' + relative(br.lab.path);
        l2Body.append(a);
      }
      l2Row.append(l2Body);
      card.append(l2Row);

      // L4 Special showcase (live links ONLY when verified present in manifestPaths)
      const spDelivered = hasEntry(br.special?.path);
      const l4Row = el('div', '', 'branch-row');
      l4Row.append(el('span', 'L4 进阶特展', 'tier-tag ' + (spDelivered ? 'is-live' : 'is-plan')));
      const l4Body = el('div', '', 'branch-detail');
      const l4Head = el('div', '', 'branch-item-head');
      l4Head.append(el('b', br.special.title), el('span', phaseLabel(br.special.phase, spDelivered), 'phase-pill ' + (spDelivered ? 'live' : br.special.phase.toLowerCase())));
      l4Body.append(l4Head, el('p', br.special.summary, 'branch-note'));
      if (spDelivered) {
        const acts = el('div', '', 'branch-actions');
        const a = el('a', (br.special.label || '进入体验') + ' ↗', 'button primary sm');
        a.href = '../' + relative(br.special.path);
        acts.append(a);
        for (const {label, path} of br.special.resources || []) {
          if (!hasEntry(path)) continue;
          const item = el('a', label + ' ↗', 'button ghost sm');
          item.href = '../' + relative(path);
          acts.append(item);
        }
        if (br.special.explainer && hasEntry(br.special.explainer)) {
          const e = el('a', '解剖长文', 'button ghost sm');
          e.href = '../' + relative(br.special.explainer);
          acts.append(e);
        }
        l4Body.append(acts);
      }
      l4Row.append(l4Body);
      card.append(l4Row);

      // Motif tags (many-to-many jump to Motifs tab)
      const mRow = el('div', '', 'branch-motifs');
      mRow.append(el('span', '关联母题卡：', 'meta'));
      for (const mid of br.motifIds || []) {
        const btn = el('button', mid, 'chip chip-motif');
        btn.type = 'button';
        btn.onclick = () => {
          switchAtlasTab('motifs');
          const target = document.querySelector('[data-motif="' + mid + '"]');
          if (target) {
            target.scrollIntoView({ behavior: 'smooth', block: 'center' });
            target.classList.add('is-flash');
            setTimeout(() => target.classList.remove('is-flash'), 1600);
          }
        };
        mRow.append(btn);
      }
      card.append(mRow);
      list.append(card);
    }
    group.append(list);
    grid.append(group);
  }
}

function renderMotifs() {
  const grid = $('motifGrid');
  if (!grid || !treeData) return;
  grid.replaceChildren();
  for (const m of treeData.motifs || []) {
    const card = el('article', '', 'motif-card');
    card.dataset.motif = m.id;
    const tCode = 'T' + m.id.slice(1);
    const head = el('div', '', 'motif-head');
    head.append(el('span', tCode + ' / ' + m.id, 'branch-id'), el('h4', m.name), el('span', m.level + ' · ' + m.budget, 'meta'));
    card.append(head);
    card.append(el('p', '物象载体：' + m.carrier, 'branch-note'));
    card.append(el('p', '核心动作：' + m.verb, 'branch-note'));
    const links = el('div', '', 'chip-group');
    for (const cid of m.coreIds || []) {
      if (cid === 'Pack-00') {
        const a = el('a', 'Pack-00 听瓷 ↗', 'chip chip-link');
        a.href = '../live.html';
        links.append(a);
        continue;
      }
      const hit = cases.find(c => c.id === cid && c.mounted);
      if (hit) {
        const a = el('a', cid + ' ↗', 'chip chip-link');
        a.href = '../' + relative(hit.entry);
        links.append(a);
      }
    }
    for (const bid of m.branchIds || []) {
      links.append(el('span', '支线 ' + bid, 'chip chip-branch'));
    }
    card.append(links);
    grid.append(card);
  }
  for (const pm of treeData.motifsPaper || []) {
    const card = el('article', '', 'motif-card is-planned');
    card.dataset.motif = pm.id;
    const head = el('div', '', 'motif-head');
    head.append(el('span', pm.id, 'branch-id'), el('h4', pm.name), el('span', 'S0 纸上起题', 'status-paper'));
    card.append(head);
    card.append(el('p', '物象载体：' + pm.carrier, 'branch-note'));
    card.append(el('p', '起步动作：' + pm.starter, 'branch-note'));
    grid.append(card);
  }
}

function renderExtPane() {
  const grid = $('extGrid');
  if (!grid || !treeData) return;
  grid.replaceChildren();
  const readyMeta = {
    'input-resilience': { name: '无锁输入与安全开局缓冲', path: 'shared/ext/input-resilience.js', desc: '支持无指针锁拖拽/触控板转向、键盘与手柄死区回退，以及开局安全缓冲窗。' },
    'device-tier': { name: '设备三档分档与实测遥测', path: 'shared/ext/device-tier.js', desc: '提供 high / med / low 三档策略、动态分辨率缩放，并如实记录设备、分辨率与帧时间。' },
    'watch-takeover': { name: '观摩演示与随时无缝接管', path: 'shared/ext/watch-takeover.js', desc: '支持自动演练中途任意键接管、Explore 零威胁漫游，以及语音/记忆防重复触发游标锁。' }
  };
  const plannedMeta = {
    'camera-optics': { name: '镜头光学（归零跳过 Pass）', desc: '广角、雨滴、颗粒、色散与景深；按具体特展需要逐步接入。' },
    'ir-reverb': { name: '离线建筑与木腔冲激混响', desc: 'Web Audio ConvolverNode 离线厅堂与实木腹腔 IR，配套声音字幕联动。' },
    'patina-codex': { name: '岁月包浆与物化翻页手账', desc: 'Surface × Patina 做旧调制与《青面》式物化图鉴折页。' }
  };
  for (const id of treeData.summary.extReady) {
    const info = readyMeta[id];
    const ok = manifestPaths.has(info.path);
    const card = el('article', '', 'ext-card');
    card.append(el('span', ok ? '已验证上线 · P0' : '已落盘', 'phase-pill live'), el('h4', info.name), el('p', info.desc, 'branch-note'), el('code', info.path));
    grid.append(card);
  }
  for (const id of treeData.summary.extPlanned) {
    const info = plannedMeta[id];
    const card = el('article', '', 'ext-card is-planned');
    card.append(el('span', '按场景接入 · 计划', 'phase-pill p2-a'), el('h4', info.name), el('p', info.desc, 'branch-note'));
    grid.append(card);
  }
}

function renderAtlas() {
  const wrap = $('atlasWrap');
  if (!wrap || !treeData) return;
  wrap.hidden = false;

  const deliveredLabs = treeData.directions.flatMap(d => d.branches).filter(b => hasEntry(b.lab?.path)).length;
  const deliveredSpecials = treeData.directions.flatMap(d => d.branches).filter(b => hasEntry(b.special?.path)).length;
  const mountedCore = cases.filter(c => c.mounted).length;
  const stats = $('atlasStats');
  if (stats) {
    stats.replaceChildren(
      el('span', '课内主干已挂载 ' + mountedCore + ' / ' + treeData.summary.coreWorks),
      el('span', 'L0 扩展已验证 ' + treeData.summary.extReady.length + ' / 6'),
      el('span', 'L2 微台已交付 ' + deliveredLabs + ' / ' + treeData.summary.labs.total + '（P2-A 计划 ' + treeData.summary.labs.p2a + ' · P2-B 计划 ' + treeData.summary.labs.p2b + '）'),
      el('span', 'L4 特展已交付 ' + deliveredSpecials + ' / ' + treeData.summary.specials.total + '（首期 ' + treeData.summary.specials.p2a + ' · 二期 ' + treeData.summary.specials.p2b + ' · 远期 ' + treeData.summary.specials.p3 + '）')
    );
  }

  const tf = $('treeFilters');
  if (tf && !tf.children.length) {
    for (const [id, label] of [['', '全部三方向'], ['game', '第一篇 · 游戏'], ['media', '第二篇 · 媒体'], ['craft', '第三篇 · 文创']]) {
      const b = el('button', label);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(id === treeDirFilter));
      b.onclick = () => {
        treeDirFilter = id;
        for (const x of tf.children) x.setAttribute('aria-pressed', String(x === b));
        renderTreeCards();
      };
      tf.append(b);
    }
  }

  if ($('tabTree')) $('tabTree').onclick = () => switchAtlasTab('tree');
  if ($('tabMotifs')) $('tabMotifs').onclick = () => switchAtlasTab('motifs');
  if ($('tabExt')) $('tabExt').onclick = () => switchAtlasTab('ext');

  renderTreeCards();
  renderMotifs();
  renderExtPane();
}
