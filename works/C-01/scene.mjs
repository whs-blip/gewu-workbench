import {mergeGeometries} from './runtime/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from './runtime/addons/geometries/RoundedBoxGeometry.js'
import {workshop,waterSurface,radiance} from './finish.mjs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js'
import {make,positions,surfaces} from './forms.mjs'
import {art} from './ink.mjs'
import {optics} from './physics.mjs'
const pi=Math.PI,tau=pi*2, V=(...a)=>new T.Vector3(...a),mix=(a,b,f)=>a+(b-a)*f
const names=['duck','lamp','silk','opera','bowl','bench']
export async function backend(canvas,choice){
 const opts={canvas,antialias:true,alpha:false,preserveDrawingBuffer:true}
 let renderer,G,N
 if(choice!=='glsl'){
  G=await import('three/webgpu');N=await import('three/tsl')
  renderer=new G.WebGPURenderer({...opts,forceWebGL:choice==='tsl'})
  await renderer.init()
 }else renderer=new T.WebGLRenderer(opts)
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 return {renderer,G,N,path:!G?'WebGL2 · GLSL':renderer.backend.isWebGPUBackend?'WebGPU · TSL':'WebGL2 · TSL'}
}
async function solids(procedural){
 if(!procedural){
  const draco=new DRACOLoader().setDecoderPath('./runtime/draco/').setWorkerLimit(2)
  try{
   let gltf=await new GLTFLoader().setDRACOLoader(draco).loadAsync('./assets/five.glb'),items={}
   gltf.scene.traverse(m=>{if(!m.isMesh)return
    items[m.name]=m.geometry.scale(1000,1000,1000);m.material.dispose()})
   if(!items.duck__walnut||!items.diffuser__paper||!items.shelf__walnut)throw Error('GLB 分组不符')
   return {items,asset:'Draco GLB'}
  }catch(e){console.warn('改用参数模型',e.message)}finally{draco.dispose()}
 }
 let ao=await fetch('./assets/vertex-ao.bin').then(r=>r.ok?r.arrayBuffer():null).then(b=>new Uint8Array(b)).catch(()=>[]),i=0,items={}
 for(let [key,a] of Object.entries(make(T))){
  let c=[]
  for(let j=0;j<a.p.length;j+=3){let d=.39+.55*(ao[i++]??255)/255;c.push(d,d*.987,d*.965)}
  let g=items[key]=new T.BufferGeometry()
  for(let [k,d,s] of [['position',a.p,3],['normal',a.n,3],['uv',a.u,2],['color',c,3]])g.setAttribute(k,new T.Float32BufferAttribute(d,s))
  g.setIndex(a.i)
 }
 return {items,asset:'程序几何'}
}
export async function mount(ctx,proc=false){
 const {G,N,renderer}=ctx, scene=new T.Scene(),camera=new T.PerspectiveCamera(27,1,2,6500),a=art(T)
 const textureSet=new Set(Object.values(a).filter(v=>v?.isTexture)), materials=new Set(),geometries=new Set()
 const group=(obj,parent=scene,x=0,y=0,z=0)=>{parent.add(obj);obj.position.set(x,y,z);return obj}
 const mesh=(g,m,p,...xyz)=>group(new T.Mesh(g,m),p,...xyz)
 const flat=(map,color=0xffffff,opt={})=>new T.MeshBasicMaterial({map,color,toneMapped:false,...opt})
 const rect=(p,m,w,h,x,y,z,angle=0)=>{let o=mesh(new T.PlaneGeometry(w,h),m,p,x,y,z);o.rotation.x=angle;return o}
 const block=(p,m,x,y,z,w,h,d)=>{let o=mesh(new T.BoxGeometry(w,h,d),m,p,x,y,z);o.castShadow=o.receiveShadow=true;return o}
 const circ=(p,m,x,y,z,r,thick=.9)=>{let o=mesh(new T.TorusGeometry(r,thick,6,80),m,p,x,y,z);o.rotation.x=-pi/2;return o}
 const path=(p,pts,m,r,n=18)=>mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(v=>V(...v))),n,r,6),m,p)
 const sprite=(p,x,y,z,w,h,color,opacity)=>{let o=group(new T.Sprite(new T.SpriteMaterial({map:a.halo,color,opacity,transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending})),p,x,y,z);o.scale.set(w,h,1);return o}
 const shadow=(p,x,y,z,w,d,strength)=>rect(p,flat(a.contact,0xffffff,{transparent:true,depthWrite:false,opacity:strength}),w,d,x,y,z,-pi/2)
 let tex={},loader=new T.TextureLoader()
 const [source]=await Promise.all([solids(proc),...['wood','paper','grain','patina','rough','silk-weave','fan','garden','atelier','plaster'].map(async k=>{
  try{let t=await loader.loadAsync('./assets/'+k+'.webp')
   if(['wood','paper','fan','garden','atelier','plaster'].includes(k))t.colorSpace=T.SRGBColorSpace
   t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;tex[k]=t;textureSet.add(t)
  }catch{tex[k]=null}
 })])
 const planeAO=await fetch('./assets/receiver-ao.bin').then(r=>r.arrayBuffer()).then(b=>new Uint8Array(b)).catch(()=>null)
 const texArt=workshop(a,tex,textureSet)
 const releaseLight=await radiance(renderer,G,scene)
 scene.environmentRotation.y=-1.18
 const units={},shells=[],edges=[],internals=[],helpers=[],hotspots=[],labelled=[]
 for(let key in positions){units[key]=group(new T.Group());units[key].name=key}
 let hinge=group(new T.Group(),units.duck,-21,74,0)
 const center={value:V()},volume={value:new T.Vector4()},tint={value:new T.Color(0xffac44)},fade={value:0}
 const U=N?{c:N.uniform(center.value),f:N.uniform(volume.value),k:N.uniform(tint.value),b:N.uniform(0)}:null
 function clipped(params){
  if(N){
   let m=new G.MeshStandardNodeMaterial(params),d=N.positionWorld.sub(U.c).length().sub(U.f.x).add(N.sin(N.positionWorld.y.mul(.42)).mul(U.f.z))
   m.maskNode=d.greaterThan(0)
   m.emissiveNode=U.k.mul(N.smoothstep(0,U.f.y,d).oneMinus()).mul(U.f.w).add(N.texture(tex.lightpaper).rgb.mul(U.b).mul(m.emissive))
   return m
  }
  let m=new T.MeshStandardMaterial(params)
  m.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{cutC:center,cutF:volume,cutK:tint})
   s.vertexShader='varying vec3 cWorld;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n cWorld=(modelMatrix*vec4(transformed,1.)).xyz;')
   s.fragmentShader='varying vec3 cWorld; uniform vec3 cutC,cutK; uniform vec4 cutF;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nfloat rimD=distance(cWorld,cutC)-cutF.x+sin(cWorld.y*0.42)*cutF.z;if(rimD<0.)discard;').replace('#include <opaque_fragment>','outgoingLight+=cutK*(1.-smoothstep(0.,cutF.y,rimD))*cutF.w;\n#include <opaque_fragment>')
  }
  m.customProgramCacheKey=()=> 'spherical'
  return m
 }
 const baseMat={}
 function paint(k,type){
  let id=k+type;if(baseMat[id])return baseMat[id]
  let [color,roughness,metalness=0,texture]=surfaces[k],cfg={color,roughness,metalness,vertexColors:true}
  if(texture&&tex[texture])cfg.map=tex[texture]
  if(texture==='wood'&&tex.grain){cfg.color=new T.Color(color).multiplyScalar(type==='shell'?.60:.85);cfg.normalMap=tex.grain;cfg.normalScale=new T.Vector2(1.8,1.8);cfg.roughnessMap=tex.satin;cfg.roughness=roughness*1.73}
  if(texture==='brocade'){cfg.normalMap=tex['silk-weave'];cfg.normalScale=new T.Vector2(.53,.53);cfg.roughness=.57;cfg.metalness=.19}
  if(k==='walnut'&&type==='shell'){cfg.roughness=.83}
  if(metalness>=.5){cfg.roughnessMap=tex.brush;cfg.roughness=roughness*1.76}
  if(k==='jade'||k==='rim'||k==='blue'){cfg.roughnessMap=tex.rough;cfg.roughness=.38;cfg.metalness=.075}
  if(k==='paper')Object.assign(cfg,{map:tex.fibre,emissiveMap:tex.lightpaper,emissive:0xffbb6d,emissiveIntensity:1.5})
  if(['mint','signal','gilt','red'].includes(k))Object.assign(cfg,{emissive:color,emissiveIntensity:1.4})
  return baseMat[id]=type==='shell'?clipped(cfg):new T.MeshStandardMaterial(cfg)
 }
 let edgeMats=[0x57f9d5,0xffad4b,0xd48b4b].map(color=>new T.LineBasicMaterial({color,toneMapped:false,transparent:true,depthWrite:false,opacity:.6}))
 let beak,shade
 for(let [id,g] of Object.entries(source.items)){
  let [p,k]=id.split('__'),core=p.endsWith('Core'),key=p==='diffuser'?'lamp':p==='head'?'duck':p.replace('Core','')
  let parent=p==='head'?hinge:units[key],obj=mesh(g,paint(k,core?'core':'shell'),parent)
  if(p==='head')obj.position.set(21,-74,0)
  if(p==='diffuser')shade=obj
  obj.name=id;obj.userData.thing=key;obj.receiveShadow=true
  if(core){internals.push(obj);continue}
  obj.castShadow=true;shells.push(obj)
  if(key!=='shelf')hotspots.push(obj)
  let ename=key==='duck'&&['walnut','oak'].includes(k)?0:key==='shelf'?2:1
  let line=group(new T.LineSegments(new T.EdgesGeometry(g,key==='duck'?13:32),edgeMats[ename]),obj);edges.push(line)
 }
 // Hand independently traced reading of the museum profile, aligned to envelope.
 const profile=[[89,111],[96,102],[115,114],[136,117],[151,126],[180,121],[201,122],[203,119],[182,121],[186,99],[196,94],[200,78],[210,65],[236,62],[261,65],[271,91],[282,90],[281,111],[264,118],[260,138],[272,155],[289,170],[309,153],[344,144],[340,171],[310,191],[303,217],[278,242],[240,251],[239,279],[255,287],[227,292],[199,285],[187,280],[211,273],[215,251],[180,246],[160,231],[154,205],[159,180],[173,161],[176,141],[148,152],[125,144],[89,111]]
 let trace=path(units.duck,profile.map(([x,y])=>[(x-217)*.51,(291-y)*.488,31]),flat(null,0x6dfddd),.55,148)
 const basic=(k)=>new T.MeshStandardMaterial({color:new T.Color(surfaces[k][0]).multiplyScalar(surfaces[k][3]==='wood'?.55:1),roughness:surfaces[k][1],metalness:surfaces[k][2]||0,...(surfaces[k][3]==='wood'?{map:tex.wood}: {})})
 let gold=basic('gold'),dark=basic('sable'),wood=basic('walnut'),jade=basic('jade'),thin=basic('pale')
 const tag=(p,label,x,y,z,w,h)=>{let o=rect(p,flat(a.tag(label,Math.round(w/h*128))),w,h,x,y,z);labelled.push(o);return o}
 tag(units.shelf,'壹　灵 凫',-195,83,-30+111,54,12)
 tag(units.shelf,'肆　影 戏',181,75,67.7,54,12)
 tag(units.shelf,'叁　宋 锦',-148,-12,232.6,64,14)
 tag(units.shelf,'伍　听 水',53,-12,232.6,64,14)
 tag(units.bench,'混 光 腔',0,18,50.4,77,19)
 let lampLabel=tag(units.lamp,'贰　节 气',0,14,56,42,10)
 let screen=rect(units.opera,flat(texArt.screen),192,114,0,81,28)
 labelled.push(screen)
 let lights=group(new T.Group(),units.bench)
 const field=a.sheet(768,280,()=>{});textureSet.add(field)
 let panel=rect(lights,flat(field),148,57,0,42.4,0,-pi/2),optical=''
 const fibre=flat(null,0xffb145,{transparent:true,opacity:.88}),cue=flat(null,0xffefb7)
 let rays=group(new T.Group(),units.bench)
 for(let j=-3;j<=3;j++)for(let s of [-1,1])path(rays,[[j*10,26,12],[j*10+s*3,34,12],[j*10+s*6,42,12]],fibre,.25,3)
 const rodLed=block(units.bench,flat(null,0xffce65),0,35,12,85,1,1)
 function drawField(d,t){
  let key=d+' '+t;if(optical===key)return;optical=key
  let el=field.image,c=el.getContext('2d'),{zone,field:q,avg,glare}=optics(d,t)
  c.fillStyle='#131110';c.fillRect(0,0,768,280)
  for(let i=0;i<2;i++){
   let rgb=i?(zone==='red'?[255,50,22]:zone==='cyan'?[43,245,225]:[255,172,58]):[255,55,20]
   let ax=i*384,dist=i?d:.6,data=i?q:optics(.6,t).field,peak=Math.max(...data)
   for(let x=0;x<368;x++){
    let k=data[Math.floor(96*(x/368*6+.5)%96)]/peak
    c.fillStyle='rgb('+rgb.map(v=>Math.round(v*(.135+.86*k))).join(',')+')';c.fillRect(ax+8+x,24,1,150)
   }
   for(let s=0;s<6;s++){let x=ax+38.6+s*61.3
    let g=c.createRadialGradient(x,100,2,x,100,Math.min(75,18+dist*6));g.addColorStop(0,'rgba(255,251,212,'+(.91/(1+dist*.55))+')');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(x-50,24,100,150)}
   c.fillStyle=i?'#9fead7':'#ff956b';c.textAlign='center';c.font='bold 42px sans-serif';c.fillText(i?d.toFixed(1)+' mm':'贴 壳',ax+192,242)
  }
  field.needsUpdate=true
 }
 const surface=waterSurface()
 let water=mesh(surface.geo,surface.mat,units.bowl,0,22,0)
 hotspots.push(water);water.userData.thing='bowl'
 let ripples=[],wake=[]
 for(let i=0;i<4;i++){
  let mat=flat(null,0xbafdea,{transparent:true,depthWrite:false})
  ripples.push(circ(units.bowl,mat,0,22.7,0,1,.017))
  wake.push(circ(units.silk,flat(null,0xffc160,{transparent:true,depthWrite:false}),0,5,0,1,.014))
 }
 const deskMat=new T.MeshStandardMaterial({color:0x6d4938,map:tex.wood,roughnessMap:tex.satin,roughness:.98,normalMap:tex.grain,normalScale:new T.Vector2(.74,.74)})
 let desk=block(scene,deskMat,0,0,0,3000,58,1780)
 let uv=desk.geometry.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*3.8,uv.getY(i)*2.3)
 const roll=a.sheet(32,512,(g,w,h)=>{let grad=g.createLinearGradient(0,0,0,h)
 grad.addColorStop(0,'#140b08ff');grad.addColorStop(.21,'#140b08bb');grad.addColorStop(.65,'#180e0845');grad.addColorStop(1,'#130c0800')
 g.fillStyle=grad;g.fillRect(0,0,w,h)})
 const occlusion=rect(scene,flat(roll,0xffffff,{transparent:true,depthWrite:false}),3000,890,0,-53,-385,-pi/2)
 let deskShade=shadow(scene,0,-53,50,1100,685,.9)
 const lab=group(new T.Group()),room=group(new T.Group())
 let backing=rect(lab,flat(texArt.wall,0xffffff,{transparent:true,depthWrite:false}),2280,1200,-20,195,-630)
 // Gentle falloff at the edges of the camera; neither the dial nor the subtitle is part of the artwork.
 let shadeMap=a.sheet(768,512,(g,w,h)=>{let f=g.createRadialGradient(384,262,115,384,262,437);f.addColorStop(0,'#10070100');f.addColorStop(.61,'#1105002a');f.addColorStop(1,'#0a0403b8');g.fillStyle=f;g.fillRect(0,0,w,h)})
 scene.add(camera)
 let veil=rect(camera,flat(shadeMap,0xffffff,{transparent:true,depthWrite:false,depthTest:false}),1,1,0,0,-4)
 veil.renderOrder=500
 let relief=rect(units.shelf,new T.MeshStandardMaterial({map:tex.silkFan,alphaTest:.4,roughness:.91,emissiveMap:tex.silkFan,emissive:0xf9cb92,emissiveIntensity:.34}),202,202,-191,180,-99)
 labelled.push(relief)
 const tab=rect(units.lamp,flat(a.sheet(100,740,(c)=>{
 c.fillStyle='#b33e1c';c.fillRect(0,0,100,740);c.strokeStyle='#ffc875';c.lineWidth=3;c.strokeRect(7,7,86,726)
 c.fillStyle='#ffe2a1';c.textAlign='center';c.font='bold 63px "Noto Serif CJK SC",serif';[...'二十四节气'].forEach((v,i)=>c.fillText(v,50,161+i*117))
 }),0xe8c393),13,117,-27,128,56);tab.rotation.y=-.46;labelled.push(tab)
 const contacts=[]
 let offset=0
 if(planeAO?.length===682*390+330*290+356*280+570*390){
  for(const [owner,x,y,z,w,h,nx,nz] of [[units.shelf,0,.19,36,681,390,682,390],[units.shelf,-195,91.19,-30,243,219,330,290],[units.shelf,181,83.19,-39,266,210,356,280],[room,0,.22,0,820,570,570,390]]){
   const rgba=new Uint8Array(nx*nz*4)
   for(let i=0;i<nx*nz;i++)rgba[4*i+3]=planeAO[offset++]
   const mask=new T.DataTexture(rgba,nx,nz,T.RGBAFormat)
   mask.minFilter=T.LinearFilter;mask.magFilter=T.LinearFilter;mask.needsUpdate=true
   const receiver=rect(owner,flat(mask,0x000000,{transparent:true,depthWrite:false}),w,h,x,y,z,-pi/2);receiver.renderOrder=-2;contacts.push(receiver)
  }
 }
 for(const [name,w,d] of [['duck',44,34],['lamp',156,142],['opera',273,96],['silk',278,145],['bench',222,135],['bowl',158,146]])shadow(units[name],1,.42,2,w,d,(planeAO?.length ? .29 : .68))
 // Dusk study, geometric window with a deep sill and a photographic garden view.
 let sky=rect(room,flat(texArt.garden),1750,660,-188,88,-799)
 for(let y of [-42,35,382,443])block(room,dark,0,y,-490,2200,22,62)
 for(let x=-960;x<=960;x+=160){
  block(room,dark,x,206,-477,17,458,46)
  for(let dx of [-53,53])block(room,wood,x+dx,213,-478,5,430,21)
  for(let y of [83,250])for(let s of [-1,1]){
   block(room,wood,x+s*27,y,-466,56,6,12)
   block(room,wood,x+s*26,y+(y<100?-23:65),-466,6,y<100?47:131,12)
  }
 }
 block(room,wood,0,12,-437,2000,24,185)
 for(let x of [-520,495]){block(room,wood,x,185,-260,130,500,380);for(let y of [93,164,238,374])block(room,dark,x,y,-62,140,14,54)}
 // Brush, ivory-edged dark rulers, stitched thread bindings, wheel-thrown ware
 const lathe=(p,m,x,y,z,coords,n=40)=>{
  let o=mesh(new T.LatheGeometry(coords.map(v=>new T.Vector2(...v)),n),m,p,x,y,z)
  o.castShadow=o.receiveShadow=true;return o
 }
 const sculpt=(p,m,x,y,z,w,h,d,r)=>{
  let o=mesh(new RoundedBoxGeometry(w,h,d,1,r),m,p,x,y,z)
  o.castShadow=o.receiveShadow=true;return o
 }
 const linen=new T.MeshStandardMaterial({color:0xddd0ac,map:tex.fibre,roughness:.86})
 const inkStone=new T.MeshStandardMaterial({color:0x302823,metalness:.29,roughness:.43})
 const celadon=new T.MeshStandardMaterial({color:0x96b4a5,roughness:.225,roughnessMap:tex.rough,metalness:.07})
 const tea=new T.MeshStandardMaterial({color:0x74361b,roughness:.09,metalness:.42})
 const jet=basic('black'),carbon=basic('sable'),five=basic('bronze')
 // Two slightly offset leaves of manuscript.
 const stack=group(new T.Group(),room,298,1,116);stack.rotation.y=-.17
 let leaf=rect(stack,linen,176,243,2,.32,-2,-pi/2);leaf.rotateZ(-.046);leaf.receiveShadow=true
 let notes=rect(stack,new T.MeshStandardMaterial({map:a.paper,side:T.DoubleSide,roughness:.87}),170,244,0,1.1,1,-pi/2);notes.receiveShadow=true
 const blockstone=group(new T.Group(),stack,69,2.25,-7)
 sculpt(blockstone,carbon,0,5.5,0,19,11,188,2.35)
 for(let s of [-1,1]){
   sculpt(blockstone,five,0,5.5,s*86,19.3,11.25,3.4,.64)
   sculpt(blockstone,gold,s*7.5,10.88,0,.51,.36,152,.11)
   path(blockstone,[[-5.7,11.17,s*56],[0,11.17,s*62],[6,11.17,s*56],[0,11.17,s*50],[-5.7,11.17,s*56]],gold,.49,8)
 }
 shadow(stack,69,1.37,-7,37,248,.52)
 let rest=group(new T.Group(),stack,-34,2.8,32);rest.rotation.y=-.56
 sculpt(rest,celadon,0,2,1,56,5,13,2.3)
 for(let j=-1;j<2;j++)lathe(rest,celadon,j*20,3,1,[[0,0],[8,0],[7,3],[6,6],[4,9],[2,11],[0,11]],14)
 const handle=group(new T.Group(),stack,-8,10.8,46)
 handle.rotation.order='YXZ';handle.rotation.y=1.044;handle.rotation.x=1.621
 lathe(handle,wood,0,0,0,[[0,-84],[2.5,-84],[3.08,-83],[3.32,54],[3.45,65],[0,65]],20)
 lathe(handle,inkStone,0,0,0,[[0,51],[3.68,51],[3.8,65],[3,69],[0,69]],20)
 for(let h of [-82,-78,51,54,64,66])lathe(handle,gold,0,h,0,[[3.11,-.62],[3.84,-.42],[3.84,.62],[3.1,.62]],20)
 lathe(handle,linen,0,0,0,[[0,67],[3,67],[3.65,74],[3,79],[2.01,83],[0,86]],22)
 lathe(handle,jet,0,0,0,[[0,79],[3.05,79],[2.4,82],[.5,91],[0,93]],20)
 path(handle,[[0,-83,0],[3,-90,2],[0,-97,1],[-3,-92,1],[0,-83,0]],five,.66,10)
 const seal=group(new T.Group(),room,386,0,-35);seal.rotation.y=.26
 sculpt(seal,basic('lacquer'),0,4,0,29,8,29,1.2)
 sculpt(seal,five,0,18,0,25,23,25,2.2)
 lathe(seal,gold,0,29,0,[[1,0],[8,0],[6,2],[7,5],[6,7],[3,8],[0,8]],18)
 const cup=lathe(room,celadon,201,0,13,[[0,0],[22,0],[23,1],[23,4],[25,5],[28,6],[34,13],[37,21],[39,32],[40,44],[39.4,46],[38.4,46],[37,42],[35,27],[32,17],[27,11],[18,7],[0,7]],60)
 circ(room,linen,201,45.8,13,38.9,.46)
 lathe(room,tea,201,0,13,[[0,34],[36.8,34],[37,35.4],[36.1,35],[0,35]],52)
 for(let i=0;i<3;i++)path(room,[[187+i*4,35.3,14],[190+i*3,35.6,12],[195+i*3,35.3,7]],carbon,.74,6)
 const vase=lathe(room,basic('blue'),-335,0,-165,[[0,0],[34,0],[34,5],[30,10],[32,22],[42,49],[50,78],[49,93],[42,105],[25,118],[17,128],[15,142],[15,160],[18,165],[19,168],[16,169],[13,165],[12,145],[0,128]],52)
 for(let [h,r] of [[5,34],[124,19.3],[163,17]])circ(room,celadon,-335,h,-165,r,.53)
 const petals=[basic('lacquer'),new T.MeshStandardMaterial({color:0xae4037}),new T.MeshStandardMaterial({color:0xe6b497})]
 for(let i=0;i<4;i++){
  let x=-336+Math.sin(i*2.45)*107,y=246+Math.cos(i*2.3)*67,z=-184+i*17
  path(room,[[-335,140,-165],[-338,178,-162],[x*.7-102,y-40,z],[x,y,z]],carbon,1.82)
  for(let b=0;b<5;b++){
   let u=x+Math.sin(b*2.21+i)*37,v=y-8+b*12
   path(room,[[x*.84-54,y-31,z],[x,y,z],[u,v,z+10]],carbon,.95)
   let plum=group(new T.Group(),room,u,v,z+10);plum.rotation.set(.65*Math.cos(u),Math.sin(v),v)
   for(let j=0;j<5;j++){
    let f=mesh(new T.SphereGeometry(4,8,5),petals[(i*7+j+b)%3===1?1:(i*7+b)%3],plum,Math.cos(j*1.257)*4,Math.sin(j*1.257)*4,1)
    f.scale.set(1,.9,.47);f.rotation.set(.7*Math.sin(j),-.6*Math.cos(j),j*1.25)
   }
   mesh(new T.SphereGeometry(1.85,7,5),gold,plum,0,0,2.25)
  }
 }
 const cloth=new T.MeshStandardMaterial({color:0x23363f,normalMap:tex['silk-weave'],normalScale:new T.Vector2(.18,.18),roughness:.92})
 const labels=a.sheet(192,860,(c,w,h)=>{
  c.drawImage(tex.fibre.image,0,0,w,h);c.strokeStyle='#635d43';c.lineWidth=3;c.strokeRect(10,10,w-20,h-20)
  c.fillStyle='#302723';c.font='110px "Noto Serif CJK SC",serif';c.textAlign='center'
  for(const [i,x] of [...'考工記'].entries())c.fillText(x,96,147+i*146)
  c.strokeStyle='#a73f31';c.strokeRect(61,667,70,69);c.fillStyle=c.strokeStyle;c.font='46px serif';c.fillText('工',96,716)
 })
 for(let i=0;i<3;i++){
  let book=group(new T.Group(),room,-335+Math.sin(i*2)*6,6+i*12,115+i*4);book.rotation.y=[-.035,.21,.12][i]
  sculpt(book,linen,0,0,0,122,10.6,163,1.33)
  for(let j of [-5.65,5.65])sculpt(book,i===1?carbon:cloth,0,j,0,125,.92,166,.34)
  sculpt(book,i===1?carbon:cloth,-59,0,0,8.4,12.2,166,1.6)
  if(i===2)rect(book,new T.MeshStandardMaterial({map:labels,roughness:.77}),21,90,39,6.32,-23,-Math.PI/2)
  const cord=[[-53,6.5,-82],[-53,6.5,-66],[-63,6.5,-66],[-63,-6.5,-66],[-53,-6.5,-66],[-53,6.5,-66]]
  for(let z of [-22,23,65])cord.push([-53,6.48,z],[-63,6.45,z],[-63,-6.45,z],[-53,-6.45,z],[-53,6.48,z])
  cord.push([-53,6.5,82])
  for(let j=1;j<cord.length;j++)path(book,[cord[j-1],cord[j]],linen,.68,2)
  for(let u of [-3,-1.6,1,3.5])block(book,five,0,u,81.56,117,.19,.14)
 }
 for(let [x,z,w,d] of [[201,13,93,84],[-335,-165,168,150],[386,-35,59,54],[-335,118,192,251]])shadow(room,x,.69,z,w,d,.74)
 sculpt(room,carbon,-391,18,-94,110,36,46,2.2)
 sculpt(room,five,-391,32,-94,111,2,47,.5)
 shadow(room,-391,.63,-94,145,81,.83)
 for(let i=0;i<6;i++){
  let scroll=group(new T.Group(),room,-427+i*14,0,-94+Math.sin(i*3.3)*12)
  scroll.rotation.z=.043
  let h=76+8*Math.sin(i*5)
  lathe(scroll,linen,0,0,0,[[0,0],[7.4,0],[7.4,h],[3,h],[3,h-6],[0,h-6]],18)
  for(let y of [h*.3,h*.69])circ(scroll,carbon,0,y,0,7.5,1.15)
 }
 // Batch rigid components in the room, keeping the movable objects separate.
 room.updateMatrixWorld(true)
 const batches=new Map()
 room.traverse(o=>{
  if(!o.isMesh||o.material.transparent||o===sky)return
  let id=o.material.uuid+'-'+o.castShadow+'-'+o.receiveShadow
  if(!batches.has(id))batches.set(id,[])
  batches.get(id).push(o)
 })
 for(let parts of batches.values()){
  if(parts.length<2)continue
  let t=parts[0]
  const temp=parts.map(o=>(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(o.matrixWorld))
  const combined=mergeGeometries(temp)
  temp.forEach(g=>g.dispose())
  if(!combined)continue
  let m=mesh(combined,t.material,room);m.castShadow=t.castShadow;m.receiveShadow=t.receiveShadow
  for(let o of parts){o.removeFromParent();o.geometry.dispose()}
 }
 // Light rig
 const hemi=group(new T.HemisphereLight(0xffe9cb,0xe1a378,1.05)),key=group(new T.DirectionalLight(0xffeddb,2.15),scene,-435,590,260)
 hemi.position.set(0,1,0);key.castShadow=true;key.shadow.mapSize.set(1536,1536)
 Object.assign(key.shadow.camera,{near:50,far:1560,left:-490,right:490,top:460,bottom:-460});key.shadow.camera.updateProjectionMatrix();key.shadow.bias=-.0003;key.shadow.normalBias=.32;key.shadow.radius=2.8
 let fill=group(new T.DirectionalLight(0xbadfff,.72),scene,340,200,184),rim=group(new T.DirectionalLight(0xffb768,1.64),scene,125,290,-350)
 const birdLight=group(new T.SpotLight(0xffdeb1,196000,610,.30,.93,2),scene,-386,350,218)
 birdLight.target=units.duck
 let lampPoint=group(new T.PointLight(0xffae53,11000,480,2),units.lamp,0,89,82)
 const carpet=a.sheet(840,640,(g,w,h)=>{
  let f=g.createRadialGradient(420,294,48,420,300,342)
  f.addColorStop(0,'#ffd079cd');f.addColorStop(.4,'#ff95234b');f.addColorStop(.72,'#fb711512');f.addColorStop(1,'#fc701600')
  g.fillStyle=f;g.fillRect(0,0,w,h)
  g.globalCompositeOperation='destination-out'
  for(let j=0;j<22;j++){g.translate(420,300);g.rotate(j*Math.PI/11);g.beginPath();g.moveTo(0,0);g.lineTo(5,245);g.lineTo(-7,245);g.fillStyle='#00000046';g.fill();g.rotate(-j*Math.PI/11);g.translate(-420,-300)}
 })
 let spill=rect(units.lamp,flat(carpet,0xffffff,{blending:T.AdditiveBlending,transparent:true,depthWrite:false}),422,311,0,1.68,26,-Math.PI/2)
 let pool=sprite(units.lamp,0,113,62,302,343,0xff8027,.25),soft=sprite(units.opera,0,76,43,290,207,0xff9c49,.16)
 let glow=[sprite(units.bench,-36,47,0,93,74,0xff2b0d,.58),sprite(units.bench,36,47,0,96,77,0x38ffda,.36)]
 const section=group(new T.Group(),units.bench)
 const cells=Array.from({length:8},(_,j)=>block(section,flat(null,0xffb357),j*18-63,0,48,5,2,3))
 const cover=block(section,flat(null,0xa4ffdc,{transparent:true,opacity:.85}),0,34,48,150,1.8,4)
 
 const beamPlanes=Array.from({length:8},(_,j)=>{
  let triangle=new T.BufferGeometry()
  triangle.setAttribute('position',new T.Float32BufferAttribute([0,0,0, -10,1,0,10,1,0],3))
  return mesh(triangle,flat(null,0xffce66,{transparent:true,opacity:.29,side:T.DoubleSide,depthWrite:false}),section,j*18-63,0,49)
 })
 const lines=[],traceGroup=group(new T.Group())
 const targets=['duck','lamp','silk','opera','bowl','silk']
 for(let i=0;i<6;i++){
  let p=positions[targets[i]][0],from=[211,19,148],to=[p[0],p[1]+14,p[2]]
  let curve=new T.CatmullRomCurve3([from,[150,51,129],[63-i*12,62,122],[to[0],to[1]+40,to[2]+78],to].map(p=>V(...p)))
  let wire=mesh(new T.TubeGeometry(curve,50,.88,6),fibre,traceGroup)
  let dot=mesh(new T.SphereGeometry(3,10,8),cue,traceGroup);sprite(dot,0,0,0,40,40,0xff9b22,.93)
  lines.push({curve,wire,dot})
 }
 let chips=group(new T.Group(),units.bench)
 for(let [x,msg] of [[-38,'3.3 V'],[36,'5 V']]){
  block(chips,dark,x,12,51,42,13,2)
  rect(chips,flat(a.tag(msg,432)),40,11,x,12,52.25)
 }
 let logic=mesh(new T.SphereGeometry(2.4,12,8),cue,chips,0,12,54)
 path(chips,[[-19,12,54],[0,12,54],[18,12,54]],fibre,.55,5)
 let slice=mesh(new T.SphereGeometry(1,48,24),new T.MeshBasicMaterial({wireframe:true,transparent:true,opacity:.055,depthWrite:false,color:0xffbc60}),scene)
 let grid=group(new T.GridHelper(1000,20,0xeda352,0xa47751),scene,0,1,50);grid.material.transparent=true;grid.material.opacity=.33
 let pivot=0,yaw=.115,pitch=.33,zoom=1,ratio=1,previousMode='',state,mode
 const size=()=>{let w=renderer.domElement.width,h=renderer.domElement.height;ratio=w/h;camera.aspect=ratio;camera.updateProjectionMatrix()}
 function reset(i=0){pivot=i;yaw=[.115,-.074,.36,.08,.04,.51,-.18][i];pitch=[.33,.123,.21,.91,.117,.61,1.07][i];zoom=1}
 const aim=()=>{
  let f=state.mix,j=pivot
  const look=[V(0,mix(101,90,f),mix(45,15,f)),units.duck.position.clone().add(V(0,55,0)),units.lamp.position.clone().add(V(0,130,0)),units.bench.position.clone().add(V(0,26,0)),units.opera.position.clone().add(V(0,81,0)),units.bowl.position.clone().add(V(0,18,0)),units.silk.position.clone().add(V(0,5,0))][j]
  let width=[mix(888,1050,f),214,378,274,301,211,318][j],height=[mix(510,582,f),162,330,171,206,125,182][j]
  let dist=Math.max(width/ratio,height)*.5/Math.tan(camera.fov*pi/360)*zoom
  camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(dist).add(look)
  camera.lookAt(look);camera.updateMatrixWorld()
 }
 const aimBy=(dx,dy,dz=0)=>{yaw=Math.min(1.19,Math.max(-1.19,yaw+dx));pitch=Math.min(1.39,Math.max(.04,pitch+dy));zoom=Math.min(2.25,Math.max(.52,zoom*Math.exp(dz)));aim()}
 function update(st,v,still){
  state=st;mode=v
  const xray=v==='xray',cut=v==='dissolve',f=st.mix,t=st.tick/120,fx=st.fx,night=st.dusk
  for(let [k,[u,w]] of Object.entries(positions))units[k].position.fromArray(u).lerp(V(...w),f)
  room.visible=f>0;lab.visible=f<1;room.position.y=-540*(1-f)
  contacts.forEach((o,i)=>o.material.opacity=(xray?0:cut?.30:.76)*(i===3?f**6:(1-f)**5))
  backing.material.opacity=1-f;backing.material.color.setScalar(xray?.02:cut?.18:.61)
  deskMat.color.setScalar(xray?.006:cut?.042:mix(.072,.172,f))
  deskMat.color.g*=.76;deskMat.color.b*=.62
  veil.scale.set(8*ratio*Math.tan(camera.fov*pi/360),8*Math.tan(camera.fov*pi/360),1)
  units.shelf.visible=f<.99;units.bench.visible=f<.99
  desk.position.y=-83+54*f;occlusion.position.y=desk.position.y+29.46;occlusion.material.opacity=(1-f)*.72;deskShade.position.y=desk.position.y+29.6;deskShade.material.opacity=.91*(1-f)
  if(f>.65&&pivot===3)reset()
  hinge.rotation.z=still?0:st.nod
  texArt.play(still?0:st.shadow)
  for(let m of internals)if(m.name.startsWith('lampCore__')&&m.name!=='lampCore__gold'&&m.name!=='lampCore__pale')m.scale.x=m.scale.z=(50-st.d)/43
  drawField(st.d,st.t);glow[1].material.color.set(st.d<4?0xff360f:st.d>=7&&st.d<=10?0x38ffda:0xffb932)
  glow[0].visible=glow[1].visible=panel.visible=!xray
  section.visible=xray||cut
  section.position.z=cut?4:0
  for(let j=0;j<8;j++){cells[j].position.y=34-st.d;beamPlanes[j].position.y=34-st.d;beamPlanes[j].scale.y=st.d}
  rodLed.position.y=42-st.d;rays.scale.y=st.d/16;rays.position.y=42*(1-rays.scale.y);rays.visible=xray||cut;rodLed.visible=rays.visible
  let power=mix(.84,Math.min(1,Math.max(0,(night-.22)/.56))**1.35,f)+st.light*.4+st.glow*.2
  power*=Math.exp(-.32*(st.t-.55))*(1-.018*(st.d-7))
  let light=baseMat.papershell;light.emissiveIntensity=4.12*power
  if(U)U.b.value=light.emissiveIntensity
  lampPoint.intensity=power*mix(13900,43600,f);spill.visible=!(xray||cut);spill.material.opacity=power*mix(.21,.57,f);pool.material.opacity=.31*power;pool.visible=soft.visible=!xray
  sky.material.color.setRGB(1.77-1.60*night,1.30-.65*night,.72+1.13*night)
  scene.environmentIntensity=(xray?.032:cut?.075:mix(.103,.14-.085*night,f))
  rim.color.setRGB(1-f*night*.73,.62-.061*f*night,.31+f*night*.62)
  hemi.intensity=.31-f*(.05+night*.07);key.intensity=2.31-f*(.47+night*.81)
  birdLight.position.y=355-f*106;birdLight.intensity=(xray?0:186000+f*76000)
  key.position.set(-655,490,245-f*510)
  fill.intensity=.45-f*.15;rim.intensity=1.17+f*(.25-night*.32)
  for(let i=0;i<4;i++){
   let u=(st.age[4]-i*.23)/1.95,b=(Math.min(st.age[2],st.age[5])-i*.15)/1.53
   let ring=ripples[i],r=wake[i];ring.visible=u>0&&u<1;ring.scale.setScalar(u>=0&&u<1&&!still?2+u*54:33);ring.material.opacity=u>=0&&u<1?(1-u)*.42:0
   r.visible=b>0&&b<1;r.scale.setScalar(still?31:b*54+1);r.material.opacity=(1-b)*.9
  }
  center.value.fromArray(fx)
  volume.value.set(cut?fx[3]:-200,fx[4],fx[5],fx[6]*2.15)
  chips.visible=xray||cut;logic.visible=st.routes.length<4;logic.position.x=still?0:36*((t*1.4)%1)-18
  slice.visible=cut;slice.position.copy(center.value);slice.scale.setScalar(fx[3])
  grid.visible=v==='scene';grid.position.y=f*3+1
  if(previousMode!==v||cut&&fade.value!==fx[7]){
   fade.value=fx[7]
   for(let o of shells){
    let alpha=xray?(o.userData.thing==='shelf'?.11:o===shade?.04:.095):1
    let m=o.material;m.transparent=xray;m.opacity=alpha;m.depthWrite=!xray;m.needsUpdate=true;o.castShadow=!(xray||cut)
   }
   for(let l of edges)l.visible=xray||cut&&l.parent.userData.thing==='duck'
   for(let l of internals)l.visible=xray||cut&&l.parent!==units.silk&&l.parent!==units.bowl
   for(let l of labelled)l.visible=!xray&&(!cut||l.parent!==units.bench&&l.parent!==units.lamp&&l.parent!==units.shelf)
   relief.visible=!(xray||cut)
   for(let m of edgeMats)m.opacity=m===edgeMats[2]?.17:cut?fx[7]:m===edgeMats[0]?.54:.39
   water.visible=!xray;trace.visible=cut||xray;previousMode=v
  }
  let live=st.routes.length<4
  traceGroup.visible=f<.9&&live
  lines.forEach(({curve,wire,dot},i)=>{
   let active=st.routes.some(n=>n%6===i)
   wire.visible=dot.visible=active&&(xray||cut||v==='scene'||st.age[i]<1.5)
   dot.position.copy(curve.getPointAt(still?.57:((st.age[i]+i*.1)*.78)%1))
  })
  aim()
  if(!xray)surface.update(camera.position,units.bowl.position,units.lamp.position,cut?0:power,still?4:st.age[4])
 }
 function bounds(){
  const b={}
  for(const key in units){
   if(!units[key].visible)continue
   let lo=[1,1],hi=[-1,-1],dim=new T.Box3()
   for(let obj of shells)if(obj.userData.thing===key){
    let a=obj.geometry.attributes.position,pt=new T.Vector3()
    obj.updateWorldMatrix(true,false)
    for(let i=0;i<a.count;i++){
     pt.fromBufferAttribute(a,i).applyMatrix4(obj.matrixWorld);dim.expandByPoint(pt);pt.project(camera)
     lo[0]=Math.min(lo[0],pt.x);lo[1]=Math.min(lo[1],pt.y);hi[0]=Math.max(hi[0],pt.x);hi[1]=Math.max(hi[1],pt.y)
    }
   }
   b[key]={lo,hi,mm:dim.getSize(new T.Vector3()).toArray(),inside:[...lo,...hi].every(n=>Math.abs(n)<=1)}
  }return b
 }
 function point(key){
  let p=units[key].position.clone();p.y+=({duck:58,bowl:20,silk:5,opera:80,bench:41,lamp:115})[key];return p.project(camera)
 }
 function pick(x,y){
  const ray=new T.Raycaster();ray.setFromCamera({x,y},camera)
  const item=ray.intersectObjects(hotspots,false).find(h=>units[h.object.userData.thing].visible)
  const pointOnTable=ray.ray.intersectPlane(new T.Plane(V(0,1,0),0),new T.Vector3())
  return {item:item?.object.userData.thing,dist:pointOnTable?.distanceTo(units.duck.position)??Infinity}
 }
 const draw=()=>{renderer.info.reset();renderer.render(scene,camera)}
 // Depth pass uniforms must not point into a previous mount after its textures are destroyed.
 if(!G){
  const depth=new T.MeshDepthMaterial()
  scene.traverse(o=>{if(o.isMesh&&o.castShadow)o.customDepthMaterial=depth})
  materials.add(depth)
 }
 function dispose(){
  scene.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)for(let m of [o.material].flat())materials.add(m);o.shadow?.dispose()})
  for(let m of Object.values(baseMat))materials.add(m);for(let m of materials){
   const lut=renderer.properties?.get(m)?.uniforms?.dfgLUT?.value
   if(lut?.isTexture)textureSet.add(lut)
   for(let t of Object.values(m))if(t?.isTexture)textureSet.add(t);m.dispose()}
  for(let g of geometries)g.dispose()
  for(let t of textureSet)t.dispose()
  releaseLight();scene.clear();renderer.renderLists?.dispose()
 }
 return {scene,units,bounds,point,camera,size,update,draw,aimBy,reset,pick,dispose,asset:source.asset,orientation:()=>[yaw,pitch],shots:()=>({position:camera.position.toArray(),quaternion:camera.quaternion.toArray(),fov:camera.fov,aspect:camera.aspect})}
}
