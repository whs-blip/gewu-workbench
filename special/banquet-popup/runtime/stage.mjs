import {atelier} from './atelier.mjs'
import * as T from './three.module.js'
import {fold,model,rad,pi,clamp,ease,paper,cast,service,size,pages,lift,serving} from './model.mjs'
import {art,top,page,fibre,tail,wheel,rand,red,blue,cream,green,ink,gold,tan} from './prints.mjs'
const V=T.Vector3
export async function setup(canvas,state){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:true})
 renderer.shadowMap.enabled=true; renderer.shadowMap.type=T.PCFShadowMap
 const scene=new T.Scene(), book=new T.Group(),cam=new T.PerspectiveCamera(22,1,1,2500)
 scene.background=new T.Color('#f3eada');scene.add(book)
 const sun=new T.DirectionalLight(0xffefd8,2.36)
 sun.position.set(-297,445,205);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
 Object.assign(sun.shadow.camera,{left:-222,right:222,bottom:-230,top:230,near:90,far:800});sun.shadow.bias=-.00017;sun.shadow.normalBias=.15;sun.shadow.radius=3.4
 scene.add(new T.HemisphereLight(0xfffaf5,0xffecd8,1.46),sun)
 const front=new T.DirectionalLight(0xfffaff,.52);front.position.set(290,70,420);scene.add(front)
 const [family,dishes,home,trees,platter]=await Promise.all(['family','dishes','home','spring','platter'].map(async f=>{let i=new Image();i.src=new URL(f+'.png',import.meta.url);await i.decode();return i}))
 await document.fonts.load('30px Ma')
 function tex(a,b=false,n=1){let t=new T.CanvasTexture(a);if(!b)t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;if(n!==1){t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(n,n)}return t}
 const pulp=tex(fibre(),true,4),cloth=tex(fibre(true),true,22)
 const material=(color,map=null,o={})=>new T.MeshStandardMaterial({color,map,side:T.DoubleSide,roughness:.91,bumpMap:pulp,bumpScale:.058,...o})
 function mesh(g,m,parent=book,shadow=true){let a=new T.Mesh(g,m);a.castShadow=shadow;a.receiveShadow=true;parent.add(a);return a}
 function box(x,y,z,w,h,d,m,par=scene){let a=mesh(new T.BoxGeometry(w,h,d),typeof m==='string'?material(m):m,par);a.position.set(x,y,z);return a}
 function baseplane(w,h,m,x,y,z,par=scene){let a=mesh(new T.PlaneGeometry(w,h),m,par,false);a.rotation.x=-pi/2;a.position.set(x,y,z);return a}
 let clothPaint=art(1600,1600,({c,box,line})=>{
 box(0,0,1600,1600,'#e2d4bb')
 for(let i=0;i<1600;i++){line([[0,i],[1600,i]],i%2?'#94653314':'#fffef65e',.85);line([[i,0],[i,1600]],i%2?'#70442012':'#ffffff36',.85)}
 for(let i=0;i<57000;i++){let x=rand()*1600,y=rand()*1600;line([[x,y],[x+rand()*9,y+rand()*6]],i%2?'#fffdf666':'#9e743425',1)}
 })
 baseplane(990,990,material('#fffefb',tex(clothPaint,false,2.5),{bumpMap:cloth,bumpScale:.22}),0,-5,0)
 let shade=tex(art(1024,1024,({c,box})=>{
 c.translate(512,512);c.rotate(-.68);c.filter='blur(12px)'
 for(let j of [-347,-205,203,377])box(j,-1100,53,2200,'#61413246')
 box(-1200,-343,2400,69,'#4b325032');box(-1100,248,2200,50,'#4b325027')
 box(-1100,282,2200,610,'#6749301a'); c.setTransform(1,0,0,1,0,0);c.filter='none';c.globalCompositeOperation='destination-in';let gr=c.createRadialGradient(512,512,280,512,512,502);gr.addColorStop(0,'white');gr.addColorStop(1,'transparent');box(0,0,1024,1024,gr)
 }))
 baseplane(687,687,new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}),0,-4.94,0)
 function soft(w,h,x,y,z,op=.25){
 let a=tex(art(512,256,({c,box})=>{c.filter='blur(14px)';box(28,28,456,200,'#5a2e0d')}))
 return baseplane(w,h,new T.MeshBasicMaterial({map:a,transparent:true,opacity:op,depthWrite:false}),x,y,z)
 }
 let fan=prop(-182,-139,.27)
box(0,.8,0,49,.85,82,'#c13a1d',fan)
baseplane(47,80,material('white',tex(art(300,500,({c,label,box,wreath,line})=>{c.translate(150,210);line([[-125,0],[0,125],[125,0],[0,-125],[-125,0]],gold,6);label('福',0,47,130,gold);wreath(0,180,1,.1)})),{transparent:true}),0,1.34,0,fan)
let ao=soft(351,280,2,-4.86,3,.72)
 function prop(x,z,r){let g=new T.Group();scene.add(g);g.position.set(x,-4.6,z);g.rotation.y=r;return g}
 for(let i=0;i<4;i++){
 let g=prop(-184+i*5,86-i*3,-.58+i*.19);box(0,.5+i*.42,0,56,.36,83,[green,cream,blue,red][i],g)
 if(i===3){let a=tex(art(300,444,({c,bloom,line,wreath,box})=>{wreath(123,186,1.46,-.38);box(0,295,300,11,cream);box(0,319,300,3,cream);for(let j=0;j<6;j++)bloom(31+45*j,358,12,cream)}));baseplane(56,83,material('white',a,{transparent:true}),0,2.02,0,g)}
 }
 function tool(x,z,r,bone){
 let g=prop(x,z,r),geo=bone?[[.2,0],[4,4],[6,10],[6,54],[3,80],[.35,91],[0,91.3]]:[[.1,0],[3,1],[3.8,4],[3.8,62],[3,67],[2.5,68],[2.5,79],[0,79]]
 let a=mesh(new T.LatheGeometry(geo.map(p=>new T.Vector2(...p)),24),material(bone?'#fff3d0':'#b46228'),g)
 a.rotation.x=pi/2;a.scale.z=bone?.41:1;a.position.y=bone?2.4:3.8
 if(!bone){
 for(let j of [62,66,69,72,75]){let q=mesh(new T.CylinderGeometry(3.6,3.6,j===75?5:2.1,24),material(j<64?'#462715':'#c5b278',null,{metalness:.35}),g);q.rotation.x=pi/2;q.position.set(0,3.8,j)}
 let q=mesh(new T.BufferGeometry().setFromPoints([new V(-3,3.8,77),new V(3,3.8,77),new V(3,3.8,97)]),material('#d3d5ca',null,{metalness:.45}),g)
 }}
 tool(205,-120,-.306,false);tool(184,-123,-.24,true)
 // Each surface is resampled on its own moving crease. No image-space deformation.
 function patch(nx,ny,m,par=book,shadow=true){
 let geo=new T.PlaneGeometry(1,1,nx,ny),a=mesh(geo,m,par,shadow);a.frustumCulled=false
 a.write=(fn,uv)=>{let {position,uv:q}=geo.attributes
 for(let j=0,k=0;j<=ny;j++)for(let i=0;i<=nx;i++,k++){
 let u=i/nx,v=1-j/ny;position.setXYZ(k,...fn(u,v));if(uv)q.setXY(k,...uv(u,v))}
 position.needsUpdate=true;if(uv)q.needsUpdate=true;geo.computeVertexNormals()}
 return a}
 const ivory=material('#fffcf4'),warm=material('#fbefce'),bluepaper=material('#386878'),cover=material('#ab3223')
 const pagesMat=[0,1,2].map(n=>material('white',tex(page(n)))),rear=material('white',tex(page(0,true))),plain=material('white',tex(page(0,false,true)))
 const sheets=[]
 for(let i=0;i<=10;i++){
 let a=patch(60,i?8:84,i===0?pagesMat[0]:i===10?rear:i===9?cover:i===8?bluepaper:i%2?ivory:material('#e6c99f'));sheets.push(a)}
 const rim=patch(72,1,warm),frontEdge=patch(60,1,warm)
 const face=art(1536,1536,({c,box,line,circle})=>{
 box(0,0,1536,1536,'#97381a');c.drawImage(platter,-24,-24,1584,1584)
 for(let i of [-1,1])line([[768+2*i,0],[768+2*i,1536]],i>0?'#fffde385':'#87422c82',3)
 circle(768,768,760,null,'#f4b150',11);circle(768,768,753,null,'#91321a',4)})
 const mTop=material('white',tex(face)),mBlank=material('white',tex(top(true)),{transparent:true,opacity:.69,depthWrite:false})
 const table=patch(144,9,mTop),skirt=patch(144,3,material('white',tex(art(1024,128,({c,box,line,bloom})=>{
 box(0,0,1024,128,'#ad3520');for(let j=0;j<16;j++){let x=j*64;bloom(x+32,62,16,cream);line([[x,18],[x,110]],gold,2)}
 box(0,8,1024,3,gold);box(0,115,1024,3,gold)}))))
 const tabs=[0,1,2].map(n=>material('white',tex(tail(n)))),pull=patch(20,2,tabs[0]),dialM=material('white',tex(wheel()),{alphaTest:.55}),dial=patch(12,12,dialM)
 const support=[patch(1,1,ivory),patch(1,1,warm)],feet=[patch(2,2,ivory),patch(2,2,warm)]
 const cards=[[19,4,486,508],[503,0,1018,508],[1032,2,1501,511],[6,535,432,1024],[452,510,1031,1023],[1051,543,1535,1024]]
 const foods=[[0,53,418,370],[416,0,834,404],[851,2,1243,413],[0,416,400,824],[399,410,843,826],[841,415,1254,824],[0,824,406,1243],[406,827,822,1244],[824,828,1254,1248]]
 function cutout(img,rect,nx=10,ny=5){
 let [x,y,X,Y]=rect,original=tex(art(X-x,Y-y,({c})=>c.drawImage(img,-x,-y)))
 let mask=tex(art(X-x,Y-y,({c,box})=>{c.drawImage(img,-x,-y);c.globalCompositeOperation='source-in';box(0,0,X-x,Y-y,'white')}))
 let col=material('white',original,{alphaTest:.68}),raw=material('#fffdf6',mask,{alphaTest:.68})
 let card=patch(nx,ny,col);card.mode=b=>card.material=b?raw:col
 if(img===family||img===home||img===trees){
 let backing=patch(nx,ny,material('#fff2d9',mask,{alphaTest:.64}),book,false),fn=card.write

 card.write=f=>{
 fn(f);backing.visible=card.visible
 if(!card.visible)return
 backing.write((u,j)=>{let q=f((u-.5)*1.017+.5,(j-.5)*1.017+.5);q[2]-=.54;q[1]+=.12;return q})
 }
 Object.defineProperty(card,'visible',{get:()=>backing.visible,set(v){backing.visible=v},configurable:true})
 }
 return card}
 const wall=cutout(home,[0,0,1774,865],48,5)
 const people=cards.map(r=>cutout(family,r)),food=foods.map(r=>cutout(dishes,r))
 const cloud=cutout(art(260,240,({c,line})=>{for(let x of [58,130,202])line(Array.from({length:44},(_,j)=>[x+13*Math.sin(j*.19),214-j*(x===130?4.5:3.3)]),'#fff9e6',10)}),[0,0,260,240])
 let plates=[]
 for(let i=0;i<6;i++)plates.push(cutout(art(285,214,({c,box,line,circle})=>{
 c.beginPath();c.ellipse(89,82,79,57,0,0,6.29);c.fillStyle=red;c.fill()
 box(52,123,77,12,red);c.beginPath();c.ellipse(89,64,79,44,0,0,6.29);c.fillStyle=cream;c.fill();c.strokeStyle=blue;c.lineWidth=9;c.stroke()
 circle(89,64,20,blue);for(let x of [207,237]){box(x,17,10,184,tan);box(x,18,10,48,red)}}),[0,0,285,214]))
 // A removable rim pocket masks the dish slides.
 const pocket=patch(48,3,material('white',tex(art(1200,150,({box,bloom,wreath,line})=>{box(0,0,1200,150,blue);for(let j=0;j<12;j++)bloom(50+j*100,73,21,cream);box(0,10,1200,6,gold);box(0,134,1200,6,gold)}))))
 const pocketArt=pocket.material
 const layers=[0,1,2,3].map(i=>{
 let map=tex(art(1024,1024,({c,box,circle,line,label,bloom})=>{
 circle(512,512,510,'#fffcf1');if(i===0)c.drawImage(face,0,0,1024,1024)
 if(i===1){circle(512,512,507,null,ink,9);circle(512,512,12,null,ink,5)}
 if(i===2){c.setLineDash([32,14]);line([[512,6],[512,1018]],blue,10);}
 if(i===3)for(let x of [156,668]){box(x,639,200,50,'#fdd9bb');for(let j=0;j<10;j++)line([[x+j*18,686],[x+33+j*18,642]],red,6)}
 }))
 return patch(120,5,material('white',map,{alphaTest:.2,transparent:i>0,opacity:i?.89:1}))
 })
 const find=(obj)=>{let p=new V(...obj);book.localToWorld(p);p.project(cam);return [(p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2]}
 let targets={}
 const stage2=atelier({book,scene,material,mesh,tex,patch,baseplane,box,cutout,prop,trees})
 function paint(){
 const {n,p,deg,mode,zoom}=state,white=mode===1,split=mode===2,m=model(deg,n,p,state.fault&&split),{map,S,C,gate,v,arc}=m
 let W=innerWidth,H=innerHeight,aspect=W/H
 if(canvas.width!==Math.floor(W*Math.min(devicePixelRatio,2))||canvas.height!==Math.floor(H*Math.min(devicePixelRatio,2))){
 renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(W,H,false)}
 let rise=Math.sin(deg*rad),focus=state.focus||0
 const az=rad*(split?16:(state.yaw??5))*(1-rise*.75),tilt=rad*(split?34:(state.tilt??36)-rise*5)
 let at=new V(split?8:state.lookX??0,split?45:(state.lookY??24)*gate+rise*54,split?3:state.lookZ??-5)
 let fullW=(1+rise*.28)*Math.max((split?472:399),aspect*(split?341:278))/zoom
 cam.fov=split?14:19;cam.aspect=aspect;cam.updateProjectionMatrix()
 let range=fullW/(2*aspect*Math.tan(cam.fov*rad/2))
 cam.position.set(Math.cos(tilt)*Math.sin(az),Math.sin(tilt),Math.cos(tilt)*Math.cos(az)).multiplyScalar(range).add(at);cam.lookAt(at)
  book.rotation.z=(180-deg)*rad/2;book.position.set(75*C*C,0,0)
 ao.position.x=3;ao.scale.x=1-.5*C*C
 sheets[0].material=white?plain:pagesMat[n];sheets[10].material=white?ivory:rear
 function leaf(u,j,i){
 let x=(u-.5)*(i>=8?307:300-i*.13),q=Math.abs(x)/150,z=(.5-j)*(i>=8?216:210-i*.16)
 if(i===0&&n!==2&&x>140&&Math.abs(z-68)<13)x-=Math.sqrt(169-(z-68)**2)*clamp((x-135)/15)
 let offset=i<8?-.37*i:-3.1-.31*(i-8)
 let bow=Math.sin(pi*q)*Math.sin(2*deg*rad)*3.15
 let edge=Math.sin(z*.065+i)*.12*q
 return [x*S-Math.sign(x)*C*offset,Math.abs(x)*C+S*offset+S*(bow+edge-.19*q*q),z]}
 sheets.forEach((a,i)=>a.write((u,j)=>leaf(u,j,i)))
 frontEdge.write((u,j)=>leaf(u,0,(1-j)*7));rim.write((u,j)=>leaf(1,u,(1-j)*7))
 let vis=!split
 wall.visible=vis&&gate>.01;wall.mode(white)
 wall.write((u,j)=>m.card(0,-92,222,94,u-.5,j,1,.01))
 people.forEach((a,i)=>{a.mode(white);a.visible=vis&&(n?gate>.02:v>[0,.12,.31,.53,.24,.61][i]);a.write((u,j)=>m.actor(i,u-.5,j))})
 const {O,L,R,Q}=fold(deg)
 support.forEach((a,i)=>{a.visible=deg>1;a.write((u,j)=>{let P=i?R:L;return Q.map((q,k)=>j*q+u*(1-j)*P[k]+(k===2?1:0))})})
 feet.forEach((f,i)=>{f.visible=vis;f.write((u,j)=>m.map((i?36:-36)+28*(u-.5),j*lift,46))})
 function surface(u,j,angle=arc,extra=0){let a=(u*angle+90-angle/2)*rad;return [j*(72+extra)*Math.cos(a),j*(72+extra)*Math.sin(a)]}
 function uv(u,j,angle=arc){let [x,z]=surface(u,j,angle);return [.5+x/144,.5-z/144]}
 table.material=white?mBlank:mTop;table.visible=skirt.visible=vis
 table.write((u,j)=>m.deck(...surface(u,j)),(u,j)=>uv(u,j))
 skirt.material=white?warm:skirtM
 skirt.write((u,j)=>m.deck(...surface(u,1,arc,.35*Math.cos(u*72*pi)),(j-1)*9))
 pocket.visible=vis&&n===1;pocket.material=white?ivory:pocketArt
 pocket.write((u,j)=>m.deck((u-.5)*106,-10+j*9,9-j*5))
 pull.visible=vis&&n!==2;pull.material=white?warm:tabs[n]
 pull.write((u,j)=>{let a=m.strip(u,.5-j);a[1]+=.69;return a})
 dial.visible=vis&&n===2;dial.material=white?dialWhite:dialM
 dial.write((u,j)=>{let a=(v-1)*pi/2,x=36*(u-.5),z=36*(.5-j);return map(127+x*Math.cos(a)-z*Math.sin(a),.8,68+x*Math.sin(a)+z*Math.cos(a))})
 stage2(m,state)
 food.forEach((a,i)=>{let k=service.indexOf(i);a.mode(white)
 if(i===8){a.visible=vis&&!white&&gate>.2&&!n&&v<.45;a.write((u,j)=>map(-113+(u-.5)*33,.58,-32+(1-j)*33));return}
 let f=serving(n,v,k)
 a.visible=vis&&gate>.1&&(n===1?k<3&&f>.03:n===2&&f>.03)
 a.write((u,j)=>{let r=size[i],scale=ease((gate-.1)/.45)
 let q=m.dish(k,(u-.5)*.965*scale,(.5-j)*.965*(i===0?.735:1)*(scale*f))
 if(n===2&&k>2)q[1]+=Math.sin(pi*f)*j*r*.22
 q[1]+=(4.29+1.25*Math.sin(u*pi)*Math.sin(j*pi)-(k===0?3:1))*scale*gate
 if(n===1){q[1]+=4*Math.sin(f*pi);let Z=m.dish(k,0,0)[2];q[2]+=Math.max(0,12+f*(i===0?.72:.975)*17-Z)}
 return q})})
 plates.forEach((a,i)=>{let f=n?1:ease((v-[0,.12,.31,.53,.24,.61][i])/.36);a.visible=vis&&gate>.02&&f>.02;a.mode(white);let [x,z]=cast[i]
 a.write((u,j)=>map(x*.84+(u-.5)*22,gate*(1.1+6*Math.sin(pi*f)),z+10+(1-j)*16-(1-f)*16))})
 cloud.visible=false;cloud.write((u,j)=>{let q=m.dish(0,0,0);return [q[0]+(u-.5)*14*S,q[1]+4+14*j,q[2]]})
 layers.forEach((a,i)=>{a.visible=split&&state.layers[i];a.write((u,j)=>{let [x,z]=surface(u,j,arc);return m.deck(x+(2-i)*-22*gate+(state.fault&&i===1?9:0),z,(3-i)*34*gate)},(u,j)=>uv(u,j))})
 renderer.render(scene,cam)
 targets.pull=find(n===2?map(127,.8,68):m.strip(.966,0))
 targets.dishes=Array.from({length:8},(_,i)=>find(m.dish(i,0,0)));targets.dial=find(m.deck(0,0));targets.corner=find(map(145,0,-5));targets.layers=layers.map((_,i)=>find(m.deck(71+(2-i)*-22*gate,0,(3-i)*34*gate)))
 return targets
 }
 const skirtM=skirt.material,dialWhite=material('#fff8e8',tex(art(512,512,({circle})=>circle(256,256,252,'white',ink,5))),{alphaTest:.5})
 return paint
}
