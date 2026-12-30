import * as T from '../../../vendor/three/three.module.js';
import {mesh,Cut,v,place,TAU} from './cutter.js';
import {goalLight} from './sight.js';
export function relic(root,m){
 const socket=new Cut(),gold=new Cut(),ember=new Cut();
 socket.at(place(-2.7,8,-2.7));
 socket.tint(0xada38b).post(0,0,[[.005,.71],[.042,.71],[.049,.66],[.062,.65]],24);
 for(const a of [.43,.495,.64])socket.tint(0x756341).add(new T.TorusGeometry(a,.012,5,40),0,.067,0,1,1,1,Math.PI/2);
 for(let i=0;i<24;i++){
  const a=i*TAU/24;
  socket.tint(0x958265).pipe(v(Math.sin(a)*.51,.064,Math.cos(a)*.51),v(Math.sin(a)*.62,.064,Math.cos(a)*.62),.012)
 }
 mesh(root,'Sanctum','神龛 · 祭坛踏盘',m.chalk,socket.finish());
 const stand=new T.Group();stand.name='Reliquary';stand.userData.label='顶层悬灯';stand.position.copy(goalLight);stand.rotation.y=.34;root.add(stand);
 for(let i=0;i<12;i++){
  const a=i*TAU/12;
  const r=.535+(i===9?.012:i%3===0?.21:.057);
  gold.tint(0xf6cf8d).pipe(v(.39*Math.cos(a),.39*Math.sin(a)),v(r*Math.cos(a),r*Math.sin(a)),.047,.003);
  gold.tint(0xffdc9f).add(new T.IcosahedronGeometry(.036,0),.386*Math.cos(a),.386*Math.sin(a),.022)
 }
 for(const r of [.325,.363,.398])gold.tint(0xf6ce80).add(new T.TorusGeometry(r,.014,6,44),0,0,0);
 for(const y of [-.34,.34])gold.tint(0xa48352).pipe(v(0,y),v(0,Math.sign(y)*.512),.045,.02);
 gold.tint(0xc99946).pipe(v(0,.51),v(0,0.776),.016,.016);
 gold.tint(0xb18b4a).pipe(v(0,0.776),v(0,0.776,.73),.045,.045);
 mesh(stand,'Crown','放射錾纹与悬臂',m.bronze,gold.finish());
 ember.tint(0xffdf8b).add(new T.OctahedronGeometry(1),0,0,0,.155,.421,.155,0,.4);
 ember.add(new T.TorusGeometry(.246,.013,6,40),0,0,0);
 const fire=new T.MeshStandardMaterial({color:0xffc757,emissive:0xffa143,emissiveIntensity:6});
 const core=mesh(stand,'Beacon','2600 K · 龛灯',fire,ember.finish());core.castShadow=false;
 return {fire,stand,core}
}
