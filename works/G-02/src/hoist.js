import * as T from '../../../vendor/three/three.module.js';
import {Cut,v,xyz,mesh,replace,place,TAU} from './cutter.js';
// All local longitudinal distances are measured from the high hinge towards the low pier.
export function hoist(root,m){
 const group=new T.Group();group.name='Bascule';group.userData.label='单向吊桥 · 青铜配重';root.add(group);
 const lift=new T.Group();lift.name='LeafPivot';lift.userData.label='活动桥扇';group.add(lift);
 const deck=mesh(lift,'Boards','铆接桥板',m.bark),straps=mesh(lift,'Ties','铜箍',m.bronze);
 const frame=mesh(group,'Saddles','绞盘塔架',m.bronze),weights=mesh(group,'Weights','平衡重锤',m.bronze);
 const chain=mesh(group,'Chains','交错链环',m.bronze),drum=mesh(group,'WinchDrum','卷链筒与滑轮',m.bronze);
 let length=0,rise=0,pulley=0,slope=0,d=0,last=-1;
 const bearing=.065;
 function setup(L){
  const a=xyz(L.nodes[L.bridge.a]),b=xyz(L.nodes[L.bridge.b]),delta=a.sub(b);
  group.position.copy(b);group.rotation.y=Math.atan2(delta.x,delta.z);
  d=Math.hypot(delta.x,delta.z);
  group.position.addScaledVector(v(delta.x,0,delta.z).normalize(),.55);d-=.55;
  rise=-delta.y;slope=Math.atan2(rise,d-.48);length=Math.hypot(d-.48,rise);pulley=Math.max(2.18,Math.min(2.7,length*.8));
  lift.position.set(0,0,bearing);last=-1;
  const oak=new Cut(),ties=new Cut(),metal=new Cut(),ballast=new Cut(),wheel=new Cut();
  const boardCount=Math.ceil(length/.215);
  for(let i=0;i<boardCount;i++){
   const z=length*(i+.5)/boardCount;
   oak.tint(0xa79072,.77+.21*Math.cos(i*22)).block(0,-.064,z,1.15,.13,length/boardCount-.012,.012);
   if(i%2===0)for(const side of [-1,1]){
    ties.tint(0xf7d281).post(.461*side,z,[[.008,.035],[.024,.035],[.044,.02]],6)
   }
  }
  for(const side of [-1,1]){
   const x=side*.588;
   ties.tint(0xbc9461).block(.46*side,.002,length/2,.084,.027,length);
   ties.tint(0x998868).block(x,-.08,length/2,.108,.208,length,.013);
   ties.tint(0xe4c78b).block(x,.025,length/2,.12,.029,length,.005);
   for(const [y,r] of [[0,.085],[.35,.09],[.68,.06]])ties.tint(0xa58361).pipe(v(x,y,.68),v(x,y,length-.35),r*.5);
   for(let i=0;i<=4;i++){
    const z=.68+i*(length-1.03)/4;
    ties.tint(0x997956).post(x,z,[[0,.06],[.07,.06],[.09,.026],[.605,.026],[.648,.05],[.713,.048],[.78,.012]],8)
   }
   const bx=side*.765;
   metal.tint(0x918165).block(bx,.075,0,.29,.42,.76);
   metal.tint(0xcbb592).post(bx,0,[[.1,.132],[.26,.17],[.33,.135],[.43,.088],[pulley-.2,.081],[pulley-.15,.127],[pulley,.132]],10);
   metal.tint(0x998e62).pipe(v(bx,.11,-.13),v(bx,pulley,0),.053);
   for(let j=0;j<7;j++){
    const y=(j+1)*pulley/8;
    metal.tint(0xf0c985).post(bx,0,[[y,.101],[y+.047,.101]],9)
   }
   metal.tint(0xbfa06c).pipe(v(0,-.13,bearing),v(side*.92,-.13,bearing),.104);
   for(let j=0;j<8;j++){
    const a=j*TAU/8;
    wheel.tint(0xe2ba77).pipe(v(bx,0,0),v(bx,Math.sin(a)*.225,Math.cos(a)*.225),.023)
   }
   for(const dx of [-.052,.052])wheel.tint(0xc99d58).add(new T.TorusGeometry(.216,.036,5,20),bx+dx,0,0,1,1,1,0,Math.PI/2);
   wheel.tint(0xab8047).pipe(v(bx-.175,0,0),v(bx+.175,0,0),.069);
   ballast.tint(0x928065).post(bx,-.247,[[-.47,.121],[-.42,.166],[-.07,.166],[.035,.083],[.1,.052]],8);
   for(const y of [-.406,-.133])ballast.tint(0xd7ae73).post(bx,-.247,[[y,.174],[y+.044,.174]],8)
  }
  wheel.tint(0x846b4b).pipe(v(-.775),v(.775),.076);
  drum.position.y=pulley;
  for(const [o,batch] of [[deck,oak],[straps,ties],[frame,metal],[weights,ballast],[drum,wheel]])replace(o,batch.finish())
 }
 function onStep(open){
  if(open===last)return;last=open;
  const a=T.MathUtils.lerp(-1.088,slope,open);
  lift.rotation.x=a;
  const y=lift.position.y+Math.cos(a)*.66-(length-.35)*Math.sin(a),
   z=bearing+(length-.35)*Math.cos(a)+.66*Math.sin(a);
  const pull=Math.hypot(y-pulley,z-.21);
  drum.rotation.x=-pull/.216;weights.position.y=.49+pull*.36;
  const links=new Cut().tint(0xd2b074);
  function join(A,B){
   const n=Math.max(1,Math.round(A.distanceTo(B)/.095));
   const delta=B.clone().sub(A),q=new T.Quaternion().setFromUnitVectors(v(0,1),delta.clone().normalize());
   for(let j=0;j<n;j++){
    const p=A.clone().lerp(B,(j+.5)/n);
    links.at(new T.Matrix4().makeRotationFromQuaternion(q).setPosition(p));
    links.add(new T.TorusGeometry(.041,.011,4,8),0,0,0,.79,delta.length()/n/.067,.85,0,j%2*Math.PI*.5)
   }
  }
  for(const side of [-1,1]){
   join(v(side*.765,pulley,.216),v(side*.588,y,z));
   join(v(side*.765,pulley,-.216),v(side*.765,weights.position.y+.095,-.247))
  }
  replace(chain,links.finish())
 }
 return {group,setup,onStep,deck,weights,chain}
}
