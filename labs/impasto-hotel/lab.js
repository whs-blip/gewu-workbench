import {stage} from '../../special/hotel-1999/runtime/stage.js'
import {shot,plate,hz,clamp} from '../../special/hotel-1999/runtime/plan.mjs'
import {sound} from '../../special/hotel-1999/runtime/sound.js'
const $=q=>document.querySelector(q),val=k=>+$('#'+k).value
let compare=.32,mode=0,mm=35,playing=false,engine,ready=false,pending,anim
const canvas=document.createElement('canvas'),gl=new URLSearchParams(location.search).get('backend')==='gl'
const a=await stage(canvas,gl)
const data=()=>({...shot(35),d:[1,1,val('angle')/90,0],z:4.14,x:.28,h:1.45,pitch:-.05,yaw:-.14,fov:73})
function draw(name){
 const el=$('#'+name),g=el.getContext('2d'),r=Math.min(devicePixelRatio,2),w=Math.round(el.clientWidth*r),h=Math.round(el.clientHeight*r)
 el.width=w;el.height=h
 let s,opt={},vh=h
 if(name==='a'){
   s={...shot(20.28),x:.24,z:4.36,yaw:-.22,h:1.44,pitch:-.07,fov:65}
   opt={mode,strength:val('strength')/100,radius:val('radius')*r,split:compare}
 }else if(name==='b'){
   let v=val('lift')/100
   s={...shot(14),i:Math.round(v),y:4.4*v,g:0,z:-.38,fov:77}
 }else if(name==='c')s=data()
 else{
   s={...plate(3),z:6.41,t:55.5}
   vh=Math.round(w/($('#wide').checked?2.39:16/9))
   s.fov=360/Math.PI*Math.atan(23*(vh/w)/mm)
   opt={oval:+$('#oval').checked,halo:+$('#halo').checked}
 }
 a.frame(s,w,vh,opt);g.fillStyle='#181914';g.fillRect(0,0,w,h);g.drawImage(canvas,0,Math.round((h-vh)/2))
}
function handle(el,fn){
 function act(e){let r=el.getBoundingClientRect();fn(clamp((e.clientX-r.x)/r.width),e)}
 el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);act(e)}
 el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId))act(e)}
}
const loupe=$('#zoom')
handle($('#compare'),u=>{compare=u;$('#line').style.left=(u*100)+'%';schedule('a')})
$('#compare').addEventListener('pointermove',e=>{
 const a=$('#a'),r=a.getBoundingClientRect(),x=e.clientX-r.x,y=e.clientY-r.y
 loupe.hidden=false;loupe.width=loupe.height=256
 loupe.style.left=clamp(x-loupe.offsetWidth/2,0,r.width-loupe.offsetWidth)+'px';loupe.style.top=clamp(y-loupe.offsetHeight/2,0,r.height-loupe.offsetHeight)+'px'
 let v=42*a.width/r.width;loupe.getContext('2d').drawImage(a,x*a.width/r.width-v/2,y*a.height/r.height-v/2,v,v,0,0,256,256)
})
$('#compare').onpointerleave=()=>loupe.hidden=true
function paper(id){
 const c=$(id);c.width=c.clientWidth*2;c.height=c.clientHeight*2
 let g=c.getContext('2d');g.scale(c.width/300,c.height/119);g.font='16px Hotel,serif';g.fillStyle='#194538'
 return g
}
function chart(){
 const g=paper('#chart'),v=val('lift')/100
 let y=[49,87,66,25]
 g.strokeStyle='#9c885f55'
 for(let j=0;j<3;j++){g.beginPath();g.moveTo(10,24+j*31);g.lineTo(291,24+j*31);g.stroke()}
 g.strokeStyle='#1d5646';g.lineWidth=2;g.beginPath()
 for(let i=0;i<4;i++)g.lineTo(18+88*i,y[i])
 g.stroke()
 for(let i=0;i<4;i++){
   let x=18+88*i;g.fillStyle=['#166350','#cb7739','#8d2835','#203c64'][i];g.fillRect(x-6,y[i]-6,12,12);g.fillText(['0F','2F','3F','5F'][i],x-9,114)
 }
 let k=Math.min(2,Math.floor(v));g.strokeStyle='#bd4921';g.beginPath();g.arc(18+88*v,y[k]+(y[k+1]-y[k])*(v-k),10,0,7);g.stroke()
 $('#floor').textContent=['0F　翡翠 4800 K','2F　琥珀 2400 K','3F　霓虹酒红','5F　普鲁士蓝'][Math.round(v)]
 $('#liftV').textContent=(4.4*v).toFixed(2)+' m'
}
function fft(){
 const g=paper('#spectrum'),n=val('angle')/90,f=hz(90*n)
 g.strokeStyle='#b29368';g.beginPath()
 const arr=new Uint8Array(512)
 if(playing&&engine)engine.analyser.getByteFrequencyData(arr)
 for(let i=0;i<=95;i++){
    let freq=60*(20000/60)**(i/95),x=i*3.1
    let power=arr[Math.min(511,Math.round(freq/46.875))]/255
    g.fillStyle='#286255';g.fillRect(x,98-93*power,2.4,93*power);g.lineTo(x,98-85/Math.sqrt(1+(freq/f)**4))
 }
 g.lineWidth=2;g.stroke();g.fillStyle='#675031';g.fillText('60 Hz',1,118);g.fillText('1 k',139,118);g.fillText('20 k',265,118)
 if(playing)anim=requestAnimationFrame(fft)
}
function angle(){
 const v=val('angle');$('#angleV').textContent=v+'°';$('#hz').textContent=Math.round(hz(v)).toLocaleString('en')+' Hz'
 $('#levels').textContent='直达声 '+Math.round(41+55*v/90)+'%　·　混响发送 '+Math.round(56-37*v/90)+'%'
 engine?.tick(data(),engine.c.currentTime,v)
 if(!playing)fft()
}
let queue=new Set(),job
function schedule(k){queue.add(k);if(!job)job=requestAnimationFrame(()=>{for(let n of queue)draw(n);queue.clear();job=0})}
function choose(q,cb){let arr=[...document.querySelectorAll(q+' button')];arr.forEach((b,i)=>b.onclick=()=>{arr.forEach(k=>k.classList.toggle('on',k===b));cb(i)})}
choose('#modes',i=>{mode=[2,1,0][i];compare=-1;$('#line').style.left='0%';schedule('a')})
choose('#glass',i=>{mm=[24,35,50][i];lens()})
function lens(){$('#lens').textContent=mm+' mm　/　'+($('#wide').checked?'2.39∶1':'16∶9');schedule('d')}
for(let id of ['halo','oval','wide'])$('#'+id).onchange=lens
for(let id of ['strength','radius'])$('#'+id).oninput=()=>{$('#'+id+'V').textContent=val(id)+(id==='radius'?' px':'%');schedule('a')}
$('#lift').oninput=()=>{chart();schedule('b')}
$('#angle').oninput=()=>{angle();schedule('c')}
handle($('#swing'),v=>{$('#angle').value=Math.round(v*90);$('#angle').oninput()})
$('#listen').onclick=async()=>{
 if(!pending)pending=sound(null,true)
 engine=await pending;await engine.c.resume()
 playing=!playing;engine.mute(!playing);$('#listen').textContent=playing?'Ⅱ　静音':'▷　试听'
 cancelAnimationFrame(anim);angle();if(playing)fft()
}
function redraw(){chart();angle();for(let n of 'abcd')draw(n)}
await document.fonts.ready
redraw()
addEventListener('resize',redraw)
$('#status').textContent='ÉTUDE　/　拖动取景或调节右侧参数'
window.lab={a,redraw,draw,get engine(){return engine},get playing(){return playing}}
addEventListener('pagehide',e=>{if(!e.persisted){cancelAnimationFrame(anim);cancelAnimationFrame(job);engine?.dispose();a.dispose()}})

if(new URLSearchParams(location.search).has('sept'))document.querySelector('header a').href='../../special/hotel-1999/sept.html?walk'
if(new URLSearchParams(location.search).has('quatre'))document.querySelector('header a').href='../../special/hotel-1999/quatre.html'
