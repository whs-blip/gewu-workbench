import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {visitor,releaseGraph,getBytes,digest} from './visitor.js'
import {optics} from './optics.js'
import {exhibition} from './art.js'
import {scales} from './scales.js'
import {softbox} from './studio.js'
import {cutaway} from './section.js'

const cameras={
 slit:[[3.33,1.9,4.3],[-3.4,3.28,-.4]],
 panel:[[2.5,2.13,1.53],[0,2.0,-4.68]],
 joint:[[2.45,1.81,.34],[.04,1.29,-.61]],
 base:[[4.30,1.06,10.45],[2.41,-.65,4.74]],
 aisle:[[4.79,2.12,5.32],[-.60,1.37,-3.34]],
 stress:[[2.11,1.84,.11],[.19,1.36,-.68]]
}
async function parse(bytes){
 const decoder=new DRACOLoader().setDecoderPath(new URL('../../../vendor/draco/',import.meta.url).href).setWorkerLimit(2)
 const glb=new GLTFLoader().setDRACOLoader(decoder)
 try{return await glb.parseAsync(bytes,'')}finally{decoder.dispose()}
}
export async function stage(T,N,r){
 const V=(...a)=>new T.Vector3(...a),scene=new T.Scene(),eye=new T.PerspectiveCamera(27,1,.06,110)
 const root=new T.Group();root.name='清水美术馆';scene.add(root)
 const orbit=new OrbitControls(eye,r.domElement)
 orbit.minDistance=.58;orbit.maxDistance=80;orbit.maxPolarAngle=2.62
 const fetchHall=getBytes('gallery').then(async b=>({node:(await parse(b)).scene,hash:digest(b)}))
 const fetchRig=getBytes('visitor_rig').then(b=>visitor(T,N,b,parse))
 const [hall,human,clearEnv]=await Promise.all([fetchHall,fetchRig,softbox(T,r,scene)])
 const bench=hall.node;bench.name='清水建筑剖面';root.add(bench)
 let casters=0
 bench.traverse(o=>{
  if(!o.isMesh)return
  o.receiveShadow=true
  if(/^(concrete|walnut|ink|black)$/i.test(o.material.name)&&casters<17){
   o.castShadow=true;casters++
  }
  if(o.material.name==='luminaire')o.material.emissiveIntensity=3
 })
 const art=exhibition(T,root,scene),light=optics(T,scene),guide=scales(T,scene)
 const slot=new T.Group();slot.name='肩臂工效人偶';root.add(slot);slot.add(human.wrapper)
 const assets={gallery:hall.hash,visitor:human.hash}
 let rig=human,cuts=await cutaway(T,!!N)
 r.toneMappingExposure=.95;scene.environmentIntensity=.32
 let active='wide',flight,ratio,last,signature='',drag=false,trails=0,closed=false
 function camera(id,snap=false){
  active=id
  if(!last&&id==='wide')return
  const [from,at]=id==='wide'?[last.eye,last.target]:cameras[id]
  const p=V(...from),target=V(...at)
  p.sub(target).multiplyScalar(Math.max(1,(id==='wide'?1.43:1.51)/eye.aspect)).add(target)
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
 function place(k,v,mode){
  const prev=last;last=v
  if(!prev&&active==='wide'||k.kioskMode||active==='wide'&&v.weights[0]!==prev?.weights[0])camera('wide',true)
  if(flight){
   const f=flight,a=Math.min(1,(performance.now()-f.t)/800),t=a*a*(3-2*a)
   eye.position.lerpVectors(f.from,f.p,t);orbit.target.lerpVectors(f.at,f.target,t)
   if(a>=1)flight=null
  }
  orbit.update();eye.updateMatrixWorld()
  rig.update(k,v)
  const sig=[mode,v.plane,k.cx,k.cy,k.cz,k.radius,k.azimuth,k.elevation,k.burn,k.noise].join()
  if(sig!==signature){cuts.apply(root,mode,k,v.plane);signature=sig}
  r.shadowMap.enabled=mode!=='xray'
  art.update(v,eye,mode);light(v,k,mode)
  guide.update(v,k,rig,mode==='xray',!!drag||v.tick<trails)
 }
 async function replace(bytes,k){
  const next=await visitor(T,N,bytes||await getBytes('visitor_rig'),parse)
  if(closed){releaseGraph(next.wrapper);return}
  const fresh=await cutaway(T,!!N)
  cuts.apply(root,'game',k,false);cuts.dispose();cuts=fresh
  slot.remove(rig.wrapper);releaseGraph(rig.wrapper)
  rig=next;slot.add(rig.wrapper);assets.visitor=rig.hash;signature=''
  return rig.builtin?'工业树脂人台':'外部关节模型'
 }
 const raycaster=new T.Raycaster(),floor=new T.Plane(V(0,1,0),0)
 function ray(e){
  const b=r.domElement.getBoundingClientRect()
  raycaster.setFromCamera({x:2*(e.clientX-b.x)/b.width-1,y:1-2*(e.clientY-b.y)/b.height},eye)
  return raycaster.ray
 }
 function start(e,k){
  if(e.button!==0||k.kioskMode)return false
  const ln=ray(e),ground=ln.intersectPlane(floor,V())
  const hit=slot.visible&&raycaster.intersectObject(rig.wrapper,true)[0]
  const pt=rig.point(rig.shoulder)
  const along=hit?.point.clone().sub(pt)
  if(hit&&(rig.arm.has(hit.object)||hit.object.isSkinnedMesh&&along.x>-.13&&along.length()<.78)){
   drag={type:'armElevation',pt,plane:new T.Plane(V(1,0,0),-pt.x),y:e.clientY,a:k.armElevation}
  }else if(hit||ground&&Math.abs(ground.x)<4.50&&Math.abs(ground.z)<4.78){
   drag={type:'viewDistance',offset:hit&&ground?k.viewDistance-4.68-ground.z:0}
  }else return false
  orbit.enabled=false;flight=null
  return true
 }
 function move(e){
  if(!drag)return
  const ln=ray(e)
  let value
  if(drag.type==='viewDistance'){
   const p=ln.intersectPlane(floor,V())
   if(p)value=p.z+4.68+drag.offset
  }else{
   const p=ln.intersectPlane(drag.plane,V())
   if(Math.abs(ln.direction.x)>.075&&p){
    p.sub(drag.pt);value=Math.atan2(-p.z,-p.y)*180/Math.PI
   }else value=drag.a+(drag.y-e.clientY)*.67
  }
  if(Number.isFinite(value))return [drag.type,value]
 }
 function stop(){
  if(drag)trails=last.tick+72
  drag=false;orbit.enabled=true
 }
 async function release(k){
  closed=true;orbit.dispose();cuts.apply(root,'game',k,false);cuts.dispose()
  if(r.backend?.device)await r.backend.device.queue.onSubmittedWorkDone()
  clearEnv();return releaseGraph(scene)
 }
 return {root,bench,scene,eye,orbit,assets,get rig(){return rig},get dragging(){return !!drag},camera,resize,place,start,move,stop,replace,release}
}
