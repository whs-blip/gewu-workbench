// Bake a parameterized model to a temporary buffer, without a browser or a network.
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {carve,gearXs,gearY,gearZ} from '../src/court-form.js';
import {walker} from '../src/walker.js';
import {initial} from '../src/mechanics.js';
const dir=process.argv[2], model=carve();
const entries=[],materials={},buffers=[];
let offset=0;
function append(array,Type=Float32Array){
  const bytes=Buffer.from(new Type(array).buffer);
  buffers.push(bytes);
  const position=offset;
  offset+=bytes.byteLength;
  return position;
}
const actor=walker(),s=initial({sunElevation:34,mirrorAngle:0,rhythmBpm:72,coyoteMs:120});
actor.position.set(s.x,s.y,s.z);actor.rotation.y=s.yaw;model.add(actor);
const get=name=>model.getObjectByName(name);
for(const [i,[x,y,z]]of s.optics.normals.entries()){
 get('Mirror'+i).rotation.set(-Math.asin(y),Math.atan2(x,z),0,'YXZ')
}
for(const [i,a]of s.guards.entries()){
 get('Warden'+i).rotation.y=a.yaw;
 get('Amber'+i).material.emissive.setHex(0xff3309);get('Amber'+i).material.emissiveIntensity=1.22
}
get('Receiver').material.emissive.setHex(0xff8c19);get('Receiver').material.emissiveIntensity=2.51;
get('Gear1').rotation.z=Math.PI/20;
get('Crank').position.set(gearXs[2]+.393,gearY,gearZ+.199);
get('Slider').position.set(gearXs[2]+1.493,gearY,gearZ+.157);
model.updateMatrixWorld(true);
const nodes=[],names=new Set();
for(const parent of model.children){
  parent.traverse(o=>{
    if(!o.name||names.has(o.name))throw Error('name missing or duplicate '+o.name);
    names.add(o.name);
    nodes.push({name:o.name,parent:o.parent===model?null:o.parent.name,
                mesh:!!o.isMesh,matrix:o.matrix.toArray(),world:o.matrixWorld.toArray()});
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
    const g=o.geometry;
    const {position,normal,uv,color}=g.attributes;
    const count=position.count;
    const faces=g.index?g.index.array:Uint32Array.from({length:count},(_,i)=>i);
    if(!normal||!uv||uv.count!==count||normal.count!==count||(color&&color.itemSize!==3))throw Error('missing channels '+name);
    entries.push({layer:parent.name,name,material:m.name,count,triangles:faces.length/3,
      p:append(position.array),n:append(normal.array),uv:append(uv.array),
      color:color?append(color.array):null,index:append(faces,Uint32Array)});
  });
}
writeFileSync(dir+'/parts.json',JSON.stringify({entries,materials,nodes},null,2));
writeFileSync(dir+'/parts.bin',Buffer.concat(buffers));
