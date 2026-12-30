import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {kit} from './kit.js'
import {softbox} from './studio.js'
import {book} from './folio.js'
import {labels} from './labels.js'
import {optic} from './optic.js'
import {cutaway} from './section.js'
import {surface,home,clamp} from './motion.js'

export const cameras={
 wide:[[5.59,14.89,20.23],[-.28,-.06,.07]],
 paper:[[-2.76,7.16,3.55],[-2.60,.22,-.13]],
 ledger:[[3.32,4.28,4.84],[3.23,1.12,-1.4]],
 coin:[[3.00,4.22,5.03],[2.54,.08,3.18]],
 mechanism:[[3.72,.53,10.46],[2.04,-.64,4.37]],
 lamp:[[-9.35,5.34,2.8],[-4.26,2,-3.21]],
 alert:[[4.92,5.39,6.18],[3.19,.91,-.827]]
}
export async function stage(T,N,r,sources){
 r.toneMappingExposure=.88
 const K=kit(T),{group,V}=K,scene=new T.Scene(),eye=new T.PerspectiveCamera(28,1,.035,110)
 const orbit=new OrbitControls(eye,r.domElement)
 orbit.minDistance=1.27;orbit.maxDistance=61;orbit.maxPolarAngle=Math.PI*.898
 const root=group(scene,'校勘光桌'),ray=new T.Raycaster()
 let active='wide',width,ratio=0,motion
 function camera(id,snap=false){
  active=id
  let [from,at]=cameras[id]
  const p=V(...from),t=V(...at),d=Math.max(1,(id==='wide'?1.49:1.38)/eye.aspect)
  p.sub(t).multiplyScalar(d).add(t)
  if(snap){
   motion=null;eye.position.copy(p);orbit.target.copy(t);orbit.update();eye.updateMatrixWorld()
  }else motion={from:eye.position.clone(),target:orbit.target.clone(),p,t,start:performance.now()}
 }
 orbit.addEventListener('start',()=>{motion=null;active=null})
 function resize(w,h){
  if(ratio===w/h)return
  eye.aspect=ratio=w/h;eye.updateProjectionMatrix()
  if(active)camera(active,true)
 }
 const clearEnv=await softbox(T,r,scene)
 const decoder=new DRACOLoader().setDecoderPath(new URL('../../../vendor/draco/',import.meta.url).href).setWorkerLimit(3)
 const loader=new GLTFLoader().setDRACOLoader(decoder)
 const [data,pages,cut]=await Promise.all([loader.loadAsync('./assets/bench.glb'),book(K,N,root),cutaway(T,!!N)])
 decoder.dispose()
 const bench=data.scene;bench.name='胡桃木灯箱 · 截面';root.add(bench)
 const toned=new Set(),lit={},lever=bench.getObjectByName('lever')
 bench.traverse(o=>{
  if(!o.isMesh)return
  o.receiveShadow=true
  let m=o.material
  if(!toned.has(m)&&['walnut','burl'].includes(m.name)){m.color.multiplyScalar(.55);toned.add(m)} 
  if(['led','diffuser','lightbox','bulb'].includes(m.name))lit[m.name]=m
  if(['articulated','measure','lever','bristles'].includes(o.parent.name)&&!['bulb','bristle'].includes(m.name))o.castShadow=true
 })
 const plates=labels(K,root)
 const lens=optic(K,root,scene,pages,plates,sources.find(s=>s.id==='F4'))
 const shade=K.shade(scene,0,.63,-1.85,18,13,.89)
 shade.material.color.set(0x100902)
 const fill=new T.HemisphereLight(0xfff6eb,0xe5a372,.46)
 const key=new T.DirectionalLight(0xffeddf,1.06);key.position.set(-5,9,7)
 key.castShadow=true;key.shadow.mapSize.set(1024,1024)
 Object.assign(key.shadow.camera,{near:1,far:38,left:-8.9,right:8.9,top:8.8,bottom:-8.8})
 key.shadow.normalBias=.009;key.shadow.bias=-.00023;key.shadow.radius=1.8
 const edge=new T.DirectionalLight(0xc5dbff,1.28);edge.position.set(6,4,-8)
 const lamp=new T.SpotLight(0xffb05c,29,8,.805,.64,2)
 lamp.position.set(-3.94,2.77,-2.60);lamp.target.position.set(-3.14,0,-1.63)
 const bounce=new T.PointLight(0xffc57d,2,6,2);bounce.position.copy(lamp.position)
 const rim=new T.PointLight(0xffc28f,4.8,11,1.5);rim.position.set(1.7,1.38,7.4)
 scene.add(fill,key,edge,lamp,lamp.target,bounce,rim)
 const spot=K.painted(128,128)
 const grad=spot.ctx.createRadialGradient(64,64,1,64,64,64)
 grad.addColorStop(0,'#fff');grad.addColorStop(.19,'#fff6');grad.addColorStop(1,'#fff0')
 spot.ctx.fillStyle=grad;spot.ctx.fillRect(0,0,128,128)
 const aura=new T.Sprite(new T.SpriteMaterial({map:spot.map,color:0xffb045,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}))
 aura.position.set(-3.93,2.81,-2.53);aura.scale.setScalar(2.04);scene.add(aura)
 const shifts=group(scene,'透视 · 导光层与传动层')
 const cyan=new T.MeshBasicMaterial({color:0x44d6ff,transparent:true,opacity:.63,depthWrite:false})
 const amber=new T.MeshBasicMaterial({color:0xffbb65,transparent:true,opacity:.73,depthWrite:false})
 for(let y of [-.13,-.69,-1.29]){
  for(const s of [-1,1]){
   K.bar(shifts,cyan,[-6.24,y,s*4.75],[6.24,y,s*4.75],.012)
   K.bar(shifts,cyan,[s*6.24,y,-4.75],[s*6.24,y,4.75],.012)
  }
 }
 for(let i=0;i<5;i++)K.bar(shifts,amber,[-5.85,-.55-i*.078,4.51],[5.86,-.55-i*.078,4.51],.012)
 K.bake(shifts)
 let turnAt=-1000,turnDir=0,sign='',pickIndex=2
 function inspect(v,i,snap=false,where){
  pickIndex=clamp(i,0,v.rows.length-1)
  const row=v.rows[pickIndex],s=v.sources.find(x=>x.id===row?.sourceId)
  if(where)lens.aim(where.page,where.u,where.v,snap)
  else if(s)lens.aim(s.page,s.u,s.v,snap)
  else lens.aim('right',.7,.45,snap)
  return pickIndex
 }
 function hit(x,y,v){
  ray.setFromCamera({x,y},eye)
  if(ray.intersectObject(lever,true).length)return {lever:true}
  const h=ray.intersectObjects(Object.entries(lens.targets).filter(([k])=>k!=='custom'||v.sources.length>6).map(x=>x[1]),false)[0]
  if(!h?.uv)return null
  const page=h.object.userData.surface,u=h.uv.x,q=1-h.uv.y
  let idx=pickIndex
  if(page==='label')idx=plates.indexAt(q,v.rows.length)
  else{
   let min=Infinity
   for(const [j,row]of v.rows.entries()){
    const src=v.sources.find(x=>x.id===row.sourceId)
    if(src?.page===page){
     const d=Math.hypot(src.u-u,src.v-q)
     if(d<min){idx=j;min=d}
    }
   }
  }
  return {idx,where:{page,u,v:q}}
 }
 function place(k,v,mode,plane){
  if(motion){
   const a=clamp((performance.now()-motion.start)/810,0,1),q=a*a*(3-2*a)
   eye.position.lerpVectors(motion.from,motion.p,q);orbit.target.lerpVectors(motion.target,motion.t,q)
   if(a===1)motion=null
  }
  orbit.update();eye.updateMatrixWorld()
  const x=mode==='xray',time=v.tick/120
  pickIndex=clamp(pickIndex,0,v.rows.length-1)
  plates.repaint(v,pickIndex)
  const next=[mode,plane,k.cx,k.cy,k.cz,k.radius,k.azimuth,k.elevation,k.noise,k.burn].join('|')
  if(next!==sign){cut.apply(root,mode,k,plane);sign=next}
  for(const obj of [key,edge,fill,lamp,bounce,rim])obj.visible=!x
  r.shadowMap.enabled=!x
  shifts.visible=x
  aura.visible=mode==='game'||mode==='scene';shade.visible=!x
  aura.material.opacity=.61*k.lampWarmth
  lamp.intensity=19*k.lampWarmth;bounce.intensity=1.54*k.lampWarmth
  const gain=k.backlightLux/690
  lit.lightbox.emissiveIntensity=.74*gain;lit.diffuser.emissiveIntensity=1.14*gain
  lit.led.emissiveIntensity=3.6*gain;lit.bulb.emissiveIntensity=3.1*k.lampWarmth
  const t=clamp((v.tick-turnAt)/59,0,1)
  lever.rotation.x=Math.sin(Math.PI*t)*turnDir*.60
  lens.update(v.tick,k,v,pickIndex,mode,eye)
 }
 async function release(k){
  orbit.dispose();cut.apply(root,'game',k,false);cut.dispose()
  if(r.backend?.device)await r.backend.device.queue.onSubmittedWorkDone()
  const owned=new Set([pages.grain])
  scene.traverse(o=>{
   if(o.geometry)owned.add(o.geometry)
   if(o.shadow)o.shadow.dispose()
   for(const m of [].concat(o.material||[])){
    owned.add(m)
    for(const t of Object.values(m))if(t?.isTexture)owned.add(t)
   }
  })
  let count=0
  for(const o of owned){
   o.addEventListener('dispose',()=>count++);o.dispose();o.image?.close?.()
  }
  clearEnv();root.clear();scene.clear()
  return owned.size-count
 }
 return {root,bench,lens,scene,eye,orbit,resize,camera,place,release,inspect,hit,turn(t,dir){turnAt=t;turnDir=dir},
  get selected(){return pickIndex}}
}
