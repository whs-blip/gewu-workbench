import * as T from './three.webgpu.js'
import makeDecoder from './draco.js'
export async function dockGeometry(){
 const [D,data]=await Promise.all([makeDecoder({}),fetch('./runtime/quay.drc').then(r=>r.arrayBuffer())])
 return unpack(D,new Int8Array(data))
}
export function unpack(D,data){
 const decoder=new D.Decoder(),mesh=new D.Mesh(),buf=new D.DecoderBuffer()
 buf.Init(data,data.byteLength)
 const status=decoder.DecodeBufferToMesh(buf,mesh)
 if(!status.ok())throw Error(status.error_msg())
 const g=new T.BufferGeometry(),n=mesh.num_points()
 for(const [id,name] of ['position','normal','uv','pigment','finish'].entries()){
  const attr=decoder.GetAttributeByUniqueId(mesh,id),v=new D.DracoFloat32Array(),size=attr.num_components()
  decoder.GetAttributeFloatForAllPoints(mesh,attr,v)
  const data=new Float32Array(n*size)
  for(let i=0;i<data.length;i++)data[i]=name==='finish'?Math.round(v.GetValue(i)):v.GetValue(i)
  g.setAttribute(name,new T.BufferAttribute(data,size))
  D.destroy(v)
 }
 const faces=mesh.num_faces(),index=new Uint32Array(3*faces)
 const face=new D.DracoInt32Array()
 for(let i=0;i<faces;i++){
  decoder.GetFaceFromMesh(mesh,i,face)
  for(let j=0;j<3;j++)index[3*i+j]=face.GetValue(j)
 }
 g.setIndex(new T.BufferAttribute(index,1))
 for(const o of [face,mesh,buf,decoder])D.destroy(o)
 return g
}
