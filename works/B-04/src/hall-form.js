import * as T from 'three';
const V=(x,y,z)=>new T.Vector3(x,y,z);
const {sin,cos,abs,sqrt,PI}=Math, turn=PI*2;
import {buildTracery} from './tracery.js';
const mix=(a,b,x)=>a+(b-a)*x;
const RGB=(hex,y=1)=>new T.Color(hex).multiplyScalar(y);
const up=V(0,1,0);
let seed;
function rnd(){seed=seed*16807%2147483647;return seed/2147483647}
function dice(a,b){return mix(a,b,rnd())}
function pick(a){return a[Math.floor(rnd()*a.length)]}
function group(parent,name,label){
 const g=new T.Group();g.name=name;g.userData.label=label;parent.add(g);return g
}
class Sheet {
 constructor(parent,name,tile='',roughness=.76,metalness=0,scale=1){
   this.pos=[];this.uv=[];this.rgb=[];this.tri=[];
   this.parent=parent;this.name=name;
   const m=this.m=new T.MeshStandardMaterial({vertexColors:true,roughness,metalness,side:T.DoubleSide});
   m.name=name+'PBR';m.userData.tile=tile;m.normalScale.setScalar(scale)
 }
 vert(p,u,v,c){
   const i=this.pos.length/3;
   this.pos.push(p.x,p.y,p.z);this.uv.push(u,v);this.rgb.push(c.r,c.g,c.b);
   return i
 }
 patch(n,m,fn,rev=false){
   const off=this.pos.length/3;
   for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
     this.vert(...fn(i/n,j/m,i,j));
     if(i&&j){
       const d=off+(n+1)*j+i,a=d-1,b=d-1-n,c=b-1;
       if(rev)this.tri.push(c,d,b,c,a,d);
       else this.tri.push(c,b,d,c,d,a)
     }
   }
 }
 finish(){
   const g=new T.BufferGeometry();
   for(const [name,data,width]of[['position',this.pos,3],['color',this.rgb,3],['uv',this.uv,2]])
     g.setAttribute(name,new T.Float32BufferAttribute(data,width));
   g.setIndex(this.tri);g.computeVertexNormals();
   const mesh=new T.Mesh(g,this.m);mesh.name=this.name;this.parent.add(mesh);
   this.pos=this.rgb=this.tri=this.uv=null;return mesh
 }
}

// A continuous ribbon of cross sections. The tangent frame carries rope, post and root grain.
function pipe(o,curve,radius,n,m,color){
 const rows=[];let edge;
 for(let i=0;i<=n;i++){
   const t=i/n,d=curve(Math.min(t+.001,1)).sub(curve(Math.max(0,t-.001))).normalize();
   if(!edge)edge=abs(d.y)<.89?up:V(1,0,0);
   const side=d.clone().cross(edge).normalize();
   edge=side.clone().cross(d).normalize();
   rows.push([curve(t),edge,side])
 }
 o.patch(n,m,(t,v,i)=>{
   const [p,x,z]=rows[i],a=v*turn,r=typeof radius==='function'?radius(t,a):radius;
   return [p.clone().addScaledVector(x,r*cos(a)).addScaledVector(z,r*sin(a)),t,v,typeof color==='function'?color(t,a):color]
 },true)
}
function line(o,a,b,r,steps,c){
 pipe(o,t=>a.clone().lerp(b,t),r,1,steps,c)
}
function ring(o,p,r,w,c,n=22,slope=0){
 pipe(o,t=>p.clone().add(V(r*cos(turn*t),slope*t,r*sin(turn*t))),w,n,6,c)
}
function revolved(o,p,rows,c,n=26){
 o.patch(n,rows.length-1,(u,t,i,j)=>{
   const [h,r]=rows[j],a=turn*u;
   return [p.clone().add(V(cos(a)*r,h,sin(a)*r)),t,u,typeof c==='function'?c(t,a):c]
 },true)
}
function stone(o,p,rx,ry,rz,c,n=7,m=4){
 const seed=dice(0,6.28);
 o.patch(n,m,(u,v)=>{
  const a=turn*u,b=(v-.5)*PI*.99,t=.96+.1*sin(seed+3*a+5*v)+.046*cos(4*a-3*v);
  return[p.clone().add(V(rx*t*cos(a)*cos(b),ry*t*sin(b),rz*t*sin(a)*cos(b))),u,v,c.clone().multiplyScalar(.46+.49*v+.09*sin(seed+2*a))]
 },true)
}
function face(o,a,b,c,d,col,m=1){
 const i=o.vert(a,0,0,col),u=a.distanceTo(b)*m,v=b.distanceTo(c)*m;
 // Keep bedding horizontal on the sides of weathered ashlar.
 const side=abs(a.y-b.y)>Math.hypot(a.x-b.x,a.z-b.z);
 if(side){o.vert(b,0,u,col);o.vert(c,v,u,col)}
 else{o.vert(b,u,0,col);o.vert(c,u,v,col)}
 o.tri.push(i,i+1,i+2);
 if(d){o.vert(d,side?v:0,side?0:v,col);o.tri.push(i,i+2,i+3)}
}
function brick(o,x,y,z,w,h,d,c,b=.035,erode=1,yaw=0){
 b=Math.min(b,w*.19,h*.23,d*.19);
 const sx=cos(yaw),sz=sin(yaw),P=(a,g,f)=>V(x+a*sx+f*sz,y+g,z-a*sz+f*sx);
 const cw=w*.5,cd=d*.5,ch=h*.5,r=b*1.42,wear=Array.from({length:8},()=>dice(.13,.96)*erode);
 const layers=[[-ch,b],[-ch+b,0],[ch-b,0],[ch,b]],points=[];
 for(let j=0;j<4;j++){
  const [u,e]=layers[j],a=cw-e,v=cd-e,t=r-.49*e;
  points.push([[-a+t,-v],[a-t,-v],[a,-v+t],[a,v-t],[a-t,v],[-a+t,v],[-a,v-t],[-a,-v+t]].map(([xx,zz],i)=>{
    const k=(wear[i]*.4+erode*dice(0,.07))*b;
    return P(xx-k*Math.sign(xx),u-k*.27*Math.sign(u),zz-k*Math.sign(zz))
  }))
 }
 for(let j=0;j<3;j++)for(let i=0;i<8;i++){
  const k=(i+1)%8,aa=points[j],bb=points[j+1],tone=c.clone().multiplyScalar([.78,1,1.14][j]*(1+erode*dice(-.065,.065)));
  face(o,aa[i],bb[i],bb[k],aa[k],tone,.65)
 }
 for(const j of [0,3]){
  const row=points[j],C=c.clone().multiplyScalar(j===3?1.02:.71);
  const ids=row.map(p=>o.vert(p,(p.x-p.z*.08)*.58,(p.z+.11*p.x)*.58,C));
  for(let n=1;n<7;n++)if(j===0)o.tri.push(ids[0],ids[n],ids[n+1]);else o.tri.push(ids[0],ids[n+1],ids[n])
 }
}

// z = 0 is the centreline of the window wall. The viewer sees the +z eave.
const tint=(hex,v=.1)=>RGB(hex,dice(1-v,1+v));
const timber=()=>tint(pick([0x783f2b,0x673221,0x65301f,0x733823]),.17);
const grey=()=>tint(pick([0x8d9190,0x989d9a,0xb2b1a6,0x9b9c95]),.1);
const shale=()=>tint(pick([0x697172,0x747d7d,0x717879,0x6a7072,0x616a6c]),.13);
function bar(o,x,y,z,w,h,d,c,ang=0){
 const a=cos(ang),b=sin(ang);
 const q=o=>o?1:-1;
 const v=Array.from({length:8},(_,i)=>V(x+.5*(q(i&1)*w*a+q(i&4)*d*b),y+.5*h*q(i&2),z+.5*(q(i&4)*d*a-q(i&1)*w*b)));
 for(const [a,b,c1,d]of [[4,5,7,6],[1,0,2,3],[0,1,5,4],[6,7,3,2],[5,1,3,7],[0,4,6,2]])face(o,v[a],v[b],v[c1],v[d],c,.86)
}
function base(o,m,stoneLayer){
 // Three courses are cut short on the public side, leaving room for two dressed stone steps.
 const c=RGB(0x666563);
 bar(m,0,-.666,0,14.29,.285,5.096,c);
 function coursed(start,end,y,w,h,d,interval,maker,build){
   const n=Math.round((end-start)/interval);
   for(let j=0;j<n;j++){
     const a=mix(start,end,j/n),b=mix(start,end,(j+1)/n);
     build((a+b)*.5,y,b-a-.0034,h,d,maker())
   }
 }
 for(const sign of [-1,1]){
   let a=-7.2;
   while(a<7.2-.01){
    let b=a+dice(.52,1.56);if(7.2-b<.46)b=7.2;
    brick(stoneLayer,(a+b)*.5,-.666,sign*2.46,b-a-.004,.303,.279,tint(pick([0x6e716f,0x626769,0x777977]),.11),.015,.92);
    a=b
   }
   for(let i=0;i<5;i++)brick(stoneLayer,sign*7.075,-.666,-1.848+i*.924,.25,.302,.918,tint(0x797c7b,.2),.013);
   // Stretcher courses of blue bedding, interrupted at the steps.
   for(let j=0;j<2;j++){
    const depth=sign>0?2.157:-2.525;
    coursed(-7.16,7.16,-.165+j*.056,0,.054,.117,.246,shale,(x,y,w,h,d,c)=>{
      bar(o,x,y,depth,w,h,d,c)
    });
    coursed(-2.463,2.095,-.165+j*.056,0,.054,.125,.243,shale,(z,y,d,h,w,c)=>{
      bar(o,sign*7.092,y,z,w,h,d,c)
    })
   }
 }
 bar(m,0,-.388,-.01,14.371,.211,5.155,RGB(0xbab19d));
 bar(m,0,-.252,-.097,14.342,.106,4.939,RGB(0xc1baad));
 bar(o,0,-.129,-.18,14.256,.143,4.698,RGB(0x484949));
 // Narrow exposed aggregate lenses within the rammed edge.
 for(let j=0;j<240;j++){
   const x=dice(-7.15,7.15),y=dice(-.484,-.31);
   stone(stoneLayer,V(x,y,2.565),dice(.009,.034),dice(.006,.021),.009,tint(0xa79e90,.35),5,3)
 }
 for(let j=0;j<3;j++){
   const course=1.765+.319*j;
   const h=.086+j*.014;
   const level=j===0?.006:j===1?-.089:-.181;
   coursed(-7.196,7.196,level-h*.5,0,h,j===0?.392:j===1?.294:.285,1.03+j*.15,grey,(x,y,w,h,d,c)=>{
      brick(stoneLayer,x,y,course,w,h,d,c,.008,.57)
   });
   if(j>0)bar(o,0,level-.107,course,14.303,.142,.258,RGB(0x6b7170))
 }
}
function polygons(p,axis,edge,sign){
 if(!p.length)return p;
 let a=p[p.length-1],z=(a[axis]-edge)*sign,r=[];
 for(const b of p){
   const w=(b[axis]-edge)*sign;
   if((w>=0)!==(z>=0))r.push(a.map((q,i)=>mix(q,b[i],z/(z-w))));
   if(w>=0)r.push(b);
   a=b;z=w
 }
 return r
}
// L-shaped pairs on a 2 × 1 module. Clip the final course to the curb.
function walk(o){
 const z0=.186,z1=1.574,x0=-7.17,x1=7.17,S=.124,r=1/sqrt(2);
 const cut=(a,b,w,d)=>{
   let p=[[a,b],[a+w,b],[a+w,b+d],[a,b+d]].map(([x,z])=>[r*S*(x+z)+.053,r*S*(z-x)+.892]);
   p=polygons(polygons(polygons(polygons(p,0,x0,1),0,x1,-1),1,z0,1),1,z1,-1);
   if(p.length<3)return;
   const area=p.reduce((sum,[x,z],i)=>sum+x*p[(i+1)%p.length][1]-z*p[(i+1)%p.length][0],0);
   if(area<.000085)return;
   const x=p.reduce((s,v)=>s+v[0],0)/p.length,z=p.reduce((s,v)=>s+v[1],0)/p.length;
   const y=dice(-.0015,.001),c=tint(pick([0x989c9a,0x949a98,0x98a1a1,0x8a9192,0x838888,0xa3a5a2]),.14);
   const side=c.clone().multiplyScalar(.56);
   const rows=[[-.059,.988],[y-.0038,.988],[y,.956]].map(([h,t])=>p.map(([u,v])=>V(mix(x,u,t),h,mix(z,v,t))));
   const top=rows[2].map(q=>o.vert(q,q.x*.91+.06*q.z,q.z*.917,c));
   for(let j=1;j<p.length-1;j++)o.tri.push(top[0],top[j+1],top[j]);
   for(let i=0;i<p.length;i++){
     const k=(i+1)%p.length;
     for(let j=0;j<2;j++)face(o,rows[j][i],rows[j+1][i],rows[j+1][k],rows[j][k],j?c:side)
   }
 };
 for(let i=-48;i<=48;i++)for(let j=-48;j<=48;j++)if((i+j)%4===0){
   cut(i,j,2,1);cut(i+2,j,1,2)
 }
}
// Hand-finished, quiet lime planes. Subdivision supports runtime patina and short-range AO.
function wall(p,g){
 const white=RGB(0xfffcf2);
 function rect(x0,x1,y0,y1){
   const w=x1-x0,h=y1-y0;
   for(const sign of [-1,1]){
    p.patch(Math.max(1,Math.round(w/.051)),Math.max(1,Math.round(h/.051)),(u,v)=>{
       const x=x0+w*u,y=y0+h*v;
       return [V(x,y,sign*.12),x*.64,y*.64,white]
    },sign<0);
    const y=sign>0?y1:y0,x=sign>0?x1:x0;
    face(p,V(x0,y,.12*sign),V(x1,y,.12*sign),V(x1,y,-.12*sign),V(x0,y,-.12*sign),white);
    face(p,V(x,y0,.12*sign),V(x,y0,-.12*sign),V(x,y1,-.12*sign),V(x,y1,.12*sign),white)
   }
 }
 const x=6.975;
 rect(-x,x,0,.94);rect(-x,x,1.92,3.603);
 let prev=-x;
 for(let i=0;i<12;i++){
   const mid=(i-5.5)*1.12;
   rect(prev,mid-.49,.94,1.92);prev=mid+.49
 }
 rect(prev,x,.94,1.92);
 for(const sign of [-1,1]){
   for(let i=0;i<49;i++){
     let a=-.12;
     for(const width of (i%2?[.118,.122]:[.24])){
       bar(g,sign*7.03,.037+.0735*i,a+width*.5,.121,.071,width-.002,shale());
       a+=width
     }
   }
   for(let i=0;i<12;i++){
     const x=(i-5.5)*1.12;
     brick(g,x,.427,sign*.145,1.118,.048,.092,grey(),.006,.29)
   }
   bar(g,0,.018,sign*.144,14.061,.036,.079,RGB(0x464b4d))
 }
}

const canopy=z=>3.8-.52*z+.036*z*z;
function structure(wood,slate,stoneLayer,trim){
 const dark=RGB(0x432520),seal=RGB(0x814227),dull=RGB(0x292a2a),tone=RGB(0xc69252);
 const front=1.805;
 for(const x of [-6.72,-3.36,0,3.36,6.72]){
   const foot=V(x,.007,front),c=grey();
   revolved(stoneLayer,foot,[[0,.201],[.023,.202],[.03,.19],[.049,.19],[.052,.179],
     [.065,.168],[.076,.142],[.084,.141],[.091,.157],[.105,.165],[.124,.163],
     [.147,.151],[.16,.136],[.168,.123],[.186,.123],[.188,.104]],c,28);
   ring(stoneLayer,foot.clone().add(V(0,.041,0)),.189,.005,grey());
   revolved(wood,foot,[[.18,.102],[.198,.113],[.216,.114],[.23,.106],[1.26,.101],
    [2.25,.099],[2.35,.11],[2.49,.11]],timber(),24);
   for(const y of [.302,2.302])revolved(trim,foot,[[y-.019,.104],[y-.015,.11],[y+.015,.11],[y+.019,.104]],dull,24);
   for(const [j,w] of [.235,.266,.412,.535].entries()){
     brick(wood,x,2.391+j*.063,front,w,.064,.246+.018*j, j%2?dark:seal,.006,.3);
   }
   // Pierced triangular knee braces terminate in double moulded ends.
   for(const sign of [-1,1]){
     if(Math.abs(x+sign*.63)>7)continue;
     const arc=t=>V(x+sign*(.081+.567*t),2.029+.431*sin(t*1.461),front);
     pipe(wood,arc,t=>.036-.003*sin(t*PI),14,8,seal);
     pipe(wood,t=>arc(t).add(V(0,.017,.029)),.0065,14,6,RGB(0xb97443));
     for(let j=0;j<3;j++){
       const p=arc(.103+j*.129);
       bar(wood,p.x,(p.y+2.489)*.5,p.z,.034,2.49-p.y,.064,seal)
     }
     brick(wood,x+sign*.39,2.52,front,.418,.059,.174,seal,.012,.15);
     for(const q of [-1,1]){
       bar(wood,x+sign*.335,2.58,front+q*.071,.139,.12,.053,dark);
       bar(wood,x+sign*.339,2.586,front+q*.099,.151,.012,.013,seal)
     }
   }
   // Shallow tie beam crossing the aisle and rising above the wall plate.
   bar(wood,x,2.643,1.041,.162,.15,1.924,timber());
   bar(wood,x,2.801,.428,.184,.239,.178,dark);
   bar(wood,x,2.971,.369,.259,.098,.517,timber());
   bar(wood,x,3.132,.358,.14,.233,.14,seal);
   line(wood,V(x,2.672,1.24),V(x,3.252,.346),.05,10,seal);
   for(const j of [-1,1])line(wood,V(x+.045*j,2.696,.465),V(x+.045*j,2.928,1.089),.045,10,seal);
   // End-grain pins in the tie plate.
   for(let j=-1;j<=1;j++){
    const z=front+.166;
    line(trim,V(x+.127*j,2.579,z-.028),V(x+.127*j,2.579,z),.019,9,tone)
   }
 }
 bar(wood,0,2.632,front,14.134,.128,.205,dark);
 bar(wood,0,2.556,front,14.127,.027,.22,timber());
 for(const z of [.10,.69,1.23,1.85]){
   const y=canopy(z)-.205;
   line(wood,V(-7.143,y,z),V(7.143,y,z),.084,20,timber());
   for(const s of [-1,1]){
     line(wood,V(s*7.122,y,z),V(s*7.151,y,z),.085,18,seal);
     line(trim,V(s*7.142,y,z),V(s*7.158,y,z),.033,12,RGB(0x735136));
     const o=V(s*7.153,y,z);
     pipe(wood,t=>o.clone().add(V(0,.067*sin(t*turn),.067*cos(t*turn))),.015,17,6,dark)
   }
 }
 // Exposed soffit, with shallow curvature and the continuous fascia at the drip line.
 for(let i=0;i<15;i++){
   const z0=i*2.115/15,z1=(i+1)*2.115/15-.0013,c=timber();
   for(const q of [0,1]){
     const p=(u,v)=>V(mix(-7.12,7.12,u),canopy(v)-.026-.045*q,v);
     if(q)face(wood,p(0,z0),p(1,z0),p(1,z1),p(0,z1),c,.72);
     else face(wood,p(0,z1),p(1,z1),p(1,z0),p(0,z0),c,.72);
     const layer=v=>V(mix(-7.12,7.12,q),canopy(v)-.026,v);
     face(wood,layer(z0),layer(z1),p(q,z1).setY(canopy(z1)-.071),p(q,z0).setY(canopy(z0)-.071),dark,.72)
   }
 }
 for(const [z,h,w]of [[2.09,.107,.051],[2.064,.069,.029],[2.105,.034,.046]]){
   bar(wood,0,canopy(z)-h*.5-.042,z,14.273,h,w,timber())
 }
 bar(slate,0,3.629,-.124,14.227,.145,.33,shale());
 bar(slate,0,3.703,-.173,14.338,.041,.394,RGB(0x33393a));
 bar(slate,0,3.752,-.085,14.308,.082,.364,RGB(0x424849));
 // Crown and lifted end caps cut in relief, without repeating the runtime tiles.
 for(let i=0;i<63;i++){
   const x=mix(-7.156,7.156,(i+.5)/63),t=x/7.156;
   const crest=.059*t**10;
   bar(slate,x,3.838+crest,-.025,.225,.102,.21,tint(0x323638));
   bar(slate,x,3.885+crest,-.025,.226,.055,.258,tint(0x303235))
 }
 for(const sign of [-1,1]){
   const arc=t=>V(sign*(6.847+.323*t),3.805+.144*t*t,-.033);
   pipe(slate,arc,t=>.053-.022*t,16,10,RGB(0x292d2c));
   pipe(slate,t=>V(sign*(7.077+.063*t),canopy(2.136*t)+.016,2.136*t),.054,20,10,RGB(0x414649))
 }
 // A single, quiet patinated bronze bell under the eave.
 const bell=V(5.62,2.197,2.04);
 line(trim,bell,V(5.62,2.774,2.04),.0043,7,dull);
 revolved(trim,bell,[[0,.072],[.012,.072],[.021,.059],[.054,.05],[.088,.042],[.103,.028],[.112,.009]],RGB(0xa88a59),24);
 ring(trim,bell.clone().add(V(0,.019,0)),.061,.004,tone);
 line(trim,V(5.62,2.21,2.04),V(5.62,2.085,2.04),.0038,7,tone);
 stone(trim,V(5.62,2.12,2.04),.014,.02,.014,tone,9,5);
 bar(trim,5.62,2.055,2.04,.034,.113,.005,RGB(0x506751),-.3)
}
function garden(soil,foliage,rocks){
 // The rear bed is a dry slope of compacted earth. Only the front planting pockets break the paving.
 bar(soil,0,-.034,-1.383,14.298,.071,2.385,RGB(0x726751));
 for(let j=0;j<15;j++)brick(rocks,(j-7)*.953,-.016,-2.444,.95,.113,.213,grey(),.012);
 for(let i=0;i<130;i++){
   const x=dice(-7,7),z=dice(-2.31,-.343);
   stone(rocks,V(x,.014,z),dice(.012,.079),dice(.018,.041),dice(.021,.057),grey(),5,3)
 }
 const beds=[[-6.35,1.84],[6.44,1.58],[-5.36,-1.32],[4.7,-1.46],[.18,-1.91]];
 for(const [x,z] of beds){
   const front=z>0,rx=front?.338:.922,rz=front?.49:.693;
   stone(soil,V(x,.013,z),rx,.058,rz,tint(0x64563a),14,6);
   for(let j=0;j<24;j++){
     const a=j*turn/24,f=dice(.83,1);
     const p=V(x+rx*f*cos(a),.017,z+rz*f*sin(a));
     stone(rocks,p,dice(.023,.079),dice(.036,.098),dice(.028,.059),grey(),6,3)
   }
   for(let i=0;i<32;i++){
     const s=dice(.26,.94),a=dice(0,turn);
     const p=V(x+rx*s*cos(a),.049,z+rz*s*sin(a));
     stone(foliage,p,dice(.046,.158),dice(.022,.082),dice(.041,.114),tint(pick([0x708236,0x797432,0x535d1e,0x697327]),.2),6,3);
     for(let j=0;j<6;j++){
       const r=dice(0,turn),w=.0064,h=dice(.046,.172),v=dice(.021,.081);
       const d=V(w*cos(r),0,w*sin(r));
       const mid=p.clone().add(V(v*.55*sin(r),h*.72,-v*.55*cos(r)));
       face(foliage,p,mid.clone().sub(d),p.clone().add(V(v*sin(r),h,-v*cos(r))),mid.clone().add(d),tint(0xa4af51,.36))
     }
   }
 }
}
export function carve(){
 seed=2404;
 const root=new T.Group();root.name='Corridor';
 const g=group(root,'Foundation','三层干式台基'),h=group(root,'WindowWall','粉墙与端砌'),f=group(root,'Portico','木作复廊');
 const ash=new Sheet(g,'Plinth','stone',.84,0,.97),block=new Sheet(g,'Bedding','blue',.88,0,.7);
 const earth=new Sheet(g,'RammedEarth','earth',.92,0,1.13),pave=new Sheet(g,'Herringbone','blue',.758,0,.61);
 const lime=new Sheet(h,'Limewash','lime',.904,0,.94),masonry=new Sheet(h,'ReturnBrick','blue',.877,0,.8);
 const woods=new Sheet(f,'Joinery','oak',.76,0,.71),roof=new Sheet(f,'Eaves','blue',.764,0,.52);
 const trims=new Sheet(f,'WindChime','',.42,.63),soil=new Sheet(g,'BambooBeds','earth',.95,0,.83);
 const ground=new Sheet(g,'Moss','',.87);
 base(block,earth,ash);walk(pave);wall(lime,masonry);structure(woods,roof,ash,trims);garden(soil,ground,ash);
 for(const item of [ash,block,earth,pave,lime,masonry,woods,roof,trims,soil,ground])item.finish();
 root.add(buildTracery());
 return root
}
