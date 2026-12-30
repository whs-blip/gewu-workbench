import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
const asset=name=>new URL('../assets/'+name,import.meta.url).href;
const {sin,cos,PI}=Math;

// Sweep the same feather profiles used by Blender. Lower the radial sample
// count and omit the tiny dorsal coverts for the 21 more distant birds.
function surface({paths,at,ao},low){
  const xyz=[],uv=[],tri=[],tint=[];
  for(const {rows,n:full,mirror,detail} of paths){
    if(low&&detail)continue;
    const n=low?Math.max(4,Math.floor(full*.39)):full;
    let prev;
    rows.forEach((r,i)=>{
      const ring=[],end=!i||i===rows.length-1;
      for(let j=0;j<(end?1:n);j++){
        const shade=!low&&ao ? ao[xyz.length/3]/255 : 1;
        ring.push(xyz.length/3);
        const t=j*2*PI/n,u=sin(t),v=cos(t),w=.5+.5*v;
        for(let k=0;k<3;k++){
          xyz.push(r[k]+u*r[3+k]+v*r[6+k]-at[k]);
          tint.push(shade*((1-w)*r[9+k]+w*r[12+k]));
        }
        const [x,y,z]=xyz.slice(-3);
        uv.push(x*3+y*1.6,z*3-y*1.3);
      }
      if(prev)for(let j=0;j<n;j++){
        const a=prev[j%prev.length],b=prev[(j+1)%prev.length],c=ring[(j+1)%ring.length],d=ring[j%ring.length];
        if(a!==b)tri.push(...(mirror?[b,a,c]:[a,b,c]));
        if(c!==d)tri.push(...(mirror?[a,d,c]:[d,a,c]));
      }
      prev=ring;
    });
  }
  const geo=new T.BufferGeometry();
  for(const [attr,data,size] of [['position',xyz,3],['color',tint,3],['uv',uv,2]])
    geo.setAttribute(attr,new T.Float32BufferAttribute(data,size));
  geo.setIndex(tri);geo.computeVertexNormals();
  return geo;
}
async function loadHero(skip){
  if(skip)return;
  const draco=new DRACOLoader().setDecoderPath(new URL('../../../vendor/draco/',import.meta.url).href);
  try{
    const model=await new GLTFLoader().setDRACOLoader(draco).loadAsync(asset('tern.glb'));
    const geo={};
    model.scene.traverse(m=>{
      if(!m.isMesh)return;
      geo[m.name]=m.geometry;
      m.material.dispose();
    });
    if(!geo.Keel?.attributes.color)throw Error('缺少正片顶点色');
    return {geo,source:model.parser.json.extensionsUsed?.includes('KHR_draco_mesh_compression')?'Blender · Draco':'Blender · GLB'};
  }catch(e){
    console.warn('燕鸥改用同源剖面生成',e.message);
  }finally{draco.dispose()}
}
async function profiles(){
  const r=await fetch(asset('tern-sections.json'));
  if(!r.ok)throw Error('燕鸥型线读取失败 '+r.status);
  return r.json();
}
async function chart(type){
  const t=await new T.TextureLoader().loadAsync(asset('wing-'+type+'.webp'));
  t.wrapS=t.wrapT=T.RepeatWrapping;t.flipY=false;t.anisotropy=4;return t;
}
export async function buildFlock(root,{procedural=false}={}){
  const [hero,spec,normalMap,roughnessMap]=await Promise.all([loadHero(procedural),profiles(),chart('normal'),chart('roughness')]);
  const group=new T.Group();group.name='Terns';group.userData.label='迁徙燕鸥';root.add(group);
  const detail=new T.MeshStandardMaterial({vertexColors:true,roughness:.76,normalMap,normalScale:new T.Vector2(.42,.42),roughnessMap});
  const simple=new T.MeshStandardMaterial({vertexColors:true,roughness:.72});
  const parts=Object.keys(spec),bones={},fine={},rest={};
  for(const name of parts){
    const d=spec[name],bone=new T.Object3D();
    if(d.parent){
      bone.position.fromArray(d.at).sub(new T.Vector3().fromArray(spec[d.parent].at));
      bones[d.parent].add(bone);
    }
    bones[name]=bone;
    const lead=new T.Mesh(hero?.geo[name]||surface(d,false),detail);
    lead.name='Tern_'+name;lead.userData.label='近景 · '+name;lead.matrixAutoUpdate=false;
    const distant=new T.InstancedMesh(surface(d,true),simple,21);
    distant.name='Flight_'+name;distant.userData.label='群像 · '+name;
    distant.instanceMatrix.setUsage(T.DynamicDrawUsage);distant.frustumCulled=false;
    fine[name]=lead;rest[name]=distant;group.add(lead,distant);
  }
  function update(t,flight){
    const {birds}=flight.sample(t),before=flight.sample(t-.14).birds,after=flight.sample(t+.14).birds;
    for(let i=0;i<birds.length;i++){
      const [x,y,z,u,v,w]=birds[i];
      const phase=t*(2.02+.19*sin(i*2.6))*2*PI+i*2.399+.15*sin(t*2.12+i);
      const strength=T.MathUtils.smoothstep(sin(t*1.14+i*1.83)+.24*cos(t*.71+i),-.48,.44);
      const bank=-Math.atan2(after[i][3]-before[i][3],1.15);
      const torso=bones.Keel;
      torso.position.set(x,y+.025*strength*cos(phase),z);
      torso.scale.setScalar(i===0?1:.88+.11*cos(i*1.3));
      torso.rotation.set(Math.atan2(v,-w)+.047*sin(phase-.4)*strength,Math.atan2(-u,-w),bank,'YXZ');
      bones.Crown.rotation.set(-.12-.13*cos(t*.85+i),.14*sin(t*1.1+i),-.75*bank);
      bones.Rudder.rotation.set(.08+.12*sin(phase-.95)*strength,-.24*bank,-bank*.17);
      for(const s of [-1,1]){
        const key=s<0?'Port':'Starboard';
        const sweep=phase+.045*s;
        const reach=s*.05*bank;
        bones[key+'Humerus'].rotation.set(-.04+.11*strength*sin(sweep),-.04*s*strength*cos(sweep),
          s*(.075+reach+strength*(.57*sin(sweep)+.08)));
        bones[key+'Wrist'].rotation.set(-.03,.04*s*strength*(sin(sweep)+1),
          s*(-.12+.28*strength*sin(sweep-.74)));
        bones[key+'Primaries'].rotation.set(.09*cos(sweep)*strength,-.13*s*strength*(1+sin(sweep)),
          s*(.04+.37*strength*sin(sweep-1.22)));
      }
      torso.updateMatrixWorld(true);
      for(const name of parts){
        const m=bones[name].matrixWorld;
        if(i)rest[name].setMatrixAt(i-1,m);
        else {fine[name].matrix.copy(m);fine[name].matrixWorldNeedsUpdate=true}
      }
    }
    for(const mesh of Object.values(rest))mesh.instanceMatrix.needsUpdate=true;
  }
  group.visible=false;
  return {group,update,source:hero?.source||'程序化羽翼'};
}
