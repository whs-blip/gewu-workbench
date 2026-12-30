import * as T from 'three';
const {sin,cos,PI,sqrt,abs,pow}=Math,turn=PI*2;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const mix=(a,b,t)=>a+(b-a)*t;
const lerp=(a,b,t)=>a.clone().lerp(b,t);
const ease=t=>t*t*(3-2*t);
const axisY=V(0,1,0),axisZ=V(0,0,1);
const dyes={
  gunwale:[0x66432d,.68,0,'cedar'], plank:[0x75503d,.61,0,'cedar'],
  iron:[0x453932,.51,.46], tar:[0x281d1a,.66,.03,'cedar'],
  flake:[0xe7eff9,.96,0,'powder'], granite:[0x4d5054,.58,.11,'slate'],
  cape:[0x795c3e,.96,0,'reed'], rice:[0xf8b75b,.88,0,'rice'],
  bamboo:[0xa46f39,.7,.02,'reed'], cloth:[0x373137,.97,0,'cloth'],
  skin:[0x9b6547,.86,0,'cloth'], hair:[0x9d9584,.94,0,'reed'],
  strand:[0xaaa392,.85,.09], stubble:[0x554132,.88,0,'reed']
};
class Batch{
 constructor(name,kind){Object.assign(this,{name,kind,p:[],c:[],uv:[],idx:[]})}
 grid(n,m,fn,reverse=false){
  const base=this.p.length/3;
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
   const [p,u,v,shade=1]=fn(i/n,j/m,i,j);
   this.p.push(p.x,p.y,p.z);this.uv.push(u,v);this.c.push(shade,shade,shade);
   if(i&&j){
    const k=base+j*(n+1)+i,A=k-n-2,B=A+1,D=k-1;
    if(reverse)this.idx.push(A,D,B,D,k,B);
    else this.idx.push(A,B,D,D,B,k)
   }
  }
 }
 build(){
  const [color,roughness,metalness,tile]=dyes[this.kind];
  const m=new T.MeshStandardMaterial({name:this.kind,color,roughness,metalness,side:T.DoubleSide,vertexColors:true});
  if(this.kind==='rice'){m.emissive.setHex(0xff9c32);m.emissiveIntensity=2.1}
  m.userData.tile=tile;m.normalScale.setScalar(this.kind==='flake'?.56:.86);
  const g=new T.BufferGeometry();
  for(const [key,arr,size] of [['position',this.p,3],['color',this.c,3],['uv',this.uv,2]])g.setAttribute(key,new T.Float32BufferAttribute(arr,size));
  g.setIndex(this.idx);g.computeVertexNormals();
  const mesh=new T.Mesh(g,m);mesh.name=this.name;return mesh
 }
}
// Parallel transport keeps fine linework from rotating at an inflection.
function sweep(b,f,a,d,n,m=8,shade=1,orient=axisZ){
 const rows=[];
 let ex=orient;
 for(let j=0;j<=n;j++){
  const t=j/n,p=f(t),w=f(Math.min(1,t+.001)).sub(f(Math.max(0,t-.001))).normalize();
  if(abs(w.dot(ex))>.999)ex=abs(w.y)>.85?axisZ:axisY;
  const ey=w.clone().cross(ex).normalize();
  ex=ey.clone().cross(w).normalize();rows.push({p,ex,ey})
 }
 b.grid(m,n,(u,v,i,j)=>{
  const {p,ex,ey}=rows[j],s=u*turn;
  const rx=typeof a==='function'?a(v):a,ry=typeof d==='function'?d(v):d;
  return [p.clone().addScaledVector(ex,rx*cos(s)).addScaledVector(ey,ry*sin(s)),v,u,shade]
 })
}
function tube(b,f,r,n=8,m=8,shade=1){sweep(b,f,r,r,n,m,shade)}
function bar(b,a,c,r,m=8,shade=1){tube(b,t=>lerp(a,c,t),r,1,m,shade)}
function blob(b,c,x,y,z,shade=1,n=10,m=6){
 b.grid(n,m,(u,v)=>{
  const a=u*turn,p=(v-.5)*PI*.979;
  return [V(c.x+x*cos(a)*cos(p),c.y+y*sin(p),c.z+z*sin(a)*cos(p)),u,v,shade]
 },true)
}
function gather(parent,dict){
 for(const part of Object.values(dict))parent.add(part.build())
}
function batch(parts){return Object.fromEntries(Object.entries(parts).map(([k,[name,kind]])=>[k,new Batch(name,kind)]))}
function shell(root,R){
 const parts=batch({board:['LappedCedar','plank'],edge:['Gunwale','gunwale'],tar:['PitchSeams','tar'],iron:['Rivets','iron'],flake:['SnowOnTimber','flake'],cord:['MooringHemp','bamboo']});
 const {board,edge,tar,iron,flake,cord}=parts;
 const side=(t,v,s)=>{
  const q=2*t-1,a=abs(q),rise=(q<0?.405:.16)*pow(a,q<0?3.35:3.2);
  const x=2.3*q-(q<0?-.54:.24)*(1-v)*pow(a,2.7);
  const y=.167+rise-(1-v)*(.42+.12*rise);
  const z=(.505*(1-pow(a,2.25))+.018)*(1-.53*pow(1-v,2));
  return V(x,y,s*z)
 };
 // Four through-bent strakes on each side, with shadowed tar seams.
 for(const s of [-1,1]){
  for(let l=0;l<4;l++){
   board.grid(72,6,(t,v)=>{
    const f=(l+v)*.25,p=side(t,f,s);
    p.z+=s*(.004*sin(v*PI)+.003*v);
    return [p,t*2.7,.15*v+l*.24,.68+.06*l+.05*cos(l*6.83)+.11*sin(PI*v)]
   },s<0);
   const seam=t=>side(t,(l+1)/4,s).add(V(0,0,.003*s));
   tube(tar,seam,.0034,74,5,.76);
   for(let i=0;i<13;i++){
    const p=side(.024+.952*i/12,(l+.72)/4,s);
    p.z+=.005*s;blob(iron,p,.009,.009,.007,1,7,4)
   }
  }
  // Inner lining is distinct from the exterior.
  tar.grid(64,5,(u,v)=>{const p=side(u,v,s);p.z*=.968;return [p,3*u,.48*v,.65]},s>0);
  const rail=t=>side(t,1,s);
  sweep(edge,rail,.028,.024,80,12,.89);
  sweep(edge,t=>side(t,.855,s),.009,.012,80,7,.98);
  flake.grid(134,8,(u,v)=>{
   const p=rail(u),theta=(v-.5)*2.95;
   const depth=.012+.004*sin(52*u)+.003*cos(121*u)+.003*cos(81*u)+.005*R();
   p.y+=.014+cos(theta)*depth+.001*R();p.z+=.029*sin(theta)+.002*R();
   return [p,u*11,v*.2,.92+.08*R()]
  },true);
  for(let i=0;i<176;i++){
   const t=R(),p=rail(t),r=.003+.012*R();
   p.y+=.020+R()*.012;p.z+=.046*(R()-.5);
   blob(flake,p,r*1.55,r*.51,r,.75+.25*R(),5,3)
  }
 }
 tar.grid(48,1,(t,v)=>[side(t,0,2*v-1),t*3,v,.51]);
 for(const t of [0,1])edge.grid(4,6,(u,v)=>[side(t,v,u*2-1),v,u,.74],t!==0);
 // Visible weathered floor boards, transverse ribs and seats.
 for(let k=0;k<7;k++)board.grid(40,3,(u,v)=>{
  const p=side(.044+.913*u,.65,(k+.026+.948*v)/3.5-1);
  p.z*=.964;p.y+=.004*sin(v*PI);return [p,u*2.8,.2*v+k*.133,.61+.12*cos(k)]
 },true);
 for(const t of [.08,.18,.29,.42,.52,.65,.78,.9]){
  const top=side(t,.953,1);
  sweep(edge,u=>V(top.x,.027+.124*pow(abs(2*u-1),5)+top.y-.15,(2*u-1)*top.z*.966),.015,.025,14,8,.83,V(1,0,0));
 }
 for(const t of [.195,.47,.77]){
  const p=side(t,.946,1);
  edge.grid(10,10,(u,v)=>{
    const a=turn*v;
    return [V(p.x+.114*Math.sign(cos(a))*pow(abs(cos(a)),.34),p.y+.019*Math.sign(sin(a))*pow(abs(sin(a)),.42),p.z*(u*2-1)),u,.48*v,.91]
  },true)
 }
 // Bow spar ends directly above the lamp. The lashings wrap its local axis.
 const spar=t=>V(-1.72-.725*t,.23+.53*t,.12+.014*sin(PI*t));
 tube(edge,spar,t=>.04-.019*t,15,12,1.03);
 tube(flake,t=>spar(t*.77).add(V(.013,.019,0)),t=>.017+.003*sin(22*t),35,8,.94);
 for(const [t0,w] of [[.81,.054],[.887,.062],[.22,.081]]){
   tube(cord,t=>{
    const q=t0+t*w,r=.043-.02*q,a=turn*6*t;
    return spar(q).add(V(.59*r*cos(a),.81*r*cos(a),r*sin(a)))
   },.0047,58,5,.89)
 }
 bar(cord,spar(.924),V(-2.39,.72,.12),.012,8);
 gather(root,parts)
}
function lantern(root){
 const parts=batch({paper:['LitRicePaper','rice'],rib:['BentBamboo','bamboo'],cap:['LampEndGrain','gunwale'],hook:['Handle','iron']});
 const {paper,rib,cap,hook}=parts;
 const at=(r,a,h)=>V(r*cos(a),h-.36,r*sin(a));
 const shell=(v,offset=0)=>.041+.049*pow(sin(PI*v),.655)+offset;
 paper.grid(64,30,(u,v)=>{
  const a=u*turn,r=shell(v)-.0018*sin(14*a)**2;
  return [at(r,a,(v-.5)*.248),u,v,1]
 },true);
 for(let i=0;i<28;i++){
   const a=turn*i/28;
   tube(rib,v=>at(shell(v,.001),a,(v-.5)*.248),.0023,17,5)
 }
 for(const p of [.04,.32,.68,.96]){
  tube(rib,t=>at(shell(p,.003),t*turn,(p-.5)*.248),.00225,54,5)
 }
 for(const s of [-1,1]){
  cap.grid(36,6,(u,v,i,j)=>{
   const r=[.001,.047,.052,.052,.047,.044,.001][j];
   return [at(r,u*turn,s*(.118+v*.019)),u,v,.88]
  },s>0);
  tube(rib,t=>at(.052,turn*t,s*.128),.0025,40,6)
 }
 for(const s of [-1,1])bar(hook,V(s*.032,-.225,0),V(0,-.165,0),.0027,6);
 tube(rib,t=>V(.002*sin(46*t),-.17*t,.002*cos(46*t)),.004,45,5);
 blob(rib,V(0,-.16,0),.0095,.012,.0095);
 gather(root,parts)
}
function fisherman(root,R){
 const parts=batch({garb:['IndigoTwills','cloth'],cape:['StrawRaincoat','cape'],hem:['ReedBundles','cape'],beard:['SilverWhiskers','hair'],tie:['CoirBinding','stubble'],flesh:['AnglerFaceHands','skin'],hat:['WovenHat','bamboo'],flakes:['SettledFrost','flake'],rod:['FishingPole','bamboo'],line:['SilkTrace','strand']});
 const {garb,cape,hem,beard,tie,flesh,hat,flakes,rod,line}=parts;
 // The seated silhouette is sculpted with asymmetric horizontal sections.
 function contour(b,rows,m=40,ripple=0){
  b.grid(m,rows.length-1,(u,v,i,j)=>{
   const [y,x,w,h,z=0]=rows[j],t=u*turn,s=1+ripple*(sin(11*t+v*3)+cos(5*t-v));
   return [V(x+w*cos(t)*s,y,z+h*sin(t)*s),v,u,1]
  },true)
 }
 contour(garb,[[.155,-.14,.15,.19],[.217,-.143,.194,.21],[.31,-.157,.18,.185],[.42,-.175,.154,.186],[.52,-.215,.166,.208],[.63,-.253,.176,.236],[.683,-.286,.153,.243],[.73,-.305,.13,.226],[.788,-.33,.107,.172],[.805,-.357,.088,.09]],52,.018);
 function cat(points){const c=new T.CatmullRomCurve3(points);return t=>c.getPoint(t)}
 const rodPath=u=>V(-.578-2.31*u,.485+.99*u-.485*u*u-.103*u**6,.034+.13*u);
 for(const s of [-1,1]){
  const point=(x,y,z)=>V(x,y,z*s);
  const thigh=cat([point(-.096,.24,.105),point(-.29,.286,.118),point(-.466,.36,.15),point(-.61,.398,.159),point(-.652,.384,.152),point(-.676,.335,.149),point(-.695,.238,.134),point(-.718,.136,.114)]);
  const r=t=>.116-.055*t+.012*sin(4*t)+.006*sin(29*t);
  sweep(garb,thigh,r,t=>r(t)*1.04,26,16,.84);
  blob(garb,point(-.767,.112,.108),.145,.05,.069,.59);
  for(let i=0;i<6;i++){
   const f=i/6;
   tube(tie,t=>point(-.724+.061*cos(t*turn),.129+.086*f+.003*sin(t*turn),.113+.066*sin(t*turn)),.0065,16,5,.7);
  }
  const grip=rodPath(s<0?.11:.066);
  const wrist=grip.clone().add(V(.06,-.012,.014*s));
  const arm=cat([point(-.299,.661,.185),point(-.332,.578,.231),point(-.382,.486,.238),point(-.462,.464,.223),point(-.543,.48,.188),wrist]);
  sweep(garb,arm,t=>.082-.038*t+.006*sin(23*t),t=>.09-.036*t+.007*sin(26*t),25,16,.97);
  const cuff=t=>arm(.886+t*.114);
  sweep(garb,cuff,.057,.062,6,14,.69);
  sweep(flesh,t=>lerp(wrist,grip,t),.037,.031,4,12,.93);
  blob(flesh,grip,.051,.034,.032,1,13,8);
  for(let i=0;i<4;i++){
   const x=(i-1.5)*.015;
   tube(flesh,t=>grip.clone().add(V(x+.007*cos(t*PI),-.004-.026*sin(t*PI)-x*.42,s*(.03*cos(PI*t)-.003))),.0087,7,6,.85)
  }
  tube(flesh,t=>grip.clone().add(V(.024-.054*t,.027+.007*sin(PI*t),s*(.013-.02*t))),.011,4,7);
  const fold=cat([point(-.31,.664,.167),point(-.342,.559,.221),point(-.394,.493,.24),point(-.493,.498,.208)]);
  for(let i=0;i<34;i++){
    const offset=R()*.099-.035,length=.53+R()*.42;
    tube(hem,t=>fold(t*length).add(point(.014*sin(PI*t),offset-.071*t,.014+.081*sin(PI*t))),t=>.0048*(1-.82*t),5,4,.28+R()*.52)
  }
 }
 // Profile: recessed eye line, projecting nose and moustache, high collar.
 contour(flesh,[[.746,-.356,.073,.071],[.804,-.357,.072,.073],[.839,-.376,.065,.068],[.858,-.421,.078,.068],[.879,-.432,.088,.072],[.903,-.425,.097,.078],[.921,-.428,.098,.082],[.949,-.424,.098,.078],[.968,-.427,.106,.085],[1.019,-.409,.091,.079],[1.068,-.414,.069,.059],[1.089,-.412,.014,.018]],32);
 contour(flesh,[[.898,-.514,.008,.014],[.906,-.53,.025,.019],[.914,-.536,.026,.018],[.926,-.526,.018,.012],[.96,-.516,.012,.011]],14);
 for(const s of [-1,1]){
  blob(flesh,V(-.384,.909,s*.077),.017,.03,.012,.77);
  tube(tie,t=>V(-.521+.022*t,.933+.003*sin(t*PI),s*(.017+.038*t)),.0037,7,4,.2);
  tube(beard,t=>V(-.533+.023*t,.947+.004*sin(t*PI),s*(.015+.039*t)),.005,7,4,.63)
 }
 for(let i=0;i<185;i++){
  const a=(R()-.5)*PI*.94,s=sin(a);
  const y=.867+R()*.041+.045*s*s,len=.153-.072*abs(s)+.065*R(),x=-.425-.097*cos(a);
  const drift=.011+R()*.014;
  tube(beard,t=>V(x-.025*t-.029*sin(PI*t)+.007*sin(5*t+a),y-t*len,.079*s*(1-.37*t)+drift*sin(t*4)),t=>.0047*(1-.87*t),6,4,.24+.69*R())
 }
 contour(tie,[[.764,-.31,.123,.194],[.807,-.33,.123,.155],[.847,-.343,.095,.126],[.868,-.343,.081,.096]],26,.029);
 // Three overlapping mantles with hundreds of split straw blades and cords.
 for(let layer=0;layer<3;layer++){
   const y0=.826+.01*layer,low=[.182,.341,.525][layer];
   const at=(a,t,lift=0)=>{
    const scale=[1,.93,.80][layer];
    const k=t**.69,c=cos(a),s=sin(a),flute=.007*sin(a*27+layer)+.005*sin(a*11-2*t);
    const prof=1-pow(1-t,3);
    const rx=.102+scale*(.063*prof+.125*k)+flute+lift;
    const rz=.115+scale*(.166*prof+.061*k)+flute+lift;
    const y=mix(y0,low,t)+.017*sin(13*a)*t-.042*c*k+.02*sin(22*a+1)*k;
    return V(-.337+.207*k*scale+rx*c,y,.018+rz*s)
   };
   const start=-2.21-.13*layer,end=-start;
   cape.grid(110,10,(u,v)=>[at(mix(start,end,u),v),v*1.8,u*5.2,.26+.11*(1-v)+.11*sin(52*u)]);
   for(let i=0;i<191;i++){
    const a=mix(start,end,(i+.32*R())/191),length=.91+R()*.153,spread=(R()-.5)*.11;
    const tint=.29+R()*.66,h=R()*.014;
    const f=t=>at(a+spread*t+.015*sin(4*t+a*3),t*length,.006+t*(.013+h)+.007*sin(t*7));
    const w=.004+.007*R();
    sweep(hem,f,t=>w*(1-.94*t),t=>.0038*(1-.86*t),6,4,tint,V(-sin(a),0,cos(a)));
    if(i%2===0){
     const a2=a+.012,bend=.19*R();
     tube(hem,t=>at(a2+t*spread,t*(1+bend),.008+.024*t),t=>.003*(1-.84*t),6,4,tint*.74)
    }
    if(layer===2&&R()<.82){
      const p=.09+R()*.53;
      const spot=f(p).add(V(.007*cos(a),.005,.007*sin(a)));
      blob(flakes,spot,.005+R()*.007,.006,.006+.004*R(),.69+.31*R(),5,3)
    }
   }
   tube(tie,t=>at(mix(start,end,t),.23,.018),.0068,82,5,.9)
 }
 // Split bamboo warp, coiled reed weft, snow thinned near the rim.
 const hatAt=(a,v,h=0)=>{
   const r=.009+.31*v,dx=r*cos(a);
   return V(-.434+dx,1.165-.174*pow(v,.72)+dx*.099+.004*sin(9*a)*v+h,.011+r*sin(a)*.946)
 };
 hat.grid(80,16,(u,v)=>[hatAt(u*turn,v),v*1.4,u*3.4,.51+v*.14]);
 for(let i=0;i<70;i++){
   const a=i*turn/70;
   tube(hat,t=>hatAt(a,t,.003),.0028,9,4,.48+R()*.52)
 }
 for(let i=0;i<19;i++){
   const v=.052+i*.052;
   tube(hat,t=>hatAt(t*turn,v,.0018),.0038,55,4,.48+.28*R())
 }
 tube(tie,t=>hatAt(t*turn,1),.0082,88,6,.81);
 blob(tie,V(-.434,1.159,.011),.025,.019,.025,.88);
 flakes.grid(66,12,(u,v)=>{
   const a=u*turn,f=v*(.765+.128*sin(5*a)+.043*sin(17*a)+.034*R());
   return [hatAt(a,f,.009+.005*R()+.003*sin(14*a)),v,u,.88+.11*R()]
 });
 for(let i=0;i<124;i++){
   const a=turn*R(),v=.47+.51*R(),p=hatAt(a,v,.008);
   blob(flakes,p,.005+R()*.013,.004+R()*.005,.008+.004*R(),.92,5,3)
 }
 for(const s of [-1,1])tube(tie,t=>V(-.389-.079*t,.994-.173*t,s*(.123-.053*t)),.003,7,5);
 tube(rod,rodPath,t=>.0144-.009*t,61,9,.78);
 for(let i=0;i<12;i++){
   const x=.076+i*.083;
   tube(tie,t=>rodPath(x+t*.007),.017-.008*x,2,8,.86)
 }
 const tip=rodPath(1);
 const sink=V(-3.05,-.035,.2);
 tube(line,t=>lerp(tip,sink,t).add(V(-.017*sin(PI*t),0,.004*sin(PI*t))),.00172,18,4);
 gather(root,parts)
}
function rocks(root,R){
 const pieces=batch({base:['MetamorphicRock','granite'],cap:['ReefSleet','flake']});
 for(const [x,z,r,d,h,seed] of [
    [-.006,-.014,.324,.243,.296,1.7],[.269,.062,.197,.144,.144,3.3],
    [-.257,-.031,.116,.132,.074,2.4],[.147,.163,.098,.08,.082,4.2],
    [.399,.018,.079,.102,.061,5.3],[-.098,-.19,.151,.114,.099,6.8]]){
   // Schist with inclined bedding planes, analytic ridges and a damp skirt.
   const crag=(a,t,ice=false)=>{
     const u=cos(a),v=sin(a),k=cos(1.54*t),sx=k*u,sz=k*v;
     const lamina=sin(12*sx+sz*3+seed)+.45*cos(25*sx+sz*6-seed);
     const ridge=.58*abs(cos(9*sx+4*sz+seed))+.36*abs(cos(16*sz-6*sx+seed))+.12*sin(33*sx+58*sz);
     const warp=1+.093*sin(5*a+seed)+.052*sin(7*a-1)+.025*cos(11*a+seed+5*t);
     const amp=ice?.021:.055,flake=ice?.014+.006*sin(14*a)+.007*R():0;
     const stage=.06*lamina+.105*ridge-.031;
     const y=h*(sin(t*1.52)-.14+.23*sx+stage*k+amp*sin(11*a+9*t)*k)+flake;
     return V(x+r*(sx*warp+.08*t),y,z+d*sz*warp)
   };
   const n=r>.26?88:42;
   pieces.base.grid(n,n/2,(u,v)=>{
     const p=crag(u*turn,1.39*v-.39);
     return [p,u*3,v*1.4,.35+.59*ease(Math.min(1,Math.max(0,p.y/.105)))+.12*R()]
   },true);
   pieces.cap.grid(n,n/4,(u,v)=>{
     const a=u*turn,p=crag(a,1-v*(.472+.105*sin(4*a+seed)+.051*cos(7*a)+.018*R()),true);
     if(v===1)p.y-=.021;
     return [p,u,v,.88+.1*R()]
   });
   for(let i=0;i<66;i++){
     const a=R()*turn,t=.55+R()*.421;
     blob(pieces.cap,crag(a,t,true),.007+R()*.014,.009,.008+R()*.015,.94,5,3)
   }
 }
 gather(root,pieces)
}
export function carve(){
 let state=975319;
 const R=()=>(state=state*16807%2147483647)/2147483647;
 const root=new T.Group();root.name='WinterKit';
 for(const [name,gen] of Object.entries({Hull:shell,Angler:fisherman,Lantern:lantern,Reef:rocks})){
  const p=new T.Group();p.name=name;gen(p,R);root.add(p)
 }
 return root
}
