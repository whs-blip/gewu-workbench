import * as T from './three.module.js'
import {pi,rad,ease,clamp,service,size,cast,serving} from './model.mjs'
import {art,red,cream,blue,green,ink,gold,tan,rand} from './prints.mjs'
export function atelier({book,scene,material,mesh,tex,patch,baseplane,box,cutout,prop,trees,light,cloth}){
 const plum=material('#ca3726'),amber=material('#f9b84a'),warm=material('#fff7e2'),jade=material('#316c73'),blueM=material('#244f7a'),dark=material('#872c20')
 function piece(parent,geo,mat,x,y,z){let a=mesh(geo,mat,parent);a.position.set(x,y,z);return a}
 function ring(parent,r,w,y,col){let a=piece(parent,new T.TorusGeometry(r,w,6,52),col,0,y,0);a.rotation.x=pi/2;return a}
 function vessel(g,prof,mat){return piece(g,new T.LatheGeometry(prof.map(q=>new T.Vector2(...q)),64),mat,0,0,0)}
 function group(parent){let g=new T.Group();parent.add(g);return g}
 const gauss=tex(art(128,128,({box,c})=>{
 let g=c.createRadialGradient(64,64,1,64,64,64)
 for(let [x,a] of [[0,.85],[.42,.66],[.75,.18],[1,0]])g.addColorStop(x,'rgba(89,38,14,'+a+')')
 box(0,0,128,128,g)}))
 function shade(w,d,parent=book,q=.46){
 let a=baseplane(w,d,new T.MeshBasicMaterial({map:gauss,transparent:true,opacity:q,depthWrite:false}),0,.48,0,parent);a.receiveShadow=false;return a}
 let cup=prop(-182,-40,.25),tableShadow=shade(79,73,cup,.84);tableShadow.position.set(5,.19,4)
 vessel(cup,[[0,.4],[10,.4],[12,1.4],[23,3],[24,4],[22,4.6],[9,2],[0,2]],warm)
 for(let r of [18,22.7])ring(cup,r,.48,4.12,blueM)
 const porcelain=tex(art(1024,192,({c,box,bloom,line})=>{
 box(0,0,1024,192,'#fff9e5');for(let x=0;x<1024;x+=64){bloom(x+32,88,26,blue);line([[x,80],[x+32,34],[x+64,80]],blue,4)}
 for(let y of [7,20,136,146,178])box(0,y,1024,5,blue)}))
 vessel(cup,[[0,3.4],[9,3.4],[9,5],[13,7],[15,10],[17.4,17],[17.5,19],[16.4,19]],material('white',porcelain))
 vessel(cup,[[16.4,19],[15,14],[10,7],[0,7]],warm);ring(cup,17,.5,19.1,blueM)
 let tea=piece(cup,new T.CircleGeometry(15.7,64),material('#aa4e1b',null,{roughness:.22,bumpScale:.01}),0,16.4,0);tea.rotation.x=-pi/2
 ring(cup,15.48,.21,16.53,amber)
 for(let j=0;j<3;j++){let a=piece(cup,new T.TorusGeometry(13.5-j*.48,.19,6,18,.65-j*.16),warm,0,16.58,0);a.rotation.x=-pi/2;a.rotation.z=.14+j*.17}
 for(let i=0;i<23;i++){let a=i*2.4,r=9.7*Math.sqrt(rand()),p=piece(cup,new T.SphereGeometry(.13+rand()*.3,6,3),amber,Math.sin(a)*r,16.5,Math.cos(a)*r);p.scale.y=.32}
 for(let i=0;i<4;i++){let p=piece(cup,new T.SphereGeometry(1.3,8,6),i%2?amber:jade,-5+i*2.8,16.52,4+Math.sin(i*6)*3);p.scale.set(.58,.18,1.25);p.rotation.y=i*.77}
 const ribbon=patch(4,40,material('white',tex(art(96,384,({box,c,line,bloom})=>{box(0,0,96,384,'#a82818');for(let x of [8,88])box(x,0,2,384,gold);for(let y=0;y<384;y+=48)bloom(48,y,13,gold)}))))
 ribbon.write((u,j)=>[-35+(u-.5)*10+12*j+4*Math.sin(j*3.2),-4.47+2.4*Math.exp(-j*6)+.65*Math.sin(j*10)**2,95+49*j-Math.abs(u-.5)*7*j**20])
 const trees2=[cutout(trees,[0,0,trees.width/2,trees.height],18,8),cutout(trees,[trees.width/2,0,trees.width,trees.height],18,8)]
 const lampArt=tex(art(1024,320,({box,c,bloom,line})=>{
 box(0,0,1024,320,'#cf2713')
 for(let j=0;j<1024;j+=64){box(j,0,2.5,320,'#ffc153');box(j+4,0,7,320,'#9c2415')
 if(j%128===0)bloom(j+34,160,41,'#ffc55f')
 else line([[j+12,152],[j+32,132],[j+52,152],[j+32,175],[j+12,152]],'#ffd780',6)}
 for(let y of [18,38,282,302])box(0,y,1024,5,'#ffd577')
 }))
 function makeLamp(){
 let g=group(book),frame=patch(64,12,material('white',lampArt),g)
 frame.write((u,v)=>{let r=(.47+.53*Math.sin(v*pi)**.68)*(1+.048*Math.cos(u*pi*32))*11.3;return [r*Math.cos(2*pi*u),20*v-10,-r*Math.sin(2*pi*u)]})
 for(let y of [-10.4,10.4]){
 piece(g,new T.CylinderGeometry(5.5,5.5,1.6,24),amber,0,y,0);piece(g,new T.CylinderGeometry(4.1,4.1,1.4,16),dark,0,y*1.14,0)}
 piece(g,new T.CylinderGeometry(.32,.32,13,8),plum,0,18,0)
 piece(g,new T.OctahedronGeometry(2.3),amber,0,-14.1,0)
 for(let i=0;i<8;i++){let p=piece(g,new T.CylinderGeometry(.31,.46,11+i%3,6),i%3?plum:amber,Math.sin(i*4),-21,Math.cos(i*4));p.rotation.z=.11*Math.sin(i*4)}
 return g}
 const lamps=[makeLamp(),makeLamp()]
 const foliageShade=[shade(54,16),shade(54,16)]
 const characterShade=cast.map(q=>shade(q[2]*1.16,14,book,.63))
 const plaque=patch(8,2,material('white',tex(art(800,232,({c,box,label,line,bloom})=>{
 box(0,0,800,232,'#74311d');box(7,7,786,218,gold);box(15,15,770,202,'#123f45')
 c.strokeStyle='#f1b55d';c.lineWidth=5;c.strokeRect(29,30,742,172)
 for(let x of [78,720])bloom(x,112,35,gold)
 label('一拉就开席',400,158,111,'#ffe2a8')
 }))))
 const scrolls=[0,1].map(i=>patch(3,4,material('white',tex(art(145,980,({c,box,label,bloom})=>{
 box(0,0,145,980,'#a02216');box(5,5,135,970,'#fbd575');box(10,10,125,960,'#c23720');bloom(73,61,32,cream);bloom(73,921,31,cream)
 Array.from(i?'一桌春色暖人心':'满院梅花迎客至').forEach((s,j)=>label(s,72,194+111*j,98,'#ffefb6'))
 })))))
 const garnets=[]
 for(let i=0;i<38;i++){
 let sx=rand()>.5?1:-1,xx=sx*(79+rand()*62),zz=-67+rand()*156,h=rand()*52+16
 let a=patch(4,4,[plum,amber,warm,material('#f5967e')][i%4],book,false)
 garnets.push({a,x:xx,z:zz,h,seed:rand(),r:rand()*1.5+1.5})
 }
 const foot=shade(187,160,book,.38)
 const dishes=Array.from({length:8},(_,i)=>{
 let g=group(book),r=size[service[i]]/2
 let a=shade(2.75*r,2.6*r,g,.78)
 let rim=vessel(g,[[0,0],[.68*r,.12],[.7*r,.9],[.81*r,1.1],[.94*r,2.3],[r,3],[.96*r,3.55],[0,3.55]],warm)
 let band=ring(g,r-.08,.32,3.24,i===0||i===4?dark:blueM)
 let goldLine=ring(g,r*.85,.23,1.47,amber)
 return {g,rim,band,goldLine,a}
 })
 const curl=[0,1,2].map(i=>patch(3,24,i===1?warm:material('#fff9db')))
 const reed=tex(art(768,96,({box,c,line,bloom})=>{box(0,0,768,96,'#133e4c');for(let i=0;i<12;i++){let x=i*64;line([[x,50],[x+32,20],[x+64,50],[x+32,80],[x,50]],gold,3);bloom(x+32,50,13,cream)}
 box(0,3,768,4,gold);box(0,89,768,4,gold)}))
 let hinges=[-1,1].map(s=>patch(3,1,material('white',reed)))
 const strips=Array.from({length:5},(_,i)=>patch(10,1,material(i%2?'#eed7ac':'#fffaf0')))
 const binding=patch(60,3,material('white',reed))
 function draw(m,state){
 const {deg,n,p,mode,clock=0,pulse=0}=state,{gate,v,S,C,map}=m,vis=!mode&&gate>.045,white=mode===1
 let f=gate*ease((deg-65)/110)
 ribbon.visible=deg>36
 const wind=pulse*.18+Math.sin(clock*1.9)*.017
 for(let i=0;i<2;i++){
 let side=i*2-1,a=trees2[i],g=lamps[i];a.visible=vis
 if(vis)a.write((u,j)=>m.card(111*side,-61,74,100,u-.5,j,1,-.04+wind*.12))
 g.visible=vis
 g.position.set(...m.card(side*86,-51,1,94,0,.76))
 g.rotation.x=pi/2*(1-gate);g.rotation.z=side*(wind+.086*Math.sin(v*pi*3));g.scale.setScalar(.86*gate)
 let q=foliageShade[i];q.visible=vis;q.position.set(...map(112*side,.54,-59))
 let a1=scrolls[i];a1.visible=vis
 if(vis)a1.write((u,j)=>m.card(63*side,-89,10.5,75,u-.5,.08+.9*j,1,.01))
 }
 plaque.visible=vis
 if(vis)plaque.write((u,j)=>m.card(0,-87,47,94,u-.5,.67+.15*j,1,.01))
 foot.visible=mode!==2&&gate>.1;foot.position.set(...map(0,.51,21+(2-n)*9));foot.scale.z=.7+n*.16
 characterShade.forEach((a,i)=>{
 let [x,z]=cast[i];a.visible=vis&&(n>0||v>[0,.12,.31,.53,.24,.61][i]);a.position.set(...map(x,.34,z+2.4))})
 dishes.forEach(({g,band,goldLine,a},i)=>{
 let k=serving(n,v,i)
 g.visible=mode!==2&&gate>.1&&(n===1?i<3&&k>.03:n===2&&k>.03)
 if(!g.visible)return
 let q=m.dish(i,0,0)
 g.position.set(q[0],q[1]-(i===0?3:1)+.07,q[2])
 g.scale.set(S*.975,.7+k*.35,S*(service[i]===0?.72:.975))
 g.rotation.z=C*Math.sign(q[0])*1.2
 band.visible=goldLine.visible=!white
 if(n===1){g.position.y+=4*Math.sin(k*pi);g.scale.z*=k;g.position.z=Math.max(12+g.scale.z*17,g.position.z)}
 else if(i>2){g.scale.y*=k;g.scale.z*=k}
 g.scale.multiplyScalar(ease((gate-.1)/.45))
 })
 curl.forEach((a,i)=>{
 const u=n===1?ease((v-.62)/.29):1
 a.visible=vis&&n>0&&u>.02
 if(a.visible)a.write((r,j)=>{
 let q=m.dish(0,0,0),h=j*(16+8*(i%2))*u
 let b=clock*2.3+i*.54+v*4+j*7
 return [q[0]+(i-1)*5+2.2*Math.sin(b)+(r-.5)*(1-j*.7)*1.05,q[1]+6+h,q[2]-2+1.9*Math.cos(b)+r*.4]})
 })
 for(let {a,x,z,h,seed,r} of garnets){
 let t=clamp(v*1.8-seed*.8),y=n===2&&v>0&&v<1?h*4*t*(1-t):0
 a.visible=vis&&!(x>88&&z>21)&&!(x< -85&&z>18)&&!(x>97&&z< -32)
 if(a.visible)a.write((u,j)=>{
 let X=Math.sin(pi*j)**.6*(u-.5)*r*1.38,Z=(j-.5)*r*1.82,angle=seed*22+t*5
 return map(x+Math.cos(angle)*X+Math.sin(angle)*Z+Math.sin(y*.13)*4,.56+y+.65*u*u,z-Math.sin(angle)*X+Math.cos(angle)*Z+y*.26)})}
 for(let [i,a] of strips.entries()){
 a.visible=deg>35;a.write((u,j)=>map((u-.5)*301,-.25-i*.64-j*.49,105+i*.05))}
 binding.visible=!white&&deg>10;binding.write((u,j)=>map((u-.5)*306,-3.1-1.14*j,107.9))
 hinges.forEach((a,i)=>{a.visible=vis&&n<2;if(a.visible)a.write((u,j)=>map(84+i*27+u*7,1.24,56+24*j))})
 }
 return draw
}
