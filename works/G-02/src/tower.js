import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {carve} from './tower-form.js';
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
   return (await loader.loadAsync(at('slumber_tower.glb').href)).scene
 }finally{decoder.dispose()}
}


export async function buildTower(proc=false){
 let land,source;
 if(!proc)try{land=await decode();source='Blender · Draco / WebP'}catch(e){source='GLB 降级 · '+e.message}
 if(!land){land=await procedural();source=source||'程序网格 / WebP'}
 land.name='Sanctuary';land.userData.label='圣所 · 石构';
 const labels={Foundation:'双层干式基础',Arcades:'三层拱廊',Oculus:'天窗与肋拱',Dormancy:'树根与风化',
   StripStone:'石灰岩条基',Mortar:'碎石砂浆垫层',Pavement:'庭心地面',Piers:'砌石墙柱',Voussoirs:'拱券与楔石',Cornices:'楼层束带',Mouldings:'拱线与花格',Colonnettes:'束柱与线脚',AltarLedge:'信标露台',Drum:'破损天窗',Ribs:'放射肋拱',RibEdges:'肋拱压线',Debris:'崩落的碎石',Vines:'枯藤抱石',Lichens:'苔衣'};
 const textures=new Set();
 land.traverse(o=>{
   if(labels[o.name])o.userData.label=labels[o.name];
   if(!o.isMesh)return;
   o.receiveShadow=true;o.castShadow=true;
   for(const tex of [o.material.map,o.material.roughnessMap,o.material.normalMap])if(tex){
     tex.anisotropy=4;textures.add(tex)
   }
 });
 return {land,source,dispose(){for(const t of textures)t.source.data?.close?.();textures.clear()}}
}
