import * as T from 'three'
import {swept} from './assets/form.mjs'
import {R,rad,fit,bend,widths} from './physics.mjs'
export function room(E){
 const {world:w,lab:L,P,wood,textures:t,tex,tile,mesh,grp,cyl,box,std,mat,geom,kit,groups}=E,pi=Math.PI
 const flat=(color,opt={})=>mat(new T.MeshBasicMaterial({color,...opt}))
 const iron=std({map:t.nickel,roughness:.55,color:0x50555a,metalness:.6}),ebony=std({...wood,color:0x31221b})
 const dark=std({...wood,color:0x4b3124}),wooden=std({...wood,color:0xa77a50}),desk=std({...wood,map:tile(t.diff,2.5,2.9),normalMap:tile(t.nor_gl,3,2.7),roughnessMap:tile(t.rough,2,3),color:0x776653,roughness:.82})
 const slate=std({map:tile(t.nickel,2.5,4),color:0x182329,bumpMap:t.char,bumpScale:.26,metalness:.25,roughness:.75})
 let seed=169
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 function plane(p,m,x,y,z,a,d,angle=0){let v=mesh(p,new T.PlaneGeometry(a,d),m,x,y,z,false,true);v.rotation.x=angle;return v}
 function label(p,str,x,y,z,width,height,color='#ffe0a0',angle=0,back='',font='serif'){
  let c=document.createElement('canvas');c.width=1024;c.height=Math.max(48,Math.floor(1024*height/width))
  const g=c.getContext('2d'),map=tex(new T.CanvasTexture(c));map.colorSpace=T.SRGBColorSpace;map.anisotropy=5
  let m=flat(0xffffff,{map,transparent:true,depthWrite:false})
  const obj=plane(p,m,x,y,z,width,height,angle);obj.receiveShadow=false
  obj.write=(str,co=color)=>{g.clearRect(0,0,c.width,c.height)
   if(back){g.fillStyle=back;g.fillRect(0,0,c.width,c.height)}
   g.fillStyle=co;g.textAlign='center';g.textBaseline='middle';g.font='bold '+(c.height*.73)+'px '+font;g.fillText(str,512,c.height*.53,1006);map.needsUpdate=true}
  obj.write(str);return obj
 }
 const stroke=(p,m,points,r=.28)=>mesh(p,swept(points,r,false,Math.max(6,points.length*2),6),m,0,0,0,false,false)
 const b=(...x)=>box(w,...x)
 b(desk,0,-14,0,895,28,565,1.1)
 for(let z of [-170,-86,10,106,191]){
 b(P.edge,0,-.002,z,882,.08,.38);b(dark,0,-.004,z+.45,880,.08,.4)}
 // Workbench dog holes, fine burnished scratch lines and dovetail keys.
 for(let j=0;j<12;j++){
 let x=-300+j*49;cyl(w,P.edge,x,.07,-64,5,.13);cyl(w,iron,x,.13,-64,3.85,.12)}
 for(let j=0;j<48;j++){let x=(rand()-.5)*380,z=rand()*165-59
 box(w,j%3?dark:P.heart,x,.05,z,rand()*26,.015,.045).rotation.y=rand()*.45}
 const wall=std({map:t.char,color:0x432f22,bumpMap:t.diff,bumpScale:1})
 b(wall,0,114,-216,980,384,8,0,false)
 for(let i=-6;i<8;i++){
 let x=i*67;b(ebony,x,95,-186,12,312,20,1,false)
 b(dark,x+4,111,-174,2,276,5,.6,false)}
 for(let y of [22,103,170])b(dark,0,y,-170,699,11,16,1,false)
 const steel=P.nickel
 for(let i=-5;i<7;i++){
 if(i===0||i===2)continue
 let x=i*27+8,z=-159,y=66+rand()*20
 cyl(w,i%2?dark:wooden,x,y,z,4+rand()*2,32)
 cyl(w,P.brass,x,y-16,z,4.5,6);cyl(w,steel,x,y-34,z,1.89,31)
 box(w,iron,x,y-49,z,7,14,2,1,false);box(w,P.brass,x,y-56,z,7.2,.8,2.2)}
 b(ebony,0,57,-151,355,7,8,1,false)
 for(let i=-3;i<4;i++)cyl(w,P.brass,i*51,57,-146,1.8,1,'z')
 b(ebony,0,4,-149,530,10,19,1,false)
 for(let i=0;i<11;i++){
 let x=103+i*5.2
 cyl(w,P.brass,x,2.1,-5+8*(i%2),2.3,4)
 cyl(w,iron,x,4.19,-5+8*(i%2),1.13,.31)}
 let shadow=flat(0x061017,{transparent:true,opacity:.54,depthWrite:false})
 plane(w,shadow,0,88,-139,860,311)
 
 for(let i=0;i<6;i++)b(i%2?wooden:dark,198+i*1.6,4+8*i,-109,92,8,52,.84)
 const laser=flat(0xff2009,{transparent:true,opacity:.81}),haze=flat(0xff1500,{transparent:true,opacity:.105,blending:T.AdditiveBlending,depthWrite:false})
 for(let [m,d] of [[laser,.29],[haze,1.16],[haze,2.22]]){
 let beam=box(w,m,-6,74,-142,578,d,.24,0,false,false);beam.rotation.z=.117}
 cyl(w,P.brass,128,88,-139,6,12,'z');cyl(w,laser,128,88,-132,2.3,1,'z')
 const dust=grp(w),coords=[]
 for(let i=0;i<460;i++)coords.push(rand()*361-154,rand()*218,rand()*157-120)
 let dustgeo=geom(new T.BufferGeometry())
 dustgeo.setAttribute('position',new T.Float32BufferAttribute(coords,3));dust.add(new T.Points(dustgeo,mat(new T.PointsMaterial({color:0xffdd9b,size:.42,transparent:true,opacity:.44,depthWrite:false}))))
 // Spun copper task lamp and turned stem behind the workpiece.
 let lamp=grp(w);lamp.position.set(116,0,-76)
 for(let [y,r,h,m] of [[2,28,4,ebony],[4.7,25,1.5,P.brass],[7,17,3,dark],[11,10,7,P.brass],[67,3.5,119,P.brass],[30,4.25,22,ebony],[114,6,11,P.brass]])cyl(lamp,m,0,y,0,r,h)
 stroke(lamp,P.brass,[[0,119,0],[-1,136,0],[-11,149,1],[-27,151,2],[-42,141,5]],3.1)
 let fixture=grp(lamp);fixture.position.set(-42,139,5);fixture.rotation.z=-.28
 let profile=[[.1,4],[8,4],[9,1],[10,-4],[21,-9],[31,-17],[37,-23],[38,-24],[38,-25],[36,-25],[25,-19],[13,-15],[1,-14]]
 mesh(fixture,new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),64),std({map:t.oxide,color:0xb96b32,roughness:.38,metalness:.84,side:T.DoubleSide}))
 const glow=flat(0xffe099)
 cyl(fixture,P.gold,0,-24,0,38.2,1.1);cyl(fixture,glow,0,-25,0,36.7,.7)
 mesh(fixture,new T.SphereGeometry(7,24,20),glow,0,-24,0,false)
 let point=new T.PointLight(0xffbb71,3360,194,2);fixture.add(point);point.position.y=-37
 // A wooden hand plane, blade, cross pin, wedge and curled shaving.
 const pl=grp(w);pl.position.set(-125,1,50);pl.rotation.y=.43
 box(pl,ebony,0,10,0,128,20,43,3.7);box(pl,iron,0,.67,0,127,2,42,1)
 box(pl,dark,-12,27,0,48,25,36,3)
 box(pl,steel,-10,36,0,8,55,27,1).rotation.z=.51
 box(pl,P.heart,-1,33,0,11,39,27,2).rotation.z=.58
 cyl(pl,dark,15,25,0,4,92,'z')
 for(let i of [-1,1]){cyl(pl,P.brass,15,25,i*43,4.15,3,'z');cyl(pl,P.brass,-23,25,i*18,2.28,3,'z')}
 // Long brass vernier, deeply engraved graduations.
 const rule=grp(w);rule.position.set(4,2.4,86);rule.rotation.y=.123
 box(rule,P.brass,0,0,0,156,2.69,10,.48);box(rule,P.edge,0,1.37,1.9,146,.03,.34)
 for(let i=0;i<=100;i++){
 let x=-53+i*1.22
 box(rule,ebony,x,1.41,-3+i%5*.13,.18,.05,i%10?i%5?2:3:4)
 if(!(i%10))label(rule,String(i/10),x,1.51,2,6,3.6,'#301907',-pi/2)}
 for(let x of [-75,-41]){
 box(rule,P.brass,x,0,3,6,3.1,37,.8);box(rule,steel,x+1,0,22,4,2.9,10,.33)}
 box(rule,iron,-41,1.35,0,23,5,16,1)
 box(rule,P.brass,-41,3.8,1,21,.81,8.8,.38)
 cyl(rule,P.brass,-41,5.6,1,3.4,4);cyl(rule,P.edge,-41,7.71,1,1.81,.3)
 for(let i=0;i<26;i++){
 let x=i<9? -79+rand()*32:rand()*193-82, z=i<9?rand()*21+21:86-rand()*18
 if(x>39&&z<76)continue
 let spiral=[],r=.84+rand()*2.12
 for(let j=0;j<=43;j++){let v=j*.34,d=r*(.22+.78*j/43);spiral.push([x+Math.sin(v)*d,d*Math.cos(v)+r+.4,z+j*.12])}
 stroke(w,i%4?P.lime:wooden,spiral,.19+rand()*.47)
 }
 // The test stand has a stone bed with a calibrated protractor.
 box(L,slate,0,-14,0,1060,12,990,.9)
 for(let i=-16;i<=16;i++){
 box(L,iron,20*i,-7.87,0,.1,.08,480)
 box(L,iron,0,-7.87,20*i,750,.08,.11)}
 
 box(L,ebony,0,-5,0,321,10,171,4.2);box(L,slate,0,-2.2,0,318,4.59,168,2)
 box(L,P.brass,0,-6,85.5,312,.74,.35)
 for(let x of [-152,152])for(let z of [-76,76]){
 cyl(L,P.brass,x,.5,z,3.3,1);box(L,iron,x,1.12,z,4.5,.24,.69).rotation.y=x+z}
 box(L,P.brass,12,.22,0,.49,.25,149)
 for(let z of [-68,63])box(L,P.brass,0,.21,z,288,.22,.42)
 const center=-69
 for(let r of [72,75]){
 stroke(L,r===75?P.brass:P.heart,Array.from({length:121},(_,i)=>[center+r*Math.sin((i-60)*.027),37+r*Math.cos((i-60)*.027),-33]),r===75?1.37:2.91)}
 for(let dir of [-1,1]){cyl(L,P.brass,center+dir*73,17,-33,1.72,34);cyl(L,P.heart,center+dir*73,3,-33,5,6)}
 const mint=flat(0x77e7ce),alarm=flat(0xff4426),gold=flat(0xffd88c)
 for(let i=-85;i<=85;i+=2.5){
 let u=i*rad,h=i%10?2.3:5.76
 box(L,Math.abs(i)<=25?mint:gold,center+Math.sin(u)*(72-h/2),37+Math.cos(u)*(72-h/2),-29.9,.49,h,.4).rotation.z=-u}
 let pointer=grp(L);pointer.position.set(center,37,-29)
 box(pointer,gold,0,73,0,1.54,12,1.3)
 cyl(pointer,P.gold,0,77,0,2.14,1.7,'z')
 for(let j of [-1,1])label(L,(j<0?'+':'−')+'25°',center+j*36.2,110,-32,15.8,6,'#a1e6cf')
 const base=grp(L);base.position.set(83,0,-23)
 for(let j of [-1,1]){
 box(base,P.heart,j*45.5,25,0,5,49,11,1);cyl(base,P.brass,j*45.5,48,3,4,9,'z')
 cyl(base,P.silver,j*45.5,48,8.8,1.8,4,'z')
 box(base,iron,j*45.5,4,0,12,8,18,1)}
 box(base,P.brass,0,47,-5,96,2,1)
 box(base,iron,0,5.42,0,98,8,14,1.4)
 label(base,'02   /   交 错 活 页     ·    27',0,86,0,89,8.4)
 let curvature=label(base,'',0,13,13,91,7,'#ffd491',-.27,'#231b14')
 box(L,dark,83,2.84,32,109,5.67,34,1.35)
 for(let d of [-1,1])box(L,P.brass,83+d*48,10,28,3.6,18,9,1)
 let legend=label(L,'',83,4,71,122,9,'#8cffe1',-1.04,'#102429')
 let readout=label(L,'',center,4,71,134,9,'#8cffe1',-1.04,'#102429')
 for(let x of [-69,83])box(L,iron,x,1.4,71,137,2.12,17,.89)
 let top=groups.kitcomb,strip=groups.kithinge
 let combGlow=flat(0x76dbbb),teeth=[]
 for(let i=0;i<6;i++){
 let x=(i-2.5)*15
 label(top,widths[i].toFixed(2),x,6.5,1.58,12.7,4.67,'#310f02')
 for(let k=0;k<5;k++)box(top,P.edge,x+(k-2)*2.9,11.1,1.565,.18,k===2?3.5:2,.05)
 let n=box(top,combGlow,x,2,1.69,9.3,.82,.27);teeth.push(n)}
 const pin=grp(top)
 box(pin,P.lime,0,-14,0,3,19,7,.31)
 box(pin,P.brass,0,-22,0,9,7,9,.91)
 let m=strip.children.find(o=>o.isMesh),geo=m.geometry,pos=geo.attributes.position,src=pos.array.slice(),last='',lastRead=''
 // Bend at fixed developed length. The back of the strip keeps its neutral arc.
 let cuts=[]
 for(let i=0;i<27;i++)cuts.push(box(strip,ebony,0,0,0,.37,33.9,.28))
 let crack=grp(strip)
 stroke(crack,alarm,[[0,-19,2],[2,-11,3],[-2,-6,4],[1,.1,4],[-1.4,5,4],[2.1,10,3],[0,18,2]],.69)
 const G=grp(L),dot=mesh(G,new T.SphereGeometry(2,20,16),mint,0,0,0,false)
 const plumb=box(G,mint,0,0,0,.52,1,.55,0,false,false),cone=mesh(G,new T.ConeGeometry(2.3,5.8,16),mint)
 cone.rotation.z=pi
 const tag=label(G,'G',6.3,0,0,6,6,'#09201e',0,'#92e8cc')
 let bars=[dot,plumb,cone,tag];for(let a of bars){a.renderOrder=10;a.material.depthTest=false;a.material.depthWrite=false}
 let pivot=grp(L);pivot.position.x=center
 const arc=stroke(pivot,gold,Array.from({length:61},(_,i)=>[R*Math.sin((i-30)*.02432),R*(1-Math.cos((i-30)*.02432)),25]),.49)
 function update(s,o,b,xy){
 let lab=o.stage==='lab',f=fit(s.k,s.slot,s.t),h=bend(s.double,s.r),xr=o.mode==='xray'
 dust.position.x=5*Math.sin(o.still?0:s.tick/620)
 strip.visible=lab;pin.visible=lab
 top.position.set(...(lab?[83,23,34]:[75,1.69,38]))
 top.rotation.set(lab?-.56:-pi/2,lab?0:0,lab?0:.13)
 if(!lab)return
 strip.position.set(83,51,-25);strip.rotation.x=-.29
 let k=[s.r,s.double].join()
 if(last!==k){
 for(let i=0;i<pos.count;i++){
 let [x,y,z]=[src[3*i],src[3*i+1],src[3*i+2]],a=x/s.r
 let y0=s.double?(s.r+z)*Math.sin(y/s.r):y,d=(s.r+z)*(s.double?Math.cos(y/s.r):1)
 pos.setXYZ(i,d*Math.sin(a),y0,d*Math.cos(a)-s.r+13)}
 pos.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere();last=k
 curvature.write(s.double?'双曲  /  顺纹开裂':'R '+s.r.toFixed(1)+'    ·    '+h.strain.toFixed(2)+'%    /    '+(h.ok?'可弯':'过紧'),h.ok?'#ffd491':'#ff5132')
 }
 for(let i=0;i<27;i++){let a=(i-13)*2.8/s.r;cuts[i].position.set((s.r+1.18)*Math.sin(a),i%2?-2.65:2.65,(s.r+1.18)*Math.cos(a)-s.r+13);cuts[i].rotation.y=a;cuts[i].visible=!s.double}
 crack.visible=s.double;crack.position.z=13
 let idx=widths.indexOf(s.slot);teeth.forEach((n,i)=>n.visible=i===idx)
 pin.position.x=(idx-2.5)*15+(f.loose?.85*Math.sin(s.tick*.08):0);pin.rotation.z=f.loose?.12*Math.sin(s.tick*.08):0
 pin.position.y=-Math.max(0,f.force-24)*.13
 combGlow.color.setHex(f.ok?0x71ffdc:0xfc3910)
 let stamp=[s.weight,s.paired,s.slot,s.k,s.t].join()
 if(stamp!==lastRead){
 readout.write((b.unstable?'上移试架  /  ':'G   /   ')+b.z.toFixed(1)+' mm      ·      '+b.mass.toFixed(1)+' g',b.unstable?'#ff5635':'#96ffe4')
 legend.write(s.slot.toFixed(2)+' mm    /    '+f.force.toFixed(1)+' N    ·    '+(f.ok?'合榫':f.loose?'太松':'太紧'),f.ok?'#96ffe4':'#ff5b37')
 lastRead=stamp}
 pointer.rotation.z=s.theta
 G.position.set(center+xy.dx-b.z*Math.sin(s.theta),xy.dy+b.z*Math.cos(s.theta),28)
 let len=Math.max(G.position.y-3,2)
 plumb.position.y=-len/2;plumb.scale.y=len;cone.position.y=-len
 for(let a of [dot,plumb,cone]){a.material=b.unstable?alarm:mint;a.material.depthTest=false;a.material.depthWrite=false}
 pivot.position.set(center+xy.dx,xy.dy,0);pivot.rotation.z=s.theta;arc.visible=xr||o.mode==='dissolve'
 }
 return {update,center,warm:new T.Color(0x241710),cool:new T.Color(0x0c1218)}
}
