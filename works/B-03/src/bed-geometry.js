import * as T from 'three';
const {sin,cos,exp,pow,abs,max,min,PI}=Math,TAU=PI*2;
const V=(...p)=>new T.Vector3(...p), clip=(v,a,b)=>max(a,min(v,b));
export function stream(seed){return ()=>((seed=seed*16807%2147483647)/2147483647)}
// The vertices carry linear albedo, exposure to the moon and contact occlusion.
// UV is local detail space. The caustic light field is projected in world space.
class Batch{
 constructor(){this.xyz=[];this.rgb=[];this.uv=[];this.idx=[]}
 point(x,y,z,tint,e,u=x+.19*y,v=z+.37*y){
  this.xyz.push(x,y,z);
  this.uv.push(u,v);
  this.rgb.push(tint[0]*e,tint[1]*e,tint[2]*e)
 }
 grid(nx,ny,fn){
  const first=this.xyz.length/3;
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
   fn(i/nx,j/ny,i,j);
   if(i&&j){
    const k=first+i+j*(nx+1);
    this.idx.push(k-nx-2,k-1,k,k,k-nx-1,k-nx-2)
   }
  }
 }
 finish(){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
  g.setIndex(this.idx);g.computeVertexNormals();
  return g
 }
}
const reefX=-1.56,reefZ=3.65;
export function floorHeight(bank,x,z){
 const d=x-bank(z),r=(x-reefX)**2+(z-reefZ)**2;
 return -2.063+.718*exp(-d*d*2.55)+.19*exp(-r*1.48)+.016*sin(x*3+z)*cos(z*8+x)+.013*sin(7*z+3*x)
}

function terrace(B,bank,R){
 const tint=[.16,.151,.124];
 const site=(x,z)=>B.point(x,floorHeight(bank,x,z),z,tint,.27+R()*.36);
 B.grid(90,100,(u,v)=>{
  const z=12.2*v-6.1,b=bank(z);
  site(b+u*(6.3-b),z)
 });
 for(const z of [-6.1,6.1])B.grid(90,1,(u,v)=>{
   const x=bank(z)+u*(6.3-bank(z));
   if(v)site(x,z);else B.point(x,-2.1,z,tint,.09)
 });
 B.grid(100,1,(u,v)=>{
   const z=12.2*u-6.1;
   if(v)site(6.3,z);else B.point(6.3,-2.1,z,tint,.09)
 })
}

function cobbles(B,bank,R){
 const palette=[[.155,.163,.167],[.215,.194,.155],[.196,.202,.169],[.141,.133,.111],[.146,.176,.181],[.206,.162,.11],[.09,.115,.12],[.096,.111,.114],[.252,.255,.215]];
 const cells=new Map(),step=.25;
 const key=(i,j)=>i*100+j;
 // Variable-radius disk packing. Small angular pieces occupy the crevices.
 let count=0;
 function tryStone(x,z,r){
  if(abs(z)>6.1-.96*r||x<bank(z)+r*1.05||x>6.3-r*1.02)return;
  const i=Math.floor(x/step),j=Math.floor(z/step),d=Math.ceil((r+.43)/step);
  for(let a=i-d;a<=i+d;a++)for(let b=j-d;b<=j+d;b++){
    const near=cells.get(key(a,b));if(!near)continue;
    for(const p of near)if((x-p.x)**2+(z-p.z)**2<.6724*(r+p.r)**2)return
  }
  const k=key(i,j);if(!cells.has(k))cells.set(k,[]);
  cells.get(k).push({x,z,r});count++;
  const rx=r*(.89+R()*.11),rz=r*(.56+R()*.36),ry=r*(.42+.46*R()),alpha=R()*PI,cs=cos(alpha),sn=sin(alpha);
  const h=floorHeight(bank,x,z)-.036*r,tint=palette[Math.floor(R()*palette.length)];
  const bankOcclusion=1-.7*exp(-((x-bank(z))**2)*1.7);
  const darkPatch=exp(-(.35*(x-reefX)**2+.55*(z-reefZ)**2));
  const scale=(.66+.56*R())*(1-.56*darkPatch)*bankOcclusion,phase=TAU*R();
  const close=z>3||x>4.45;
  const n=r>.22?12:r>.12||close&&r>.084?9:close?7:5,depth=n>=9?5:n>=7?4:3;
  B.grid(n,depth,(u,v)=>{
    const a=TAU*u,phi=v*2.06-.49;
    const ny=sin(phi),nx=cos(a)*cos(phi),nz=sin(a)*cos(phi);
    const warp=1+.07*sin(4*a+phase)*cos(phi)+.04*sin(2*a+phase+6*v);
    const xx=rx*nx*warp,zz=rz*nz*warp,dy=ry*(ny+.068*sin(3*a+phase)*cos(phi)-.13*nz);
    const X=clip(x+cs*xx-sn*zz,bank(z+sn*xx+cs*zz)+.0006,6.299);
    const Z=clip(z+sn*xx+cs*zz,-6.099,6.099);
    const direct=clip((.35*nx+.29*nz+.84*ny),0,1);
    const height=clip((ny+.35)*1.42,0,1);
    const e=scale*(.11+.70*direct+.40*max(0,ny)+.23*pow(max(0,direct),9))*(.15+.85*height)*(.72+.4*R());
    B.point(X,max(-2.099,h+dy),Z,tint,e)
  })
 }
 for(const item of [[.18,5.31,.41],[1.58,5.59,.34],[3.57,4.91,.42],[5.38,4.86,.25],[-2.41,5.26,.32],[5.56,2.43,.32]])tryStone(...item);
 for(const [tries,a,b] of [[470,.132,.33],[2000,.077,.145],[4100,.039,.092]]){
  for(let i=0;i<tries;i++){
    const z=i%3===0?4+R()*2.1:R()*12.2-6.1;
    const x=i%7===0?4.8+1.48*R():bank(z)+R()*(6.3-bank(z));
    tryStone(x,z,a+R()*(b-a))
  }
 }
 return count
}

function reef(B,R){
 // Tilted joint planes continue below the snow-crusted waterline mesh.
 for(const [dx,dz,h,r,depth] of [[0,0,2.042,.43,.34],[.266,.06,2.027,.25,.202],[-.248,-.024,2.028,.20,.16],[.34,.09,1.31,.35,.26],[-.39,.35,.76,.30,.3]]){
  const a0=R()*TAU;
  B.grid(32,21,(u,v)=>{
   const a=u*TAU,p=cos(a),q=sin(a),w=.64+(1-v)*1.36+.07*sin(19*v+3*p)+.085*cos(4*a+a0)+.047*sin(7*a+v);
   const x=reefX+dx+p*r*w+.17*(v-1),z=reefZ+dz+q*depth*w;
   const y=-2.09+h*v+.045*max(0,1-v)*sin(14*p+v*6);
   const e=(.103+.079*cos(a-1.61))*(.65+R()*.44)*(.83+.19*sin(a*3+28*v));
   B.point(x,max(-2.099,y),z,[.148,.171,.19],e)
  });
  const y=-2.09+h;
  B.grid(32,1,(u,v)=>B.point(reefX+dx+cos(TAU*u)*r*.77*v,y,reefZ+dz+sin(TAU*u)*depth*.77*v,[.058,.08,.084],.83))
 }
}
function oldWood(B,R){
 const trunk=[.16,.096,.039],heart=[.395,.26,.116];
 function limb(points,r,n,steps){
  const curve=new T.CatmullRomCurve3(points.map(p=>V(...p))),frame=curve.computeFrenetFrames(steps,false),len=curve.getLength();
  const torsion=R()*4.1;
  for(let j=0;j<=steps;j++){
   const t=j/steps,p=curve.getPointAt(t),a=frame.normals[j],b=frame.binormals[j],taper=(1-.29*t)*(.95+.1*sin(t*13));
   for(let i=0;i<=n;i++){
    const angle=i*TAU/n+sin(t*5+torsion)*.23,c=cos(angle),s=sin(angle);
    const bark=.7*sin(i*13+torsion)+.31*sin(angle*5-1.3*t)+.21*sin(angle*9+3.1*t);
    const edge=(j===steps?1:j===0?-1:0);
    const pos=p.clone().addScaledVector(a,c*r*taper*(1+bark*.145)).addScaledVector(b,s*r*taper*(1+bark*.152)).addScaledVector(frame.tangents[j],edge*r*(.11+.32*R()));
    const e=(.16+max(.0,c*a.y+s*b.y+.2)*.96)*(.88+bark*.46)*(.87+.19*R());
    const k=B.xyz.length/3;
    const dry=bark>.63||bark>.36&&sin(t*18+torsion)>.37;
    B.point(pos.x,max(-2.099,pos.y),pos.z,dry?heart:trunk,e,t*len*.53,i*r*8.1);
    if(i&&j)B.idx.push(k-n-2,k-1,k,k,k-n-1,k-n-2)
   }
  }
  for(const [end,j] of [[0,0],[1,steps]]){
   const p=curve.getPointAt(end),a=frame.normals[j],b=frame.binormals[j];
   B.grid(n,4,(u,v)=>{
    const h=TAU*u,t=v*r*(end?.68:1.07),s=p.clone().addScaledVector(a,t*cos(h)).addScaledVector(b,t*sin(h));
    B.point(s.x,s.y,s.z,heart,.36+.27*sin(v*28)+.21*R())
   })
  }
 }
 limb([[1.55,-1.91,5.53],[2.04,-1.798,5.31],[2.7,-1.58,5.29],[3.44,-1.22,5.19],[4.17,-.992,5.13],[4.58,-.944,5.04],[5.01,-1.049,5.24]],.111,24,64);
 limb([[2.93,-1.47,5.19],[2.44,-1.31,5.05],[1.87,-1.13,4.94],[1.52,-1.195,4.81]],.066,17,39);
 limb([[3.37,-1.235,5.212],[3.69,-.987,5.25],[3.86,-.772,5.215],[4.14,-.582,5.34]],.052,14,24);
 limb([[4.58,-.95,5.038],[4.91,-.897,5.023],[5.18,-.695,4.978]],.039,12,19);
 limb([[4.894,-.911,5.046],[5.183,-.912,5.113],[5.396,-.817,5.241]],.026,11,14);
 limb([[2.71,-1.568,5.288],[2.93,-1.712,5.652],[3.21,-1.891,5.744]],.058,13,23);
 limb([[3.89,-.732,5.261],[4.14,-.642,5.351],[4.29,-.513,5.38],[4.47,-.45,5.41]],.019,9,17);
 limb([[3.70,-.98,5.25],[3.694,-.889,5.179],[3.78,-.715,5.145]],.021,8,14);
 limb([[2.50,-1.32,5.048],[2.21,-1.215,5.192],[1.87,-1.255,5.195]],.024,8,16);
 limb([[4.98,-.842,5.01],[5.13,-.887,4.87],[5.37,-.793,4.89],[5.5,-.598,4.844]],.019,9,19);
 limb([[2.45,-1.676,5.28],[2.16,-1.58,5.31],[1.82,-1.69,5.38],[1.536,-1.85,5.53]],.029,10,19);
 limb([[2.069,-1.79,5.31],[1.88,-1.85,5.51],[1.74,-2.037,5.63]],.049,10,19);
 for(let i=0;i<11;i++){
  const t=R(),x=2.84+.89*t,y=-1.53+.44*t,z=5.22+.041*sin(6*t);
  limb([[x,y,z],[x+.034,y+.038,z-.086],[x+.135,y+.053,z-.194]],.012+.014*R(),6,6)
 }
}

function drownedBank(B,bank,R){
 // The underwater side of the weathered shore closes the line of sight
 // between the terrace and the free surface in the refraction pass.
 const pigment=[.056,.081,.083];
 B.grid(160,32,(u,v)=>{
   const z=(u-.5)*12.2,y=-1.69+1.684*v,cut=.026*sin(z*23+3*v)+.035*sin(z*9-v*6);
   const slab=.045*sin(z*13+cut)*cos(v*18+z*.48)+.031*cos(z*37+v*4.4);
   const toe=.12+.2*(1-v)**3+slab+cut;
   const shadow=.032+.14*(1-v)**2+.138*R()**3;
   B.point(bank(z)+max(.004,toe*(1-v**4)),y,z,pigment,shadow,z*.8,y*1.5)
 })
}
export function stones(bank){
 const B=new Batch(),R=stream(345523);
 terrace(B,bank,R);const count=cobbles(B,bank,R);oldWood(B,R);reef(B,R);drownedBank(B,bank,R);
 const g=B.finish();g.userData={stones:count};return g
}

export function ribbons(bank){
 const R=stream(16017),B=new Batch(),growth=[];
 const patches=[[.32,4.82,.77,24],[4.36,5.56,1.03,27],[4.79,5.38,.57,13],[5.56,2.38,.89,17],[5.56,-.62,1.04,21],[-2.54,5.76,.45,12],[-1.31,1.78,.61,16],[2.71,-3.09,.76,18],[1.2,-4.02,.89,18],[5.59,-4.07,.81,16]];
 for(const [ax,az,scale,n] of patches)for(let j=0;j<n;j++){
   const x=ax+(R()-.5)*.32,z=az+(R()-.5)*.42;
   const y=floorHeight(bank,x,z)-.004;
   const L=scale*(.68+.86*R()),seed=R()*TAU,hue=R(),amp=R()*.38+.24,w=.016+R()*.017;
   const shade=[.146+hue*.193,.207+hue*.162,.033+hue*.039];
   const level=B.xyz.length/3;
   const depth=(R()-.5)*.68;
   growth.push({level,x,z,L,seed,amp});
   B.grid(2,12,(u,v)=>{
    const twist=seed+v*4.68;
    const width=(u-.5)*2*w*(1-.24*v)*pow(sin(PI*(.065+.935*v)),.62);
    const ridge=(u===.5?.009:0)*sin(PI*v);
    B.point(x+cos(twist)*width,y+L*v+ridge,z+sin(twist)*width+depth*v,shade,(u===.5?1.44:.72)*(.08+.89*v),u,v)
   })
 }
 const g=B.finish(),base=g.attributes.position.array.slice(),attr=g.attributes.position;
 attr.setUsage(T.DynamicDrawUsage);
 function update(t,flow){
  for(const {level,x,z,L,seed,amp} of growth){
   const i=clip(Math.floor((x-reefX)/flow.dx+flow.cx),1,flow.w-2);
   const j=clip(Math.floor((z-reefZ)/flow.dx+flow.cy),1,flow.h-2);
   const k=i+j*flow.w;
   const current=(abs(z-reefZ)<1.57?flow.u[k]:flow.inflowSpeed);
   const lean=clip(amp+.18*current+.06*sin(t*1.8+seed),.23,.96);
   for(let h=0;h<=12;h++){
    const q=h/12,phase=t*2.37-9*q+seed;
    const bend=lean*q*L*(.51+.72*q)+.099*q*sin(phase);
    const rise=L*q*(1-.49*lean*lean*q)+.063*q*cos(phase);
    for(let c=0;c<3;c++){
     const i=level+3*h+c;
     attr.setXYZ(i,min(6.277,base[i*3]+bend),base[i*3+1]+rise-L*q,clip(base[i*3+2]+.034*sin(phase)*q,-6.085,6.085))
    }
   }
  }
  attr.needsUpdate=true
 }
 return {g,update}
}
