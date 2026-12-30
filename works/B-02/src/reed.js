// The GLB and JS paths have different vertex order and opposite UV.v conventions.
// Reconnect each blade by its topology and vein UVs. Do not rely on index order.
const rigs=new WeakMap();
const {sin,cos,PI}=Math;
function bindBlade(geometry){
  const {position:p,normal:n,uv}=geometry.attributes,ix=geometry.index;
  const parent=Int32Array.from({length:p.count},(_,i)=>i);
  function component(i){
    while(parent[i]!==i){
      parent[i]=parent[parent[i]];i=parent[i]
    }
    return i
  }
  const join=(a,b)=>{parent[component(a)]=component(b)};
  // Joining colocated vertices also stitches tangent splits made by Blender.
  const points=new Map();
  let trend=0;
  for(let i=0;i<p.count;i++){
    const key=[p.getX(i),p.getY(i),p.getZ(i)].join('/');
    if(points.has(key))join(points.get(key),i);else points.set(key,i);
    trend+=(uv.getY(i)-.5)*p.getY(i)
  }
  for(let i=0;i<ix.count;i+=3){
    join(ix.getX(i),ix.getX(i+1));join(ix.getX(i),ix.getX(i+2))
  }
  const group=new Map();
  for(let i=0;i<p.count;i++){
    const key=component(i);
    if(!group.has(key))group.set(key,Array.from({length:8},()=>({ids:[],spine:-1})));
    const k=Math.round((trend>0?uv.getY(i):1-uv.getY(i))*7),node=group.get(key)[k];
    node.ids.push(i);
    if(Math.abs(uv.getX(i)-.5)<.03)node.spine=i
  }
  const blades=Array.from(group.values());
  if(blades.length!==16*30||blades.some(b=>b.some(s=>s.spine<0)))throw Error('菖蒲中脊拓扑与资产不符');
  return {blades,position:p,normal:n,rest:p.clone(),normals:n.clone()}
}
function bend(rig,t,wind,wet){
  const {blades,position:p,normal:n,rest:r,normals:n0}=rig;
  for(const blade of blades){
    let prev=blade[0].spine;
    let x=r.getX(prev),y=r.getY(prev);
    const phase=1.67*x+.57*r.getZ(prev);
    for(let j=1;j<8;j++){
      const node=blade[j],i=node.spine;
      const u=j/7,lag=2.31*t-1.94*u+phase;
      const a=u*(wind*(.58+.23*sin(lag)) + (.047+wet*.026)*sin(lag+.44*sin(3.74*t+phase))+.028*sin(5.87*t-u+phase*.53));
      const c=cos(a),s=sin(a);
      const dx=r.getX(i)-r.getX(prev),dy=r.getY(i)-r.getY(prev);
      x+=dx*c+dy*s;y+=dy*c-dx*s;
      // Each segment rotates about the preceding vein point. No cumulative stretch.
      for(const id of node.ids){
        const a=r.getX(id)-r.getX(i),b=r.getY(id)-r.getY(i);
        p.setXYZ(id,x+c*a+s*b,y+c*b-s*a,r.getZ(id));
        const nx=n0.getX(id),ny=n0.getY(id);
        n.setXYZ(id,nx*c+ny*s,ny*c-nx*s,n0.getZ(id))
      }
      prev=i
    }
  }
  p.needsUpdate=n.needsUpdate=true
}
function tip(bucket,totalMm){
  // Demonstration instrument. One tip per 0.2 mm, with a brief smooth stroke.
  const count=totalMm/.2,phase=count-Math.floor(count);
  const t=Math.max(0,(phase-.945)/.055),angle=(1-2*(Math.floor(count)%2))*.254*(1-2*t*t*(3-2*t));
  const c=cos(angle),s=sin(angle);
  bucket.rotation.z=angle;
  bucket.position.set(.615*(1-c)+1.177*s,1.177*(1-c)-.615*s,0)
}
export function animateSurface(root,timeSeconds,knobs,accumulatedMm){
  let rig=rigs.get(root);
  if(!rig){
    const leaf=root.getObjectByName('IrisBlades'),bucket=root.getObjectByName('TipBucket');
    rig={...bindBlade(leaf.geometry),bucket,needle:root.getObjectByName('RainNeedle')};rigs.set(root,rig);
    leaf.frustumCulled=false
  }
  const wind=knobs.windAngleDeg*PI/180,rate=knobs.rainRateMmHr;
  if(rig.time!==timeSeconds||rig.wind!==wind||rig.rate!==rate){
    bend(rig,timeSeconds,wind,rate/220);
    rig.time=timeSeconds;rig.wind=wind;rig.rate=rate
  }
  if(rig.needle)rig.needle.position.x=.002*rate;
  tip(rig.bucket,accumulatedMm??timeSeconds*rate/3600);
  return rig.blades.length
}
