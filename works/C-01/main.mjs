import {backend,mount} from './scene.mjs'
import {HZ,base,period,optics,load,route,outputs,triggers,pose} from './physics.mjs'
const $=id=>document.getElementById(id),all=s=>[...document.querySelectorAll(s)],q=new URLSearchParams(location.search)
const cv=$('stage3d'),view=$('view'),src=()=>q.get('asset')==='procedural',choices=['game','scene','dissolve','xray']
let mode=choices.includes(q.get('mode'))?q.get('mode'):'game'
let seed=structuredClone(base),events=[],tick=0,playing=q.get('still')!=='1'&&!matchMedia('(prefers-reduced-motion: reduce)').matches,still=!playing,speed=1,subs=q.get('cc')!=='0',ctx,work,af,mark=performance.now(),carry=0,live=true,busy=false
seed.stage=Number(q.get('stage')==='world')
$('loader').style.backgroundImage='linear-gradient(#1b0e0855,#1b0e0866),url(assets/previews/'+(seed.stage?'world':mode==='scene'?'game':mode)+'.webp)'
if(q.get('clean')==='1')document.body.classList.add('clean')
if(q.get('tick')!==null){tick=Math.round(Math.max(0,Math.min(period,+q.get('tick')||0)));playing=false}
let replay=false;let state=()=>pose(events,tick,seed),log=[],msgTimer,subTimer,elapsed=0,frames=0,counts={fps:null,ms:null,draws:null,triangles:null},dirty=true
const say=t=>{log.unshift(t);log.length=Math.min(log.length,10);$('console').textContent=log.join('　·　')}
const hint=t=>{clearTimeout(msgTimer);$('hint').textContent=t;msgTimer=setTimeout(()=>$('hint').textContent='',2600)}
let audio=null,buffer=null,sources=new Set(),heard=0,enabled=false
const clip=await fetch('./assets/silk.wav').then(r=>r.arrayBuffer())
async function startSound(){
 if(!audio){audio=new AudioContext();buffer=await audio.decodeAudioData(clip.slice(0))}
 await audio.resume();enabled=true;$('sound').textContent='静音'
}
function silence(){for(let s of sources){s.onended=null;s.stop();s.disconnect()}sources.clear();clearTimeout(subTimer);$('sub').textContent=''}
async function stopSound(){silence();enabled=false;buffer=null;if(audio)await audio.close();audio=null;$('sound').textContent='开声'}
function listen(hits){
 if(!hits.includes(2))return
 if(subs){clearTimeout(subTimer);$('sub').textContent='〔 茶席轻响，木音散开 〕';subTimer=setTimeout(()=>$('sub').textContent='',2300)}
 if(enabled&&buffer&&!sources.size){
 let s=audio.createBufferSource();s.buffer=buffer;s.connect(audio.destination);sources.add(s);s.onended=()=>{sources.delete(s);s.disconnect()};s.start();heard++
 }
}
function record(key,val){
 replay=false
 events=events.filter(e=>e[0]<=tick);events.push([tick,key,val]);dirty=true
}
function fire(hits){
 if(!hits.length)return
 if(tick>=period-48){seed=strip(state());events=[];tick=0}
 record('hit',hits);listen(hits);if(!still)playing=true
 hint(hits.map(i=>['灵凫点头','灯芯亮起','木腔轻响','皮影转身','水纹散开','锦上泛光'][i]).join('　·　'));sync()
}
function act(i){
 let v=state()
 if(!v.stage&&load(v.routes.length).blocked){hint('先拆一路，让案上静一静。');return}
 let a=route(v.routes,i); if(a.length)fire(a);else hint('点一个圆点，接上这路回应。')
}
const objKeys=['duck','lamp','silk','opera','bowl','bench'],actions=[[0],[1],[2,5],[3],[4],[]]
function interact(n){
 if(!n)return
 let i=objKeys.indexOf(n);if(i===5){focusItem(3);dirty=true;return}
 let v=state();if(!v.stage&&load(v.routes.length).blocked){hint('先拆一路，让案上静一静。');return}
 fire(actions[i])
}
function strip(s){return Object.fromEntries(Object.keys(base).map(k=>[k,s[k]]))}
function changeMode(m){mode=m;dirty=true;sync()}
function goWorld(flag){
 cancelMic();near=false;lastItem='';focusItem(0);record('stage',+flag)
 let u=new URL(location.href);u.searchParams.set('stage',flag?'world':'lab');history.replaceState(null,'',u)
 if(still||!playing||tick>period-115){seed=strip(state());events=[];tick=0}
 if(flag){$('tree').open=true;mode='game'}sync()
}
function slider(id,key){$(id).oninput=e=>{record(key,+e.target.value);sync()}}
slider('depth','d');slider('paper','t');slider('dusk','dusk')
$('stage').onclick=()=>goWorld(!state().stage)
$('auto').onclick=()=>{
 let v=state();seed={...strip(v),dusk:0};events=[];tick=0;replay=false
 for(let i=0;i<=1080;i+=3)events.push([i,'dusk',i/1080])
 playing=true;sync()
}
$('sound').onclick=async()=>{if(enabled){$('sound').dataset.off='1';await stopSound()}else {delete $('sound').dataset.off;await startSound();hint('轻拂茶席，听一声木响。')}}
$('caption').onclick=()=>{subs=!subs;if(!subs)$('sub').textContent='';$('caption').classList.toggle('on',subs);hint(subs?'声音字幕已开':'声音字幕已关')}
$('still').onclick=()=>{still=!still;playing=!still;sync()}
$('hide').onclick=()=>{document.body.classList.toggle('clean');resize()}
$('inspect').onclick=()=>{document.body.classList.toggle('closed');resize()}
$('screen').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(()=>hint('请用浏览器全屏。'))
$('open').onclick=()=>{changeMode('dissolve');$('cuts').open=true;$('cuts').scrollIntoView({block:'nearest'})}
let micId=0,releaseMic=null
function cancelMic(){
 micId++;releaseMic?.();releaseMic=null
 $('breath').textContent='用麦克风轻吹'
}
$('breath').onclick=async()=>{
 if(releaseMic){cancelMic();return}
 const req=++micId
 let stream,c
 try{
  stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}})
  if(req!==micId||!live||!state().stage){stream.getTracks().forEach(t=>t.stop());return}
  c=new AudioContext()
  const src=c.createMediaStreamSource(stream),meter=c.createAnalyser()
  meter.fftSize=1024;src.connect(meter)
  const samples=new Float32Array(meter.fftSize)
  let hot=0,timeout,clock
  releaseMic=()=>{clearTimeout(timeout);clearInterval(clock);src.disconnect();stream.getTracks().forEach(t=>t.stop());c.close()}
  $('breath').textContent='听四秒 · 取消'
  timeout=setTimeout(cancelMic,4000)
  clock=setInterval(()=>{
   if(!state().stage){cancelMic();return}
   meter.getFloatTimeDomainData(samples)
   const rms=Math.sqrt(samples.reduce((v,x)=>v+x*x,0)/samples.length)
   hot=rms>.035?hot+1:0
   if(hot>=3){cancelMic();fire([4])}
  },45)
  await c.resume()
 }catch{
  if(releaseMic)cancelMic();else{stream?.getTracks().forEach(t=>t.stop());c?.close()}
  hint('没有听到风声。轻点茶承也能看水纹。')
 }
}
$('play').onclick=()=>{playing=!playing;if(playing&&tick===period)tick=0;sync()}
$('step').onclick=()=>seek(Math.min(period,tick+1))
$('speed').onchange=e=>speed=+e.target.value
$('gizmo').onclick=()=>{focusItem(0);dirty=true}
$('seek').oninput=e=>seek(+e.target.value)
function seek(i){playing=false;tick=i;carry=0;silence();dirty=true;sync()}
$('quality').onchange=()=>resize()
$('backend').onchange=e=>{let url=new URL(location.href);url.searchParams.set('renderer',e.target.value);url.searchParams.set('mode',mode);location.assign(url)}
all('[data-mode]').forEach(o=>o.onclick=()=>changeMode(o.dataset.mode))
const lenses=['all','duck','lamp','bench','opera','bowl','silk']
const methods=['','上图是台北故宫藏宋代原器。对照微仰的头、圆腹、连珠和足部。眼前木鸟的转轴是今天加的。','看百叶间发亮的纸纤维。厚薄和间距都会改变亮点怎样摊开。','看红样的亮点和青样的光带。切到透视 X，找出纸和灯之间的空隙。','影人身上的孔让光透过来。点一下戏匣，两个人影各走一点。','看碗外的莲瓣和水上的光。点一下水面，波峰会带着倒影散开。','先看几何格，再看格里的花。织物纹样是新画的，感应线藏在布下。']
function focusItem(i){
 if(!Number.isInteger(i)||i<0||i>6||i===3&&state().stage)i=0
 work.reset(i);$('lens').value=i===3?'0':String(i);$('archive').hidden=i!==1;$('studyNotes').hidden=i===0
 $('method').textContent=methods[i]
 document.body.classList.toggle('near',i!==0)
 for(const el of all('[data-pose]'))el.classList.toggle('on',+el.dataset.pose===i)
 dirty=true
}
$('lens').onchange=e=>focusItem(+e.target.value)
all('[data-pose]').forEach(o=>o.onclick=()=>focusItem(+o.dataset.pose))
all('[data-depth]').forEach(o=>o.onclick=()=>{record('d',+o.dataset.depth);sync()})
all('[data-tab]').forEach(o=>o.onclick=()=>{for(let x of all('[data-tab]')){x.classList.toggle('on',x===o);$(x.dataset.tab).hidden=x!==o}})
$('matrix').innerHTML='<span></span>'+outputs.map(t=>'<span>'+t+'</span>').join('')+triggers.map((t,i)=>'<button data-input="'+i+'">'+t+'</button>'+outputs.map((s,j)=>'<label title="'+t+' → '+s+'"><input type="checkbox" value="'+(i*6+j)+'" aria-label="'+t+' → '+s+'"></label>').join('')).join('')
all('[data-input]').forEach(o=>o.onclick=()=>act(+o.dataset.input))
let cells=all('#matrix input')
cells.forEach(o=>o.onchange=()=>{
 let routes=cells.filter(x=>x.checked).map(x=>+x.value)
 record('routes',routes);if(load(routes.length).blocked){silence();record('hit',[]);hint('四路太闹，已断开动力。');say('供电跌落，拦下联动。')}
 else if(o.checked)fire([+o.value%6]);sync()
})
$('objects').innerHTML=['灵凫','节气灯','宋锦','影戏','茶承'].map((t,i)=>'<button data-thing="'+i+'">'+t+'</button>').join('')
all('[data-thing]').forEach(o=>o.onclick=()=>interact(objKeys[+o.dataset.thing]))
const dims=[['横移',-400,400,1],['抬高',-150,350,1],['前后',-300,300,1],['切开多大',1,520,1],['边缘宽窄',.1,20,.1],['边缘起伏',0,15,.1],['边缘亮度',0,2,.01],['留多少线',0,1,.01]]
$('fx').innerHTML=dims.map(([n,l,h,p],i)=>'<label>'+n+'<output id="v'+i+'"></output><input id="f'+i+'" type="range" min="'+l+'" max="'+h+'" step="'+p+'"></label>').join('')
dims.forEach((_,i)=>$('f'+i).oninput=e=>{let fx=state().fx.slice();fx[i]=+e.target.value;record('fx',fx);changeMode('dissolve')})
function sync(){
 const s=state(),a=optics(s.d,s.t),b=load(s.routes.length),w=s.stage
 document.body.classList.toggle('world',!!w);document.body.classList.toggle('cut',mode==='dissolve'||mode==='xray')
 $('intro').querySelector('h1').textContent=w?'灯随暮色起':mode==='dissolve'?'剖开一束光':mode==='xray'?'古意与新作':'让光慢一点'
 $('intro').lastElementChild.textContent=w?'靠近，轻拂，点水。':'移开灯珠，看看光怎样在纸上铺匀。'
 $('task').textContent=w?'案上黄昏':'试一试光'
 $('zone').textContent=w?(s.dusk>.22?'灯已自明':'天光尚好'):({red:'亮斑刺眼',cyan:'匀而柔和',amber:'再远一点',deep:'更匀，也更暗'})[a.zone]
 $('daily').className='group '+a.zone
 $('dl').textContent=s.d.toFixed(1)+' mm';$('tl').textContent=Math.round(100*s.t)+' %';$('kl').textContent=s.dusk>.7?'暮蓝':s.dusk>.32?'斜阳':'日暖'
 $('depth').value=s.d;$('paper').value=s.t;$('dusk').value=s.dusk
 $('uniform').textContent='匀光 '+(a.uniform*100).toFixed(1)+'%'
 $('field').style.background='repeating-radial-gradient(circle at 6px, #fff3b8 0px,#fd4931 2px,#671f1b 7px,#fb5935 11px) left / 49% 100% no-repeat,linear-gradient(90deg, '+a.field.map((n,i)=>'rgba('+(a.zone==='red'?'255,74,40':a.zone==='cyan'?'83,234,212':'255,177,80')+','+(n/a.peak).toFixed(3)+')').join(',')+') right / 50% 100% no-repeat'
 cells.forEach(o=>o.checked=s.routes.includes(+o.value))
 $('warning').className=b.blocked?'bad':'';$('matrix').classList.toggle('over',b.blocked)
 $('warning').textContent=b.blocked?'已拦下 · 供电跌落，估计超过 42 dB(A)。请拆到三路以内。':'已接 '+b.n+' 路 · '+(b.n===3?'到这里刚好。':'点左侧动作试试。')
 $('play').textContent=playing?'Ⅱ':'▶';$('still').classList.toggle('on',still)
 $('caption').classList.toggle('on',subs)
 all('[data-mode]').forEach(o=>o.classList.toggle('on',o.dataset.mode===mode))
 all('[data-pose="3"]').forEach(o=>o.hidden=!!w)
 s.fx.forEach((n,i)=>{$('v'+i).textContent=n;$('f'+i).value=n})
 if(!w)$('profiler').textContent='模型推算　谷均比 '+a.uniform.toFixed(4)+'　亮斑对比 '+a.contrast.toFixed(4)+'　峰均比 '+a.glare.toFixed(3)+'　峰值 '+a.peak.toFixed(2)+' 相对单位　3.3 V → 5 V　拦截前 '+b.demandV.toFixed(3)+' V　'+b.amps.toFixed(3)+' A　'+b.db.toFixed(2)+' dB(A)　'+(ctx?.path||'')
 else $('profiler').textContent='天光设定 '+Math.round(3600-1400*s.dusk)+' K　纸灯 2200 K　灵凫阻尼比 0.78　触发半径 450 mm　'+(ctx?.path||'')
 dirty=true
}
function save(data,name){let link=document.createElement('a');link.href=URL.createObjectURL(data);link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)}
const json=(x,n)=>save(new Blob([JSON.stringify(x,null,2)],{type:'application/json'}),n+'.json')
$('saveP').onclick=()=>json({version:1,seed:strip(state()),mode},'preset')
$('saveR').onclick=()=>json({version:1,seed,mode,hz:HZ,events,tick},'replay')
$('read').onclick=()=>$('file').click()
$('file').onchange=async e=>{let f=e.target.files[0];if(!f)return;try{if(f.size>2e6)throw Error();read(JSON.parse(await f.text()),false)}catch{hint('请选本案保存的配方或回放。')}e.target.value=''}
function read(d,play){
 const chk=(k,v)=>{let ok=k==='routes'?Array.isArray(v)&&new Set(v).size===v.length&&v.every(i=>Number.isInteger(i)&&i>=0&&i<48):k==='fx'?Array.isArray(v)&&v.length===8&&v.every((x,i)=>Number.isFinite(x)&&x>=dims[i][1]&&x<=dims[i][2]):k==='hit'?Array.isArray(v)&&v.every(i=>Number.isInteger(i)&&i>=0&&i<6):k==='stage'?[0,1].includes(v):['d','t','dusk'].includes(k)&&Number.isFinite(v)&&v>=0&&v<=(k==='d'?14:1);if(!ok)throw Error('格式不符')}
 if(d.version!==1||!choices.includes(d.mode)||d.hz&&d.hz!==120)throw Error()
 for(let k of Object.keys(base))chk(k,d.seed[k])
 let p=-1;for(let [i,k,v] of d.events||[]){if(!Number.isInteger(i)||i<p||i<0||i>period)throw Error();chk(k,v);p=i}
 replay=!!d.events;seed=strip(d.seed);mode=d.mode;events=d.events||[];focusItem(0);seek(0);playing=play||!!d.events;sync()
}
$('demo').onclick=async()=>read(await (await fetch('./examples/replay.json')).json(),true)
let down=null,lastItem='',near=false,ghost=0
function mouse(e){let b=cv.getBoundingClientRect();return work.pick((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2)}
cv.onpointerdown=e=>{if(!work)return;cv.setPointerCapture(e.pointerId);down=[e.clientX,e.clientY,0];if(!enabled&&!audio&&!$('sound').dataset.off)startSound().catch(()=>{})}
cv.onpointerleave=()=>{lastItem='';near=false}
cv.onpointermove=e=>{
 if(!work||busy)return
 if(down){let dx=e.clientX-down[0],dy=e.clientY-down[1];down=[e.clientX,e.clientY,down[2]+Math.abs(dx)+Math.abs(dy)];work.aimBy(-dx*.005,dy*.005);dirty=true;return}
 if(performance.now()-ghost<28)return;ghost=performance.now()
 let {item,dist}=mouse(e),w=state().stage
 if(w&&dist<450&&!near)fire([0])
 near=dist<450
 if(item!==lastItem&&item==='silk'){if(w)interact(item);else act(1)}
 cv.style.cursor=item?'pointer':'grab';lastItem=item
}
cv.onpointerup=e=>{if(down&&down[2]<5)interact(mouse(e).item);down=null}
cv.onpointercancel=()=>down=null
cv.onwheel=e=>{e.preventDefault();work?.aimBy(0,0,e.deltaY*.001);dirty=true}
function resize(){
 if(!work||busy)return
 let w=view.clientWidth,h=view.clientHeight
 if(!w||!h)return
 ctx.renderer.setDrawingBufferSize(w,h,Math.min(2,Number($('quality').value)*Math.min(1.4,devicePixelRatio)))
 work.size();dirty=true
}
function gizmo(){
 const c=$('gizmo').getContext('2d');c.clearRect(0,0,192,192)
 let [y,p]=work.orientation()
 for(let [x,z,k,n] of [[Math.cos(y),Math.sin(y)*Math.sin(p),'#f8906e','X'],[0,-Math.cos(p),'#a9dc9e','Y'],[-Math.sin(y),Math.cos(y)*Math.sin(p),'#8bbce4','Z']]){
  c.strokeStyle=k;c.lineWidth=3;c.beginPath();c.moveTo(96,96);c.lineTo(96+x*70,96+z*70);c.stroke();c.fillStyle=k;c.beginPath();c.arc(96+x*70,96+z*70,15,0,6.29);c.fill();c.fillStyle='#211d18';c.font='bold 19px monospace';c.textAlign='center';c.fillText(n,96+x*70,103+z*70)
 }
}
function paint(){
 let s=state();if(!s.stage&&load(s.routes.length).blocked)s={...s,nod:0,light:0,glow:0,shadow:0,age:s.age.map(()=>1e4)};work.update(s,mode,still);work.draw();gizmo()
 $('seek').value=tick;$('time').textContent=(tick/HZ).toFixed(3)+' s'
 let i=ctx.renderer.info.render;counts.draws=i.drawCalls??i.calls;counts.triangles=i.triangles
 $('watch').textContent=(playing&&counts.fps!==null?counts.fps.toFixed(1)+' FPS   '+counts.ms.toFixed(1)+' ms':'— FPS   — ms')+'\n绘制 '+counts.draws+'   面数 '+counts.triangles.toLocaleString('en-US')
 dirty=false
}
function frame(t){
 if(!live)return
 af=requestAnimationFrame(frame)
 let dt=Math.max(0,t-mark);mark=t
 if(busy||document.hidden)return
 if(playing){
  carry+=Math.min(dt,250)*speed*HZ/1000;let step=Math.floor(carry);carry-=step
  if(tick>=period){if(!replay){seed=strip(state());events=[]}tick=0;silence();sync()}
  let previous=tick;tick=Math.min(period,tick+step)
  for(let [i,k,v] of events)if(i>previous&&i<=tick){if(k==='hit')listen(v);else sync()}
  if(dt>0){frames++;elapsed+=dt;if(elapsed>=600){counts.fps=frames*1000/elapsed;counts.ms=elapsed/frames;elapsed=frames=0}}
  dirty=true
 }
 if(dirty)paint()
}
async function capture(download=false){
 if(busy)return;busy=true
 try{
  ctx.renderer.setDrawingBufferSize(3840,2160,1);work.size();paint()
  let source=cv
  if(document.body.classList.contains('clean')){
   source=document.createElement('canvas');source.width=3840;source.height=2160
   let g=source.getContext('2d');g.drawImage(cv,0,0)
   g.fillStyle='#f6dfb6e8';g.font='44.16px "Noto Serif CJK SC",serif';g.letterSpacing='7px'
   g.shadowColor='#1e0b06';g.shadowBlur=6;g.shadowOffsetY=2
   g.fillText($('motto').textContent,154,2043)
  }
  let data=await new Promise(resolve=>source.toBlob(resolve,'image/png'))
  if(download)save(data,mode+'.png')
  return data
 }finally{busy=false;resize();mark=performance.now()}
}
$('snap').onclick=()=>capture(true)
window.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||e.repeat)return
 if(e.key.toLowerCase()==='h')$('hide').click()
 if(e.key.toLowerCase()==='c')$('caption').click()
 if(e.shiftKey&&e.key.toLowerCase()==='p'){e.preventDefault();capture(true)}
 if(e.key==='Escape'&&document.body.classList.contains('clean'))$('hide').click()
})
async function cycles(n){
 busy=true;playing=false
 let rows=[],r=ctx.renderer
 const memory=()=>({geometries:r.info.memory.geometries,textures:r.info.memory.textures,sources:sources.size,audioContexts:audio?1:0})
 try{
  work.dispose();await stopSound()
  for(let i=0;i<n;i++){
   work=await mount(ctx,src());work.size();mode='xray';paint();mode='game';paint()
   await startSound();listen([2]);let before=memory()
   work.dispose();await stopSound()
   rows.push({before,after:memory()})
  }
  work=await mount(ctx,src());return rows
 }finally{busy=false;resize();sync()}
}
async function init(){
 let target=({webgpu:'webgpu','webgpu-tsl':'webgpu',tsl:'tsl','webgl2-tsl':'tsl'})[q.get('renderer')]||'glsl'
 $('backend').value=target
 ctx=await backend(cv,target)
 work=await mount(ctx,src());say(ctx.path+' · '+work.asset)
 focusItem(lenses.indexOf(q.get('pose')))
 new ResizeObserver(resize).observe(view);resize();sync();paint()
 $('loader').hidden=true;mark=performance.now();af=requestAnimationFrame(frame)
 window.chamber={focus:key=>{focusItem(lenses.indexOf(key));paint()},seek:i=>{seek(i);paint()},mode:m=>{changeMode(m);paint()},state,sync,cycles,read,bounds:()=>work.bounds(),fire,listen,startSound,goWorld,counts,point:key=>work.point(key).toArray(),camera:()=>work.shots(),path:ctx.path,asset:work.asset,heard:()=>heard,probe:()=>({optics:optics(state().d,state().t),power:load(state().routes.length)}),snap:capture}
}
window.addEventListener('pagehide',e=>{if(e.persisted)return;live=false;cancelMic();cancelAnimationFrame(af);work?.dispose();ctx?.renderer.dispose();stopSound()})
init().catch(e=>{console.error(e);$('loader').textContent='未能布案 · '+e.message})
