import * as T from 'three';
export const roof={left:-3.15,right:3.35,back:-5.80,front:-2.15,height:2.91};
export const limit=6000;
const fract=x=>x-Math.floor(x);
export function intersects(x,z,box=roof){
  return x>=box.left && x<=box.right && z>=box.back && z<=box.front
}
// Parameterize each ray by the point at which it meets the roof plane. An
// intercepted ray ends above that plane even when a frame skips over the roof.
export function trace(i,t,slope,out,box=roof){
  const z=12.2*(fract(.83+Math.sin(i*1.9123)*4171.37)-.5);
  const x0=12.6*(fract(.31+i*.61803398875)-.5);
  const speed=6.7+1.6*fract(i*.235711);
  const bottom=intersects(x0,z,box)?box.height:z<-.4&&x0<3.73?.08:0;
  const range=6.1-bottom;
  const y=bottom+range*fract(i*.754877666+Math.sin(i*74)*102.133-t*speed/range);
  const h=Math.min(6.1,y+.086+.165*fract(i*.437));
  out[0]=x0+(box.height-y)*slope;out[1]=y;out[2]=z;
  out[3]=x0+(box.height-h)*slope;out[4]=h;out[5]=z;
  if(Math.abs(out[0])>6.30||Math.abs(out[3])>6.30){
    // Re-enter at the opposite horizontal margin without bridging both sides.
    const dx=out[3]-out[0],max=6.29-Math.abs(dx);
    const offset=Math.sign(out[0])*(max-.2*fract(i*.8));
    out[0]=offset;out[3]=offset+dx;
  }
  return out
}
export function rainField(host){
 const geometry=new T.BufferGeometry(),vertices=new Float32Array(limit*6),colors=new Float32Array(limit*6);
 const pos=new T.BufferAttribute(vertices,3).setUsage(T.DynamicDrawUsage);
 for(let i=0;i<limit;i++){
   const a=.55+.45*fract(.217*i);
   colors.set([.65*a,.88*a,a,.03*a,.09*a,.13*a],6*i);
 }
 geometry.setAttribute('position',pos);geometry.setAttribute('color',new T.BufferAttribute(colors,3));
 const mat=new T.LineBasicMaterial({transparent:true,opacity:.32,depthWrite:false,vertexColors:true,toneMapped:false});
 const lines=new T.LineSegments(geometry,mat);lines.name='RainPool';lines.frustumCulled=false;lines.renderOrder=7;
 const drift=new T.Group();drift.name='Unpooled';host.add(lines,drift);
 const sample=new Float32Array(6);
 const meter={active:0,capacity:limit,used:0,reused:0,updates:0,allocated:0,retired:0,unpooled:0,bytes:0};
 let previous='',generation=-1,previousTick=-1;
 const baseBytes=vertices.byteLength+colors.byteLength;
 function release(){
   for(const stream of drift.children){stream.geometry.dispose();meter.retired++}
   drift.clear();generation=-1;meter.unpooled=0
 }
 function update(s,k,show,box){
   const t=s.tick/120,slope=Math.tan(k.windAngleDeg*Math.PI/180);
   const n=Math.min(k.poolCap,Math.round(limit*k.rainRateMmHr/220));
   const waste=s.stage===3;
   lines.visible=!waste&&show;drift.visible=waste&&show;
   if(!waste&&drift.children.length)release();
   const signature=[s.tick,n,+waste,k.windAngleDeg,box.height,box.left,box.right,box.front,box.back].join();
   if(signature===previous)return;
   previous=signature;meter.active=n;
   if(waste){
    // Deliberately churn one real geometry for every stream. Retire each batch
    // before allocating its successor. This experiment has a bounded lifetime.
    const gen=Math.floor(s.tick/24);
    if(generation!==gen||n!==drift.children.length){
     release();generation=gen;
     for(let i=0;i<n;i++){
       const g=new T.BufferGeometry();
       g.setAttribute('position',new T.BufferAttribute(new Float32Array(6),3).setUsage(T.DynamicDrawUsage));
       g.setAttribute('color',new T.BufferAttribute(colors.slice(i*6,i*6+6),3));
       const drop=new T.LineSegments(g,mat);drop.frustumCulled=false;drop.renderOrder=7;drift.add(drop);meter.allocated++
     }
    }
    for(let i=0;i<n;i++){
     const v=drift.children[i].geometry.attributes.position;
     trace(i,t,slope,v.array,box);v.needsUpdate=true
    }
    meter.unpooled=drift.children.length
   }else{
    for(let i=0;i<n;i++)vertices.set(trace(i,t,slope,sample,box),6*i);
    pos.clearUpdateRanges();pos.addUpdateRange(0,n*6);pos.needsUpdate=true;
    geometry.setDrawRange(0,n*2);
    if(s.tick!==previousTick){meter.reused+=Math.min(n,meter.used);meter.used=Math.max(n,meter.used);meter.updates++}
   }
   previousTick=s.tick;
   meter.bytes=baseBytes+meter.unpooled*12*Float32Array.BYTES_PER_ELEMENT
 }
 return {meter,update,release}
}
