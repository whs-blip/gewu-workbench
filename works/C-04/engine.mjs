import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {clamp,settings} from './physics.mjs'
import {swept} from './assets/form.mjs'
import {balance,contact,linkage} from './physics.mjs'
import {room} from './room.mjs'
const V=(...a)=>new T.Vector3(...a),pi=Math.PI
export async function create(canvas,path,procedural=false,progress=()=>{},reuse=null){
 let GPU,tsl,r=reuse
 const gl=path==='gl'
 if(!gl){GPU=await import('three/webgpu');tsl=await import('three/tsl')}
 if(!r){
 const opts={canvas,antialias:true,alpha:false,preserveDrawingBuffer:true}
 r=gl?new T.WebGLRenderer(opts):new GPU.WebGPURenderer({...opts,forceWebGL:path==='tsl'})
 if(!gl)await r.init()
 }
 const actual=gl?'WebGL2 · GLSL':r.backend.isWebGPUBackend?'WebGPU · TSL':'WebGL2 · TSL'
 r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=.89
 r.setPixelRatio(1)
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(28,1,1,2400),textures={},bags={geometry:new Set(),texture:new Set(),material:new Set()}
 function track(k,obj){if(!bags[k].has(obj)){bags[k].add(obj);obj.addEventListener('dispose',()=>bags[k].delete(obj))}return obj}
 const geom=g=>track('geometry',g),mat=m=>track('material',m),tex=t=>track('texture',t)
 const std=o=>mat(new T.MeshStandardMaterial(o))
 const add=(parent,o)=>{parent.add(o);return o},grp=p=>add(p,new T.Group())
 function mesh(p,g,m,x=0,y=0,z=0,cast=true,receive=true){let o=add(p,new T.Mesh(geom(g),mat(m)));o.position.set(x,y,z);o.castShadow=cast;o.receiveShadow=receive;return o}
 const box=(p,m,x,y,z,w,h,d,r=0,c=true,s=true)=>mesh(p,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),m,x,y,z,c,s)
 const line=(p,m,v)=>add(p,new T.Line(geom(new T.BufferGeometry().setFromPoints(v.map(a=>V(...a)))),mat(m)))
 const cyl=(p,m,x,y,z,r,h,axis='y',b=r)=>{let a=mesh(p,new T.CylinderGeometry(r,b,h,40),m,x,y,z);if(axis==='z')a.rotation.x=pi/2;if(axis==='x')a.rotation.z=pi/2;return a}
 let prog=5;progress(prog)
 let model={},src='Draco GLB',ao,loader=new T.TextureLoader(),draco
 const models=async()=>{
 if(!procedural)try{
 draco=new DRACOLoader().setDecoderPath('../../vendor/addons/libs/draco/gltf/').setDecoderConfig({type:'wasm'}).setWorkerLimit(2)
 const result=await new GLTFLoader().setDRACOLoader(draco).loadAsync('assets/shisun.glb')
 result.scene.traverse(o=>{if(o.isMesh){model[o.name]=o.geometry;o.material.dispose()}})
 if(!model.head_walnut)throw Error('缺少颈部')
 }catch(err){console.warn('木片改用现场生成',err);procedural=true}finally{draco?.dispose()}
 if(procedural){model=(await import('./assets/form.mjs')).form();src='procedural'}
 }
 await Promise.all([...['diff','nor_gl','rough','paper','oxide','char','lime','mask','nickel'].map(async k=>{
 let t=tex(await loader.loadAsync('assets/'+k+'.webp'))
 if(!['nor_gl','rough'].includes(k))t.colorSpace=T.SRGBColorSpace
 t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;textures[k]=t;progress(prog+=5)
 }),models().then(()=>progress(prog+=20)),new HDRLoader().loadAsync('assets/room.hdr').then(t=>{t.mapping=T.EquirectangularReflectionMapping;scene.environment=tex(t);scene.environmentIntensity=.26}),fetch('assets/vertex-ao.bin').then(x=>x.arrayBuffer()).then(b=>ao=new DataView(b)).catch(()=>{})])
 let envTarget
 if(gl){const pm=new T.PMREMGenerator(r);envTarget=pm.fromEquirectangular(scene.environment);pm.dispose();scene.environment=envTarget.texture}
 const cache=new Map(),key=(x,y,z)=>((Math.round(x*5)+500)*1500+Math.round(y*5))*1000+Math.round(z*5)
 if(ao&&ao.byteLength>=8&&ao.getUint32(0)===0x46553031){
 for(let i=8;i+7<=ao.byteLength;i+=7)cache.set(key(...[0,2,4].map(j=>ao.getInt16(i+j,true)/100)),ao.getUint8(i+6)/255)}
 let hits=0
 for(let g of Object.values(model)){
 let pos=g.attributes.position,col=g.attributes.color,attr=new Float32Array(pos.count*3)
 for(let i=0;i<pos.count;i++){
 let v=cache.get(key(pos.getX(i),pos.getY(i),pos.getZ(i)))
 if(v!==undefined)hits++
 v=v??col?.getX(i)??.93;attr.fill(v,i*3,i*3+3)}
 g.setAttribute('color',new T.BufferAttribute(attr,3))
 }
 cache.clear();ao=null
 function tile(t,a,b){let map=tex(t.clone());map.repeat.set(a,b);map.needsUpdate=true;return map}
 const {diff,nor_gl,rough,oxide}=textures,wood={map:diff,normalMap:nor_gl,normalScale:new T.Vector2(.72,.72),roughnessMap:rough,roughness:.79}
 const M={
 walnut:{...wood,color:0xc8b499},heart:{...wood,color:0x765c49},edge:{map:textures.char,roughness:.91},silver:{color:0xe1decd,metalness:.72,roughness:.39},gold:{color:0xe4b666,metalness:.81,roughness:.35},brass:{map:oxide,color:0xe7b478,metalness:.72,roughness:.43},green:{color:0x238379,metalness:.28,roughness:.28},red:{color:0xb82913,roughness:.38},onyx:{color:0x120b05,roughness:.16},ivory:{color:0xffeca2}
 }
 Object.assign(M,{nickel:{map:textures.nickel,color:0xd0d0d3,roughness:.32,metalness:.84},lime:{map:textures.lime,color:0xe0d3bb,bumpMap:textures.lime,bumpScale:.21,roughness:.68},
 pcb:{map:textures.mask,color:0xb6ccbe,roughness:.59,metalness:.17},trace:{color:0x6bc49c,metalness:.51,roughness:.36},
 porcelain:{color:0xddd5c4,roughness:.54},ochre:{color:0xe5a338,roughness:.44},socket:{color:0x191c20,roughness:.67},
 blue:{color:0x173959,roughness:.43,metalness:.38},dark:{color:0x24292c,roughness:.58},copper:{color:0xdb8246,metalness:.61,roughness:.33},glass:{color:0x0e2025,metalness:.57,roughness:.18},jade:{color:0x168170,roughness:.36}})
 const P=Object.fromEntries(Object.entries(M).map(([k,v])=>[k,std(v)]))
 const world=grp(scene),lab=grp(scene),bird=grp(scene),kit=grp(scene)
 let sun=add(scene,new T.DirectionalLight(0xffd09a,3.8));sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.15;sun.shadow.bias=-.00012;sun.shadow.radius=3
 Object.assign(sun.shadow.camera,{left:-216,right:216,top:200,bottom:-200,near:5,far:860});sun.shadow.camera.updateProjectionMatrix()
 const fill=add(scene,new T.HemisphereLight(0xfff3e0,0xdeb397,.58)),rim=add(scene,new T.DirectionalLight(0xffd9aa,2.1));rim.position.set(80,140,-120)
 let sky=add(scene,new T.DirectionalLight(0xadede5,.74));sky.position.set(-60,180,-90)
 let groups={},shell=[],materials={},last='',ang=0,rot=0,zoom=1,pan=0,width=1000,height=600
 let U={c:V(0,41,19),r:37,edge:1.6,glow:1.5,noise:.58,rate:1}
 let nu=!gl?{c:tsl.uniform(U.c),r:tsl.uniform(U.r),e:tsl.uniform(U.edge),g:tsl.uniform(U.glow),n:tsl.uniform(U.noise),a:tsl.uniform(U.rate)}:null
 const su={uc:{value:U.c},ur:{value:U.r},ue:{value:U.edge},ug:{value:U.glow},un:{value:U.noise},ua:{value:U.rate}}
 function finish(k,mode,bronze,vc=true){
 let id=[k,mode,bronze,vc].join('/')
 if(materials[id])return materials[id]
 let opt=M[k]
 if(mode==='xray')return materials[id]=mat(new T.MeshBasicMaterial({color:['gold','brass'].includes(k)?0xffbf5a:0x68ffd7,transparent:true,opacity:['gold','brass'].includes(k)?.35:.127,depthWrite:false}))
 if(mode!=='dissolve')return materials[id]=std({...opt,side:T.DoubleSide,vertexColors:vc})
 let m
 if(gl){
 m=std({...opt,side:T.DoubleSide,vertexColors:vc})
 m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,su)
 sh.vertexShader='varying vec3 fp;\n'+sh.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nfp=(modelMatrix*vec4(transformed,1.)).xyz;')
 sh.fragmentShader='varying vec3 fp; uniform vec3 uc; uniform float ur,ue,ug,un,ua;\n'+sh.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nfloat db=distance(fp,uc)-ur+un*sin(dot(fp,vec3(.82,1.4,1.1))*ua);if(db<0.)discard;').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,.4,.045)*ug*(1.-smoothstep(0.,ue,db));')}
 }else{
 m=mat(new GPU.MeshStandardNodeMaterial({...opt,side:T.DoubleSide,vertexColors:vc}))
 let {positionWorld:w,vec3}=tsl,d=w.distance(nu.c).sub(nu.r).add(nu.n.mul(w.dot(vec3(.82,1.4,1.1)).mul(nu.a).sin()))
 m.maskNode=d.greaterThanEqual(0);m.emissiveNode=vec3(1,.4,.045).mul(nu.g).mul(tsl.smoothstep(0,nu.e,d).oneMinus())
 }
 return materials[id]=m
 }
 let bounds=new T.Box3(),pcbBounds=new T.Box3()
 let edgeMat=mat(new T.LineBasicMaterial({color:0x5cffe9,transparent:true,opacity:.23,depthWrite:false,blending:T.AdditiveBlending}))
 for(let [name,g] of Object.entries(model)){
 let [a,k]=name.split('_'),isKit=a.startsWith('kit'),p=groups[a]??=grp(isKit?kit:bird)
 if(isKit)g.translate(a==='kitcomb'?-147:-255,-36,0)
 let o=mesh(p,g,finish(k,'game',false))
 g.computeBoundingBox()
 if(isKit)pcbBounds.union(g.boundingBox)
 else if(a!=='counter')bounds.union(g.boundingBox)
 o.name=name;o.userData={k,a,isKit};shell.push(o)
 if(['cheekL','cheekR','head','sole','core','innerL','innerR'].includes(a)&&['heart','walnut'].includes(k)){
 let w=add(p,new T.LineSegments(geom(new T.EdgesGeometry(g,39)),edgeMat));w.visible=false;o.userData.w=w
 }}
 const stage=room({world,lab,P,wood,textures,tex,tile,mesh,grp,cyl,box,std,line,mat,geom,kit,groups})
 const boot=grp(bird)
 {
  let h=mesh(boot,new T.CylinderGeometry(22,20.5,7,64),P.heart,0,21.35,0)
  h.scale.z=.7
  cyl(boot,P.brass,0,19.6,0,20.92,.7).scale.z=.73
 }
 const rig=grp(bird)
 for(let x of [-18,18]){
 cyl(rig,P.nickel,x,41,17,1.4,49)
 cyl(rig,P.brass,x,62,17,2.4,6)
 cyl(rig,P.brass,x,22,17,2.5,6)}
 box(rig,P.red,0,61,17,43,2.2,7,.6)
 const rods=grp(groups.payload)
 let links=[0,1,2].map(i=>{
  const pivot=grp(rods),length=[7.5,23,16][i],z=[10,13,10][i]
  box(pivot,i===1?P.brass:P.nickel,length/2,0,z,length,4.5,2.34,.8)
  for(let x of [0,length]){
   cyl(pivot,i===1?P.gold:P.nickel,x,0,z,2.4,2.4,'z')
   cyl(pivot,P.heart,x,0,z+1.15,1.65,.42,'z')
   cyl(pivot,P.gold,x,0,z+1.54,1.07,.61,'z')}
  return pivot
 })
 const ray=new T.Raycaster()
 function pick(u,v){
 ray.setFromCamera(new T.Vector2(2*u-1,1-2*v),cam)
 return ray.intersectObjects(shell.filter(q=>!q.userData.isKit),false).length>0}
 function config(o){
 U.c.set(o.cx,o.cy,o.cz);su.ur.value=o.radius;su.ue.value=o.edge;su.ug.value=o.glow;su.un.value=o.grain;su.ua.value=o.freq
 if(nu){for(let [k,v] of Object.entries({r:o.radius,e:o.edge,g:o.glow,n:o.grain,a:o.freq}))nu[k].value=v}
 }
 function layout(s,o){
 const labOn=o.stage==='lab',xr=o.mode==='xray',diss=o.mode==='dissolve'
 world.visible=!labOn;lab.visible=labOn
 let key=[labOn,o.mode].join('/')
 if(key!==last){
 for(let a of shell){
 let {k,w,isKit,a:id}=a.userData
 const outer=!isKit&&!['payload','counter'].includes(id)
 a.material=finish(k,outer?o.mode:'game',false)
 if(w)w.visible=xr
 a.castShadow=!outer||!(xr||diss)
 }
 last=key
 }
 const b=balance(s.weight,s.paired),xy=contact(s.theta)
 const X=labOn?stage.center:0
 bird.position.set(X+xy.dx,xy.dy,0);bird.rotation.z=s.theta
 let values={...settings,...o}
 values.cx+=X+xy.dx;values.cy+=xy.dy;values.glow*=o.flash??1
 config(values)
 groups.counter.visible=s.weight>.001;groups.counter.position.y=8.5;groups.counter.scale.y=Math.max(.001,s.weight/42)
 groups.payload.position.y=b.lift;rig.visible=!!b.lift;boot.visible=!diss&&!xr;groups.payload.visible=!!b.lift||diss||xr
 const p=linkage(s.phase).points
 links.forEach((l,i)=>{let [x,y]=p[i],[u,v]=p[i+1];l.position.set(x,y,0);l.rotation.z=Math.atan2(v-y,u-x)})
 stage.update(s,o,b,xy)
 scene.background=labOn?stage.cool:stage.warm
 sun.position.set(labOn?-117:-105,labOn?239:217,labOn?138:110)
 sun.intensity=labOn?3.02:3.8;sun.color.setHex(labOn?0xffe7c9:0xffd4a1)
 fill.color.setHex(labOn?0xc6dfee:0xffdcbb);fill.intensity=labOn?.84:.38
 sky.intensity=labOn?.63:.79;sky.color.setHex(0x9dbdde)
 rim.intensity=labOn?1.85:2.23;rim.color.setHex(labOn?0xffcf8f:0xffcb80)
 scene.environmentIntensity=labOn?.44:.27
 if(xr){sun.intensity*=.69;rim.intensity*=.6;fill.intensity*=.63}
 r.toneMappingExposure=labOn?.97:.87
 let ar=width/height,port=ar<1.08
 let yaw=(labOn?-.038:-.318)+ang
 let tilt=clamp((labOn?.475:.326)+rot,.024,1.536)
 let span=(labOn?Math.max(208,353/ar):Math.max(186,(port?237:327)/ar))/zoom
 cam.fov=labOn?18:22
 let dist=span/(2*Math.tan(cam.fov*pi/360))
 let target=labOn?V(pan,44,2):V(6,51,0)
 cam.aspect=ar;cam.far=Math.max(2400,dist+840)
 cam.position.set(target.x+dist*Math.sin(yaw)*Math.cos(tilt),target.y+dist*Math.sin(tilt),target.z+dist*Math.cos(yaw)*Math.cos(tilt))
 cam.lookAt(target)
 cam.setViewOffset(width,height,width*(labOn||port?0:-.075),!labOn&&port?-height*.034:0,width,height)
 cam.updateProjectionMatrix()
 return {angle:s.theta,w:s.w,weight:s.weight,z:b.z,slot:s.slot,k:s.k,r:s.r,phase:s.phase}
 }
 function size(w,h){width=Math.round(w);height=Math.round(h);r.setSize(width,height,false)}
 function draw(s,o){let q=layout(s,o);r.render(scene,cam);return q}
 function dispose(full=true){
 if(gl){const shared=new Set();for(let m of bags.material){const lut=r.properties.get(m)?.uniforms?.dfgLUT?.value;if(lut?.isTexture)shared.add(lut)}for(const lut of shared)lut.dispose();envTarget?.dispose()}
 scene.clear();sun.shadow.dispose();for(let set of Object.values(bags))for(let a of [...set])a.dispose()
 scene.environment=null;scene.background=null
 if(full){r.dispose();if(gl)r.forceContextLoss()}
 return Object.fromEntries(Object.entries(bags).map(([k,v])=>[k,v.size]))
 }
 progress(88)
 return {r,actual,src,draw,size,dispose,pick,hits,pcb:pcbBounds.getSize(V()).toArray(),cam,scene,bounds:bounds.getSize(V()).toArray(),setView(a,b,z,k=0){ang=a;rot=b;zoom=z;pan=k},getView(){return [ang,rot,zoom,pan]},get counts(){let x=r.info;return {calls:x.render.drawCalls??x.render.calls,triangles:x.render.triangles,geo:x.memory.geometries,tex:x.memory.textures}}}
}
