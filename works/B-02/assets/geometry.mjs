// Bake a parameterized model to a temporary buffer, without a browser or a network.
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {strata} from '../src/strata.js';

const dir=process.argv[2];
const model=strata();
const {surface}=await import('../src/surface.js');
model.add(surface());
const entries=[],materials={},buffers=[];
let offset=0;
function append(array,Type=Float32Array){
  const bytes=Buffer.from(new Type(array).buffer);
  buffers.push(bytes);
  const position=offset;
  offset+=bytes.byteLength;
  return position;
}
model.updateMatrixWorld(true);
for(const parent of [...model.children].sort((a,b)=>a.name.localeCompare(b.name))){
  if(!/^L[1-5]$/.test(parent.name))throw Error('unexpected layer '+parent.name);
  parent.traverse(o=>{
    if(!o.isMesh)return;
    const name=o.name;
    if(!name||entries.find(e=>e.name===name))throw Error('mesh name missing or duplicate: '+name);
    const m=o.material;
    if(!m.isMeshStandardMaterial||!m.name)throw Error('material missing on '+name);
    const card={color:m.color.toArray(),emissive:m.emissive.toArray(),strength:m.emissiveIntensity,
                roughness:m.roughness,metalness:m.metalness,opacity:m.transparent?m.opacity:1,
                both:m.side===T.DoubleSide,tile:m.userData.tile||null,normal:m.normalScale.x};
    if(m.name in materials&&JSON.stringify(materials[m.name])!==JSON.stringify(card))throw Error('material collision: '+m.name);
    materials[m.name]=card;
    const g=o.geometry.clone().applyMatrix4(o.matrixWorld);
    const {position,normal,uv,color}=g.attributes;
    const count=position.count;
    const faces=g.index?g.index.array:Uint32Array.from({length:count},(_,i)=>i);
    if(!normal||!uv||uv.count!==count||normal.count!==count||(color&&color.itemSize!==3))throw Error('missing channels '+name);
    entries.push({layer:parent.name,name,material:m.name,count,triangles:faces.length/3,
      p:append(position.array),n:append(normal.array),uv:append(uv.array),
      color:color?append(color.array):null,index:append(faces,Uint32Array)});
  });
}
writeFileSync(dir+'/parts.json',JSON.stringify({entries,materials},null,2));
writeFileSync(dir+'/parts.bin',Buffer.concat(buffers));
