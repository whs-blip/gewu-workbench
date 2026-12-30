import {makeRenderer} from '../../../shared/renderer.js'
import {BRAND_NAME} from '../../../portal/brand.js'
import {Clock} from '../../../shared/clock.js'
import {stage} from './stage.js'
import {createCurator} from './curator.js'
import {soundscape} from './sound.js'
import {mountEditor} from './editor.js'
import {panels} from './panels.js'

const $=id=>document.getElementById(id),template=document.body.cloneNode(true)
const url=new URL(location.href),arg=url.searchParams
const json=async path=>{const res=await fetch(path);if(!res.ok)throw Error(path+' '+res.status);return res.json()}
const getData=Promise.all(['KNOBS.json','src/sources.json','examples/replay.json'].map(json))
async function mount(){
 window.__READY__=false
 const [defs,sources,demo]=await getData,controller=new AbortController(),{signal}=controller
 const k=Object.fromEntries(Object.entries(defs).map(([key,d])=>[key,d.default]))
 const manual=arg.get('manual')==='1',clock=new Clock(),audio=soundscape(),model=createCurator(sources)
 let mode='game',plane=false,frame,raf,previous,horizon=0
 const log=(level,message)=>{
  const p=document.createElement('div');p.className=level;p.textContent='['+model.view().tick+'] '+message
  const logs=$('logs');logs.prepend(p);if(logs.childElementCount>70)logs.lastChild.remove()
 }
 const dev=await makeRenderer(arg.get('backend')||'auto',log),r=dev.renderer
 const T=dev.nodes?await import('three/webgpu'):await import('three'),N=dev.nodes?await import('three/tsl'):null
 const view=$('view'),canvas=r.domElement
 canvas.id='stage';view.prepend(canvas)
 $('brand').textContent=BRAND_NAME
 document.body.classList.toggle('pure',arg.get('pure')==='1')
 clock.play(!manual)
 const st=await stage(T,N,r,sources)
 const editor=mountEditor($('editor'),model,{focus,knob})
 function focus(i,where,snap=false){
  const v=model.view(),changed=st.selected!==i
  editor.focus(st.inspect(v,i,snap||!clock.running,where))
  if(changed&&!snap)audio.play(v.rows[i]?.sourceId?'focus':'alert')
 }
 function knob(key,value,save=true){
  const d=defs[key]
  if(!d||!Number.isFinite(+value))throw Error('参数格式错误')
  const num=Math.min(d.max,Math.max(d.min,d.min+Math.round((+value-d.min)/d.step)*d.step))
  k[key]=Number(num.toFixed(6))
  if(key==='colorblindSafe'&&k[key]!==model.view().safe)model.send({type:'safe',value:k[key]})
  if(key==='uiChaosState'&&k[key]!==model.view().chaos)model.send({type:'chaos',value:k[key]})
  ui.sync(save)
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
 function step(){model.step();st.lens.step(1)}
 function seek(t){
  clock.play(false);clock.reset();audio.seek();model.seek(t)
 }
 function playRecord(data,play=false){
  audio.seek();clock.reset();clock.play(play)
  horizon=Math.max(data.tick,data.events.at(-1)?.at||0)
  model.load(play?{...data,tick:0}:data)
 }
 const ui=panels({T,st,signal,audio,view,model,k,defs,clock,demo,manual,canvas,log,focus,knob,resize,seek,playRecord,
  step,setMode,mode:()=>mode,togglePlane(){plane=!plane;setMode('dissolve');return plane}})
 const off=model.subscribe((v,e)=>{
  const nav=['seek','playback','stream','ready'].includes(e.type)
  const changed=k.uiChaosState!==v.chaos||k.colorblindSafe!==v.safe
  k.uiChaosState=v.chaos;k.colorblindSafe=v.safe
  if(changed)ui.sync(!manual)
  if(!nav){
   horizon=v.tick
   audio.play(e.type)
   if(e.type==='chaos'&&v.chaos===1&&!manual)clock.play(true)
   log('info',e.type+' · '+v.phase+' · '+v.hash.slice(0,16))
  }
  if(e.type==='seek')st.turn(v.tick,0)
  if(e.type==='undo'||e.type==='redo')st.turn(v.tick,e.type==='undo'?1:-1)
  if(['task','seek','playback','ready','add','cite','undo','redo','approve','cancel'].includes(e.type))
   focus(['cite','add'].includes(e.type)?v.rows.length-1:e.type==='task'?0:2,null,nav)
 })
 window.KNOBS=new Proxy(k,{set(_,name,value){knob(name,value);return true}})
 ui.init();editor.focus(st.selected);resize();st.camera('wide',true);setMode(mode)
 const ro=new ResizeObserver(resize);ro.observe(view)
 function draw(now=performance.now()){
  const v=model.view();horizon=Math.max(horizon,v.tick)
  audio.update(k.volume,clock.running)
  st.place(k,v,mode,plane)
  frame=dev.draw(st.scene,st.eye)
  ui.refresh(v,frame,previous===undefined?0:now-previous,horizon,dev.label)
  previous=now
 }
 function stats(){
  const v=model.view()
  let visibleTriangles=0
  st.scene.traverseVisible(o=>{
   if(!o.isMesh)return
   const g=o.geometry
   const n=Math.min(g.drawRange.count,g.index?.count??g.attributes.position.count)
   visibleTriangles+=Math.floor(n/3)*(o.isInstancedMesh?o.count:1)
  })
  return {mode,tick:v.tick,backend:dev.label.startsWith('WebGPU')?'webgpu':dev.nodes?'nodes':'webgl',
   width:canvas.width,height:canvas.height,eye:st.eye.position.toArray(),target:st.orbit.target.toArray(),
   pmrem:!!st.scene.environment?.isTexture,drawCalls:frame?.calls,triangles:frame?.tri,visibleTriangles,
   hash:v.hash,phase:v.phase,source:v.rows[st.selected]?.sourceId,rate:v.rate,blocked:v.blocked,contrast:v.contrast,chaos:v.chaosName,lens:st.lens.state().p}
 }
 function capture(id,tick=360,pose='wide'){
  document.body.classList.add('pure');document.body.classList.toggle('detail',pose!=='wide')
  playRecord({...demo,tick,...(pose==='alert'?{events:[{at:30,event:{type:'task',index:2}}]}:{})})
  focus(pose==='paper'?0:2,null,true)
  setMode(id);resize();st.camera(pose,true);draw()
  return stats()
 }
 async function dispose(){
  cancelAnimationFrame(raf);ro.disconnect();controller.abort();off();editor.dispose()
  const before={...r.info.memory}
  await audio.dispose()
  const remaining=await st.release(k)
  await r.dispose()
  const after={...r.info.memory}
  if(r.isWebGLRenderer)r.forceContextLoss()
  canvas.remove()
  return {before,remaining,after,canvases:document.querySelectorAll('#stage').length,aborted:signal.aborted,audio:audio.count()}
 }
 window.desk={stats,capture,dispose,model,stage:st,render:draw,focus,seek,knob,mode:setMode,audio}
 function loop(now){clock.frame(now,step);draw(now);raf=requestAnimationFrame(loop)}
 $('wait').hidden=true
 log('info',dev.label+' · '+sources.length+' 条依据已装入')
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
