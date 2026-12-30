// The soil column is built in the same metre-based Y-up frame as the hydraulic model.
import * as T from 'three';
import {mat} from './materials.js';

function seed32(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
function add(parent,name,geometry,material){
  const mesh=new T.Mesh(geometry,material);
  mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;
  parent.add(mesh);return mesh;
}
function tint(tile,name,color,rough,metal){
  const m=mat(tile);m.name=name;
  if(color!==null)m.color.set(color);
  if(rough!==undefined)m.roughness=rough;
  if(metal!==undefined)m.metalness=metal;
  return m;
}
function batch(positions,uv,index,rgb,normal){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  if(rgb)g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.setIndex(index);
  if(normal)g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
  else g.computeVertexNormals();
  return g;
}
const pi=Math.PI;
function project(g,scale){
  const {position:p,normal:n,uv}=g.attributes;
  for(let i=0;i<p.count;i++){
    const u=p.getX(i),v=p.getY(i),w=p.getZ(i);
    if(Math.abs(n.getY(i))>.75)uv.setXY(i,u/scale,-w/scale);
    else if(Math.abs(n.getZ(i))>.75)uv.setXY(i,u*Math.sign(n.getZ(i))/scale,v/scale);
    else uv.setXY(i,-w*Math.sign(n.getX(i))/scale,v/scale);
  }
  return g;
}
// Layer surfaces meet on the nominal cut planes. Erode only the exposed rim.
function slab(top,depth,relief,seed){
  const g=new T.BoxGeometry(12.6,depth,12.2,94,Math.ceil(depth*12),91).translate(0,top-depth/2,0);
  project(g,2);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const q=Math.sin(78.981*+x.toFixed(4)+34.754*+y.toFixed(4)+41.351*+z.toFixed(4)+seed)*4939;
    const h=.54*(q-Math.floor(q))+.22*(1+Math.cos((x+z-y)*16));
    if(Math.abs(x)>6.299)p.setX(i,x-Math.sign(x)*h*relief);
    if(Math.abs(z)>6.099)p.setZ(i,z-Math.sign(z)*h*relief);
  }
  g.computeVertexNormals();return g;
}

// Each of the 4 cut edges exposes a graded mix of independent rounded stones.
// Index a shared icosphere chart, then perturb each stone in its own local frame.
function stoneShape(){
  const source=new T.IcosahedronGeometry(1,1),v=source.attributes.position;
  const points=[],indices=[],map=new Map();
  for(let i=0;i<v.count;i++){
    const p=[v.getX(i),v.getY(i),v.getZ(i)],key=p.map(v=>Math.round(v*10000)).join();
    if(!map.has(key)){map.set(key,points.length);points.push(p)}
    indices.push(map.get(key));
  }
  source.dispose();return {points,indices};
}
function gravel(){
  const {points,indices}=stoneShape(),p=[],index=[],uv=[],color=[],rand=seed32(71237);
  for(let side=0;side<4;side++){
    const span=side%2?12.2:12.6,w=side%2?6.3:6.1,sign=side<2?1:-1;
    const packed=[];
    // Grading by rejection sampling. Coarse pieces settle first, finer chips fill voids.
    for(const [limit,size] of [[106,.128],[191,.075],[278,.042]]){
      for(let trial=0;trial<4000&&packed.length<limit;trial++){
        const rx=size*(.69+.71*rand()),ry=size*(.41+.47*rand());
        const cx=(span-2*rx)*(rand()-.5),cy=-1.31+ry+(.45-2*ry)*rand();
        if(packed.some(q=>((q.cx-cx)/(q.rx+rx))**2+((q.cy-cy)/(q.ry+ry))**2<.815))continue;
        packed.push({cx,cy,rx,ry});
      }
    }
    for(const {cx,cy,rx,ry} of packed){
      const start=p.length/3,slant=(rand()-.5)*.77;
      const tint=.23+.76*rand(),b=rand()*.28,tu=rand(),tv=rand();
      const rz=.055+ry*.46,inset=.012*rand(),curve=.67+.21*rand();
      const angular=v=>Math.sign(v)*Math.pow(Math.abs(v),curve);
      const pts=points.map(([x,y,z])=>{
        const f=.89+.192*rand();
        return [f*angular(x),f*(angular(y)+slant*x),f*angular(z)];
      });
      const extent=[0,1,2].map(axis=>Math.max(...pts.map(t=>Math.abs(t[axis]))));
      for(const pt of pts){
        const [a,y,z]=pt.map((v,j)=>v/extent[j]);
        const tx=cx+rx*a,ty=cy+ry*y,tz=(w-rz+rz*z-inset)*sign;
        if(side%2===0)p.push(tx*sign,ty,tz);
        else p.push(tz,ty,-tx*sign);
        uv.push(tu+.24*a+.12*z,tv+.22*y+.12*z);
        const f0=tint*(.7+.3*z);
        color.push(f0*(1-.52*b),f0*.92,f0*(.77+b));
      }
      for(const i of indices)index.push(start+i);
    }
  }
  return batch(p,uv,index,color);
}
const drains=[[2,-2.31,.835],[3.58,-2.44,.225],[4.23,-2.44,.215]];
function cutClay(){
  const outline=new T.Shape();
  outline.moveTo(-6.3,-3.30);outline.lineTo(6.3,-3.30);outline.lineTo(6.3,-1.31);outline.lineTo(-6.3,-1.31);outline.closePath();
  for(const [x,y,r] of drains){
    const bore=new T.Path();
    bore.absarc(x,y,r,0,2*pi,true);
    outline.holes.push(bore);
  }
  const g=new T.ExtrudeGeometry(outline,{depth:12.2,bevelEnabled:false,curveSegments:24});
  g.translate(0,0,-6.1);g.clearGroups();
  return project(g,3.14);
}

// Turn an arbitrary radius/axial-section profile around +Z. The profile is
// counter-clockwise in the radial/axial plane, so the inner wall faces the flow.
// Separate charts prevent the polished lip from smoothing across a corner.
class Turning{
  p=[];n=[];uv=[];index=[];color=[];
  ring(x,y,profile,segments=96,repeat=4){
    let distance=0;
    for(let j=1;j<profile.length;j++){
      const [ra,za,ca=1]=profile[j-1],[rb,zb,cb=1]=profile[j];
      const dr=rb-ra,dz=zb-za,m=Math.hypot(dz,dr),offset=this.p.length/3;
      const vstep=m*repeat/(2*pi*Math.max(ra,rb));
      for(let i=0;i<=segments;i++){
        const f=i/segments,a=f*2*pi,c=Math.cos(a),s=Math.sin(a);
        const na=segments===6?a+pi/segments:a;
        for(const [r,z,d,shade] of [[ra,za,distance,ca],[rb,zb,distance+vstep,cb]]){
          this.color.push(shade,shade,shade);
          this.p.push(x+r*c,y+r*s,z);this.uv.push(f*repeat,d);
          this.n.push(Math.cos(na)*dz/m,Math.sin(na)*dz/m,-dr/m);
        }
        if(i<segments){
          const k=offset+i*2;
          this.index.push(k,k+2,k+1,k+1,k+2,k+3);
        }
      }
      distance+=vstep;
    }
    return this;
  }
  geometry(){return batch(this.p,this.uv,this.index,this.color,this.n)}
}
function ironworks(layer){
  const [x,y]=drains[0];
  const shell=new Turning().ring(x,y,
    [[.77,-6.1],[.845,-6.1],[.845,6.115],[.81,6.115],[.81,6.23],[.781,6.23],[.77,6.219],[.77,5.87,.46],[.77,5.18,.09],[.77,-5.3,.09],[.77,-6.1]],128,5);
  add(layer,'CastBarrel',shell.geometry(),tint('iron','CastIron',0x514c47,.64,.55));
  const ring=new Turning().ring(x,y,[[.843,6.086],[.958,6.086],[.97,6.101],[.97,6.193],[.955,6.208],[.818,6.208],[.805,6.202],[.805,6.11],[.843,6.086]],128,6);
  add(layer,'CulvertFlange',ring.geometry(),tint('iron','Oxide',0x8c6b51,.64,.69));
  const collars=new Turning(),bolts=new Turning(),sockets=new Turning();
  for(let i=0;i<16;i++){
    const a=(i+.5)*pi/8,x0=x+.892*Math.cos(a),y0=y+.892*Math.sin(a);
    collars.ring(x0,y0,[[.024,6.207],[.057,6.207],[.057,6.216],[.052,6.221],[.025,6.221]],24,1);
    bolts.ring(x0,y0,[[.025,6.201],[.025,6.22],[.046,6.22],[.05,6.225],[.05,6.251],[.044,6.258],[.015,6.258],[.015,6.248]],6,1);
    sockets.ring(x0,y0,[[.016,6.247],[.016,6.249],[.0003,6.249]],6,1);
  }
  collars.ring(x,y,[[.945,6.207],[.945,6.211],[.941,6.213],[.939,6.21],[.939,6.207]],128);
  collars.ring(x,y,[[.831,6.207],[.831,6.211],[.827,6.211],[.827,6.207]],128);
  add(layer,'FlangeRings',collars.geometry(),tint('iron','WornIron',0x887964,.38,.81));
  add(layer,'Bolts',bolts.geometry(),tint('iron','BoltSteel',0xaba59a,.42,.74));
  add(layer,'SocketRecess',sockets.geometry(),tint('iron','DeepCast',0x35373b,.85,.31));
  for(let i=1;i<drains.length;i++){
    const [x0,y0,r]=drains[i],end=6.31-(i-1)*.084;
    const pipe=new Turning().ring(x0,y0,[[r-.045,-6.1],[r+.003,-6.1],[r+.003,6.15],[r+.014,6.168],[r+.014,end-.016],
      [r,end],[r-.04,end],[r-.045,end-.004],[r-.045,end-.085,.15],[r-.045,end-.21,.012],[r-.045,-5.95,.012],[r-.045,-6.1]],56,3);
    const key=i===1?'Water':'Power';
    add(layer,key+'Conduit',pipe.geometry(),tint('painted',key+'Paint',i===1?0x3a8ecc:0xfdb542,.38,.2));
    const seal=new Turning().ring(x0,y0,[[r,6.10],[r+.028,6.10],[r+.024,6.12],[r,6.132]],56);
    add(layer,key+'Seal',seal.geometry(),tint('iron',key+'Gasket',0x4a4138,.76,.05));
  }
}
export function strata(){
  const all=new T.Group();all.name='Ground';
  const layers=[2,3,4,5].map(i=>{
    const group=new T.Group();group.name='L'+i;all.add(group);return group;
  });
  add(layers[0],'PermeableCourse',slab(-.50,.36,.018,317),mat('pale'));
  const grout=new T.BoxGeometry(12.43,.45,12.03).translate(0,-1.085,0);
  add(layers[1],'BedCore',project(grout,.64),tint('gravel','BedShadow',0x302f29,.96,.01));
  const stones=mat('gravel');stones.vertexColors=true;
  add(layers[1],'GradedStones',gravel(),stones);
  add(layers[2],'CompactedClay',cutClay(),mat('clay'));
  ironworks(layers[2]);
  add(layers[3],'FracturedShale',slab(-3.30,.90,.067,627),mat('shale'));
  return all;
}
