import * as T from '../../../vendor/three/three.module.js';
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
function ring(o,p,r,w,c,n=22,slope=0){
 pipe(o,t=>p.clone().add(V(r*cos(turn*t),slope*t,r*sin(turn*t))),w,n,6,c)
}
function revolved(o,p,rows,c,n=26){
 o.patch(n,rows.length-1,(u,t,i,j)=>{
   const [h,r]=rows[j],a=turn*u;
   return [p.clone().add(V(cos(a)*r,h,sin(a)*r)),t,u,typeof c==='function'?c(t,a):c]
 },true)
}
function stone(o,x,y,z,rx,ry,rz,c,n=7,m=4){const p=V(x,y,z);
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

// Each ring of voussoirs uses the same pair of radial profiles in plan,
// on the arch face and in the flying ribs. Give each segment a recessed
// mortar joint. Keep the cuts open, with no plane behind the lancets.
const chalk=(k=1)=>RGB(pick([0xe3ddce,0xe1d7c2,0xd5cfbe,0xcfcabf,0xe6dec8,0xd3cdbf]),k*dice(.92,1.05));
const ash=(k=1)=>RGB(pick([0xaaa295,0xb5ad9b,0xb7b09f,0xbcb6a6,0xaca79e]),k*dice(.85,1.1));
const bark=()=>RGB(pick([0x624632,0x503b29,0x674a32,0x4a3828,0x785a3e]),dice(.7,1.15));
const at=(side,u,h,w=0)=>side?V(-4.125+w,h,-u):V(u,h,-4.125+w);
function solid(o,q,s,c,scale=.69){
 const v=V(0,0,0);
 for(const a of q.concat(s))v.add(a);
 v.multiplyScalar(.125);
 function draw(a,b,d,e,col){
   const dx=b.clone().sub(a).cross(d.clone().sub(a));
   if(dx.dot(a.clone().sub(v))>0)face(o,a,b,d,e,col,scale);
   else face(o,a,e,d,b,col,scale)
 }
 draw(...q,c);draw(...s,c);
 for(let j=0;j<4;j++){const k=(j+1)%4;draw(q[j],q[k],s[k],s[j],c.clone().multiplyScalar([.85,1,.74,.94][j]))}
}
function wallBox(o,side,u,y,w,span,h,deep,c,b=.025){
 const p=at(side,u,y,w);
 brick(o,p.x,p.y,p.z,span,h,deep,c,b,.91,side?PI/2:0)
}
function foundation(base,bed,tiles,rubble){
 const d=9.6;
 // Strip footing in alternating headers and stretchers, capped by a coarse mortar bed.
 for(let j=0;j<7;j++)for(let i=0;i<8;i++){
   brick(base,-4.2+1.2*i,-.595,(j-3)*d/7,1.2,.41,d/7,RGB(0x828077,dice(.85,1.24)),.033,(i===0||i===7)&&(j===0||j===6)?0:.83)
 }
 brick(bed,0,-.262,0,9.48,.262,9.48,RGB(0x948e7c),.011,.8);
 for(let side=0;side<4;side++){
   const a=side*PI*.5;
   for(let j=0;j<175;j++){
     const r=dice(.012,.06),v=dice(-4.66,4.66),w=4.728;
     stone(rubble,sin(a)*w+cos(a)*v,dice(-.33,-.192),cos(a)*w-sin(a)*v,r,r*.8,r,ash(.81),4,3)
   }
 }
 for(let j=0;j<10;j++)for(let i=0;i<10;i++){
   const c=ash(dice(.89,1.05));
   brick(tiles,(i-4.5)*.95,-.069,(j-4.5)*.95,.948,.137,.948,c,.017,.91)
 }
}
function arcades(side,pier,window,cap,trim,shaft){
 for(let floor=0;floor<3;floor++){
   const y=floor*4;
   // Strong square piers at each turn. The corner in common is built only once.
   for(let i=0;i<4;i++){
     const u=(i-1.5)*2.75;
     if(side&&i===3)continue;
     const exterior=i===0||i===3,W=exterior?.85:.76;
     for(let k=0;k<9;k++){
       const depth=W+dice(-.022,.013),w=W+dice(-.012,.012);
       wallBox(pier,side,u,y+.2+.4*k,0,w,.395,depth,k?chalk(.89):ash(),.021)
     }
     for(const [h,w,d,h0] of [
       [.097,1.079,1.04,.19],[.236,.963,.96,.096],[.324,.91,.9,.081],
       [1.862,.935,.94,.09],[1.94,1.045,1.02,.075],[2.015,1.132,1.04,.084]
     ])wallBox(cap,side,u,y+h,0,w,h0,d,h===.097?ash():chalk(),h0*.17);
     // Section of bundled shafts. Small side columns share capitals, not copies of a cylinder.
     for(const t of [-1,0,1]){
       const c=at(side,u+.23*t,y,.367),r=t===0?.146:.091;
       const rows=[[.34,1.12],[.37,1.35],[.414,1.35],[.455,.99],[.502,.94],[1.646,.862],[1.687,.986],[1.737,1.27],[1.813,1.49]];
       revolved(shaft,c,rows.map(([h,k])=>[h,k*r]),chalk(),t?8:13)
     }
     const p=at(side,u,y,.39);
     revolved(shaft,p,[[2.054,.156],[2.119,.158],[2.19,.097],[3.28,.087],[3.366,.13],[3.464,.15],[3.61,.187]],chalk(),10);
     wallBox(pier,side,u,y+3.789,0,1.2,.465,.79,ash(.96),.019);
     if(floor===2&&exterior){
       wallBox(pier,side,u,12.19,0,.85,.461,.82,ash(.985));
       wallBox(cap,side,u,12.463,0,.98,.155,.98,chalk());
       wallBox(pier,side,u,12.7,0,.721,.384,.74,chalk(),.075)
     }
   }
   for(let bay=0;bay<3;bay++){
     const mid=(bay-1)*2.75,heel=y+2.018,H=[1,1.29,1.44][floor],N=floor?14:13;
     const profile=(angle,r,w)=>{
       const s=sin(angle),c=cos(angle);
       return at(side,mid+c*r,heel+(H+r-.974)*s-(H-1)*abs(c)*s*.54,w)
     };
     for(let i=0;i<N;i++){
       const apex=abs(i+.5-N*.5)<1.01;
       const a=i*PI/N+.0036,b=(i+1)*PI/N-.0036;
       const d=.406+dice(.012,.043)+(apex?.089:0),h=1.324+dice(-.025,.014);
       const r=.95-dice(0,.024)-(apex?.072:0);
       const block=(theta)=>[profile(theta,r,-.375),profile(theta,h,-.375),profile(theta,h,d),profile(theta,r,d)];
       solid(window,block(a),block(b),chalk(apex?1.055:1));
       // Real spandrels close the wall above each crown, leaving only the opening.
       const panel=theta=>{
         const p=profile(theta,h,-.329),q=profile(theta,h,.329);
         return [p,q,V(q.x,y+3.933,q.z),V(p.x,y+3.933,p.z)]
       };
       solid(pier,panel(a),panel(b),ash(1.15))
     }
     for(const [r,w] of [[.969,.441],[1.276,.453],[1.39,.377]]){
       pipe(trim,t=>profile(t*PI,r,w),r>1.35?.063:.04,28,6,chalk(1.04))
     }
     // Recessed two-light tracery. Keep selected bays open for light through the section.
     if((side===1&&bay!==2)||(side===0&&bay===0&&floor===0)||(side===0&&bay===2&&floor===1)){
       revolved(shaft,at(side,mid,y,-.148),[[.08,.142],[.23,.102],[.31,.061],[1.74,.058],[1.79,.083],[1.86,.11]],chalk(.9),10);
       for(const j of [-1,1])pipe(trim,t=>at(side,mid+j*.464+.464*cos(PI*t),y+1.84+.689*sin(PI*t),-.148),.055,16,6,chalk());
       const centre=y+2.685+.18*(H-1);
       pipe(trim,t=>at(side,mid+.316*cos(turn*t),centre+.319*sin(turn*t),-.148),.053,24,7,chalk());
       for(let i=0;i<4;i++){
         const u=mid+.135*cos(i*PI/2),v=centre+.135*sin(i*PI/2);
         pipe(trim,t=>at(side,u+.126*cos(turn*t),v+.126*sin(turn*t),-.148),.024,12,4,chalk(.96))
       }
       wallBox(cap,side,mid,y+.086,-.05,1.983,.2,.6,ash(.86))
     }
   }
   for(let k=0;k<8;k++){
     const u=(k-3.5)*1.12;
     if(side&&k===7)continue;
     for(const [h,w,d] of [[3.62,.054,.961],[3.694,.095,1.043],[3.826,.171,.956],[3.956,.099,1.115]]){
       wallBox(cap,side,u,y+h,0,1.117,w,d,h===3.826?ash(1.038):chalk(),.018)
     }
     for(let t=0;t<4;t++)wallBox(cap,side,u+(t-1.5)*.28,y+3.555,.382,.143,.135,.247,chalk(),.014)
   }
 }
}

const sky=V(-.9,12.85,-.9);
function dome(shell,ribs,trim){
 const radial=(a,r,h)=>sky.clone().add(V(r*cos(a),h,r*sin(a)));
 const N=36;
 for(let k=0;k<N;k++){
   const a=k/N*turn,b=(k+1)/N*turn;
   const outer=k===3?1.97:dice(2.032,2.167),hi=(k===4||k===10)?-.115:dice(-.06,.038);
   const span=(t,x1,x2,y1,y2)=>[radial(t,x1,y1),radial(t,x2,y1),radial(t,x2,y2),radial(t,x1,y2)];
   const top=k===19?.063:hi;
   const group=[[1.63,outer,-.371,top],[1.589,outer+.04,-.425,-.334],[1.61,outer+.016,top-.02,top+.087]];
   if(k===3||k===4||k===11)group.pop();
   for(const [u,v,c,d]of group){
     solid(shell,span(a+.002,u,v,c,d),span(b-.002,u,v,c,d),chalk(v===outer?.862:1))
   }
   // Missing front wedges make the upper floor visible.
   if(k>=10&&k<31){
     const last=k===10||k===30?2:3;
     for(let j=0;j<last;j++){
       function slab(t){
         const point=(i,h)=>radial(t,2.014+.52*i,-.159-i*i*.076+h);
         return [point(j,0),point(j+1,0),point(j+1,-.186),point(j,-.186)]
       }
       solid(shell,slab(a+.0018),slab(b-.0018),ash(1.09))
     }
   }
 }
 for(const r of [1.62,2.074])ring(trim,sky.clone().add(V(0,-.432,0)),r,.039,chalk(),64);
 // Load paths from the oculus down to the corner piers and the sectioned arcade.
 for(const [i,[x,z]]of [[4.125,-4.125],[1.375,-4.125],[-1.375,-4.125],[-4.125,-4.125],[-4.125,-1.375],[-4.125,1.375],[-4.125,4.125]].entries()){
   const angle=Math.atan2(z-sky.z,x-sky.x),D=Math.hypot(x-sky.x,z-sky.z);
   const outer=i===0||i===6;
   function p(t,u,h){
     const a=1.324*t,r=mix(1.86,D,sin(a)/sin(1.324));
     return radial(angle,r,-.218-(outer?2.373:.962)*(1-cos(a))/(1-cos(1.324))+h)
       .add(V(-sin(angle)*u,0,cos(angle)*u))
   }
   const len=outer?18:10,W=outer?.215:.152;
   for(let i=0;i<len;i++){
     const t=i/len,k=(i+1)/len;
     const beam=r=>[p(r,-W,-.187),p(r,W,-.187),p(r,W,.144),p(r,-W,.144)];
     solid(ribs,beam(t+.0012),beam(k-.0012),chalk())
   }
   for(const s of [-1,0,1])pipe(trim,t=>p(t,W*.75*s,-.197),s?.049:.079,len+3,7,chalk());
 }
}
function shrine(dais,posts){
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
   brick(dais,-2.7+i*.742,7.88,-2.7+j*.742,.738,.24,.738,chalk(),.019);
 brick(dais,-2.7,7.656,-2.7,2.18,.21,2.18,ash());
 for(const a of [0,1]){
   // Paired corbels fastened to the common buttress.
   const e=at(a,a?2.4:-2.4,6.87,.409);
   pipe(posts,t=>e.clone().add(a?V(1.54*t,1.032*sqrt(t),0):V(0,1.032*sqrt(t),1.54*t)),.114,9,9,ash())
 }
}
function trees(roots,moss,grit){
 const twig=(stem,r,depth)=>{
   const data=stem.map(p=>p.clone()),path=new T.CatmullRomCurve3(data);
   const n=depth>1?stem.length*4:stem.length*2;
   const f=t=>path.getPoint(t),h=dice(0,turn);
   pipe(roots,f,(t,a)=>r*(1.02-t*.945)*(1+.105*sin(a*5+h+t*4)+.07*cos(a*3+15*t)),n,depth>1?9:5,bark());
   if(!depth)return;
   for(let i=0;i<depth*2;i++){
     const t=.142+(i+rnd()*.606)*.382/depth;
     const P=f(t),d=path.getTangent(t),a=dice(-PI,PI),L=dice(.49,.98)*Math.min(1.6,3*sqrt(r));
     const dir=V(cos(a),dice(-.701,.85),sin(a)).normalize().addScaledVector(d,.663).normalize().multiplyScalar(L);
     const limb=[P];
     for(let j=1;j<5;j++){
       const p=P.clone().addScaledVector(dir,j/4).add(V(dice(-.076,.08),dice(-.087,.087),dice(-.083,.083)));
       p.x=Math.max(-4.698,Math.min(4.698,p.x));p.z=Math.max(-4.698,Math.min(4.698,p.z));
       p.y=Math.max(.03,Math.min(12.934,p.y));limb.push(p)
     }
     twig(limb,.418*r,depth-1)
   }
 };
 for(const wing of [0,1]){
   const big=wing===0,d=big?-1:1;
   const P=(u,h,w)=>at(wing,-d*(4.104-u),h,w);
   const trunk=[[1.47,.016,.955],[.53,.079,.424],[.442,.337,.394],[.499,1.427,.513],[.267,2.182,.513],[.562,3.046,.126],[.46,3.672,.411],[.297,4.257,.42],[.51,5.826,.61],[.394,6.183,.551],[.96,6.956,.461],[1.45,7.448,.523],[1.892,7.72,.576],[3.04,7.577,.517]];
   twig(trunk.map(([u,y,w])=>P(u,y,w)),big?.224:.179,3);
   for(let j=0;j<6;j++){
     const A=dice(0,PI*.5),L=dice(.672,2.267);
     twig([P(.482,1.6,.352),P(.435,.737,.42),P(.497,.159,.468),P(.55+cos(A)*L*.5,.097,.494+sin(A)*L*.5),P(.48+cos(A)*L,.012,.449+sin(A)*L)],dice(.048,.106),1)
   }
   twig([P(.451,5.327,.591),P(.57,6.401,.444),P(.42,7.421,.442),P(.111,8.894,.406),P(.32,10.433,.573),P(1.37,11.09,.38),P(2.7,11.509,.414),P(4.042,11.62,.425)],.119,3);
   for(let j=0;j<19;j++){
     const u=dice(.203,3.782),y=j<13?11.79:7.785,w=dice(.425,.59);
     const L=dice(.353,2.34),b=dice(-.33,.44);
     twig([P(u,y,.27),P(u+.17,y+.046,w),P(u+.111,y-.212,w+.079),P(u-.062,y-L*.74,w+.136),P(u+b,y-L,w+.11)],dice(.019,.046),1)
   }
   for(let j=0;j<92;j++){
     const u=dice(.168,6),y=pick([3.65,7.62,11.63]),w=dice(.476,.545),p=P(u,y,w);
     const r=dice(.036,.146);
     stone(moss,p.x,p.y,p.z,r,r*.62,r,RGB(0x888050,dice(.56,.98)),5,3)
   }
 }
 for(let j=0;j<290;j++){
   const c=pick([[-4,3.7],[3.7,-4],[-3.5,-3.6],[3.96,3.89],[3.58,-3.55]]);
   const x=c[0]+dice(-.46,.5),z=c[1]+dice(-.57,.51);
   const r=dice(.066,.166);
   stone(grit,x,.027,z,r,r*dice(.51,1.24),r*.93,ash(),6,4)
 }
}
export function carve(){
 seed=6204;
 const root=new T.Group();root.name='Sanctuary';
 const base=group(root,'Foundation','双层干式基座');
 const walls=group(root,'Arcades','三层拱廊');
 const roof=group(root,'Oculus','天窗与肋拱');
 const wild=group(root,'Dormancy','树根与风化');
 const sheets=[];
 function sheet(group,name,key='chalk',rough=.84,scale=.585){
   const o=new Sheet(group,name,key,rough,0,scale);
   sheets.push(o);
   return o
 }
 const pillars=sheet(walls,'Piers'),arcs=sheet(walls,'Voussoirs'),caps=sheet(walls,'Cornices'),trim=sheet(walls,'Mouldings'),shaft=sheet(walls,'Colonnettes');
 const loose=sheet(wild,'Debris','marl');
 foundation(sheet(base,'StripStone','limestone'),sheet(base,'Mortar','marl'),sheet(base,'Pavement'),loose);
 for(const side of [0,1])arcades(side,pillars,arcs,caps,trim,shaft);
 shrine(sheet(walls,'AltarLedge'),pillars);
 dome(sheet(roof,'Drum'),sheet(roof,'Ribs'),sheet(roof,'RibEdges'));
 const roots=sheet(wild,'Vines','bark',.89,.93);
 trees(roots,sheet(wild,'Lichens','marl'),loose);
 reveal(shaft,trim,caps,roots);
 for(const sheet of sheets)sheet.finish();
 return root
}

// The two cut return piers expose the other face of the wall. Their side
// shafts end in carved, pointed blind lancets, aligned with the floor bands.
function reveal(shaft,trim,cap,roots){
 for(const sign of [-1,1]){
   function p(u,h,w){
     const centre=4.125+w,inner=-4.125+u;
     return sign>0?V(inner,h,centre):V(centre,h,inner)
   }
   for(let floor=0;floor<3;floor++){
     const y=floor*4;
     for(const j of [-1,1]){
       const foot=p(j*.26,y,.388);
       const rows=[[.126,.172],[.209,.16],[.248,.134],[.287,.134],[.321,.085],[1.698,.081],[1.736,.123],[1.81,.145],[2.086,.11],[2.56,.076],[3.512,.068],[3.613,.136]];
       revolved(shaft,foot,rows,chalk(.879),11);
       const flower=p(j*.266,y+1.843,.517);
       revolved(shaft,flower,[[-.176,.026],[-.08,.062],[-.041,.066],[.024,.119],[.12,.026]],chalk(),9);
       for(const u of [.117,.216]){
         const path=t=>p(j*u*(t<.5?1:1-4*(t-.5)**2),y+.364+t*1.31,.426);
         pipe(trim,path,t=>.04+.016*t,12,6,chalk(.916))
       }
       for(const n of [0,1]){
         pipe(trim,t=>p(j*(.115+n*.112)*(1-t*t),y+2.037+t*1.396,.432),.046,9,6,chalk())
       }
     }
     for(const h of [.222,1.971,3.603,3.83]){
       const q=p(0,y+h,.447);
       brick(cap,q.x,q.y,q.z,sign>0?1.08:.212,.112,sign>0?.212:1.08,chalk(),.021)
     }
   }
   const seedAngle=dice(0,turn);
   for(let n=0;n<3;n++){
     const phase=seedAngle+n*.38;
     const top=[6.25,8.49,11.63][n];
     const stem=t=>p(.248*sin(t*9+phase)+.102*cos(t*17+phase),.086+top*t,.44+.093*cos(t*11+phase));
     pipe(roots,stem,t=>.074*(1-.905*t),36,7,bark());
     for(let i=0;i<7;i++){
       const t=(i+.48)/8,d=i%2?1:-1,home=stem(t),span=dice(.119,.29),rise=dice(.24,.63);
       pipe(roots,v=>home.clone().add(V(v*span*d*(sign>0?1:-.2),v*rise+.032*sin(12*v),v*span*d*(sign>0?-.2:1))),v=>.031*(1-.96*v),8,5,bark())
     }
   }
 }
}
