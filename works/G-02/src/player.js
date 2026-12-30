import * as T from 'three';
import {Cut,v,mesh,TAU} from './cutter.js';
// The walking marker is articulated at the shoulder, hip and neck.
export function wayfarer(parent){
 const root=new T.Group();root.name='Explorer';root.userData.label='探索者 · 眼高 1.60 m';parent.add(root);
 const cloth=new T.MeshStandardMaterial({vertexColors:true,roughness:.94,side:T.DoubleSide});
 const body=new Cut(),slate=0x25262a,iron=0x514439;
 body.tint(0x363234).post(0,0,[[.545,.231],[.88,.174],[.96,.155],[1.22,.219],[1.34,.195],[1.395,.102]],16);
 body.tint(iron).post(0,0,[[.915,.201],[.992,.19]],12);
 body.tint(0xa69666).block(0,.948,.184,.109,.059,.025,.006);
 for(const side of [-1,1]){
  body.tint(iron).pipe(v(.16*side,1.29,.111),v(-.1*side,.98,.16),.026);
  body.tint(0x534e41).add(new T.SphereGeometry(.1,8,6),side*.188,.902,.038,.71,1.12,1)
 }
 body.tint(0x191e22).add(new T.SphereGeometry(1,16,10),0,1.546,.046,.13,.17,.135);
 // Folded hood and hem, open on the forward side.
 const rings=[[1.232,.257,.042],[1.335,.231,.005],[1.454,.162,-.016],[1.63,.185,-.005],[1.73,.113,-.024],[1.806,.004,-.122]]
   .map(([y,r,z],j)=>Array.from({length:19},(_,i)=>{
    const phi=(i/18-.5)*(j<2||j>3?TAU:4.56);
    return v(Math.sin(phi)*r,y,-Math.cos(phi)*r*1.23+z)
   }));
 for(let i=1;i<rings.length;i++)for(let j=1;j<19;j++){
  const a=rings[i-1],b=rings[i];
  body.tint(j%5?0x433e37:0x373330).facet([a[j-1],b[j-1],b[j],a[j]])
 }
 body.tint(0x987346).post(0,0,[[1.324,.25],[1.379,.225]],16);
 body.tint(0xb39a60).add(new T.OctahedronGeometry(.055),0,1.316,.244);
 for(let i=0;i<22;i++){
  const pt=(u,t)=>{const a=(u/22-.5)*3.68,r=.215+.16*t+.025*Math.cos(11*a);
   return v(Math.sin(a)*r,1.316-t*(.98+.057*Math.cos(a*6)),-Math.cos(a)*r-t*.13)};
  body.tint(i%2?0x372e2a:0x47403a).facet([pt(i,0),pt(i+1,0),pt(i+1,1),pt(i,1)])
 }
 const chest=mesh(root,'Cowl','兜帽、束腰与披肩',cloth,body.finish());
 const joints=[];
 for(const side of [-1,1])for(const arm of [false,true]){
  const cut=new Cut(),r=arm?.073:.089,l=arm?.545:.751;
  cut.tint(slate).post(0,0,[[-l,r*.67],[-l*.72,r],[-l*.47,r*.89],[-l*.31,r*1.09],[0,r*1.18]],10);
  if(!arm){
   cut.tint(iron).post(0,0,[[-.765,r*.85],[-.544,r*.91],[-.51,r*1.11],[-.46,r]],9);
   cut.tint(0x272426).block(0,-.756,.04,.153,.111,.265,.035)
  }else cut.tint(0x654936).add(new T.SphereGeometry(.067,8,6),0,-.562,.03,.8,1.16,.81);
  const limb=mesh(root,(arm?'Arm':'Foot')+(side===1?'R':'L'),arm?'前臂与手套':'步靴与腿',cloth,cut.finish());
  limb.position.set(side*(arm?.228:.105),arm?1.304:.814,0);joints.push({limb,arm,side})
 }
 return {root,update(s){
  root.position.set(s.x,s.y+.009,s.z);root.rotation.y=s.yaw;
  const phase=s.walking?Math.sin(s.tick*.119):0;
  chest.rotation.x=(s.walking?.05:0)+.005*Math.sin(s.tick*.022);
  for(const {limb,arm,side} of joints)limb.rotation.x=side*(arm?-.335:.41)*phase+(arm?-.079:0)
 }}
}
