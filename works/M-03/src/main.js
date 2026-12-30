import {makeRenderer} from '../../../shared/renderer.js'
import {BRAND_NAME} from '../../../portal/brand.js'
import {Clock} from '../../../shared/clock.js'
import {stage} from './stage.js'
import {createLedger} from './ledger.js'
import {simulation} from './simulation.js'
import {music} from './music.js'
import {panels} from './panels.js'

const $=id=>document.getElementById(id),template=document.body.cloneNode(true)
const arg=new URLSearchParams(location.search)
const json=async path=>{const res=await fetch(path);if(!res.ok)throw Error(path+' '+res.status);return res.json()}
const getData=Promise.all(['KNOBS.json','src/nightingale-1858.json','examples/replay.json'].map(json))
async function mount(){
 window.__READY__=false
 const [defs,source,demo]=await getData,controller=new AbortController(),{signal}=controller
 const L=createLedger(source),audio=music(L),model=simulation(defs,L,i=>audio.note(i)),{k}=model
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
 const st=await stage(T,N,r,L)
 function knob(key,value,save=true){
  if(key==='monthIndex'&&value===k.monthIndex&&!model.view().tour)return
  model.send(key,+value);horizon=model.view().tick
  ui.sync(save);audio.update(k.volume,clock.running)
 }
 function resize(){
  const {clientWidth:w,clientHeight:h}=view
  if(w&&h){dev.resize(w,h,$('quality').value,manual);st.resize(w,h)}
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
 const ui=panels({T,st,signal,audio,view,model,k,defs,clock,demo,manual,canvas,log,L,knob,resize,seek,playRecord,
  step,setMode,mode:()=>mode,togglePlane(){const p=1-model.view().plane;model.send('plane',p);setMode('dissolve');return p}})
 const off=L.subscribe(s=>{
  if(s.tampered)audio.seek()
  log(s.tampered?'error':'info',(s.tampered?'校验失败，隔离修改副本，保留已签发数据。':'原始账本校验通过。')+s.hash)
 })
 window.KNOBS=new Proxy(k,{set(_,name,value){if(!Object.hasOwn(defs,name))return false;knob(name,value);return true}})
 ui.init();resize();st.camera('wide',true);setMode(mode)
 const ro=new ResizeObserver(resize);ro.observe(view)
 function draw(now=performance.now()){
  const v=model.view();horizon=Math.max(horizon,v.tick,model.end)
  audio.update(k.volume,clock.running&&!v.tamper)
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
   hash:v.hash,month:v.month.date,tampered:v.tamper,encoding:v.encoding,layout:v.layout,lf:v.lf,air:v.air,windows:st.windows.map(w=>w.wing.quaternion.toArray())}
 }
 function capture(id,tick=360,pose='wide'){
  document.body.classList.add('pure');document.body.classList.toggle('detail',pose!=='wide')
  const events=[{at:0,key:'monthIndex',value:pose==='ward'?15:9}]
  if(pose==='modern')events.push({at:0,key:'layoutMode',value:1})
  if(pose==='linear')events.push({at:0,key:'encodingMode',value:1})
  playRecord({version:1,hz:120,tick,events})
  setMode(id);resize();st.camera(pose,true);draw()
  return stats()
 }
 async function dispose(){
  cancelAnimationFrame(raf);ro.disconnect();controller.abort();off();ui.dispose()
  const before={...r.info.memory}
  await audio.dispose()
  const remaining=await st.release(k)
  await r.dispose()
  const after={...r.info.memory}
  if(r.isWebGLRenderer)r.forceContextLoss()
  canvas.remove()
  return {before,remaining,after,canvases:document.querySelectorAll('#stage').length,aborted:signal.aborted,audio:audio.count(),children:st.scene.children.length}
 }
 window.desk={stats,capture,dispose,model,stage:st,ledger:L,render:draw,seek,knob,mode:setMode,audio}
 function loop(now){clock.frame(now,step);draw(now);raf=requestAnimationFrame(loop)}
 $('wait').hidden=true
 log('info',dev.label+' · '+L.rows.length+' 个月已校验 · '+L.view().hash)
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
