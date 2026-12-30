// 专用 GLB 2.0 适配器（读取 Draco 三角面与内嵌 WebP）+ 完整程序化宋式九层斗拱回退（?asset=procedural）。
const asset=name=>new URL('../assets/'+name,import.meta.url);
async function binary(name){
 const response=await fetch(asset(name));
 if(!response.ok)throw Error(name+' '+response.status);
 return response.arrayBuffer()
}
let decoderReady;
function runtime(){
 if(!decoderReady)decoderReady=binary('codec/draco_decoder_gltf.wasm')
  .then(wasmBinary=>window.DracoDecoderModule({wasmBinary}))
  .catch(error=>{decoderReady=null;throw error});
 return decoderReady
}

function primitive(D,T,bytes,ids){
 const dec=new D.Decoder(),src=new D.DecoderBuffer(),mesh=new D.Mesh();
 function copy(Type,count,read){
  const len=count*Type.BYTES_PER_ELEMENT,ptr=D._malloc(len);
  if(!ptr)throw Error('Draco 分配失败');
  try{
   if(!read(len,ptr))throw Error('Draco 属性读取失败');
   return new Type((D.HEAPU8||D.HEAPF32).buffer,ptr,count).slice()
  }finally{D._free(ptr)}
 }
 try{
  src.Init(new Int8Array(bytes.buffer,bytes.byteOffset,bytes.length),bytes.length);
  const status=dec.DecodeBufferToMesh(src,mesh);
  if(!status.ok()||!mesh.ptr)throw Error('Draco '+status.error_msg());
  const geo=new T.BufferGeometry();
  for(const [name,key,size] of [['position','POSITION',3],['normal','NORMAL',3],['uv','TEXCOORD_0',2],['color','COLOR_0',3]]){
   const a=dec.GetAttributeByUniqueId(mesh,ids[key]),byte=name==='color';
   if(!a.ptr||a.num_components()!==size)throw Error('Draco '+name);
   const data=copy(byte?Uint8Array:Float32Array,size*mesh.num_points(),(len,ptr)=>
    dec.GetAttributeDataArrayForAllPoints(mesh,a,byte?D.DT_UINT8:D.DT_FLOAT32,len,ptr));
   geo.setAttribute(name,new T.BufferAttribute(data,size,byte))
  }
  const index=copy(Uint32Array,3*mesh.num_faces(),(len,ptr)=>dec.GetTrianglesUInt32Array(mesh,len,ptr));
  geo.setIndex(new T.BufferAttribute(index,1));
  geo.computeBoundingBox();geo.computeBoundingSphere();
  return geo
 }finally{D.destroy(mesh);D.destroy(src);D.destroy(dec)}
}

// 浏览器零外链程序化替代：严格对齐 assets/bounds.json 九组纵向区间，完整支持拆解、曲率变形与溶解着色器。
function buildProcedural(T){
 const names=['栌斗','华拱','泥道拱','散斗','交互斗','耍头','昂','撩檐枋','角梁飞檐'];
 const matSpec={
  zhu:[0x9c281b,.44,.08],ox:[0x6e1a12,.48,.09],green:[0x1c5949,.52,.06],
  cedar:[0xc8a472,.62,.04],gold:[0xd6a552,.26,.82],tile:[0x252c36,.34,.14],
  stone:[0x524e4b,.76,.06],ink:[0x1a1c21,.64,.08]
 };
 const mats=Object.fromEntries(Object.entries(matSpec).map(([name,[color,roughness,metalness]])=>[
  name,new T.MeshStandardMaterial({name,color,roughness,metalness,vertexColors:true,side:T.DoubleSide})
 ]));
 function paintAO(geo,loY,hiY){
  const pos=geo.attributes.position,col=new Uint8Array(pos.count*3),span=Math.max(.001,hiY-loY);
  for(let i=0;i<pos.count;i++){
   const y=pos.getY(i),t=Math.max(0,Math.min(1,(y-loY)/span));
   const shade=Math.round((.68+.32*t)*255);
   col[i*3]=shade;col[i*3+1]=shade;col[i*3+2]=shade;
  }
  geo.setAttribute('color',new T.BufferAttribute(col,3,true));
  geo.computeBoundingBox();geo.computeBoundingSphere();
  return geo
 }
 function box(w,h,d,x,y,z,matName,loY,hiY){
  const geo=new T.BoxGeometry(w,h,d,Math.max(1,Math.round(w*6)),1,Math.max(1,Math.round(d*4)));
  geo.translate(x,y,z);paintAO(geo,loY,hiY);
  const m=new T.Mesh(geo,mats[matName]);m.castShadow=true;m.receiveShadow=true;return m
 }
 function cyl(rt,rb,h,seg,x,y,z,matName,loY,hiY){
  const geo=new T.CylinderGeometry(rt,rb,h,seg,1);
  geo.translate(x,y,z);paintAO(geo,loY,hiY);
  const m=new T.Mesh(geo,mats[matName]);m.castShadow=true;m.receiveShadow=true;return m
 }
 const groups=names.map((name,id)=>{const g=new T.Group();g.name=name;g.userData.id=id;return g});
 // 0 栌斗 (0.000..1.198)
 groups[0].add(
  cyl(.56,.64,.14,32,0,.07,0,'stone',0,1.2),
  cyl(.44,.48,.66,32,0,.47,0,'zhu',0,1.2),
  box(.88,.36,.88,0,.99,0,'zhu',0,1.2),
  box(.36,.08,.36,0,1.158,0,'cedar',0,1.2)
 );
 // 1 华拱 (1.208..1.641)
 groups[1].add(
  box(.34,.28,2.42,0,1.38,0,'zhu',1.2,1.65),
  box(.38,.12,.42,0,1.58,-1.0,'ox',1.2,1.65),
  box(.38,.12,.42,0,1.58,1.0,'ox',1.2,1.65)
 );
 // 2 泥道拱 (1.646..2.068)
 groups[2].add(
  box(2.68,.30,.32,0,1.82,0,'zhu',1.64,2.07),
  box(1.96,.24,.28,0,1.94,.82,'ox',1.64,2.07),
  box(1.96,.24,.28,0,1.94,-.82,'ox',1.64,2.07)
 );
 // 3 散斗 (2.074..2.385)
 for(const x of [-1.14,0,1.14])for(const z of [-.92,0,.92]){
  groups[3].add(box(.38,.27,.38,x,2.22,z,'zhu',2.07,2.39));
 }
 // 4 交互斗 (2.388..2.720)
 for(const x of [-1.08,0,1.08])groups[4].add(box(.42,.30,2.24,x,2.55,0,'ox',2.38,2.72));
 // 5 耍头 (2.730..3.086)
 groups[5].add(
  box(3.24,.28,.34,0,2.89,0,'zhu',2.73,3.09),
  box(.34,.26,2.56,0,2.90,.21,'zhu',2.73,3.09),
  box(.32,.22,.34,0,2.92,1.34,'cedar',2.73,3.09)
 );
 // 6 昂 (3.096..3.557)
 for(const x of [-1.18,0,1.18])groups[6].add(box(.34,.36,2.92,x,3.31,.22,'zhu',3.09,3.56));
 groups[6].add(box(2.96,.22,.26,0,3.42,0,'cedar',3.09,3.56));
 // 7 撩檐枋 (3.566..3.974)
 groups[7].add(
  box(3.80,.36,.42,0,3.77,.96,'green',3.56,3.98),
  box(3.80,.36,.42,0,3.77,-.96,'green',3.56,3.98),
  box(3.64,.24,1.90,0,3.84,0,'zhu',3.56,3.98)
 );
 // 8 角梁飞檐 (3.982..5.56) — 带高分段 X 网格，支持挑角张力实时弯曲
 const roofGeo=new T.BoxGeometry(4.56,.26,2.86,36,2,14);
 roofGeo.translate(0,4.28,.18);
 const pos=roofGeo.attributes.position;
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),z=pos.getZ(i),t=Math.max(0,x/2.28),s=Math.max(0,-x/2.28);
  const arch=Math.pow(t,2.4)*1.08+Math.pow(s,2.4)*.42+Math.pow((z-.18)/1.43,2)*.26;
  pos.setY(i,Math.max(3.99,pos.getY(i)+arch));
 }
 roofGeo.computeVertexNormals();paintAO(roofGeo,3.98,5.60);
 const roof=new T.Mesh(roofGeo,mats.tile);roof.castShadow=true;roof.receiveShadow=true;
 const bell=cyl(.05,.12,.28,18,1.58,4.16,.86,'gold',3.98,5.60);
 const ridge=box(4.42,.14,.18,0,4.74,-1.02,'ink',3.98,5.60);
 groups[8].add(roof,ridge,bell);
 for(const g of groups)for(const p of g.children)p.name=g.name+' · '+p.material.name;
 return {groups,textures:[],procedural:true}
}

export async function model(T,useProcedural=false){
 if(useProcedural)return buildProcedural(T);
 const [D,data]=await Promise.all([runtime(),binary('eave.glb')]);
 const header=new DataView(data),u=i=>header.getUint32(i,true);
 if(u(0)!==0x46546c67||u(4)!==2||u(8)!==data.byteLength||u(16)!==0x4e4f534a||u(24+u(12))!==0x004e4942)
  throw Error('无效的 GLB 2.0');
 const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(data,20,u(12))));
 const view=i=>{const v=doc.bufferViews[i];return new Uint8Array(data,28+u(12)+(v.byteOffset||0),v.byteLength)};
 const textures=[],materials=[],geometries=[];
 try{
  const loader=new T.TextureLoader();
  const results=await Promise.allSettled(doc.textures.map(async(tex,i)=>{
   const im=doc.images[tex.extensions.EXT_texture_webp.source];
   const url=URL.createObjectURL(new Blob([view(im.bufferView)],{type:im.mimeType}));
   try{
    const t=textures[i]=await loader.loadAsync(url);
    t.name=im.name;t.flipY=false;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;
   }finally{URL.revokeObjectURL(url)}
  }));
  const bad=results.find(r=>r.status==='rejected');if(bad)throw bad.reason;
  for(const m of doc.materials){
   const p=m.pbrMetallicRoughness,map=textures[p.baseColorTexture.index],surface=textures[p.metallicRoughnessTexture.index];
   map.colorSpace=T.SRGBColorSpace;
   const glossy=m.name==='zhu'||m.name==='ox'||m.name==='tile';
   materials.push(new T.MeshStandardMaterial({name:m.name,map,normalMap:textures[m.normalTexture.index],
    roughnessMap:surface,metalnessMap:surface,roughness:glossy?.82:.96,metalness:m.name==='gold'?1:.92,vertexColors:true,side:T.DoubleSide}))
  }
  const groups=doc.nodes.map(node=>{
   const group=new T.Group();
   group.name=node.name;group.userData.id=node.extras.id;
   for(const p of doc.meshes[node.mesh].primitives){
    const ext=p.extensions.KHR_draco_mesh_compression;
    const geo=primitive(D,T,view(ext.bufferView),ext.attributes);
    geometries.push(geo);
    const part=new T.Mesh(geo,materials[p.material]);
    part.name=group.name+' · '+part.material.name;part.castShadow=true;part.receiveShadow=true;
    group.add(part)
   }
   return group
  });
  return {groups,textures,procedural:false}
 }catch(error){
  for(const item of [...textures,...materials,...geometries])item?.dispose();
  throw error
 }
}
