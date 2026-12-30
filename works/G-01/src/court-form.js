import * as T from 'three';
import {MIRRORS,TARGET,GUARDS,BLOCKS,BRIDGE,GATE} from "./layout.js";
const V=(x,y,z)=>new T.Vector3(x,y,z);
const {sin,cos,abs,sqrt,PI}=Math, turn=PI*2;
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
const bronze=RGB(0xa56a3e),gold=RGB(0xf3bc70),green=RGB(0x3c7868),dark=RGB(0x264441),gilt=RGB(0xd19854);
const clay=[0xcb7042,0xc5663a,0xa95332,0xdd8144,0xdf884b,0xb25e39],tan=[0xe6a562,0xde9654,0xd48549,0xe99d54],slate=[0x57453b,0x5c524c,0x615348,0x4c433e];
const color=(a=clay)=>RGB(pick(a),dice(.89,1.14));
function masonry(g,name){return new Sheet(g,name,'stone',.88,0,.89)}
function alloy(g,name){return new Sheet(g,name,'bronze',.5,.79,.65)}
const at=(p,x,y,z)=>V(p.x+x,p.y+y,p.z+z);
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
function frontRing(o,p,r,w,c,n=36){
 pipe(o,t=>at(p,r*cos(turn*t),r*sin(turn*t),0),w,n,6,c)
}
function frontLathe(o,p,rows,c,n=40){
 o.patch(n,rows.length-1,(u,t,i,j)=>{
   const [z,r]=rows[j],a=turn*u;
   return [at(p,cos(a)*r,sin(a)*r,z),u,t,typeof c==='function'?c(t,a):c]
 })
}
function lug(o,p,r,a,l,b,w,c){
 const h=cos(a),v=sin(a),q=(i,j,k)=>at(p,(r+i)*h-j*v,(r+i)*v+j*h,k);
 const p0=q(0,-b,0),p1=q(l,-b*.78,0),p2=q(l,b*.78,0),p3=q(0,b,0),a0=q(0,-b,w),a1=q(l,-b*.78,w),a2=q(l,b*.78,w),a3=q(0,b,w);
 face(o,a0,a1,a2,a3,c);face(o,p0,p1,a1,a0,c);
 face(o,p1,p2,a2,a1,c);face(o,p2,p3,a3,a2,c);face(o,p3,p0,a0,a3,c);face(o,p3,p2,p1,p0,c)
}
function steps(o,x,z,w,d,rows,c){
 for(const [lo,h,e] of rows)brick(o,x,lo+h/2,z,w+e,h,d+e,c||color(),Math.min(.057,h*.24))
}
function rosette(o,p,r,n=12){
 frontLathe(o,p,[[-.026,.04],[-.026,r],[0,r],[.02,r*.79],[.023,.012]],dark,32);
 for(const [s,b,c] of [[1,.052,gilt],[.84,.021,gold],[.41,.032,gilt]])frontRing(o,at(p,0,0,.021),r*s,r*b,c);
 for(let i=0;i<n;i++)lug(o,at(p,0,0,.035),r*.47,i*turn/n,r*(i%2?.23:.34),r*.055,r*.046,gold);
 stone(o,at(p,0,0,.022),r*.34,r*.34,r*.16,bronze,18,8)
}
function rockFace(o,x0,z0,x1,z1,lo,hi,colors){
 const d=Math.hypot(x1-x0,z1-z0),m=Math.max(3,Math.round((hi-lo)*13)),s=pick([.7,1.9,3.1]);
 const stops=Array.from({length:m+1},(_,j)=>[color(colors),dice(-.038,.019),j===0||j===m?0:dice(-.015,.015)]);
 o.patch(Math.ceil(d*5.4),m,(u,v,i,j)=>{
   const [c,b,dip]=stops[j],x=mix(x0,x1,u),z=mix(z0,z1,u),f=x*.46+z*.71;
   const h=mix(lo,hi,v)+(dip+.024*sin(1.41*f+v)+.022*sin(7*f))*sin(PI*v);
   const jolt=(b+.025*sin(5.7*f+s)+.009*sin(f*11+v*6))*sin(PI*v)*sin(PI*u);
   return [V(x-jolt*(z1-z0)/d,h,z+jolt*(x1-x0)/d),d*u*.38,h*.58,c.clone().multiplyScalar(dice(.83,1.08)+jolt*3)]
 })
}
function earth(land){
 const g=group(land,'Cutaway','岩台 · 剖面'),str=new Sheet(g,'Sediment','strata',.87,0,.95),base=new Sheet(g,'Basalt','basalt',.9,0,1),tile=masonry(g,'Paving'),trim=alloy(g,'Threshold');
 brick(base,0,-3.144,0,12.6,.408,12.2,RGB(0x57483d),.06);
 brick(base,0,-3.385,0,12.28,.086,11.88,RGB(0x262928),.031);
 brick(trim,0,-3.343,0,12.41,.033,12.02,bronze,.01,0);
 brick(base,0,-1.88,-.64,12.55,2.13,10.84,RGB(0x312725),.024);
 brick(str,0,-.643,0,12.55,.36,12.14,RGB(0x91462d),.014);
 for(const s of [-1,1]){
    brick(str,4.69*s,-1.885,5.37,3.14,2.15,1.37,color(),.02);
    for(let j=0;j<6;j++)brick(tile,3.16*s,-2.76+.353*j,5.78,.29,.35,.657,color(tan),.02)
 }
 const runs=[[-6.3,6.1,-3.29,6.1],[3.29,6.1,6.3,6.1],[6.3,6.1,6.3,-6.1],[6.3,-6.1,-6.3,-6.1],[-6.3,-6.1,-6.3,6.1]];
 for(const p of runs){
  rockFace(str,...p,-2.94,-2.31,[0x753f2f,0x693527,0x885238,0xb26741]);
  rockFace(str,...p,-2.31,-1.375,[0x9a4c2d,0xa95b32,0xca7238,0x9d4c29]);
  rockFace(str,...p,-1.375,-.82,[0xbe7440,0x9c542d,0xcb823b,0xe08b46])
 }
 for(const p of [[-6.3,6.1,6.3,6.1],...runs.slice(2)]){
    rockFace(base,...p,-3.295,-2.966,slate);rockFace(str,...p,-.82,-.475,[0xd0904b,0xd68a45,0xd27c38,0xba633d])
 }
 // Flat datum split into ashlar bays with a through opening for the sunken basin.
 for(const [x0,x1,z0,z1]of [[-6.3,6.3,-6.1,.55],[-6.3,6.3,1.65,3.4],[-6.3,-1.4,.55,1.65],[1.4,6.3,.55,1.65]]){
   const rows=Math.round((z1-z0)/.98),D=(z1-z0)/rows;
   brick(str,(x0+x1)/2,-.342,(z0+z1)/2,x1-x0-.004,.291,z1-z0-.004,color(),.017);
   for(let j=0;j<rows;j++){
      const n=Math.round((x1-x0)/1.48)+(j%2),W=(x1-x0)/n;
      for(let i=0;i<n;i++){
        const ground=pick([0xdd9b60,0xe4ab6e,0xd99258,0xe0a26a,0xe2a767,0xe0a569]);
        brick(tile,x0+(i+.5)*W,-.1+dice(-.003,.003),z0+(j+.5)*D,W-.014,.20,D-.012,RGB(ground,dice(.87,1.05)),.018)
      }
   }
 }
 brick(base,0,-.31,1.10,2.82,.364,1.11,RGB(0x31373b),.016);
 for(const sign of [-1,1]){
  brick(base,1.455*sign,-.05,1.1,.11,.154,1.346,RGB(0x434849),.01);
  brick(base,0,-.05,1.10+sign*.607,2.8,.154,.114,RGB(0x45494a),.01);
  brick(trim,0,.031,1.1+sign*.629,2.915,.008,.018,gilt,.001,0);
  for(let i=-9;i<=9;i++)brick(trim,i*.133,.03,1.1+sign*.585,.009,.009,i%3?.025:.054,gold,.002,0)
 }
 for(const {x,z,w,d,h} of BRIDGE){
   brick(tile,x,(h-.63)*.5,z,w-.075,.397+h,d-.037,color(),.055);
   const W=w/Math.round(w/.81);
   for(let row=0;row<2;row++)for(let i=0;i<Math.round(w/.81);i++)
    brick(tile,x-w*.5+W*(i+.5),h-.119,z+(row-.5)*d/2,W-.016,.238,d/2-.019,color(tan),.028);
   brick(str,x,-.443,z,w-.10,.182,d-.10,color(),.024);
   for(const sign of [-1,1]){
    brick(trim,x,h-.24,z+sign*(d/2-.018),w-.078,.034,.038,bronze,.008);
    for(let i=-2;i<=2;i++)brick(trim,x+i*w/6,h+.004,z+sign*(d/2-.166),.024,.012,(i%2)?.085:.155,gold,.004,0)
   }
   for(let i=0;i<3;i++){
    const px=x+w*(i-1)*.265;
    frontRing(trim,V(px,h-.32,6.083),.063,.015,gilt,12)
   }
 }
 str.finish();base.finish();tile.finish();trim.finish()
}
function arch(o,p,r1,r2,depth,a,b,c){
 const ring=(r,z,u)=>at(p,cos(mix(a,b,u))*r,sin(mix(a,b,u))*r,z);
 const lip=Math.min(depth*.18,(r2-r1)*.16,.042),d=depth/2;
 const rows=[[-d,r1+lip],[-d+lip,r1],[d-lip,r1],[d,r1+lip],[d,r2-lip],[d-lip,r2],[-d+lip,r2],[-d,r2-lip],[-d,r1+lip]];
 o.patch(4,8,(u,t,i,j)=>{
   const [z,r]=rows[j],s=(j===0||j===3||j===4||j===7||j===8)?.011:.001;
   return [ring(r,z,mix(s,1-s,u)),u*r1*(b-a),t*1.1,c.clone().multiplyScalar(j===3||j===4?1.055:.93)]
 });
 for(const s of [0,1]){
  const q=[ring(r1+.015,-d+.02,s),ring(r1+.015,d-.02,s),ring(r2-.015,d-.02,s),ring(r2-.015,-d+.02,s)];
  if(s===1)q.reverse();face(o,...q,c)
 }
}
function court(land){
 const home=group(land,'SunHall','拱廊 · 落日门'),walls=masonry(home,'Archivolt'),column=masonry(home,'Pillars'),goldwork=alloy(home,'Ornaments');
 const z=GATE[2],a=V(0,3.16,z);
 for(const sign of [-1,1]){
  const x=sign*1.87;
  // Deep recessed facade, masonry joints and fluted impost.
  steps(walls,x,z,1.10,1.,[[0,.30,.16],[.30,.12,.07],[.42,.17,.02],[.59,.12,-.025],[.71,.59,-.06],[1.30,.75,-.07],[2.05,.57,-.06],[2.62,.13,.005],[2.75,.10,.14],[2.85,.19,.23],[3.04,.12,.11]]);
  for(let i=-1;i<=1;i++){
    const xx=x+i*.246;
    revolved(walls,V(xx,0,z+.499),[[.546,.138],[.721,.135],[.834,.097],[1.928,.095],[2,.104],[2.58,.115],[2.72,.133]],color(tan),12);
    for(const h of [.815,2.52])ring(goldwork,V(xx,h,z+.499),.103,.017,bronze,14)
  }
  for(const h of [.52,2.72,3.015])brick(goldwork,x,h,z,1.16,.037,1.077,gilt,.008,0);
  // A fallen surround and staggered sandstone blocks either side of the vault.
  for(let j=0;j<3;j++){
    const bx=sign*(2.95+1.18*j),H=[4,2,1][j]+(sign<0?1:0);
    for(let k=0;k<H;k++)brick(walls,bx,.252+k*.507,z-.62,1.168,.51,1.33+sin(k*2)*.1,color(),.061);
    if(j===0)brick(walls,bx,H*.507+.076,z-.62,1.25,.17,1.42,color(tan),.042)
  }
  for(let i=0;i<3;i++)brick(walls,sign*(3+i*.31),.12+(2-i)*.24,z+.19,.94,.234,1.04,color(),.035);
  rosette(goldwork,V(x,.354,z+.548),.198,8)
 }
 const N=19;
 for(let j=0;j<N;j++){
  const u=j*PI/N+.002,v=(j+1)*PI/N-.002,key=j===9;
  const R=key?2.61:dice(2.135,2.225);
  arch(walls,a,key?1.22:1.303,R,key?1.26:dice(.97,1.056),u,v,key?RGB(0xf4c384):color());
  arch(walls,at(a,0,0,.40),1.295,1.52,.352,u,v,color(tan));
  arch(walls,a,R-.055,R+.128,1.135,u,v,color(tan));
  if(!key)lug(goldwork,at(a,0,0,.543),1.599,(u+v)/2,j%2?.402:.235,.041,.071,gilt);
 }
 for(const r of [1.51,2.07])pipe(goldwork,t=>at(a,r*cos(t*PI),r*sin(t*PI),.577),.031,72,7,gilt);
 rosette(goldwork,at(a,0,1.87,.673),.458,24);
 for(const {x,z,w,d,h}of BLOCKS){
   const front=z>0;
   const levels=[[0,.173,.06],[.173,.096,0],[.269,.132,-.087],[.401,h-.76,-.13],[h-.359,.128,-.07],[h-.231,.069,.014],[h-.162,.162,.068]];
   steps(column,x,z,w,d,levels);
   for(const sign of [-1,1])for(let i=-2;i<3;i++){
     const y=.535,l=h-.988;
     brick(column,x+i*.121,y+l/2,z+sign*(d-.144)/2,.075,l,.11,color(tan),.021);
     brick(column,x+sign*(w-.144)/2,y+l/2,z+i*.121,.107,l,.074,color(tan),.021)
   }
   brick(goldwork,x,h-.27,z,w-.031,.064,d-.031,green,.012,0);
   rosette(goldwork,V(x,h-.77,z+d*.5),.203,8);
   if(front)for(let i=0;i<7;i++)stone(column,V(x+dice(-.32,.32),h,z+dice(-.32,.32)),.11,.065,.13,color(),5,3)
 }
 const door=group(home,'Gate','机关石门'),gate=masonry(door,'GateSlab'),link=alloy(door,'GateBronze');
 for(const sign of [-1,1]){
  for(let j=0;j<4;j++)brick(gate,.626*sign,j*.75+.375,z,1.246,.744,.358,color(),.033);
  brick(link,sign*.096,1.5,z+.187,.095,2.98,.092,green,.012,0);
  for(let i=0;i<3;i++)brick(link,sign*.62,.162+i*1.3,z+.192,1.225,.063,.092,bronze,.012,0)
 }
 rosette(link,V(0,1.5,z+.246),.673,24);
 for(const batch of [walls,column,goldwork,gate,link])batch.finish()
}
function optics(land){
 const g=group(land,'Gnomon','黄道盘 · 三镜'),plinth=masonry(g,'DialStone'),metal=alloy(g,'DialTurret');
 const p=V(TARGET[0],0,TARGET[2]);
 revolved(plinth,p,[[0,1.153],[.156,1.115],[.194,.93],[.238,.992],[.311,.921],[.374,.631]],color(tan),48);
 revolved(metal,p,[[.227,.775],[.413,.571],[.442,.732],[.518,.925],[.545,1.016],[.653,1.016],[.683,.984],[.705,.063]],green,72);
 for(const [h,r,w,c] of [[.165,1.11,.018,bronze],[.319,.874,.037,gilt],[.535,1.00,.021,gold],[.661,.992,.034,gilt],[.701,.74,.028,bronze],[.71,.52,.037,gilt],[.714,.35,.011,gold]]){
  ring(metal,at(p,0,h,0),r,w,c,64)
 }
 for(let i=0;i<96;i++){
  const a=i*turn/96,c=cos(a),s=sin(a),l=i%8===0?.31:i%4===0?.19:.097;
  const q=(r,h)=>at(p,c*r,h,s*r);
  line(metal,q(.93-l,.708),q(.935,.708),i%8?.009:.024,5,gold);
  if(i%8===0){
    line(metal,q(.45,.717),q(.698,.717),.014,6,gilt);
    stone(metal,q(.57,.703),.044,.047,.044,green,9,4)
  }
 }
 revolved(metal,at(p,0,.698,0),[[0,.303],[.064,.295],[.116,.204],[.264,.105],[.319,.088],[.38,.072],[.592,.32],[.635,.341],[.672,.071],[.908,.045]],gilt,36);
 for(let j=0;j<4;j++){
   const a=j*PI/2;
   pipe(metal,t=>at(p,(.318-.107*sin(t*PI))*cos(a),.773+t*.56,(.318-.107*sin(t*PI))*sin(a)),.018,8,6,bronze)
 }
 frontRing(metal,V(...TARGET),.334,.035,gold,44);frontRing(metal,V(...TARGET),.309,.017,green);
 const gem=new Sheet(g,'Receiver','',.19,.51);
 stone(gem,V(...TARGET),.165,.167,.174,RGB(0xffdfa4),20,14);
 for(let i=0;i<3;i++){
   const [x,y,z]=MIRRORS[i],foot=V(x,0,z);
   steps(plinth,x,z,1.07,1.07,[[0,.114,.017],[.114,.145,-.128]]);
   revolved(metal,foot,[[.249,.46],[.355,.401],[.385,.297],[.56,.177],[.641,.144],[.709,.202],[.776,.191],[.991,.09]],i===1?green:bronze);
   for(const h of [.469,.706,.75])ring(metal,at(foot,0,h,0),.196,.024,gilt,18);
   const rotor=group(g,'Mirror'+i,'折光镜 '+(i+1));rotor.position.copy(V(x,y,z));
   const brass=alloy(rotor,'MirrorRim'+i),lens=new Sheet(rotor,'MirrorDisc'+i,'',.14,.92),q=V(0,0,0);
   frontLathe(brass,q,[[-.104,.007],[-.104,.193],[-.069,.493],[-.071,.621],[.026,.623],[.039,.571],[.0,.551],[-.016,.525]],green,56);
   frontLathe(lens,q,[[-.006,.561],[0,.545],[0,.002]],RGB(0xfce4b5),64);
   rosette(brass,V(0,0,-.191),.329,18);
   for(const r of [.564,.61])frontRing(brass,V(0,0,.031),r,.019,gold,48);
   for(let j=0;j<36;j++){
     lug(brass,V(0,0,.033),.571,j*turn/36,j%3?.025:.083,.014,.029,gilt);
     if(j%3===0)stone(brass,V(.495*cos(j*turn/36),.495*sin(j*turn/36),-.098),.035,.035,.033,gold,7,4)
   }
   brass.finish();lens.finish()
 }
 for(const b of [plinth,metal,gem])b.finish()
}
function guardians(land){
 const g=group(land,'Custodians','巡光守卫'),stand=masonry(g,'SentryPlinths');
 for(let i=0;i<2;i++){
  const [x,y,z]=GUARDS[i],base=V(x,0,z);
  steps(stand,x,z,1.1,1.1,[[0,.2,.08],[.2,.15,0],[.35,.19,-.11],[.54,.81,-.216],[1.35,.137,-.103],[1.487,.18,0]]);
  const pivot=group(g,'Warden'+i,'石像鬼 '+(i+1));pivot.position.copy(V(x,y,z));
  const head=masonry(pivot,'Sculpture'+i),eyes=new Sheet(pivot,'Amber'+i,'',.3,.2);
  const amber=RGB(0xff8531),bone=RGB(0xe5b887);
  stone(head,V(0,-.193,-.099),.407,.41,.366,color(),15,8);
  stone(head,V(0,.0,.051),.436,.388,.364,color(tan),14,8);
  stone(head,V(0,-.149,.354),.287,.183,.25,color(),13,6);
  brick(head,0,-.194,.544,.222,.103,.159,RGB(0x4a301f),.035);
  for(const s of [-1,1]){
    const a=s*.194;
    stone(head,V(a,-.019,.348),.163,.121,.064,RGB(0x39261f),12,6);
    stone(eyes,V(a,-.019,.399),.081,.052,.037,amber,12,7);
    line(head,V(.035*s,.018,.434),V(.42*s,.206,.288),.092,9,bone);
    pipe(head,t=>V(s*(.214+.277*sin(t*1.95)),.238+.676*t,-.057-.27*t*t),t=>.131*(1-t)+.004,12,11,bone);
    pipe(head,t=>V(s*(.166+.015*sin(PI*t)),-.21-.196*t,.515+.056*t),t=>.044*(1-t)+.003,7,7,bone);
    for(let j=0;j<5;j++){
      const a=.378+j*.075;
      pipe(head,t=>V(s*(a+.157*t),-.277+t*(.437+j*.126),-.281-.173*t+.041*j),t=>.109*(1-.97*t),6,6,color())
    }
    for(let t=-1;t<=1;t++)stone(head,V(s*(.31+t*.085),-.48,.385),.057,.097,.167,bone,7,4)
  }
  head.finish();eyes.finish()
 }
 stand.finish()
}
export const gearXs=[-1.38,.076,1.324],gearY=-1.88,gearZ=5.78;
export const teeth=[36,20,28];
function machinery(land){
 const g=group(land,'Drive','地下齿槽 · 36 / 20 / 28'),box=alloy(g,'Escapement');
 brick(box,0,-1.875,4.89,6.27,2.159,.194,RGB(0x292623),.037);
 for(let i=-7;i<=7;i++)brick(box,i*.422,-1.902,5.017,.179,2.04,.119,i%2?green:dark,.029);
 for(const y of [-2.81,-1.816,-.956]){
   line(box,V(-3.13,y,5.205),V(3.13,y,5.205),.095,14,bronze);
   for(let j=-5;j<=5;j++)line(box,V(j*.61-.067,y,5.205),V(j*.61+.067,y,5.205),.125,16,gilt)
 }
 for(let j=0;j<3;j++){
   const n=teeth[j],r=.026*n,x=gearXs[j];
   const o=alloy(g,'Gear'+j),p=V(0,0,0);
   line(box,V(x,gearY,4.93),V(x,gearY,6.045),r*.146,28,dark);
   // Module 0.052 m. Both flanks meet a common pitch circumference.
   frontLathe(o,p,[[-.101,r-.155],[-.11,r-.134],[-.11,r-.072],[-.094,r-.057],[.094,r-.057],[.11,r-.072],[.11,r-.138],[.092,r-.152],[-.101,r-.155]],j===0?gilt:bronze,2*n);
   const prong=j===1?5:j===0?9:7;
   for(let i=0;i<n;i++)lug(o,V(0,0,-.093),r-.06,turn*i/n,.111,.045,.186,i%4===0?gold:gilt);
   for(let i=0;i<prong;i++){
     const a=i*turn/prong;
     lug(o,V(0,0,-.067),.11,a,r-.25,.071,.134,green);
     lug(o,V(0,0,.067),.135,a,r-.26,.025,.027,gilt);
     stone(o,V((r-.112)*cos(a),(r-.112)*sin(a),.11),.031,.031,.024,gold,8,4)
   }
   frontLathe(o,p,[[-.11,.13],[-.09,.206],[.104,.206],[.122,.162],[.126,.101],[.14,.091],[.176,.091],[.179,.001]],green,28);
   for(const rad of [r-.144,r-.079,.176])frontRing(o,V(0,0,.117),rad,.013,gold,38);
   rosette(o,V(0,0,.154),.119,8);
   const wheel=o.finish();wheel.position.set(x,gearY,gearZ)
 }
 const crank=alloy(g,'Crank'),slider=alloy(g,'Slider');
 line(box,V(1.99,gearY,5.737),V(3.089,gearY,5.737),.17,24,green);
 for(const x of [2.154,2.854,3.08])brick(box,x,gearY,5.79,.134,.478,.376,bronze,.026);
 brick(slider,0,0,0,.524,.133,.099,gilt,.023);
 brick(crank,.547,0,0,1.104,.118,.073,gilt,.014);
 for(const x of [0,1.1]){
   frontLathe(crank,V(x,0,0),[[-.153,.039],[-.05,.076],[.02,.103],[.066,.075],[.069,.004]],green,18);
   frontRing(crank,V(x,0,.061),.065,.018,gold,16)
 }
 for(const b of [box,crank,slider])b.finish()
}
function shrubs(land){
 const g=group(land,'Desert','岩苔 · 沙棘'),branch=masonry(g,'StoneFlakes'),b=alloy(g,'DryStems'),v=new Sheet(g,'SummerLeaves','',.82);
 b.m.metalness=0;b.m.roughness=.93;
 for(const [x,z,scale]of [[-5.64,2.481,1.21],[5.498,-2.69,.97]]){
   for(let i=0;i<31;i++){
     const a=rnd()*turn,r=.73*sqrt(rnd()),k=dice(.085,.294);
     const p=V(x+.8*r*cos(a),.004,z+1.3*r*sin(a));
     stone(branch,p,k,k*.82,k*.86,color(),7,4);
     for(let j=0;j<5;j++)stone(v,at(p,k*dice(-.5,.5),k*.668,k*dice(-.52,.52)),k*.246,k*.193,k*.285,RGB(pick([0x798240,0x706726,0x8e8f42,0xb49e50])),6,3)
   }
   for(let j=0;j<18;j++){
    const a=dice(0,turn),h=dice(.583,1.131)*scale,r=dice(.14,.71);
    const stalk=t=>V(x+r*cos(a)*t+.042*sin(t*7+j),h*t-.01,z+r*sin(a)*t*t);
    pipe(b,stalk,t=>.026*(1-t*.87),8,6,RGB(0x613624));
    for(let k=0;k<6;k++){
      const t=.31+.098*k,aa=k*2.41+j;
      const q=stalk(t),sub=u=>at(q,u*cos(aa)*.24,u*.207-u*u*.1,u*sin(aa)*.24);
      pipe(b,sub,u=>.008*(1-u*.88),3,4,RGB(0x804928));
      for(let h=0;h<10;h++){
       const p=sub(h*.093),angle=aa+sin(h*2.39)*1.58,c=RGB(pick([0xbdad60,0x8b903f,0x73804f,0x93995f,0xffbd4d]));
       v.patch(2,3,(u,t)=>{const x=t*.152,w=(u-.5)*(.002+.036*sin(PI*t));
         return[at(p,cos(angle)*x+sin(angle)*w,.064*t+.016*sin(t*PI)-abs(w)*.35,sin(angle)*x-cos(angle)*w),u,t,c]},true)
      }
      if(rnd()>.51)stone(v,sub(.667),.024,.029,.024,RGB(0xe47319),6,4)
    }
   }
 }
 for(let i=0;i<795;i++){
   const sign=rnd()<.5?-1:1,r=rnd()**3;
   const z=dice(-5.96,3.2),x=sign*(6.212-.927*r);
   const k=dice(.016,.089)*(1-r*.6);
   stone(branch,V(x,.01,z),k,k*.723,k*.822,color(),6,3)
 }
 for(const o of [branch,b,v])o.finish()
}
export function carve(){
 seed=501;
 const land=new T.Group();land.name='SolarCourt';
 earth(land);court(land);optics(land);guardians(land);machinery(land);shrubs(land);
 return land
}
