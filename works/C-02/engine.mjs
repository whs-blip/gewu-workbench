import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {solve,linkage,H,D,O,DEG,clamp} from './physics.mjs'
import {sheet,swept} from './assets/form.mjs'
import {fresh,inspect} from './wing.mjs'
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
 const result=await new GLTFLoader().setDRACOLoader(draco).loadAsync('assets/lingfu.glb')
 result.scene.traverse(o=>{if(o.isMesh){model[o.name]=o.geometry;o.material.dispose()}})
 if(!model.head_walnut)throw Error('缺少颈部')
 }catch(err){console.warn('木片改用现场生成',err);procedural=true}finally{draco?.dispose()}
 if(procedural){model=(await import('./assets/form.mjs')).form();src='procedural'}
 }
 await Promise.all([...['diff','nor_gl','rough','paper','oxide','char','bamboo','bronze','pitting'].map(async k=>{
 let t=tex(await loader.loadAsync('assets/'+k+'.webp'))
 if(!['nor_gl','rough','pitting'].includes(k))t.colorSpace=T.SRGBColorSpace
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
 const P=Object.fromEntries(Object.entries(M).map(([k,v])=>[k,std(v)]))
 const world=grp(scene),lab=grp(scene),bird=grp(scene),skeleton=grp(bird),link=grp(bird),cad=grp(bird)
 let stage=room({scene,world,lab,P,wood,textures,tex,tile,mesh,grp,cyl,box,std,line,mat})
 let sun=add(scene,new T.DirectionalLight(0xffd09a,3.8));sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.15;sun.shadow.bias=-.00012;sun.shadow.radius=3
 Object.assign(sun.shadow.camera,{left:-216,right:216,top:200,bottom:-200,near:5,far:860});sun.shadow.camera.updateProjectionMatrix()
 const fill=add(scene,new T.HemisphereLight(0xfff3e0,0xdeb397,.58)),rim=add(scene,new T.DirectionalLight(0xffd9aa,2.1));rim.position.set(80,140,-120)
 let sky=add(scene,new T.DirectionalLight(0xadede5,.74));sky.position.set(-60,180,-90)
 let groups={},base=solve(),shell=[],leaf=[],materials={},last='',ang=0,rot=0,zoom=1,width=1000,height=600
 let U={c:V(0,41,19),r:37,edge:1.6,glow:1.5,noise:.58,rate:1}
 let nu=!gl?{c:tsl.uniform(U.c),r:tsl.uniform(U.r),e:tsl.uniform(U.edge),g:tsl.uniform(U.glow),n:tsl.uniform(U.noise),a:tsl.uniform(U.rate)}:null
 const su={uc:{value:U.c},ur:{value:U.r},ue:{value:U.edge},ug:{value:U.glow},un:{value:U.noise},ua:{value:U.rate}}
 function finish(k,mode,bronze,vc=true){
 let id=[k,mode,bronze,vc].join('/')
 if(materials[id])return materials[id]
 let opt=bronze&&['walnut','heart','edge'].includes(k)?{map:textures.bronze,roughnessMap:textures.pitting,roughness:.89,metalness:.66}:bronze&&k==='brass'?{color:0x605f42,metalness:.63,roughness:.52}:M[k]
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
 let jade=mat(new T.LineBasicMaterial({color:0x64ffda,transparent:true,opacity:.88,depthTest:false,toneMapped:false})),gold=mat(new T.LineBasicMaterial({color:0xffbb52,transparent:true,opacity:.77,depthTest:false,toneMapped:false}))
 let edgeMat=mat(new T.LineBasicMaterial({color:0x68ffe0,transparent:true,opacity:.51,depthWrite:false,blending:T.AdditiveBlending}))
 let bounds=new T.Box3()
 for(let [name,g]of Object.entries(model)){
 let [a,k]=name.split('_'),p=groups[a]??=grp(bird),o=mesh(p,g,finish(k,'game',false))
 g.computeBoundingBox();bounds.union(g.boundingBox)
 o.name=name;o.userData={k,a};shell.push(o);if(a.startsWith('wing'))leaf.push(o)
 if(['walnut','heart'].includes(k)){
 let w=add(p,new T.LineSegments(geom(new T.EdgesGeometry(g,32)),edgeMat));w.visible=false;o.userData.w=w
 }
 }
 const curve=(p,m,pts,loop=false)=>{let a=line(p,m,new T.CatmullRomCurve3(pts.map(v=>V(...v)),loop).getPoints(116).map(v=>v.toArray()));a.renderOrder=18;return a}
 const traceHead=grp(skeleton),traceWing=grp(skeleton)
 curve(traceHead,jade,[[-65,92,3],[-44,79,7],[-32,75,6],[-18,76,6],[-15,71,7],[-18,58,8],[-27,49,15]])
 let oval=(x,y,z,a,b)=>Array.from({length:24},(_,i)=>[x+Math.cos(i*pi/12)*a,y+Math.sin(i*pi/12)*b,z])
 curve(skeleton,jade,oval(6,41,23,38,22),true)
 curve(skeleton,jade,[[-33,31,22],[-23,23,23],[5,19.5,24],[29,25,23],[41,41,21]])
 curve(skeleton,jade,[[-10,85,2],[-9,100,2],[-5,107,2],[6,110,2],[19,110,2],[25.5,104,2],[26,87,2]])
 line(traceWing,jade,[[-14,33,29],[47,33+61*Math.tan(22/DEG),29]]).renderOrder=18
 for(let [x,y] of [H,D,O]){curve(skeleton,gold,oval(x,y,31,3.1,3.1),true)}
 let mech=std({map:oxide,color:0xffcb84,roughness:.35,metalness:.58,emissive:0x351202}),accent=std({color:0x319e8e,metalness:.5,roughness:.29,emissive:0x05221a})
 const bars=[['O','A',4,mech],['A','B',7,accent],['D','B',10,mech],['E','K',13,mech],['K','H',16,accent],['D','O',1,accent],['D','H',1,accent]].map(([u,v,z,m],i)=>{
 let p=grp(link),o=box(p,m,0,0,z,1,i<5?3.2:5,2.3,.39),edge=line(cad,gold,[[0,0,0],[1,0,0]]);edge.renderOrder=14
 return {p,o,u,v,z,edge}})
 let pins=['A','B','D','E','O','K','H'].map((key,i)=>{
 let p=grp(link),r=i===2?3:2
 cyl(p,P.brass,0,0,9,r,17,'z');cyl(p,mech,0,0,18,r+.6,1.55,'z');cyl(p,P.onyx,0,0,19,r*.58,.6,'z');box(p,P.gold,0,0,19.44,r,.35,.2)
 return {p,key}})
 let crank=grp(link)
 cyl(crank,P.brass,0,0,-2,16,3,'z')
 for(let j=0;j<28;j++){let a=j*Math.PI/14;box(crank,mech,16*Math.cos(a),16*Math.sin(a),-2,2,2,2.5,.3).rotation.z=a}
 let falling=[],cuts=[],cut=false,bad=std({color:0xc02b10,emissive:0x811402,roughness:.6})
 const fixed=std(M.walnut)
 function cutWing(mask,detail,restore=false){
 for(let p of cuts){p.parent.remove(p);p.geometry.dispose()}cuts=[];falling=[];cut=!restore
 if(cut){
 for(let s of [-1,1]){
 let p=groups[s<0?'wingL':'wingR']
 for(let t of [0,1,2]){
 let bits=Uint8Array.from(mask,(a,i)=>a&&(detail.tag[i]!==detail.root?2:detail.danger[i]?1:0)===t?1:0)
 let g=sheet(bits,27*s,3.25,.08)
 if(g){let piece=mesh(p,g,t?bad:fixed);cuts.push(piece);if(t)falling.push({piece,s})}
 }
 }}
 last=''
 }
 function config(o){
 U.c.set(o.cx,o.cy,o.cz);su.ur.value=o.radius;su.ue.value=o.edge;su.ug.value=o.glow;su.un.value=o.grain;su.ua.value=o.freq
 if(nu){for(let [k,v] of Object.entries({r:o.radius,e:o.edge,g:o.glow,n:o.grain,a:o.freq}))nu[k].value=v}
 }
 function hinge(p,P,a){p.rotation.z=a;let [x,y]=P;p.position.x=x-x*Math.cos(a)+y*Math.sin(a);p.position.y=y-y*Math.cos(a)-x*Math.sin(a)}
 function layout(s,o){
 const labOn=o.stage==='lab',mode=o.mode,mix=o.mix??+labOn,xray=mode==='xray',diss=mode==='dissolve'
 const l=solve(s.l1,s.l2),t=s.phase
 let limit=(reach)=>(reach*reach-45*45-s.l1*s.l1)/(90*s.l1)
 let stopAngle=Math.acos(clamp(limit(36+s.l2),-1,1))
 if(45-s.l1<Math.abs(36-s.l2))stopAngle=Math.acos(clamp(limit(Math.abs(36-s.l2)),-1,1))
 let q=linkage(l.stop?stopAngle:t,s.l1,s.l2)
 if(!q)q=linkage(0)
 let isolated=!!o.shadow&&!labOn;const rig=isolated||(labOn&&!o.bronze);let key=[mode,o.bronze,cut,isolated,rig].join('')
 if(last!==key){
 for(let a of shell){
 let {k,w,a:section}=a.userData;a.visible=/^(wing|cap)/.test(section)?rig&&(!cut||!leaf.includes(a)):section.startsWith('relief')?!rig:true;a.material=finish(k,mode,o.bronze);if(w)w.visible=xray&&a.visible
 a.castShadow=!xray&&(!isolated||a.userData.a==="wingR")
 }
 for(let f of cuts)f.visible=rig;last=key}
 config(o)
 let e=o.bronze?0:o.explode*mix/100
 for(let [k,p] of Object.entries(groups)){
 let left=k.endsWith('L'),side=left?-1:1
 p.position.z=(k.startsWith('wing')||k.startsWith('cap')?68:k.startsWith('cheek')?42:k.startsWith('inner')?22:0)*side*e
 }
 let da=q.a-(base.lo+base.hi)/2,db=q.b-.775
 for(let p of [groups.wingR,groups.wingL]){
 hinge(p,D,da);p.position.z+=(p===groups.wingR?1:-1)*3.12}
 let response=o.bronze?0:clamp(s.x,0,1),lift=(q.a-base.lo)*(.007+.42*response)*(o.bronze?0:1)
 for(let p of [groups.reliefR,groups.reliefL]){
 hinge(p,D,lift);p.position.z=(p===groups.reliefR?1:-1)*Math.abs(lift)*31}
 hinge(traceWing,D,rig?da:lift)
 db*=o.bronze?0:rig?1:.061+.939*response
 for(let p of [groups.head,traceHead])hinge(p,H,db)
 for(let {piece,s:sign} of falling){let dt=clamp((s.tick-o.cutAt-40)/120,0,1.2);piece.position.y=-Math.min(31,108*dt*dt);piece.position.z=sign*8*dt;piece.rotation.z=sign*dt*.28}
 link.visible=xray||diss||e>.02
 crank.position.set(...O,0);crank.rotation.z=t
 for(let {p,o:g,u,v,z,edge} of bars){
 let [x,y]=q[u],[a,b]=q[v],len=Math.hypot(a-x,b-y)
 p.position.set((a+x)/2,(b+y)/2,0);p.rotation.z=Math.atan2(b-y,a-x);g.scale.x=len
 edge.geometry.attributes.position.setXYZ(0,x,y,z).setXYZ(1,a,b,z);edge.geometry.attributes.position.needsUpdate=true;edge.frustumCulled=false
 }
 for(let {p,key} of pins)p.position.set(...q[key],0)
 cad.visible=xray;skeleton.visible=xray||!!o.trace
 bird.position.x=l.stop&&!o.still?Math.sin(s.tick*.8)*.48:0
 world.visible=mix<.55;lab.visible=!world.visible
 scene.background=world.visible?stage.warm:stage.cool;stage.update(s,o,mix)
 const hour=s.clock-15.5
 sun.position.set(-228+36*hour,163-68*hour,85+57*hour)
 sun.intensity=(4.9-hour*.86)*(1-mix)+3.2*mix
 sun.color.setRGB(1,.647-hour*.095,.364-hour*.082);sky.intensity=.73+.32*mix
 fill.intensity=.39+.09*mix;rim.intensity=2.05+1.12*mix
 scene.environmentIntensity=.20+.105*mix
 if(isolated){
 sun.position.set(-116,149-65*hour,170+36*hour);sun.intensity=6.2-.72*hour
 rim.intensity*=.42;sky.intensity*=.48;scene.environmentIntensity*=.73
 }
 for(let f of cuts)f.castShadow=!isolated||f.parent===groups.wingR
 if(xray){sun.intensity*=.19;fill.intensity*=.29;rim.intensity*=.22;sky.intensity*=.14;scene.environmentIntensity*=.22;stage.sky.color.multiplyScalar(.21)}
 mech.emissive.setHex(xray?0x87410e:0x351202);accent.emissive.setHex(xray?0x076556:0x05221a)
 let ar=width/height,port=ar<1.06,offset=(port?0:isolated?.046:-.095)*(1-mix)
 let yaw=(-.3047*(1-mix)-(.26+e*.53)*mix)+ang,tilt=.211+rot+mix*(.176+e*.16)
 cam.fov=isolated?28:18+10*mix
 if(isolated){yaw+=.9747;tilt+=.364-.12*hour}
 let span=Math.max(158+32*e,(port?180+100*e:236+45*e)/ar)*(1+e*.17)/zoom,dist=span/(2*Math.tan(cam.fov*pi/360))
 if(isolated)dist*=port?1.42:1.08;let target=V(isolated?14:0,port?50:53,0);cam.aspect=ar
 cam.position.set(dist*Math.sin(yaw)*Math.cos(tilt),target.y+dist*Math.sin(tilt),dist*Math.cos(yaw)*Math.cos(tilt))
 cam.lookAt(target);cam.setViewOffset(width,height,width*offset,port?-height*.026:0,width,height)
 cam.updateProjectionMatrix()
 return q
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
 return {r,actual,src,draw,size,dispose,cutWing,hits,cam,scene,bounds:bounds.getSize(V()).toArray(),setView(a,b,z){ang=a;rot=b;zoom=z},getView(){return [ang,rot,zoom]},get counts(){let x=r.info;return {calls:x.render.drawCalls??x.render.calls,triangles:x.render.triangles,geo:x.memory.geometries,tex:x.memory.textures}}}
}
