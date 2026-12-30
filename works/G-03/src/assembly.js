// 无需 Draco 的同源装配。按构件和材质读取 Blender 导出的未量化控制网。
export async function assemble(T,asset){
 const [layout,response]=await Promise.all([
  fetch(asset('assembly.json')).then(r=>r.json()),fetch(asset('assembly.bin'))
 ])
 if(!response.ok)throw Error('未取得构件网')
 const buffer=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 const textures=new T.TextureLoader(),root=new T.Group()
 const nodes=new Map(),palette=new Map()
 for(const name of new Set(layout.map(o=>o.mat))){
  const [map,normalMap,surface]=await Promise.all(['Color','Normal','Surface'].map(async suffix=>{
   const map=await textures.loadAsync(asset('textures/'+name+'-'+suffix+'.webp'))
   map.wrapS=map.wrapT=T.RepeatWrapping;map.flipY=false
   return map
  }))
  map.colorSpace=T.SRGBColorSpace
  const mat=new T.MeshStandardMaterial({map,normalMap,roughnessMap:surface,metalnessMap:surface,metalness:1,roughness:1,vertexColors:true,normalScale:new T.Vector2(.46,.46)})
  mat.name=name;palette.set(name,mat)
 }
 for(const {part,mat,n,idx,base}of layout){
  let p=base
  function take(type,length,stride,normalized=false){
   const a=new type(buffer,p,length*stride);p+=a.byteLength
   return new T.BufferAttribute(a,stride,normalized)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',take(Float32Array,n,3))
  g.setAttribute('normal',take(Float32Array,n,3))
  g.setAttribute('uv',take(Float32Array,n,2))
  g.setIndex(take(Uint32Array,idx,1))
  g.setAttribute('color',take(Uint8Array,n,3,true))
  if(!nodes.has(part)){
   const group=new T.Group();group.name=part;nodes.set(part,group);root.add(group)
  }
  nodes.get(part).add(new T.Mesh(g,palette.get(mat)))
 }
 return {scene:root}
}

