import * as T from 'three';
import {orbits} from './orbit.js';
const V=(...a)=>new T.Vector3(...a);
function gradient(){
 const c=document.createElement('canvas');c.width=1536;c.height=1024;
 const g=c.getContext('2d'),a=g.createRadialGradient(133,125,12,152,122,1502);
 for(const [d,col] of [[0,'#49768a'],[.38,'#285261'],[.72,'#102e39'],[1,'#0b1e27']])a.addColorStop(d,col);
 g.fillStyle=a;g.fillRect(0,0,c.width,c.height);
 g.save();g.translate(791,895);g.scale(1,.135);
 let shadow=g.createRadialGradient(0,0,0,0,0,686);
 shadow.addColorStop(0,'#010d14ea');shadow.addColorStop(.42,'#01111ad6');shadow.addColorStop(1,'#06111800');
 g.fillStyle=shadow;g.fillRect(-690,-690,1380,1380);g.restore();
 const data=g.getImageData(0,0,c.width,c.height);
 let seed=21457;
 for(let i=0;i<data.data.length;i+=4){
   const v=((seed=seed*16807%2147483647)/2147483647-.5)*6;
   for(let j=0;j<3;j++)data.data[i+j]+=v
 }
 g.putImageData(data,0,0);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex
}
function aura(){
 const c=document.createElement('canvas');c.width=c.height=128;
 const g=c.getContext('2d'),a=g.createRadialGradient(64,64,0,64,64,64);
 for(const [x,v] of [[0,1],[.08,.65],[.23,.3],[.53,.09],[1,0]])a.addColorStop(x,'rgba(255,180,95,'+v+')');
 g.fillStyle=a;g.fillRect(0,0,128,128);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex
}
const previews={
 garden:[[-5.24,1.93,8.15],[-4.44,.04,3.26]],
 hut:[[3.83,1.96,4.55],[.27,1.42,-2.81]],
 flow:[[2.78,-.88,13.87],[2.31,-2.05,6.05]]
};
export function studio(engine){
 const {scene,roots,view,canvas,device}=engine.scene,controller=orbits.get(canvas);
 controller.maxDistance=128;controller.minDistance=.58;
 const cam=view.camera;cam.fov=26;cam.near=.055;cam.far=240;cam.updateProjectionMatrix();
 const home=()=>{
   const ar=canvas.clientWidth/Math.max(1,canvas.clientHeight),target=V(-.94,-1.94,0);
   const distance=Math.max(27.52,39.3/ar);
   const pos=V(.32,.245,.917).normalize().multiplyScalar(distance).add(target);
   view.restore({pos:pos.toArray(),target:target.toArray(),ortho:false,zoom:1})
 };
 view.reset=home;
 function shot(id){
   if(id==='all')return home();
   let [eye,at]=previews[id],t=V(...at);
   const cam=V(...eye).sub(t).multiplyScalar(Math.max(1,1.31/view.camera.aspect)).add(t);
   view.restore({pos:cam.toArray(),target:at,ortho:false,zoom:1})
 }
 let aspect=cam.aspect;
 const resize=view.resize;
 view.resize=(ar,lock)=>{
   resize(ar,false);
   if(lock&&Math.abs(ar-aspect)>.001)home();
   aspect=ar;
   view.camera.near=.055;view.camera.far=240;view.camera.updateProjectionMatrix()
 };
 home();
 const background=gradient();scene.background=background;
 for(const m of scene.children)if(m.isMesh&&m.geometry.type==='PlaneGeometry')m.visible=false;
 const lights=roots[1],key=lights.getObjectByName('Key'),rim=lights.getObjectByName('Rim'),fill=lights.getObjectByName('Fill');
 key.position.set(-10,16,9);key.color.set(0xd9f0ff);key.intensity=1.57;
 Object.assign(key.shadow.camera,{left:-11,right:11,top:11,bottom:-11,near:1,far:46});
 key.shadow.camera.updateProjectionMatrix();key.shadow.mapSize.set(1536,1536);
 key.shadow.normalBias=.014;key.shadow.bias=-.00034;key.shadow.radius=2;
 rim.position.set(4,7,-11);rim.color.set(0x95d8ff);rim.intensity=2.29;
 fill.intensity=.52;device.renderer.toneMappingExposure=.91;
 const extras=new T.Group();extras.name='StationLED';scene.add(extras);
 // 2600 K nominal warm white in sRGB. Amber glass transmission is an art
 // direction parameter in linear RGB. Quantize the light once, before shading.
 const lamp2600K=new T.Color(0xffa34f);
 const filtered=(green,blue)=>lamp2600K.clone().multiply(new T.Color(1,green,blue)).getHex();
 const warm=filtered(.83,.39),clear=filtered(.93,.60);
 const bulbs=[];
 for(const [x,y,z,c,w,d] of [[1.33,2.47,-3.21,warm,30,7],[-1.4,2.05,-2.51,clear,2.3,3.55],[1.2,1.52,-2.34,clear,6.6,5.1]]){
   const l=new T.PointLight(c,w,d,2);l.userData.kelvin=2600;l.position.set(x,y,z);extras.add(l);bulbs.push(l)
 }
 const halo=aura();
 for(const [x,y,z,scale,op] of [[1.33,2.29,-2.595,3.45,.36],[-1.4,2.04,-2.46,1.77,.65],[.25,1.49,-2.57,1.5,.3]]){
   const b=new T.Sprite(new T.SpriteMaterial({map:halo,blending:T.AdditiveBlending,transparent:true,depthWrite:false,opacity:op,toneMapped:false}));
   b.scale.setScalar(scale);b.position.set(x,y,z);b.renderOrder=8;extras.add(b)
 }
 const originals=[];
 roots[0].traverse(o=>{
   if(o.isMesh&&['SolarCore','SolarScreen'].includes(o.name)){
     const m=o.material;originals.push({m,intensity:m.emissiveIntensity,color:m.color.clone()})
   }
 });
 const base=key.color.clone(),edge=rim.color.clone();
 return {home,shot,bulbs,update(lit,drift,fx){
   extras.visible=lit;
   for(const {m,intensity,color} of originals){
     m.emissiveIntensity=lit?intensity:0;m.color.copy(color).multiplyScalar(lit?1:.066)
   }
   if(drift){key.color.set(0xeb3bfd);rim.color.set(0x32ffff)}
   else{key.color.copy(base);rim.color.copy(edge)}
   if(fx&&scene.fog){scene.fog.density=.0036;scene.fog.color.set(0x19313d)}
   scene.environmentIntensity=lights.visible?.264:.082;
   for(const el of scene.children)if(el.isAmbientLight)el.intensity=.45
 },dispose(){background.dispose()}}
}
