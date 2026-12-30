import {setup} from './stage.mjs'
import {pages,ease,clamp,rad,pi} from './model.mjs'
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],canvas=$('#desk')
let s=window.s={n:0,p:0,mode:0,deg:180,layers:[true,true,true,true],fault:false,zoom:1},render,pts,drag,token=0,pending,ac,last=0,snd=true
function voice(kind){
 if(!snd||!window.AudioContext)return
 ac??=new AudioContext();ac.resume()
 let t=ac.currentTime
 if(kind==='cup'){
 for(let [hz,g] of [[1520,.045],[2373,.021],[3500,.01]]){
 let q=ac.createOscillator(),v=ac.createGain();v.gain.setValueAtTime(g,t);v.gain.exponentialRampToValueAtTime(.0001,t+.26)
 q.frequency.value=hz;q.connect(v).connect(ac.destination);q.start(t);q.stop(t+.3)}
 }else{
 if(performance.now()-last<75)return;last=performance.now()
 let len=kind==='paper'?.32:.127,buf=ac.createBuffer(1,len*ac.sampleRate,ac.sampleRate),d=buf.getChannelData(0)
 for(let i=0;i<d.length;i++)d[i]=(Math.random()-.5)*Math.sin(i/d.length*pi)**1.5*(.19+.13*Math.cos(i*.005))
 let q=ac.createBufferSource(),f=ac.createBiquadFilter();q.buffer=buf;f.type='bandpass';f.frequency.value=kind==='paper'?1250:2800;f.frequency.linearRampToValueAtTime(500,t+len);q.connect(f).connect(ac.destination);q.start(t)}
}
let tags=['画　插画','切　刀线','折　压痕','粘　胶位'].map((k,i)=>{let e=document.createElement('div');e.textContent=k;e.className='tag paper';e.style.color=['#b14921','#322d26','#205887','#a33a11'][i];$('#labels').append(e);return e})
import {duration,frame,noises} from './tour.mjs'
const dishes=[
 ['老火鸡汤','上菜次序 · 绘本编排','一揭锅盖，汤先上桌。三缕白纸卷起，让纸上的热气也有了方向。'],
 ['清蒸鱼','民俗线索 · 绘本改编','原文提到红鲤鱼的好口彩。这里改画成清蒸鱼，长盘顺着桌边滑出。'],
 ['青菜','色彩练习 · 绘本编排','看这一点嫩绿，怎样把红桌面和青花瓷盘隔开。'],
 ['红烧肉','家宴记录 · 口味线索','郭平德写到，百岁岳母爱吃炖软的红烧肉。绘本把这道菜留在读者跟前。'],
 ['笼中蒸点','形状练习 · 绘本编排','一只圆笼，几颗小包子。看三种大小的圆怎样在桌面上重复。'],
 ['白灼虾','色彩练习 · 绘本编排','柿橘色虾壳围成一朵花，用盘沿的蓝把它和桌面的暖色分开。'],
 ['切片鸭','方向练习 · 绘本编排','把长条切片排成扇面。纸轮转动时，目光会顺着它落向谁？'],
 ['红枣糕','收尾一味 · 绘本编排','用红枣一点一点收住画面。你家最后上桌的是哪一道？']
]
const cameras=[
 {yaw:5,tilt:36,lookY:24,lookZ:-5,zoom:1},
 {yaw:-16,tilt:31,lookY:32,lookZ:1,zoom:1.43},
 {yaw:0,tilt:60,lookY:22,lookZ:8,zoom:1.38}
]
let camera=0,running=false,chosen=-1
Object.assign(s,cameras[0])
function lens(i,smooth=true){
 if(s.mode===2){s.mode=0}
 camera=i
 document.body.classList.toggle('nearby',!!i)
 $('#cam').textContent=['席间近看','俯看桌心','回到全景'][i]
 let z=cameras[i],old={...s}
 if(!smooth){Object.assign(s,z);return}
 animate(690,f=>{for(let k of Object.keys(z))s[k]=old[k]+ease(f)*(z[k]-old[k])})
}
function choose(i){
 let card=$('#legend')
 chosen=i;card.hidden=i<0
 if(i<0)return
 let [title,kind,story]=dishes[i]
 for(let [sel,t] of [['small',kind],['h2',title],['p',story]])card.querySelector(sel).textContent=t
 voice('cup')
}
$('#legend button').onclick=()=>choose(-1)
function halt(){
 if(!running)return
 running=false;token++;s.pulse=0;document.body.classList.remove('film');lens(0,false);paint()
}
function play(){
 if(running){halt();return}
 running=true;document.body.classList.add('film');choose(-1);let last=-1
 voice('paper')
 animate(duration*1000,f=>{
 let t=duration*f
 Object.assign(s,frame(t))
 $('#story').textContent=['壹　空桌与入座','贰　半席与上菜','叁　满席开席'][s.n]
 for(let [when,k] of noises)if(when>last&&when<=t&&t-when<.3)voice(k==='cup'||k==='tap'?'cup':k==='leaf'?'paper':'rub')
 last=t
 },halt)
}
$('#tour').onclick=play;$('#return').onclick=halt
$('#cam').onclick=()=>{choose(-1);lens((camera+1)%3)}
canvas.addEventListener('contextmenu',e=>e.preventDefault())

function paint(){
 if(!render)return
 if(!running){s.clock=performance.now()/1000;s.pulse=0}
 pts=window.points=render()
 let {n,p,mode,deg}=s,split=mode===2
 $('#index').textContent='第'+['一','二','三'][n]+'跨页　 /　'+['弹起','抽拉','旋转'][n]
 $('#title').textContent=pages[n];$('#caption').textContent=split?'X 切换样张 · 同角度对照':deg<165?'拖动书页，观察折脊':p>.98?['人到齐了，翻页吧','点菜盘，读一味','点菜盘，读一味'][n]:['向右拉动红纸签','从桌沿慢慢抽出','顺时针拨动圆桌'][n]
 $('#prev').disabled=!n;$('#next').disabled=n===2
 $('#angle').value=deg;$('#degrees').textContent=Math.round(deg)+'°';$('#close').textContent=deg>90?'合书':'翻开'
 $('#action').textContent=deg<165?'翻开书页':p>.99?'复位 ↶':['拉一拉 →','上菜 →','拨一拨 ↻'][n]
 $('#action').hidden=split;$('#layerbox').hidden=!split
 $('#layerbox small').textContent=s.fault?'错位会切掉右侧出血以外的图案。取消勾选复位。':'同心展开示意 · 刀模见下载'
 for(let [id,idx] of [['#chap',n],['#samples',mode]])all(id+' button').forEach((b,i)=>{b.classList.toggle('on',i===idx);b.setAttribute('aria-pressed',i===idx)})
 tags.forEach((e,i)=>{e.hidden=!split||!s.layers[i]||deg<120;e.style.left=pts.layers[i][0]+'px';e.style.top=pts.layers[i][1]+'px'})
 return pts
}
function queue(){if(!pending)pending=requestAnimationFrame(()=>{pending=null;paint()})}
function animate(ms,update,end){
 const id=++token;let t0=performance.now()
 function tick(t){if(token!==id)return;let f=clamp((t-t0)/ms);update(f);paint();if(f<1)requestAnimationFrame(tick);else if(end)end()}
 requestAnimationFrame(tick)
}
function angle(a){choose(-1);lens(0,false);voice('paper');let old=s.deg;animate(670,x=>s.deg=old+(a-old)*ease(x))}
function page(n){
 choose(-1);lens(0,false);
 n=Math.min(2,Math.max(0,n));if(s.n===n){angle(180);return}
 voice('paper');let d=s.deg,changed=false
 animate(1220,x=>{if(x>=.48&&!changed){s.n=n;s.p=0;changed=true;voice('paper')}s.deg=x<.48?d*(1-ease(x/.48)):180*ease((x-.48)/.52)})
}
function perform(){
 choose(-1);
 if(s.deg<165){angle(180);return}
 let v=s.p,f=v>.99?0:1;voice('rub')
 let step=-1;animate([1540,1640,1810][s.n],x=>{s.p=v+(f-v)*ease(x);let k=Math.floor(s.p*(s.n===1?3:5));if(k>step&&x>.15){voice('cup');step=k}else if(x<.83)voice('rub')},()=>{if(f)voice('cup')})
}
function sample(i){if(i===2||s.mode===2)lens(0,false);choose(-1);s.mode=i;paint()}
$('#action').onclick=perform
$('#close').onclick=()=>angle(s.deg>90?0:180)
$('#prev').onclick=()=>page(s.n-1);$('#next').onclick=()=>page(s.n+1)
$('#angle').oninput=e=>{token++;choose(-1);lens(0,false);s.deg=+e.target.value;voice('paper');queue()}
all('#chap button').forEach((b,i)=>b.onclick=()=>page(i))
all('#samples button').forEach((b,i)=>b.onclick=()=>sample(i))
all('#layerbox input').forEach((b,i)=>b.onchange=()=>{if(i<4)s.layers[i]=b.checked;else s.fault=b.checked;paint()})
$('#sound').onclick=e=>{snd=!snd;e.target.textContent=snd?'纸声开':'已静音';e.target.setAttribute('aria-pressed',snd);if(snd)voice('paper')}
const dialAngle=(e,r)=>Math.atan2((e.clientY-r[1])*1.45,e.clientX-r[0])
canvas.onpointerdown=e=>{
 if(!pts)return
 if(running){halt();return}
 token++;canvas.setPointerCapture(e.pointerId)
 let x=e.clientX,y=e.clientY,scale=Math.min(innerWidth/408,innerHeight/284)*s.zoom
 const near=(p,r)=>Math.hypot(x-p[0],y-p[1])<=Math.max(28,scale*r)
 let kind=s.mode!==2&&s.deg>=160&&(near(pts.pull,27)||(s.n===2&&near(pts.dial,72)))?(s.n===2?'wheel':'pull'):'sheet'
 let dish=s.n&&s.p>.96&&s.deg>168&&s.mode===0?pts.dishes.slice(0,s.n===1?3:8).findIndex(q=>near(q,15)):-1
 if(e.button===2||e.shiftKey)kind='orbit'
 if(chosen>=0)choose(-1)
 drag={kind,dish,x,y,yaw:s.yaw,tilt:s.tilt,scale,deg:s.deg,p:s.p,rot:dialAngle(e,pts.dial),dist:0,right:x>=innerWidth/2};voice(kind==='sheet'?'paper':'rub')
}
canvas.onpointermove=e=>{
 if(!drag)return
 let d=drag,dx=(e.clientX-d.x)/d.scale,dy=(e.clientY-d.y)/d.scale;d.dist=Math.max(d.dist,Math.hypot(dx,dy))
 if(d.kind==='orbit'){s.yaw=Math.max(-39,Math.min(39,d.yaw+dx*.25));s.tilt=Math.max(22,Math.min(70,d.tilt-dy*.21));queue();return}
 if(d.kind==='pull')s.p=clamp(d.p+dx/36)
 else if(d.kind==='wheel'){let a=dialAngle(e,pts.dial)-d.rot;s.p=clamp(d.p+(Math.abs(d.x-pts.pull[0])<25*d.scale?(dx+dy)/36:Math.atan2(Math.sin(a),Math.cos(a))/(pi/2)))}
 else s.deg=180*clamp((d.deg+(d.deg<70?Math.abs(dx):Math.min(0,dx*(d.right?1:-1)))*1.35)/180)
 voice(d.kind==='sheet'?'paper':'rub');queue()
}
canvas.onpointerup=e=>{
 if(!drag)return;let d=drag;drag=null
 if(d.kind==='orbit')return
 if(d.dish>=0&&d.dist<2.5){s.deg=d.deg;s.p=d.p;choose(d.dish);paint();return}
 if(d.kind!=='sheet'){if(d.dist<1.8)perform();else if(s.p>.93)voice('cup');return}
 if(d.deg<70){angle(180);return}
 if(d.dist<2&&Math.abs(d.x-innerWidth/2)<innerWidth*.19)return
 if(d.dist<2||s.deg<126){let n=s.n+(d.right?1:-1);if(n>=0&&n<=2)page(n);else angle(s.deg<67?0:180)}else angle(180)
}
canvas.onpointercancel=()=>drag=null
canvas.onwheel=e=>{e.preventDefault();s.zoom=Math.max(.78,Math.min(1.75,s.zoom*Math.exp(-e.deltaY/1280)));queue()}
canvas.ondblclick=()=>{if(!running){lens(0,false);paint()}}
let journal=$('#journal')
function diary(){halt();journal.open?journal.close():journal.showModal()}
$('#diary').onclick=$('#exit').onclick=diary
addEventListener('message',e=>{if(e.origin===location.origin&&e.data==='close-notes')journal.close()})
addEventListener('keydown',e=>{
 if(e.key==='Tab'&&!e.shiftKey){e.preventDefault();diary();return}
 if(journal.open)return
 if(e.key==='Escape'){halt();choose(-1);document.body.classList.remove('zoomview');lens(0,false);paint();return}
 if(running)return
 if(e.key.toLowerCase()==='v')$('#cam').click()
 if(e.key.toLowerCase()==='t')play()
 if(e.key.toLowerCase()==='h')document.body.classList.toggle('zoomview')
 if(e.key.toLowerCase()==='x')sample((s.mode+1)%3)
 if(e.target.type==='range')return
 if(e.key==='ArrowLeft')page(s.n-1)
 if(e.key==='ArrowRight')page(s.n+1)
 if(e.code==='Space'&&e.target===document.body){e.preventDefault();perform()}
})
addEventListener('resize',queue)
try{
 render=await setup(canvas,s);paint();$('#loading').hidden=true;window.paint=paint;window.ready=true
}catch(e){$('#loading').innerHTML='请用支持 WebGL 2 的浏览器打开。<br><a href="../../labs/paper-fold/">先做白样实验 ↗</a>';console.error(e)}
