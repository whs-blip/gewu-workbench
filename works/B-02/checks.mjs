import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {digest} from '../../shared/verify-harness.mjs';
import {REVISION} from '../../vendor/three/three.module.js';
import {runUnit} from './unit.mjs';
import {runWind} from './wind-check.mjs';
import * as modules from 'node:module';
import {resolve} from './assets/resolver.mjs';
const get=p=>readFile(new URL(p,import.meta.url));
export const json=async p=>JSON.parse(await get(p));
async function shelter(){
 const h=modules.registerHooks?.({resolve});
 const {trace,roof}=await import('./src/rain.js').finally(()=>h?.deregister());
 const data=[];
 for(const deg of [-35,0,35]){
  const slope=Math.tan(deg*Math.PI/180);
  function count(box){
   let intrusions=0,protectedRays=0;
   const v=new Float32Array(6);
   for(const t of [0,.7,129.5,900])for(let i=0;i<6000;i++){
    trace(i,t,slope,v,box);
    const [x,y,z,X,Y]=v;
    if(z<roof.back||z>roof.front||Y===y)continue;
    const xHit=x+(X-x)*(roof.height-y)/(Y-y);
    if(xHit<=roof.left+.0002||xHit>=roof.right-.0002)continue;
    if(y<roof.height-1e-5)intrusions++;
    else protectedRays++;
   }
   return {intrusions,protectedRays}
  }
  const normal=count(roof),broken=count({...roof,left:40,right:50});
  assert(normal.protectedRays>2500&&normal.intrusions===0&&broken.intrusions>0,'檐面校验失败 '+deg);
  data.push({deg,segments:24000,through:normal.intrusions,withoutMask:broken.intrusions})
 }
 return data
}
export async function unit(){
 const hydro=await runUnit(),wind=runWind(),rays=await shelter(),a=await json('assets/asset-manifest.json');
 assert.equal(REVISION,'187');
 for(const file of a.files){
   const bytes=await get('assets/'+file.path);
   assert.equal(bytes.length,file.bytes);assert.equal(digest(bytes),file.sha256,file.path)
 }
 const glb=await get('assets/sponge_city.glb'),blob=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)));
 assert.equal(glb.toString('ascii',0,4),'glTF');
 assert.equal(blob.meshes.length,Object.keys(a.meshes).length);
 const layers=a.layers;
 for(const layer of layers){
  const group=blob.nodes.find(x=>x.name===layer);
  assert(group?.children.length>0);
  for(const i of group.children){
    const node=blob.nodes[i],mesh=blob.meshes[node.mesh];assert.equal(a.meshes[node.name].layer,layer);
    for(const p of mesh.primitives)assert(p.extensions.KHR_draco_mesh_compression&&'COLOR_0' in p.attributes&&'NORMAL' in p.attributes&&'TEXCOORD_0' in p.attributes)
  }
 }
 assert.equal((await get('assets/vertex-ao.bin')).length,a.vertices);
 const webp=a.files.filter(f=>f.path.endsWith('.webp')).length;
 assert.equal(webp,30);
 return {hydro,wind,rays,assets:{layers,sourceVertices:a.vertices,triangles:a.triangles,dracoMeshes:blob.meshes.length,webp,hashes:a.files.length,three:REVISION}}
}
