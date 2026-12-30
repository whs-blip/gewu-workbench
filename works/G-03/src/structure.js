import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js'
import {keeper} from './source.js'
import {clues} from './clues.js'
export const points={ledger:[-1.2,1.065,3.30],seal:[.39,1.065,3.02],ash:[2.68,.84,3.05]}
const A=path=>new URL('../assets/'+path,import.meta.url).href
export function generator(seed){
 return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
function shelves(T,cases,map){
 const rand=generator(137),list=[]
 for(const [x,y,z,w,h,d]of cases){
  const n=Math.floor(h/.039-rand()*2)
  const wid=w*(.81+.15*rand()),depth=d*(.8+.18*rand())
  const dy=.038*(1+.13*rand()),off=rand()*.06-.03
  for(let i=0;i<n;i++)list.push({x:x+off+rand()*.024,y:y+(i+.5)*dy,z:z+.024*rand(),w:wid,h:dy,d:depth,a:rand()*.083-.041,i})
 }
 const gs=[]
 function volume(color,x,y,z,w,h,d){
  const g=new T.BoxGeometry(w,h,d);g.translate(x,y,z)
  const c=new T.Color(color);let n=g.attributes.position.count
  const colors=new Float32Array(n*3)
  for(let i=0;i<n;i++)c.toArray(colors,i*3)
  g.setAttribute('color',new T.BufferAttribute(colors,3));gs.push(g)
 }
 volume(0xdbc198,0,0,0,.957,.705,.961)
 for(const s of [-1,1])volume(0x29578d,0,s*.402,0,1,.155,1)
 volume(0x254d7c,0,0,.478,.998,.77,.046)
 volume(0xf2d8a8,-.23,.005,.504,.334,.583,.009)
 for(const i of [-.455,.437])volume(0xcfb379,i,0,.50,.012,.925,.026)
 for(const i of [-.344,-.313,-.284,-.256,-.229,-.204])volume(0x523212,i,0,.51,.011,.283,.006)
 const geometry=mergeGeometries(gs)
 for(const g of gs)g.dispose()
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.79,normalMap:map,normalScale:new T.Vector2(.22,.22)})
 const stack=new T.InstancedMesh(geometry,material,list.length)
 const obj=new T.Object3D();list.forEach(({x,y,z,w,h,d,a,i},j)=>{
  obj.position.set(x,y,z);obj.rotation.y=a;obj.scale.set(w,h,d);obj.updateMatrix()
  stack.setMatrixAt(j,obj.matrix);stack.setColorAt(j,new T.Color().setScalar(.48+rand()*.52))
 })
 stack.receiveShadow=true;stack.name='书架 · 蓝布函套';return stack
}
export async function structure(T,scene){
 const decoder=new DRACOLoader().setWorkerLimit(3).setDecoderPath({js:new URL('draco_wasm_wrapper.js',new URL('../../../vendor/draco/',import.meta.url)).href,wasm:new URL('../../../vendor/draco/draco_decoder.wasm',import.meta.url).href})
 const loader=new GLTFLoader().setDRACOLoader(decoder)
 let asset='Blender · Draco / WebP'
 const alternate=()=>{asset='程序网格';return import('./assembly.js').then(m=>m.assemble(T,A))}
 const main=new URLSearchParams(location.search).get('asset')==='procedural'?alternate():loader.loadAsync(A('library_pavilion.glb')).catch(alternate)
 const [shell,records,props,actor]=await Promise.all([main,fetch(A('shelves.json')).then(r=>r.json()),clues(T,loader),keeper(T,loader)])
 const building=shell.scene,get=name=>building.getObjectByName(name)
 const sunny=['frame','roof','archive','desk','doorL','doorR']
 const lit=[]
 let texture
 building.traverse(o=>{
  if(o.isMesh){
   o.receiveShadow=true;o.castShadow=sunny.includes(o.parent.name)&&!['gold','bronze'].includes(o.material.name)
   if(o.material.name==='nan'){
    texture=o.material.normalMap
    if(['frame','foundation'].includes(o.parent.name)){
     o.material=o.material.clone()
     o.material.color.setRGB(.34,.235,.186);o.material.roughness=.76
    }
   }
   if(o.parent.name==='lightwork'&&o.material.name==='paper'){
    o.material=o.material.clone();o.material.emissive.set(0xff993c);lit.push(o.material)
   }
  }
 })
 const stack=shelves(T,records,texture)
 const V=(...p)=>new T.Vector3(...p)
 const joints=[-1,1].map((s,i)=>{
  const pivot=new T.Group(),leaf=get('door'+(i?'R':'L'))
  pivot.name='hinge'+i;building.add(pivot);pivot.position.set(s*1.435,3.514,2.73)
  leaf.position.copy(pivot.position).negate();pivot.add(leaf)
  return pivot
 })
 // Cam-guided hinge. Compute left and right travel from the actual moulding
 // vertices. The inboard edges must clear both the meeting stile and jamb.
 const guides=joints.map((pivot,i)=>{
  const side=i?1:-1,section=[],cache=new Map()
  pivot.children[0].traverse(o=>{
   const a=o.geometry?.attributes.position
   if(a)for(let j=0;j<a.count;j++)section.push(side*a.getX(j)-1.435,a.getZ(j)-2.73)
  })
  return function solve(angle){
   if(cache.has(angle))return cache.get(angle)
   const c=Math.cos(angle),s=Math.sin(angle)
   let min=Infinity,max=-Infinity
   for(let j=0;j<section.length;j+=2){
    const x=section[j]*c-section[j+1]*s
    min=Math.min(min,x);max=Math.max(max,x)
   }
   const lo=.002-min,hi=1.4455-.002-max
   if(lo>hi)throw Error('门扇超出可用净宽')
   const r=Math.max(lo,Math.min(1.435,hi))
   const result={x:side*r,gap:Math.min(r+min,1.4455-r-max)}
   cache.set(angle,result)
   return result
  }
 })
 const locks=[0,1,2].map(i=>{
  const side=[0,-1,1][i],parent=i?joints[i-1]:building
  const seat=V(side*.477,i?4.317:5.876,i?3.013:3.124).sub(parent.position)
  const wheel=get('wheel'+i),bolt=get('bolt'+i)
  parent.add(wheel,bolt);wheel.position.copy(seat)
  const stop=V(side*.233,i?4.317:5.708,i?2.907:2.981).sub(parent.position)
  return {wheel,bolt,seat,stop,side,parent}
 })
 const gears=Array.from({length:5},(_,i)=>{
  const gear=get('gear'+i)
  gear.position.set((i-2)*.56,-.60,5.186)
  return gear
 })
 // Identical machined parts share the same indexed geometry. Invisible carrier groups
 // still define hinge space. The renderer receives their current world transforms.
 const batches=[]
 function machineBatch(objects){
  for(const source of objects[0].children){
   const copies=objects.map(g=>g.children.find(o=>o.material.name===source.material.name))
   const batch=new T.InstancedMesh(source.geometry,source.material,objects.length)
   batch.frustumCulled=false;batch.receiveShadow=true
   batch.name='传动 '+objects[0].name+' · '+source.material.name
   for(const m of copies)m.visible=false
   batches.push({batch,copies})
   building.add(batch)
  }
 }
 machineBatch(locks.map(b=>b.wheel))
 machineBatch(gears.filter((_,i)=>i%2===0))
 machineBatch(gears.filter((_,i)=>i%2===1))
 const material=new T.MeshStandardMaterial({color:0xe5a247,roughness:.28,metalness:.79})
 const conrod=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,10),material,11)
 const matrix=new T.Object3D()
 const up=V(0,1,0)
 function rod(i,a,b,r){
  matrix.position.lerpVectors(a,b,.5)
  matrix.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize())
  matrix.scale.set(r,a.distanceTo(b),r);matrix.updateMatrix();conrod.setMatrixAt(i,matrix.matrix)
 }
 conrod.frustumCulled=false;conrod.name='双曲柄 · 轴系'
 function ladder(x){
  get('ladder').position.set(x,0,2.104)
 }
 ladder(3.575)
 actor.root.position.set(.13,0,2.068)
 scene.add(building,stack,conrod,props.root,actor.root)
 function update(v,k){
  const focus=points[v.focus]||null
  actor.update({...v,focus})
  props.update(v.time,v.focus)
  for(const m of lit)m.emissiveIntensity=k.lanternGlow*(2.25+.087*Math.sin(v.time*6.3))
  for(let i=0;i<2;i++){
   const turn=v.open*Math.PI/2
   joints[i].position.x=guides[i](turn).x
   joints[i].rotation.y=i?-turn:turn
  }
  locks.forEach(({wheel,bolt,stop,side},i)=>{
   wheel.rotation.z=-Math.PI*.5*v.locks[i]
   bolt.position.copy(stop)
   if(i)bolt.position.x+=side*.254*v.bolts[i]
   else bolt.position.y+=.245*v.bolts[0]
  })
  const pins=gears.map((g,i)=>{
   const n=i%2?18:14
   const a=g.rotation.z=i%2?Math.PI/n-v.drive*14/n*4*Math.PI:v.drive*4*Math.PI
   return V(g.position.x+.0175*n*.59*Math.cos(a),-.60+.0175*n*.59*Math.sin(a),5.34)
  })
  // 1:1 coupling bars on the three 14-tooth wheels. Both 18-tooth
  // idlers have identical phase and a separate raised coupling rail.
  rod(0,pins[0],pins[2],.019)
  rod(1,pins[2],pins[4],.019)
  for(const a of [1,3])rod(a===1?2:3,pins[a],pins[a].clone().setZ(5.395),.03)
  rod(10,pins[1].clone().setZ(5.395),pins[3].clone().setZ(5.395),.02)
  for(let n=0;n<2;n++){
   const a=pins[4*n],sign=n*2-1,b=V(sign*1.49,a.y+Math.sqrt(.548**2-(sign*1.49-a.x)**2),5.34)
   rod(4+n,a,b,.039)
   rod(6+n,b,V(b.x,b.y-.435,5.34),.031)
   const h=v.drive*.092
   rod(8+n,V(sign*1.54,3.505+h,2.936),V(sign*1.54,5.72+h,2.936),.018)
  }
  conrod.instanceMatrix.needsUpdate=true
  building.updateMatrixWorld(true)
  for(const {batch,copies} of batches){
   copies.forEach((mesh,i)=>batch.setMatrixAt(i,mesh.matrixWorld))
   batch.instanceMatrix.needsUpdate=true
  }
 }
 function audit(v){
  building.updateMatrixWorld(true)
  const angles=locks.map(o=>-o.wheel.rotation.z*180/Math.PI)
  let seatError=0
  locks.forEach(({wheel,seat,parent})=>{
   const p=wheel.getWorldPosition(V()),anchor=parent.localToWorld(seat.clone())
   seatError=Math.max(seatError,p.distanceTo(anchor))
  })
  const head=[]
  actor.root.traverse(o=>{if(o.isBone&&/head/i.test(o.name))head.push(...o.matrixWorld.elements)})
  return {angles,seatError,head,clearance:Math.min(...guides.map(f=>f(v.open*Math.PI/2).gap)),open:joints.map(j=>j.rotation.y*180/Math.PI),gears:gears.map(g=>g.rotation.z)}
 }
 return {asset,building,stack,conrod,props,actor,locks,update,audit,ladder,get,
  release(){decoder.dispose();actor.dispose();props.dispose()}
 }
}
