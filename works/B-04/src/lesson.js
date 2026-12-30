import {$,all,button,icon,press,save,toast} from '../../../shared/ui.js';
import {HallAudio} from './audio.js';
import {survey} from './lesson-survey.js';
import {patternNames,windowPaths,windowSVG,moduleMM} from './patterns.js';
import {compileSkill,inspect,specimen,testCompliance} from './compliance.js';

const put=(id,text)=>{const el=$(id);if(el.textContent!==text)el.textContent=text};
const fix=(x,d=3)=>Number.isFinite(x)?x.toFixed(d):'—';
const format=x=>Number.isFinite(x)?x.toLocaleString('en-US'):'—';

function bindAudio(engine,signal){
 const audio=new HallAudio(engine.scene.audio,signal,engine.scene.model);
 const enable=async on=>{
  await engine.scene.audio.enable(on);
  if(signal.aborted)return;
  press($('audio'),on);icon($('audio'),on?'sound':'muted');
  toast(on?'长廊声场已开，播放时可听':'已静音')
 };
 $('audio').addEventListener('click',e=>{
  e.stopImmediatePropagation();enable(!audio.enabled).catch(err=>toast(err.message))
 },{signal,capture:true});
 const box=$('sounds');box.replaceChildren();
 for(const [i,name] of ['风竹','铜铃','木石'].entries()){
   const b=button(name,()=>{
     if(!audio.enabled)enable(true).catch(err=>toast(err.message));
     else audio.setLayer(i,!audio.on[i]);
     press(b,audio.on[i])
   });
   press(b,audio.on[i]);box.append(b)
 }
 return audio
}
function graph(canvas,history){
 const g=canvas.getContext('2d'),r=devicePixelRatio,w=canvas.width/r,h=canvas.height/r;
 if(!w||!h)return;
 g.setTransform(r,0,0,r,0,0);g.clearRect(0,0,w,h);
 const A='#ecb26e',B='#8bdbc3';
 function plot(key,title,start){
  const max=Math.max(1,...history.map(m=>m[key]||0)),l=start+8,span=w*.5-18,b=h-8;
  g.fillStyle='#dfd8ce';g.font='11px monospace';g.fillText(title+'  0 – '+max.toFixed(key==='calls'?0:1),l,13);
  g.strokeStyle='#424348';g.lineWidth=1;g.beginPath();
  for(let j=0;j<4;j++){const y=19+(b-19)*j/3;g.moveTo(l,y);g.lineTo(l+span,y)}
  g.stroke();
  const x=i=>l+span*(1-(history.length-i-1)/240);
  for(let i=0;i<history.length;i++){
    const p=history[i],value=p[key];
    if(!Number.isFinite(value))continue;
    const y=b-(b-19)*value/max,c=p.mode==='A'?A:B;
    const prev=history[i-1];
    g.fillStyle=g.strokeStyle=c;
    if(i&&prev.mode===p.mode&&Number.isFinite(prev[key])){
      g.lineWidth=1.65;g.beginPath();g.moveTo(x(i-1),b-(b-19)*prev[key]/max);g.lineTo(x(i),y);g.stroke()
    }else g.fillRect(x(i)-1,y-1,2,2)
  }
 }
 plot('ms','帧间隔 ms',0);plot('calls','DrawCalls',w/2)
}
const topics=[
 ['审美 · 粉墙花影与留白','先看灰盒的柱距与窗位，再看白模。调低太阳高度，影子沿砖面伸长。切回终稿，逐渐增加墙面斑驳度，检查墙脚和窗间的留白。','window'],
 ['性能 · 建筑构件实例化','A 从构件池取出一组独立网格，其余构件维持合批，让画面规模保持相同。每次注入保留额外的几何体与材质。按 F 回收后，每类构件共用一批实例。以控制台的释放计数和分析器的帧间隔交叉检查。','tile'],
 ['桥接 · 漏窗毫米矢量','此处和三维花格共用轮廓。导出含外边界与内孔的闭合路径。导入 CAD 后检查毫米标尺。刀缝、材质和设备工艺需另行复核。','window'],
 ['合规 · 凭据与电平','素材与代码均由本机提供。硬件桥接在本章采用 ESP32-C3 3.3V Logic。此页演练文档审查，不连接设备。自制样例通过仅说明这些格式已覆盖。','base']
];
const label=i=>String(i).padStart(2,'0')+' · '+patternNames[i-1];
function download(name,text,type){
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([text],{type:type+';charset=utf-8'}));
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
}
export function lesson(engine,defs){
 const {controller:{signal},tape,clock,scene,state}=engine,{fx}=scene.model,b=fx.pool;
 const audio=bindAudio(engine,signal),draw=survey(engine),history=[];
 const bind=(id,fn)=>$(id).addEventListener('click',fn,{signal});
 const sheet=$('reviewSheet');
 let topic=0,draft=null,lastCam='hall',lastWindow=0;
 const mode=key=>engine.applyInput({type:'mode',value:key});
 function focus(id){
   mode(id==='hall'?'game':'scene');fx.lens.align(id);lastCam=id;
   if(innerWidth<=810&&!document.body.classList.contains('nodock'))$('dockToggle').click()
 }
 function setLod(n){
  if(![1,2,3].includes(n))throw RangeError('未知工程试样');
  audio.strike(false,.079,n);fx.lod=n;state.channel='pbr';$('channel').value='pbr';if(state.mode==='dissolve')mode('scene');
  engine.log('info','LOD-'+(n-1)+' · '+['灰盒体块','白模天光','PBR 终稿'][n-1])
 }
 function loose(){
   if(fx.lod===1)setLod(3);
   if(b.mode!=='A')b.loose();
   $('inject').disabled=false;
   audio.strike(false,.068);engine.log('info','A · 拆分 '+format(b.stats().loose)+' 件独立绘制，剩余 '+format(b.stats().batched)+' 件仍合批。')
 }
 function inject(){
   if(b.mode!=='A'||fx.lod===1)loose();
   const old=b.leaks;b.inject();
   engine.log('warn','迭代保留 '+(b.leaks-old)+' 个幽灵网格，累计 '+b.leaks+' 个。按 F 释放。')
 }
 function batch(){
   const result=b.batch();audio.strike(false,.094,2);
   $('inject').disabled=true;
   const {geometries,materials,bytes,remaining}=result;
   engine.log(remaining?'error':'info','B · 已释放 '+geometries+' 份几何体、'+materials+' 份材质，估算缓冲 '+format(bytes)+' B，remaining: '+remaining+'。');
   if($('console').hidden&&!document.body.classList.contains('clean'))document.querySelector('[data-pane="console"]').click();
   return result
 }
 for(const el of all('[data-cam]'))el.onclick=()=>focus(el.dataset.cam);
 for(const el of all('[data-lod]'))el.onclick=()=>setLod(+el.dataset.lod);
 bind('loose',loose);bind('batch',batch);bind('inject',inject);bind('audit',batch);
 bind('inspect',()=>$('xray').click());
 if(document.fullscreenEnabled){
    $('hide').title='全屏观画 · H 隐藏或恢复界面';
    bind('hide',async e=>{
      if(!e.isTrusted||document.fullscreenElement)return;
      try{await document.documentElement.requestFullscreen()}
      catch{engine.log('info','浏览器未进入全屏，保留窗口内观画。')}
    });
    document.addEventListener('fullscreenchange',()=>{
      if(!document.fullscreenElement)document.body.classList.remove('clean')
    },{signal})
 }
 for(const el of all('[data-mode]'))el.addEventListener('click',()=>{state.xray=false},{signal,capture:true});
 $('xray').addEventListener('click',()=>{if(state.mode==='dissolve')mode('scene')},{signal,capture:true});
 window.addEventListener('keydown',e=>{
   if(sheet.open){e.stopImmediatePropagation();return}
   if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target.matches('input,select,textarea,[contenteditable]'))return;
   const key=e.key.toLowerCase();
   if(!['f','x','1','2','3'].includes(key))return;
   e.preventDefault();e.stopImmediatePropagation();
   if(key==='f')batch();else if(key==='x')$('xray').click();else setLod(Number(key))
 },{signal,capture:true});
 function open(reviewing){
   $('reviewPane').hidden=!reviewing;$('skillPane').hidden=reviewing;
   put('dialogTitle',reviewing?'四视角审校':'编译巡检记录');
   if(!sheet.open)sheet.showModal()
 }
 function review(i){
   topic=i;open(true);
   const [title,content]=topics[i];
   for(const btn of all('[data-topic]'))press(btn,+btn.dataset.topic===i);
   put('topicTitle',title);put('topicText',content);$('redaction').hidden=i!==3;
   const {s,values:k}=tape,n=k.windowPattern;
   const values=['方位 '+k.sunAzimuth+'°　太阳高度 '+k.sunElevation+'°　斑驳 '+fix(k.wallWeathering,2),
     'A '+format(b.counts.cleanA??b.counts.A)+'　B '+format(b.counts.B)+'　累计保留 '+format(b.leaks),
     label(n)+'　'+moduleMM+' × '+moduleMM+' mm　闭合路径 '+windowPaths(n).length,
     '本页来源　'+location.origin];
   put('topicReading','STEP '+s.tick+'    '+values[i]);$('pathReview').hidden=i!==2;
   if(i===2)$('paper').src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(windowSVG(n).replace('stroke-width="0.1"','stroke-width="2.8"'))
 }
 for(const [j] of patternNames.entries())$('patternId').add(new Option(label(j+1),j+1));
 $('patternId').onchange=e=>{
   engine.applyInput({type:'knob',key:'windowPattern',value:Number(e.target.value)});
   focus('window')
 };
 function vector(){
   const id=tape.values.windowPattern,svg=windowSVG(id);
   download('B-04_'+String(id).padStart(2,'0')+'_'+patternNames[id-1]+'.svg',svg,'image/svg+xml');
   engine.log('info',label(id)+'　导出 '+windowPaths(id).length+' 条闭合路径 · 1:1 mm');
   return svg
 }
 bind('svgFile',vector);bind('sheetSvg',vector);
 bind('allExamples',()=>{
   const t=testCompliance();
   put('testSummary','拦截 '+t.caught+'/'+t.total+'　误报 '+t.falsePositives+'/'+t.controls.length)
 });
 for(const el of all('[data-topic]'))el.onclick=()=>review(+el.dataset.topic);
 for(const el of all('[data-audit]'))el.onclick=()=>review(+el.dataset.audit);
 bind('review',()=>review(0));bind('closeSheet',()=>sheet.close());
 bind('goTopic',()=>{
   sheet.close();if(!state.xray)$('xray').click();focus(topics[topic][2],true)
 });
 function redactDemo(input){
   const {blocked,value}=inspect(input);
   if(blocked)$('testInput').value=value;
   $('testResult').classList.toggle('failure',blocked);
   put('testResult',blocked?'拦截并替换　'+value:input?'未命中本地规则':'待输入测试文本')
 }
 $('testInput').oninput=e=>redactDemo(e.target.value);
 bind('redactExample',()=>redactDemo(specimen()));
 sheet.addEventListener('close',()=>{$('testInput').value='';redactDemo('')},{signal});
 redactDemo('');
 function preview(){
   try{draft=compileSkill(engine,defs);put('draft',draft.skill);open(false);return draft}
   catch(err){draft=null;sheet.close();toast(err.message);return null}
 }
 bind('compile',preview);bind('refreshDoc',preview);
 bind('knobFile',()=>{if(draft)save('KNOBS.json',draft.knobs)});
 bind('skillFile',()=>{if(draft)download('SKILL.md',draft.skill,'text/markdown')});
 engine.profiler=c=>{
    graph(c,history);
    put('measure','最近 '+history.length+' 帧　金 A '+format(b.counts.cleanA??b.counts.A)+' 次　青 B '+format(b.counts.B)+' 次　帧间隔含调度时间')
 };
 const paint=engine.stats.paint.bind(engine.stats);
 engine.stats.paint=(now,interval,m,line,plot)=>{
   history.push({calls:m.calls,ms:interval>0?interval*1000:null,mode:b.mode});
   if(history.length>240)history.shift();
   paint(now,interval,m,line,plot);
   const {s,values:k}=line;
   audio.update(line,clock.running);
   document.body.classList.toggle('study',state.xray);document.body.classList.toggle('scan',state.mode==='dissolve');
   draw(m);
   put('hitCount',label(k.windowPattern)+'　'+format(m.paths)+' 条闭合路径');
   put('stageMode','LOD-'+(fx.lod-1)+'  /  '+(b.mode==='A'?'Mesh':'InstancedMesh'));
   put('instances',format(m.instances));put('sun',k.sunElevation+'°');put('drawCount',format(m.calls));
   put('released',fx.lod===1?'灰盒 · 尺度检查':b.mode==='A'?'独立 '+format(m.loose)+' · 保留 '+format(b.leaks):format(m.masters)+' 类母件 · 按类合批');
   put('labPhase',label(k.windowPattern)+'　'+format(m.paths)+' 路径');
   put('labTick','STEP '+s.tick+'　'+fix(s.tick/120)+' s');
   $('inject').disabled=b.mode!=='A';
   press($('loose'),b.mode==='A');press($('batch'),b.mode==='B');press($('inspect'),state.xray);
   for(const el of all('[data-lod]'))press(el,+el.dataset.lod===fx.lod);
   const id=k.windowPattern;
   if(lastWindow!==id){
     $('patternId').value=id;
     if(lastWindow&&lastCam==='window'&&state.mode==='scene')fx.lens.align('window');
     lastWindow=id
   }
   for(const el of all('[data-cam]'))press(el,el.dataset.cam===(state.mode==='game'?'hall':lastCam))
 };
 signal.addEventListener('abort',()=>{
   if(sheet.open)sheet.close();
   history.length=0;tape.cache?.clear();$('survey').width=$('survey').height=1
 },{once:true});
 engine.lesson={loose,inject,batch,setLod,focus,review,vector,compile:()=>compileSkill(engine,defs),draw,audio,history}
}
