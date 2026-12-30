import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {clamp,settings} from './physics.mjs'
import {swept} from './assets/form.mjs'
import {eye,adapt,rad,geometry} from './physics.mjs'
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
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(40,1,.018,98),textures={},bags={geometry:new Set(),texture:new Set(),material:new Set()}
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
 const result=await new GLTFLoader().setDRACOLoader(draco).loadAsync('assets/gewumuseum.glb')
 result.scene.traverse(o=>{if(o.isMesh){model[o.name]=o.geometry;o.material.dispose()}})
 if(!model.head_walnut)throw Error('缺少颈部')
 }catch(err){console.warn('木片改用现场生成',err);procedural=true}finally{draco?.dispose()}
 if(procedural){model=(await import('./assets/form.mjs')).form();src='procedural'}
 }
 await Promise.all([...['diff','nor_gl','rough','oxide','char','stone','cast','floor','polish','scroll','original'].map(async k=>{
 let t=tex(await loader.loadAsync('assets/'+k+(k==='original'?'.png':'.webp')))
 if(!['nor_gl','rough','cast','polish'].includes(k))t.colorSpace=T.SRGBColorSpace
 t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;textures[k]=t;progress(prog+=4)
 }),models().then(()=>progress(prog+=20)),new HDRLoader().loadAsync('assets/room.hdr').then(t=>{t.mapping=T.EquirectangularReflectionMapping;scene.environment=tex(t);scene.environmentIntensity=.28}),fetch('assets/vertex-ao.bin').then(x=>x.arrayBuffer()).then(b=>ao=new DataView(b)).catch(()=>{})])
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
 walnut:{...wood,color:0xae9072},heart:{...wood,color:0x61432e},edge:{map:textures.char,roughness:.91},silver:{color:0xe1decd,metalness:.72,roughness:.39},gold:{color:0xe4b666,metalness:.81,roughness:.35},brass:{map:oxide,color:0xe7b478,metalness:.72,roughness:.43},green:{color:0x238379,metalness:.28,roughness:.28},red:{color:0xb82913,roughness:.38},onyx:{color:0x120b05,roughness:.16},ivory:{color:0xffeca2}
 }

 Object.assign(M,{stone:{color:0xb2b0a6,map:textures.stone,roughness:.96,bumpMap:textures.cast,bumpScale:.0016},floor:{color:0xa6a9a8,map:textures.floor,roughnessMap:textures.polish,roughness:.88,metalness:.13},smoke:{color:0x191c20,roughness:.64},copper:{color:0xba7242,metalness:.79,roughness:.38}})
 const P=Object.fromEntries(Object.entries(M).map(([k,v])=>[k,std(v)]))
 const world=grp(scene),lab=grp(scene),bird=grp(scene)
 let sun=add(scene,new T.DirectionalLight(0xffd49b,2.07));sun.position.set(4.6,7,1.25);sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);sun.shadow.normalBias=.001;sun.shadow.bias=-.00007;sun.shadow.radius=3
 Object.assign(sun.shadow.camera,{left:-6,right:6,top:4,bottom:-5.6,near:.14,far:21});sun.shadow.camera.updateProjectionMatrix()
 const fill=add(scene,new T.HemisphereLight(0xe1efff,0xfadfb7,.68)),rim=add(scene,new T.DirectionalLight(0xa7ddff,1.03));rim.position.set(-4,2.2,-4)
 const groups={},shell=[],materials={}
 let ang=0,rot=0,zoom=1,pan=0,width=1000,height=600
 let U={c:V(0,41,19),r:37,edge:1.6,glow:1.5,noise:.58,rate:1}
 let nu=!gl?{c:tsl.uniform(U.c),r:tsl.uniform(U.r),e:tsl.uniform(U.edge),g:tsl.uniform(U.glow),n:tsl.uniform(U.noise),a:tsl.uniform(U.rate)}:null
 const su={uc:{value:U.c},ur:{value:U.r},ue:{value:U.edge},ug:{value:U.glow},un:{value:U.noise},ua:{value:U.rate}}
 function finish(k,mode,bronze,vc=true){
 let id=[k,mode,bronze,vc].join('/')
 if(materials[id])return materials[id]
 let opt=M[k]
 if(mode==='xray')return materials[id]=mat(new T.MeshBasicMaterial({color:['gold','brass'].includes(k)?0xffbf5a:0x68ffd7,transparent:true,opacity:['gold','brass'].includes(k)?.26:.089,depthWrite:false}))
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
 const bounds=new T.Box3(),halls=['back','stands','shell','roof','slab'],targets=[]
 let edgeMat=mat(new T.LineBasicMaterial({color:0x7fcfc0,transparent:true,opacity:.44,depthWrite:false}))
 const groupOn=(p,a)=>groups[a]??=grp(p)
 for(let [name,g]of Object.entries(model)){
 let [a,k]=name.split('_'),big=halls.includes(a),p=groupOn(big?scene:bird,a)
 if(big){
 g.translate(-165,0,0).scale(.1,.1,.1)
 let pos=g.attributes.position,col=g.attributes.color
 for(let i=0;i<pos.count;i++){
 let x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),ao=col.getX(i),l=1
 if(a==='shell')l=.24
 if(a==='back')l=.72
 if(a==='slab')l=.77
 if(a==='stands')l=1.32
 let h=(a==='back'?Math.exp(-((x*x*.28+(y-2)**2*.3+(z+3)**2*.4))):0)
 col.setXYZ(i,ao*(l+h*.78),ao*(l+h*.31),ao*(l+h*.07))
 }}else{g.computeBoundingBox();bounds.union(g.boundingBox)}
 const obj=mesh(p,g,finish(k,'game',false),0,0,0,a!=='roof'&&a!=='shell'&&a!=='slab'&&a!=='back')
 obj.name=name;obj.userData={a,k,big};shell.push(obj)
 if(big){
 let w=add(p,new T.LineSegments(geom(new T.EdgesGeometry(g,25)),edgeMat));w.visible=false;obj.userData.w=w
 }else{obj.userData.place=3;targets.push(obj)}
 }
 bird.position.set(2.22,1.325,-.64);bird.scale.setScalar(.345/132);bird.rotation.y=-.12
 const style=room({scene,bird,lab,world,targets,mesh,box,cyl,P,mat,tex,geom,grp,add,V,textures,std,line,tile,finish})
 scene.traverse(obj=>{if(obj.geometry)geom(obj.geometry)})
 const hinge=(p,x,y,z,a,b=0)=>{p.rotation.set(b,0,a);p.position.set(x,y,z).sub(V(x,y,z).applyEuler(p.rotation))}
 let last='',sizeWing=geometry().wing
 const clear=new T.Color(0x12171b),black=new T.Color(0x090e10),xr=new T.Color(0x03121a)
 const center=V(),work=V(),ray=new T.Raycaster()
 function pick(x,y){
 ray.setFromCamera(new T.Vector2(2*x-1,1-2*y),cam)
 const q=ray.intersectObjects(targets.filter(t=>{for(let p=t;p;p=p.parent)if(!p.visible)return false;return true}),false)
 return q.length?q[0].object.userData.place:null
 }
 function layout(s,o){
 let labOn=o.stage==='lab',xray=o.mode==='xray',cut=o.mode==='dissolve',ar=width/height,port=ar<1.01
 let bright=s.lux>=2000
 world.visible=!labOn;lab.visible=labOn;groups.shell.visible=groups.roof.visible=groups.slab.visible=!labOn
 scene.background=xray?xr:labOn?black:clear
 r.toneMappingExposure=bright?1.44:labOn?.955:.93
 sun.intensity=bright?4.4:labOn?2.37:1.65;fill.intensity=bright?1.44:labOn?.95:.71
 scene.environmentIntensity=xray?.13:labOn?.34:.25
 U.c.set(o.cx,o.cy,o.cz);U.r=o.radius;U.edge=o.edge;U.glow=o.glow*o.flash;U.noise=o.grain;U.rate=o.freq
 su.ur.value=U.r;su.ue.value=U.edge;su.ug.value=U.glow;su.un.value=U.noise;su.ua.value=U.rate
 if(nu){nu.r.value=U.r;nu.e.value=U.edge;nu.g.value=U.glow;nu.n.value=U.noise;nu.a.value=U.rate}
 if(last!==o.mode){
 for(let obj of shell){let {a,k,w,big}=obj.userData
 obj.material=finish(k,big?o.mode:'game',false)
 if(w)w.visible=xray}
 last=o.mode}
 let b=clamp(s.a[2][0],0,1)
 hinge(groups.head,-18,54,0,b*13.8*rad)
 for(let sign of [-1,1]){let p=groups[sign===1?'reliefR':'reliefL'];hinge(p,-10,47,sign*20,b*.12,-sign*b*sizeWing*rad/2)}
 style.update(s,o)
 cam.clearViewOffset();cam.aspect=ar;cam.rotation.order='YXZ'
 if(!labOn){
 const entry=clamp((s.z-3)/2.48,0,1)*(1-s.door),d=Math.hypot(s.x-2.22,s.z+.64)
 let hf=72+7*entry
 if(s.site===2&&!s.trip)hf=58
 else if(d<1.08)hf=69+3*clamp((d-.45)/.63,0,1)
 else if(s.site===1&&!s.trip)hf=81
 if(port)hf=Math.max(44,hf-4)
 let f=2*Math.atan(Math.tan(hf*rad/2)/ar)/rad
 cam.fov=Math.min(125,f);cam.near=.014;cam.zoom=s.camZoom
 cam.position.set(s.x,eye,s.z);cam.rotation.set(s.pitch,-s.yaw,0,'YXZ')
 if(!port&&entry)cam.setViewOffset(width,height,-.085*width*entry,0,width,height)
 }else{
 const pose=Math.round(pan)
 let points=[[0,.58,.78],[-2.22,1.15,-.62],[0,2,-3.05],[2.22,1.46,-.64],[0,-.51,3.3]]
 center.set(...(points[pose]||points[0]))
 const tilt=clamp([.419,.29,.045,.135,.32][pose]+rot,-.04,1.48),yaw=[.174,.24,0,-.35,.25][pose]+ang
 const dist=[28.55,2.32,5.7,.59,13.8][pose]/zoom*Math.max(1,1.5/ar)
 cam.fov=pose===0?34:39;cam.zoom=1;cam.near=.02;cam.position.set(center.x+Math.sin(yaw)*Math.cos(tilt)*dist,center.y+Math.sin(tilt)*dist,center.z+Math.cos(yaw)*Math.cos(tilt)*dist)
 cam.lookAt(center)
 }
 cam.updateProjectionMatrix();cam.updateMatrixWorld()
 return {eye:cam.position.toArray(),fov:cam.fov,angle:s.yaw,tilt:s.pitch,phase:s.p,wing:b*sizeWing,nod:b*13.8}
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
 progress(91)
 return {r,actual,src,draw,size,dispose,pick,hits,cam,scene,bounds:bounds.getSize(V()).toArray(),setView(a,b,z,k=0){ang=a;rot=b;zoom=z;pan=k},getView(){return [ang,rot,zoom,pan]},get counts(){let x=r.info;return {calls:x.render.drawCalls??x.render.calls,triangles:x.render.triangles,geo:x.memory.geometries,tex:x.memory.textures}}}
}
