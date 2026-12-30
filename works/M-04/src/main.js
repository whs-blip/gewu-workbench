import {makeRenderer} from '../../../shared/renderer.js'
import {BRAND_NAME} from '../../../portal/brand.js'
import {Clock} from '../../../shared/clock.js'
import {stage} from './stage.js'
import {stateHash,sheet} from './score.js'
import {simulation} from './score.js'
import {music} from './music.js'
import {panels} from './panels.js'

const $=id=>document.getElementById(id),template=document.body.cloneNode(true)
const arg=new URLSearchParams(location.search)
const json=async path=>{const res=await fetch(path);if(!res.ok)throw Error(path+' '+res.status);return res.json()}
const getData=Promise.all(['KNOBS.json','examples/replay.json'].map(json))
async function mount(){
 window.__READY__=false
 const [defs,demo]=await getData,controller=new AbortController(),{signal}=controller
 const audio=music(),model=simulation(defs),{k}=model
 const manual=arg.get('manual')==='1',clock=new Clock()
 let mode='game',frame,raf,previous,horizon=0
 const log=(level,message)=>{
  const p=document.createElement('div');p.className=level;p.textContent='['+model.view().tick+'] '+message
  const logs=$('logs');logs.prepend(p);if(logs.childElementCount>60)logs.lastChild.remove()
 }
 const dev=await makeRenderer(arg.get('backend')||'auto',log),r=dev.renderer
 const T=dev.nodes?await import('three/webgpu'):await import('three'),N=dev.nodes?await import('three/tsl'):null
 const view=$('view'),canvas=r.domElement
 canvas.id='stage';view.prepend(canvas)
 $('brand').textContent=BRAND_NAME
 document.body.classList.toggle('pure',arg.get('pure')==='1')
 clock.play(!manual)
 const st=await stage(T,N,r)
 function knob(key,value,save=true){
  if(key!=='scrollProgress'&&+value===k[key])return
  model.send(key,+value);horizon=model.view().tick
  ui.sync(save)
 }
 function resize(){
  const cinema=k.kioskMode&&document.body.classList.contains('pure')
  const w=cinema?3840:view.clientWidth,h=cinema?2160:view.clientHeight
  canvas.style.objectFit=cinema?'contain':'fill'
  if(w&&h){dev.resize(w,h,$('quality').value,manual||!!k.kioskMode);st.resize(w,h)}
 }
 function setMode(id){
  if(!['scene','game','xray','dissolve'].includes(id))throw Error('未知模式')
  document.body.dataset.mode=mode=id
  for(const b of $('modes').querySelectorAll('button'))b.classList.toggle('active',b.dataset.mode===id)
 }
 function step(){model.step(1,clock.running)}
 function seek(t){
  clock.play(false);clock.reset();audio.seek();model.seek(t);ui.sync(true)
 }
 function playRecord(data,play=false){
  model.load(play?{...data,tick:0}:data)
  audio.seek();clock.reset();clock.play(play)
  horizon=Math.max(data.tick,model.end)
  ui.sync(!manual)
 }
 const ui=panels({T,st,signal,audio,view,model,k,defs,clock,demo,manual,canvas,log,knob,resize,seek,playRecord,
  step,setMode,mode:()=>mode,togglePlane(){const p=1-model.view().plane;model.send('plane',p);setMode('dissolve');return p}})
 window.KNOBS=new Proxy(k,{set(_,name,value){if(!Object.hasOwn(defs,name))return false;knob(name,value);return true}})
 ui.init()
 if(arg.get('kiosk')==='1'){document.body.classList.add('pure');knob('kioskMode',1,false)}
 resize();st.camera('wide',true);setMode(mode)
 const ro=new ResizeObserver(resize);ro.observe(view)
 function draw(now=performance.now()){
  const v=model.view();horizon=Math.max(horizon,v.tick,model.end)
  audio.update(k,v,clock.running)
  st.place(k,v,mode)
  frame=dev.draw(st.scene,st.eye)
  ui.refresh(v,frame,previous===undefined?0:now-previous,horizon,dev.label)
  previous=now
 }
 function stats(){
  const v=model.view()
  let visibleTriangles=0
  st.scene.traverseVisible(o=>{
   if(!o.isMesh)return
   const g=o.geometry,n=Math.min(g.drawRange.count,g.index?.count??g.attributes.position.count)
   visibleTriangles+=Math.floor(n/3)*(o.isInstancedMesh?o.count:1)
  })
  return {mode,tick:v.tick,backend:dev.label.startsWith('WebGPU')?'webgpu':dev.nodes?'nodes':'webgl',
   width:canvas.width,height:canvas.height,eye:st.eye.position.toArray(),target:st.orbit.target.toArray(),
   pmrem:!!st.scene.environment?.isTexture,drawCalls:frame?.calls,triangles:frame?.tri,visibleTriangles,
   hash:stateHash(k,v,st.assets),progress:v.progress,act:v.act,angles:[v.horizontal,v.center,v.top],ce:v.ce,shoulder:st.rig.point(st.rig.shoulder).toArray(),arm:k.armElevation,eyes:st.rig.eyes?st.rig.point(st.rig.eyes).toArray():null}
 }
 function capture(id,tick=360,pose='wide'){
  document.body.classList.add('pure');document.body.classList.toggle('detail',pose!=='wide')
  const events=pose==='stress'?[{at:0,key:'armElevation',value:85},{at:0,key:'sessionSeconds',value:180}]:[]
  playRecord({version:1,hz:120,tick,events})
  setMode(id);resize();st.camera(pose,true);draw()
  return stats()
 }
 async function dispose(){
  cancelAnimationFrame(raf);ro.disconnect();controller.abort();ui.dispose()
  const before={...r.info.memory}
  await audio.dispose()
  const remaining=await st.release(k)
  await r.dispose()
  const after={...r.info.memory}
  if(r.isWebGLRenderer)r.forceContextLoss()
  canvas.remove()
  return {before,remaining,after,canvases:document.querySelectorAll('#stage').length,aborted:signal.aborted,audio:audio.count(),children:st.scene.children.length}
 }
 window.desk={stats,capture,dispose,model,stage:st,cue:()=>sheet(k,model.view(),st.assets),render:draw,seek,knob,mode:setMode,audio}
 function loop(now){clock.frame(now,step);if(!k.kioskMode||!clock.running||previous===undefined||now-previous>=16.1)draw(now);raf=requestAnimationFrame(loop)}
 $('wait').hidden=true
 log('info',dev.label+' · 展厅 '+st.assets.gallery.slice(0,14)+' · 人偶 '+st.assets.visitor.slice(0,14))
 if(!manual)loop(performance.now())
 else if(!arg.get('defer'))draw()
 window.__READY__=true
}
window.remount=async()=>{
 const result=await window.desk.dispose()
 document.body.replaceWith(template.cloneNode(true))
 await mount()
 return result
}
mount().catch(e=>{window.bootError=e;console.error(e);$('wait').hidden=false;$('wait').textContent='挂载出错 · '+e.message})
