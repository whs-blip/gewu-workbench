import makeDecoder from './draco.js'
import {unpack} from './decode.mjs'
// The studio GLB is in metres, with one sequential Draco primitive per local group.
// Attribute order and vertex IDs are fixed, so the crest keeps its 256 x 237 lattice.
export async function readStudio(buffer){
 const head=new DataView(buffer),jsonLen=head.getUint32(12,true)
 if(head.getUint32(0,true)!==0x46546c67||head.getUint32(4,true)!==2||head.getUint32(8,true)!==buffer.byteLength)throw Error('GLB 文件不完整')
 const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,jsonLen)))
 const D=await makeDecoder({}),parts={}
 for(const {name,primitives:[p]} of doc.meshes){
  const {bufferView}=p.extensions.KHR_draco_mesh_compression
  const v=doc.bufferViews[bufferView]
  const g=unpack(D,new Int8Array(buffer,28+jsonLen+v.byteOffset,v.byteLength))
  const tint=g.attributes.pigment.array
  for(let i=0;i<tint.length;i++)tint[i]=(tint[i]/255)**(1/2.2)
  g.name=name;parts[name]=g
 }
 return parts
}
export async function loadStudio(){
 const r=await fetch('./runtime/frost.glb')
 if(!r.ok)throw Error('模型加载失败')
 return readStudio(await r.arrayBuffer())
}
