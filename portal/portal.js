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
  const current=nav.find(a=>a.hash===location.hash)??nav[0];
  for (const tab of nav) {
    $(tab.hash.slice(1)).hidden=tab!==current;
    if(tab===current) tab.setAttribute('aria-current','page');
    else tab.removeAttribute('aria-current');
  }
  document.title=BRAND_NAME+' · '+current.textContent;
  if (location.hash === '#gw-ys') $('gw-ys').scrollIntoView({block: 'center'});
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

function showCases() {
  const q=$('query').value.trim().toLowerCase();
  const rows=cases.filter(c=>c.id.startsWith(filter)&&[c.id,c.title,c.focus,c.state,'第'+c.chapter+'章',PART_NAMES[c.id[0]]||''].join(' ').toLowerCase().includes(q));
  const mountedCount=cases.filter(c=>c.mounted).length;
  $('mounts').textContent='已挂载 '+mountedCount+' / '+cases.length+'　·　当前显示 '+rows.length+' 项';
  const badge=$('liveBadge')?.querySelector('span');
  if (badge) badge.textContent='已实装 '+mountedCount+' / '+cases.length;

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

function loadReference(data) {
  const count=data?baselineMap(data).size:0;
  baseline=data;
  $('refStatus').textContent=data?'已读取 '+count+' 个文件的独立摘要':'没有可信基准。扫描仅能生成待核草稿。';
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
  $('progress').textContent='等待选择本地目录';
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
  const rad='r '+design.radius+' m';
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
if(/^https?:$/.test(location.protocol))boot().catch(err=>{console.error(err);$('offline').textContent='门户清单不可用。请检查本地服务、registry.json 和 book_truth.json。';});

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
      const toStage = br.branchId === 'C2-01' && manifestPaths.has(br.special?.path);
      function title(tag, text) {
        const heading = el(tag, text);
        if (toStage) {
          const link = el('a', text, 'ys-entry');
          link.href = '../' + relative(br.special.path);
          heading.replaceChildren(link);
        }
        return heading;
      }
      top.append(el('span', br.branchId, 'branch-id'), title('strong', br.foundation));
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
      const spDelivered = Boolean(br.special?.path && manifestPaths.has(br.special.path));
      const l4Row = el('div', '', 'branch-row');
      l4Row.append(el('span', 'L4 进阶特展', 'tier-tag ' + (spDelivered ? 'is-live' : 'is-plan')));
      const l4Body = el('div', '', 'branch-detail');
      const l4Head = el('div', '', 'branch-item-head');
      l4Head.append(title('b', br.special.title), el('span', phaseLabel(br.special.phase, spDelivered), 'phase-pill ' + (spDelivered ? 'live' : br.special.phase.toLowerCase())));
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
        if (br.special.explainer && manifestPaths.has(br.special.explainer)) {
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
    const head = el('div', '', 'motif-head');
    head.append(el('span', m.id, 'branch-id'), el('h4', m.name), el('span', m.level + ' · ' + m.budget, 'meta'));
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
  const deliveredSpecials = treeData.directions.flatMap(d => d.branches).filter(b => b.special?.path && manifestPaths.has(b.special.path)).length;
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
