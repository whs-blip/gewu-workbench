import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {strata} from './strata.js';
import {surface} from './surface.js';
import {textures} from './materials.js';
export function weave(){
 const root=new T.Group();root.name='Basin';
 root.add(surface(),...strata().children.slice());
 return root
}
async function load(){
 const draco=new DRACOLoader().setDecoderPath(new URL('../../../vendor/draco/',import.meta.url).href);
 draco.setWorkerLimit(2);
 try{
  const loader=new GLTFLoader();loader.setDRACOLoader(draco);
  const {scene}=await loader.loadAsync(new URL('../assets/sponge_city.glb',import.meta.url).href);
  const root=new T.Group();root.name='Basin';
  for(let i=1;i<=5;i++){
   const layer=scene.getObjectByName('L'+i);
   if(!layer)throw Error('缺少第 '+i+' 层');
   root.add(layer);
  }
  return root
 }finally{draco.dispose()}
}
export async function assets(procedural){
 let root,source,reason;
 if(!procedural){
   try{root=await load();source='Blender · Draco / WebP'}
   catch(e){reason=e.message}
 }
 if(!root){
   root=weave();await textures(root);
   source=(reason?'GLB 降级 · ':'')+'程序网格 / WebP'
 }
 const names=new Set(),labels=['地表 · 雨园与观测亭','混凝土垫层','级配碎石蓄水层','管廊与黏土','裂隙页岩'];
 root.userData.label='海绵城市';
 root.children.forEach((o,i)=>o.userData.label='0'+(i+1)+'　'+labels[i]);
 root.traverse(o=>{
   if(!o.name||names.has(o.name))throw Error('几何名称重复或空白 '+o.name);
   names.add(o.name);
   if(o.isMesh){
    const m=o.material;o.castShadow=!m.transparent&&!['GlassBeads','FrontRoots'].includes(o.name);
    o.receiveShadow=true;
    if(m.transparent)m.depthWrite=false;
    for(const tex of [m.normalMap,m.map,m.roughnessMap])if(tex)tex.anisotropy=1;
    if(['WaterConduit','PowerConduit','CastBarrel'].includes(o.name)){
      m.envMapIntensity=.03;m.roughness=.82;m.metalness=.55
    }
    if(o.name==='CompactedClay')m.color.multiplyScalar(.78);
    if(o.name==='RainPane'){m.opacity=.21;m.envMapIntensity=.20}
    if(o.name==='GradedStones')m.color.multiplyScalar(.91);
   }
 });
 return {root,source,reason}
}
