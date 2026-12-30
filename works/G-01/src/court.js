import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {carve,gearXs,gearY,gearZ,teeth} from './court-form.js';
import {walker as makeActor} from './walker.js';
export {gearXs,gearY,gearZ,teeth} from './court-form.js';

const at=f=>new URL('../assets/'+f,import.meta.url);
async function procedural(){
 const root=carve(),loader=new T.TextureLoader(),loads=new Map();
 root.add(makeActor());
 const shade=Promise.all(['asset-manifest.json','vertex-ao.bin'].map(async file=>{
   const response=await fetch(at(file));
   if(!response.ok)throw Error(file+' · HTTP '+response.status);
   return file.endsWith('.json')?response.json():new Uint8Array(await response.arrayBuffer())
 }));
 root.traverse(o=>{
   if(!o.isMesh)return;
   const key=o.material.userData.tile;
   if(key&&!loads.has(key)){
     loads.set(key,Promise.all(['color','normal','surface'].map(async kind=>{
       const tex=await loader.loadAsync(at('textures/'+key+'-'+kind+'.webp').href);
       tex.wrapS=tex.wrapT=T.RepeatWrapping;
       if(kind==='color')tex.colorSpace=T.SRGBColorSpace;
       return tex
     })))
   }
 });
 const [[manifest,ao],results]=await Promise.all([shade,Promise.all([...loads].map(async([k,p])=>[k,await p]))]);
 const tiles=new Map(results);
 if(ao.length!==manifest.vertices)throw Error('AO 顶点总数与资产清单不符');
 root.traverse(o=>{
   if(!o.isMesh)return;
   const row=manifest.meshes[o.name],color=o.geometry.attributes.color;
   if(row?.count!==color.count||row.start+row.count>ao.length)throw Error(o.name+' · AO 顶点顺序异常');
   for(let i=0;i<color.count;i++){
     const q=ao[row.start+i]/255;
     color.setXYZ(i,Math.min(1,color.getX(i)*q),Math.min(1,color.getY(i)*q),Math.min(1,color.getZ(i)*q))
   }
   const key=o.material.userData.tile;if(!key)return;
   const m=o.material;[m.map,m.normalMap,m.roughnessMap]=tiles.get(key);m.metalnessMap=m.roughnessMap;
 });
 return root
}
async function decode(){
 const decoder=new DRACOLoader().setDecoderPath(new URL('../../../vendor/draco/',import.meta.url).href).setWorkerLimit(2);
 try{
   const loader=new GLTFLoader().setDRACOLoader(decoder);
   return (await loader.loadAsync(at('sundial_court.glb').href)).scene
 }finally{decoder.dispose()}
}

function gust(mesh){
 const a=mesh.geometry.getAttribute('position'),rest=a.array.slice();
 let time;
 a.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;
 return t=>{
    if(t===time)return;time=t;
    for(let j=0;j<rest.length;j+=3){
       const x=rest[j],y=rest[j+1],z=rest[j+2],w=Math.max(0,y-.176)**2;
       const a1=.052*Math.sin(t*2.41+z*.41+x*.53)+.014*Math.sin(t*5.19+z*1.37);
       a.array[j]=x+w*a1;a.array[j+2]=z+w*.027*Math.cos(t*3.61+z*.83)
    }
    a.needsUpdate=true
 }
}
export async function buildCourt(proc=false){
 let land,source;
 if(!proc)try{land=await decode();source='Blender · Draco / WebP'}catch(e){source='GLB 降级 · '+e.message}
 if(!land){land=await procedural();source=source||'程序网格 / WebP'}
 const get=name=>{
   const o=land.getObjectByName(name);
   if(!o)throw Error('资产未找到 '+name);return o
 };
 const walker=get('Pilgrim');walker.removeFromParent();
 land.name='SolarCourt';
 const mirrors=[0,1,2].map(i=>get('Mirror'+i)),gears=[0,1,2].map(i=>get('Gear'+i));
 const guardians=[0,1].map(i=>get('Warden'+i)),eyes=[0,1].map(i=>get('Amber'+i).material);
 const crank=get('Crank'),slider=get('Slider'),gate=get('Gate'),target=get('Receiver').material;
 const wind=['DryStems','SummerLeaves'].map(n=>gust(get(n)));
 for(const [name,label] of [['Cutaway','岩台 · 剖面'],['Drive','地底传动'],['SunHall','石苑 · 拱门'],['Gnomon','日晷 · 三镜'],['Custodians','守卫'],['Desert','岩苔 · 沙棘'],['Gate','机关石门']])get(name).userData.label=label;
 land.traverse(o=>{
  if(!o.isMesh)return;
  o.receiveShadow=true;o.castShadow=!['SummerLeaves','StoneFlakes'].includes(o.name);
  for(const tex of [o.material.map,o.material.roughnessMap,o.material.normalMap])if(tex)tex.anisotropy=3
 });
 walker.traverse(o=>{if(o.isMesh)o.receiveShadow=o.castShadow=true});
 eyes.forEach(m=>m.emissive.setHex(0xff3309));target.emissive.setHex(0xff8c19);
 return {land,walker,source,gears,mirrors,gate,guardians,update(s,k,lit=true){
   const t=s.tick/120;
   gate.position.y=3*s.gate;
   for(const fn of wind)fn(t);
   const {normals,focused}=s.optics;
   for(let i=0;i<3;i++){
     const [x,y,z]=normals[i];
     mirrors[i].rotation.set(-Math.asin(y),Math.atan2(x,z),0,'YXZ');
     gears[i].rotation.z=(i%2?Math.PI-teeth[0]*s.gear:teeth[0]*s.gear)/teeth[i]
   }
   const a=gears[2].rotation.z,dx=.393*Math.cos(a),dy=.393*Math.sin(a),u=Math.sqrt(1.21-dy*dy);
   crank.position.set(gearXs[2]+dx,gearY+dy,gearZ+.199);
   crank.rotation.z=Math.atan2(-dy,u);
   slider.position.set(gearXs[2]+dx+u,gearY,gearZ+.157);
   for(const [i,node] of guardians.entries()){
     node.rotation.y=s.guards[i].yaw;
     eyes[i].emissiveIntensity=lit?(s.guards[i].detected?3.5:1.22):0
   }
   target.emissiveIntensity=lit&&focused?1.91+.68*Math.cos(2*Math.PI*s.beat):0
 },dispose(){
   // Common workbench releases all scene mesh data and texture handles.
   wind.length=0
 }}
}
