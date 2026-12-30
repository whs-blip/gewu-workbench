import * as T from 'three';
import {Cut,mesh,replace,xyz,v} from './cutter.js';
const up=v(0,.18),green=0x58ffd0,gold=0xffba58,red=0xff4030;
function tubes(group,order){
 const m=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,fog:false,side:T.DoubleSide});
 m.forceSinglePass=true;
 const o=mesh(group,'Diagram'+order,'空间图层',m);
 o.castShadow=o.receiveShadow=false;o.renderOrder=order;o.frustumCulled=false;return o
}
function dash(c,a,b,w){
 const n=Math.max(1,Math.ceil(a.distanceTo(b)/.247));
 for(let i=0;i<n;i++)c.pipe(a.clone().lerp(b,i/n),a.clone().lerp(b,(i+.59)/n),w,w,5)
}
function dot(c,p,r){
 c.add(new T.IcosahedronGeometry(r,1),p.x,p.y,p.z)
}
function pathGeo(L){
 const c=new Cut(),on=(i)=>xyz(L.nodes[i]).add(up);
 for(const e of L.edges){
  if(e.bridge)continue;
  c.tint(e.pass?0x748fa4:red);dash(c,on(e.a),on(e.b),.012)
 }
 for(let j=1;j<L.path.length;j++)c.tint(green).pipe(on(L.path[j-1]),on(L.path[j]),.033);
 for(const p of L.nodes){
  const q=on(p.id),active=L.path.includes(p.id);
  c.tint(active?green:0x798797);dot(c,q,active?.096:.059);
  if(active)c.add(new T.TorusGeometry(.141,.016,5,16),q.x,q.y,q.z,1,1,1,Math.PI/2)
 }
 const a=on(L.bridge.a),b=on(L.bridge.b),vec=b.clone().sub(a).normalize();
 c.tint(gold);
 if(L.open)c.pipe(a,b,.03);else dash(c,a,b,.03);
 for(const t of [.48,.92]){
  const p=a.clone().lerp(b,t);
  c.pipe(p.clone().addScaledVector(vec,-.34),p,.145,.007,10)
 }
 if(!L.open){
  const p=a.clone().lerp(b,.66);
  c.block(p.x,p.y,p.z,.272,.251,.172);c.add(new T.TorusGeometry(.104,.035,6,14),p.x,p.y+.145,p.z)
 }
 return c.finish()
}
function ruptureGeo(L){
 const c=new Cut().tint(red);
 if(!L.pass){
  const A=xyz(L.nodes[L.blocked.a]),B=xyz(L.nodes[L.blocked.b]);
  for(const p of [A,B])for(let j=0;j<4;j++){
   const dx=j%2===0?1:-1,dz=j<2?1:-1;
   const t=p.clone().add(v(dx*.705,.04,dz*.705));
   c.pipe(t,t.clone().add(v(0,.59,0)),.031);
   for(const h of [0,.59])c.pipe(t.clone().add(v(0,h,0)),t.clone().add(v(j%3===0?0:-dx*1.41,h,j%3===0?-dz*1.41:0)),.029)
  }
  dash(c,A.add(up),B.add(up),.041)
 }
 return c.finish()
}
export function atlas(group){
 const lines=tubes(group,12),rays=tubes(group,14),fault=tubes(group,16);
 let sig='',previous='';
 return function(L,sight,xray){
  lines.visible=rays.visible=xray;fault.visible=!L.pass;
  if(sig!==L.key){
   replace(lines,pathGeo(L));replace(fault,ruptureGeo(L));
   sig=L.key;previous=''
  }
  if(!xray)return;
  const key=JSON.stringify(sight.rays.map(r=>[r.eye,r.point]));
  if(previous===key)return;previous=key;
  const c=new Cut();
  for(let i=sight.rays.length-1;i>=0;i--){
   const r=sight.rays[i],w=i?.012:.033;
   if(!r.visible){
    c.tint(i?0xcba972:gold);dash(c,r.eye,r.point,w);
    c.tint(i?0x9c825d:0xd89739);dash(c,r.point,r.target,w*.64);
    c.tint(i?0xfabb79:0xff892d);dot(c,r.point,i?.059:.108)
   }else c.tint(i?0x91c6b9:0x7effac).pipe(r.eye,r.target,w);
   if(!i){
    c.tint(0xffdf84);dot(c,r.target,.187);
    c.tint(0xffffff);dot(c,r.eye,.121)
   }
  }
  replace(rays,c.finish())
 }
}
