import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {clamp,settings} from './physics.mjs'
import {swept} from './assets/form.mjs'
import {bench} from './bench.mjs'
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
 const result=await new GLTFLoader().setDRACOLoader(draco).loadAsync('assets/houxi.glb')
 result.scene.traverse(o=>{if(o.isMesh){model[o.name]=o.geometry;o.material.dispose()}})
 if(!model.head_walnut)throw Error('缺少颈部')
 }catch(err){console.warn('木片改用现场生成',err);procedural=true}finally{draco?.dispose()}
 if(procedural){model=(await import('./assets/form.mjs')).form();src='procedural'}
 }
 await Promise.all([...['diff','nor_gl','rough','paper','oxide','char','bamboo','mask','braid'].map(async k=>{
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
 Object.assign(M,{
 pcb:{map:textures.mask,color:0xb6ccbe,roughness:.59,metalness:.17},trace:{color:0x6bc49c,metalness:.51,roughness:.36},
 porcelain:{color:0xddd5c4,roughness:.54},ochre:{color:0xe5a338,roughness:.44},socket:{color:0x191c20,roughness:.67},
 blue:{color:0x173959,roughness:.43,metalness:.38},dark:{color:0x24292c,roughness:.58},copper:{color:0xdb8246,metalness:.61,roughness:.33},glass:{color:0x0e2025,metalness:.57,roughness:.18},jade:{color:0x168170,roughness:.36}})
 const P=Object.fromEntries(Object.entries(M).map(([k,v])=>[k,std(v)]))
 const world=grp(scene),lab=grp(scene),bird=grp(scene),kit=grp(lab)
 let stage=room({scene,world,lab,P,wood,textures,tex,tile,mesh,grp,cyl,box,std,line,mat})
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
 let edgeMat=mat(new T.LineBasicMaterial({color:0x5cffe9,transparent:true,opacity:.52,depthWrite:false,blending:T.AdditiveBlending}))
 kit.position.set(58,1.58,0)
 for(let [name,g] of Object.entries(model)){
 let [a,k]=name.split('_'),isKit=a.startsWith('kit'),p=groups[a]??=grp(isKit?kit:bird)
 if(isKit)g.translate(-147,0,0)
 if(a==='kitarm')g.translate(-24,0,16)
 let o=mesh(p,g,finish(k,'game',false))
 g.computeBoundingBox()
 if(a==='kitpcb')pcbBounds.union(g.boundingBox)
 if(!isKit)bounds.union(g.boundingBox)
 o.name=name;o.userData={k,a,isKit};shell.push(o)
 if(['kitcpu','kitplate','kitdrive','kitpcb','kittank','kittof','kitcell','kitparts','cheekL','cheekR','head','core'].includes(a)&&!['trace','silver','gold','brass'].includes(k)){
 let w=add(p,new T.LineSegments(geom(new T.EdgesGeometry(g,33)),edgeMat));w.visible=false;o.userData.w=w
 }}
 groups.kitarm.position.set(24,0,-16)
 const led=std({color:0xffc25d,emissive:0xff6210,roughness:.31})
 const benchRig=bench({lab,kit,P,wood,textures,mesh,tex,mat,grp,cyl,box,std,line,led})
 const lightPath=Array.from({length:60},(_,i)=>{let t=i*pi/30;return [5.8+33.2*Math.cos(t),30.3,26.51*Math.sin(t)]})
 mesh(bird,swept(lightPath,.31,true,120),led,0,0,0,false,false)
 const inner=grp(bird)
 box(inner,P.pcb,5.2,36,1,39,1.6,24,1)
 box(inner,P.blue,20,42,-3,12.2,23,12,.6)
 for(let [m,k]of [[P.jade,0],[P.copper,1],[P.brass,2]])mesh(inner,swept([[-28,44,11],[-16,38+k*2,6],[1,42+k,10],[15,39,1+k]],.54),m)
 for(let i=-1;i<2;i++)box(inner,led,i*5,35,14,3,2.6,2)
 const glow=add(kit,new T.PointLight(0xff8a28,140,45,2));glow.position.set(-5,12,24)
 const ray=new T.Raycaster()
 function pick(u,v){ray.setFromCamera(new T.Vector2(2*u-1,1-2*v),cam)
 let uv=ray.intersectObject(benchRig.monitor,false)[0]?.uv
 return uv?clamp(15+(uv.x*1600-166)*80/1254,15,95):null}
 function config(o){
 U.c.set(o.cx,o.cy,o.cz);su.ur.value=o.radius;su.ue.value=o.edge;su.ug.value=o.glow;su.un.value=o.grain;su.ua.value=o.freq
 if(nu){for(let [k,v] of Object.entries({r:o.radius,e:o.edge,g:o.glow,n:o.grain,a:o.freq}))nu[k].value=v}
 }
 function hinge(p,P,a){p.rotation.z=a;let [x,y]=P;p.position.x=x-x*Math.cos(a)+y*Math.sin(a);p.position.y=y-y*Math.cos(a)-x*Math.sin(a)}
 function layout(s,o){
 let labOn=o.stage==='lab',xr=o.mode==='xray',diss=o.mode==='dissolve'
 world.visible=bird.visible=!labOn;lab.visible=labOn;inner.visible=xr||diss
 let key=[labOn,o.mode].join('/')
 if(key!==last){
 for(let a of shell){
 let {k,w,isKit,a:id}=a.userData
 if(labOn!==isKit)continue
 let section=o.mode
 if(isKit&&((diss&&!['kitdrive','kitarm','kittank','kitplate'].includes(id))||(xr&&['kitmotor','kitcpu','kitparts'].includes(id))))section='game'
 a.material=finish(k,section,false)
 if(w)w.visible=xr
 a.castShadow=!xr
 }
 last=key
 }
 let values={...settings,...o}
 if(!labOn){values.cx=values.cx-87;values.cy+=14;values.cz+=31}
 config(values)
 groups.kittank.visible=s.cap
 groups.kitarm.rotation.y=s.angle*pi/180
 let x=o.still?0:s.wing
 for(let p of [groups.reliefL,groups.reliefR]){
 hinge(p,[-14,33],x*.21);p.position.z=(p===groups.reliefR?1:-1)*x*7
 }
 hinge(groups.head,[-18,55],o.still?0:s.angle*pi/180)
 led.emissiveIntensity=.14+s.light*8*(o.flash??1);glow.intensity=380*s.light
 if(labOn)benchRig.update(s,o)
 let {a,hour}=stage.update(s,o)
 scene.background=labOn?stage.cool:stage.warm
 const dusk=clamp(1-Math.abs(hour-17.65)/3.7,0,1),night=clamp((hour-18)/4.7,0,1)
 sun.position.set(labOn?-93:-(153-11*(hour-12)),labOn?228:66+a*157,labOn?146:111+(hour-13)*4)
 sun.intensity=labOn?2.95:4.41*a
 sun.color.setRGB(1,.81-dusk*.38,.61-dusk*.47).lerp(new T.Color(0x6eafff),night)
 fill.color.setHex(labOn?0xc8ebff:0xffeddb).lerp(new T.Color(0x78b0ff),labOn?0:night)
 fill.intensity=labOn?.79:.31+a*.26
 sky.intensity=labOn?.83:.44+a*.53;sky.color.setHex(0x8cd9f8)
 rim.intensity=labOn?1.68:1.09+a*.94
 rim.color.setHex(labOn?0xffc17b:0xffdfad).lerp(new T.Color(0x7aabff),labOn?0:night)
 scene.environmentIntensity=labOn?.41:.155+.131*a
 if(xr){sun.intensity*=.35;rim.intensity*=.45;fill.intensity*=.47}
 r.toneMappingExposure=labOn?.94:.86
 let ar=width/height,port=ar<1.08
 let yaw=(labOn?-.063:-.359)+ang
 let tilt=clamp((labOn?1.036:.27)+rot,.075,1.536)
 let span=(labOn?Math.max(153,279/ar):Math.max(196,(port?214:310)/ar))/zoom
 cam.fov=labOn?19:22
 let dist=span/(2*Math.tan(cam.fov*pi/360))
 let target=labOn?V(pan,6,1):V(0,53,0)
 cam.aspect=ar
 cam.position.set(target.x+dist*Math.sin(yaw)*Math.cos(tilt),target.y+dist*Math.sin(tilt),target.z+dist*Math.cos(yaw)*Math.cos(tilt))
 cam.lookAt(target)
 cam.setViewOffset(width,height,width*(labOn||port?0:-.071),!labOn&&port?-height*.013:0,width,height)
 cam.updateProjectionMatrix()
 return {angle:s.angle,wing:s.wing,light:s.light,mode:s.mode,clock:s.clock,distance:s.cm}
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
