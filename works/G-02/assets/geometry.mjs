// Bake a parameterized model to a temporary buffer, without a browser or a network.
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {carve} from '../src/tower-form.js';
import {assembly} from '../src/assembly.js';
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
// Keep the editable home configuration in Blender only. Runtime topology
// belongs to the route builder and must never be drawn a second time.
const palette={};
for(const key of ['chalk','limestone','bark','bronze']){
  const metal=key==='bronze';
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,metalness:metal?.76:0,roughness:metal?.59:.93});
  mat.name='Setup_'+key;mat.normalScale.setScalar(.53);mat.userData.tile=key;
  palette[key]=mat
}
const initial=assembly(palette).root;
const study=new T.Group();study.name='Study1024';
initial.updateMatrixWorld(true);
initial.traverseVisible(o=>{
  if(!o.isMesh||!o.geometry.attributes.position?.count)return;
  const m=o.material.clone(),g=o.geometry.clone().applyMatrix4(o.matrixWorld);
  m.name='Home_'+o.name;
  const item=new T.Mesh(g,m);item.name='Layout_'+o.name;study.add(item)
});
model.add(study);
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
