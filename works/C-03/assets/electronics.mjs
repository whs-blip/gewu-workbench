import * as T from 'three'
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
const pi=Math.PI,V=(...p)=>new T.Vector3(...p)
export const pcbSize=[106,84],pins=[['5V','G','3V3',4,3,2,1,0],[5,6,7,8,9,10,20,21]]
// USB faces the top. The two rails have 2.54 mm pitch.
export const loc=(side,i)=>[-21.27+side*15.24,14.7,-25.89+i*2.54]
export const wiring=[
 [0,loc(1,1),[-39,14,-14],17,'SDA'],[0,loc(1,2),[-43,14,-14],19,'SCL'],
 [0,loc(0,2),[-40,10,5],16,'3V3'],[0,loc(0,3),[-19,10,12],14,'LED'],
 [0,loc(1,0),[17,9,-26],14,'PWM'],[1,[45,9,9],[44,9,-24],13,'5V'],
 [2,[41,9,9],[40,9,-24],10,'GND'],[2,loc(0,1),[-44,10,5],21,'GND'],
 [1,[27,9,28],[45,9,9],9,'VIN'],[2,[31,9,28],[41,9,9],10,'GND'],
 [1,[34,9,9],[9,9,11],11,'PTC'],[1,[9,9,11],[-16,10,12],18,'LAMP'],
 [0,[-40,10,5],[-43,14,-23],11,'VCC'],[2,[-44,10,5],[-39,14,-23],14,'GND'],
 [0,[-32,10,5],[-40,9,26],13,'A6'],[2,[-28,10,5],[-35,9,26],10,'GND']]
// Curve between upright sockets. A catenary bows under gravity between two strain reliefs.
export function cable([type,a,b,h]){
 let A=V(...a),B=V(...b),d=A.distanceTo(B),u=V(0,h,0),p=A.clone().lerp(B,.15).add(u),q=B.clone().lerp(A,.15).add(u)
 let points=[A,A.clone().addScaledVector(u,.58),p]
 const c=Math.max(d*.57,8),span=.7*d
 for(let i=1;i<12;i++){let t=i/12,x=(t-.5)*span
 points.push(p.clone().lerp(q,t).add(V(0,c*(Math.cosh(x/c)-Math.cosh(.5*span/c)),0)))}
 return new T.CatmullRomCurve3([...points,q,B.clone().addScaledVector(u,.58),B])
}
export function electronics(){
 let all={},part='pcb'
 const put=(m,g)=>{(all[part+'_'+m]??=[]).push(g);return g}
 const box=(m,x,y,z,w,h,d,r=0)=>put(m,(r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d)).translate(x,y,z))
 const cyl=(m,x,y,z,r,h,n=24)=>put(m,new T.CylinderGeometry(r,r,h,n).translate(x,y,z))
 const wire=(m,pts,r=.15)=>put(m,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>V(...a))),20,r,6,false))
 const hoop=(m,x,y,z,r,t)=>put(m,new T.TorusGeometry(r,t,7,36).rotateX(-pi/2).translate(x,y,z))
 const screw=(x,y,z,r=1.66)=>{cyl('brass',x,y,z,r,1.2);hoop('silver',x,y+.46,z,r*.94,.12);box('dark',x,y+.61,z,r*1.43,.08,.29);box('dark',x,y+.61,z,.28,.08,r*1.43)}
 // fibre board, plated holes, exposed test pads, mounting posts
 box('pcb',0,3.8,0,106,1.6,84,.69)
 for(let x of [-49,49])for(let z of [-38,38]){cyl('brass',x,1.7,z,2.4,3);hoop('ivory',x,4.64,z,2.81,.13);screw(x,5.1,z,2.14)}
 for(let j=0;j<13;j++){
 let y=4.64,z=-36+j*1.26
 wire(j%4?'trace':'brass',[[-48,y,z],[-26,y,z],[-8,y,z+3],[4+j*.7,y,z+3],[12+j*.7,y,z+12],[42,y,z+12]],.095)
 wire('trace',[[45,y,5+j*2.36],[33,y,5+j*2.36],[23,y,14+j*1.95],[-12,y,14+j*1.95],[-27,y,9+j*2.2],[-47,y,9+j*2.2]],.126)}
 for(let i=0;i<26;i++)for(let z of [-39.35,39.35]){
 let x=-39.5+3.18*i;cyl('gold',x,4.69,z,.72,.16,12);cyl('dark',x,4.81,z,.35,.14,10)}
 for(let [x,z]of [[-28,8],[23,3],[19,14],[28,-33],[38,-31],[-16,33],[-40,-33]]){
 for(let i=0;i<4;i++){let a=x+i*2.28;box('silver',a,5.04,z,1.05,.72,2.43);box(i===1?'dark':'ochre',a,5.25,z,1.15,.77,1.52)}}
 // raised breadboard bays with separate power rails
 part='plate'
 for(let z of [-23.35,-10.65]){
 box('porcelain',-20,7.11,z,57,5,12.63,.57)
 for(let j=0;j<5;j++)for(let i=0;i<22;i++){let x=-46.67+i*2.54,f=z-5.08+j*2.54
 box('socket',x,9.61,f,1.16,.04,1.16);box('brass',x,9.65,f,.46,.05,.46)}}
 for(let [z,m]of [[4.96,'jade'],[10.94,'red']]){
 box('porcelain',-20,7.11,z,57,5,5.55,.42)
 box(m,-20,9.66,z-1.68,54,.11,.46)
 for(let i=0;i<22;i++)box('socket',-46.67+i*2.54,9.62,z+.34,1.18,.1,1.18)}
 // SuperMini
 part='cpu'
 let x=-13.65,z=-17
 box('dark',x,12.31,z,18,1.48,22.52,.35)
 for(let side of [0,1]){let [u]=loc(side,0);box('socket',u,10.44,z,2.22,1.95,20,.14)
 for(let i=0;i<8;i++){let [,y,t]=loc(side,i);cyl('gold',u,12.98,t,.93,.32,16);box('brass',u,12,t,.52,7,.52);box('silver',u,15.51,t,.51,.13,.51)}}
 box('silver',x,14.62,-26.71,8.86,3.19,7.3,.43);box('onyx',x,14.7,-30.4,7.77,2.18,.25,.1)
 box('brass',x,14.65,-30.58,5.6,.31,.26)
 for(let u of [-5.51,5.51]){
 box('silver',x+u,13.73,-26,2.2,1.4,3.08,.21);cyl('ochre',x+u,14.73,-26,.83,.72)}
 box('dark',x,13.92,-18,5.3,1.66,5.3,.19);box('socket',x,14.78,-18,4.95,.15,4.95)
 box('silver',x+2,13.68,-12.61,3,.98,2.4,.27);box('red',x,13.78,-7.86,6.3,1.32,2.1,.17)
 for(let i=0;i<7;i++)for(let u of [-4.3,4.3]){
 let y=-21+i*1.65;box('silver',x+u,13.27,y,2,.56,.74);box('ochre',x+u,13.50,y,1.2,.48,.84)}
 // ToF carrier. Nominal 4.4 × 2.4 × 1 mm optical module.
 part='tof'
 box('blue',-40,11.29,-18,14.5,1.56,20.6,.47)
 box('socket',-40,12.57,-18,4.4,1,2.4,.12)
 for(let i of [-1,1]){cyl('glass',-40+i*1.12,13.11,-18,.82,.2);hoop('silver',-40+i*1.12,13.18,-18,.79,.092)}
 for(let a of [-45,-35])for(let b of [-25.9,-10.2])screw(a,12.57,b,1.05)
 for(let j=0;j<5;j++)box('ivory',-45+j*2.5,12.35,-21.05,1.25,.54,.78)
 // Servo with an independent motor and gears behind its shell
 part='drive'
 box('dark',29,16.9,-16,22.8,24.5,12.2,.61)
 box('blue',29,11.9,-16,22.96,5.5,12.31,.38)
 box('dark',29,23.7,-16,32.3,2.2,12,.45)
 for(let a of [15.65,42.35]){cyl('socket',a,13.4,-16,1.56,18);screw(a,25.22,-16)}
 cyl('socket',24,30,-16,5.85,2.73);cyl('brass',24,31.7,-16,2.4,2.9)
 for(let a of [19.2,38.8])for(let b of [-20.58,-11.42])screw(a,29.28,b,.72)
 for(let y of [7,21,26])box('socket',29,y,-16,22.99,.6,12.36,.15)
 part='motor'
 cyl('silver',33,15,-16,4.48,17)
 for(let j=0;j<18;j++)hoop('copper',33,9+j*.67,-16,4.55,.23)
 for(let [a,b,r] of [[33,24,2.9],[28,25,2.24],[24,27,3.6]]){
 cyl('gold',a,b,-16,r,1.3);cyl('silver',a,b+1,-16,.88,2.2)
 for(let j=0;j<18;j++)box('brass',a+r*Math.cos(j*pi/9),b,-16+r*Math.sin(j*pi/9),.73,1.15,.72)}
 part='arm';box('ivory',24,33.3,-16,27.5,1.72,3.95,.8);cyl('ivory',24,33.11,-16,3.72,2.3)
 for(let j of [-5,-4,-3,-2,2,3,4,5])cyl('dark',24+j*2.35,34.21,-16,.54,.1)
 screw(24,34.68,-16,1.76)
 part='tank'
 for(let a of [14,19])cyl('silver',a,6.11,1,.48,3)
 cyl('blue',16.5,14.88,1,5.2,16);hoop('socket',16.5,7.78,1,5.07,.44)
 cyl('silver',16.5,22.9,1,4.74,.34);hoop('blue',16.5,22.93,1,4.98,.3)
 box('socket',16.5,23.12,1,7.42,.1,.22);box('socket',16.5,23.12,1,.22,.1,7.42)
 box('porcelain',11.32,15,1,.16,14.8,1.87)
 part='parts'
 for(let i=0;i<3;i++)box('silver',-25+i*2.55,7.77,21,.63,6.37,.62)
 box('socket',-22.45,14.44,21,9.83,9.4,3.5,.43)
 box('silver',-22.45,20.21,20.69,9.68,5,1.2,.22);cyl('onyx',-22.45,22.8,20.69,1,.43)
 for(let i=0;i<2;i++)cyl('silver',32+i*4.5,6.1,3,.36,3)
 box('ochre',34.25,11,3,9.4,9.51,2.7,1.2)
 for(let j=0;j<3;j++){
 let a=-12+j*6.8;box('ivory',a,5.7,24,5.05,1.91,5.05,.37);cyl('ochre',a,6.7,24,1.94,.48)}
 // protected pouch with terminal board, LRA teaching puck
 part='cell';box('silver',25.4,8.02,26,39.2,6.68,19,1.5)
 for(let u of [8.4,42.2])box('ochre',u,8.12,26,4.96,6.75,19.08,.8)
 box('pcb',25,12.08,31.6,29,1.52,5.74,.39)
 for(let a of [15,20,25,33,36])box('dark',a,13.21,31.6,3,.98,2.92)
 part='palm';cyl('silver',-39,7.5,26,7.5,5.1);cyl('dark',-39,10.17,26,6.4,.7);hoop('brass',-39,10.42,26,6.44,.36)
 let out={}
 for(let [id,gg]of Object.entries(all)){
 let g=mergeGeometries(gg.map(g=>(g.index?g.toNonIndexed():g).deleteAttribute('uv'))),p=g.attributes.position,uv=[]
 for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);uv.push((x+y*.26)/48,(z+y*.4)/42)}
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));out['kit'+id]=mergeVertices(g.translate(147,0,0),.0001)
 }
 return out
}
