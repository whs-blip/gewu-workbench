import * as T from 'three';
import {orbits} from './orbit.js';
import {buildHall} from './hall.js';
import {maps,makePool} from './instances.js';
import {section} from './section.js';
import {windowLoops} from './patterns.js';
import {shafts} from './shafts.js';
import {guides} from './guides.js';
const V=(...v)=>new T.Vector3(...v);
const projection=Array.from({length:12},(_,i)=>windowLoops(i+1).length);
export async function build(){
 const proc=new URLSearchParams(location.search).get('asset')==='procedural';
 const [src,materials]=await Promise.all([buildHall(proc),maps()]);
 const pool=makePool(materials),fx={lod:3,pool},root=new T.Group(),overlay=new T.Group();
 root.name='LatticeStudio';root.userData.label='百窗复廊';
 root.add(src.land,pool.layer);overlay.add(pool.looseLayer);
 return {root,overlay,source:src.source,fx,src,
  pose(s,x,k){
   if(!fx.lens){root.visible=false;return}
   src.update(s,k);pool.update(s,k)
  },
  snapshot(){return {lod:fx.lod,split:pool.mode==='A',leaks:pool.leaks}},
  restore(record){
   fx.lod=record.lod;if(pool.mode==='A')pool.batch();
   if(record.split){pool.loose();for(let i=0;i<record.leaks;i+=600)pool.inject()}
  },
  dispose(){
   fx.lens?.background.dispose();fx.bounce?.shadow.dispose();fx.white?.dispose();fx.whiteLeaf?.dispose();
   fx.cut?.dispose();fx.guides?.dispose();pool.dispose();src.dispose()
  }}
}
function backdrop(){
 const c=document.createElement('canvas');c.width=2048;c.height=1152;
 const g=c.getContext('2d'),bg=g.createRadialGradient(805,371,41,969,495,1123);
 bg.addColorStop(0,'#333134');bg.addColorStop(.42,'#242326');bg.addColorStop(.69,'#1b1b1e');bg.addColorStop(1,'#0e0e11');
 g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);
 g.save();g.translate(1024,919);g.rotate(.13);g.scale(1,.149);
 const shade=g.createRadialGradient(0,0,26,0,0,996);
 shade.addColorStop(0,'#060404fb');shade.addColorStop(.64,'#040202ca');shade.addColorStop(1,'#0c0b0a00');
 g.fillStyle=shade;g.fillRect(-1000,-1000,2000,2000);g.restore();
 const frame=g.getImageData(0,0,c.width,c.height);let seed=46;
 for(let i=0;i<frame.data.length;i+=4){
   const z=((seed=seed*16807%2147483647)/2147483647-.5)*4;
   for(let j=0;j<3;j++)frame.data[i+j]+=z
 }
 g.putImageData(frame,0,0);
 const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;return texture
}
function lens(engine){
 const {scene,view,canvas}=engine.scene,c=orbits.get(canvas);
 c.maxDistance=94;c.minDistance=.18;c.maxPolarAngle=1.7;
 const cam=view.camera;cam.fov=26;cam.near=.029;cam.far=168;cam.updateProjectionMatrix();
 let aspect=0,framed=false,slot=0;
 const preset={
   hall:[[7.73,7.38,21.65],[.22,1.448,.2]],
   window:[[.31,1.78,3.84],[0,1.22,0]],
   tile:[[4.78,4.85,5.21],[2.7,3.17,1.39]],
   base:[[8.05,.53,7.39],[5.08,-.32,1.54]],
   bamboo:[[-4.65,1.14,4.43],[-6.27,2.29,1.82]]
 };
 function align(id){
   const [pos,target]=preset[id],eye=V(...pos),at=V(...target);
   framed=id==='window';slot=engine.tape.values.windowPattern;
   if(framed){eye.x+=(slot-6.5)*1.12;at.x+=(slot-6.5)*1.12}
   const width=canvas.clientWidth/Math.max(canvas.clientHeight,1);
   const zoom=id==='hall'?Math.max(1,Math.min(4,1.725/width)):Math.max(.94,1.24/width);
   eye.sub(at).multiplyScalar(zoom).add(at);
   view.restore({pos:eye.toArray(),target,ortho:false,zoom:1})
 }
 const home=()=>align('hall');
 const resize=view.resize;view.reset=home;
 view.resize=(ar,lock)=>{
   resize(ar,false);if(lock&&Math.abs(ar-aspect)>.0001)home();
   aspect=ar;view.camera.near=.029;view.camera.far=168;view.camera.updateProjectionMatrix();
   if(framed&&slot!==engine.tape.values.windowPattern)align('window')
 };
 home();document.getElementById('resetCamera').addEventListener('click',home,{signal:engine.controller.signal});
 for(const o of scene.children)if(o.isMesh&&o.geometry.type==='PlaneGeometry')o.visible=false;
 scene.background=backdrop();return {align,home,preset,background:scene.background}
}
export async function installScene(engine){
 const {scene,model,device,roots,channels}=engine.scene;
 const {root,fx,overlay}=model,{pool}=fx,{renderer:r,nodes}=device;
 root.visible=true;fx.lens=lens(engine);
 const sun=roots[1].getObjectByName('Key'),sky=roots[1].getObjectByName('Fill'),bounce=roots[1].getObjectByName('Rim');
 sun.color.setHex(0xffcb91);sun.intensity=10.35;
 if(!nodes)sun.shadow.mapSize.setScalar(engine.state.quality==='low'?1024:2048);
 Object.assign(sun.shadow.camera,{left:-8,right:8,bottom:-5,top:5.5,near:.2,far:54});
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.0028;sun.shadow.bias=-.000038;sun.shadow.radius=1.14;
 sky.color.setHex(0xe5edff);sky.groundColor.setHex(0xd4aa7e);sky.intensity=.64;
 fx.bounce=bounce;bounce.intensity=2.32;bounce.color.setHex(0xffcc88);bounce.castShadow=true;
 bounce.shadow.mapSize.set(1024,1024);
 Object.assign(bounce.shadow.camera,{left:-8,right:8,top:5,bottom:-3,near:.2,far:40});
 bounce.shadow.camera.updateProjectionMatrix();bounce.shadow.bias=-.00006;bounce.shadow.normalBias=.006;bounce.shadow.radius=1.35;
 const shafts3D=shafts();overlay.add(shafts3D.o);
 r.toneMappingExposure=.96;
 const solids=[];root.traverse(o=>{if(o.isMesh)solids.push(o)});
 const white=fx.white=new T.MeshStandardMaterial({color:0xeae6df,side:T.DoubleSide,roughness:.78});
 const paper=fx.whiteLeaf=white.clone();paper.map=pool.byName.leaf.mat.map;paper.alphaTest=.36;
 const cut=fx.cut=section(engine.scene);
 const guides3D=fx.guides=guides(pool);overlay.add(guides3D.group);
 device.draw=(scene,camera)=>{
   const {tape,state}=engine,{s,values:k}=tape;
   if(scene.fog){scene.fog.color.setHex(0xc5aa88);scene.fog.density=.002}
   scene.environmentIntensity=state.light?.19:.07;
   for(const o of scene.children)if(o.isAmbientLight)o.intensity=.42;
   const a=k.sunAzimuth*Math.PI/180,e=k.sunElevation*Math.PI/180;
   bounce.position.set(-Math.cos(.55*a),.33*Math.sin(e),.42+.17*Math.sin(a)).normalize().multiplyScalar(18);
   shafts3D.update(a,e,state.light&&state.fog&&fx.lod===3&&state.channel==='pbr'&&root.visible&&state.mode!=='dissolve'&&!state.xray);
   sun.position.set(-Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e)).multiplyScalar(24);
   pool.looseLayer.visible=root.visible&&pool.layer.visible&&fx.lod!==1;
   if(pool.mode==='A'){
    pool.looseLayer.position.copy(pool.layer.position);pool.looseLayer.quaternion.copy(pool.layer.quaternion);
    pool.looseLayer.scale.copy(pool.layer.scale)
   }
   const old=root.visible;
   if(fx.lod===1)root.visible=false;
   guides3D.update(state,k,s,fx.lod,channels.distance,camera);
   const swap=fx.lod===2?[...solids,...pool.looseLayer.children].map(o=>[o,o.material,o.instanceColor]):[];
   for(const [o,m] of swap){o.material=m.alphaTest?paper:white;if(o.isInstancedMesh)o.instanceColor=null}
   r.info.reset();cut.before(state);
   try{r.render(scene,camera)}
   finally{root.visible=old;for(const [o,m,c] of swap){o.material=m;if(o.isInstancedMesh)o.instanceColor=c}}
   const stat=r.info.render,calls=nodes?stat.drawCalls:stat.calls;
   if(fx.lod===3&&pool.layer.visible&&root.visible&&!state.xray&&state.mode!=='dissolve'){
     pool.counts[pool.mode]=calls;
     if(pool.mode==='A'&&!pool.leaks)pool.counts.cleanA=calls
   }
   return {calls,tri:stat.triangles,renderCalls:nodes?stat.calls:null,...pool.stats(),
     tick:s.tick,lod:fx.lod,sunElevation:k.sunElevation,paths:projection[k.windowPattern-1]}
 };
 Object.assign(engine.scene.base,engine.scene.transforms())
}
