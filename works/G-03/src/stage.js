import {structure,points} from './structure.js'
import {lighting,softbox} from './light.js'
import {cutaway} from './coats.js'
import {xray} from './xray.js'
export const poses={
 wide:[[9.22,7.68,29.9],[0,2.11,0]],
 table:[[.34,2.06,6.989],[-.43,1.071,3.065]],
 shelf:[[2.45,1.75,4.78],[2.86,1.67,1.12]],
 door:[[1.09,4.967,9.614],[0,4.74,2.81]],
 actor:[[.55,1.644,4.255],[.13,1.296,2.081]],
 cellar:[[.77,-.186,10],[0,-.599,5.08]],
 ledger:[[-1.18,2.335,4.09],[-1.20,1.065,3.338]],
 seal:[[.40,2.025,3.738],points.seal],
 ash:[[2.68,2,3.74],[2.68,.84,3.088]]
}

const alias={home:'wide',desk:'table',vault:'door',books:'shelf',keeper:'actor'}
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
export async function loadStage(T,N,proc,kb,ink,r){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(27,1,.025,108)
 const root=new T.Group();root.name='藏书阁 · 建筑与陈设';scene.add(root)
 const releaseEnv=await softbox(T,r,scene)
 const model=await structure(T,root),light=lighting(T,scene),finish=await cutaway(T,!!N)
 const diagram=xray(T,scene),V=(...v)=>new T.Vector3(...v)
 const target=V(),ray=new T.Raycaster()
 model.actor.root.addEventListener('swap',()=>finish.forget(model.actor.root))
 const bands=['public','clue','secret'].map(t=>kb.filter(x=>x.tier===t).length)
 let current='wide',anim,disposed=false,sign='',last,k,prev=''
 function move(name='home',jump=false){
  if(['x','y','z'].includes(name))return align('xyz'.indexOf(name))
  name=alias[name]||name
  current=name
  const [eye,at]=poses[name],t=V(...at),p=V(...eye)
  const d=Math.max(1,1.39/camera.aspect)
  p.sub(t).multiplyScalar(d).add(t)
  if(jump){camera.position.copy(p);target.copy(t);camera.lookAt(t);anim=null}
  else anim={start:performance.now(),a:camera.position.clone(),b:target.clone(),p,t}
 }

 function resize(aspect){
  if(aspect===camera.aspect&&camera.position.length())return
  camera.aspect=aspect;camera.updateProjectionMatrix()
  if(current)move(current,true)
 }
 function zoom(n){
  current=null;anim=null
  const off=camera.position.clone().sub(target)
  camera.position.copy(off.setLength(T.MathUtils.clamp(off.length()*Math.exp(n*.001),.33,47))).add(target)
 }
 function orbit(dx,dy,w=0){
  if(w)return zoom(w)
  current=null;anim=null
  let b=new T.Spherical().setFromVector3(camera.position.clone().sub(target))
  b.theta-=dx*.005;b.phi=T.MathUtils.clamp(b.phi+dy*.005,.058,2.78)
  camera.position.setFromSpherical(b).add(target)
 }
 function align(i){
  const p=target.clone();p.setComponent(i,p.getComponent(i)+camera.position.distanceTo(target))
  current=null;anim={start:performance.now(),a:camera.position.clone(),b:target.clone(),p,t:target.clone()}
 }

 function hit(x,y){
  ray.setFromCamera(new T.Vector2(x,y),camera)
  return ray.intersectObjects(Object.values(model.props.targets),true)[0]?.object.userData.clue
 }
 function telemetry(s){
  const id=[s.state,s.rt.blocked,s.rt.tested,s.rt.leaked,k.circuitTimeoutMs,k.networkOffline,k.simulatedLatencyMs,s.last?.channel].join('|')
  if(id===prev)return
  prev=id
  const route=k.networkOffline?'断网 · 离线树':k.simulatedLatencyMs>k.circuitTimeoutMs?'超时 · 离线树':'本地规则'
  const cards=[
   ['01　权限锁　/　FSM',s.state+'　'+['戒备','察验','契合','启阁'][s.trustLevel],'hasArchiveProof = '+s.hasArchiveProof],
   ['02　红队　/　AUDIT','拦截 '+s.rt.blocked+' ／ '+s.rt.tested,'敏感令牌泄露　'+s.rt.leaked],
   ['03　熔断　/　CHANNEL',route,'阈值 '+(k.circuitTimeoutMs/1000).toFixed(2)+' s　延迟 '+k.simulatedLatencyMs+' ms'],
   ['04　分层　/　INDEX','公开 '+bands[0]+'　物证 '+bands[1]+'　密阁 '+bands[2],s.hasArchiveProof?'三证齐备　密阁可读':'生成前剥离密阁条目']
  ]
  ink.replaceChildren(...cards.map(items=>{
   const panel=document.createElement('section')
   items.forEach((txt,i)=>{const el=document.createElement(['small','b','span'][i]);el.textContent=txt;panel.append(el)})
   return panel
  }))
 }
 function place(m,state){
  const {s}=m,p=m.pose(),mode=state.mode,plane=state.plane,now=performance.now()
  k=m.k
  if(anim){
   let a=Math.min(1,Math.max(0,(now-anim.start)/924));a=a*a*(3-2*a)
   camera.position.lerpVectors(anim.a,anim.p,a);target.lerpVectors(anim.b,anim.t,a)
   if(a>=1)anim=null
  }
  camera.lookAt(target);camera.updateMatrixWorld()

  const u=s.hasArchiveProof?(s.tick-s.unlockTick)/120:-10
  let age=(s.tick-(s.last?.tick??0))/120,gesture='idle'
  if(s.last?.blocked&&age<1.8)gesture='refuse'
  else if(s.last?.channel==='现场'&&age<1.25)gesture='point'
  else if(u>=1.25&&u<3.625){gesture='bow';age=u-1.25}
  // 原版末轮在 0.94 s 到位，门从 0.86 s 开始，退闩只取凸轮的前段行程。
  last={...s,time:s.tick/120,history:s.logs,age,gesture,locks:p.locks.map(x=>x*2/Math.PI),
    open:p.open,drive:.35*p.rod+.65*p.open,bolts:[0,1,2].map(i=>smooth((u-.45-.14*i)/.13))}
  const next=[mode,plane,k.cx,k.cy,k.cz,k.radius,k.azimuth,k.elevation,k.noise,k.burn,model.actor.info.serial].join('|')
  if(next!==sign){finish.apply(model,mode,k,plane);sign=next}
  diagram.root.visible=mode==='xray';r.shadowMap.enabled=!diagram.root.visible
  model.update(last,k);light.update(last,k,mode);scene.updateMatrixWorld(true)
  if(diagram.root.visible){
   diagram.update(last,k,camera,model.locks.map(a=>a.wheel.getWorldPosition(V())))
   telemetry(s)
  }
 }
 function inspect(){
  let triangles=0,meshes=0
  scene.traverseVisible(o=>{
   if(o.isMesh&&o.geometry?.attributes.position){triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);meshes++}
  })

  return {visibleTriangles:triangles,meshes,info:{...model.actor.info},books:model.stack.count,pmrem:!!scene.environment?.isTexture,asset:model.asset}
 }
 async function dispose(){
  if(disposed)return
  disposed=true
  if(k)finish.apply(model,'game',k,false);finish.dispose()
  model.release()
  const pool=new Set()
  scene.traverse(o=>{
   if(o.geometry)pool.add(o.geometry)
   if(o.isInstancedMesh)pool.add(o)
   if(o.shadow)o.shadow.dispose()
   if(o.material)for(let mat of [].concat(o.material)){
    pool.add(mat)
    for(let v of Object.values(mat))if(v?.isTexture)pool.add(v)
   }
  })
  let released=0
  for(const o of pool){o.addEventListener('dispose',()=>released++,{once:true});o.dispose();o.image?.close?.()}
  releaseEnv();root.clear();scene.clear()
  if(r.backend?.device)await r.backend.device.queue.onSubmittedWorkDone()

  return {remaining:pool.size-released,objects:pool.size}
 }
 return {root,eye:camera,look:target,scene,move,resize,hit,orbit,place,inspect,dispose,model,
  actor:model.actor,ladder:model.ladder,audit:()=>model.audit(last)}
}
