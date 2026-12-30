import * as T from '../../../../vendor/three/three.module.js';
import {sha256} from '../../../../vendor/sha256/sha256.js';

const {sin,cos,PI}=Math;
const quota={Keel:8,Crown:8,Rudder:12,Humerus:14,Wrist:16,Primaries:20};
export const hz=120, nodeCount=128, stride=3*nodeCount, maxBytes=12*1024**2;
const format='gewu.tern.displacements/1';
function check(pass,msg){if(!pass)throw Error(msg)}

// Same closed, oriented elliptical rings as the original Blender profiles.
function sweep(d,xyz,faces,uv,color){
  let vertex=0;
  for(const {rows,n,mirror} of d.paths){
    let prev;
    rows.forEach((r,i)=>{
      const ring=[];
      for(let j=0;j<(!i||i===rows.length-1?1:n);j++){
        const angle=j*PI*2/n,u=sin(angle),v=cos(angle),w=.5+.5*v;
        ring.push(xyz.length/3);
        for(let k=0;k<3;k++){
          xyz.push(r[k]+u*r[3+k]+v*r[6+k]);
          color.push((d.ao[vertex]/255)*((1-w)*r[9+k]+w*r[12+k]));
        }
        vertex++;
        const x=xyz.at(-3)-d.at[0],y=xyz.at(-2)-d.at[1],z=xyz.at(-1)-d.at[2];
        uv.push(x*3+y*1.6,z*3-y*1.3);
      }
      if(prev)for(let j=0;j<n;j++){
        const a=prev[j%prev.length],b=prev[(j+1)%prev.length],c=ring[(j+1)%ring.length],e=ring[j%ring.length];
        if(a!==b)faces.push(...(mirror?[b,a,c]:[a,b,c]));
        if(c!==e)faces.push(...(mirror?[a,e,c]:[e,a,c]));
      }
      prev=ring;
    });
  }
  check(vertex===d.ao.length,'表面遮蔽与网格不匹配');
}

// Farthest point sampling per body part, no off-surface virtual joints.
function sample(points,count){
  const a=[],near=points.map(()=>Infinity);
  let next=0;
  while(a.length<count){
    a.push(next);
    const p=points[next];let far=-1;
    for(let i=0;i<near.length;i++){
      near[i]=Math.min(near[i],p.distanceToSquared(points[i]));
      if(near[i]>far){far=near[i];next=i}
    }
  }
  return a
}
function basis([a,b,c]){
  const x=b.clone().sub(a),z=x.clone().cross(c.clone().sub(a));
  check(x.length()>.001 && z.length()>.0001,'控制三角形退化');
  x.normalize();z.normalize();
  return new T.Matrix4().makeBasis(x,z.clone().cross(x),z);
}
function neighbours(vertex,refs,offset){
  const ds=refs.map((q,j)=>[vertex.distanceToSquared(q),j]).sort((a,b)=>a[0]-b[0]);
  if(ds[0][0]===0)return [[ds[0][1]+offset,1]];
  const total=ds.reduce((sum,[d])=>sum+1/(d*d),0);
  return ds.map(([d,j])=>[offset+j,1/(d*d*total)]);
}
export function bind(profiles){
  const xyz=[],faces=[],uv=[],color=[],parts=[],nodes=[],weights=[];
  for(const [name,d] of Object.entries(profiles)){
    const start=xyz.length/3, offset=nodes.length;
    sweep(d,xyz,faces,uv,color);
    const points=[];
    for(let i=start*3;i<xyz.length;i+=3)points.push(new T.Vector3().fromArray(xyz,i));
    const indices=sample(points,quota[name.replace(/^(Port|Starboard)/,'')]);
    const refs=indices.map(i=>points[i]);
    for(const i of indices)nodes.push(start+i);
    for(const p of points)weights.push(neighbours(p,refs,offset));
    parts.push({start,offset,name,points,refs,inverse:basis(refs).transpose()});
  }
  check(nodes.length===nodeCount,'节点数量错误');
  const mesh=new T.BufferGeometry();
  mesh.setIndex(faces);
  for(const [name,values,size] of [['position',xyz,3],['uv',uv,2],['color',color,3]]){
    mesh.setAttribute(name,new T.Float32BufferAttribute(values,size));
  }
  mesh.attributes.position.setUsage(T.DynamicDrawUsage);
  const rest=mesh.attributes.position.array.slice();
  // Hash quantized rest geometry to avoid differences in the last trigonometric bit.
  const fixed=a=>a.map(n=>Math.round(n*1e6));
  const id=sha256(JSON.stringify([format,fixed(xyz),faces,fixed(uv),fixed(color),nodes]));
  return {mesh,parts,nodes,weights,rest,id,profiles};
}
function envelope(model,frames){
  return {format,id:model.id,hz,units:'m',nodes:model.nodes.slice(),frames};
}
function targets(part,frame){
  return part.refs.map((p,i)=>new T.Vector3().fromArray(frame,3*(i+part.offset)).add(p));
}
export function validate(model,data){
  check(data?.format===format && data.id===model.id,'网格身份或文件版本不符');
  check(data.hz===hz && data.units==='m','轨迹应为 120 Hz，位移单位为米');
  check(Array.isArray(data.nodes) && data.nodes.length===nodeCount && data.nodes.every((v,i)=>v===model.nodes[i]),'控制点编号或顺序不符');
  check(Array.isArray(data.frames) && data.frames.length>=2 && data.frames.length<=1200,'请提供 2 到 1200 帧轨迹');
  for(const frame of data.frames){
    check(Array.isArray(frame) && frame.length===stride && frame.every(x=>Number.isFinite(x)&&Math.abs(x)<=2),'每帧需有 384 个有限坐标，单轴位移不超过 2 米');
    for(const part of model.parts)basis(targets(part,frame));
  }
  return envelope(model,data.frames);
}

// The authored cycle only creates node tracks. No joint data enters the decoder.
export function author(model){
  const all={},frames=[];
  for(const [name,d] of Object.entries(model.profiles)){
    const joint=all[name]=new T.Object3D();
    if(d.parent){
      joint.position.fromArray(d.at).sub(new T.Vector3().fromArray(model.profiles[d.parent].at));
      all[d.parent].add(joint);
    }
  }
  for(let tick=0;tick<hz;tick++){
    const phase=tick/hz*4*PI;
    all.Keel.position.y=.025*cos(phase);
    all.Keel.rotation.x=.047*sin(phase-.4);
    all.Crown.rotation.x=-.10-.06*cos(phase);
    all.Rudder.rotation.x=.08+.12*sin(phase-.95);
    for(const s of [-1,1]){
      const key=s<0?'Port':'Starboard',a=phase+.045*s;
      all[key+'Humerus'].rotation.set(-.04+.11*sin(a),-.04*s*cos(a),s*(.155+.57*sin(a)));
      all[key+'Wrist'].rotation.set(-.03,.04*s*(sin(a)+1),s*(-.12+.28*sin(a-.74)));
      all[key+'Primaries'].rotation.set(.09*cos(a),-.13*s*(1+sin(a)),s*(.04+.37*sin(a-1.22)));
    }
    all.Keel.updateMatrixWorld(true);
    const frame=[];
    for(const {name,refs} of model.parts){
      const origin=new T.Vector3().fromArray(model.profiles[name].at);
      for(const p of refs){
        const v=p.clone().sub(origin).applyMatrix4(all[name].matrixWorld).sub(p);
        frame.push(...v.toArray().map(x=>Math.round(x*1e7)/1e7));
      }
    }
    frames.push(frame);
  }
  return envelope(model,frames);
}
export function fromPositions(model,frames){
  // A sequence of already registered meshes, in this lab's exact vertex order.
  const checkFrames=frames.map(vertices=>{
    check(vertices.length===model.rest.length && vertices.every(Number.isFinite),'输入帧顶点数量或坐标无效');
    return model.nodes.flatMap(i=>[0,1,2].map(k=>vertices[i*3+k]-model.rest[i*3+k]));
  });
  return validate(model,envelope(model,checkFrames));
}
export function pose(model,frame){
  const {mesh,parts,weights,rest}=model,attr=mesh.attributes.position;
  if(!frame)attr.array.set(rest);
  else{
    const residual=[],v=new T.Vector3();
    for(const p of parts){
      const target=targets(p,frame),rotation=basis(target).multiply(p.inverse);
      const move=x=>v.copy(x).sub(p.refs[0]).applyMatrix4(rotation).add(target[0]);
      for(let i=0;i<target.length;i++)residual.push(target[i].clone().sub(move(p.refs[i])));
      for(let j=0;j<p.points.length;j++){
        move(p.points[j]);
        const ix=p.start+j;
        for(const [i,w] of weights[ix])v.addScaledVector(residual[i],w);
        v.toArray(attr.array,ix*3);
      }
    }
  }
  attr.needsUpdate=true;
  mesh.computeVertexNormals();mesh.computeBoundingSphere();
}
