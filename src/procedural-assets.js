import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const file = f => new URL('../assets/' + f, import.meta.url).href;

async function read(f, kind) {
  const r = await fetch(file(f));
  if (!r.ok) throw Error(f + ' · ' + r.status);
  return r[kind]();
}

// Sweep the same sections as Blender. Duplicate UV seams, then smooth their
// shading normals so that motion doesn't reveal a false highlight at u = 0.
function meshFromSections({shapes, aoStart}, ao) {
  const xyz=[], uv=[], tint=[], indices=[], seams=[];
  for (const {n, closed, rows} of shapes) {
    const origin=xyz.length/3, stride=n+1;
    const axial=r=>!r[3]&&!r[4]&&!r[5];
    for (let j=0;j<rows.length+Number(closed);j++) {
      const r=rows[j%rows.length], pole=axial(r);
      const start=xyz.length/3;
      if (pole) seams.push(Array.from({length:stride},(_,i)=>start+i));
      else seams.push([start,start+n]);
      for (let i=0;i<=n;i++) {
        const t=i*2*Math.PI/n;
        for (let k=0;k<3;k++) xyz.push((r[k]+r[3+k]*Math.sin(t)+r[6+k]*Math.cos(t))*.001);
        uv.push(i/n,j===rows.length?1:r[9]);
        const q=j===rows.length?tint[(origin+i)*3]:ao[aoStart+(pole?0:i%n)]/255;
        tint.push(q,q,q);
        if (j===rows.length) seams.push([origin+i,start+i]);
        if (!j||!i) continue;
        const a=start+i-1-stride, b=a+1, c=start+i, d=c-1;
        if (!axial(rows[j-1])) indices.push(a,b,c);
        if (!pole) indices.push(c,d,a);
      }
      if (j<rows.length) aoStart+=pole?1:n;
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(tint,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const normals=geometry.attributes.normal, a=new THREE.Vector3(), v=new THREE.Vector3();
  for (const list of seams) {
    a.set(0,0,0);
    for (const i of list) a.add(v.fromBufferAttribute(normals,i));
    a.normalize();
    for (const i of list) normals.setXYZ(i,a.x,a.y,a.z);
  }
  return geometry;
}

async function rebuild() {
  const [spec, buffer]=await Promise.all([read('instrument.json','json'),read('vertex-ao.bin','arrayBuffer')]);
  const ao=new Uint8Array(buffer);
  const loader=new THREE.TextureLoader(), textures=new Map(), nodes={};
  async function texture(id,kind) {
    const name=id+'-'+kind;
    if(!textures.has(name)) textures.set(name,loader.loadAsync(file('textures/'+name+'.webp')));
    const t=await textures.get(name);
    t.flipY=false;
    t.name=name;
    if(kind==='color') t.colorSpace=THREE.SRGBColorSpace;
    return t;
  }
  await Promise.all(Object.entries(spec.nodes).map(async ([name,node])=>{
    let obj;
    if (node.mat) {
      const [id,hex,roughness,metalness,clearcoat,clearcoatRoughness]=spec.materials[node.mat];
      const [map,normalMap,roughnessMap]=await Promise.all(['color','normal','surface'].map(kind=>texture(id,kind)));
      const material=new THREE.MeshPhysicalMaterial({color:'#'+hex,roughness,metalness,clearcoat,clearcoatRoughness,
        vertexColors:true,map,normalMap,roughnessMap,metalnessMap:roughnessMap});
      material.name=node.mat;
      obj=new THREE.Mesh(meshFromSections(node,ao),material);
    } else obj=new THREE.Group();
    obj.name=name;
    obj.userData.label=node.label;
    obj.position.fromArray(node.at).multiplyScalar(.001);
    nodes[name]=obj;
  }));
  for (const [name,{parent}] of Object.entries(spec.nodes)) if (parent) nodes[parent].add(nodes[name]);
  return nodes.Instrument;
}

export async function loadInstrument({procedural=false}={}) {
  let root, source;
  if (!procedural) {
    const draco=new DRACOLoader().setDecoderPath(new URL('../vendor/draco/',import.meta.url).href);
    try {
      const model=await new GLTFLoader().setDRACOLoader(draco).loadAsync(file('bell.glb'));
      root=model.scene.getObjectByName('Instrument');
      if (!root?.getObjectByName('Bell')?.material.map || !root.getObjectByName('Mallet')) {
        throw Error('GLB 主体缺失');
      }
      root.removeFromParent();
      source=model.parser.json.extensionsUsed?.includes('KHR_draco_mesh_compression')?'GLB · Draco':'GLB';
    } catch (error) {
      console.warn('GLB 载入失败，改用同源剖面生成。',error);
      root=null;
    } finally {
      draco.dispose();
    }
  }
  if (!root) {
    root=await rebuild();
    source='程序化剖面';
  }
  root.traverse(obj=>{
    // Stable local transforms across glTF float32 storage and procedural reconstruction.
    obj.position.set(...obj.position.toArray().map(x=>Math.round(x*1e6)/1e6));
    if(!obj.isMesh) return;
    obj.castShadow=obj.receiveShadow=true;
    const m=obj.material;
    obj.material=m.clone();
    obj.material.side=THREE.FrontSide;
    for(const t of [m.map,m.normalMap,m.roughnessMap]) if(t) t.anisotropy=4;
    m.dispose();
  });
  const bell=root.getObjectByName('Bell'), mallet=root.getObjectByName('Mallet');
  return {root,bell,mallet,source};
}
