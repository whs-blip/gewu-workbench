import {instruments} from './instruments.js';
import * as T from 'three';
import {buildCourt} from './court.js';
import {bindWalker} from './motion.js';
import {orbits} from './orbit.js';
import {sunDir} from './mechanics.js';
import {lights} from './light.js';
import {basin} from './basin.js';
import {stonecut} from './stonecut.js';
const V=(...p)=>new T.Vector3(...p);

export async function build(){
 const proc=new URLSearchParams(location.search).get('asset')==='procedural';
 const src=await buildCourt(proc);
 const root=new T.Group(),overlay=new T.Group(),fx={};
 root.name='Daylight';root.userData.label='日晷石苑';root.add(src.land,src.walker);
 const rig=bindWalker(src.walker);
 return {root,overlay,source:src.source,src,fx,rig,
  pose(s,x,k){
   if(!fx.lens){root.visible=false;return}
   src.update(s,k,fx.engine.state.light);rig.update(s)
  },
  snapshot(){return {camera:fx.lens?.index()??1}},
  restore(data){fx.lens.setIndex(data.camera)},
  dispose(){
    fx.debug?.dispose();fx.lens?.background.dispose();fx.pool?.dispose();fx.light?.dispose();fx.cut?.dispose();src.dispose()
  }
 }
}
function backdrop(){
 const c=document.createElement('canvas');c.width=2048;c.height=1152;
 const p=c.getContext('2d'),g=p.createRadialGradient(880,361,54,967,450,1095);
 for(const [x,v] of [[0,'#4c3524'],[.39,'#36261d'],[.705,'#1e1612'],[1,'#0e0b09']])g.addColorStop(x,v);
 p.fillStyle=g;p.fillRect(0,0,c.width,c.height);
 p.save();p.translate(1028,957);p.scale(1,.205);
 const h=p.createRadialGradient(0,0,65,0,0,749);
 h.addColorStop(0,'#060301fe');h.addColorStop(.54,'#090301d7');h.addColorStop(1,'#0a050100');
 p.fillStyle=h;p.fillRect(-790,-790,1580,1580);p.restore();
 const f=p.getImageData(0,0,c.width,c.height);let seed=510;
 for(let i=0;i<f.data.length;i+=4){
   const d=((seed=seed*16807%2147483647)/2147483647-.5)*4;
   for(let j=0;j<3;j++)f.data[i+j]+=d
 }
 p.putImageData(f,0,0);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex
}
function lens(shell){
 const {scene,view,canvas}=shell.scene,orbit=orbits.get(canvas);
 orbit.maxDistance=110;orbit.minDistance=.42;orbit.maxPolarAngle=2.1;
 const cam=view.camera;cam.fov=26;cam.near=.043;cam.far=208;cam.updateProjectionMatrix();
 const preset={
   court:[[-10.1,14.3,31.5],[0,-.05,.28]],
   edge:[[-1.19,1.91,9.42],[-3.11,.67,4.72]],
   light:[[2.72,11.8,16.72],[-.21,1,-.25]],
   watch:[[-.78,5.93,3.64],[-3.52,1.37,-2.3]],
   gear:[[2.46,-1,17.21],[-.12,-1.84,5.61]],
   far:[[4,31.8,19.91],[0,0,.23]]
 };
 let aspect=0,index=1,blend=0,last=0;
 function setIndex(i){index=i;blend=0}
 function goal(id){
   let [pos,target]=preset[id]||preset.court;
   if(id==='close'){
     const s=shell.tape.s;
     target=[s.x,s.y+.66,s.z];pos=[s.x+3.1,s.y+6.5,s.z+9.5]
   }
   const eye=V(...pos),at=V(...target),ar=canvas.clientWidth/Math.max(canvas.clientHeight,1);
   const zoom=Math.max(.998,Math.min(4,(id==='court'?1.33:1.22)/ar));
   return {pos:eye.sub(at).multiplyScalar(zoom).add(at).toArray(),target,ortho:false,zoom:1}
 }
 function align(id){
  view.restore(goal(id));setIndex(shell.tape.s.camera)
 }
 const idOf=i=>['close','court','far'][i];
 const home=()=>align(idOf(shell.tape.s.camera));
 view.reset=home;
 const resize=view.resize;
 view.resize=(ar,lock)=>{
   resize(ar,false);if(lock&&Math.abs(ar-aspect)>.00001)home();
   aspect=ar;view.camera.near=.043;view.camera.far=208;view.camera.updateProjectionMatrix()
 };
 function travel(now,s,state){
   const time=Math.min(.05,Math.max(0,(now-last)/1000));last=now;
   if(state.mode!=='game'||state.capture)return;
   if(index!==s.camera){blend=.55;index=s.camera}
   if(!blend&&index!==0)return;
   const z=goal(idOf(index)),old=view.snapshot();
   const a=blend<=time?1:1-Math.exp(-time*9.5);
   if(blend>0){
     for(const name of ['target','pos'])z[name]=z[name].map((x,i)=>old[name][i]*(1-a)+x*a)
   }
   blend=Math.max(0,blend-time);view.restore(z)
 }
 home();
 document.getElementById('resetCamera').addEventListener('click',home,{signal:shell.controller.signal});
 for(const child of scene.children)if(child.isMesh&&child.geometry.type==='PlaneGeometry')child.visible=false;
 scene.background=backdrop();
 return {align,home,travel,preset,background:scene.background,index:()=>index,setIndex}
}
export async function installScene(shell){
 const {scene,model,device,roots}=shell.scene,{src,overlay,fx,rig}=model;
 fx.engine=shell;model.root.visible=true;
 const view=fx.lens=lens(shell),pool=fx.pool=basin(device),light=fx.light=lights(device);
 const markers=fx.debug=instruments(shell);
 const cut=fx.cut=stonecut(shell.scene);
 overlay.add(pool.surface,light.group);
 const r=device.renderer,{nodes}=device;
 const lamp=roots[1],key=lamp.getObjectByName('Key'),fill=lamp.getObjectByName('Fill'),rim=lamp.getObjectByName('Rim');
 key.color.setHex(0xffd8ab);key.intensity=5.02;
 if(!nodes)key.shadow.mapSize.set(2048,2048);
 Object.assign(key.shadow.camera,{left:-9,right:9,bottom:-9,top:9,near:.18,far:54});key.shadow.camera.updateProjectionMatrix();
 key.shadow.bias=-.00013;key.shadow.normalBias=.006;key.shadow.radius=1.55;
 rim.userData.label='漫反射 · 天光';rim.position.set(3.7,6.4,7.2);rim.color.setHex(0xbad9ff);rim.intensity=.73;
 fill.color.setHex(0xc1dbff);fill.intensity=.69;fill.groundColor.setHex(0x8e5537);
 r.toneMappingExposure=.94;
 device.draw=(scene,camera)=>{
   const {tape,state}=shell,{s,values:k}=tape;
   view.travel(performance.now(),s,state);
   if(scene.fog){scene.fog.color.setHex(0x9a7042);scene.fog.density=.00243}
   key.position.fromArray(sunDir(k.sunElevation)).multiplyScalar(-24);
   scene.environmentIntensity=state.light?.38:.075;
   for(const o of scene.children)if(o.isAmbientLight)o.intensity=.28;
   light.update(s,k,state,camera,rig);
   markers.update(s,k,state);r.info.reset();
   cut.before(state);
   try{
     pool.update(scene,camera,state,s);r.render(scene,camera)
   }finally{cut.after()}
   markers.hud(s,k,state);
   const info=r.info.render;
   return {calls:nodes?info.drawCalls:info.calls,tri:info.triangles,renderCalls:nodes?info.calls:null,law:s.law,tick:s.tick,
    theta:s.theta,omega:s.omega,focused:s.optics.focused,gate:s.gate,gear:s.gear,elapsed:s.elapsedMs,left:s.coyoteLeft}
 };
 Object.assign(shell.scene.base,shell.scene.transforms())
}
