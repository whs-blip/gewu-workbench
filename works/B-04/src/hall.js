import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {carve} from './hall-form.js';
const at=f=>new URL('../assets/'+f,import.meta.url);
async function procedural(){
 const root=carve(),loader=new T.TextureLoader(),loads=new Map();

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
   return (await loader.loadAsync(at('lattice_corridor.glb').href)).scene
 }finally{decoder.dispose()}
}


// Absolute weathering field. Restoring a recipe never darkens a vertex twice.
function patina(mesh){
 const {position:p,color:c}=mesh.geometry.attributes;
 const rest=new Float32Array(c.count*3),weather=new Float32Array(c.count*3);
 const {sin,cos,abs,min,max,exp}=Math;
 for(let i=0;i<c.count;i++){
   const x=p.getX(i),y=p.getY(i),v=3*i,t=x+sin(y*6+x*7)*.001;
   rest[v]=c.getX(i);rest[v+1]=c.getY(i);rest[v+2]=c.getZ(i);
   const mottled=1+.25*sin(t*29+y*12)+.34*cos(t*13+y*5)+.18*cos(t*52-y*3);
   const wash=abs(sin(t*34.7)+.49*cos(t*28.4)+.58*sin(t*11.5));
   const rim=Math.min(1,Math.abs(x%1.12)/.08,Math.abs(1.12-Math.abs(x%1.12))/.08);
   const moss=min(.751,.98*exp(-max(0,y-.45)*6.25)*mottled);
   const rain=min(.71,(.07*mottled+wash*.38*(exp(-abs(y-.931)*3.95)*(1.13-rim*.58)+exp(-abs(y-3.31)*2.62))));
   weather[v]=min(.89,rain+moss*.92);weather[v+1]=min(.85,rain*.95+moss*.71);weather[v+2]=min(.97,rain*1.14+moss*1.24)
 }
 let old;
 return a=>{
  if(a===old)return;old=a;
  for(let i=0;i<c.count;i++){
   const j=i*3;
   c.setXYZ(i,rest[j]*(1-a*weather[j]),rest[j+1]*(1-a*weather[j+1]),rest[j+2]*(1-a*weather[j+2]))
  }
  c.needsUpdate=true
 }
}
export async function buildHall(proc=false){
 let land,source;
 if(!proc)try{land=await decode();source='Blender · Draco / WebP'}catch(e){source='GLB 降级 · '+e.message}
 if(!land){land=await procedural();source=source||'程序网格 / WebP'}
 land.name='Corridor';land.userData.label='复廊 · 建筑切片';
 const stains=[];
 const labels={Foundation:'三层干式台基',WindowWall:'粉墙与端砌',Portico:'木作复廊',Tracery:'十二扇漏窗',
   Plinth:'块石与青石阶',Bedding:'青砖找平层',RammedEarth:'三合土',Herringbone:'人字砖地',BambooBeds:'竹根土坡',
   Moss:'地被 · 苔草',Limewash:'石灰粉墙',ReturnBrick:'青砖端墙',Joinery:'柱梁与榫接',Eaves:'檐口与脊饰',WindChime:'铜铃与销栓',
   TraceryPlaster:'窗洞抹灰',TraceryAshlar:'砖雕窗套',TraceryBead:'压边线脚',TraceryGrille:'透雕花格'};
 land.traverse(o=>{
   if(labels[o.name])o.userData.label=labels[o.name];
   if(!o.isMesh)return;
   o.receiveShadow=true;o.castShadow=true;
   if(o.name==='Limewash'||o.name==='TraceryPlaster')stains.push(patina(o));
   for(const tex of [o.material.map,o.material.roughnessMap,o.material.normalMap])if(tex)tex.anisotropy=4
 });
 return {land,source,update(s,k){for(const apply of stains)apply(k.wallWeathering)},dispose(){stains.length=0}}
}
