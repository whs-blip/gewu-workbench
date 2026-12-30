import * as T from 'three'
import {wiring,cable,loc,pins} from './assets/electronics.mjs'
import {clamp,level,names} from './physics.mjs'
const pi=Math.PI
const wireColors=[0x16a69c,0xef6928,0x393642]
export function wave(c,s){
 c.save();c.scale(c.canvas.width/1600,c.canvas.height/1000)
 let bg=c.createRadialGradient(730,430,10,790,461,821);bg.addColorStop(0,'#17333b');bg.addColorStop(1,'#07121c');c.fillStyle=bg;c.fillRect(0,0,1600,1000)
 let jade='#65f7d4',red='#ff7459',cream='#f6daa1',gray='#a6b9be'
 const text=(a,x,y,size,color=gray,font='sans-serif')=>{c.font=size+'px '+font;c.fillStyle=color;c.fillText(a,x,y)}
 const line=(x,y,X,Y,color,w=2)=>{c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=color;c.lineWidth=w;c.stroke()}
 text('候 息   /   测 距',64,104,60,cream,'brush,serif')
 text(s.cm.toFixed(1),1025,119,110,'#f9e8c0','Georgia')
 text('cm',1317,116,54,cream,'Georgia')
 c.beginPath();c.arc(1490,83,21,0,pi*2);c.fillStyle=s.single?red:jade;c.fill()
 const y=x=>378-(x-50)*10.2
 c.fillStyle='#248d782f';c.fillRect(166,y(60),1340,153)
 for(let i=0;i<25;i++)line(166+55.7*i,162,166+55.7*i,774,i%4?'#274149':'#43606b',i%4?1:2)
 for(let i=0;i<=8;i++)line(166,174+i*51,1505,174+i*51,'#314d51',2)
 for(let [d,k] of [[60,jade],[50,red],[45,jade]]){
 c.setLineDash([17,10]);line(166,y(d),1505,y(d),k,3);c.setLineDash([]);text(d,67,y(d)+12,37,k,'monospace')}
 let list=s.samples
 const plot=(f,col,w=5)=>{c.beginPath();list.forEach((r,j)=>{let a=1504-(list.length-j-1)*7.43
 if(j&&w===6)c.lineTo(a,f(list[j-1]))
 c.lineTo(a,f(r))});c.strokeStyle=col;c.shadowColor=col;c.shadowBlur=7;c.lineWidth=w;c.stroke();c.shadowBlur=0}
 c.save();c.beginPath();c.rect(166,158,1340,426);c.clip()
 plot(r=>y(r[0]),'#ffe2a8');c.restore()
 text('单线',50,659,42,red);text('双线',50,758,42,jade)
 plot(r=>657-r[1]*58,red,6);plot(r=>756-r[2]*58,jade,6)
 line(65,805,1530,805,'#497574',2)
 text('近',60,918,49,cream);text('远',1484,918,49,cream)
 line(166,903,1420,903,'#82a69c',4)
 for(let i=0;i<=16;i++)line(166+78.37*i,903,166+78.37*i,i%2?883:866,i===6||i===9?jade:gray,4)
 const h=166+(s.distance-15)/80*1254
 c.save();c.translate(h,907);c.beginPath();c.arc(0,0,66,0,pi*2);c.fillStyle='#956035';c.fill()
 c.beginPath();c.arc(0,0,60,0,pi*2);c.lineWidth=3;c.strokeStyle=cream;c.stroke()
 let p=new Path2D('M-29 6 Q-40 -18 -25 -10 L-17 -4 V-30 Q-13 -40 -8 -30 L-6 -9 L-4 -37 Q2 -46 6 -33 V-8 L9 -30 Q17 -36 19 -26 L18 -5 L24 -20 Q31 -23 31 -14 L28 13 Q23 38 2 38 Q-12 38 -29 6Z')
 c.fillStyle=cream;c.fill(p);c.restore();c.restore()
}
export function bench(E){
 const {lab:P,box,cyl,mesh,tex,mat,std,grp,wood,textures:t,kit,led}=E
 let V=(...p)=>new T.Vector3(...p),g=grp(P),M=E.P
 const dark=std({color:0x10232e,roughness:.73,metalness:.21}),oak=std({...wood,color:0x854a2a}),trim=std({color:0xaa6d34,roughness:.41,metalness:.76,map:t.oxide}),gold=std({color:0xedc884,roughness:.28,metalness:.67}),jade=std({color:0x196760,metalness:.36,roughness:.58})
 const flat=(color,map=null,opacity=1)=>mat(new T.MeshBasicMaterial({color,map,transparent:opacity<1,opacity,depthWrite:opacity===1}))
 function plane(p,m,x,y,z,w,h){let a=mesh(p,new T.PlaneGeometry(w,h),m,x,y,z,false,false);a.rotation.x=-pi/2;return a}
 function canvas(w,h){let c=document.createElement('canvas');c.width=w;c.height=h;return c}
 function paint(c){let m=tex(new T.CanvasTexture(c));m.colorSpace=T.SRGBColorSpace;m.anisotropy=4;return m}
 function label(p,text,x,y,z,w,d,fg='#ffdb97',bg='',font='monospace',size=.69){
 let c=canvas(Math.ceil(w*36),Math.ceil(d*36)),a=c.getContext('2d')
 if(bg){a.fillStyle=bg;a.fillRect(0,0,c.width,c.height)}
 a.fillStyle=fg;a.font=c.height*size+'px '+font;a.textAlign='center';a.textBaseline='middle';a.fillText(text,c.width/2,c.height*.52,c.width*.96)
 let m=flat(0xffffff,paint(c));m.transparent=true;m.depthWrite=false
 return plane(p,m,x,y,z,w,d)}
 const B=(m,x,y,z,w,h,d,r=.4)=>box(g,m,x,y,z,w,h,d,r)
 const C=(m,x,y,z,r,h)=>cyl(g,m,x,y,z,r,h)
 const ring=(m,x,y,z,r,t=.23)=>mesh(g,new T.TorusGeometry(r,t,6,60).rotateX(-pi/2),m,x,y,z)
 const slate=std({color:0x101e2a,map:t.paper,roughness:.79,bumpMap:t.paper,bumpScale:.19})
 B(slate,0,-16,0,960,5,680,0)
 const under=canvas(2048,1024),ink=under.getContext('2d')
 for(let h=0;h<2;h++){
 for(let j=-28;j<29;j++){
 let c=j*40;ink.fillStyle=j%5?'#70abb61b':'#6d909b33'
 ink.fillRect(h?0:1024+c,h?512+c:0,h?2048:1,h?1:1024)
 if(!(j%5)){ink.fillStyle='#779c9b42';ink.fillRect(1024+c-5,512-1,10,2)}
 } }
 plane(g,flat(0xffffff,paint(under),.76),0,-13.38,0,410,205)
 // Mortised wooden case, dark inset leather, twin brass inlays.
 B(oak,0,-6,0,246,14,116,3);B(trim,0,.43,0,241,1.82,111,.9);B(dark,0,1.07,0,239.8,.9,109.8,.38)
 B(trim,-2,1.76,0,1,.54,94,.2)
 for(let x of [-116.8,116.8])for(let z of [-51.6,51.6]){
 C(trim,x,1.88,z,2.04,1.22);C(gold,x,2.59,z,1.42,.28);B(dark,x,2.81,z,2.1,.16,.28,0).rotation.y=x*z/2000}
 B(trim,-60,4,-8,107,6.1,72,2);B(oak,-60,5,-8,105.6,5.7,70.8,1.7)
 B(dark,-60,7,-8,103.4,2.56,68.9,.98)
 let screen=canvas(1792,1120),map=paint(screen),monitor=plane(g,flat(0xffffff,map),-60,8.38,-8,100,62.5)
 let lamps=[]
 for(let [j,x]of [-98,-75,-52].entries()){
 ring(gold,x,1.85,37,8.87)
 C(trim,x,3.2,37,7.12,3.09);C(j===1?jade:dark,x,5.19,37,6.77,2.31)
 ring(trim,x,6.53,37,5.8,.15)
 let z=flat(0xff5555);lamps.push(z);C(z,x,6.55,37,2.32,.17)
 for(let a=-2;a<=2;a+=.4)B(gold,x+9.6*Math.sin(a),1.77,37-9.6*Math.cos(a),.23,.13,1.76,0).rotation.y=-a
 label(g,['单 界','双 界','供 电'][j],x,1.8,49.55,18,5.55,'#e2c291','','brush,serif',.84)}
 label(g,'45 / 60',-24,1.91,36,27,7.15);label(g,'厘米回差',-24,1.91,43,25,5.75,'#91d8c9','','brush,serif')
 label(g,'01    /    远 近 有 度',-60,1.93,-49,94,6.19,'#f1d7a6','','brush,serif',.8)
 label(g,'02    /    控 制 与 供 电',57,1.93,-49,91,6.28,'#f1d7a6','','brush,serif',.8)
 label(g,'3.3 V    逻辑',22,1.81,48.06,35,6.66,'#6deacb','','sans-serif')
 label(g,'5 V    动力',63,1.81,48.06,35,6.66,'#ffc682','','sans-serif')
 label(g,'共地',98,1.81,48.06,21,6.3,'#e3d9b7','','sans-serif')
 // Silk-screen labels float fractionally above the carrier substrate
 label(kit,'ESP32-C3',-13.94,14.95,-18,5,1.83,'#ece6cc')
 label(kit,'SUPER MINI',-13.65,13.22,-10.47,7.8,1.32)
 label(kit,'VL53L0X',-40,12.35,-24.3,8.5,2.64,'#faf2ce')
 label(kit,'MG90S',34,29.35,-16,9.64,4.1)
 label(kit,'3.7 V   ·   PROTECTED',25.4,11.54,23.74,27,6.14,'#27272b')
 label(kit,'A6',-39,10.78,26,11.5,5.4)
 label(kit,'MOSFET',-23.5,4.84,28.5,13,4)
 label(kit,'PTC   1 A',34,4.91,-2.15,16,4.73)
 label(kit,'2200 K',-6,4.84,31,12.7,3.76)
 label(kit,'470 μF',16.5,4.98,8.2,13,3.62)
 let pinsRed=grp(kit),hot=flat(0xff2f19)
 for(let [side,row] of pins.entries())for(let [i,v] of row.entries()){
 const [x,,z]=loc(side,i)
 label(kit,String(v),x+(side?2.7:-2.76),13.18,z,2.26,1.98,'#fff6db','#14252a')
 if([2,8,9].includes(v)){
 cyl(pinsRed,hot,x,16.03,z,1.11,.85)
 const dx=side?10:-8,dz=v===9?3:v===2?3:0
 mesh(pinsRed,new T.TubeGeometry(new T.LineCurve3(V(x,16.29,z),V(x+dx,30,z+dz)),4,.125,6,false),hot,0,0,0,false,false)
 label(pinsRed,String(v),x+dx,30.1,z+dz,5.33,5.48,'#ffedba','#b62312','sans-serif',.87)
 }}
 let cableMeshes=[],flow=[],orbs=[flat(0x6affec),flat(0xffca59),flat(0x7a92a1)]
 let cord=wireColors.map(col=>std({map:t.braid,color:col,roughness:.59}))
 let vs=[flat(0x0c8c86),flat(0xce6425),flat(0x384958)]
 for(let [i,r] of wiring.entries()){
 let curve=cable(r),k=r[0],m=mesh(kit,new T.TubeGeometry(curve,48,k===1?.69:.51,8,false),cord[k])
 cableMeshes.push({m,k})
 for(let p of r.slice(1,3)){
 box(kit,M.onyx,p[0],p[1]+1.4,p[2],2,4.2,2,.16)
 cyl(kit,gold,p[0],p[1]+3.65,p[2],.65,.54)}
 if(k<2)flow.push({curve,m:mesh(kit,new T.SphereGeometry(1.06,10,7),orbs[k],0,0,0,false,false),k,i})
 }
 for(let j=0;j<3;j++)cyl(kit,led,-12+6.8*j,7.13,24,1.79,.43)
 let scorched=grp(kit);label(scorched,'掉 电  /  重 启',17,16,-1,28,6.52,'#fff3dd','#ac291e','brush,serif',.76)
 return {monitor,update(s,o){
 wave(screen.getContext('2d'),s);map.needsUpdate=true
 const xr=o.mode==='xray';pinsRed.visible=xr;scorched.visible=s.failed
 for(let {m,k}of cableMeshes)m.material=xr?vs[k]:cord[k]
 for(let {m,curve,k,i}of flow){
 m.visible=!s.failed&&(!k||s.drive||s.tick-s.start<=42||s.light>.02)
 m.position.copy(curve.getPointAt((i*.237+s.tick*(k?.013:.007))%1))}
 lamps[0].color.setHex(s.single?0xff5135:0x51221b);lamps[1].color.setHex(!s.single?0x56fadb:0x153c36);lamps[2].color.setHex(s.failed?0xff220c:0xffc76c)
 }}
}
