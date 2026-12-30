import {theatre} from './theatre.js'
import {sample,four,beats,names,detail} from './reel.mjs'
import {clock,floors,rows,rise} from './block.mjs'
import {Journey,captions} from './journey.mjs'
import {sound} from './mix.js'
const $=id=>document.getElementById(id),body=document.body,canvas=$('world'),book=$('diary')
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x)),tag=i=>i===1?'SS':floors[i]+'F'
let time=0,duration=90,take=sample,state=sample(0),started=false,playing=false,free=null,paint=0,cut=false,crop=false,subs=false,muted=false,mix,job,rig,dirty=true,last=0,tipId,activity=0,ratio=1,perfFrames=0,total=0,session=0,routeTo=-1,prebook=false,autoplay=false
const keys=new Set(),buttons=[],joy=[0,0],modes=['油画','材质','白模']
const display=t=>Math.floor(t/60).toString().padStart(2,0)+':'+Math.floor(t%60).toString().padStart(2,0)
function tip(s){$('tip').textContent=s;clearTimeout(tipId);tipId=setTimeout(()=>$('tip').textContent='',2090)}
function media(){
  if(job)return job
  job=sound().then(v=>{mix=v;v.mute(muted);v.align(time);v.tick(state.s);if(!playing&&started)v.c.suspend();return v}).catch(e=>{console.warn(e);tip('请点击右上角声音按钮重试');job=null})
  return job
}
function awaken(){
 activity=performance.now()
 body.classList.remove('dim')
}
function pause(force){
 if(!started)return
 playing=force??!playing
 if(playing){if(time>=duration&&!free)seek(0);if(mix)mix.c.resume();else media()}
 else mix?.c.suspend()
 last=performance.now();awaken();dirty=true
}
function markers(){
 let list=duration===90?beats:[0,10.7,25.6,41.6,60]
 $('seek').max=duration
 $('marks').innerHTML=list.slice(1,-1).map(a=>'<i style="left:'+a/duration*100+'%"></i>').join('')
}
function normal(){
 body.classList.remove('free','hide')
 free=null;cut=false;routeTo=-1;keys.clear()
}
function seek(t){
 normal();time=clamp(t,0,duration);state=take(time)
 if(mix){mix.align(time);mix.tick(state.s)}
 dirty=true;last=performance.now();awaken()
}
function dismiss(){
 prebook=false;if(book.open)book.close()
}
async function start(t=0,seconds=90,manual=false){
 if(!rig)return
 routeTo=-1;dismiss()
 let id=++session
 duration=seconds;take=seconds===90?sample:four
 playing=false;started=true
 body.classList.add('on')
 markers();seek(t)
 if(manual)takeOver()
 if(!muted)await media()
 if(id!==session||book.open)return
 pause(true)
}
function takeOver(){
 if(!rig)return
 if(!started){started=true;body.classList.add('on');markers();media()}
 body.classList.remove('hide')
 if(!free){
   free=new Journey(state.s,state.cam)
   body.classList.add('free')
 }
 cut=false
 if(!playing)pause(true)
 awaken()
}
function ride(i){
 takeOver()
 if(!free)return
 if(free.jobs.length){
    if(!free.jobs[0].lock){free.jobs.length=0;free.elapsed=0}
    else {routeTo=i;tip('下一站　'+names[i]);return}
 }
 routeTo=-1;free.ride(i,true)
}
function note(){
 if(!started||book.open)return
 const {s}=state
 tip(detail[s.i][0]+'　·　'+names[s.i])
}
function act(){
 takeOver()
 if(free){if(!free.action())tip(free.prompt())}
}
function shader(){
 paint=(paint+1)%3;dirty=true;tip(modes[paint]);$('styleB').textContent=modes[paint]+' · B'
}
function section(){
 if(!started){started=true;body.classList.add('on');markers()}
 if(!cut){autoplay=playing;pause(false)}else if(autoplay)pause(true)
 cut=!cut;dirty=true
 if(cut)tip('七层纵剖　·　金线为镜头轨迹，青圈为声场　 X 返回')
}
function diary(){
 if(book.open){book.close();return}
 prebook=playing;if(playing)pause(false)
 book.showModal()
}
book.onclose=()=>{if(prebook)pause(true);prebook=false;awaken()}
book.onclick=e=>{if(e.target===book&&e.clientX<book.getBoundingClientRect().left)book.close()}
$('close').onclick=()=>book.close()
$('book').onclick=diary
for(let i of [6,5,4,3,2,0,1]){
 let b=document.createElement('button')
 b.title=tag(i)+'　'+names[i];b.setAttribute('aria-label',b.title)
 b.textContent=i===1?'SS':floors[i]
 b.onclick=()=>ride(i);buttons[i]=b;$('plate').append(b)
}
for(let i=0;i<7;i++){
 let b=document.createElement('button')
 b.innerHTML='<i>'+tag(i)+'</i>'+names[i]+'<span>'+detail[i][1]+'</span>'
 b.onclick=()=>start(i?beats[i]+.9:0)
 $('leaves').append(b)
}
$('start').onclick=()=>start()
$('explore').onclick=()=>start(0,90,true)
$('long').onclick=()=>start()
$('short').onclick=()=>start(0,60)
$('run').onclick=()=>{if(cut)section();else pause()}
$('mode').onclick=()=>free?start(time>=duration-.1?0:time,duration):takeOver()
$('act').onclick=act
$('styleB').onclick=()=>{book.close();shader()}
$('xray').onclick=()=>{dismiss();section()}
$('sub').onclick=()=>{subs=!subs;$('sub').textContent='字幕 '+(subs?'开':'关');dirty=true}
$('lens').onclick=()=>{crop=!crop;$('lens').textContent=crop?'2.39 ∶ 1':'16 ∶ 9';dirty=true}
$('hide').onclick=()=>body.classList.add('hide')
$('screen').onclick=async()=>{try{if(!document.fullscreenElement)await body.requestFullscreen();else await document.exitFullscreen()}catch{tip('此浏览器未开放全屏')}}
$('listen').onclick=async()=>{
 if(!mix&&!started){muted=false;await media();mix?.c.resume()}
 else{muted=!muted;if(!muted&&!mix)await media()}
 mix?.mute(muted)
 $('listen').classList.toggle('sound',!muted&&!!mix)
 $('listen').querySelector('span').textContent=muted?'静音':'声音'
 tip(muted?'静音':'立体声已开启')
}
let resume=false
$('seek').onpointerdown=()=>{resume=playing;pause(false)}
$('seek').oninput=()=>seek(+$('seek').value)
$('seek').onpointerup=$('seek').onpointercancel=()=>{if(resume)pause(true);resume=false}
$('still').onclick=()=>{
 if(!rig)return
 const {s,cam}=state
 rig.render(s,3840,2160,{cam,mode:paint,passage:true,cut})
 canvas.toBlob(b=>{
    if(!b)return
    let n=document.createElement('a');n.download='Minuit-'+tag(s.i)+'-'+Math.floor(s.t*24)+'.png'
    n.href=URL.createObjectURL(b);n.click();setTimeout(()=>URL.revokeObjectURL(n.href),5000)
 },'image/png')
 dirty=true;book.close();tip('已拍摄 3840 × 2160 剧照')
}
function draw(){
 let w=innerWidth,h=innerHeight
 if(crop&&w/h<2.39&&w/h>1.15)h=Math.round(w/2.39)
 const bar=(innerHeight-h)/2
 body.style.setProperty('--bar',bar+'px');canvas.style.top=bar+'px';canvas.style.height=h+'px'
 let f=Math.min(devicePixelRatio||1,1920/w,Math.sqrt(1843200/(w*h)))*ratio
 let rw=Math.max(2,2*Math.round(w*f*.5)),rh=Math.max(2,2*Math.round(h*f*.5))
 let {s,cam}=state
 rig.render(s,rw,rh,{cam,mode:paint,passage:true,cut})
 if(started){
   $('room').textContent=tag(s.i)+'　'+names[s.i]
   $('time').textContent=clock(s.t)
   $('seek').value=time
   $('stamp').textContent=display(time)+'　/　'+display(duration)
   $('ink').style.transform='scaleX('+time/duration+')'
   buttons.forEach((b,i)=>b.classList.toggle('live',s.i===i))
   document.querySelector('.arc i').style.transform='rotate('+((s.y+4.4)*140/26.4-70)+'deg)'
   $('mode').textContent=free?'回到放映':'自由漫步'
   $('run').textContent=cut?'↩':playing?'Ⅱ':!free&&time>=duration?'↻':'▷'
   $('run').title=cut?'回到现场':playing?'暂停':'继续'
   if(free)$('act').textContent=(free.jobs.length?'':'E　')+free.prompt()
   $('caption').textContent=subs&&!cut&&!free&&(s.i===0?time>1&&time<6.54:s.z>3.1)?captions[s.i]:''
   $('listen').classList.toggle('sound',!!mix&&!muted&&playing)
 }
 dirty=false
}
function frame(now){
 const dt=last?Math.max(0,(now-last)/1000):0;last=now
 if(playing&&!cut&&!document.hidden){
   if(free){
      const val=(a,b)=>Number(keys.has(a)||keys.has(b))
      let x=val('d','arrowright')-val('a','arrowleft')+joy[0],z=val('w','arrowup')-val('s','arrowdown')+joy[1]
      let step=Math.min(dt,.25),n=Math.max(1,Math.ceil(step/.032))
      while(n>0){let h=step/n;free.update(h,x,z);step-=h;n--}
      if(!free.jobs.length&&routeTo>=0){const k=routeTo;routeTo=-1;free.ride(k,true)}
      state={s:free.s,cam:free.cam}
   }else{
      time=Math.min(duration,time+dt)
      state=take(time)
      if(time>=duration)pause(false)
   }
   mix?.tick(state.s)
   if(!free&&playing&&now-activity>2850)body.classList.add('dim')
   dirty=true
   if(dt>.008&&dt<1.7){
     total+=dt;perfFrames++
     if(perfFrames>=15){const mean=total/perfFrames
      if(mean>.053&&ratio>.56)ratio=Math.max(.56,ratio*.853)
      else if(mean<.024&&ratio<1)ratio=Math.min(1,ratio+.044)
      perfFrames=total=0
     }
   }
 }
 if(dirty)draw()
 requestAnimationFrame(frame)
}
let drag=null
window.addEventListener('pointermove',awaken,{passive:true})
canvas.onpointerdown=e=>{
 if(!rig)return
 if(body.classList.contains('hide')||body.classList.contains('dim')){awaken();body.classList.remove('hide');return}
 if(cut){section();return}
 if(drag)return
 drag={x:e.clientX,y:e.clientY,tx:e.clientX,ty:e.clientY,id:e.pointerId,move:false}
 canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId)return
 let x=e.clientX,y=e.clientY
 if(!drag.move&&Math.hypot(x-drag.x,y-drag.y)<4)return
 drag.move=true
 if(!free)takeOver()
 free.manual=true
 free.heading-=(x-drag.tx)*2.145/innerWidth
 free.tilt=clamp(free.tilt+(y-drag.ty)*1.363/innerHeight,-1.055,.999)
 drag.tx=x;drag.ty=y;dirty=true
}
canvas.onpointerup=e=>{
 if(!drag||drag.id!==e.pointerId)return
 let old=drag;drag=null
 if(old.move)return
 if(!started){start();return}
 if(!free){pause();return}
 let {cam,s}=state,b=canvas.getBoundingClientRect(),px=(e.clientX/b.width-.5)*2,py=(.5-(e.clientY-b.top)/b.height)*2
 if(free.jobs.length)return
 if(py>-.19&&(s.i===0&&!s.key||s.z<2.58)){act();return}
 if(py>-.19&&s.z>2.58){note();return}
 const k=Math.tan(cam.fov*Math.PI/360),dy=py*k/Math.max(1.34,b.width/b.height)
 const cy=Math.cos(cam.tilt),sy=Math.sin(cam.tilt),h=cam.y-s.y
 const dist=Math.min(5.21,h/Math.max(.01,-sy-cy*dy)),a=cam.heading
 const dx=px*k*dist,dz=(cy-dy*sy)*dist
 let ok=false
 for(let j=1;j>.12&&!ok;j-=.09){
    ok=free.navigate(s.x+(dx*Math.cos(a)+dz*Math.sin(a))*j,s.z+(dz*Math.cos(a)-dx*Math.sin(a))*j,a)
 }
 if(!ok)tip(free.prompt())
}
canvas.onpointercancel=()=>drag=null
const pad=$('pad')
function stick(e){
 let b=pad.getBoundingClientRect(),x=e.clientX-b.left-b.width*.5,z=b.top+b.height*.5-e.clientY
 let length=Math.max(26,Math.hypot(x,z))
 joy[0]=x/length;joy[1]=z/length
 pad.firstElementChild.style.transform='translate('+joy[0]*22+'px,'+-joy[1]*22+'px)'
}
pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);stick(e)}
pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))stick(e)}
pad.onlostpointercapture=()=>{joy.fill(0);pad.firstElementChild.style.transform=''}
const dir=new Set(['a','s','d','w','arrowup','arrowdown','arrowleft','arrowright'])
window.addEventListener('keydown',e=>{
 if(!rig||e.altKey||e.ctrlKey||e.metaKey)return
 let k=e.key.toLowerCase()
 if(book.open){if(k==='escape')book.close();return}
 if(k==='h'){body.classList.toggle('hide');awaken();return}
 if(dir.has(k)){e.preventDefault();if(!free)takeOver();keys.add(k);if(!playing)pause(true);return}
 if(e.repeat)return
 if(k==='tab'){e.preventDefault();diary()}
 else if(k===' '){e.preventDefault();if(!started)start();else if(cut)section();else pause()}
 else if(k==='e')act()
 else if(k==='b')shader()
 else if(k==='x')section()
 else if(k==='c')$('listen').click()
 else if(k==='t')start()
 else if(k==='escape'){if(cut)section();body.classList.remove('hide');awaken()}
 else if(['0','1','2','3','4','5','-'].includes(k))ride(k==='-'?1:floors.indexOf(+k))
})
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()))
window.addEventListener('blur',()=>keys.clear())
window.addEventListener('resize',()=>dirty=true)
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)pause(false)})
window.addEventListener('pagehide',e=>{if(!e.persisted){mix?.dispose();rig?.dispose()}})
try{
 rig=await theatre(canvas,new URLSearchParams(location.search).get('backend')==='gpu'&&!!navigator.gpu)
 draw()
 $('start').disabled=$('explore').disabled=false;$('enterText').textContent='有声放映　90″'
 requestAnimationFrame(frame)
 window.hotel={start,seek,pause,ride,takeOver,read:()=>({time,duration,playing,free:!!free,mode:paint,section:cut,stage:state.s,cam:state.cam,voices:mix?.live(),audio:mix?.c.state,backend:rig.backend}),sample,four,Journey}
}catch(e){$('enterText').textContent='请使用支持 WebGL2 的浏览器';console.error(e)}

