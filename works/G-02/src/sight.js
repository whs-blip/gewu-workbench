import * as T from '../../../vendor/three/three.module.js';
import {Cut,place,v,xyz} from './cutter.js';
export const altar={x:-2.7,y:8,z:-2.7};
export const goalLight=v(altar.x,altar.y+2.35,altar.z);
export const niche={x:-2.7,y:8,z:-2.01,yaw:0};
// A through opening. Voussoirs, abacus and jambs are solid triangles, including their intrados.
export function gate(g,stone,royal=false){
 const w=royal?.58:.62, rise=royal?1.98:1.84, cap=w*.20;
 stone.at(place(g.x,g.y,g.z,g.yaw));
 for(const sign of [-1,1]){
  const x=(w+.015)*sign;
  for(const [y,d,h] of [[.064,.338,.128],[.16,.274,.068],[rise-.085,.27,.10],[rise-.016,.33,.062]]){
   stone.tint(0xd1c6ac).block(x,y,0,d,h,d+.1)
  }
  stone.tint(0xc5bba6).post(x,0,[[.17,.13],[.225,.13],[.29,.102],[rise-.24,.091],[rise-.18,.133],[rise-.122,.14]],10);
  for(const z of [-.115,.115])stone.tint(0xe9dcbd).post(x,z,[[.21,.058],[.27,.042],[rise-.21,.041],[rise-.135,.063]],7)
 }
 const n=15;
 for(let i=0;i<n;i++){
  const key=i===7;
  const arc=(u,outer,z)=>{
   const a=Math.PI*u/n,r=w-.1+(outer?cap+.12+(key?.066:0):0);
   return v(Math.cos(a)*r,rise+Math.sin(a)*r*1.27,z)
  };
  const slice=z=>[arc(i+.015,false,z),arc(i+.015,true,z),arc(i+.985,true,z),arc(i+.985,false,z)];
  const d=key?.255:.195;
  stone.tint(key?0xf8eac6:i%3===0?0xb0a38b:0xd7cab2).loft([slice(-d),slice(d)])
 }
 for(let l=0;l<2;l++){
  const y=rise+.99+l*.12;
  stone.tint(0xc2b398).block(0,y,0,1.67+l*.12,.126,.44+l*.08,.023)
 }
 for(const sign of [-1,1]){
  for(let i=0;i<3;i++)stone.tint(0xb3a894).block(sign*(.60-i*.02),rise+.34+i*.222,0,[.235,.29,.39][i],.218,.295,.009)
 }
 if(royal)for(const x of [-.59,0,.59])stone.tint(0xe6d3ac).post(x,0,[[rise+1.15,.09],[rise+1.29,.12],[rise+1.33,.073],[rise+(x?1.64:1.85),.009]],8);
 stone.at()
}
export function gateGeo(arches){
 const c=new Cut();gate(niche,c,true);
 for(const g of arches)gate(g,c);
 return c.finish()
}
export function trace(eye,target,obstacles){
 const offset=target.clone().sub(eye),length=offset.length();
 const ray=new T.Raycaster(eye,offset.normalize(),.002,length-.003);
 const hit=ray.intersectObjects(obstacles,false)[0];
 return {eye,target,visible:!hit,point:hit?.point??target,blocker:hit?.object.name??null,distance:hit?.distance??length}
}
export function probes(blockers){
 const eye=(x,z)=>v(x,altar.y+1.6,z);
 const straight=trace(eye(-2.7,-1.65),goalLight,blockers);
 const behind=trace(eye(-2.7+.595*1.05/.69,-1.65),goalLight,blockers);
 if(!straight.visible||behind.visible)throw Error('P5 龛门洞心或柱后遮挡异常');
 return {clear:straight.visible,behind:behind.visible,blocker:behind.blocker,hit:behind.point.toArray(),clearEye:straight.eye.toArray(),hiddenEye:behind.eye.toArray(),target:goalLight.toArray()}
}
export function testSight(){
 const m=new T.Mesh(gateGeo([]),new T.MeshBasicMaterial({side:T.DoubleSide}));m.name='Portals';
 try{return probes([m])}finally{m.geometry.dispose();m.material.dispose()}
}
export function sightMeter(){
 let signature='',summary;
 return function(L,s,obstacles){
  const key=L.key+'|'+L.path.join('/')+'|'+obstacles.map(o=>o.id+':'+o.geometry.id+','+o.matrixWorld.elements.join(',')).join('_');
  if(key!==signature){
   const stations=L.path.map(i=>trace(xyz(L.nodes[i]).add(v(0,1.6)),goalLight,obstacles));
   const seen=stations.filter(a=>a.visible).length,total=stations.length;
   summary={seen,total,ratio:total>0?seen/total:null,stations};signature=key
  }
  const eye=xyz(s).add(v(0,1.6));
  const rays=[goalLight,...L.arches.map(a=>xyz(a).add(v(0,1.61)))].map(p=>trace(eye,p,obstacles));
  return {...summary,rays,visible:rays[0].visible,first:rays[0].blocker}
 }
}
