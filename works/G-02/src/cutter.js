// Each batch retains the same mesh identity across level changes.
import * as T from '../../../vendor/three/three.module.js';
export const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), xyz=p=>v(p.x,p.y,p.z);
export const TAU=2*Math.PI;
export function rand(seed){return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)}
export function place(x,y,z,yaw=0,roll=0,pitch=0){
 return new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,roll,'YXZ')).setPosition(x,y,z)
}
export function mesh(group,id,title,mat,g=new T.BufferGeometry()){
 const o=new T.Mesh(g,mat);
 o.name=id;o.userData.label=title;
 o.castShadow=o.receiveShadow=true;group.add(o);return o
}
export function replace(o,g){const old=o.geometry;o.geometry=g;old.dispose()}
export class Cut{
 constructor(){this.p=[];this.uv=[];this.n=[];this.rgb=[];this.index=[];this.frame=new T.Matrix4();this.dye=new T.Color()}
 tint(c,amount=1){this.dye.set(c).multiplyScalar(amount);return this}
 at(m=new T.Matrix4()){this.frame=m;return this}
 facet(arr,shade=1){
  const pts=arr.map(a=>a.clone().applyMatrix4(this.frame));
  const norm=v().crossVectors(v().subVectors(pts[1],pts[0]),v().subVectors(pts[2],pts[0])).normalize();
  const {x,y,z}=norm,ax=Math.abs(x),ay=Math.abs(y),az=Math.abs(z),base=this.p.length/3;
  for(const p of pts){
   this.p.push(...p);this.n.push(x,y,z);
   this.uv.push((ax>az?p.z:p.x)*.64,(ay>Math.max(ax,az)?p.z:p.y)*.64);
   this.rgb.push(this.dye.r*shade,this.dye.g*shade,this.dye.b*shade)
  }
  for(let j=2;j<pts.length;j++)this.index.push(base,base+j-1,base+j)
 }
 // Two matching contours in a right handed frame.
 loft(rings,cap=true){
  const m=rings[0].length;
  if(cap)this.facet([...rings[0]].reverse(),.79);
  for(let j=1;j<rings.length;j++){
   const a=rings[j-1],b=rings[j];
   for(let i=0;i<m;i++){const q=(i+1)%m;this.facet([a[i],a[q],b[q],b[i]],j===1?.78:1)}
  }
  if(cap)this.facet(rings.at(-1))
 }
 block(x,y,z,w,h,d,r=.014){
  r=Math.min(r,w*.2,h*.23,d*.2);
  const ring=(dy,k)=>{
   const a=w/2-k,b=d/2-k,t=Math.max(.0001,r*1.45-k*.45);
   return [[-a+t,b],[a-t,b],[a,b-t],[a,-b+t],[a-t,-b],[-a+t,-b],[-a,-b+t],[-a,b-t]].map(([i,j])=>v(x+i,y+dy,z+j))
  };
  this.loft([ring(-h/2,r),ring(-h/2+r,0),ring(h/2-r,0),ring(h/2,r)])
 }
 post(x,z,profile,sides=12){
  this.loft(profile.map(([y,r])=>Array.from({length:sides},(_,j)=>{
   const a=(j+.5)*TAU/sides;return v(x+r*Math.cos(a),y,z-r*Math.sin(a))
  })))
 }
 add(g,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0){
  const m=this.frame.clone().multiply(place(x,y,z,ry,rz,rx)).scale(v(sx,sy,sz)),nm=new T.Matrix3().getNormalMatrix(m);
  const {position,normal,uv}=g.attributes,n=this.p.length/3;
  for(let j=0;j<position.count;j++){
   this.p.push(...v().fromBufferAttribute(position,j).applyMatrix4(m));
   this.n.push(...v().fromBufferAttribute(normal,j).applyNormalMatrix(nm));
   this.uv.push(uv.getX(j),uv.getY(j));this.rgb.push(...this.dye)
  }
  const ind=g.index;
  for(let j=0;j<(ind?.count??position.count);j++)this.index.push(n+(ind?ind.getX(j):j));
  g.dispose()
 }
 pipe(a,b,r,t=r,s=8){
  const old=this.frame,d=b.clone().sub(a),m=new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(v(0,1),d.clone().normalize()));
  this.frame=old.clone().multiply(m.setPosition(a));this.post(0,0,[[0,r],[d.length(),t]],s);this.frame=old
 }
 finish(){
  const geo=new T.BufferGeometry();
  for(const [id,data,size] of [['position',this.p,3],['normal',this.n,3],['uv',this.uv,2],['color',this.rgb,3]])geo.setAttribute(id,new T.Float32BufferAttribute(data,size));
  geo.setIndex(this.index);
  if(this.p.length)geo.computeBoundingSphere();
  return geo
 }
}
