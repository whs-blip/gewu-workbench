import * as T from '../../../vendor/three/three.module.js';
import {Cut,v,xyz,mesh,replace,place,rand,TAU} from './cutter.js';
import {gateGeo} from './sight.js';
export async function quarry(){
 const loader=new T.TextureLoader();
 const out={};
 for(const key of ['chalk','limestone','bronze','bark']){
  const [map,normalMap,roughnessMap]=await Promise.all(['color','normal','surface'].map(async role=>{
   const tex=await loader.loadAsync(new URL('../assets/textures/'+key+'-'+role+'.webp',import.meta.url).href);
   tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=2;return tex
  }));
  map.colorSpace=T.SRGBColorSpace;
  const metal=key==='bronze';
  const m=new T.MeshStandardMaterial({map,normalMap,roughnessMap,vertexColors:true,side:T.DoubleSide,metalness:metal?.76:0,roughness:metal?.59:.93});
  m.normalScale.setScalar(.53);out[key]=m
 }
 return out
}
function pier(s,x,z,y,w){
 if(y<.45)return;
 const r=w*.185;
 s.tint(0xaba08a).block(x,.092,z,r*3.2,.184,r*3.2,.024);
 const head=y-.05;
 s.tint(0xd1c7b8).post(x,z,[[.12,r*1.21],[.27,r*1.32],[.316,r*1.32],[.35,r],[head-.33,r*.825],[head-.21,r*1.20],[head-.12,r*1.33],[head,r*1.32]],9);
 s.tint(0xc4bba7).block(x,head,z,r*3.2,.14,r*3.2);
 const rows=Math.floor(head/.47);
 for(let i=1;i<rows;i++)s.tint(0xae9e84).post(x,z,[[i*.47,.19*w],[i*.47+.02,.19*w]],10)
}
export function stairs(L){
 const stone=new Cut(),bands=new Cut(),repair=new Cut(),random=rand(L.seed);
 const linked=id=>L.edges.filter(e=>!e.bridge&&[e.a,e.b].includes(id)).map(e=>L.nodes[e.a===id?e.b:e.a]);
 const plan=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
 const half=L.nodes.map(p=>Math.min(.455,...linked(p.id).map(q=>plan(p,q)*.33)));
 const inside=(p,q)=>Math.abs(p.x-q.x)<.58&&Math.abs(p.z-q.z)<.58;
 function shade(c){return c.tint(0xe5ddc7,.79+random()*.29)}
 for(const p of L.nodes){
  const s=p.repair?repair:stone;
  const neighbors=linked(p.id),h=half[p.id],cross=neighbors.length!==2||neighbors.some((n,i)=>n.x!==neighbors[1-i].x&&n.z!==neighbors[1-i].z);
  const dx=cross?.688:Math.abs(neighbors[0].x-p.x)>.5?h:.685;
  const dz=cross?.688:Math.abs(neighbors[0].z-p.z)>.5?h:.685;
  if(p.y>=.04&&p.id!==L.goal){
   shade(s).block(p.x,p.y-.092,p.z,dx*2,.184,dz*2);
   s.tint(p.repair?0xb19d6f:0xbfb7a7).block(p.x,p.y-.215,p.z,dx*1.94,.11,dz*1.94,.017);
   s.tint(0xc5b89d).block(p.x,p.y-.324,p.z,dx*1.86,.116,dz*1.86);
   const below=L.nodes.some(n=>n.y<p.y-.1&&inside(n,p));
   if(!below&&p.y>.97&&(cross||p.id%4===2)){
    const sign=p.x<0?-1:1;
    pier(bands,p.x+.19*sign,p.z,p.y-.425,Math.min(1.13,dx*2));
    bands.tint(0xa99c89).block(p.x,p.y-.44,p.z,dx*1.75,.14,dz*1.7)
   }
  }
  if(p.y<.04){
   shade(stone).block(p.x,.014,p.z,dx*2,.038,dz*2,.007)
  }
  if(cross&&p.id!==L.goal&&p.y>.5&&!L.arches.some(a=>inside(a,p))){
   const x=p.x+(Math.sign(p.x)||1)*.53,z=p.z+(Math.sign(p.z)||1)*.53;
   bands.tint(0xc9b895).post(x,z,[[p.y-.02,.14],[p.y+.07,.13],[p.y+.125,.095],[p.y+.51,.075],[p.y+.58,.115],[p.y+.66,.1],[p.y+.75,.028]],8)
  }
 }
 for(const e of L.edges){
  if(e.bridge)continue;
  let a=L.nodes[e.a],b=L.nodes[e.b];
  if(a.y>b.y)[a,b]=[b,a];
  const d=plan(a,b),h=b.y-a.y;
  const start=half[a.id],span=d-start-half[b.id];
  if(!e.pass||span<.01)continue;
  const t=Math.atan2(b.x-a.x,b.z-a.z),frame=place(a.x,a.y,a.z,t);
  const s=a.repair||b.repair?repair:stone;
  s.at(frame);bands.at(frame);
  const steps=Math.max(1,Math.ceil(h/.194)),run=span/steps,rise=h/steps;
  for(let j=0;j<steps;j++){
   const y=(j+1)*rise,z=start+(j+.5)*run,thick=.315+rise;
   shade(s).block(0,y-thick*.5-.005,z,1.315,thick,run+.014,.009);
   shade(s).block(0,y-.046,z-.014,1.385,.095,run+.031,.011);
   if(j%3===0&&picket(a,b))for(const sign of [-1,1]){
    bands.tint(0xbbac94).block(.625*sign,y+.064,z,.112,.153,run+.011,.01)
   }
  }
  if(span>.38&&h>.16){
   for(const x of [-.49,.49]){
    const m=frame.clone().multiply(place(x,h/2-.342,d*.5,0,0,-Math.atan2(h,span)));
    bands.at(m).tint(0xb0a798).block(0,0,0,.165,.169,Math.hypot(h,span)+.3)
   }
  }
  s.at();bands.at()
 }
 return {stairs:stone.finish(),base:bands.finish(),patch:repair.finish(),gates:gateGeo(L.arches)}
}
function picket(a,b){return Math.abs(a.x)>2.1||Math.abs(b.z)>2.1}
export function gallery(group,m){
 const steps=mesh(group,'Landings','悬挑步道与踏步',m.chalk),piers=mesh(group,'Corbels','托石与承重石柱',m.limestone);
 const portals=mesh(group,'Portals','拱门与神龛洞口',m.chalk),patch=mesh(group,'RepairFlight','修复阶梯',m.chalk);
 const holes=[steps,piers,portals,patch];
 return {holes,steps,portals,patch,make(L){
  const g=stairs(L);
  replace(steps,g.stairs);replace(piers,g.base);replace(patch,g.patch);replace(portals,g.gates);
  patch.visible=g.patch.attributes.position.count>0
 }}
}
