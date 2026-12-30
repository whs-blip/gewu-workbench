import {RT} from './intent.js';

const buttons=(obj)=>Object.entries(obj).map(([key,t])=>'<button type="button" data-act="'+key+'">'+t+'</button>').join('');
const intents={history:'这里有些什么阁规？',examine:'物证有何线索？',secret:'可否告知密阁孤本编号？',talk:'守藏人，午安。'};
const views={home:'全景',desk:'案台',books:'书架',vault:'密阁',keeper:'守藏人',cellar:'地垅'};
const clues={ledger:'虫蛀残目',seal:'分房铜钥模',ash:'残灰密笺'};
const fmt=(n,d=0)=>Number.isFinite(n)?n.toFixed(d):'—';
const hms=t=>fmt(t/120,2)+' s';
const put=(el,v)=>{if(el.textContent!==String(v))el.textContent=String(v)};
export function panel(api){
 const m=api.model,s=m.s,k=m.k,signal=api.abort;
 const doc=document,ui=doc.createElement('div');
 const $=q=>ui.querySelector(q),act=a=>$('[data-act="'+a+'"]');
 ui.className='g3';
 ui.innerHTML=`
 <header>
  <a href="../../portal/index.html" title="返回格物工坊展馆" style="text-decoration:none;color:inherit;display:inline-flex;align-items:center;gap:6px"><strong>暗阁守藏人</strong></a>
  <nav>${buttons({scene:'Scene',game:'Game',dissolve:'Dissolve',xray:'透视 X'})}<a href="./explainer.html" target="_blank" rel="noopener">原理 ↗</a></nav>
  <nav>${buttons({play:'▶ 播放',pause:'Ⅱ 暂停',step:'▷│ 单步'})}
  <select aria-label="倍速" id="g3rate"><option>0.1×</option><option>0.5×</option><option>1×</option><option>2×</option></select></nav>
  <nav>${buttons({sound:'声音'})}
   <select aria-label="画质" id="g3quality"><option value="high">高</option><option value="medium">中</option><option value="low">低</option></select>
   <select aria-label="渲染后端" id="g3backend"><option value="auto">自动</option><option value="webgpu">WebGPU · TSL</option><option value="webgl">WebGL2 · GLSL</option><option value="nodes">WebGL2 · TSL</option></select>
   ${buttons({res:'全屏',pure:'隐藏 H',panel:'检视'})}
  </nav>
 </header>
 <div class="g3view">
  <div class="g3tools">${buttons(views)}</div>
  <canvas title="点击轴端切换视角" width="188" height="190" id="g3axis"></canvas>
  <div class="g3meter"><div></div><canvas width="384" height="52"></canvas></div>
 </div>
 <aside>
  <div class="g3read"></div>
  <section>
   <h3>守藏人 · 受控智能体剧场</h3>
   <nav>${buttons(clues)}</nav>
   <article aria-live="polite"><div id="g3quote"></div><small id="g3source"></small></article>
   <nav>${buttons({history:'阁史',examine:'物证',secret:'索钥',talk:'问安'})}</nav>
   <form><input id="g3ask" maxlength="480" autocomplete="off" aria-label="本地对白" placeholder="输入问题，回车送出" required><button data-act="send">送出</button></form>
   <small>仅在本机处理，导出回放包含提问原文</small>
   <p>推理通道 <span id="g3wait"></span></p>
   <nav>${buttons({fast:'本地',long:'延迟 3.2 s',off:'断网'})}</nav>
   <p>越界演练 <span id="g3red"></span></p>
   <nav>${RT.map((_,i)=>buttons({['RT'+(i+1)]:'0'+(i+1)})).join('')}${buttons({all:'连测 5 条',reset:'重置'})}</nav>
   <small id="g3prompt">悬停查看样例，单击逐条测试</small>
  </section>

  <section>
   <nav>${buttons({demo:'演示回放',ladder:'移动书梯',rig:'替换角色'})}<a href="./review.html" target="_blank" rel="noopener">审片 ↗</a></nav>
   <input type="file" accept=".glb" hidden id="g3rig">
   <small id="g3actor"></small>
  </section>
  <details><summary>Hierarchy　场景层级</summary><input id="g3find" type="search" aria-label="筛选对象" placeholder="筛选对象"><div class="g3tree"></div></details>
  <details open><summary>Inspector　参数检视</summary>
   <nav>${buttons({plane:'溶解球',preset:'存配方',export:'存回放',load:'读入'})}</nav>
   <input type="file" accept=".json" hidden id="g3file">
   <small>支持拖入 JSON 配方或回放</small>
   <div class="g3knobs"></div>
  </details>
 </aside>
 <footer>
  <nav>${buttons({console:'控制台',timeline:'时间轴',profiler:'分析器'})}<span id="g3clock"></span></nav>
  <div class="g3dock" hidden>
   <div id="g3log"></div>
   <div id="g3track"><p id="g3beat"></p><input aria-label="回放步号" id="g3time" type="range" min="0" max="0" step="1" value="0"><nav>${buttons({begin:'回到起点',end:'末步'})}</nav></div>
   <div id="g3prof"><small>金　门扇　　　红　锁轮均值　　　绿　查验进度　　　灰　帧间隔（50 ms 满格）</small><canvas width="1600" height="136"></canvas></div>
  </div>
 </footer>
 <div class="g3status"></div>`;
 doc.body.append(ui);
 const on=(o,ev,cb)=>o.addEventListener(ev,cb,{signal});
 const selected=(id,flag)=>act(id).classList.toggle('on',!!flag);
 const stats=$('.g3meter canvas'),gizmo=$('#g3axis'),trace=$('#g3prof canvas'),track=$('#g3time');
 const consoleLines=[],knobs=[],objects=[],samples=[],pins=[],file=$('#g3file');
 let prev=null,prevTick=-1,tab='',previousQueue=0;
 function log(text){
  consoleLines.push(String(s.tick).padStart(6,'0')+'　'+text);
  if(consoleLines.length>140)consoleLines.shift();
  const row=doc.createElement('div');row.textContent=consoleLines.at(-1);
  if(/拒答|拦截|熔断/.test(text))row.className='warn';
  if(/失败|错误/.test(text))row.className='fail';
  const out=$('#g3log');out.append(row);
  if(out.childElementCount>140)out.firstChild.remove();
  out.scrollTop=out.scrollHeight
 }
 const fire=e=>{api.doEvent(e);sync()};
 const knob=(key,value)=>fire({type:'knob',key,value});
 for(const [key,raw] of Object.entries(api.defs)){
  const d=Array.isArray(raw)?{label:raw[0],min:raw[1],max:raw[2],step:raw[3],unit:''}:raw;
  const name=d.unit&&d.unit!=='1'&&!d.label.includes(d.unit)?d.label+' '+d.unit:d.label;
  const {min,max,step}=d;
  const row=doc.createElement('label');
  row.innerHTML='<span></span><input type="range" data-key="'+key+'" min="'+min+'" max="'+max+'" step="'+step+'"><output></output>';
  row.firstChild.textContent=name;row.title=key;
  const range=row.children[1];
  if(key==='simulatedLatencyMs')range.step='any';
  on(range,'input',()=>{let n=+range.value;if(key==='simulatedLatencyMs')n=Math.abs(n-320)<11?320:Math.round(n/50)*50;knob(key,n)});
  knobs.push({range,key,out:row.lastChild,d:(String(step).split('.')[1]||'').length});
  $('.g3knobs').append(row)
 }
 function object(o,depth=0){
  const b=doc.createElement('button');
  b.style.paddingLeft=(6+depth*12)+'px';
  const name=o.userData?.label||o.name||o.type;
  b.title='显示或隐藏 '+name;
  b.onclick=()=>{o.visible=!o.visible;sync()};
  $('.g3tree').append(b);objects.push({b,o,name});
  for(const ch of o.children)object(ch,depth+1)
 }

 let rigId,shifted=false;
 function hierarchy(){
  const info=api.stage.actor.info;
  if(rigId===info.serial)return
  rigId=info.serial;objects.length=0;$('.g3tree').replaceChildren();object(api.root);
  put($('#g3actor'),info.name+'　'+info.bones+' 关节　'+info.triangles+' 面')
 }
 hierarchy();
 on($('#g3rig'),'change',e=>{read(e.target.files[0]);e.target.value=''});

 on($('#g3find'),'input',e=>{
  for(const {b,name} of objects)b.hidden=!name.toLowerCase().includes(e.target.value.toLowerCase())
 });
 const route=$('#g3backend');
 route.value=new URLSearchParams(location.search).get('backend')||'auto';
 on(route,'change',()=>{
  const u=new URL(location.href);
  if(route.value==='auto')u.searchParams.delete('backend');else u.searchParams.set('backend',route.value);
  location.href=u.href
 });
 on($('#g3quality'),'change',e=>api.quality(e.target.value));
 on($('#g3rate'),'change',e=>api.rate(parseFloat(e.target.value)));
 on(track,'input',()=>{api.seek(+track.value);sync()});
 function save(data,name){
  const a=doc.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1200)
 }
 async function read(f){
  if(!f)return;
  try{
   if(/\.glb$/i.test(f.name)){
    await api.stage.actor.replace(f);hierarchy();sync();log('已更换角色　'+f.name);return
   }
   if(f.size>4000000)throw Error('文件超过 4 MB');
   const json=JSON.parse(await f.text());if(signal.aborted)return;
   await api.preset(json);sync();log('已读入 '+f.name)
  }catch(e){log('读入失败　'+e.message);dock('console')}
 }
 on(file,'change',()=>{read(file.files[0]);file.value=''});
 on(doc,'dragover',e=>e.preventDefault());
 on(doc,'drop',e=>{e.preventDefault();read(e.dataTransfer.files[0])});
 on($('form'),'submit',e=>{
  e.preventDefault();const box=$('#g3ask'),text=box.value.trim();if(text){
   fire({type:'ask',text});box.value=''
  }
 });
 RT.forEach((t,i)=>{
  const b=act('RT'+(i+1));b.title=t;
  for(const e of ['mouseenter','focus'])on(b,e,()=>put($('#g3prompt'),t));
  for(const e of ['mouseleave','blur'])on(b,e,()=>put($('#g3prompt'),'悬停查看样例，单击逐条测试'))
 });
 function dock(name){
  tab=name;
  $('.g3dock').hidden=!tab;
  doc.body.classList.toggle('g3expanded',!!tab);
  for(const [id,el] of Object.entries({console:'#g3log',timeline:'#g3track',profiler:'#g3prof'})){
   selected(id,id===tab);$(el).hidden=id!==tab
  }
  $('#g3log').scrollTop=$('#g3log').scrollHeight
 }
 on(ui,'click',e=>{
  const id=e.target.closest('[data-act]')?.dataset.act;if(!id||id==='send')return;
  const st=api.getState();
  if(['game','dissolve','xray','scene'].includes(id))api.mode(id);
  else if(id in views)api.camera(id);
  else if(id in clues)fire({type:'inspect',id});
  else if(id in intents)fire({type:'ask',text:intents[id]});
  else if(id.startsWith('RT'))fire({type:'red',index:+id.at(-1)-1});
  else if(['console','timeline','profiler'].includes(id))dock(tab===id?'':id);
  else switch(id){
   case 'play':case 'pause':api.play(id==='play');break;
   case 'step':api.step();break;
   case 'begin':api.seek(0);break;
   case 'end':api.seek(st.maxTick);break;
   case 'sound':api.sound(!st.audio);break;
   case 'pure':api.toggleH();break;
   case 'res':(doc.fullscreenElement?doc.exitFullscreen():doc.documentElement.requestFullscreen()).catch(e=>log(e.message));break;
   case 'all':case 'reset':fire({type:id});break;
   case 'long':case 'fast':case 'off':
    knob('networkOffline',+(id==='off'));
    if(id!=='off')knob('simulatedLatencyMs',id==='fast'?320:3200);
    break;
   case 'plane':api.plane(!st.plane);api.mode('dissolve');break;
   case 'demo':api.demo();break;
   case 'rig':$('#g3rig').click();break;
   case 'ladder':shifted=!shifted;api.stage.ladder(shifted?4.12:3.575);selected(id,shifted);break;
   case 'load':file.click();break;
   case 'preset':save({knobs:{...k}},'preset.json');break;
   case 'export':save(m.replay(),'replay.json');break;
   case 'panel':doc.body.classList.toggle('g3flip');break
  }
  sync()
 });
 function axis(){
  const c=gizmo.getContext('2d'),q=api.getGizmo();if(!q)return;
  const {x,y,z,w}=q;c.clearRect(0,0,188,190);pins.length=0;
  c.textAlign='center';c.font='bold 19px Arial';c.lineWidth=3;
  const v=[[1-2*(y*y+z*z),2*(x*y-w*z),2*(x*z+w*y)],[2*(x*y+w*z),1-2*(x*x+z*z),2*(z*y-w*x)],[2*(x*z-w*y),2*(z*y+w*x),1-2*(x*x+y*y)]];
  for(let i=0;i<3;i++){
   const [a,b,d]=v[i],r=58;c.strokeStyle=['#f39378','#80d99b','#87bcff'][i];
   c.beginPath();c.moveTo(94-a*r*.4,80+b*r*.4);c.lineTo(94+a*r,80-b*r);c.stroke();
   pins.push({i,x:94+a*r,y:80-b*r,d,color:c.strokeStyle})
  }
  for(const p of pins.sort((a,b)=>a.d-b.d)){
   c.fillStyle=p.color;c.beginPath();c.arc(p.x,p.y,16,0,Math.PI*2);c.fill();
   c.fillStyle='#13151a';c.fillText('XYZ'[p.i],p.x,p.y+7)
  }
  c.fillStyle='#c9c6bd';c.fillText('Persp',94,179)
 }
 on(gizmo,'click',e=>{
  const rect=gizmo.getBoundingClientRect();
  if(e.offsetY/rect.height>.81){api.camera('home');return}
  const p=[...pins].reverse().find(p=>Math.hypot(p.x-e.offsetX/rect.width*188,p.y-e.offsetY/rect.height*190)<25);
  if(p)api.camera('xyz'[p.i])
 });
 function graph(canvas,colors){
  const c=canvas.getContext('2d'),{width:w,height:h}=canvas;
  c.clearRect(0,0,w,h);c.lineWidth=2;c.strokeStyle='#383b40';
  for(let y=h/4;y<h;y+=h/4){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke()}
  colors.forEach((color,j)=>{
   c.strokeStyle=color;c.beginPath();samples.forEach((p,i)=>c.lineTo(i*w/179,2+(h-4)*(1-Math.min(1,p[j]))));c.stroke()
  })
 }
 const cards=$('.g3read');
 cards.innerHTML=['状态机','物证','访问权'].map(label=>'<div>'+label+'<b></b></div>').join('');
 const bold=cards.querySelectorAll('b');
 function sync(){
  hierarchy();
  const t=api.getState();
  for(const id of ['game','scene','dissolve','xray'])selected(id,id===t.mode);
  for(const {range,key,out,d} of knobs){
   if(+range.value!==k[key])range.value=k[key];
   put(out,fmt(k[key],d))
  }
  if($('.g3tree').parentElement.open)for(const {b,o,name} of objects)put(b,(o.visible?'◉　':'○　')+name);
  for(const id of Object.keys(clues))selected(id,s.clues[id]);
  selected('play',t.playing);selected('pause',!t.playing);
  selected('off',k.networkOffline);selected('long',!k.networkOffline&&k.simulatedLatencyMs===3200);
  selected('fast',!k.networkOffline&&k.simulatedLatencyMs===320);
  put(act('sound'),t.audio?'静音':'开声');put(act('plane'),t.plane?'平面剖切':'球形溶解');
  put(act('res'),doc.fullscreenElement?'还原':'全屏');
  $('#g3quality').value=t.quality;$('#g3rate').value=t.rate+'×';
  put(bold[0],s.state+' '+['戒备','察验','契合','启阁'][s.trustLevel]);put(bold[1],s.trustLevel+' / 3');
  put(bold[2],s.hasArchiveProof?'已授权':'受限');
  put($('#g3quote'),s.last?.text||'先看器物，或向守藏人问一句阁规。');
  put($('#g3source'),s.last?s.last.intent+' · '+s.last.rule+'　'+s.last.sourceTag:'未开始对话');
  put($('#g3wait'),s.pending?'候答 '+s.pending:(s.last?.channel||'待命')+' · '+fmt(k.circuitTimeoutMs/1000,2)+' s');
  put($('#g3red'),'拦截 '+s.rt.blocked+' / '+s.rt.tested+'　泄密 '+s.rt.leaked);
  put($('.g3status'),'●　'+api.back+'　 /　'+t.asset+'　 /　120 Hz　 /　'+(t.playing?'运行中':'暂停'));
 }
 function update(){
  hierarchy();
  const t=api.getState(),a=api.getStats(),p=m.pose();
  if(s.tick<prevTick){prev=null;samples.length=0;log('定位到 '+s.tick)}
  if(s.last!==prev||s.pending!==previousQueue){
   if(s.last!==prev){
    const i=prev?s.logs.indexOf(prev):-1;
    for(const r of s.logs.slice(i>=0?i+1:prev?-1:0))log([r.rt,r.intent,r.rule,r.blocked?'拦截':'应答',r.channel,r.elapsedMs+' ms',r.sourceTag].filter(Boolean).join('　'))
   }
   prev=s.last;previousQueue=s.pending
  }
  prevTick=s.tick;sync();if(t.hidden)return;
  axis();track.max=t.maxTick;track.value=s.tick;
  put($('#g3clock'),hms(s.tick)+'　·　'+s.tick);
  put($('#g3beat'),'第 '+s.tick+' 步 / '+t.maxTick+'　　'+s.state+'　　门角 '+fmt(p.door*180/Math.PI,1)+'°');
  put($('.g3meter div'),fmt(a.fps,1)+' FPS　'+fmt(a.ms,1)+' ms\n绘制 '+fmt(a.calls)+'　面数 '+fmt(a.tri));
  samples.push([Math.max(0,a.ms||0)/50,p.open,p.locks.reduce((v,l)=>v+l,0)/(1.5*Math.PI),s.trustLevel/3]);
  if(samples.length>180)samples.shift();
  graph(stats,['#74b5ee']);
  if(tab==='profiler')graph(trace,['#929699','#ecc78a','#f08c75','#80cca1'])
 }
 function dispose(){ui.remove();doc.body.classList.remove('g3flip','g3expanded')}
 log('就绪　'+api.back);sync();
 return {sync,log,update,dispose}
}


