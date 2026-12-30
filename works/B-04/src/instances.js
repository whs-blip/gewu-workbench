import * as T from '../../../vendor/three/three.module.js';
import {masters,population,label,windMatrices} from './parts.js';
function mask(){
 const w=128,h=32,a=new Uint8Array(w*h*4);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const t=(i+.5)/w,y=Math.abs((j+.5)/h-.5)*2;
   const r=.88*Math.pow(Math.sin(Math.PI*t),.72)*(1.26-.6*t);
   const v=Math.round(225+30*Math.exp(-y*19)-14*Math.sin(y*36+t*3));
   a.set([v,v,v,Math.round(255*Math.min(1,Math.max(0,(r-y)*12)))],4*(j*w+i))
 }
 const tex=new T.DataTexture(a,w,h);tex.generateMipmaps=true;tex.colorSpace=T.SRGBColorSpace;
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipMapLinearFilter;tex.needsUpdate=true;
 return tex
}
export async function maps(){
 const l=new T.TextureLoader(),out={};
 await Promise.all(['blue','oak'].map(async name=>{
   const [map,normalMap,roughnessMap]=await Promise.all(['color','normal','surface'].map(async k=>{
    const t=await l.loadAsync(new URL('../assets/textures/'+name+'-'+k+'.webp',import.meta.url).href);
    t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t
   }));
   map.colorSpace=T.SRGBColorSpace;out[name]={map,normalMap,roughnessMap}
 }));
 return out
}
const bytes=g=>Object.values(g.attributes).reduce((v,a)=>v+a.array.byteLength,g.index?.array.byteLength||0);
function release(group){
 const a=group.children.slice();let geometries=0,materials=0,n=0;
 const onG=()=>geometries++,onM=()=>materials++;
 for(const {geometry:g,material:m} of a){
   n+=bytes(g);g.addEventListener('dispose',onG);m.addEventListener('dispose',onM);
   g.dispose();m.dispose();
   g.removeEventListener('dispose',onG);m.removeEventListener('dispose',onM)
 }
 group.clear();
 return {before:a.length,geometries,materials,bytes:n,remaining:group.children.length}
}
// Detach a stratified sample. The rest of the building remains identical so that A and B
// compare the exact same visible part count, instead of rendering two different subjects.
const split={barrel:840,pan:760,brick:150,twig:50,leaf:600};
export function makePool(maps={}){
 const layer=new T.Group(),looseLayer=new T.Group(),batches=[],byName={},counts={};
 layer.name='Components';layer.userData.label='构件实例库';
 looseLayer.name='Separate';looseLayer.userData.label='散装与滞留对象';
 const foliage=mask(),cap=population(1.2,24000);
 let density=1,leaves=24000,leaks=0,total=0,lastWind='',mode='B';
 for(const src of masters()){
  const {name,color,geometry}=src;
  const isLeaf=name==='leaf';
  const tex=isLeaf?{map:foliage,alphaTest:.36}:name==='rafter'?maps.oak:['stem','twig'].includes(name)?{}:maps.blue;
  const m=new T.MeshStandardMaterial({side:T.DoubleSide,color,roughness:isLeaf?.62:.81,...tex});
  m.normalScale.setScalar(.37);
  const mesh=new T.InstancedMesh(geometry,m,cap[name]);
  mesh.name='Parts_'+name;mesh.userData.label=label[name];mesh.castShadow=mesh.receiveShadow=true;
  mesh.frustumCulled=false;
  if(isLeaf||name==='twig')mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(cap[name]*3),3);
  const b={mesh,src,mat:m};byName[name]=b;batches.push(b);layer.add(mesh);
  load(b,src)
 }
 function load(b,src){
   const {mesh}=b;b.src=src;
   mesh.count=src.count;
   mesh.instanceMatrix.array.set(src.matrices);mesh.instanceMatrix.needsUpdate=true;
   mesh.instanceColor.array.set(src.colors);mesh.instanceColor.needsUpdate=true;
   mesh.boundingBox=null;mesh.boundingSphere=null
 }
 function rearrange(k){
   if(density!==k.tileDensity){
     density=k.tileDensity;
     for(const src of masters(density,4000)){
       if(!['stem','twig','leaf'].includes(src.name))load(byName[src.name],src);
       src.geometry.dispose()
     }
   }
   leaves=k.bambooLeaves;
   for(const {mesh,src} of batches){
     const n=src.name==='leaf'?leaves:src.count;
     mesh.count=n-(mode==='A'?split[src.name]||0:0)
   }
 }
 function add(src,count,ghost=false){
   const b=byName[src],first=looseLayer.children.length;
   for(let i=0;i<count;i++){
     const material=ghost?new T.MeshBasicMaterial({color:0xffaf49,wireframe:true,opacity:.68,transparent:true,depthWrite:false}):b.mat.clone();
     const o=new T.Mesh(b.mesh.geometry.clone(),material);
     o.frustumCulled=false;o.matrixAutoUpdate=false;
     o.castShadow=!ghost;o.receiveShadow=!ghost;
     o.userData={src,index:i,ghost};
     o.name=(ghost?'Retained':'Part')+(first+i);
     looseLayer.add(o)
   }
 }
 const count=()=>batches.reduce((v,b)=>v+b.mesh.count,0);
 function loose(){
   if(mode==='A')return;
   mode='A';
   for(const [name,n] of Object.entries(split))add(name,n);
   total=looseLayer.children.length;rearrange({tileDensity:density,bambooLeaves:leaves});updateLoose()
 }
 function inject(){
   loose();
   for(const src of ['barrel','pan','leaf'])add(src,200,true);
   leaks=looseLayer.children.length-total;updateLoose()
 }
 function batch(){
   const log=release(looseLayer);mode='B';leaks=total=0;
   rearrange({tileDensity:density,bambooLeaves:leaves});
   return log
 }
 const tint=new T.Color();
 function updateLoose(){
  for(const o of looseLayer.children){
    const {src,index,ghost}=o.userData,b=byName[src];
    const n=ghost?index:b.mesh.count+index;
    b.mesh.getMatrixAt(n,o.matrix);o.matrixWorldNeedsUpdate=true;
    if(ghost){o.matrix.elements[13]+=.20+.015*Math.sin(index)}
    else{o.material.color.copy(b.mat.color);b.mesh.getColorAt(n,tint);o.material.color.multiply(tint)}
  }
 }
 function update(s,k){
  const changed=density!==k.tileDensity||leaves!==k.bambooLeaves;
  if(changed)rearrange(k);
  const key=[s.tick,s.wind,k.breezeStrength,leaves].join('/');
  if(key===lastWind&&!changed)return;
  lastWind=key;
  for(const b of [byName.twig,byName.leaf]){
    const {mesh,src}=b,a=mesh.instanceMatrix;
    const n=src.name==='leaf'?leaves:src.count;
    windMatrices(src.matrices,a.array,n,s,k);
    a.clearUpdateRanges();a.addUpdateRange(0,n*16);a.needsUpdate=true
  }
  if(mode==='A')updateLoose()
 }
 function stats(){
   const n=name=>byName[name].mesh.count+(mode==='A'?split[name]||0:0);
   const tiles=n('pan')+n('barrel')+n('end'),bricks=n('brick')+n('rafter'),stems=n('stem')+n('twig');
   return {tiles,bricks,stems,leaves:n('leaf'),instances:count()+total,batched:count(),mode,masters:batches.length,
     drawn:count()+looseLayer.children.length,leaks,loose:total}
 }
 return {layer,looseLayer,batches,byName,counts,loose,batch,inject,update,stats,
  get leaks(){return leaks},get mode(){return mode},
  dispose(){
    release(looseLayer);
    for(const {mesh,mat} of batches){mesh.dispose();mesh.geometry.dispose();mat.dispose()}
    for(const group of Object.values(maps))for(const texture of Object.values(group))texture.dispose();
    foliage.dispose();layer.clear()
  }}
}
