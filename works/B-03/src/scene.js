import * as T from 'three';
import {orbits} from './orbit.js';
import {buildBoat} from './boat.js';
import {createFluid} from './fluid-gpu.js';
import {makeRiver} from './river.js';
import {snowField} from './weather.js';
import {bank,buildShore} from './shore.js';
import {buildBed} from './bed.js';
import {backdrop,plinth} from './studio.js';
import {lampGlow,quiver} from './air.js';

export async function build(){
 const proc=new URLSearchParams(location.search).get('asset')==='procedural';
 const [src,bankMesh,base]=await Promise.all([buildBoat(proc),buildShore(),plinth()]);
 const root=new T.Group(),overlay=new T.Group(),fx={};
 root.name='RiverSitting';root.userData.label='寒江涡雪';
 src.boat.position.set(2.28,0,-1.45);src.boat.rotation.y=.13;src.rock.position.set(-1.56,0,3.65);src.rock.scale.set(1.36,1.34,1.34);
 src.boat.userData.label='江南扁舟';src.rock.userData.label='积雪青礁';
 for(const n of ['LappedCedar','Gunwale','MooringHemp','StrawRaincoat','ReedBundles','WovenHat','FishingPole','AnglerFaceHands']){
   const m=src.boat.getObjectByName(n).material;
   m.color.multiplyScalar(n==='FishingPole'?5.5:3.25)
 }
 src.lamp.userData.label='篾骨灯 · 摆心';
 root.add(src.boat,src.rock,bankMesh,base);

 let manual=0,last=0;
 return {root,overlay,source:src.source,src,fx,dynamic:src.lamp,
  pose(s,xray,k){if(!fx.lens)root.visible=false;last=s.angle;src.lamp.rotation.z=manual+last},
  moved(o){if(o===src.lamp)manual=o.rotation.z-last},
  resetNode(o){if(o===src.lamp)manual=0},
  snapshot(){return {offset:manual}},
  restore(s){manual=s?.offset??0},
  dispose(){fx.snow?.dispose();fx.lens?.background.dispose();fx.river?.dispose();fx.fluid?.dispose();fx.gray?.dispose()}
 }
}
function lens(engine){
 const {scene,view,canvas,roots,device}=engine.scene,control=orbits.get(canvas);
 control.maxDistance=79;control.minDistance=.38;control.maxPolarAngle=Math.PI*.67;
 const cam=view.camera;cam.fov=26;cam.near=.038;cam.far=192;cam.updateProjectionMatrix();
 let aspect=0;
 const preset={
   river:[[10.55,6.86,24.5],[-.47,-.39,.4]],
   lantern:[[-.92,.86,1.78],[.32,.465,-.99]],
   glass:[[2.1,-.69,14],[.64,-.98,5.64]],
   wake:[[1.42,5.04,11.87],[1.01,.015,3.45]],
   map:[[0,32.8,.18],[0,0,0]]
 };
 function align(id){
   const [pos,target]=preset[id],eye=new T.Vector3(...pos),at=new T.Vector3(...target);
   const width=canvas.clientWidth/Math.max(canvas.clientHeight,1);
   const zoom=id==='river'?Math.max(1,Math.min(4,1.62/width)):Math.max(.88,1.5/width);
   eye.sub(at).multiplyScalar(zoom).add(at);
   view.restore({pos:eye.toArray(),target,ortho:false,zoom:1})
 }
 const home=()=>align('river');
 view.reset=home;const resize=view.resize;
 view.resize=(ar,lock)=>{
   resize(ar,false);if(lock&&Math.abs(ar-aspect)>.0001)home();
   aspect=ar;view.camera.near=.038;view.camera.far=192;view.camera.updateProjectionMatrix()
 };
 home();document.getElementById('resetCamera').addEventListener('click',home,{signal:engine.controller.signal});
 for(const child of scene.children)if(child.isMesh&&child.geometry.type==='PlaneGeometry')child.visible=false;
 const lights=roots[1],key=lights.getObjectByName('Key'),rim=lights.getObjectByName('Rim'),fill=lights.getObjectByName('Fill');
 key.position.set(-6,9,5);key.color.setHex(0xcbdfff);key.intensity=1.52;
 Object.assign(key.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:.2,far:28});
 key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=.002;key.shadow.bias=-.00025;
 rim.position.set(4,5,-8);rim.intensity=2.66;rim.color.setHex(0xbddeff);
 fill.intensity=.81;fill.groundColor.setHex(0x203b50);
 device.renderer.toneMappingExposure=.89;
 scene.background=backdrop();
 return {align,home,preset,background:scene.background}
}
export async function installScene(engine){
 const {scene,model,device,channels}=engine.scene;
 const {src,overlay,fx,root}=model;
 const {renderer:r,nodes}=device;
 root.visible=true;fx.lens=lens(engine);
 const f=fx.fluid=await createFluid(r);
 const bed=fx.bed=await buildBed(bank,nodes);
 const river=fx.river=await makeRiver(device,f,bank,bed),snow=fx.snow=snowField(device),grid=fx.grid=quiver();
 const light=new T.PointLight(0xff9e49,1,4.1,2);light.name='Lantern2400K';light.userData.kelvin=2400;
 const beacon=lampGlow();src.emitter=light;
 overlay.add(river.surface,river.glass.group,snow.group,grid.lines,beacon,light);
 const gray=fx.gray=new T.MeshStandardMaterial({color:0x7c8a91,roughness:.9,side:T.DoubleSide});
 engine.log('info',f.backend+' · 双水线域已初始化');
 const objects=[];
 root.traverse(o=>{if(o.isMesh)objects.push(o)});
 device.draw=(scene,camera)=>{
  const k=engine.tape.values,s=engine.tape.s,state=engine.state,flow=engine.tape.f;
  const visible=state.light&&root.visible&&src.boat.visible&&src.lamp.visible&&src.lamp.getObjectByName('LitRicePaper').visible&&state.channel==='pbr'&&s.version!==1;
  const x=state.xray,study=s.version===1;
  const fallback=study&&state.mode!=='dissolve'&&state.channel==='pbr'?objects.map(o=>o.material):null;
  if(fallback)for(const m of objects)m.material=gray;
  if(scene.fog){
    scene.fog.density=k.fogDensity*.17;scene.fog.color.setHex(0x809ab0)
  }
  scene.environmentIntensity=state.light?.19:.02;
  for(const o of scene.children)if(o.isAmbientLight)o.intensity=.24;
  src.paper.emissiveIntensity=visible?k.lanternGlow*1.7:0;
  src.paper.color.setHex(visible?0xffb85d:0x514432);
  src.lamp.localToWorld(light.position.set(0,-.36,0));
  light.visible=visible;light.intensity=1.54*k.lanternGlow;
  beacon.position.copy(light.position).lerp(camera.position,Math.min(.25,.155/camera.position.distanceTo(light.position)));
  beacon.visible=visible&&!x&&state.fog;beacon.material.opacity=.55*k.lanternGlow;
  f.update(flow);
  snow.update(s,k,state,camera);grid.update(flow,src.rock.position,state,channels.distance);
  river.update(state,s,k,src,visible);
  r.info.reset();
  try{
    river.glass.draw(camera,state,s,k,flow,src,visible);
    if(!nodes&&!camera.isOrthographicCamera&&camera.position.y>.01&&state.channel==='pbr'&&!x&&!study)river.mirror(scene,camera,overlay);
    r.render(scene,camera)
  }finally{if(fallback)objects.forEach((o,i)=>o.material=fallback[i])}
  const stat=r.info.render,g=f.stats.drawCalls;
  return {calls:(nodes?stat.drawCalls:stat.calls)+g,tri:stat.triangles+g,renderCalls:nodes?stat.calls:null,dispatches:f.stats.dispatches+snow.calls,snow:snow.count}
 };
 Object.assign(engine.scene.base,engine.scene.transforms());
}
