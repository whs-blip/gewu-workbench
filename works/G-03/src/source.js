// 本地 glTF 角色插槽。正面 +Z，脚底原点。所有动作从绑定姿势按绝对时间解算。
const rigURL=new URL('../assets/keeper_rig.glb',import.meta.url)
const backupURL=new URL('../assets/keeper_default.glb',import.meta.url)
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
const ramp=(x,a,b)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
function jointName(s){
 let k=s.split('/').at(-1).replace(/^(?:mixamorig\d*:?|J_Bip_|CC_Base_|DEF-)/i,'').replace(/[^A-Za-z0-9]/g,'').toLowerCase()
 let side=''
 if(k.startsWith('left')||k.startsWith('right')){side=k[0];k=k.slice(side==='l'?4:5)}
 else if(/(forearm|arm|hand|wrist|shoulder|clavicle|finger|elbow|index|thumb|pinky|ring|middle)/.test(k)){
  if(/[lr]$/.test(k)){side=k.at(-1);k=k.slice(0,-1)}
  else if(/^[lr]/.test(k)){side=k[0];k=k.slice(1)}
 }
 k=k.replace(/^c(?=chest|spine|neck|head)/,'')
 k=k.replace(/^hand(?=thumb|index|middle|ring|pinky|little)/,'').replace('little','pinky').replace(/0([123])$/,'$1')
 k=k.replace(/(proximal|intermediate|distal)$/,m=>({proximal:1,intermediate:2,distal:3})[m])
 const alias={upperarm:'arm',lowerarm:'forearm',elbow:'forearm',wrist:'hand',head1:'head',neck1:'neck',neck01:'neck',spine2:'chest',spine03:'chest',upperchest:'chest'}
 return side+(alias[k]||k)
}
function release(scene){
 const pool=new Set()
 scene.traverse(o=>{
  if(o.skeleton)pool.add(o.skeleton)
  if(o.geometry)pool.add(o.geometry)
  for(const m of [].concat(o.material||[])){
   for(const t of Object.values(m))if(t?.isTexture)pool.add(t)
   pool.add(m)
  }
 })
 for(const item of pool){item.dispose();item.image?.close?.()}
 scene.removeFromParent()
}
export async function keeper(T,loader){
 const V=(...p)=>new T.Vector3(...p),Q=()=>new T.Quaternion()
 const root=new T.Group(),info={name:'',bones:0,triangles:0,skinned:false,slots:[]}
 root.name='守藏人'
 const joints=new Map(),rest=new Map(),clips=new Map()
 let character,dead=false,stamp='',busy=false,latest=null
 const pos=o=>root.worldToLocal(o.getWorldPosition(V())).multiplyScalar(1/1.8)
 const orientation=o=>root.getWorldQuaternion(Q()).invert().multiply(o.getWorldQuaternion(Q()))
 function rotate(b,q){
  if(!b)return
  const parent=orientation(b.parent)
  b.quaternion.premultiply(parent.clone().invert().multiply(q).multiply(parent))
 }
 function bend(b,pitch,yaw,roll=0){rotate(b,Q().setFromEuler(new T.Euler(pitch,yaw,roll,'YXZ')))}
 function aim(b,towards,dir){
  if(!towards||!b||dir.lengthSq()<1e-8)return
  const from=pos(towards).sub(pos(b))
  if(from.lengthSq()>1e-8)rotate(b,Q().setFromUnitVectors(from.normalize(),dir.clone().normalize()))
 }
 function arm(side,reach,clasp,bow,breathe,aimX){
  const s=side==='l'?1:-1
  const a=joints.get(side+'arm'),b=joints.get(side+'forearm'),w=joints.get(side+'hand')
  if(!a||!b||!w)return
  const A=pos(a),B=pos(b),C=pos(w),ab=A.distanceTo(B),bc=B.distanceTo(C)
  if(ab*bc<1e-6)return
  const lead=(s===aimX)?reach:0
  const hand=V(s*.055,.552+s*.009+breathe,.162+s*.012)
   .lerp(V(s*.041,.64+s*.011,.178+s*.014),clasp)
   .lerp(V(s*.168,.603,.247),lead)
  hand.z+=bow*.055;hand.y-=bow*.028
  const line=hand.sub(A),d=clamp(line.length(),Math.abs(ab-bc)+.0001,ab+bc-.0001)
  line.normalize()
  const along=(ab*ab-bc*bc+d*d)/(2*d)
  const pole=V(s*.35,-1,-.09)
  pole.addScaledVector(line,-pole.dot(line)).normalize()
  const elbow=line.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,ab*ab-along*along)))
  aim(a,b,elbow)
  aim(b,w,line.clone().multiplyScalar(d).sub(elbow))
  const finger=joints.get(side+'middle1')||joints.get(side+'index1')
  const handDir=V(-s,-.23+clasp*.30,.26).lerp(V(s*.17,.12,.97),lead)
  if(finger)aim(w,finger,handDir)
  else bend(w,0,-s*.28*clasp,s*.18)
  for(const name of ['index','middle','ring','pinky']){
   const curl=.11+clasp*(s>0?.085:.29)+lead*(name==='index'?-.08:.052)
   for(let i=1;i<=3;i++)bend(joints.get(side+name+i),curl,0)
  }
 }
 function update({time=0,focus=null,gesture='idle',age=0,open=0}={}){
  if(!character||dead)return
  latest={time,focus,gesture,age,open}
  for(const [b,q]of rest)b.quaternion.copy(q)
  const ease=(a,b)=>ramp(age,0,a)*(1-ramp(age,b,b+.57))
  const reach=gesture==='point'?ease(.38,.68):0
  const refuse=gesture==='refuse'?ease(.26,1.18):0
  const salute=gesture==='bow'?ease(.48,1.805):0
  const bow=salute*ramp(age,.35,.85)*(1-ramp(age,1.42,2.06))
  const clasp=Math.max(refuse,salute)
  const breath=Math.sin(time*1.55)*.0025
  const target=focus?root.worldToLocal(V(...focus)).multiplyScalar(1/1.8):V(0,.847,2)
  const yaw=clamp(Math.atan2(target.x,target.z),-.94,.94)*(gesture==='point'?ramp(age,0,.38):1)
  const pitch=clamp(Math.atan2(.874-target.y,Math.hypot(target.x,target.z)),-.27,.56)*(gesture==='point'?ramp(age,0,.30):1)
  const shake=refuse*Math.sin(age*11)*.151
  bend(joints.get('spine'),bow*.21+clasp*.024+breath,yaw*.13)
  bend(joints.get('chest'),bow*.115+breath,yaw*.18)
  bend(joints.get('neck'),pitch*.25+salute*.035,yaw*.18)
  bend(joints.get('head'),pitch*.73+salute*.105+refuse*.045+.019*Math.sin(time*.91),yaw*.51+shake,.015*Math.sin(time*.65))
  const lead=target.x>0?1:-1
  for(const side of ['l','r'])arm(side,reach,clasp,bow,breath,lead)
  const slot=clips.get(gesture)
  if(slot)for(const {joint,track} of slot)joint.quaternion.copy(rest.get(joint)).slerp(Q().fromArray(track.evaluate(age)),Math.max(reach,refuse,salute))
  root.updateMatrixWorld(true)
 }
 function bindHandcraft(clip,gesture='point'){
  if(!['point','refuse','bow'].includes(gesture))throw Error('未知动作槽')
  const entries=[]
  for(const t of clip.tracks){
   if(!t.name.endsWith('.quaternion'))continue
   const k=jointName(t.name.slice(0,-11).replace(/^.*bones\[(.*?)\]$/,'$1'))
   const joint=joints.get(k)
   if(joint&&/^[lr](?:hand|(?:thumb|index|middle|ring|pinky)[123])$/.test(k))entries.push({joint,track:t.createInterpolant()})
  }
  if(entries.length)clips.set(gesture,entries)
  info.slots=[...clips.keys()]
  return entries.length
 }
 function install(gltf,name){
  const scene=gltf.scene
  if(dead){release(scene);return}
  scene.updateMatrixWorld(true)
  const bounds=new T.Box3().setFromObject(scene,true),size=bounds.getSize(V())
  if(!Number.isFinite(size.y)||size.y<=0){release(scene);throw Error('角色高度无效')}
  const next=new T.Group(),mid=bounds.getCenter(V())
  next.scale.setScalar(1.8/size.y)
  scene.position.sub(V(mid.x,bounds.min.y,mid.z));next.add(scene)
  const names=new Map(),localRest=new Map()
  let count=0,skin=false
  scene.traverse(o=>{
   if(o.isBone){names.set(jointName(o.name),o);localRest.set(o,o.quaternion.clone())}
   if(o.isMesh){
    skin ||= o.isSkinnedMesh===true
    count+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3
    o.castShadow=true;o.receiveShadow=true
   }
  })
  if(!count){release(scene);throw Error('未找到角色网格')}
  if(character){root.dispatchEvent({type:'swap'});release(character)}
  joints.clear();rest.clear();clips.clear()
  names.forEach((o,n)=>joints.set(n,o));localRest.forEach((q,o)=>rest.set(o,q))
  character=next;root.add(next)
  Object.assign(info,{serial:(info.serial||0)+1,name,bones:rest.size,skinned:skin,triangles:count,slots:[]})
  const left=names.get('larm'),right=names.get('rarm')
  if(left&&right&&pos(left).x<pos(right).x)next.rotation.y=Math.PI
  for(const clip of gltf.animations){
   if(/point|indicate/i.test(clip.name))bindHandcraft(clip,'point')
   if(/easy|refuse/i.test(clip.name))bindHandcraft(clip,'refuse')
   if(/bow|salute/i.test(clip.name))bindHandcraft(clip,'bow')
  }
  update(latest||{})
 }
 async function replace(file){
  const bytes=file instanceof ArrayBuffer?file:await file.arrayBuffer()
  const data=await loader.parseAsync(bytes,'')
  install(data,file.name||'内存 GLB')
  return info
 }
 const version=r=>['ETag','Last-Modified','Content-Length'].map(n=>r.headers.get(n)||'').join('|')
 async function check(){
  if(dead||busy)return
  busy=true
  try{
   const response=await fetch(rigURL,{method:'HEAD',cache:'no-store'})
   if(response.ok&&stamp!==version(response)){
    const gltf=await loader.loadAsync(rigURL.href+'?v='+encodeURIComponent(version(response)))
    install(gltf,'keeper_rig.glb');stamp=version(response)
   }
  }finally{busy=false}
 }
 try{await check()}catch(e){info.loadError=e.message}
 if(!character)install(await loader.loadAsync(backupURL.href),'keeper_default.glb')
 const timer=setInterval(()=>check().catch(e=>info.loadError=e.message),8000)
 function dispose(){
  if(dead)return;dead=true;clearInterval(timer)
  if(character)release(character)
  root.removeFromParent();rest.clear();joints.clear();clips.clear();character=null
 }
 return {root,update,dispose,info,replace,bindHandcraft,check}
}

export async function read(path){
 const r=await fetch(path)
 if(!r.ok)throw Error(path+' · '+r.status)
 return r.json()
}
