import * as T from 'three';

// World frame: X across the flow, Z towards the cut. A single edge curve is
// shared by the water cap, geological section and the submerged river bed.
const { PI, sin, cos, abs, exp, pow, sqrt, floor, max, min, hypot }=Math;
const turn=2*PI,left=-6.30,end=6.10;
const V=(...v)=>new T.Vector3(...v),C=hex=>new T.Color(hex);
const mix=(a,b,t)=>a+(b-a)*t;
const sat=t=>min(1,max(0,t));
const fade=t=>sat(t)**2*(3-2*sat(t));
const signed=(t,p)=>Math.sign(t)*pow(abs(t),p);
const key=(x,z)=>{let i=(Math.imul(x,1586213)^Math.imul(z,7198337));i=Math.imul(i^i>>>13,1274126177);return ((i^i>>>16)>>>0)/2147483648-1};
function noise(x,z){
 const i=floor(x),j=floor(z),u=fade(x-i),v=fade(z-j);
 return mix(mix(key(i,j),key(i+1,j),u),mix(key(i,j+1),key(i+1,j+1),u),v)
}
function salt(seed){return (a=0,b=1)=>a+(b-a)*((seed=seed*16807%2147483647)/2147483647)}
export function bank(z){return -2.27-.227*z+.23*sin(z*1.57)+.14*cos(z*2.13)}
function cut(x,z){
 const d=bank(z)-x;
 const hill=1.10*exp(-((x+5.26)**2*.52+z*z*.19));
 return -.065+(.94+hill)*fade(d/2.28)+fade(d/.35)*(.086*noise(x*1.7,z*1.4)+.115*sin(z*1.5+.34*x)+.032*noise(x*6,z*6))
}
function earth(x,z){
 const tilt=.014*sin(x*4+1.1*cos(2*z))+.011*noise(x*8,z*8);
 return [cut(x,z),-.145+tilt,-.531+tilt*1.11,-1.266+tilt,-1.735+tilt*.85,-2.10]
}
class Batch{
 constructor(name,label,tile,rough=.91){
   Object.assign(this,{name,label,tile,rough,p:[],idx:[],rgb:[],uv:[]})
 }
 pt(p,tint,k,u,v){
  this.p.push(p.x,p.y,p.z);this.rgb.push(max(0,k*tint.r),max(0,k*tint.g),max(0,k*tint.b));this.uv.push(u,v)
 }
 grid(n,m,vertex,flip=false){
   let first=this.p.length/3;
   for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    this.pt(...vertex(i/n,j/m,i,j));
    if(!i||!j)continue;
    const a=first+(j-1)*(n+1)+i-1,b=a+1,c=a+n+1,d=c+1;
    if(flip)this.idx.push(a,c,b,c,d,b);else this.idx.push(a,b,c,c,b,d)
   }
 }
 mesh(mat){
  const g=new T.BufferGeometry();
  for(const [k,a,n] of [['position',this.p,3],['color',this.rgb,3],['uv',this.uv,2]])g.setAttribute(k,new T.Float32BufferAttribute(a,n));
  // Remove the collapsed triangles at swept pole rings before upload.
  const p=g.attributes.position.array,indices=[];
  for(let i=0;i<this.idx.length;i+=3){
    const a=this.idx[i],b=this.idx[i+1],c=this.idx[i+2];
    const u=3*a,v=3*b,w=3*c;
    const x=p[v]-p[u],y=p[v+1]-p[u+1],z=p[v+2]-p[u+2];
    const h=p[w]-p[u],j=p[w+1]-p[u+1],k=p[w+2]-p[u+2];
    if((y*k-z*j)**2+(z*h-x*k)**2+(x*j-y*h)**2>1e-24)indices.push(a,b,c)
  }
  g.setIndex(indices);g.computeVertexNormals();
  const o=new T.Mesh(g,mat);o.name=this.name;o.userData.label=this.label;
  o.castShadow=true;o.receiveShadow=true;return o
 }
}
const white=C(0xf2f9ff),bark=C(0x634331),moss=C(0x768337);
function sweep(b,path,radius,color,n,m,flute=0,cap=null){
 const curve=new T.CatmullRomCurve3(path.map(p=>p.isVector3?p:V(...p)));
 let axis=V(0,0,1);
 const length=curve.getLength(),rows=[];
 for(let j=0;j<=n;j++){
  const t=j/n,p=curve.getPoint(t),tan=curve.getTangent(t),r=typeof radius==='function'?radius(t):radius;
  if(abs(tan.dot(axis))>.99)axis=V(0,1,0);
  const second=tan.clone().cross(axis).normalize();
  axis=second.clone().cross(tan).normalize();
  rows.push({p,tan,axis,second,r});
 }
 b.grid(m,n,(u,v,i,j)=>{
   const {p,axis,second,r}=rows[j],w=turn*u+.98*v;
   const rib=sin(w*7+v*2.1)+.68*sin(w*12-v*4)+.34*sin(w*21+v*12);
   const dir=axis.clone().multiplyScalar(cos(w)).addScaledVector(second,sin(w));
   const k=(.83+dir.y*.22+rib*flute)*(v<.07?.78:1);
   return [p.clone().addScaledVector(dir,r*(1+flute*rib)),color,k,length*v*1.28,u*1.4]
 });
 if(cap){
   cap.grid(6,n,(u,v,i,j)=>{
    const {p,r,tan}=rows[j],side=tan.clone().cross(V(0,1,0)).normalize(),w=(u-.5)*2;
    const d=fade(v*12)*fade((1-v)*12),f=1+.14*noise(v*26,u*3);
    const q=p.clone().addScaledVector(side,.76*w*r*f);
    q.y+=(sqrt(max(.02,1-w*w*.75))*r+min(.089,.46*r)*d)*f;
    return [q,white,.77+.21*(1-w*w),v*length,u*.43]
   })
 }
}
// Superellipsoid strata and cap sample the same deformed shell. Buried halves
// close the seams at steep slopes. Rounder exponents are used for moraine.
function stone(batch,c,sz,tint,theta,seed,kind,cap=null,n=12,m=7){
 const [X,H,Z]=sz,ca=cos(theta),sa=sin(theta),p=[.86,.56,.32][kind];
 const roll=sin(seed)*.11,pitch=cos(seed*1.25)*.095;
 const sample=(u,v,snow)=>{
   const w=turn*u,a=(v-.5)*PI,rv=signed(cos(a),p);
   const i=signed(cos(w),p)*rv,j=signed(sin(w),p)*rv,b=signed(sin(a),p);
   const fr=noise(1.85*i+seed+.45*b,1.85*j-.34*b)+.34*noise(i*5.4+b,j*5.4+seed);
   const k=1+[.095,.23,.085][kind]*fr;
   const x=i*X*k,z=j*Z*k;
   const y=H*(b*(1+fr*[.10,.145,.09][kind])+roll*i+pitch*j);
   const q=V(c.x+x*ca+z*sa,c.y+y,c.z+z*ca-x*sa);
   if(snow){
    const amount=fade(snow*4.4),d=min(.093,.38*H);
    const lip=.012+.021*sin(PI*amount)+.013*noise(18*q.x,21*q.z);
    q.x+=lip*i;q.z+=lip*j;
    q.y+=(d*(.57+amount*.49+.36*fr)+min(.034,H*.16)*noise(12*q.x,12*q.z))*amount-d*.19*(1-amount);
   }
   const light=.64+.33*b+.22*fr;
   return [q,snow?white:tint,snow?.84+.11*b+.064*fr:light,(u*X*3.8+seed)*1.3,(v*H*2.7+seed)*1.3]
 };
 batch.grid(n,m,(u,v)=>sample(u,v,0),true);
 if(cap)cap.grid(H>.31?n+8:n,max(3,floor(m*.62)),(u,v)=>{
   const h=.744+.098*sin(turn*u*3+seed)+.085*cos(turn*u*2-seed)+.058*noise(7*cos(turn*u),7*sin(turn*u)+seed);
   return sample(u,mix(h,1,v),max(.0001,v))
 },true)
}
function geology(parts,R){
 const {soil,rubble,moraine,sand,granite,snow,roots}=parts;
 const rows=[soil,rubble,moraine,sand,granite];
 const palette=[0x876344,0x965536,0x5f5753,0xeeae71,0x909399].map(C);
 const edges=[
  [48,(u)=>{const z=end;return [mix(left,bank(z),u),z]}],
  [130,(u)=>{const z=mix(end,-end,u);return [bank(z),z]}],
  [52,(u)=>{const z=-end;return [mix(bank(z),left,u),z]}],
  [105,(u)=>[left,mix(-end,end,u)]]
 ];
 for(const [side,[steps,pos]] of edges.entries())for(let l=0;l<5;l++){
   const count=l===0?9:4;
   rows[l].grid(steps,count,(u,v)=>{
     const [x,z]=pos(u),h=earth(x,z),y=mix(h[l],h[l+1],v),w=side%2?z:x;
     const rough=noise(10*w,18*y)+.42*noise(28*w,39*y);
     const d=(.01*rough-.008)*sin(v*PI)*fade(u*15)*fade(15-u*15);
     const light=.94+.16*rough-.25*pow(abs(2*v-1),5);
     return [V(x+(side===1?d:side===3?-d:0),y,z+(side===0?d:side===2?-d:0)),palette[l],light,w*(l===4?.81:1.75),y*(l===3?5.4:l===4?1.08:1.68)]
   },true)
 }
 soil.grid(44,135,(u,v)=>{
   const z=mix(-end,end,v),x=mix(left,bank(z),u),y=cut(x,z);
   return [V(x,y,z),palette[0],.52+.16*noise(x*8,z*8),x,z]
 },true);
 const cover=(u,v)=>{
  const z=mix(-end,end,v),limit=bank(z)-.38+.14*noise(z*3,5),x=mix(left,limit,u);
  const d=fade((1-u)*13)*fade(u*37+.65)*fade(v*66+.56)*fade((1-v)*65+.56);
  return V(x,cut(x,z)+(.139+.047*noise(x*2,z*2)+.026*noise(x*9,z*9))*d+.008,z)
 };
 snow.grid(59,154,(u,v)=>{
   const p=cover(u,v);return [p,white,.88+.085*noise(p.x*3,p.z*5),p.x*1.21,p.z*1.21]
 },true);
 for(let i=0;i<4;i++)snow.grid(i%2?154:59,4,(u,v)=>{
   const p=i===0?cover(u,1):i===1?cover(1,1-u):i===2?cover(1-u,0):cover(0,u);
   p.y=mix(p.y,cut(p.x,p.z)-.046-.071*noise(u*37,9)**2,v);
   const offset=.049*sin(v*PI)*(.68+.38*noise(u*41,v));
   p.x+=i===1?offset:i===3?-offset:0;p.z+=i===0?offset:i===2?-offset:0;
   return [p,white,.89-v*.41,u*3,v*.2]
 },true);
 const reds=[0xe29660,0xe69a68,0xdb7648,0xc26638,0xe19967],greys=[0xc6bb99,0xb8a787,0xe5be99,0xb69b77,0x959995,0xc6b181,0xc6c8b9];
 for(const l of [1,2]){
   const rr=l===2,colors=rr?greys:reds;
   const lo=rr?-1.26:-.527,hi=rr?-.532:-.14,side=bank(end),points=[];
   for(let trial=0;trial<1600;trial++){
     const size=(rr?.19:.116)*exp(-trial/(rr?450:655))+.023;
     const rx=size*R(.81,1.29),ry=size*R(.57,.97);
     const x=R(left+rx*.93,side-rx*.95),y=R(lo+ry*.87,hi-ry*.87);
     if(points.some(([a,b,w,h])=>((x-a)/(w+rx))**2+((y-b)/(h+ry))**2<.65))continue;
     points.push([x,y,rx,ry]);
     stone(rows[l],V(x,y,end-.009),[rx,ry,min(.063,size*.66)],C(colors[floor(R(0,colors.length))]),R(-.07,.07),R(0,90),rr?0:1,null,size>.115?10:7,size>.115?7:4)
   }
 }
 for(let i=0;i<33;i++){
   const x=R(left+.04,bank(end)-.34),y=cut(x,end)+.016,h=R(.16,.76)*min(1,y+.24);
   const r=R(.009,.021),path=[];
   for(let j=0;j<=6;j++)path.push(V(x+R(-.046,.046),y-j*h/6,end+.012+R(-.012,.015)));
   path[0].z=end-.042;
   sweep(roots,path,t=>r*(1.01-t),C(0xc19b60),10,5);
   for(let j=0;j<2;j++){
    const p=path[j*2+1];
    sweep(roots,[p,p.clone().add(V(R(-.071,.071),-.034,.011)),p.clone().add(V(R(-.105,.105),-R(.075,.18),.01))],t=>r*.54*(1-t),C(0xc8a576),4,4)
   }
 }
 for(let i=0;i<49;i++){
   const x=R(left+.07,bank(end)-.49),y=cut(x,end)+.026;
   stone(snow,V(x,y,end-.016),[R(.039,.11),R(.031,.084),.047],white,0,i*3.2,0,null,8,4)
 }
}
function escarpment(parts,R){
 const {crag,snow,green,treads}=parts;
 const strands=salt(934);
 const cast=(x,z,w,h,d,k)=>{
  const y=cut(x,z);
  const polished=k===2;
  const tint=C(polished?0x9ca3a3:R()<.55?0x77868c:0x928f88);
  const theta=R(-.28,.28),s=R(0,150);
  stone(polished?treads:crag,V(x,y+.025,z),[w,h,d],tint,theta,s,k,h>.11?snow:null,polished?12:h>.31?22:13,h>.31?10:7);
  if(h>.24&&R()<.75){
   for(let i=0;i<7;i++){
    const a=R(-.53,1.2),p=V(x+w*.89*cos(a),y+h*.39+R(-.08,.08),z+d*.90*sin(a));
    stone(green,p,[.14,.095,.084],moss,theta,s+i,1,null,7,4);
    if(z>-.84&&i%2===0){
      for(let f=0;f<8;f++){
        const alpha=strands(0,turn),tint=C(f%2?0x9c9a43:0x839837);
        const h=strands(.091,.23),width=strands(.013,.046);
        green.grid(1,3,(u,v)=>{
          const dr=.068+.083*v+.012*sin(7*v+f),lat=width*(u-.5)*(1-.92*v);
          const q=p.clone().add(V(cos(alpha)*dr+lat*sin(alpha),.046-h*v*v,sin(alpha)*dr-lat*cos(alpha)));
          return [q,tint,.89-.31*v+.22*sin(3*v),v,u]
        })
      }
    }
   }
  }
 };
 // A recess through the rock lets a stepped path reach the gravel strand.
 for(const [x,z,w,h,d] of [
  [-5.42,4.22,.76,.44,.85],[-4.7,4.54,.48,.32,.43],[-4.15,4.34,.53,.35,.69],
  [-5.51,3.26,.74,.47,.63],[-4.48,3.28,.82,.74,.86],[-3.61,3.48,.44,.43,.58],
  [-3.58,2.85,.51,.68,.55],[-5.55,2.14,.57,.44,.62],[-4.55,2.21,.89,.56,.7],
  [-3.67,2.05,.54,.32,.32],[-3.21,2.39,.43,.41,.49],[-3.04,3.36,.36,.25,.33],
  [-4.35,-.42,.56,.37,.44],[-3.54,-.35,.67,.54,.88],[-2.62,-.44,.53,.56,.54],
  [-2.26,-.71,.43,.35,.66],[-3.29,-1.65,.98,.48,.64],[-4.43,-2.09,1.18,.45,.83],
  [-2.32,-2.27,.72,.63,.58],[-2.04,-1.6,.54,.39,.6],[-1.68,-2.54,.42,.35,.49],
  [-1.59,-3.18,.55,.38,.59],[-2.13,-3.93,.84,.53,.87],[-1.09,-4.31,.59,.59,.64],
  [-3.64,-4.83,1.18,.46,.78],[-4.54,-3.86,.68,.38,.63],[-5.34,-1.1,.61,.34,.69]
 ])cast(x,z,w,h,d,1);
 for(let i=0;i<108;i++){
  const z=R(-5.74,5.78);
  if(z>-.12&&z<1.78)continue;
  const x=bank(z)-R(-.12,1.2),r=R(.084,.31);
  if(x-r<left+.13)continue;
  cast(x,z,r,R(.3,.96)*r,r*R(.65,1.22),1)
 }
 for(let i=0;i<6;i++){
  const t=i/5,x=-2.53-1.55*t,z=1.29-.70*t+.14*sin(2*PI*t);
  const y=.069+t*1.33+.021*sin(6*t);
  stone(treads,V(x,y-.134,z),[.287,.16,.605],C(0xa5aba9),-.28,34+i*2,2,null,18,8);
  stone(snow,V(x-.12,y+.018,z-.045),[.166,.035,.45],white,-.28,34+i*2,1,null,14,5)
 }
 for(let i=0;i<20;i++){
  const z=R(-5.34,5.12),x=R(left+.45,bank(z)-.31);
  if(z>-.8&&z<2.26)continue;
  cast(x,z,.29,.18,.34,1)
 }
}
function undergrowth(parts,R){
 const {green,stalk}=parts;
 const mossTint=C(0x819453);
 for(let i=0;i<76;i++){
   const z=R(-5.63,5.72),x=R(left+.24,bank(z)-.03);
   if(z>.21&&z<1.72&&x>-4.31)continue;
   const y=cut(x,z)+.081;
   for(let j=0;j<8;j++){
    const a=R(0,turn),h=R(.24,.69),d=R(.06,.41);
    const tint=R()<.52?C(0xc59755):C(0x747043);
    stalk.grid(1,4,(u,v)=>{
      const w=(u-.5)*.019*(1-v)*.99;
      return [V(x+cos(a)*d*v*v+w*sin(a),y+h*(v+.19*sin(v*PI)),z+sin(a)*d*v*v-w*cos(a)),tint,.61+.46*v,u,v]
    })
   }
 }
 const clumps=[[-4.74,5.14],[-4.31,5.31],[-3.98,5.02],[-3.39,3.87],[-3.38,2.44],[-5.6,1.43],[-2.69,1.97],[-2.36,-.28],[-1.95,-1.95],[-1.33,-3.77],[-1.16,-4.94]];
 for(const [x,z] of clumps){
  const y=cut(x,z)+.104;
  for(let j=0;j<9;j++){
   const angle=turn*(j+R(-.31,.31))/9,h=R(.24,.65)*(z>5?1.39:1),d=R(.25,.55)*(z>5?1.17:1);
   const centroid=t=>V(x+cos(angle)*d*t,y+h*sin(t*2.054),z+sin(angle)*d*t);
   sweep(stalk,[centroid(0),centroid(.5),centroid(1)],t=>.006*(1.1-t),mossTint,8,4);
   const tint=R()<.5?C(0xb6c199):C(0x8fb787);
   for(let l=1;l<=13;l++)for(const s of [-1,1]){
    const t=(l+s*.177)/14,b=centroid(t),len=.102*sin(t*PI*.97)*R(.63,1.34);
    green.grid(2,1,(u,v)=>{
     const dx=u*len,dy=.55*dx+(v-.5)*.032*(1-.84*u);
     const point=b.clone().add(V(cos(angle)*dy+s*sin(angle)*dx,.21*dx+.012*sin(PI*u),sin(angle)*dy-s*cos(angle)*dx));
     return [point,t>.88?white:tint,.64+.55*u,u,v]
    })
   }
  }
 }
}
function needleAtlas(){
 const R=salt(47231),rgba=new Uint8Array(512*512*4);
 // A deterministic stroke rasterizer keeps the Blender cutout and the real-time
 // mip chain in agreement. Each clustered twig has a transparent background.
 const draw=(x,y,u,v,color,size)=>{
   const c=parseInt(color.slice(1),16),steps=Math.ceil(hypot(x-u,y-v)),r=.5*size;
   for(let i=0;i<=steps;i++){
     const a=mix(x,u,i/steps),b=mix(y,v,i/steps);
     for(let j=max(floor(b-r),0);j<=min(b+r,511);j++)for(let k=max(floor(a-r),0);k<=min(a+r,511);k++){
       if((k-a)**2+(j-b)**2>r*r)continue;
       const t=4*(k+(511-j)*512);
       rgba[t]=c>>16;rgba[t+1]=(c>>8)&255;rgba[t+2]=c&255;rgba[t+3]=255
     }
   }
 };
 for(let b=0;b<28;b++){
  const a=R(-1.1,1.1),r=R(125,329);
  const x=258+sin(a)*r*.66,y=449-cos(a)*r;
  draw(256,484,x,y,'#644831',4);
  for(let j=0;j<75;j++){
   const t=R(.35,1.05),w=a+R(-1.18,1.18),p=mix(256,x,t),q=mix(484,y,t);
   const d=R(24,74),X=p+d*sin(w),Y=q-d*cos(w);
   const rgb=['#556838','#344c24','#516841','#8f9d58','#2c532f','#516548','#7f9156'];
   draw(p,q,X,Y,rgb[floor(R(0,rgb.length))],R(2.0,4.4));
   if(t>.72&&cos(w)>.36&&R()<.47)draw(mix(p,X,.67),mix(q,Y,.67),X,Y,R()<.45?'#cedae1':'#a8c2ca',R(2.8,6.5))
  }
 }
 const tex=new T.DataTexture(rgba,512,512);
 tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
 tex.name='PowderPineAlpha';tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=2;tex.needsUpdate=true;return tex
}
function pine(parts,R){
 const {tree,snow,needles}=parts;
 const x=-5.06,z=.24,y=cut(x-.65,z)-.057,t=C(0x75513b),branch=C(0x725138);
 for(let i=0;i<12;i++){
  const a=turn*(i+R(-.3,.3))/12,l=R(.72,1.19);
  const path=[];
  for(let j=0;j<=6;j++){
   const u=j/6,X=x+l*u*cos(a)+.026*sin(i*j),Z=z+l*u*sin(a);
   const Y=cut(X-.65,Z)+.082+.48*(1-u)**4+.053*sin(j*7+i);
   path.push(V(X,Y,Z))
  }
  sweep(tree,path,u=>.143*(1-u*.93),bark,8,7,.089)
 }
 const trunk=[[x,y-.24,z],[-5.12,y+.35,.25],[-4.88,2.58,.18],[-4.64,2.91,.09],[-4.03,3.24,.1],[-3.40,3.5,-.12],[-3.06,3.83,-.22],[-3.12,4.14,-.14]];
 sweep(tree,trunk,u=>.34-.245*u+.038*sin(13*u),t,41,32,.134,snow);
 const frost=salt(4487);
 for(const [a,b,c,w] of [[-5.20,2.38,.22,.165],[-5.074,2.52,.21,.174],[-4.89,2.76,.19,.146],[-4.75,2.944,.144,.135],[-4.61,3.095,.11,.147],[-4.37,3.234,.09,.142],[-4.12,3.353,.103,.11],[-3.96,3.414,.04,.08]]){
   for(let i=0;i<4;i++){
     const x=a+frost(-.066,.081),z=c+frost(-.087,.085);
     stone(snow,V(x,b+.059+.51*(x-a),z),[w,frost(.056,.11),w*.66],white,frost(-.15,.15),frost(1,99),1,null,8,5)
   }
 }
 // Raised strips follow the torsion of the old trunk and catch the grazing light.
 const grain=salt(22086),line=new T.CatmullRomCurve3(trunk.map(a=>V(...a)));
 for(let j=0;j<18;j++){
   const a=turn*j/18,offset=grain(.03,.34),run=grain(.20,.57),path=[];
   for(let i=0;i<11;i++){
      const v=offset+i*run/10,d=.33-.245*v+.038*sin(13*v),w=a+.28*sin(5*v)+.12*sin(26*v+j);
      const side=line.getTangent(v).cross(V(0,0,1)).normalize();
      const q=line.getPoint(v).addScaledVector(side,cos(w)*d);
      q.z+=sin(w)*d;
      path.push(q)
   }
   sweep(tree,path,t=>.014+.034*sin(t*PI),j%3?bark:branch,15,5,.157)
 }
 const boughs=[
   [[-4.78,2.72,.14],[-5.1,2.92,.28],[-5.3,3.2,.41],[-5.85,3.25,.35],[-6.03,3.42,.29]],
   [[-4.6,2.93,.1],[-4.14,3.02,.22],[-3.64,2.994,.29],[-3.16,3.21,.46],[-2.62,3.15,.53],[-2.06,2.91,.63],[-1.61,2.95,.56]],
   [[-4.05,3.24,.07],[-3.36,3.17,-.03],[-2.72,3.43,-.24],[-2.26,3.34,-.3],[-1.68,3.64,-.43],[-1.15,3.6,-.5],[-.39,3.22,-.52],[.06,3.27,-.57]],
   [[-3.42,3.53,-.14],[-3.13,3.63,-.55],[-2.53,3.91,-.7],[-1.88,3.93,-.6],[-1.36,4.02,-.82]],
   [[-3.09,3.78,-.2],[-3.33,3.83,-.07],[-3.88,3.73,.08],[-4.22,3.92,.34],[-4.81,3.79,.52],[-5.12,3.94,.45]],
   [[-3.13,4.02,-.17],[-2.85,4.07,-.07],[-2.33,4.18,.04],[-1.78,4.16,.16]],
   [[-3.08,4.04,-.16],[-3.25,4.19,.11],[-3.58,4.25,.27],[-4.18,4.16,.32]],
   [[-4.06,3.24,.1],[-3.87,3.58,-.33],[-4.1,3.84,-.69],[-4.61,4.03,-1.07]]
 ];
 for(const [i,pts] of boughs.entries()){
   const path=pts.map(p=>V(...p)),n=path.length;
   sweep(tree,path,u=>(.12-.106*u)*(n<5?.62:1),branch,4*n,8,.074,i%3===1?snow:null);
   for(let j=(i<3?3:1);j<n;j++){
    const base=path[j];
    for(let side=-1;side<=1;side+=2){
     const dx=R(-.31,.44),dy=R(.12,.31),dz=side*R(.28,.76);
     const p=base.clone().add(V(dx,dy,dz));
     const second=base.clone().add(V(dx*.46+.06,dy*.36-.066,dz*.67));
     sweep(tree,[base,second,p],u=>.044-.036*u,bark,6,6,.046);
     for(let j=0;j<3;j++){
       const tip=p.clone().add(V(R(-.27,.23),R(.082,.22),R(-.22,.22)));
       sweep(tree,[p,p.clone().lerp(tip,.56).add(V(.044,-.061,0)),tip],u=>.022-.019*u,bark,4,5);
       for(let f=0;f<6;f++){
        const angle=R(0,turn),tilt=R(.15,.91),h=R(.33,.55),w=R(.52,.79);
        needles.grid(1,1,(u,v)=>{
         const a=w*(u-.5),q=h*tilt*v;
         const k=tip.clone().add(V(cos(angle)*a+sin(angle)*q,h*v*(1-.53*tilt)-.039,-sin(angle)*a+cos(angle)*q));
         return [k,white,.55+.54*v,u,v]
        })
       }
       if(R()<.81)stone(snow,tip.clone().add(V(0,.181,0)),[R(.11,.197),R(.064,.121),R(.093,.185)],white,R(0,turn),R(0,20),1,null,9,5);
       if(frost()<.66){
         const q=tip.clone().add(V(frost(-.11,.11),.195,frost(-.092,.092)));
         stone(snow,q,[.093,.079,.084],white,0,frost(1,99),0,null,6,4)
       }
     }
    }
   }
 }
}
export async function buildShore(geometryOnly=false){
 const shore=new T.Group();shore.name='WinterBank';shore.userData.label='雪岸与五层地质';
 const parts={},loader=new T.TextureLoader(),tiles={};
 for(const [key,label,tile] of [
   ['soil','腐殖表土','cedar'],['rubble','风化碎石','powder'],['moraine','冰碛卵石','powder'],['sand','砂黏土','rice'],['granite','深层花岗岩','shore-granite'],
   ['roots','垂根','cedar'],['crag','凿纹青石','shore-granite'],['snow','岸雪与松冠覆雪','powder'],['green','苔藓与冬蕨','reed'],
   ['stalk','枯草','reed'],['treads','石阶','slate'],['tree','古松枝干','cedar'],['needles','覆霜松针','pine']
 ]){
   parts[key]=new Batch('Bank_'+key,label,tile);
   if(!geometryOnly&&tile!=='pine'&&!tiles[tile])tiles[tile]=Promise.all(['color','normal','surface'].map(async channel=>{
     const prefix=tile==='shore-granite'?'../assets/':'../assets/textures/';
     const texture=await loader.loadAsync(new URL(prefix+tile+'-'+channel+'.webp',import.meta.url).href);
     texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.anisotropy=2;
     if(channel==='color')texture.colorSpace=T.SRGBColorSpace;
     return texture
   }))
 }
 geology(parts,salt(1309));escarpment(parts,salt(89012));undergrowth(parts,salt(339));
 const treeSnow=parts.snow.p.length;
 pine(parts,salt(88392));
 for(const item of Object.values(parts)){
    for(let i=0;i<item.p.length;i+=3){
       const y=item.p[i+1];
       if(item===parts.tree||item===parts.needles||(item===parts.snow&&i>=treeSnow)){
         const x=item.p[i]-.65;
         item.p[i]=x>-5.72?x:-5.72-.576*Math.tanh((-x-5.72)*1.83)
       }
       if(y>2.45)item.p[i+1]=2.45+(y-2.45)*.841;
       if(item.p[i]<left)item.p[i]=left+(item.p[i]-left)*.1
    }
    const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:item.rough});
    m.name=item.name+'PBR';m.userData.tile=item.tile;
    m.userData.relief=['Bank_rubble','Bank_moraine','Bank_soil','Bank_sand'].includes(item.name)?'shore-granite':item.tile;
    m.normalScale.setScalar(m.userData.relief==='powder'?.62:m.userData.relief!==item.tile?.81:1.11);
    if(item.tile==='pine'){
      m.map=needleAtlas();m.alphaTest=.21;
    }else if(!geometryOnly){
      [m.map,,m.roughnessMap]=await tiles[item.tile];
      m.normalMap=(await tiles[m.userData.relief])[1]
    }
    shore.add(item.mesh(m))
 }
 return shore
}
