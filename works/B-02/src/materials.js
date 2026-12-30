import * as T from 'three';

// sRGB tints, roughness, metallic fraction, materials sharing one tile.
const palette = {
  asphalt: [0x454951,.54,.02], concrete: [0xa7a6a0,.88,.01],
  pale: [0xd7d0bd,.94,.005,'pumice'], gravel: [0xb6b2a6,.74,.04],
  clay: [0x966444,.94,0], shale: [0x46505b,.84,.045],
  wetSoil: [0x634838,.91,0], leaf: [0x628341,.68,.01],
  painted: [0xeceada,.48,.03,'iron'], iron: [0x6b5b4f,.56,.72],
  brass: [0xdb9856,.33,.82,'iron'], glass: [0x9cbdcf,.2,.09],
};
export function mat(name) {
  const spec=palette[name];
  if(!spec)throw Error('未知材质 '+name);
  const [color,roughness,metalness,tile=name]=spec;
  const m=new T.MeshStandardMaterial({name,color,roughness,metalness});
  m.userData.tile=tile;
  if(name==='glass'){m.transparent=true;m.opacity=.32;m.depthWrite=false}
  return m;
}

// This pass only runs on the original, unquantized JS parameterization.
// The Draco path reads the matching pre-multiplied linear COLOR_0 directly.
export async function textures(root) {
  const at=name=>new URL('../assets/'+name,import.meta.url);
  const loader=new T.TextureLoader(),sets=new Map(),geom=new Set(),meshes=[];
  const load=async tile=>Promise.all(['color','normal','surface'].map(async key=>{
    const tex=await loader.loadAsync(at('textures/'+tile+'-'+key+'.webp').href);
    tex.name=tile+'-'+key;
    if(key==='color')tex.colorSpace=T.SRGBColorSpace;
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;
    return tex;
  }));
  root.traverse(o=>{
    if(!o.isMesh)return;
    meshes.push(o);
    const tile=o.material.userData.tile;
    if(tile&&!sets.has(tile))sets.set(tile,load(tile));
  });
  const [manifest,ao]=await Promise.all(['asset-manifest.json','vertex-ao.bin'].map(async path=>{
    const r=await fetch(at(path));
    if(!r.ok)throw Error('无法读取 '+path);
    return path.endsWith('json')?r.json():new Uint8Array(await r.arrayBuffer());
  }));
  if(manifest.vertices!==ao.length)throw Error('顶点遮蔽缓存长度错误');
  for(const o of meshes){
    const m=o.material,tile=m.userData.tile;
    if(tile){
      const [c,n,r]=await sets.get(tile);
      m.map=c;m.normalMap=n;m.roughnessMap=m.metalnessMap=r;
    }
    const row=manifest.meshes[o.name];
    if(!row||row.count!==o.geometry.attributes.position.count)throw Error('顶点缓存与网格不匹配 '+o.name);
    if(geom.has(o.geometry))o.geometry=o.geometry.clone();
    geom.add(o.geometry);
    const rgb=new Float32Array(row.count*3),src=o.geometry.attributes.color;
    for(let i=0;i<row.count;i++){
      const v=ao[i+row.start]/255;
      rgb[i*3]=v*(src?src.getX(i):1);rgb[i*3+1]=v*(src?src.getY(i):1);rgb[i*3+2]=v*(src?src.getZ(i):1);
    }
    o.geometry.setAttribute('color',new T.BufferAttribute(rgb,3));
    m.vertexColors=true;m.needsUpdate=true;
  }
  return root;
}
