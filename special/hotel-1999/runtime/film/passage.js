import {traverse} from './traverse.mjs'
let dx0=0,dy0=0
import {Passage,angle,clamp} from './threshold.mjs'
import {theatre} from './theatre.js'
import {portals} from './portal.js'

import {floors,rooms} from './block.mjs'
import {desc} from './journey.mjs'
import {sound} from './portal-sound.js'
const $=s=>document.getElementById(s),can=$('world'),guide=$('guide'),query=new URLSearchParams(location.search)
const label=i=>rooms[i]+'　'+desc[i],keyset=new Set(),keys=k=>Number(keyset.has(k)),pad={x:0,z:0}
document.title='Les Passages · 千禧旅馆 1999'
let p=new Passage,view,master,prepared,quiet=true,tap=null,record=null,elapsed=0,prev=0,raf=0,done=false
let standing=query.has('still'),wakeAt=performance.now(),messageAt=0,held=false,seen='',dirty=true,clean=false,limit=query.has('low')?720:1920,bad=0,good=0
function wake(){wakeAt=performance.now();document.body.classList.remove('idle')}
function flash(t,d=2250){$('caption').textContent=t;$('caption').style.opacity=1;messageAt=performance.now()+d}
function soundOn(on=true){
  quiet=!on
  if(on&&!prepared)prepared=sound().then(a=>{
     if(done){a.dispose();return}
     master=a;if(record){prev=performance.now();a.align()}a.mute(quiet);a.c.resume();a.tick(p.state())
  }).catch(()=>{quiet=true;prepared=null;flash('声音未能加载，请再次按 C')})
  if(master){master.mute(quiet);if(on)master.c.resume()}
  $('audio').setAttribute('aria-pressed',String(!quiet))
  $('soundtxt').textContent=quiet?'启声':'有声'
}
const cue=k=>master?.cue(k)
const unlock=()=>{if(!prepared)soundOn();else if(!quiet&&master)master.c.resume()}
function tour(){
  if(record){interrupt();return}
  unlock();wake();release();dx0=dy0=0
  record=traverse(p);prev=performance.now();dirty=true
}
function interrupt(){if(record){p.auto=false;p.coast=0;p.turn=null}record=null;wake();dirty=true}
function choose(n){
 interrupt();unlock();p.goTo(n)
}
function walk(){
 interrupt();unlock();if(p.aim)drop();else if(p.auto){p.auto=false;p.coast=0}else p.startWalk()
}
function reverse(){interrupt();unlock();p.auto=p.aim=false;p.coast=0;p.turn=angle(p.yaw+Math.PI)}
function reset(){interrupt();p=new Passage();p.cue=cue;master?.align();keyset.clear();flash('地下爵士吧　·　门后是海')}
function drop(k,direction,tilt){
 if(!p.cast(k,direction,tilt))flash('换一处空地，或先退后两步。')
 else {cue('rail');$('caption').style.opacity=0}
}
function aim(){
 interrupt();unlock();if(p.flight)return
 p.turn=null;p.auto=false;p.coast=0
 if(p.aim){drop();return}
 p.aim=true;flash((p.active?'乙门':'甲门')+'　·　瞄准空地，点按掷出',2800)
}
function clip(){document.querySelector('nav a').click()}
function size(x){
 p.wanted=clamp(p.wanted+x,.74,1.27);flash('光圈　'+Math.round(p.wanted*100)+'%',920)
}
function full(){if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen?.().catch(()=>flash('当前窗口不支持全屏'))}
function help(){if(guide.open){guide.close();return}interrupt();tap=null;keyset.clear();guide.showModal()}
$('audio').onclick=()=>soundOn(quiet)
$('enter').onclick=walk;$('reset').onclick=reset;$('reverse').onclick=reverse;$('cast').onclick=aim
$('reel').onclick=tour;$('help').onclick=help;$('closeGuide').onclick=help;$('full').onclick=full
guide.onclose=()=>{wake();prev=performance.now()}
let notes=[6,5,4,3,2,0,1].map(i=>{
 const b=document.createElement('button')
 b.textContent=i===1?'SS':floors[i];b.setAttribute('aria-label',label(i))
 b.onclick=()=>choose(i);$('stops').appendChild(b);return [b,i]
})
p.cue=cue
function ui(){
 const now=performance.now(),a=p.i,b=p.there.i
 const sig=[a,b,p.aim,p.auto,p.crosses,p.t-p.arrival<5,!!record].join()
 if(sig!==seen){
  $('floor').textContent=label(a);$('there').textContent=label(b)
  $('enter').firstElementChild.textContent=p.aim?'掷出光球':p.auto?'停下':p.crosses&&p.t-p.arrival<5&&p.here.age>p.t-p.arrival?'穿回门内':'走进门内'
  $('cast').firstChild.textContent=p.aim?'掷出 ':'掷门 '
  $('reel').textContent=record?'Ⅱ　接管':'▷　连穿七境'
  $('tip').textContent=p.aim?'点击掷出　·　Esc 取消':'拖动环视　·　WASD 行走'
  for(let [n,i] of notes){
    n.disabled=i===a;n.classList.toggle('current',i===a);n.classList.toggle('next',i===b)
    n.setAttribute('aria-pressed',String(i===b))
  }
  document.body.classList.toggle('aim',p.aim);seen=sig
 }
 if(now>messageAt)$('caption').style.opacity=0
 document.body.classList.toggle('idle',((!!record||p.step>.01||p.crosses||held)&&now-wakeAt>2650&&!p.aim&&!guide.open))
}
const actions={KeyE:walk,KeyQ:aim,KeyR:reverse,Digit0:reset,KeyC:()=>soundOn(quiet),KeyF:full,
 KeyH:()=>{clean=!clean;document.body.classList.toggle('clean',clean)},
 KeyP:tour,KeyV:clip,Slash:help,KeyB:()=>{p.hue=(p.hue+1)%4},Space:()=>{if(!p.jump)p.vy=3.28},
 Escape:()=>{p.aim=p.auto=false;p.turn=null;p.coast=0;$('caption').style.opacity=0;document.body.classList.remove('clean');clean=false}}
const motion=['KeyW','KeyS','KeyA','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','ShiftLeft','ShiftRight']
addEventListener('keydown',e=>{
 if(guide.open||e.altKey||e.ctrlKey||e.metaKey)return
 let k=e.code
 if(!(k in actions||motion.includes(k)))return
 if(k==='Space'&&document.activeElement?.matches('a:focus-visible,button:focus-visible'))return
 e.preventDefault()
 if(e.repeat)return
 if(!['KeyP','KeyV','KeyC','KeyF','KeyH'].includes(k)){interrupt();unlock()}
 if(k in actions)actions[k]()
 else keyset.add(k)
})
addEventListener('keyup',e=>keyset.delete(e.code))
function release(){keyset.clear();tap=null;pad.x=pad.z=0;$('pad').firstChild.style.transform=''}
addEventListener('blur',release)
document.addEventListener('visibilitychange',()=>{
 release();prev=performance.now()
 if(document.hidden)master?.c.suspend();else if(!quiet)master?.c.resume()
})
addEventListener('pointermove',e=>{if(!tap&&e.pointerType==='mouse')wake()})
can.onpointerdown=e=>{
 if(tap)return
 interrupt();unlock();can.setPointerCapture(e.pointerId)
 tap={id:e.pointerId,x:e.clientX,y:e.clientY,d:0}
}
can.onpointermove=e=>{
 if(e.pointerId!==tap?.id)return
 const dx=e.clientX-tap.x,dy=e.clientY-tap.y
 tap.x=e.clientX;tap.y=e.clientY;tap.d+=Math.abs(dx)+Math.abs(dy)
 if(tap.d<4)return
 held=true;p.turn=null;p.auto=false;p.coast=0
 dx0-=dx*3.28/Math.max(470,innerWidth);dy0+=dy*2.08/Math.max(360,innerHeight)
 dirty=true
}
can.onpointercancel=()=>{tap=null}
can.onpointerup=e=>{
 if(e.pointerId!==tap?.id||!view)return
 const click=tap.d<6;tap=null;wake()
 if(!click)return
 if(e.button===2){p.aim=false;return}
 if(p.aim){drop(undefined,...view.sight(e.clientX/innerWidth,e.clientY/innerHeight));return}
 // Hit only the projected ellipse. Empty space summons a throwable orb.
 const ray=view.ray?.(p,e.clientX/innerWidth,e.clientY/innerHeight)
 if(ray!=null){p.side=ray;p.startWalk()}
 else aim()
}
can.oncontextmenu=e=>e.preventDefault()
can.onwheel=e=>{e.preventDefault();interrupt();size(clamp(-e.deltaY*.00082,-.11,.11))}
const stick=$('pad')
let touch=null
stick.onpointerdown=e=>{interrupt();unlock();touch=e.pointerId;stick.setPointerCapture(touch);stick.onpointermove(e)}
stick.onpointermove=e=>{
 if(e.pointerId!==touch)return
 let b=stick.getBoundingClientRect(),x=e.clientX-b.left-b.width*.5,y=e.clientY-b.top-b.height*.5,l=Math.max(29,Math.hypot(x,y))
 pad.x=x/l;pad.z=-y/l;stick.firstChild.style.transform='translate('+pad.x*28+'px,'+(-pad.z*28)+'px)'
}
stick.onpointercancel=stick.onpointerup=()=>{touch=null;release()}
function step(dt){
 if(record){
    if(!record.step(dt)){
      const ok=record.index===6
      interrupt();flash(ok?'七境已过　·　拖动即可接管':'前方有障碍，按 0 回到酒吧再试')
    }
 }else{
   if(p.auto||p.turn!=null) dx0=dy0=0
   const k=1-Math.exp(-dt*24)
   p.yaw=angle(p.yaw+dx0*k);p.pitch=clamp(p.pitch+dy0*k,-1.21,1.125)
   dx0*=1-k;dy0*=1-k
   if(keys('ArrowRight')||keys('ArrowLeft')){p.turn=null;p.auto=false;p.yaw=angle(p.yaw+dt*1.7*(keys('ArrowRight')-keys('ArrowLeft')))}
   if(keys('ArrowUp')||keys('ArrowDown'))size(dt*.31*(keys('ArrowUp')-keys('ArrowDown')))
   let before=p.crosses,was=p.auto
   p.advance(dt,keys('KeyW')-keys('KeyS')+pad.z,keys('KeyD')-keys('KeyA')+pad.x,keys('ShiftLeft')||keys('ShiftRight'))
   if(was&&!p.auto&&before===p.crosses&&p.walkTime>=7)flash('前面有家具挡路。绕过去，或按 0 复位。')
   if(before!==p.crosses)flash(label(p.i)+'　·　按 R 回身',1710)
 }
 master?.tick(p.state());dirty=true
}
function draw(w,h){
 if(!w){const d=Math.min(devicePixelRatio||1.0,limit/Math.max(innerWidth,innerHeight));w=Math.round(innerWidth*d);h=Math.round(innerHeight*d)}
 dirty=false;ui();return view.draw(p,Math.max(1,w),Math.max(1,h))
}
function loop(t){
 if(done)return
 const gap=(t-prev)*.001||.0167;prev=t
 if(!document.hidden&&!guide.open&&!standing){
   if(!query.has('low')&&!query.has('sharp')){
    if(gap>.04){bad++;good=0}else{bad=Math.max(0,bad-1);good=gap<.021?good+1:0}
    if(bad>14){limit=Math.max(960,Math.round(limit*.84/16)*16);bad=0}
    if(good>210&&!p.auto&&p.surge<.04){limit=Math.min(1920,limit+160);good=0}
   }
   step(Math.min(.072,Math.max(.001,gap)))
 }
 if(dirty)draw()
 raf=requestAnimationFrame(loop)
}
async function dispose(){if(done)return;done=true;cancelAnimationFrame(raf);await master?.dispose();view?.dispose()}
addEventListener('pagehide',e=>{if(!e.persisted)dispose()})
document.addEventListener('visibilitychange',()=>{
 if(!master||done)return
 if(document.hidden)master.c.suspend()
 else{prev=performance.now();if(!quiet)master.c.resume()}
})
addEventListener('resize',()=>{dirty=true})
try{
 view=portals(await theatre(can))
 draw()
 $('cover').style.opacity=0;$('cover').style.pointerEvents='none';setTimeout(()=>$('cover').remove(),900)
 window.pass={get tour(){return record},tourStart:tour,get p(){return p},get master(){return master},get ready(){return prepared},view,step,draw,dispose,choose,walk,clip,reset,ui}
 prev=performance.now();raf=requestAnimationFrame(loop)
}catch(e){$('message').textContent='请在开启 WebGL2 硬件加速的浏览器中打开';throw e}
