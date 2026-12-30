import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {kit} from './kit.js'
import {softbox} from './studio.js'
import {cutaway} from './section.js'
import {instrument} from './instrument.js'
import {airflow} from './vent.js'

const cameras={
 wide:[[10.05,11.58,33.94],[0,3.27,0]],
 rose:[[4.32,8.70,15.35],[3.34,7.31,.23]],
 ward:[[2.30,6.7,14.25],[0,1.35,-.51]],
 drain:[[5.99,1.41,11.36],[2.66,-.67,4.94]],
 tools:[[.12,2.94,-.24],[-.465,1.19,-2.78]],
 modern:[[1.45,8.41,16.48],[0,7.52,.31]],
 linear:[[4.32,8.70,15.35],[3.34,7.31,.23]]
}
export async function stage(T,N,r,L){
 const K=kit(T),{V,group}=K,scene=new T.Scene(),eye=new T.PerspectiveCamera(27,1,.08,107)
 const orbit=new OrbitControls(eye,r.domElement),root=group(scene,'斯库台 · 教学剖面'),caster=new T.Raycaster()
 let active='wide',flight,ratio
 orbit.minDistance=1.08;orbit.maxDistance=70;orbit.maxPolarAngle=2.68
 function camera(id,snap=false){
  const [from,at]=cameras[id]
  active=id
  const p=V(...from),target=V(...at)
  p.sub(target).multiplyScalar(Math.max(1,(id==='wide'?1.16:1.35)/eye.aspect)).add(target)
  if(snap){
   flight=null;eye.position.copy(p);orbit.target.copy(target);orbit.update();eye.updateMatrixWorld()
  }else flight={from:eye.position.clone(),at:orbit.target.clone(),p,target,t:performance.now()}
 }
 orbit.addEventListener('start',()=>{active=flight=null})
 function resize(w,h){
  if(w/h===ratio)return
  ratio=eye.aspect=w/h;eye.updateProjectionMatrix()
  if(active)camera(active,true)
 }
 const decoder=new DRACOLoader().setDecoderPath(new URL('../../../vendor/draco/',import.meta.url).href).setWorkerLimit(2)
 const glb=new GLTFLoader().setDRACOLoader(decoder)
 const loading=glb.loadAsync('./assets/ward.glb').finally(()=>decoder.dispose())
 const clearEnv=await softbox(T,r,scene)
 const cuts=await cutaway(T,!!N),dial=instrument(K,N,root,L)
 const bench=(await loading).scene
 root.add(bench);bench.name='病房 · 铁床与卫生设施'
 r.toneMappingExposure=.99
 scene.environmentIntensity=.48
 const windows=[],clay=bench.getObjectByName('silt'),panes=new Set(),flames=new Set()
 for(let i=0;i<4;i++)for(const side of ['L','R']){
  const wing=bench.getObjectByName('window'+i+side)
  if(!wing)throw Error('缺窗扇 '+i+side)
  windows.push({wing,initial:wing.quaternion.clone(),i,sign:side==='L'?-1:1})
 }
 const yAxis=V(0,1,0),q=new T.Quaternion()
 const activeShadow=new Set()
 bench.traverse(o=>{
  if(!o.isMesh)return
  o.receiveShadow=true
  const m=o.material
  if(m.name==='glass'){panes.add(m);m.transparent=true;m.depthWrite=false;m.forceSinglePass=true}
  if(m.name==='flame')flames.add(m)
  if(['iron','ironwork','linen','oak','wood','blanket','bed','frame','brick'].includes(m.name)&&activeShadow.size<10&&o.geometry.attributes.position.count<116000){
   activeShadow.add(o);o.castShadow=true
  }
 })
 const floor=K.shade(scene,.05,0,-1.99,19,15,.91);floor.material.color.set(0x100e15)
 const key=new T.DirectionalLight(0xffe6cf,2.05);key.position.set(-5,13,5)
 const cool=new T.DirectionalLight(0xc2e6ff,1.1);cool.position.set(4,6,-6)
 const ambient=new T.HemisphereLight(0xeef6ff,0xae7357,.6)
 key.castShadow=true;key.shadow.mapSize.set(1024,1024)
 Object.assign(key.shadow.camera,{left:-9,right:9,top:10,bottom:-7,near:.1,far:36})
 key.shadow.camera.updateProjectionMatrix();key.shadow.bias=-.00032;key.shadow.normalBias=.006
 const face=new T.DirectionalLight(0xeafaff,1);face.position.set(5,1,7)
 const top=new T.PointLight(0xffe4cc,13,11,1.7);top.position.set(0,4.67,1.4)
 const lamps=[V(-1.25,1.35,-2.86),V(2.25,1.35,2.78)].map(p=>{
  const light=new T.PointLight(0xff9f49,4,4.25,1.74);light.position.copy(p);return light
 })
 const sky=new T.PointLight(0xdff5ff,8,13,1.57);sky.position.set(0,2.85,-3.83)
 const lights=[ambient,key,cool,face,top,...lamps,sky]
 scene.add(...lights)
 const flow=airflow(K,scene,lamps)
 let sig=''
 function place(k,v,mode){
  if(flight){
   const f=flight,a=Math.min(1,(performance.now()-f.t)/870),t=a*a*(3-2*a)
   eye.position.lerpVectors(f.from,f.p,t);orbit.target.lerpVectors(f.at,f.target,t)
   if(a>=1)flight=null
  }
  orbit.update();eye.updateMatrixWorld()
  const debug=mode==='xray',clean=v.air,brightness=k.clinicalLight
  const sign=[mode,v.plane,k.cx,k.cy,k.cz,k.radius,k.azimuth,k.elevation,k.burn,k.noise].join()
  if(sig!==sign){cuts.apply(root,mode,k,v.plane);sig=sign}
  r.shadowMap.enabled=!debug&&activeShadow.size>0
  floor.visible=!debug
  for(const light of lights)light.visible=!debug
  key.intensity=1.43*brightness;cool.intensity=.97*brightness;face.intensity=.66*brightness
  top.intensity=(9+13*clean)*brightness;sky.intensity=(1.2+24*clean)*brightness
  ambient.intensity=.5+.22*clean
  for(const [i,l]of lamps.entries())l.intensity=4.4+.14*Math.sin(v.tick/9+i)+.08*Math.sin(v.tick/3+i)
  for(const mat of flames)mat.emissiveIntensity=3.9+.21*Math.cos(v.tick/11)
  for(const {wing,initial,sign,i}of windows){
   const a=Math.min(1,Math.max(0,clean*1.54-i*.18))
   wing.quaternion.copy(initial).multiply(q.setFromAxisAngle(yAxis,sign*1.29*a))
  }
  for(const m of panes)m.opacity=.925-.62*clean
  clay.scale.y=Math.max(.015,1-clean)
  flow.update(v,mode,eye)
  dial.update(v,k,mode)
 }
 function hit(x,y){
  if(!dial.main.visible)return null
  caster.setFromCamera({x,y},eye);return dial.hit(caster.ray)
 }
 async function release(k){
  orbit.dispose();cuts.apply(root,'game',k,false);cuts.dispose()
  if(r.backend?.device)await r.backend.device.queue.onSubmittedWorkDone()
  const owned=new Set()
  scene.traverse(o=>{
   if(o.isInstancedMesh)owned.add(o)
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
 return {root,bench,dial,scene,orbit,eye,resize,camera,place,hit,release,windows,clay}
}
