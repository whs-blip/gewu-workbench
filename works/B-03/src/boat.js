import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {carve} from './boat-form.js';

// This pass only runs on the original, unquantized JS parameterization.
// The Draco path reads the matching pre-multiplied linear COLOR_0 directly.
async function textures(root) {
  const at=name=>new URL('../assets/'+name,import.meta.url);
  const loader=new T.TextureLoader(),sets=new Map(),geom=new Set(),meshes=[];
  const load=async tile=>Promise.all(['color','normal','surface'].map(async key=>{
    const tex=await loader.loadAsync(at('textures/'+tile+'-'+key+'.webp').href);
    tex.name=tile+'-'+key;
    if(key==='color')tex.colorSpace=T.SRGBColorSpace;
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;
    return tex;
  }));
  root.traverse(o=>{
    if(!o.isMesh)return;
    meshes.push(o);
    const tile=o.material.userData.tile;
    if(tile&&!sets.has(tile))sets.set(tile,load(tile));
  });
  const [manifest,ao]=await Promise.all(['asset-manifest.json','vertex-ao.bin'].map(async path=>{
    const r=await fetch(at(path));
    if(!r.ok)throw Error('无法读取 '+path);
    return path.endsWith('json')?r.json():new Uint8Array(await r.arrayBuffer());
  }));
  if(manifest.vertices!==ao.length)throw Error('顶点遮蔽缓存长度错误');
  for(const o of meshes){
    const m=o.material,tile=m.userData.tile;
    if(tile){
      const [c,n,r]=await sets.get(tile);
      m.map=c;m.normalMap=n;m.roughnessMap=m.metalnessMap=r;
    }
    const row=manifest.meshes[o.name];
    if(!row||row.count!==o.geometry.attributes.position.count)throw Error('顶点缓存与网格不匹配 '+o.name);
    if(geom.has(o.geometry))o.geometry=o.geometry.clone();
    geom.add(o.geometry);
    const rgb=new Float32Array(row.count*3),src=o.geometry.attributes.color;
    for(let i=0;i<row.count;i++){
      const v=ao[i+row.start]/255;
      rgb[i*3]=v*(src?src.getX(i):1);rgb[i*3+1]=v*(src?src.getY(i):1);rgb[i*3+2]=v*(src?src.getZ(i):1);
    }
    o.geometry.setAttribute('color',new T.BufferAttribute(rgb,3));
    m.vertexColors=true;m.needsUpdate=true;
  }
  return root;
}

async function decode(){
 const decoder=new DRACOLoader().setDecoderPath(new URL('../../../vendor/draco/',import.meta.url).href).setWorkerLimit(2);
 try{
   const loader=new GLTFLoader().setDRACOLoader(decoder);
   return (await loader.loadAsync(new URL('../assets/river_boat.glb',import.meta.url).href)).scene
 }finally{decoder.dispose()}
}
export async function buildBoat(procedural=false){
 let kit,source;
 if(!procedural){
   try{kit=await decode();source='Blender · Draco / WebP'}
   catch(e){source='GLB 降级 · '+e.message}
 }
 if(!kit){
   kit=carve();
   await textures(kit);
   source=source||'程序网格 / WebP';
   kit.getObjectByName('Lantern').position.set(-2.39,.72,.12)
 }
 const boat=new T.Group();boat.name='Sampan';
 const rock=kit.getObjectByName('Reef'),lamp=kit.getObjectByName('Lantern');
 boat.add(kit.getObjectByName('Hull'),kit.getObjectByName('Angler'),lamp);
 rock.position.set(0,0,0);
 const paper=lamp.getObjectByName('LitRicePaper').material;
 paper.emissive.setHex(0xff9c32);paper.emissiveIntensity=2.1;
 for(const root of [boat,rock])root.traverse(o=>{
   if(!o.isMesh)return;
   o.castShadow=!o.name.startsWith('Lit');
   o.receiveShadow=true;
   const m=o.material;
   for(const tex of [m.map,m.normalMap,m.roughnessMap,m.metalnessMap])if(tex)tex.anisotropy=2;
 });
 return {boat,rock,lamp,paper,source}
}
