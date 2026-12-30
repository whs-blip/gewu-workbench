// All public dimensions in mm. The Blender bridge converts to metres.
import {RoundedBoxGeometry} from './runtime/addons/geometries/RoundedBoxGeometry.js'
export const positions={
 shelf:[[0,0,0],[0,-350,0]], duck:[[-188,91,14],[-205,0,40]], lamp:[[-22,0,-20],[-60,0,-139]], opera:[[171,83,-24],[194,0,-125]],
 silk:[[-148,1,152],[-124,1,145]], bowl:[[53,0,150],[122,0,103]], bench:[[222,0,156],[222,-160,156]]
}
export const surfaces={
 walnut:[0xd9b6a0,.44,0,'wood'],oak:[0xc8a287,.47,0,'wood'],sable:[0x73544a,.41,0,'wood'], honey:[0xf7d9a0,.44,0,'wood'],ebony:[0x472f29,.38,0,'wood'],gold:[0xdeb575,.32,.85],pale:[0xebdcc1,.34,.85],bronze:[0xa27448,.385,.81],copper:[0xad5332,.35,.6],lacquer:[0x9f301d,.27],black:[0x17110f,.28],jade:[0xa3c4ae,.22],rim:[0xb5d4be,.2],blue:[0x446559,.21],paper:[0xfff6de,.78,0,'paper'],fabric:[0xffffff,.76,0,'brocade'],cord:[0x8d2217,.62],
 board:[0x155b55,.6],signal:[0xffa137,.4],mint:[0x57edd3,.28],red:[0xfa4939,.32],gilt:[0xf2ab49,.39],wing:[0x583425,.4,0,'wood']
}
export function make(T){
 const out={},V=(...a)=>new T.Vector3(...a),tau=Math.PI*2, Y=V(0,1,0),pi=Math.PI
 let part
 function put(m,g,x=0,y=0,z=0,q=null){
  let id=part+'__'+m,b=out[id]??=( {p:[],n:[],u:[],i:[]}),k=b.p.length/3
  if(q?.isQuaternion)g.applyQuaternion(q);else if(q)g.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(...q)))
  g.translate(x,y,z)
  let {position:p,normal:n,uv:u}=g.attributes
  for(let i=0;i<p.count;i++){
   let a=p.getX(i),h=p.getY(i),c=p.getZ(i),nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i)
   b.p.push(a,h,c); b.n.push(nx,ny,nz)
   let typ=surfaces[m][3]
   if(typ==='wood'){
    let side=Math.abs(nx)>.72,top=Math.abs(ny)>.65
    const scale=part==='shelf'?620:part==='duck'||part==='head'?251:409
    let vertical=Math.abs(ny)<.18&&part==='opera'&&Math.abs(a)>97&&h>20&&h<139
    b.u.push((vertical?h:side?c:a)/scale+z*.017+x*.00079,(vertical?a:top?c:h)/scale+y*.013+z*.0037)
   }else b.u.push(u?.getX(i)||0,u?.getY(i)||0)
  }
  if(g.index)for(let j of g.index.array)b.i.push(k+j);else for(let i=0;i<p.count;i++)b.i.push(k+i)
  g.dispose()
 }
 const box=(m,x,y,z,w,h,d,r=0,q)=>put(m,r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),x,y,z,q)
 const rod=(m,a,b,r,t=r,n=12)=>{let v=V(...b).sub(V(...a));put(m,new T.CylinderGeometry(t,r,v.length(),n),...(V(...a).lerp(V(...b),.5).toArray()),new T.Quaternion().setFromUnitVectors(Y,v.normalize()))}
 const disk=(m,x,y,z,r,h,t=r,n=52)=>rod(m,[x,y-h/2,z],[x,y+h/2,z],r,t,n)
 const ball=(m,x,y,z,a,b=a,c=a,q,n=20)=>put(m,new T.SphereGeometry(1,n,Math.max(6,n/2|0)).scale(a,b,c),x,y,z,q)
 const ring=(m,x,y,z,r,w,rot=[pi/2,0,0],n=64)=>put(m,new T.TorusGeometry(r,w,8,n),x,y,z,rot)
 const turn=(m,x,y,z,points,n=64)=>put(m,new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),n),x,y,z)
 const path=(m,pts,r=1,ns=22,seg=7)=>put(m,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>V(...a))),ns,r,seg,false))
 function frame(m,x,y,z,w,h,t,d,r=0){
  for(let s of [-1,1]){box(m,x,y+s*(h-t)/2,z,w,t,d,r);box(m,x+s*(w-t)/2,y,z,t,h-2*t,d,r)}
 }
 function screw(x,y,z,s=1){ball('gold',x,y,z,s*1.9,s*1.9,.82*s,null,10);box('sable',x,y,z+.78*s,s*2.1,s*.38,.16,0,[0,0,.68])}
 function plank(x,y,z,w,h,d){
  box('walnut',x,y,z,w,h,d,2);box('gold',x,y+1,z+d/2,w-5,.85,.5)
  box('sable',x,y-h/2-1,z,w-8,2,d-7,.8)
  for(let s of [-1,1]){box('bronze',x+s*(w/2-14),y,z+d/2,25,h-.8,1.2,.45);screw(x+s*(w/2-10),y,z+d/2+.7);screw(x+s*(w/2-21),y,z+d/2+.7)}
 }
 part='shelf'
 plank(0,-12,36,682,24,391);plank(0,-32,36,649,12,365)
 for(let x of [-288,288])for(let z of [-90,175])box('sable',x,-46,z,62,16,66,3)
 for(let [x,w,h,z,d] of [[-195,244,91,-30,220],[181,267,83,-39,211]]){
  plank(x,h-7,z,w,14,d)
  for(let s of [-1,1]){
   let xx=x+s*(w/2-12)
   box('oak',xx,(h-14)/2,z,12,h-14,d-8,1.6)
   box('sable',xx,(h-14)/2,z+d/2-6,17,h-14,9,1)
   box('bronze',xx,12,z+d/2,13,19,1,.4)
   box('gold',xx,h-5,z,8,2,d-2,.6)
   for(let k=0;k<3;k++)box('honey',xx,14+k*20,z+d/2-1,6,9,1)
  }
  box('sable',x,(h-14)/2,z-d/2+7,w-22,h-14,9)
  // Continuous pierced lattice along the open gallery
  for(let i=-4;i<=4;i++){
   let a=x+i*(w-43)/9
   box('walnut',a,(h-14)/2,z+d/2-42,4,h-15,5,.55)
   for(let s of [-1,1]){box('walnut',a+5,(h-14)/2+13*s,z+d/2-42,10,4,5);box('bronze',a+10,(h-14)/2+7*s,z+d/2-42,3,14,4)}
  }
  frame('bronze',x,(h-14)/2,z+d/2-39,w-39,h-15,1.1,2)
  for(let sy of [6,h-20]){box('walnut',x,sy,z+d/2-35,w-31,11,10,1.3);box('honey',x,sy+3,z+d/2-29.9,w-31,.9,.7)}
  for(let si of [-1,1]){
    box('walnut',x+si*(w/2-20),h-20,z+d/2-30,24,11,14,1.4)
    box('bronze',x+si*(w/2-17),h-26,z+d/2-28,15,8,11,1)
    box('walnut',x+si*(w/2-11),6,z+d/2-10,24,9,26,1.7)
  }
 }
 // open-backed moon gate, radial key fret
 const cx=-191,cy=180
 for(let [r,t,m,z] of [[109,7,'walnut',-96],[99,2,'gold',-94],[114,1,'bronze',-91],[94,.7,'pale',-95]])ring(m,cx,cy,z,r,t,[0,0,0],96)
 for(let i=0;i<48;i++){
  let a=tau*i/48
  box('bronze',cx+104*Math.cos(a),cy+104*Math.sin(a),-92,8,1.7,2,0,[0,0,a])
 }
 for(let i of [-1,1]){
  box('sable',cx+i*111,139,-103,12,98,16,2);box('gold',cx+i*111,188,-103,14,5,18,1)
  box('walnut',cx+i*98,106,-98,32,31,23,2)
 }
 // Lingfu, axis of the swivel is just above the shoulder
 // Ring lofts line up with the side view of NPM 1935. Cross sections are design choices.
 function loft(m,rows,n=48,axis=0,z0=0){
  let pos=[],uv=[],idx=[]
  for(let j=0;j<rows.length;j++){
   let [y,x,w,d]=rows[j]
   for(let i=0;i<n;i++){
    let a=tau*i/n,p=x+w*Math.sin(a),z=z0+d*Math.cos(a)
    pos.push(...(axis?[y,p,z]:[p,y,z]));uv.push(i/n,j/(rows.length-1))
    if(j){let b=j*n+i,c=j*n+(i+1)%n
     if(axis)idx.push(b-n,b,c-n,c-n,b,c)
     else idx.push(b-n,c-n,b,c-n,c,b)
    }
   }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx);g.computeVertexNormals();put(m,g)
 }
 part='duck'
 for(let s of [-1,1]){
  disk('bronze',4,11,9*s,3.5,17,3,20)
  for(let h of [3,6,14,16,18])disk(h===14?'gold':'bronze',4,h,9*s,4.05,1.3,4.15,20)
  ball('bronze',2,2,9*s,8,2.2,4.8)
  for(let i=-1;i<=1;i++){
   let tip=[-12+Math.abs(i)*2,1.1,s*9+i*5]
   path('bronze',[[3,4,s*9],[-4,2,s*9+i*2],tip],1.02,7)
  }
 }
 loft('walnut',[[16,3,0,0],[17,3,13,13],[19,3,23,19],[22,3,30,24],[26,3.7,34,27],[32,5.3,37.3,28.6],[38,6.2,38.5,29],[42,6.6,38.5,28.7],[48,5,35,26.5],[54,4,31,23.5],[59,5,25,20],[62,6,20,18],[64,6,0,0]])
 // The phoenix scrolls lie on the wing instead of floating over it.
 for(let s of [-1,1]){
  const X=9,Y=37,rz=(x,y)=>s*(16.75+12.12*Math.sqrt(Math.max(.021,1-((x-X)/31.4)**2-((y-Y-.115*(x-X))/16.3)**2))+.17)
  ball('walnut',X,Y,16.75*s,31,16,12.15,[0,0,.115],42)
  const line=(m,p,r,n=34)=>path(m,p.map(([x,y])=>[x,y,rz(x,y)]),r,n,6)
  for(let [r,m,w] of [[.933,'bronze',.49],[.87,'pale',.21]]){
   let v=[];for(let i=0;i<=48;i++){let a=i*tau/48;v.push([X+30*r*Math.cos(a),Y+r*(15*Math.sin(a)+3.5*Math.cos(a))])}line(m,v,w,62)
  }
  for(let [x,y,m] of [[3,36,'gold'],[2.4,36.2,'pale']]){
   let v=[]
   for(let j=0;j<63;j++){let a=j*.139,r=(1.2+j*.15)*(m==='gold'?1:.885);v.push([x+r*Math.cos(a),y+r*Math.sin(a)])}
   v.push([-9,44],[-7,45.5],[2,47],[10,46])
   line(m,v,m==='gold'?.51:.21,74)
  }
  for(let j=0;j<3;j++)line(j===1?'pale':'gold',[[7+j*5,28+j*1.55],[14+j*5,34+j],[20+j*5,39.7],[16+j*5,44],[11+j*5,46]],j===1?.29:.45)
  line('pale',[[-11,30],[-10,38],[-6,44],[4,47],[12,47.6],[17,44]],.31)
  for(const [x,y] of [[-7,44],[13,39],[22,40]])ball('gold',x,y,rz(x,y),1.06)
 }
 for(let j=-3;j<=3;j++){
  const z=j*3.15,r=Math.abs(j)
  loft('oak',[[27,45,.2,.3],[37,49,5.8,2.4],[46,55,7.9,2.8],[55,61,7.5,2.5],[62-r,66,5,2],[66-r,69,1.65,.4]],13,1,z)
  path('bronze',[[32,46,z+1],[45,56,z+1],[60-r,65,z+1],[66-r,69,z]],.61,12,6)
 }
 // Hollow lip, double mouldings and a hinged arch with two pivots
 turn('oak',7,0,0,[[0,50],[28,50],[30,54],[28,58],[22,62],[17,68],[13,73],[12.6,79],[13,82],[17,86],[20,87.5],[20,90],[18.4,90.3],[16,89.5],[12,85],[10,79],[9.5,68],[0,60]])
 disk('black',7,71,0,10,.8)
 for(let [r,y] of [[29.5,55],[27.5,58],[22.5,62],[16.1,69],[13.4,73],[13.1,80],[20,88],[19,90]])ring('bronze',7,y,0,r,.78)
 for(let [count,r,y] of [[40,29,56.8],[24,15,71]]){
  for(let j=0;j<count;j++){
   let a=tau*j/count,x=7+r*Math.sin(a),z=r*Math.cos(a)
   ball('pale',x,y,z,.78,.78,.78,null,8)
   if(!(j%5)){
    for(let h=0;h<5;h++){let b=h*tau/5
     ball('gold',x+Math.cos(a)*1.55*Math.cos(b),y+1.55*Math.sin(b),z-Math.sin(a)*1.55*Math.cos(b),.86,.86,.86,null,7)}
   }
  }
 }
 for(let i of [-1,1]){
  let x=7+i*19
  box('bronze',x,92,0,5,9,5,1);rod('gold',[x,95,-4],[x,95,4],2)
  ring('pale',x,95,0,3.4,.58,[0,0,0])
 }
 for(let [z,m,r] of [[0,'bronze',2.08],[1.8,'pale',.51]])path(m,[[-12,92,z],[-12,100,z],[-9.5,107,z],[-4,110,z],[13,111,z],[21,109,z],[24.8,103,z],[26,93,z]],r,44,10)
 loft('oak',[[35,-18,12,15],[44,-21,11,14],[51,-21,9,11],[57,-19,7.6,9],[65,-17.5,6.6,7.5],[72,-18,6,7],[76,-20.5,5.3,6.8],[80,-22,2,4],[81,-22,.2,.4]])
 for(let [x,h,r] of [[-20.5,44,12.1],[-20.3,49,11.2],[-19,54,9.6],[-18.5,57,8.9]]){
  ring('bronze',x,h,0,r,.73)
  for(let i=0;i<13;i++){let t=i*tau/13;ball('gold',x+r*Math.cos(t),h+.88,r*Math.sin(t),.69,.69,.69,null,7)}
 }
 part='head'
 loft('walnut',[[-65,88,2.1,3.3],[-63,88,3.1,4.4],[-57,84,3.2,5.6],[-50,80,4.6,6.2],[-45,79,7.4,7.5],[-41,78,8.3,8.1],[-36,76,7.1,7.4],[-30,75,6.35,7.1],[-23,76,6.95,7.5],[-19,75,5,6.2],[-16,73,2.6,4]],32,1)
 for(let x of [-34,-31,-25,-23])ring(x===-31?'pale':'bronze',x,75.7,0,7.19,.65,[0,pi/2,0])
 for(let s of [-1,1]){
  ball('bronze',-43,80,s*7.2,3.3,3.3,1.4)
  ball('black',-43.5,80,s*8.1,2.15,2.15,1.2)
  ball('pale',-44,80.6,s*9.05,.45)
  path('gold',[[-62,87,4.6*s],[-54,82,5.7*s],[-46,76.3,7.6*s],[-41,74,7.6*s],[-35,76,7.4*s]],.36,18)
  ball('black',-58,86.3,s*4.2,1.27,.7,.5,[0,0,-.5])
 }
 rod('bronze',[-51,81,0],[-65,89,0],3.65,3.8,24);rod('black',[-65,89,0],[-65.5,89.3,0],2.85,2.85)
 // 24-pitch shade, vented lid and paper cylinder
 part='lamp'
 for(let [y,r,h,m] of [[4,60,8,'sable'],[9,58,2,'gold'],[14,54,10,'walnut'],[22,59,6,'oak'],[26,56,2,'gold'],[213,57,6,'walnut'],[218,61,5,'oak'],[221,60,1.4,'gold'],[225,52,7,'sable'],[231,43,6,'walnut'],[236,22,5,'gold'],[241,13,7,'oak']])disk(m,0,y,0,r,h)
 for(let i=0;i<24;i++){let a=i*tau/24
  rod('oak',[52*Math.sin(a),26,52*Math.cos(a)],[52*Math.sin(a),212,52*Math.cos(a)],1.45,1.45,8)
  box('gold',46*Math.sin(a),229,46*Math.cos(a),1.8,1.2,6,0,[0,a,0])
 }
 for(let j=0;j<14;j++){
  let y=31+j*13.35,r=54+5.5*Math.sin(j*pi/13)
  turn('walnut',0,y,0,[[50,-1.8],[r,-2.7],[r+.7,-2],[r+.7,.5],[51,2],[50,-1.8]])
  ring(j%3===0?'gold':'bronze',0,y-1.5,0,r+.55,.46)
 }
 for(let x of [-1,1])box('oak',56*x,121,0,5,184,6,1)
 ring('bronze',0,239,0,41,2,[0,0,0]);ball('gold',0,248,0,7)
 part='diffuser';disk('paper',0,120,0,50,186)
 part='opera'
 for(let x of [-84,84])box('sable',x,6,0,39,12,70,2)
 for(let s of [-1,1]){box('walnut',0,81+70*s,0,233,16,76,2);box('gold',0,81+72*s,0,235,1.7,77,.6);box('sable',0,81+62*s,0,221,4,73,1)}
 box('oak',0,81,-32,221,134,9,2)
 for(let s of [-1,1]){
  box('walnut',105*s,81,0,13,132,70,1.8)
  for(let y of [27,134])box('bronze',105*s,y,29,15,12,16,1)
  for(let y of [13,149])screw(101*s,y,38,1.22)
  for(let j=0;j<10;j++)box('bronze',s*111.6,40+j*9,0,1,4,43)
 }
 frame('gold',0,81,35,198,121,2,5,.6);frame('lacquer',0,81,31,195,118,4,5)
 for(let x of [-1,1])for(let y of [-1,1]){
  frame('bronze',x*88,81+y*49,19,18,2,39)
  frame('gold',x*88,81+y*49,10,10,1.8,38)
 }
 for(let s of [-1,1]){let x=s*115;rod('gold',[x,150,0],[x,99,0],.9);ball('gold',x,100,0,4.5);disk('cord',x,82,0,5.3,29,2.3,16)}
 part='silk'
 box('sable',0,1,0,238,2,124,1);box('fabric',0,3,0,238,2.8,124,.62)
 for(let s of [-1,1]){
  for(let i=0;i<103;i++)rod(i%4?'honey':'pale',[118*s,3.3,-60+i*1.17],[(125+Math.sin(i*77.12)*1.94)*s,1,-60+i*1.17+.93*Math.sin(i*37)],.38,.23,5)
  for(let i=0;i<4;i++)rod(i%2?'pale':'bronze',[s*(112-i*2),4.6,-60],[s*(112-i*2),4.6,60],.36,.36,6)
 }
 part='bowl'
 turn('jade',0,0,0,[[0,0],[44,0],[46,1],[46,5],[51,6],[58,10],[62,16],[64,24],[65,26],[64,27],[61,27],[60,23],[56,16],[45,11],[0,11]])
 ring('rim',0,26.85,0,63.25,.44)
 ring('blue',0,5,0,46,.75)
 for(let i=0;i<22;i++){let a=tau*i/22
  path('jade',[[-.11,51.7,7],[-.117,57.8,10.2],[-.09,62.6,17.5],[0,64.2,23.5],[.09,62.6,17.5],[.117,57.8,10.2],[.11,51.7,7]].map(([k,r,y])=>[r*Math.sin(a+k),y,r*Math.cos(a+k)]),.51,15,6)}
 part='bench'
 box('sable',0,18,0,179,36,100,5);box('bronze',0,36,0,180,3,101,1.4);box('ebony',0,39,0,175,4,96,1)
 for(let x of [-1,1])for(let z of [-1,1]){disk('gold',81*x,42,40*z,2.5,1.5,2.5,10);box('sable',81*x,42.85,40*z,3,.25,.6)}
 for(let y of [-1,1])box('bronze',0,41,y*30,151,3,2,1)
 for(let x of [-75,0,75])box('bronze',x,41,0,2,3,60,.6)
 // Inspection hardware, deliberately separated from the historical envelope
 for(let [name,y,z,w] of [['duck',42,0,56],['lamp',19,0,74],['opera',56,0,142],['bench',17,0,142],['bowl',7,0,65],['silk',2,0,170]]){
  part=name+'Core';box('board',0,y,z,w,2,27,.7)
  for(let i=-2;i<=2;i++){
   let x=i*w*.16
   box(i?'black':'bronze',x,y+4,z,8,6,9,.8)
   for(let j=0;j<3;j++)box('gold',x-2+j*2,y+1.3,z,1,.7,17)
   ball('mint',x,y+3,10,1.2)
  }
  path('copper',[[-w*.45,y+2,2],[-w*.53,y-8,9],[0,y-12,13],[w*.42,y-4,3],[w*.45,y,0]],1.28)
 }
 part='lampCore'
 disk('gold',0,117,0,5,185)
 for(let i=0;i<8;i++){let a=i*pi/4,x=Math.cos(a)*43,z=Math.sin(a)*43
  rod('bronze',[x,27,z],[x,211,z],1.3,1.3,8)
  for(let j=0;j<12;j++)ball('signal',x,34+j*14.8,z,2.1,2.1,2.1,null,8)
  for(let y of [55,120,185])rod('pale',[x,y,z],[x*50/43,y,z*50/43],.35,.35,5)
 }
 part='duckCore'
 for(let [x,y,z,r] of [[-15,45,12,13],[5,38,12,9],[18,50,12,10]]){
  ring('gold',x,y,z,r,2,[0,0,0],24);rod('copper',[x,y,-14],[x,y,z+4],3)
  for(let i=0;i<12;i++){let a=i*pi/6;rod('bronze',[x,y,z],[x+(r+3)*Math.cos(a),y+(r+3)*Math.sin(a),z],1.2,1.4,6)}
 }
 for(let j=-2;j<=2;j++)box('honey',-29+j*.6,58+j*3.2,0,12,3,15,.5)
 // Normalise full assembled duck envelope including bill, webbed feet and handle.
 let pts=[...Object.entries(out)].filter(([n])=>/^(duck|head)__/.test(n)),lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x)
 for(let [,a] of pts)a.p.forEach((v,i)=>{let k=i%3;lo[k]=Math.min(lo[k],v);hi[k]=Math.max(hi[k],v)})
 for(let [,a] of pts)a.p=a.p.map((v,i)=>{let k=i%3;return (v-lo[k])/(hi[k]-lo[k])*[132,112,58][k]-[66,0,29][k]})
 return out
}
