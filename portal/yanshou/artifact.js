import * as T from './runtime.js';
import {GLTFLoader} from './runtime.js';
import {MeshoptDecoder} from './runtime.js';

export const names=['卷脊','小兽','肩爪','主兽','下颌'];
export const titles=['卷脊与鳞纹','回首小兽','肩腹与爪','双眼与枝角','下颌与须纹'];
export const notes=['光沿着鳞片的边缘走，<br>到卷脊的凹处，釉色渐深。','看向屋脊的另一端。<br>张开的嘴边，还有几颗小牙。','沿着肩腹的曲线往下，<br>找一找藏在云纹里的爪尖。','抬起的枝角露出赭色，<br>两只圆眼正盯着下方。','转到下方，看须纹怎样<br>从下颌拐向底面。'];
const V=T.Vector3;

export async function loadArtifact(scene,compact){
  const gltf=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const data=document.querySelector('#model');
  let block;
  if(data){
    const str=atob(data.textContent.trim());
    const bytes=new Uint8Array(str.length);
    for(let i=0;i<str.length;i++)bytes[i]=str.charCodeAt(i);
    data.remove();block=bytes.buffer;
    const link=document.getElementById('export');
    if(link){
      const url=URL.createObjectURL(new Blob([block],{type:'model/gltf-binary'}));
      link.href=url;
      window.addEventListener('pagehide',e=>{if(!e.persisted)URL.revokeObjectURL(url)});
    }
  }else{
    const response=await fetch('./YS_Chiwen_R2.glb');
    if(!response.ok)throw Error('无法读取 YS_Chiwen_R2.glb');
    block=await response.arrayBuffer();
  }
  const {scene:model}=await gltf.parseAsync(block,'');
  const parts=[];
  model.updateMatrixWorld(true);
  model.traverse(o=>{if(o.isMesh)parts.push(o)});
  parts.sort((a,b)=>a.name.localeCompare(b.name));
  const counts=parts.map(m=>(m.geometry.index?.count||m.geometry.attributes.position.count)/3);
  if(counts.join()!=='209754,78098,65042,115978,24748')throw Error('五件模型网格校验未通过');
  const mat=parts[0].material;
  mat.roughness=.84;
  const textures=[...new Set([mat.map,mat.aoMap,mat.normalMap,mat.roughnessMap,mat.clearcoatMap])];
  for(const map of textures){
    if(!map?.image)throw Error('青釉贴图读取失败');
    map.anisotropy=compact?2:4;
    if(compact && map.image.width>2048 && window.createImageBitmap){
      const original=map.image;
      map.image=await createImageBitmap(original,{resizeWidth:2048,resizeHeight:2048,resizeQuality:'high',colorSpaceConversion:'none'});
      original.close?.();
    }
  }
  const center=new T.Box3().setFromObject(model,true);
  const origin=center.getCenter(new V());
  origin.y=center.min.y;
  const rest=[],bounds=[];
  for(const part of parts){
    scene.attach(part);
    part.position.sub(origin);
    part.castShadow=part.receiveShadow=true;
    part.updateMatrixWorld(true);
    rest.push(part.position.clone());
    bounds.push(new T.Box3().setFromObject(part,true));
  }
  // Relative offsets come from the five Blender spread_mm properties.
  // A common lift keeps the lower jaw clear of the base.
  const offsets=parts.map(part=>new V().fromArray(part.userData.spread_mm)
    .add(new V(-19,26,0)).multiplyScalar(.001));
  const total=new T.Box3(),opened=new T.Box3();
  bounds.forEach((b,i)=>{
    total.union(b);
    opened.union(b.clone().translate(offsets[i]));
  });
  return {parts,counts,rest,bounds,offsets,total,opened,res:mat.map.image.width};
}
