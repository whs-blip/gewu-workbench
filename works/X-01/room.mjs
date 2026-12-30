import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {clamp,rad,stops} from './physics.mjs'
export function room({scene,bird,lab,world,targets,mesh,box,cyl,P,mat,tex,geom,grp,add,V,textures,std,line,tile,finish}){
 const pi=Math.PI,tau=2*pi
 let seed=17
 const ran=()=>((seed=1664525*seed+1013904223>>>0)/2**32)
 function basic(color,o={}){return mat(new T.MeshBasicMaterial({color,toneMapped:false,...o}))}
 const gold=basic(0xffc273),ivory=basic(0xffe4ac),blue=basic(0xb6e0ec),teal=basic(0x79d5ca),wood=std({color:0x532919,map:textures.diff,roughness:.65}),black=std({color:0x191a18,roughness:.52,metalness:.36}),roof=std({color:0x1a3b40,metalness:.45,roughness:.47}),dark=basic(0x131718)
 const B=(p,m,x,y,z,w,h,d)=>box(p,m,x,y,z,w,h,d,0,false)
 const face=(p,m,x,y,z,w,h,rx=0,ry=0)=>{let f=mesh(p,new T.PlaneGeometry(w,h),m,x,y,z,false,false);f.rotation.set(rx,ry,0);return f}
 const tag=(a,i)=>{a.userData.place=i;targets.push(a);return a}
 function canvas(w,h,draw){
 let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h)
 let t=tex(new T.CanvasTexture(c));t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
 const ink=(g,str,x,y,fs,color='#fbe5b5',family='brush,serif')=>{g.fillStyle=color;g.font=fs+'px '+family;g.textAlign='center';g.textBaseline='middle';g.fillText(str,x,y)}
 const label=(p,str,x,y,z,w,h,color='#ebc77c',rx=0,fs=82)=>{
 let map=canvas(Math.round(128*w/h),128,(g,a,b)=>ink(g,str,a/2,65,fs,color))
 return face(p,basic(0xffffff,{map,transparent:true,depthWrite:false}),x,y,z,w,h,rx)}
 function round(p,m,x,y,z,r,h,side){let a=cyl(p,m,x,y,z,r,h,side);a.castShadow=false;return a}
 function tube(p,m,pts,r=.012){
 const v=pts.map(v=>V(...v));return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(v),Math.max(16,v.length*3),r,7,false),m,0,0,0,false)}
 const dot=(p,m,x,y,z,r)=>mesh(p,new T.SphereGeometry(r,12,9),m,x,y,z,false)
 const glow=canvas(128,128,g=>{let q=g.createRadialGradient(64,64,0,64,64,64);for(let [j,v]of [[0,1],[.13,.62],[.47,.19],[1,0]])q.addColorStop(j,'rgba(255,255,255,'+v+')');g.fillStyle=q;g.fillRect(0,0,128,128)})
 const pool=(p,x,y,z,w,d,color=0xffaf50,opacity=.45,ground=true)=>face(p,basic(color,{map:glow,transparent:true,depthWrite:false,opacity,blending:color===0?T.NormalBlending:T.AdditiveBlending}),x,y,z,w,d,ground?-pi/2:0)
 const halo=(p,x,y,z,w,color=0xffbc54,opacity=.69)=>{let a=add(p,new T.Sprite(mat(new T.SpriteMaterial({map:glow,color,opacity,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}))))
 a.position.set(x,y,z);a.scale.set(w,w,1);return a}
 function light(p,x,y,z,color,intensity,r){let a=add(p,new T.PointLight(color,intensity,r,2));a.position.set(x,y,z);return a}
 function batch(p){
 let sets=new Map()
 for(let o of p.children.slice()){
 if(!o.isMesh||o.material.transparent||o.userData.place!==undefined)continue
 if(!sets.has(o.material))sets.set(o.material,[])
 sets.get(o.material).push(o)}
 for(let [m,arr]of sets){
 if(arr.length<2)continue
 let geos=arr.map(o=>{o.updateMatrix();p.remove(o);let g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
 g.applyMatrix4(o.matrix);o.geometry.dispose();return g})
 mesh(p,mergeGeometries(geos),m,0,0,0,false);geos.forEach(g=>g.dispose())
 }}
 // The hanging scroll has a hand-painted base. The catalogue page and the radial plot are drawn locally.
 const deck=grp(scene),fixtures=grp(scene),doors=[]
 const mural=canvas(3840,2160,(g,w,h)=>{
 g.fillStyle='#1a1712';g.fillRect(0,0,w,h)
 g.drawImage(textures.scroll.image,0,0,w,h)
 const v=g.createLinearGradient(0,0,0,h);v.addColorStop(0,'#341b0557');v.addColorStop(.45,'#ffb64002');v.addColorStop(1,'#1e110490');g.fillStyle=v;g.fillRect(0,0,w,h)
 g.strokeStyle='#ffdf91';g.lineWidth=2;g.strokeRect(34,34,w-68,h-68)
 for(let j=0;j<7;j++){g.beginPath();for(let i=0;i<190;i++){let f=i/190;g.lineTo(20*i,1780-j*27+110*Math.sin(6*f+j*.03)+Math.cos(14*f)*41)}g.strokeStyle='rgba(255,224,128,'+(.54-j*.05)+')';g.stroke()}
 ink(g,'临',310,530,172);ink(g,'水',310,732,172);ink(g,'微',310,934,172);ink(g,'倾',310,1136,172)
 g.fillStyle='#992d18';g.fillRect(261,1300,100,116);ink(g,'格',311,1355,87)
 ink(g,'博 古 灵 凫    /    M 0 2',w/2,1987,52,'#ffdfa3','serif')
 })
 const screen=basic(0xffffff,{map:mural});tag(face(deck,screen,0,2.04,-3.05,4.6,2.26),2)
 const doc=canvas(2560,1260,(g,w,h)=>{
 const a=g.createLinearGradient(0,0,w,0);a.addColorStop(0,'#111616');a.addColorStop(.35,'#111616f8');a.addColorStop(.6,'#15201c00');a.addColorStop(.68,'#12181596');a.addColorStop(1,'#101614fa');g.fillStyle=a;g.fillRect(0,0,w,h)
 g.drawImage(textures.original.image,96,235,800,600)
 ink(g,'宋  ·  錯金銀鳧尊',495,133,85)
 ink(g,'台北故宫博物院    中銅001540N000000000',495,926,36,'#efdaac','serif')
 ink(g,'长 34.5　宽 15.0　高 29.3 cm',495,1019,42)
 ink(g,'高长比  0.85　 /　当代拟形取势于此',495,1115,38)
 ink(g,'同源三态  ·  等面积刻度',2100,157,57)
 for(let n=1;n<=5;n++){g.beginPath();g.arc(2100,599,332*Math.sqrt(n/5),0,tau);g.strokeStyle='#e2ca8b8c';g.lineWidth=2;g.stroke()}
 for(let i=0;i<60;i++){let t=i*tau/60;g.beginPath();g.moveTo(2100+332*Math.cos(t),599+332*Math.sin(t));g.lineTo(2100+((i%5)?341:352)*Math.cos(t),599+((i%5)?341:352)*Math.sin(t));g.stroke()}
 ink(g,'LF = 1.00    ·    r ∝ √v',2100,1072,55,'#f5d999','serif')
 ink(g,'戏　  /　  卷　  /　  器',2100,1167,33,'#e8d1a6')})
 let photo=basic(0xffffff,{map:doc,transparent:true,opacity:0,depthWrite:false})
 face(deck,photo,0,2.04,-3.044,4.6,2.26)
 const petals=[]
 for(let i=0;i<3;i++){
 let a=mesh(deck,new T.CircleGeometry(1,64,pi/2+i*tau/3+.015,tau/3-.03),basic([0xcf6b2e,0xe0ba62,0x38a798][i],{opacity:.84,transparent:true,depthWrite:false}),1.474,2.096,-3.04,false)
 a.renderOrder=3;petals.push(a)}
 let sheen=pool(deck,-1,2,-3.028,.85,2.28,0xffb647,.14,false)
 for(let s of [-1,1]){
 let x=2.326*s
 round(fixtures,P.brass,x,2.04,-3.046,.033,2.45)
 for(let y of [.81,3.27])round(fixtures,P.gold,x,y,-3.046,.042,.067)
 B(fixtures,gold,s*2.464,2.035,-3.019,.009,2.45,.04)
 B(fixtures,blue,4.94*s,4.695,-4.99,3.25,.2,.22)
 B(fixtures,blue,3.82*s,3.02,-5.62,2.2,5.83,.06)
 B(fixtures,blue,s*7.8,5.46,-2.38,.12,.63,10.73)
 pool(scene,s*5,4.48,-4.8,4,2,0x8eceff,.46,false)
 B(fixtures,gold,s*5,.41,-5.04,3,.022,.02)
 for(let k=0;k<4;k++)B(fixtures,ivory,s*(4.22+k*.85),4.946,-1.86,.025,.02,5.97)
 // Narrow silk banners with bronze finials
 let x0=3.38*s
 B(fixtures,P.edge,x0,2.33,-3.196,.386,2.8,.024)
 for(let y of [.918,3.736])B(fixtures,P.brass,x0,y,-3.17,.49,.036,.04)
 for(let [i,ch]of [...(s<0?'水殿灯火':'博古灵凫')].entries())label(scene,ch,x0,3.14-i*.361,-3.164,.319,.32,'#edce93',0,98)
 B(fixtures,basic(0xa7331f),x0,1.42,-3.155,.132,.15,.012)
 for(let z of [3.57,3.66]){
 B(world,P.brass,1.50*s,1.23,z,.017,2.23,.014)}
 let p=grp(world);doors.push(p)
 B(p,wood,s*.48,1.197,0,.96,2.398,.113)
 for(let j=0;j<8;j++)B(p,P.heart,s*(.19+j*.093),1.263,.074,.041,2.138,.07)
 B(p,P.brass,s*.019,1.2,.062,.019,2.38,.017)
 for(let y of [.31,1.93,2.19])B(p,P.heart,s*.48,y,.128,.96,.083,.075)
 round(p,P.brass,.109*s,1.29,.154,.044,.52)
 for(let y of [1.097,1.475])round(p,P.gold,.109*s,y,.125,.043,.17,'z')
 batch(p)
 }
 B(fixtures,ivory,0,.843,-3.073,4.68,.014,.022)
 B(fixtures,ivory,0,3.22,-3.068,4.68,.013,.022)
 pool(scene,0,.006,-2.08,7.2,5,0xffac4e,.37)
 pool(scene,0,3.94,-3.01,5.74,1.75,0xffa134,.15,false)
 light(scene,0,2.28,-2.47,0xffac46,6.8,4.94)
 // glancing reflection on waxed terrazzo
 let reflMap=canvas(1024,512,(g,w,h)=>{
 g.save();g.translate(0,h);g.scale(1,-1);g.filter='blur(13px)';g.drawImage(textures.scroll.image,0,0,w,h);g.restore()
 let a=g.createLinearGradient(0,0,0,h);a.addColorStop(0,'#0000');a.addColorStop(.18,'#0006');a.addColorStop(.54,'#0009');a.addColorStop(1,'#0000');g.globalCompositeOperation='destination-in';g.fillStyle=a;g.fillRect(0,0,w,h)})
 const reflection=face(world,basic(0xffc67d,{map:reflMap,transparent:true,opacity:.71,depthWrite:false,blending:T.AdditiveBlending}),0,.003,1.52,2.52,3.85,-pi/2)
 // fixtures, edge strips and local pools
 for(let s of [-1,1]){
 let x=s*2.22,z=-.64
 B(fixtures,black,x,4.11,z,.053,.07,5.4)
 for(let j of [-1,0,1]){
 round(fixtures,black,x,4.02,z+j*1.66,.097,.271)
 round(fixtures,ivory,x,3.88,z+j*1.66,.077,.019)}
 light(scene,x-.12,s<0?1.88:2.02,z+.19,0xffce88,s<0?2.27:2.2,2.68)
 pool(scene,x,.008,z,3.28,2.69,0,.96)
 pool(scene,x,.009,z+.395,2.94,2.82,0xffbf71,.22)
 B(fixtures,gold,x,.14,z+.486,s<0?1.74:1.44,.014,.032)
 label(scene,s<0?'壹　　戏':'叁　　器',x,s<0?.453:.59,z+.541,.461,.157,'#331e0c')
 label(scene,s<0?'水殿   /   虚构机关':'灵凫   /   胡桃木',x,s<0?.357:.487,z+.542,.449,.061,'#351f0c',0,83)
 for(let t of [-1,1]){
 round(fixtures,P.brass,x+t*.67,1.87,-1.21,.009,2.82)
 B(fixtures,black,x,3.24,-1.21,1.02,.08,.066)
 B(fixtures,gold,x,3.193,-1.205,.98,.012,.032)}
 }
 let plinth=round(scene,P.brass,2.22,1.131,-.64,.302,.018)
 round(scene,wood,2.22,1.246,-.64,.211,.148);round(scene,black,2.22,1.3175,-.64,.225,.015);round(scene,P.brass,2.22,1.308,-.64,.218,.006)
 round(scene,P.heart,2.22,1.154,-.64,.291,.046)
 let led=basic(0xfca542)
 round(scene,led,2.22,1.141,-.64,.294,.006)
 pool(scene,2.22,1.325,-.64,.42,.25,0,.94)
 let rimlight=halo(scene,2.22,1.325,-.544,.28)
 tag(B(scene,black,2.64,1.134,-.343,.34,.023,.158),3)
 label(scene,'宋尊  ·  一比一',2.64,1.147,-.352,.321,.061,'#f4c883',-pi/2)
 label(scene,'34.5 × 15.0 × 29.3 cm',2.64,1.147,-.306,.304,.039,'#eadaba',-pi/2,67)
 // game kiosk. Curved roof ridges, timber brackets, bridge, steps, water and a real hinged lamp.
 const palace=grp(scene);palace.position.set(-2.22,.868,-.64)
 B(palace,P.brass,0,.019,0,1.59,.044,.902)
 const water=basic(0x12404a)
 tag(B(palace,water,0,.045,0,1.54,.022,.86),1)
 B(palace,black,0,.106,-.086,.816,.093,.415)
 for(let j=0;j<4;j++)B(palace,P.stone,0,.063+j*.021,.274-j*.046,.49,.037,.099)
 for(let s of [-1,1]){
 for(let j=0;j<5;j++){
 B(palace,wood,s*(.378+j*.077),.131,-.04,.087,.046,.135)
 round(palace,P.brass,s*(.378+j*.077),.179,.046,.009,.108)}
 for(let i=0;i<5;i++)for(let z of [-.238,.083]){
 let x=-.324+i*.162
 round(palace,wood,x,.287,z,.015,.267)
 B(palace,P.brass,x,.391,z,.042,.04,.063)}
 for(let x of [-.243,-.081,.081,.243]){
 B(palace,gold,x,.274,-.139,.141,.207,.032)
 for(let i=-2;i<=2;i++)B(palace,wood,x+i*.026,.272,-.109,.005,.199,.009)}
 }
 for(let j=0;j<2;j++){
 let y=.412+j*.152,f=j?.68:1
 B(palace,wood,0,y-.014,-.072,.874*f,.048,.474*f)
 for(let s of [-1,1]){
 for(let l=-14;l<=14;l++){
 let x=l*.036*f
 let side=Math.pow(Math.abs(l/14),5)*.078*f
 for(let i=0;i<4;i++){
 let u=i/4,v=(i+1)/4,a=.134*u*u,b=.134*v*v
 let m=B(palace,l%3===0?black:roof,x,y+(a+b)*.5+side,-.07+s*.298*(1-(u+v)*.5)*f,.038*f,.026,.088*f+(b-a)*.32)
 m.rotation.x=s*Math.atan((b-a)/(.0745*f))
 }}
 tube(palace,P.brass,Array.from({length:23},(_,i)=>[(i-11)*.047*f,y+Math.pow(Math.abs(i-11)/11,5)*.078*f,-.07+s*.302*f]),.008)
 }
 round(palace,P.brass,0,y+.137,-.07,.013,1*f,'x')
 }
 for(let j=0;j<18;j++){
 let x=ran()*1.4-.7,z=ran()*.73-.363
 if(z>.12||Math.abs(x)>.39)B(palace,teal,x,.057,z,.034+ran()*.084,.001,.0015)}
 batch(palace)
 let pend=grp(scene);pend.position.set(-2.22,1.275,-.389)
 round(pend,P.brass,0,-.061,0,.004,.128)
 let torch=basic(0xff772f)
 tag(round(pend,torch,0,-.165,0,.048,.098),1)
 for(let y of [-.218,-.11])round(pend,P.brass,0,y,0,.054,.011)
 const flame=halo(pend,0,-.169,.044,.56)
 const impact=light(scene,-2.22,1.13,-.32,0xff7e23,.43,1)
 for(let j=0;j<4;j++)halo(scene,-2.49+j*.18,1.14,-.68,.244)

 // Ripple highlights and reflected lanterns
 for(let j=0;j<2;j++)for(let k=0;k<5;k++){
 let x=-2.22+(j?1:-1)*(.39+.036*k)
 pool(scene,x,.927,-.377,.021,.178,0xffc777,.42)
 }
 for(let j=1;j<=3;j++){
 let a=mesh(scene,new T.RingGeometry(j*.094,j*.094+.002,80),basic(0xffe79d,{opacity:.56,transparent:true,depthWrite:false}),-2.22,.927,-.39,false)
 a.rotation.x=-pi/2;a.scale.y=.64}
 for(let s of [-1,1]){

 B(fixtures,ivory,s*3.71,3.09,-4.914,.026,3.92,.021)
 pool(scene,s*3.9,2.82,-4.912,.88,5.01,0x68b6f9,.25,false)
 for(let x of [3.88,4.17,4.46,4.75,5.04,5.33]){
 let h=.59+.89*ran()
 B(fixtures,black,s*x,h/2,-4.55,.182,h,.17)
 B(fixtures,P.brass,s*x,h,-4.55,.218,.088,.205)
 B(fixtures,ivory,s*x,h+.12,-4.55,.055,.221,.054)}
 }
 // Inlaid route on the public floor. No invisible trigger in the quiet lane.
 const strips=grp(world)
 for(let i=-6;i<=6;i++){
 B(strips,P.heart,i*1.28,.0006,0,.005,.001,16)
 B(strips,P.heart,0,.0007,i*1.28,16,.001,.005)}
 for(let x of [3.39,4.61])B(strips,teal,x,.0025,0,.013,.002,5.22)
 for(let s of [-1,1]){
 B(strips,P.brass,.77*s,.003,3.14,.012,.003,6.96)
 B(strips,P.brass,s*1.51,.003,.652,1.48,.003,.012)}
 for(let [j,str,x,z]of [[1,'戏',-2.22,.66],[2,'卷',0,1.55],[3,'器',2.22,.66],[4,'静',3.98,1.61],[5,'影',.65,2.84]]){
 const map=canvas(384,384,(g,w,h)=>{
 g.fillStyle='#211712';g.beginPath();g.arc(192,192,184,0,tau);g.fill()
 g.strokeStyle=j===4?'#83dfcf':'#fac679'
 for(let r of [179,160]){g.beginPath();g.arc(192,192,r,0,tau);g.lineWidth=r===179?6:2;g.stroke()}
 ink(g,str,192,197,214,g.strokeStyle)})
 tag(face(world,basic(0xffffff,{map,transparent:true}),x,.008,z,.51,.51,-pi/2),j)}
 label(world,'免 打 扰 通 道',3.99,.009,1.11,1.18,.252,'#a6e1d1',-pi/2,74)
 label(world,'静  观     ·     4.60 m',0,.009,1.98,1.32,.202,'#ffe4a2',-pi/2,71)
 for(let x of [-.68,.68])for(let i=0;i<9;i++)B(strips,gold,x,.004,1.6+i*.455,.018,.002,.051)
 batch(strips);batch(fixtures)
 const lower=grp(lab),ghost=grp(lab),panels=grp(lab),branch=[],runners=[],channels=grp(lab)
 // Exposed chase, service base, transverse diaphragm, expansion joints.
 B(lower,black,0,-1.52,0,16,.25,16)
 B(lower,P.brass,0,-1.665,0,15.8,.046,15.8)
 B(lower,black,0,-1.82,0,15.66,.27,15.66)
 B(lower,P.stone,0,-.819,-7.77,16,1.23,.34)
 for(let s of [-1,1]){
 B(lower,P.stone,s*7.796,-.812,0,.38,1.44,16)
 B(lower,wood,s*7.031,.78,.78,1.55,1.56,4.9)
 B(lower,P.walnut,s*7.031,1.58,.78,1.59,.09,4.95)
 for(let i=0;i<5;i++)B(lower,P.heart,s*6.14,.129*i,1.7+.29*i,2,.247,.314)
 B(lower,P.walnut,s*7.3,1.88,-1.89,.16,3.76,.16)
 }
 let lid=mesh(panels,new T.BoxGeometry(16,.274,10.24),finish('floor','game',false,false),0,-.137,-2.88,false)
 let cut=finish('floor','dissolve',false,false),opaque=lid.material,see=basic(0x448884,{transparent:true,opacity:.122,depthWrite:false})
 let glass=basic(0x235b59,{transparent:true,opacity:.123,depthWrite:false,side:T.DoubleSide})
 B(ghost,glass,0,-.021,5.12,16,.04,5.76)
 for(let j=-8;j<=8;j++){
 B(lower,black,j,-1.374,0,.027,.12,15.9)
 B(lower,P.brass,j,-1.46,7.991,.014,.146,.024)
 B(ghost,teal,j,-.012,2.24,.013,.014,.185)
 }
 for(let j=0;j<=16;j++)B(lower,P.heart,0,-1.387,j-8,15.97,.057,.028)
 for(let s of [-1,1]){
 for(let i=0;i<20;i++)B(lower,P.brass,s*(6.33+i*.071),.791,3.244,.017,1.44,.032)
 B(lower,gold,s*7.02,1.39,3.256,1.472,.026,.034)
 B(lower,P.heart,s*5.19,.2,-.86,1.64,.4,.52)
 B(lower,P.walnut,s*5.19,.43,-.86,1.74,.097,.61)
 for(let i=0;i<4;i++)B(lower,P.brass,s*5.19,.48,-1+i*.102,1.64,.009,.018)
 for(let j=0;j<3;j++){
 let z=-5.75+j*2.69
 B(lower,P.brass,s*7.51,2.56,z,.045,3.8,2.119)
 B(lower,black,s*7.447,2.56,z,.063,3.73,2.05)
 let board=face(lab,basic(0xd2b478,{map:j===1?textures.original:textures.scroll}),s*7.407,2.92,z,1.87,1.46,0,-s*pi/2)
 B(lower,ivory,s*7.39,1.66,z,.026,.015,1.84)}
 }
 for(let i=0;i<3;i++){
 const x=[-2.22,0,2.22][i],z=i===1?-2.93:-.64,X=(i-1)*4.78
 let pts=[[0,-.74,6.62],[X*.71,-.74,6.13],[X,-.74,5.42],[X,-.74,3.4],[x,-.74,1.17],[x,-.74,z+.71],[x,-.54,z],[x,.11,z]]
 if(!i||i===2)pts.splice(1,0,[X*.46,-.74,6.54])
 const pipe=basic([0xff8b39,0xffce6d,0x58f1d4][i])
 branch.push(pipe)
 const curve=new T.CatmullRomCurve3(pts.map(a=>V(...a)))
 mesh(channels,new T.TubeGeometry(curve,96,.136,12),P.copper,0,-.156,0,false)
 mesh(channels,new T.TubeGeometry(curve,96,.083,12),pipe,0,0,0,false)
 for(let j=-1;j<=1;j+=2)mesh(channels,new T.TubeGeometry(curve,96,.03,8),P.gold,j*.185,-.051,0,false)
 for(let j=0;j<9;j++){
 const u=curve.getPointAt(.13+j*.087)
 if(u.y<-.4)B(lower,black,u.x,-1.06,u.z,.58,.52,.085)}
 let trace=mesh(ghost,new T.TubeGeometry(curve,96,.018,8),basic([0xff8749,0xffb550,0x72e9d9][i],{depthTest:false,transparent:true,opacity:.68,depthWrite:false}),0,.004,0,false)
 trace.renderOrder=4
 let p=grp(lab)
 dot(p,ivory,0,0,0,.117);halo(p,0,0,0,1.2,i===2?0x5deecd:0xffae42,.97)
 runners.push([curve,p])
 B(lower,P.walnut,X,-.73,7.65,3.72,1.09,.294)
 B(lower,P.brass,X,-.732,7.812,3.54,.956,.043)
 B(lower,black,X,-.732,7.839,3.48,.889,.052)
 let title=label(lab,['01    戏    /    水殿灯火','02    卷    /    临水微倾','03    器    /    灵凫点首'][i],X,-.706,7.87,3.19,.59,i===2?'#87e1ce':'#ffe1ac',0,67)
 B(lower,pipe,X,-1.09,7.871,3.28,.022,.01)
 pool(lab,X,-1.35,4.78,3.66,6,i===2?0x26c9a7:0xf87926,.32)
 }
 round(lower,P.brass,0,-.87,6.6,.62,.72)
 round(lower,black,0,-.491,6.6,.56,.06)
 round(lower,gold,0,-.446,6.6,.411,.041)
 let hub=halo(lab,0,-.281,6.6,1.89)
 batch(lower)
 const perimeter=grp(lab)
 for(let s of [-1,1]){
 B(perimeter,P.brass,s*8.37,-1.914,0,.016,.024,16.04)
 B(perimeter,P.brass,0,-1.914,s*8.4,16.01,.024,.016)
 for(let i=-8;i<=8;i++)B(perimeter,P.brass,s*8.37,-1.914,i,.13,.027,.017)}
 label(lab,'16.00   m',0,-1.9,8.82,2.24,.55,'#dfbc7b',-pi/2,73)
 batch(perimeter)
 let fireflies=new T.BufferGeometry(),pos=[]
 for(let i=0;i<343;i++)pos.push(9*ran()-4.5,4.53*ran(),6*ran()-3.8)
 fireflies.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 const dust=add(scene,new T.Points(geom(fireflies),mat(new T.PointsMaterial({color:0xffcf83,transparent:true,opacity:.52,size:.009,depthWrite:false}))))
 return {update(s,o){
 let labOn=o.stage==='lab',xray=o.mode==='xray',d=o.mode==='dissolve',a=s.a[0][0],b=clamp(s.a[1][0],0,1),c=s.a[2][0],t=o.still?0:s.tick/120
 for(let [i,p]of doors.entries())p.position.set((i?1:-1)*(1.324+.572*s.door),0,3.64)
 lid.material=xray?see:d?cut:opaque;ghost.visible=!d
 reflection.visible=s.z>.55;reflection.position.x=s.x*.58;reflection.position.z=-3.05+(s.z+3.05)*.53
 reflection.scale.y=clamp((s.z+3.05)/8,.38,1.18)
 screen.color.setScalar(.85+.13*b+.034*Math.cos(t*.63))
 photo.opacity=b*.97;photo.visible=b>.004
 petals.forEach((m,i)=>{m.visible=b>.034;m.scale.setScalar(.565*Math.sqrt(clamp(s.a[i][0],.00001,1)))})
 sheen.position.x=-2.13+4.26*(.5+.5*Math.sin(t*.261));sheen.material.opacity=(.075+b*.112)*o.flash
 dust.position.x=.18*Math.sin(t*.47)
 pend.rotation.z=.49*(a-s.p)+a*.13+.051*Math.sin(t*1.24)
 torch.color.setHex(s.fire?0xffec83:0xe27825)
 flame.material.opacity=(.41+Math.abs(a)*.5)*o.flash
 impact.intensity=.16+Math.abs(a)*.84;water.color.setHex(s.fire?0x245b61:0x123741)
 led.color.setHex(s.lux>=2000?0xffeba7:0xffae4c)
 rimlight.material.opacity=(.36+.34*c)*(s.lux>=2000?1.9:1)*o.flash
 for(let [i,[curve,p]]of runners.entries()){
 curve.getPointAt((t*.42+i*.086)%1,p.position)
 branch[i].color.setHex([0xff8b39,0xffce6d,0x58f1d4][i]).multiplyScalar(.4+.58*s.drive)
 p.visible=s.fire;hub.material.opacity=(.29+.61*s.drive)*o.flash}
 }}
}
