import * as T from './runtime/three.webgpu.js'
import {focus,clamp,timeScale,localStep,DEG,mix,smooth} from './runtime/field.mjs'
import {U,transfer,skyMaterial,solidMaterial,paneMaterial} from './runtime/light.mjs'
import {makeRiver} from './runtime/river.mjs'
import {makeLife} from './runtime/life.mjs'
import {makeCraft} from './runtime/craft.mjs'
import {dockGeometry} from './runtime/decode.mjs'
import {loadStudio} from './runtime/studio.mjs'
import {flare} from './runtime/glow.mjs'
import {WinterSound} from './runtime/sound.mjs'
import {makeXray} from './runtime/xray.mjs'
import {views,source,acts,commands,voyage,advance,tick,progress,directions,cameraPath,target} from './runtime/voyage.mjs'

const el=id=>document.getElementById(id),canvas=el('world'),V=T.Vector3
const params=new URLSearchParams(location.search),plate=params.has('plate'),free=params.has('free')
document.body.classList.toggle('plate',plate)
const renderer=new T.WebGPURenderer({canvas,antialias:true,forceWebGL:params.has('gl')})
const scene=new T.Scene(),cam=new T.PerspectiveCamera(55,1,.045,340)
const game=voyage(),f={...focus(18),c:new V(),d:new V(),source:new V(...source),lit:true,radius:-1}
const sound=new WinterSound(),aim=new T.Vector2(-.509,-.14),point=new V(),probe=new V(),held=new Set()
const manual=new V(),look=new V()
let last=0,raw=0,see=false,pose=0,bob=0
let craft,river,life,xray,glow,heart,sky,landing
const backend=()=>renderer.backend.isWebGPUBackend?'WebGPU':'WebGL2'
const ready=async()=>{
 const [map,geometry,studio]=await Promise.all([
  new T.TextureLoader().loadAsync('./runtime/gorge.webp'),
  dockGeometry().catch(err=>{console.warn('Draco 解码失败，使用同种子网格',err);return null}),
  loadStudio(),renderer.init()
 ])
 el('backend').textContent=backend()
 const mat=solidMaterial()
 sky=new T.Mesh(new T.PlaneGeometry(1,1),skyMaterial(map))
 sky.renderOrder=-10;scene.add(sky)
 craft=makeCraft(scene,mat,geometry,studio)
 const glass=new T.Mesh(studio.panes,paneMaterial())
 glass.name='六棱霜玻璃';glass.renderOrder=3;craft.hand.add(glass)
 life=makeLife(scene,mat,studio);river=makeRiver(scene,cam,studio.breaker);xray=makeXray(scene)
 glow=flare(scene);heart=flare(scene);heart.position.copy(f.source)
 landing=new T.Mesh(new T.TorusGeometry(1.74,.018,8,96),new T.MeshBasicMaterial({color:0xffce71}))
 landing.position.set(0,1.03,-19.62);landing.rotation.x=Math.PI/2;scene.add(landing)
 if(free){el('mode').querySelector('span').textContent='旅程';jump(0)}
 resize()
 draw(0)
 document.body.dataset.ready=backend()
 if(!plate){submitFence();requestAnimationFrame(loop)}
}
function resize(){
 cam.aspect=innerWidth/innerHeight
 cam.fov=cam.aspect<1?68:55
 cam.updateProjectionMatrix()
 const dpr=plate?devicePixelRatio:Math.min(devicePixelRatio,Math.sqrt(2.45e6/(innerWidth*innerHeight)))
 renderer.setDrawingBufferSize(innerWidth,innerHeight,dpr)
}
function jump(n){
 pose=n;manual.set(...views[n][0]);look.set(...views[n][1])
}
function camera(dt){
 if(free){
  const x=(+held.has('d')-held.has('a'))*dt*3,z=(+held.has('s')-held.has('w'))*dt*3
  const y=(+held.has('e')-held.has('q'))*dt*2
  const next=new V(clamp(manual.x+x,-8,8),clamp(manual.y+y,1,7),clamp(manual.z+z,-29,10))
  look.add(next.clone().sub(manual));manual.copy(next)
  cam.position.copy(manual);cam.lookAt(look)
 }else{
  const [a,b]=cameraPath(game)
  cam.position.set(...a);cam.lookAt(...b)
 }
 cam.updateMatrixWorld()
 const tan=Math.tan(cam.fov*DEG*.5),small=Math.min(1,cam.aspect/1.58)
 // Place the painted skyline in view space. The geometry always covers the lens,
 // including the oblique views from the rail and from the free camera.
 const size=2*157*tan
 const horizon=clamp(.5+cam.getWorldDirection(probe).y/(2*tan),.36,.6)
 sky.position.set(0,(.5-horizon)*size,-157)
 cam.localToWorld(sky.position);sky.quaternion.copy(cam.quaternion)
 sky.scale.set(size*Math.max(1.72,cam.aspect*1.02),size*1.52,1)
 const p=new V(...target(game))
 const depth=free?7.5:Math.max(3,-cam.worldToLocal(p.clone()).z)
 point.set(aim.x*depth*tan*cam.aspect,aim.y*depth*tan,-depth)
 cam.localToWorld(point)
 f.c.set((.666+.052*aim.x)*tan*.78*cam.aspect,(-.397+.064*aim.y)*tan*.78,-.78)
 cam.localToWorld(f.c)
 f.d.subVectors(point,f.c).normalize()
 craft.hand.position.copy(f.c)
 craft.hand.quaternion.copy(cam.quaternion)
 craft.hand.rotateY(-.215-.16*aim.x);craft.hand.rotateZ(.072-.075*aim.x)
 craft.hand.scale.setScalar(1.04*small)
 glow.position.copy(f.c);glow.visible=f.lit;glow.scale.setScalar(.74*small)
 glow.material.opacity=.715
}
function situation(dt){
 if(free){
  const at=p=>localStep(dt,timeScale(...p,f),f.rate)
  game.reel=clamp(game.reel+at([-1.06,1.57,2.54])/9.2)
  game.theta-=at([0,1.03,-9])*7
  if(game.theta< -18)game.theta=56
  game.height-=at([0,game.height-.28,-19.62])*.48
  if(game.height<.08)game.height=4.32
  game.stage=pose
 }else tick(game,dt,f)
 f.radius=game.radius
 transfer(f)
 const ferry=craft.ferry,r=smooth(0,1,game.reel)
 craft.wind.rotation.x=-game.reel*Math.PI*12
 craft.tree.rotation.x=DEG*game.theta;craft.ice.position.y=game.height
 const ride=!free&&game.stage===0?game.travel:0
 const departure=free||game.stage===0?0:1
 ferry.position.set(mix(2.54,.17,r)+4*smooth(.32,.96,ride+departure),0,mix(-2.8,-.1,r)-3.22*smooth(0,.88,ride+departure))
 ferry.rotation.y=.18-r*.235
 U.ferry.value.copy(ferry.position)
 craft.rig()
 const local=localStep(dt,timeScale(...source,f),f.rate)
 bob+=local
 craft.skiff.rotation.z=Math.sin(bob*1.67)*.021
 craft.skiff.position.y=.064*Math.sin(1.9*bob)
 landing.visible=game.stage===2
 heart.visible=game.fire>0;heart.material.opacity=.09+game.fire*.49;heart.scale.setScalar(1.4+game.fire*3)
 const {moving,splash}=river(dt,f),rustle=life(dt,f)
 xray(dt,f,game.stage,see)
 if(sound.active){
  let water=clamp(splash/74)
  if(f.d.y<-.001){
   const t=-f.c.y/f.d.y
   probe.copy(f.c).addScaledVector(f.d,t)
   water=Math.max(water,timeScale(probe.x,0,probe.z,f)*.57)
  }
  const finale=f.radius>=0
  sound.update({wind:clamp(moving/165)*.77,leaves:clamp(rustle/3),water:finale?Math.max(.57,water):water,
   rate:f.rate,pan:aim.x*.76,range:f.c.distanceTo(point),finale})
 }
}
function ui(){
 const g=game,deg=f.angle
 el('angle').value=deg
 el('angle').style.setProperty('--n',(deg-8)*2.5+'%')
 el('degrees').textContent=deg+'°'
 el('rate').textContent=f.rate.toFixed(2)+'×'
 const aimBox=el('aim')
 aimBox.style.left=(aim.x+1)*50+'%';aimBox.style.top=(1-aim.y)*50+'%'
 aimBox.style.opacity=f.lit?1:.45
 const marker=el('mark')
 const pos=new V(...target(g)).project(cam)
 marker.hidden=free||!!g.travel||g.ready||g.stage===4||Math.abs(pos.x)>.99||Math.abs(pos.y)>.96
 marker.style.left=(pos.x+1)*50+'%';marker.style.top=(1-pos.y)*50+'%'
 marker.querySelector('span').textContent=['绞盘','桅根','浮冰','主灯'][g.stage]||''
 const stage=[1,2,2,3,3][g.stage]
 el('act').textContent=free?'自由沙盒　/　0'+(pose+1):['','第一幕','第二幕','第三幕'][stage]
 document.querySelectorAll('.track i').forEach((e,i)=>e.classList.toggle('past',i<stage))
 el('title').textContent=free?['悬雪','断桥','浮冰','独钓'][pose]:acts[g.stage]
 el('hint').textContent=free?'1–4 取景　WASD 移动　Q / E 升降':directions(g,f)
 el('state').textContent=free?'':g.travel?'':g.stage===1?g.theta.toFixed(1)+'°':g.stage===2?g.height.toFixed(2)+' m':g.stage===4&&g.radius>48?'':Math.round(progress(g)*100)+' %'
 el('go').hidden=free||!g.ready||!!g.travel
 el('go').textContent=(commands[g.stage]||'')+(matchMedia('(pointer:coarse)').matches?'':'　空格')
 el('light').querySelector('span').textContent=f.lit?'熄灯':'点灯'
 el('light').setAttribute('aria-pressed',!f.lit)
 el('xray').setAttribute('aria-pressed',see)
 el('measure').hidden=!see
 if(see){
  const s=timeScale(point.x,point.y,point.z,f),local=localStep(raw,s,f.rate),cap=raw*s*f.rate>.05
  el('sample').textContent='Δt(p)      '+s.toFixed(3)+'\ndt_raw     '+(raw*1000).toFixed(1)+' ms\ndt_local   '+(local*1000).toFixed(2)+' ms'+(cap?'  ↑':'')
  el('measure').querySelector('i').style.width=local*2000+'%'
 }
}
function draw(dt,render=true){
 raw=dt
 camera(Math.min(.05,dt));situation(dt)
 if(render){ui();renderer.render(scene,cam)}
}
// A slow graphics device must not queue seconds of obsolete frames.
let fence=null,pending=false
function submitFence(){
 const gpu=renderer.backend
 if(gpu.isWebGPUBackend){
  pending=true
  gpu.device.queue.onSubmittedWorkDone().then(()=>{pending=false})
 }else{
  fence=gpu.gl.fenceSync(gpu.gl.SYNC_GPU_COMMANDS_COMPLETE,0)
  gpu.gl.flush()
 }
}
function loop(ms){
 requestAnimationFrame(loop)
 if(document.hidden)return
 const gl=renderer.backend.gl
 if(fence&&gl.clientWaitSync(fence,0,0)!==gl.TIMEOUT_EXPIRED){
  gl.deleteSync(fence);fence=null
 }
 if(fence||pending){ui();return}
 draw(last?Math.max(0,(ms-last)/1000):0)
 last=ms;submitFence()
}
function toggleLight(){
 f.lit=!f.lit
 if(!f.lit&&game.stage!==4)sound.hush()
}
function angle(a){Object.assign(f,focus(Math.round(a)))}
function restart(freeMode=free){
 sound.mute()
 const url=new URL(location.href)
 if(freeMode)url.searchParams.set('free','1')
 else url.searchParams.delete('free')
 if(url.href===location.href)location.reload()
 else location.assign(url)
}
async function audio(){
 if(sound.active)sound.mute()
 else await sound.enable()
 el('audio').setAttribute('aria-pressed',sound.active)
 el('audio').querySelector('span').textContent=sound.active?'声音已开':'声音已关'
}
const fingers=new Map()
let pinch=0,startAngle=0
const span=()=>{const [a,b]=[...fingers.values()];return Math.hypot(b.x-a.x,b.y-a.y)}
function move(e){
 if(fingers.has(e.pointerId))fingers.set(e.pointerId,e)
 if(fingers.size>1){angle(startAngle+(pinch-span())*.12);return}
 if(e.pointerType==='mouse'||fingers.size===1)aim.set(e.clientX*2/innerWidth-1,1-e.clientY*2/innerHeight)
}
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId)
 if(e.button===2){toggleLight();return}
 fingers.set(e.pointerId,e)
 if(fingers.size===2){pinch=span();startAngle=f.angle}
 else move(e)
}
canvas.onpointermove=move
canvas.onpointerup=canvas.onpointercancel=e=>fingers.delete(e.pointerId)
canvas.addEventListener('wheel',e=>{e.preventDefault();angle(f.angle+Math.sign(e.deltaY)*2)},{passive:false})
el('mode').onclick=()=>restart(!free)
el('reset').onclick=()=>restart()
el('xray').onclick=()=>see=!see
el('audio').onclick=audio
el('light').onclick=toggleLight
el('go').onclick=()=>advance(game)
el('angle').oninput=e=>angle(+e.target.value)
window.addEventListener('keydown',e=>{
 const k=e.key.toLowerCase()
 held.add(k)
 if(k===' '){e.preventDefault();if(!free)advance(game)}
 if(k==='arrowup'||k==='arrowdown'){aim.y=clamp(aim.y+(k==='arrowup'?.03:-.03),-1,1);e.preventDefault()}
 if(k==='arrowleft'||k==='arrowright'){aim.x=clamp(aim.x+(k==='arrowright'?.03:-.03),-1,1);e.preventDefault()}
 if(k==='-'||k==='=')angle(f.angle+(k==='-'?-2:2))
 if(e.repeat)return
 if(k==='x')see=!see
 if(k==='m')audio()
 if(k==='r')restart()
 if(k==='l')toggleLight()
 if(free&&/^[1-4]$/.test(k))jump(+k-1)
})
window.addEventListener('keyup',e=>held.delete(e.key.toLowerCase()))
window.addEventListener('blur',()=>{held.clear();fingers.clear()})
window.addEventListener('resize',()=>{if(craft)resize()})
document.addEventListener('visibilitychange',()=>{last=0;if(document.hidden)sound.hush()})
// A plate is an interactive scene stepped explicitly so the inspected frame is repeatable.
if(plate)window.plate={game,f,cam,scene,renderer,draw,aim,angle,jump,sound,advance:()=>advance(game),
 track(){const q=new V(...target(game)).project(cam);aim.set(q.x,q.y)},
 get xray(){return see},set xray(v){see=v}}
ready().catch(e=>{console.error(e);el('loading').textContent='无法建立画面，请检查浏览器图形加速及本地服务。'})
