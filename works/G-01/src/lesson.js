import {Vector3} from 'three';
import {$,all,button,press,icon,toast} from '../../../shared/ui.js';
import {MIRRORS} from './layout.js';
import {CourtAudio} from './audio.js';

const fix=(x,n=1)=>Number.isFinite(x)?x.toFixed(n):'—';
const deg=180/Math.PI;
const name=['','越障','折光','余烬','潜行','节律'];
const actions=['','跳跃','换镜','落袋','轻步','共鸣'];
const objective=['','向右连跨三道断口','拖动铜镜，或用 Q / E 微调','拾取余烬，返回石槽落袋','躲在柱后，潜至拱门','金环合拍时按空格，连中四次'];
const put=(id,t)=>{const el=$(id);if(el.textContent!==t)el.textContent=t};
const signed=n=>Number.isFinite(n)?(n>0?'+':'')+fix(n)+' ms':'—';
const clamp=n=>Math.max(0,Math.min(1,n));

function indicators(s,k){
 switch(s.law){
  case 1:return ['宽容余量',fix(s.coyoteLeft)+' ms','已越 '+s.progress+' / 3　'+(s.grounded?'站稳':(s.vy>0?'上升':'下落')+'　'+fix(s.vy,2)+' m/s')+'　预输入 '+fix(s.bufferLeft,0)+' ms',
    k.coyoteMs>0?s.coyoteLeft/k.coyoteMs:0];
  case 2:return ['石门升程',fix(100*s.gate,0)+'%','铜镜 0'+(s.selected+1)+'　偏航 '+fix(s.angles[s.selected])+'°　'+(s.optics.focused?'合焦':'未合焦'),s.gate];
  case 3:return ['已落袋',String(s.bank),'携带 '+s.carried+'　×'+fix(s.multiplier)+'　'+(s.carried?'剩余 '+fix(s.remaining)+' s':'可拾取余烬'),s.carried?s.remaining/12:0];
  case 4:return ['暴露时间',fix(s.exposure,0)+' ms',(s.sneak?'轻步':'行走')+'　警戒 '+fix(100*s.alarm,0)+'%　'+(s.guards.some(g=>g.detected)?'被看见':'视野外'),s.alarm];
  case 5:return ['落点偏差',signed(s.offsetMs),'连中 '+s.combo+'　命中 '+(s.judged?fix(s.rate*100,0)+'%':'—')+'　相位 '+signed(s.deltaMs),1-Math.abs(s.deltaMs)*k.rhythmBpm/30000]
 }
}
function graph(c,line){
 const ctx=c.getContext('2d'),dpr=devicePixelRatio,w=c.width/dpr,h=c.height/dpr;
 const s=line.s,k=line.values,t=line.samples,range=Math.max(4,...t.map(p=>Math.abs(p[1])*deg)),speed=Math.max(.3,...t.map(p=>Math.abs(p[2])));
 const amber='#e7b879',jade='#8fddca';
 ctx.setTransform(dpr,0,0,dpr,0,0);
 const text=(str,x,y)=>{ctx.font='11px monospace';ctx.fillStyle='#c8cacf';ctx.fillText(str,x,y)};
 function path(color,pts,weight=1.4){
  ctx.beginPath();ctx.lineWidth=weight;ctx.strokeStyle=color;
  for(const [x,y] of pts)ctx.lineTo(x,y);
  ctx.stroke()
 }
 const L=.43*w,R=.75*w,T=22,B=h-6,H=B-T,Y=(B+T)/2;
 const X=tick=>L-8-(s.tick-tick)*(L-12)/720;
 for(let a=0;a<5;a++){
  const y=T+H*a/4;
  path('#3c3e43',[[3,y],[R-12,y]],1)
 }
 for(const x of [3,L-8,L+5,(L+R-6)/2,R-12])path('#484b50',[[x,T],[x,B]],1);
 text('θ(t)  ±'+fix(range)+'°',4,13);
 text(w<520?'θ / ω':'相空间  θ / dθ',L+5,13);
 path(amber,t.filter(p=>p[0]>=s.tick-720).map(p=>[X(p[0]),Y-.48*H*deg*p[1]/range]));
 const phase=t.map(p=>[(L+R-7)/2+(R-L-17)*.48*p[1]*deg/range,Y-.48*H*p[2]/speed]);
 path(jade,phase);
 const tip=phase.at(-1);
 if(tip){ctx.fillStyle=amber;ctx.beginPath();ctx.arc(...tip,3,0,2*Math.PI);ctx.fill()}
 let title,value,frac,band=0;
 switch(s.law){
   case 1:title='宽容余量';value=fix(s.coyoteLeft)+' ms';frac=s.coyoteLeft/Math.max(1,k.coyoteMs);break;
   case 2:title='石门升程';value=fix(100*s.gate)+'%';frac=s.gate;break;
   case 3:title='落袋倒计时';value=s.carried?fix(s.remaining)+' s':'—';frac=s.carried?s.remaining/12:0;break;
   case 4:title='连续暴露';value=fix(s.exposure,0)+' ms';frac=s.exposure/350;break;
   case 5:title='节拍相位';value=signed(s.deltaMs);frac=.5+s.deltaMs*k.rhythmBpm/60000;band=130*k.rhythmBpm/60000;break
 }
 text(title,R+5,13);
 const left=R+5,len=w-left-7;
 ctx.fillStyle='#393e44';ctx.fillRect(left,Y-6,len,9);
 ctx.fillStyle=jade;
 if(band)ctx.fillRect(left+len*(.5-band),Y-6,len*2*band,9);else ctx.fillRect(left,Y-6,len*clamp(frac),9);
 ctx.fillStyle=amber;ctx.fillRect(left+len*clamp(frac)-1,Y-10,2,18);
 text(value,left,Math.min(Y+21,h-1));
 put('measure','θ '+fix(s.theta*deg,2)+'°　ω '+fix(s.omega,3)+' rad/s　ζ '+fix(k.lanternZeta,2)+'　'+fix(k.lanternFn)+' Hz　'+(s.law===5?'判定窗 ±130 ms':'步长 1/120 s'))
}

function soundPanel(engine,signal){
 const host=engine.scene.audio,sound=new CourtAudio(host,signal);
 const enable=async on=>{
  await host.enable(on);
  if(signal.aborted)return;
  press($('audio'),on);icon($('audio'),on?'sound':'muted');
  toast(on?'石苑声场已开，播放时可听':'已静音')
 };
 $('audio').addEventListener('click',e=>{
   e.stopImmediatePropagation();enable(!host.enabled).catch(err=>toast(err.message))
 },{signal,capture:true});
 const box=$('sounds');box.replaceChildren();
 for(const [i,title] of ['微风','砂岩','铜镜','戒备','编磬'].entries()){
   const b=button(title,()=>{
    if(!host.enabled)enable(true).catch(err=>toast(err.message));
    else sound.layer(i,!sound.on[i]);
    press(b,sound.on[i])
   });
   press(b,true);box.append(b)
 }
 return sound
}
export function lesson(engine,defs){
 const {scene,state,tape,clock,controller:{signal}}=engine;
 const {model:{fx},canvas,view}=scene;
 const audio=soundPanel(engine,signal);
 const mode=value=>engine.applyInput({type:'mode',value});
 const bind=(id,fn)=>$(id).addEventListener('click',fn,{signal});
 const keys=new Set(),pads=all('[data-move]');
 let dx=0,dz=0,drag=null,playingDemo=false;
 function enter(){
   if(playingDemo){
    playingDemo=false;
    if(clock.running)engine.applyInput({type:'play'})
   }
 }
 function move(){
   const x=Number(keys.has('d'))-Number(keys.has('a')),z=Number(keys.has('s'))-Number(keys.has('w'));
   if(x===dx&&z===dz)return;
   const l=Math.hypot(x,z)||1;
   dx=x;dz=z;
   tape.input('move',[x/l,z/l]);
   for(const b of pads)press(b,keys.has(b.dataset.move))
 }
 function clear(){keys.clear();drag=null;move()}
 function dock(){if(innerWidth<=810&&!document.body.classList.contains('nodock'))$('dockToggle').click()}
 function focus(id){
  mode(id==='court'&&tape.s.camera===1?'game':'scene');
  fx.lens.align(id);dock()
 }
 function law(n){
  clear();enter();tape.input('law',n);mode('game');dock()
 }
 function camera(n){
  enter();tape.input('camera',n);
  if(state.mode!=='game')mode('game');
  dock()
 }
 function syncMirror(previous){
   if(tape.values.mirrorAngle!==previous){
    const pose=view.snapshot();
    mode(state.mode);view.restore(pose)
   }
 }
 function adjust(key,value){
   enter();
   const old=tape.values.mirrorAngle;
   tape.input(key,value);syncMirror(old)
 }
 function turn(dir){
  adjust('turn',dir);
  if(tape.s.law!==2&&state.mode!=='game')mode('game')
 }
 function action(){enter();tape.input('action',1)}
 function demo(n=tape.s.law){
  clear();engine.applyInput({type:'pause'});
  tape.demo(n);
  playingDemo=true;
  state.xray=false;state.plane=false;state.channel='pbr';
  mode('game');$('rewind').click();dock();
  engine.log('info',name[n]+'演练 · 恢复定稿参数 · '+tape.tape.end+' 步。时间轴可回放或导出。');
  toast(name[n]+'演练 · 已恢复定稿参数')
 }
 function freeze(){
  clear();playingDemo=false;engine.applyInput({type:'pause'});scene.audio.silence();
  tape.capture();state.xray=true;state.channel='pbr';state.plane=false;focus('edge');
  clock.reset();engine.log('info','第 '+tape.s.tick+' 步 · 离崖 '+fix(tape.s.elapsedMs,2)+' ms · 已暂停');
  toast('越障定格 · 已恢复定稿参数')
 }
 for(const b of all('[data-cam]'))b.onclick=()=>focus(b.dataset.cam);
 for(const b of all('[data-law]'))b.onclick=()=>law(+b.dataset.law);
 for(const b of all('[data-distance]'))b.onclick=()=>camera(+b.dataset.distance);
 bind('demo',()=>demo());bind('freeze',freeze);
 bind('minus',()=>turn(-1));bind('plus',()=>turn(1));
 $('strike').addEventListener('click',e=>{e.stopImmediatePropagation();action()},{signal,capture:true});
 for(const id of ['pause','play','reset','seek','rewind','recipe','loadReplay']){
   $(id).addEventListener(id==='seek'?'input':id==='recipe'?'change':'click',()=>{
      clear();
      if(id!=='rewind')playingDemo=false
   },{signal,capture:true})
 }
 for(const b of pads){
   const k=b.dataset.move,release=()=>{keys.delete(k);move()};
   b.onpointerdown=e=>{enter();e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(k);move()};
   b.onlostpointercapture=release;b.onpointerup=release;b.onpointercancel=release
 }
 const editable=el=>el?.matches?.('input,select,textarea,[contenteditable]');
 window.addEventListener('keydown',e=>{
   if(e.altKey||e.ctrlKey||e.metaKey||editable(e.target))return;
   if(e.target!==document.body&&!$('viewport').contains(e.target)&&!e.target?.closest?.('button'))return;
   const k=e.key.toLowerCase();
   if(!['w','a','s','d',' ','q','e','1','2','3','4','5','x'].includes(k))return;
   e.preventDefault();e.stopImmediatePropagation();
   if(e.repeat&&!(tape.s.law===2&&(k==='q'||k==='e')))return;
   if(k==='x')$('xray').click();
   else if(k===' ')action();
   else if(k==='q'||k==='e')turn(k==='q'?-1:1);
   else if(+k)law(+k);
   else{enter();keys.add(k);move()}
 },{signal,capture:true});
 window.addEventListener('keyup',e=>{if(keys.delete(e.key.toLowerCase()))move()},{signal});
 window.addEventListener('blur',clear,{signal});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()},{signal});

 // Pick a physical mirror by the projected position and diameter of its disc.
 canvas.addEventListener('pointerdown',e=>{
   if(tape.s.law!==2||state.mode!=='game'||e.button!==0)return;
   const rect=canvas.getBoundingClientRect(),cam=view.camera;
   let best=Infinity,index=-1;
   for(const [j,p] of MIRRORS.entries()){
    const centre=new Vector3(...p),screen=centre.clone().project(cam);
    if(Math.abs(screen.z)>1)continue;
    const r=centre.add(new Vector3(.6,0,0).applyQuaternion(cam.quaternion)).project(cam);
    const dist=Math.hypot(e.clientX-rect.left-(1+screen.x)*rect.width/2,e.clientY-rect.top-(1-screen.y)*rect.height/2);
    if(dist<Math.max(20,Math.abs(r.x-screen.x)*rect.width/2)&&dist<best){best=dist;index=j}
   }
   if(index<0)return;
   e.stopImmediatePropagation();e.preventDefault();
   if(e.isTrusted)canvas.setPointerCapture(e.pointerId);
   adjust('select',index);
   drag={index,from:e.clientX,angle:tape.s.angles[index],id:e.pointerId}
 },{signal,capture:true});
 canvas.addEventListener('pointermove',e=>{
   if(drag?.id!==e.pointerId)return;
   e.stopImmediatePropagation();
   const value=Math.max(-90,Math.min(90,Math.round(drag.angle+(e.clientX-drag.from)/2)));
   if(tape.s.angles[drag.index]!==value)adjust('mirror',[drag.index,value])
 },{signal,capture:true});
 function release(e){if(drag?.id===e.pointerId){drag=null;e.stopImmediatePropagation()}}
 for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,release,{signal,capture:true});
 engine.profiler=c=>graph(c,tape);
 const paint=engine.stats.paint.bind(engine.stats);
 engine.stats.paint=(now,interval,stat,line,external)=>{
   paint(now,interval,stat,line,external);
   const {s,values:k}=tape;
   if(!s.law)return;
   audio.update(tape,clock.running);
   if(!clock.running&&playingDemo&&s.tick===tape.tape.end)playingDemo=false;
   document.body.classList.toggle('study',state.xray);document.body.classList.toggle('scan',state.mode==='dissolve');
   const [title,judge,detail,p]=indicators(s,k);
   put('current','0'+s.law+' '+name[s.law]);put('angle',fix(s.theta*deg,2)+'°');
   put('criterion',title);put('judge',judge);put('detail',detail);
   $('readings').querySelector('i').style.transform='scaleX('+clamp(p)+')';
   put('status',s.won?'已达成':(playingDemo?'演练 · ':'')+(clock.running?'运行中':'已暂停'));
   put('goalMode','0'+s.law+'　'+name[s.law]);
   put('objective',s.won?'已达成 · 可按 1–5 切换机关':objective[s.law]);
   put('act',s.law===4&&s.sneak?'快行':actions[s.law]);
   $('minus').querySelector('span').textContent=s.law===2?'左转':'近';
   $('plus').querySelector('span').textContent=s.law===2?'右转':'远';
   put('hitCount',name[s.law]+'　'+judge);
   for(const b of all('[data-law]'))press(b,+b.dataset.law===s.law);
   for(const b of all('[data-distance]')){
    const d=+b.dataset.distance;
    press(b,d===s.camera&&state.mode==='game');
    const text=['近景','基准','俯瞰'][d]+(s.law===3?' '+['1.6','1.0','0.7'][d]+'×':'');
    if(b.textContent!==text)b.textContent=text
   }
 };
 signal.addEventListener('abort',()=>{keys.clear();tape.cache?.clear();drag=null},{once:true});
 engine.lesson={law,turn,camera,action,focus,demo,freeze,audio}
}
