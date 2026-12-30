import * as T from 'three';
import {orbits} from './orbit.js';
import {quarry} from './stairs.js';
import {assembly} from './assembly.js';
import {buildTower} from './tower.js';
import {sightMeter,probes} from './sight.js';
import {wayfarer} from './player.js';
import {section} from './section.js';
import {lightwell} from './light.js';
import {atlas} from './atlas.js';
import {v,xyz} from './cutter.js';
const title=(o,name,text)=>{o.name=name;o.userData.label=text;return o};
function live(o){for(let p=o;p;p=p.parent)if(!p.visible)return false;return true}
export async function build(){
 const proc=new URLSearchParams(location.search).get('asset')==='procedural';
 const [src,m]=await Promise.all([buildTower(proc),quarry()]);
 const root=title(new T.Group(),'Ruins','沉眠圣所'),overlay=new T.Group(),a=assembly(m);
 root.add(src.land,a.root);
 const player=wayfarer(root);
 const fx={root,white:false,player,beacon:a.shrine,bridge:a.bridge,flight:a.flight};
 const obstacles=[...a.flight.holes,a.bridge.deck];
 src.land.traverse(o=>{if(o.isMesh&&!['Lichens','Vines','Debris','RibEdges','Mouldings','StripStone','Mortar'].includes(o.name))obstacles.push(o)});
 fx.blockers=()=>obstacles.filter(o=>live(o)&&o.geometry.attributes.position.count>0);
 fx.probe=()=>probes(fx.blockers());
 const measure=sightMeter(),draw=atlas(overlay),light=lightwell(overlay,fx);
 fx.illuminate=light;
 let key='';
 return {root,overlay,source:src.source,fx,src,
  pose(s,x,k){
   if(!fx.lens){root.visible=overlay.visible=false;return}
   overlay.visible=true
   const L=fx.level();
   const signature=[L.seed,L.repaired,k.elevationScale,k.maxJumpHeight].join('.');
   if(signature!==key){
    a.flight.make(L);a.bridge.setup(L);key=signature
   }
   a.bridge.onStep(s.bridge);player.update(s);
   root.updateMatrixWorld(true);
   fx.sight=measure(L,s,fx.blockers());draw(L,fx.sight,x)
  },
  snapshot(){return {white:fx.white}},
  restore(r){fx.white=!!r.white},
  dispose(){
   fx.lens?.background.dispose();fx.cut?.dispose();fx.blue?.dispose();fx.bounce?.shadow.dispose();
   src.dispose()
  }}
}
function lens(engine){
 const {scene,view,canvas}=engine.scene,c=orbits.get(canvas);
 c.maxDistance=98;c.minDistance=.2;c.maxPolarAngle=1.71;
 const cam=view.camera;cam.fov=28;cam.near=.042;cam.far=177;cam.updateProjectionMatrix();
 const preset={tower:[[13.8,17.3,35.3],[0,5.24,0]],sky:[[5,16.62,8],[-.9,10.6,-.9]],
  arch:[[.1,.1,4],[0,0,0]],bridge:[[6,4.3,7],[0,0,0]],beacon:[[-1.4,9.85,2.08],[-2.7,10.35,-2.7]]};
 function align(id){
  const L=engine.tape.level;
  let [pos,target]=preset[id];let eye=v(...pos),at=v(...target);
  if(id==='bridge'){
   at=xyz(L.nodes[L.bridge.b]).lerp(xyz(L.nodes[L.bridge.a]),.34).add(v(0,1.15));eye.add(at)
  }else if(id==='arch'){
   const a=L.arches.at(-1);
   at=xyz(a).add(v(0,1.54));eye=at.clone().add(v(-4*Math.sin(a.yaw),.24,-4*Math.cos(a.yaw)))
  }
  const ratio=canvas.clientWidth/Math.max(1,canvas.clientHeight);
  eye.sub(at).multiplyScalar(Math.min(4,Math.max(1,(id==='tower'?.829:1.04)/ratio))).add(at);
  view.restore({pos:eye.toArray(),target:at.toArray(),ortho:false,zoom:1})
 }
 const home=()=>align('tower'),resize=view.resize;
 view.reset=home;
 let aspect=0;
 view.resize=(ar,lock)=>{
  resize(ar,false);if(lock&&Math.abs(ar-aspect)>.0001)home();
  aspect=ar;view.camera.near=.042;view.camera.far=177;view.camera.updateProjectionMatrix()
 };
 home();document.getElementById('resetCamera').addEventListener('click',home,{signal:engine.controller.signal});
 for(const o of scene.children)if(o.isMesh&&o.geometry.type==='PlaneGeometry')o.visible=false;
 scene.background=backdrop();return {align,home,preset,background:scene.background}
}
function pick(e,engine){
 const {scene,tape}=engine,rect=scene.canvas.getBoundingClientRect(),camera=scene.view.camera;
 const sx=e.clientX-rect.left,sy=e.clientY-rect.top;
 let best=Infinity,selected=null;
 for(const node of tape.level.nodes){
  const p=xyz(node).add(v(0,.13));
  const top=p.clone().addScaledVector(v(1),.61).project(camera);p.project(camera);
  const x=(p.x+1)*rect.width/2,y=(1-p.y)*rect.height/2;
  const radius=Math.max(10,Math.abs(top.x-p.x)*rect.width*.53);
  const value=Math.hypot(sx-x,sy-y);
  if(p.z<=1&&value<=radius&&value<best){selected=node.id;best=value}
 }
 return selected
}
export async function installScene(engine){
 const {scene,model,device,roots}=engine.scene;
 const {root,fx}=model,{renderer:r,nodes}=device;
 root.visible=true;fx.lens=lens(engine);fx.level=()=>engine.tape.level;fx.pick=e=>pick(e,engine);
 const sun=roots[1].getObjectByName('Key'),sky=roots[1].getObjectByName('Fill'),bounce=roots[1].getObjectByName('Rim');
 sun.userData.label='天窗 · 5600 K';bounce.userData.label='石壁反射填光';
 sun.color.setHex(0xfff4e7);sun.intensity=5.75;
 if(!nodes)sun.shadow.mapSize.setScalar(engine.state.quality==='low'?1024:2048);
 Object.assign(sun.shadow.camera,{left:-12,right:12,bottom:-12,top:12,near:.4,far:43});
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.005;sun.shadow.bias=-.000091;sun.shadow.radius=1.23;
 sky.color.setHex(0xe3ebff);sky.groundColor.setHex(0xb5a9a0);sky.intensity=.355;
 fx.bounce=bounce;bounce.intensity=1.06;bounce.color.setHex(0xd7e1fd);bounce.castShadow=true;
 bounce.position.set(14,14,7);bounce.target.position.set(0,6,0);bounce.target.updateMatrixWorld();
 bounce.shadow.mapSize.set(1024,1024);
 Object.assign(bounce.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:.2,far:39});
 bounce.shadow.camera.updateProjectionMatrix();bounce.shadow.bias=-.0001;bounce.shadow.normalBias=.006;bounce.shadow.radius=2;
 r.toneMappingExposure=1.02;
 const solids=[];root.traverse(o=>{if(o.isMesh)solids.push(o)});
 const cut=fx.cut=section(engine.scene);
 const blue=fx.blue=new T.MeshBasicMaterial({color:0x5787a8,transparent:true,opacity:.117,wireframe:true,depthWrite:false,blending:T.NormalBlending,toneMapped:false,side:T.DoubleSide});
 blue.forceSinglePass=true;
 device.draw=(scene,camera)=>{
  const {tape,state}=engine,{s,values:k,level:L}=tape;
  if(scene.fog){scene.fog.color.setHex(0xb4bac8);scene.fog.density=.0018}
  scene.environmentIntensity=state.light?.23:.09;
  for(const o of scene.children)if(o.isAmbientLight)o.intensity=.46;
  fx.illuminate(state,k,s,sun);
  const swap=state.xray?solids.map(o=>[o,o.material,o.castShadow]):[];
  const shadows=r.shadowMap.enabled;
  if(swap.length)r.shadowMap.enabled=false;
  for(const [o] of swap){o.material=blue;o.castShadow=false}
  r.info.reset();cut.before(state);
  try{r.render(scene,camera)}
  finally{for(const [o,m,c] of swap){o.material=m;o.castShadow=c}r.shadowMap.enabled=shadows}
  const stat=r.info.render,calls=nodes?stat.drawCalls:stat.calls;
  return {calls,tri:stat.triangles,renderCalls:nodes?stat.calls:null,tick:s.tick,seed:L.seed,pass:L.pass,steps:L.steps,
   stepsBase:L.stepsBase,stepsShortcut:L.stepsShortcut,saving:L.saving,nodes:L.nodes.length,edges:L.edges.length,maxDelta:L.maxDelta,
   visible:fx.sight.visible,ratio:fx.sight.ratio,seen:fx.sight.seen,total:fx.sight.total,bridge:s.bridge,patched:L.repaired,
   patchVertices:fx.flight.patch.geometry.attributes.position.count,eye:[s.x,s.y+1.6,s.z],skin:state.xray?'xray':state.mode==='dissolve'?'dissolve':fx.white?'plaster':'stone'}
 };
 Object.assign(engine.scene.base,engine.scene.transforms())
}
function backdrop(){
 const c=document.createElement('canvas');c.width=2048;c.height=1152;
 const g=c.getContext('2d'),bg=g.createRadialGradient(1010,403,41,969,495,1123);
 bg.addColorStop(0,'#191b20');bg.addColorStop(.42,'#14161a');bg.addColorStop(.69,'#101115');bg.addColorStop(1,'#08090c');
 g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);
 g.save();g.translate(1024,1006);g.rotate(.02);g.scale(.56,.148);
 const shade=g.createRadialGradient(0,0,26,0,0,996);
 shade.addColorStop(0,'#030305fb');shade.addColorStop(.64,'#030305ca');shade.addColorStop(1,'#07080a00');
 g.fillStyle=shade;g.fillRect(-1000,-1000,2000,2000);g.restore();
 const frame=g.getImageData(0,0,c.width,c.height);let seed=46;
 for(let i=0;i<frame.data.length;i+=4){
   const z=((seed=seed*16807%2147483647)/2147483647-.5)*4;
   for(let j=0;j<3;j++)frame.data[i+j]+=z
 }
 g.putImageData(frame,0,0);
 const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;return texture
}
