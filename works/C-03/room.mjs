import * as T from 'three'
import {swept} from './assets/form.mjs'
export function room({scene,world,lab,P,wood,textures:t,tex,tile,mesh,grp,cyl,box,std,line,mat}){
 const w=world,L=lab,pi=Math.PI,flat=(color,map=null,op=1)=>mat(new T.MeshBasicMaterial({color,map,opacity:op,transparent:op<1,depthWrite:op===1}))
 const dark=std({...wood,color:0x5b321e}),wooden=std({...wood,color:0xce925f}),desk=std({...wood,map:tile(t.diff,2.6,2.4),normalMap:tile(t.nor_gl,2.6,2.4),roughnessMap:tile(t.rough,2.6,2.4),color:0x876f5d,roughness:.88})
 const wall=std({map:t.paper,color:0xb0b4b2,roughness:1,bumpMap:t.paper,bumpScale:.29})
 const cloth=std({color:0x261d1c,map:t.char,roughness:1})
 const paper=std({map:t.paper,color:0xc2aa90,roughness:.91})
 const fabric=std({color:0x16232b,bumpMap:t.paper,bumpScale:.72})
 const sky=flat(0x9bb7b2,t.bamboo)
 const b=(...v)=>box(w,...v)
 function plane(p,m,x,y,z,a,d,flat=false){let v=mesh(p,new T.PlaneGeometry(a,d),m,x,y,z,false,true);if(flat)v.rotation.x=-pi/2;return v}
 plane(w,sky,-72,140,-348,1120,635)
 b(wall,383,151,-128,769,530,8,1,false)
 b(dark,-6,110,-119,13,355,18,1,false)
 b(wooden,-14,120,-115,3,340,10,.67,false)
 // Distant bamboo on the plaster. The sharp moving shadow is cast by the bird.
 const veil=document.createElement('canvas');veil.width=1280;veil.height=896
 let g=veil.getContext('2d')
 g.save();g.filter='blur(14px)';g.strokeStyle='#181c18';g.fillStyle='#191b17'
 g.globalAlpha=.33;g.lineWidth=36;g.beginPath();g.moveTo(169,-10);g.lineTo(1460,827);g.stroke()
 g.lineWidth=27;g.beginPath();g.moveTo(-270,422);g.lineTo(544,959);g.stroke()
 function sprig(x,y,a,length){
 g.save();g.translate(x,y);g.rotate(a)
 g.lineWidth=5;g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(length*.65,-41,length,0);g.stroke()
 for(let i=0;i<8;i++){
 g.save();g.translate(length*(.28+i*.098),-15)
 g.rotate((i%2?-1:1)*(.25+.75*Math.abs(Math.sin(4.7*i))))
 let ll=108+79*Math.sin(i*1.67+1.8)
 g.beginPath();g.moveTo(0,0);g.bezierCurveTo(ll*.35,-22,ll*.6,-20,ll,16);g.quadraticCurveTo(ll*.34,10,0,0);g.fill();g.restore()
 }
 g.restore()}
 g.globalAlpha=.43;sprig(1340,530,-2.45,409);sprig(1360,366,-2.74,265)
 g.globalAlpha=.28;sprig(-10,763,-.58,295);sprig(1350,712,-2.81,181);g.restore()
 const drift=plane(w,flat(0xffffff,tex(new T.CanvasTexture(veil)),.7),180,68,-123.7,328,228)
 drift.receiveShadow=false
 // Mortised open lattice
 for(let i=-6;i<=0;i++){
 let x=-17+i*82
 for(let a of [0,-6])b(dark,x+a,136,-118,3.4,316,6,.55,false)
 for(let j=0;j<4;j++){
  let y=3+j*112
  for(let z of [0,5])b(dark,x-44,y+z,-118,72,3.2,6,.45,false)
  for(let u of [-1,1])for(let v of [-1,1]){
   b(dark,x-44+u*14,y+2.5+v*12,-118,2.75,17,4,.38,false)
   b(dark,x-44+u*18,y+2.5+v*19,-118,10,2.7,4,.25,false)
  }
 }
 }
 b(dark,-212,7,-111,400,13,27,1.7,false)
 b(wooden,-212,13,-105,400,3.6,16,.8,false)
 b(desk,0,-10,48,980,20,335,2.2,false)
 for(let z of [132,205,-53])b(P.edge,0,.015,z,780,.055,.31,0,false)
 // Projecting muntins just off camera on the sun side
 const blind=grp(w),shadeOnly=std({colorWrite:false,depthWrite:false})
 blind.position.set(-255,133,140);blind.rotation.y=-.86
 for(let i=-3;i<=3;i++)box(blind,shadeOnly,i*124+67,0,0,9,316,6)
 for(let i of [-64,88])box(blind,shadeOnly,0,i,0,720,8,6)
 function drawing(title,body,right=false){
  let c=document.createElement('canvas');c.width=1024;c.height=1536
  const g=c.getContext('2d');g.fillStyle='#e9d8b7';g.fillRect(0,0,1024,1536);g.globalAlpha=.31
  try{g.drawImage(t.paper.image,0,0,1024,1536)}catch{}g.globalAlpha=1
  g.strokeStyle='#947c5e';g.lineWidth=4;g.strokeRect(74,90,876,1356);g.lineWidth=1;g.strokeRect(68,84,888,1368)
  for(let j=0;j<9;j++){let x=901-j*97
   if(j){g.beginPath();g.moveTo(x+48,90);g.lineTo(x+48,1446);g.stroke()}
   let a=j?body.slice((j-1)*18,j*18):title
   g.fillStyle=j?'#58412c':'#322016';g.textAlign='center';g.font=(j?'54':'72')+'px brush,serif'
   ;[...a].forEach((s,i)=>g.fillText(s,x,185+i*(j?69:93)))}
  g.fillStyle='#9f3324';g.fillRect(98,1234,94,104);g.fillStyle='#f4d7a9';g.font='40px brush,serif';g.fillText('格物',145,1281);g.fillText('工坊',145,1324)
  const v=tex(new T.CanvasTexture(c));v.colorSpace=T.SRGBColorSpace;v.anisotropy=8
  return std({map:v,roughness:.97,bumpMap:t.paper,bumpScale:.16})
 }
 const text='天下之至柔馳騁天下之至堅無有入無間吾是以知無為之有益不言之教無為之益天下希及之致虛極守靜篤萬物並作吾以觀復夫物芸芸各復歸其根歸根曰靜是謂復命復命曰常知常曰明不知常妄作凶知常容容乃公公乃王王乃天天乃道道乃久'
 let book=grp(w);book.position.set(97,0,34);book.rotation.y=.12
 for(let s of [-1,1]){
 let p=grp(book);p.position.set(s*35,0,0)
 box(p,fabric,0,.85,0,71,1.5,106,.55)
 for(let i=0;i<9;i++)box(p,i%2?paper:wall,.3*Math.sin(i),1.83+.38*i,.25*Math.cos(i),69,.39,104,.14,false)
 let page=drawing(s>0?'道德經第四十三章':'致虛極守靜篤',s>0?text:text.slice(42))
 let g=new T.PlaneGeometry(69,104,36,1);g.rotateX(-pi/2);let a=g.attributes.position
 for(let i=0;i<a.count;i++){let t=.5+s*a.getX(i)/69;a.setY(i,5.37+Math.sin(t*pi)*2.5+Math.sin(t*2*pi)*.76)}
 g.computeVertexNormals();mesh(p,g,page,0,0,0,false,true)
 }
 for(let i=-2;i<3;i++)mesh(book,swept([[-4,5.6,20*i],[0,6.4,20*i-.8],[4,5.6,20*i]],.38,false,12),P.heart)
 // Scholar's bamboo brush with hair and carved jade rest
 let pen=grp(w);pen.position.set(39,3,99);pen.rotation.y=.17
 cyl(pen,wooden,0,0,0,1.95,136,'x');cyl(pen,P.onyx,-62,0,0,2.1,15,'x')
 for(let a of [-69,-56,-54,62])cyl(pen,P.brass,a,0,0,2.18,1,'x')
 let nib=cyl(pen,P.onyx,-79.5,0,0,.16,20,'x',2.06)
 for(let i=0;i<2;i++)box(pen,P.green,-37,-1.53,0,7,2.92,12,1.33)
 let books=grp(w);books.position.set(-143,0,-10);books.rotation.y=.13
 for(let i=0;i<3;i++){
 let p=grp(books);p.position.set(Math.sin(i)*5,i*9.6,0);p.rotation.y=.08*i
 for(let y of [1,9])box(p,fabric,0,y,0,76,1.5,109,.42)
 box(p,paper,0,5,0,74,7,107,.3)
 for(let v=-2;v<=2;v++)box(p,paper,32,5,21*v,12,10.7,.7,.22)
 }
 box(books,paper,-18,29.1,-13,13,.45,61)
 const seal=grp(w);seal.position.set(-74,0,26);seal.rotation.y=.5
 box(seal,P.red,0,1.35,0,14,2.6,14,.69);box(seal,P.brass,0,8.4,0,13.9,12.6,13.9,.84)
 box(seal,P.green,0,16,0,11,4.6,11,1.7)
 mesh(seal,new T.TorusGeometry(3,1.4,12,32),P.brass,0,19,0)
 // floor contact extinction, drawn below feet
 function shade(p,x,z,a,d){
 let c=document.createElement('canvas');c.width=c.height=256;let ctx=c.getContext('2d'),g=ctx.createRadialGradient(128,128,0,128,128,128)
 g.addColorStop(0,'rgba(16,6,2,.9)');g.addColorStop(.34,'rgba(17,6,1,.5)');g.addColorStop(1,'rgba(17,6,1,0)');ctx.fillStyle=g;ctx.fillRect(0,0,256,256)
 let m=flat(0xffffff,tex(new T.CanvasTexture(c)),.86);plane(p,m,x,.09,z,a,d,true).receiveShadow=false
 }
 for(let p of [w,L]){shade(p,2,0,124,74);for(let z of [-10,10])shade(p,0,z,43,24)}
 shade(w,-73,26,42,43);shade(w,-126,-14,158,191);shade(w,106,0,200,178)
 // The lamp is built from turned metal, two rim rings and pleated paper.
 const lamp=grp(w);lamp.position.set(132,0,-59)
 const shadeMat=std({map:t.paper,color:0xeac18d,side:T.DoubleSide,roughness:.91,emissive:0xff9d3d})
 const silk=std({map:t.paper,color:0xbf7342,emissive:0xb46c26})
 function turned(mat,pts){mesh(lamp,new T.LatheGeometry(pts.map(p=>new T.Vector2(...p)),80),mat)}
 turned(dark,[[.1,0],[35,0],[36,4],[32,6],[28,8],[19,10],[12,11],[9,15],[5,18],[4,25],[4,105],[9,107],[9,111],[.1,111]])
 turned(P.brass,[[34,4],[34,6.3],[31,7],[29,7.1],[27,8.8],[24,9.1],[14,10.5],[12,13]])
 cyl(lamp,P.brass,0,60,0,4.08,76);cyl(lamp,P.brass,0,137,0,3.3,72)
 for(let y of [23,28,30,92,95,102,105,111])cyl(lamp,P.brass,0,y,0,6.14,1.66)
 let shadeGeo=new T.CylinderGeometry(34,52,58,160,6,true),pp=shadeGeo.attributes.position
 for(let i=0;i<pp.count;i++){let d=(i%161)%2?1.016:.984;pp.setXYZ(i,pp.getX(i)*d,pp.getY(i),pp.getZ(i)*d)}
 shadeGeo.computeVertexNormals()
 let strips=new T.BufferAttribute(new Float32Array(pp.count*3),3)
 for(let i=0;i<pp.count;i++){let q=((i%161)%2?.72:1)*(.73+.22*Math.cos(pp.getY(i)*.076));strips.setXYZ(i,q,q*.97,q*.91)}
 shadeGeo.setAttribute('color',strips);shadeMat.vertexColors=true
 mesh(lamp,shadeGeo,shadeMat,0,133,0,false)
 for(let [y,r]of [[104,52],[106,51.46],[160,34.61],[162,34]]){
 mesh(lamp,new T.TorusGeometry(r,.92,7,94).rotateX(pi/2),P.brass,0,y,0,false)}
 cyl(lamp,silk,0,162,0,34,1,'y')
 mesh(lamp,new T.SphereGeometry(4.22),P.brass,0,167,0)
 for(let i=0;i<8;i++){let d=i*pi/4;mesh(lamp,swept([[Math.cos(d)*52,104,Math.sin(d)*52],[Math.cos(d)*34,162,Math.sin(d)*34]],.55,false,6),silk)}
 const lampLight=new T.PointLight(0xffac54,11000,350,2);lampLight.position.set(117,101,-14);w.add(lampLight)
 shade(w,132,-59,105,117)
 // Shelves and stacked folios close to the camera
 let rack=grp(w);rack.position.set(-209,0,61);rack.rotation.y=.12
 for(let x of [-45,44])box(rack,dark,x,95,0,12,260,99,2,false)
 for(let y of [0,99,174])box(rack,dark,0,y,0,108,8,102,1,false)
 for(let i=0;i<7;i++){let x=-33+i*10,h=79-i%3*6
 box(rack,i%2?fabric:cloth,x,4+h*.5,6,9.3,h,81,.72,false)
 box(rack,wooden,x,h-12,47,7,23,.4,.15,false)}
 let echo=grp(w),waves=[]
 for(let i=0;i<3;i++){let m=flat(0x92ffed,null,.5)
 let ring=mesh(echo,new T.TorusGeometry(1,.007,6,128).rotateX(-pi/2),m,0,.44+i*.16,0,false,false)
 waves.push(ring)}
 const ambient=new T.PointLight(0xff8124,120,75,2);ambient.position.set(-9,13,15);w.add(ambient)
 const colors=[0x97bad2,0xceeff8,0xf8c089,0x20426d]
 return {warm:new T.Color(0x1b2c36),cool:new T.Color(0x101a21),lampLight,update(s,o){
 let hour=o.still?s.clock:s.sun,i=hour<12?0:hour<17.7?1:2,k=[7.5,12,17.7,23],f=T.MathUtils.clamp((hour-k[i])/(k[i+1]-k[i]),0,1)
 let daylight=[.83,1.19,.53,.072],a=daylight[i]*(1-f)+daylight[i+1]*f
 sky.color.setHex(colors[i]).lerp(new T.Color(colors[i+1]),f).multiplyScalar(.95)
 drift.position.x=181+2.36*(hour-13)
 let lampPower=Math.max(.11,1.19-a)
 shadeMat.emissiveIntensity=lampPower*1.48;silk.emissiveIntensity=lampPower*.86
 lampLight.intensity=29500*lampPower;ambient.intensity=1200*s.light
 let dt=(s.tick-s.beat)/120
 echo.visible=s.quiet&&dt<1.98&&(s.mode===1||s.mode===2)
 waves.forEach((r,i)=>{let u=o.still?.21+i*.18:dt/2-i*.13
 r.visible=u>=0&&u<1;r.scale.setScalar(18+90*u);r.material.opacity=(1-u)**2*.79})
 return {a,hour}
 }}
}
