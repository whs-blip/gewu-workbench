import {sha256} from '../../../vendor/sha256/sha256.js'
export function releaseGraph(obj){
 const resources=new Set()
 obj.traverse(o=>{
  if(o.geometry)resources.add(o.geometry)
  if(o.skeleton)resources.add(o.skeleton)
  if(o.isInstancedMesh)resources.add(o)
  if(o.shadow)resources.add(o.shadow)
  for(const m of [].concat(o.material||[])){
   resources.add(m);for(const t of Object.values(m))if(t?.isTexture)resources.add(t)
  }
 })
 let remaining=0
 for(const r of resources){
  if(r.isMaterial||r.isTexture||r.isBufferGeometry){
   remaining++;r.addEventListener('dispose',()=>remaining--)
  }
  r.dispose();r.image?.close?.()
 }
 obj.clear();return remaining
}
function validateBinary(b){
 const data=new DataView(b)
 if(data.getUint32(0,true)!==0x46546c67||data.getUint32(4,true)!==2||data.getUint32(8,true)!==b.byteLength)throw Error('需要 glTF 2.0 二进制文件')
 const obj=JSON.parse(new TextDecoder().decode(new Uint8Array(b,20,data.getUint32(12,true))))
 for(const p of [...obj.images||[],...obj.buffers||[]])if(p.uri&&!/^data:/i.test(p.uri))throw Error('人偶必须内嵌纹理和缓冲区')
}
export async function getBytes(name){
 const res=await fetch('assets/'+name+'.glb')
 if(!res.ok)throw Error('未找到 '+name)
 return res.arrayBuffer()
}
export const digest=bytes=>sha256(new Uint8Array(bytes))
export async function visitor(T,N,bytes,parse){
 validateBinary(bytes)
 const glb=await parse(bytes),figure=glb.scene
 const V=(...a)=>new T.Vector3(...a),point=obj=>obj.getWorldPosition(V())
 const wrapper=new T.Group(),body=new T.Group();wrapper.add(body);body.add(figure)
 wrapper.name='观展人偶 · 关节'
 const find=expr=>{let node;figure.traverse(o=>{if(!node&&expr.test(o.name.toLowerCase().replace(/[^a-z]/g,'')))node=o});return node}
 const shoulder=find(/(rightarm|rightupperarm|upperarmr|rupperarm|armr)$/)
 const elbow=find(/(rightforearm|rightlowerarm|forearmr|lowerarmr|rforearm)/)
 const wrist=find(/(righthand|handr|rwrist|rightwrist)$/)
 const neck=find(/(neck|head)$/),eyes=find(/eyesmid$/)
 if(!shoulder||!elbow||!wrist||!neck){
  releaseGraph(wrapper);throw Error('未找到完整肩、肘、腕和颈关节。原人偶已保留。')
 }
 const builtin=!!eyes&&!!figure.getObjectByName('RightArm')
 const Q=()=>new T.Quaternion()
 if(!builtin){
  const left=find(/(leftarm|leftupperarm|upperarml|lupperarm|arml)$/)
  if(left){const dir=point(shoulder).sub(point(left));figure.rotateY(Math.atan2(dir.z,dir.x))}
 }
 const bounds=new T.Box3().setFromObject(figure)
 const mid=eyes?point(eyes):V(point(neck).x,bounds.max.y-.078*(bounds.max.y-bounds.min.y),point(neck).z)
 const height=mid.y-(builtin?0:bounds.min.y)
 if(!(height>0)){releaseGraph(wrapper);throw Error('无法定位眼高')}
 body.position.set(-mid.x,builtin?0:-bounds.min.y,-mid.z)
 const rest=[shoulder,elbow,wrist,neck].map(node=>({node,q:node.quaternion.clone()}))
 const arm=new Set(),heated=[]
 shoulder.traverse(o=>{if(o.isMesh)arm.add(o)})
 const unif=x=>N?N.uniform(x):{value:x}
 const tone=unif(new T.Color()),pulse=unif(0),from=unif(V()),to=unif(V()),size=unif(.115)
 function heat(base){
  const m=N?new T.MeshStandardNodeMaterial():new T.MeshStandardMaterial()
  for(const key of ['map','color','roughness','metalness','vertexColors','normalMap','normalScale','roughnessMap','metalnessMap','side'])if(base[key]!=null)m[key]=base[key]
  m.name='右肩三角肌 · CE'
  if(N){
   const p=N.positionWorld
   const dir=to.sub(from)
   const t=p.sub(from).dot(dir).div(dir.dot(dir).max(.00001)).clamp(0,1)
   const d=p.sub(from.add(dir.mul(t))).length()
   const gain=N.smoothstep(size.mul(.61),size,d).oneMinus().mul(t.mul(-.57).add(1))
   m.colorNode=N.mix(N.materialColor.rgb,tone,gain.mul(.86))
   m.emissiveNode=tone.mul(gain).mul(pulse)
  }else m.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{tone,pulse,vFrom:from,vTo:to,lim:size})
   s.fragmentShader='uniform float pulse,lim; uniform vec3 tone,vFrom,vTo;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    vec3 p=(vec4(-vViewPosition,1.0)*viewMatrix).xyz+cameraPosition;
    vec3 u=vTo-vFrom;
    float blend=clamp(dot(p-vFrom,u)/max(.00001,dot(u,u)),0.,1.);
    float d=length(p-vFrom-blend*u);
    float heat=(1.-smoothstep(lim*.61,lim,d))*(1.-blend*.57);
    diffuseColor.rgb=mix(diffuseColor.rgb,tone,.86*heat);
    totalEmissiveRadiance+=tone*pulse*heat;`)
  }
  return m
 }
 const materials=new Set(),all=new Set()
 figure.traverse(o=>{
  if(!o.isMesh)return
  o.castShadow=builtin?o.material.name==='Porcelain'||o.material.name==='Deltoid_R':true;o.receiveShadow=true
  if(o.material.name==='Deltoid_R'||!builtin&&(o.isSkinnedMesh||o.parent===shoulder)){
   const base=o.material
   o.material=heat(base);heated.push(o);materials.add(base)
  }else all.add(o.material)
 })
 for(const m of materials)if(!all.has(m))m.dispose()
 function aim(joint,end,theta){
  const q=joint.parent.getWorldQuaternion(Q()).invert()
  const now=point(end).sub(point(joint)).normalize().applyQuaternion(q)
  const desired=V(0,-Math.cos(theta),-Math.sin(theta)).applyQuaternion(q)
  joint.quaternion.premultiply(Q().setFromUnitVectors(now,desired))
 }
 function update(k,v){
  for(const {node,q}of rest)node.quaternion.copy(q)
  wrapper.scale.setScalar(k.eyeHeight/height)
  wrapper.position.set(0,0,k.viewDistance-4.68)
  const a=T.MathUtils.degToRad(k.armElevation)
  aim(shoulder,elbow,a);aim(elbow,wrist,a+Math.PI/12)
  wrist.rotateX(-.08*Math.sin(a))
  neck.rotateX(Math.max(-.11,Math.min(.22,v.center*.012)))
  if(eyes){
   const p=point(eyes);wrapper.position.add(V(-p.x,k.eyeHeight-p.y,k.viewDistance-4.68-p.z))
  }
  wrapper.updateMatrixWorld(true)
  from.value.copy(point(shoulder));to.value.copy(point(elbow))
  size.value=.155*k.eyeHeight/1.60
  tone.value.setHex({green:0x01c997,amber:0xff7e04,red:0xf00000}[v.risk])
  pulse.value=(.65+Math.min(2,v.ce/61))*(.89+.38*Math.sin(v.phase*2*Math.PI/120))
 }
 return {wrapper,figure,arm,heated,shoulder,elbow,wrist,eyes,neck,update,point,builtin,hash:digest(bytes)}
}
