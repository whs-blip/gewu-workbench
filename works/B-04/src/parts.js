// Local templates use metres. No DOM or renderer is required to reproduce the matrices.
import * as T from '../../../vendor/three/three.module.js';
export const SEED=240412;
const {PI,sin,cos,pow,max,min,sqrt,floor}=Math;
const V=(...p)=>new T.Vector3(...p),up=V(0,1,0);
export const roof=z=>3.8-.52*z+.036*z*z;
const groves=[[-6.35,1.84],[6.44,1.58],[-5.36,-1.32],[4.7,-1.46],[.18,-1.91]];
export const label={barrel:'筒瓦',pan:'板瓦',end:'滴水瓦当',rafter:'木椽',brick:'墙脚青砖',stem:'竹节',twig:'竹枝',leaf:'竹叶'};
export function population(density,leaves){
 const cols=Math.round(132*density),rows=46;
 return {barrel:cols*rows,pan:cols*rows,end:cols,rafter:Math.round(96*density),
   brick:2*5*Math.round(58*density),stem:groves.length*7*13,twig:groves.length*7*9*3,leaf:leaves}
}
function mesh(p,uv,f){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setIndex(f);g.computeVertexNormals();return g
}
// Curved fired-clay shell with squared front lip. The back edge tucks below the next course.
function tile(round){
 const pos=[],uv=[],f=[],n=round?6:4;
 for(let b=0;b<2;b++)for(let j=0;j<=n;j++){
   const a=j/n,t=(a-.5)*2;
   const x=round?.026*sin(t*1.46):.054*t;
   const y=(round?.034*cos(t*1.46):.014*t*t-.015)-b*.007;
   for(let i=0;i<=1;i++){
     pos.push(x,y+(i-.5)*.009,(i-.5)*.084);
     uv.push(.25*a,.37*i)
   }
 }
 const d=2*(n+1);
 const quad=(a,b,c,z)=>f.push(a,b,c,a,c,z);
 for(let j=0;j<n;j++){
   const i=2*j;
   quad(i,i+1,i+3,i+2);quad(i+d,i+d+2,i+d+3,i+d+1);
   quad(i+1,i+d+1,i+d+3,i+3);quad(i+2,i+d+2,i+d,i)
 }
 quad(0,d,d+1,1);quad(d-1,d*2-1,d*2-2,d-2);
 return mesh(pos,uv,f)
}
function medallion(){
 const p=[],uv=[],f=[];
 const n=24,contour=[[.001,.019],[.009,.021],[.014,.016],[.025,.012],[.027,.017],[.03,.016],[.031,.004],[.027,-.021],[.001,-.023]];
 for(const [i,[r,z]] of contour.entries()){
  for(let j=0;j<n;j++){
   const a=j*2*PI/n,R=r*(i===2?1+.31*cos(6*a):1);
   p.push(R*cos(a),R*sin(a),z+(i===3?.002*cos(6*a):0));
   uv.push(.5+R*cos(a)*13,.5+R*sin(a)*13);
   if(i){
    const b=(i-1)*n+j,c=(i-1)*n+(j+1)%n;
    f.push(b,b+n,c+n,b,c+n,c)
   }
  }
 }
 for(let j=1;j<n-1;j++)f.push(0,j,j+1,8*n,8*n+j+1,8*n+j);
 return mesh(p,uv,f)
}
function leaf(){
 const p=[],uv=[],f=[];
 for(let j=0;j<=3;j++){
   const t=j/3;
   for(const i of [-1,1]){
    p.push(t,.187*sin(t*PI)-.12*t*t+.014*i,t*t*.077+i*.098);
    uv.push(t,(i+1)*.5)
   }
   if(j)f.push(2*j-2,2*j-1,2*j,2*j,2*j-1,2*j+1)
 }
 return mesh(p,uv,f)
}
function joint(){
 const r=[.94,1.13,.96,.92,.87],h=[-.5,-.465,-.427,-.12,.5];
 return new T.LatheGeometry(h.map((y,i)=>new T.Vector2(r[i],y)),8)
}
export function masters(density=1,leaves=24000){
 const counts=population(density,leaves);
 let seed=SEED;const random=()=>((seed=seed*16807%2147483647)/2147483647),drift=()=>random()-.5;
 const obj=new T.Object3D(),value=new T.Color();
 function slot(name,geometry,color){
   const count=counts[name],matrices=new Float32Array(16*count),colors=new Float32Array(3*count);
   let i=0;
   function put(x,y,z,sx,sy,sz,alpha,beta,gamma,v){
    obj.position.set(x,y,z);obj.rotation.set(alpha,beta,gamma,'YXZ');obj.scale.set(sx,sy,sz);
    obj.updateMatrix();obj.matrix.toArray(matrices,16*i);
    value.setRGB(v,v*(.984+.035*random()),v*(.95+.076*random())).toArray(colors,i*3);i++
   }
   return {name,geometry,count,matrices,colors,color,put}
 }
 const barrel=slot('barrel',tile(true),0x63686c),pan=slot('pan',tile(false),0x4a5157);
 const end=slot('end',medallion(),0x878785);
 const rafter=slot('rafter',new T.CylinderGeometry(.037,.042,1,10),0xac724b);
 const brick=slot('brick',new T.BoxGeometry(1,1,1),0x899097);
 const stem=slot('stem',joint(),0x698232),twig=slot('twig',new T.CylinderGeometry(.32,1,1,4,1,true),0x596630);
 const foliage=slot('leaf',leaf(),0xffffff);
 const cols=end.count,pitch=14.16/cols;
 for(let j=0;j<cols;j++){
   const x=-7.08+(j+.5)*pitch;
   for(let i=0;i<46;i++){
    const z=.019+i*2.115/45,a=Math.atan(.52-.072*z),s=pitch/.108;
    const wear=.72+.46*random();
    pan.put(x,roof(z)+.018+.002*drift(),z,s,1,1,a,.014*drift(),.032*drift(),wear);
    barrel.put(x-.49*pitch,roof(z)+.027+.002*drift(),z,s,1,1,a,.02*drift(),.036*drift(),.6+.45*random())
   }
   end.put(x-.49*pitch,roof(2.17)+.029,2.184,pitch/.108,1,1,.064,0,.22*drift(),.79+.32*random())
 }
 for(let i=0;i<rafter.count;i++)rafter.put(13.99*((i+.5)/rafter.count-.5),roof(1.092)-.059,1.092,.97,2.42,1,PI/2+.411,0,0,.65+.44*random());
 const n=brick.count/10,w=13.84/n;
 for(const side of [-1,1])for(let i=0;i<5;i++)for(let j=0;j<n;j++){
   const x=(j+.5+(i%2?.22:-.22))*w-6.92;
   brick.put(x,.072+i*.072,side*(.144+.003*drift()),w-.004,.068,.052,0,.009*drift(),0,.66+.47*random())
 }
 // Vegetation seed deliberately independent of the roof density.
 seed=75126;
 const axis=new T.Quaternion(),rot=new T.Euler(0,0,0,'YXZ');
 function rod(slot,a,b,r,v){
   const dir=b.clone().sub(a),len=dir.length(),p=a.clone().lerp(b,.5);
   rot.setFromQuaternion(axis.setFromUnitVectors(up,dir.normalize()),'YXZ');
   slot.put(p.x,p.y,p.z,r,len,r,rot.x,rot.y,rot.z,v)
 }
 const sprouts=[];
 for(const [i,[gx,gz]] of groves.entries())for(let j=0;j<7;j++){
   const h=(i<2?2.12:2.96)+(i<2?2.1:1.85)*random();
   const bx=gx+.32*drift(),bz=gz+.32*drift(),dx=1.12*drift()+.13*Math.sign(gx),dz=.43*drift();
   const root=.014+.013*random();
   const node=t=>{
    const arch=i===1?Math.sin(Math.min(1,t*h/2)*PI*.56):0;
    return V(bx+dx*t*t+.74*arch,.004+t*h,bz+dz*t*t-.24*arch)
   };
   for(let k=0;k<13;k++)rod(stem,node(k/13),node((k+1)/13),root*(1-.72*k/13),.63+.63*random());
   const twist=2*PI*random();
   for(let u=0;u<9;u++){
    const a=twist+u*2.39,t=(u+4)/13,from=node(t),reach=(.19+.64*random())*(1.2-.44*t);
    const q=V(reach*cos(a),.26+.34*random(),reach*.75*sin(a));
    let prev=from;
    for(let v=1;v<=3;v++){
     const f=v/3,pt=from.clone().addScaledVector(q,f);
     pt.y+=sin(f*PI)*.096;
     rod(twig,prev,pt,.006*(1.19-f*.64),.66+.42*random());prev=pt;
     sprouts.push({pt,a})
    }
   }
 }
 for(let i=0;i<leaves;i++){
   const {pt:p,a}=sprouts[i*467%sprouts.length];
   const theta=a+drift()*3.54,t=.109+.123*random();
   const gloss=.83+.44*drift(),tone=random();
   foliage.put(p.x+.24*drift(),p.y+.197*drift(),p.z+.24*drift(),t,t,t*(.59+.37*random()),drift()*2.22,-theta,drift()*1.5-.12,gloss);
   value.setRGB(.039+.129*tone,.103+.187*tone,.012+.039*tone).multiplyScalar(gloss).toArray(foliage.colors,3*i)
 }
 return [barrel,pan,end,rafter,brick,stem,twig,foliage]
}
// Compute from rest pose, not from the preceding frame. The same input gives bit-identical matrices after seek.
export function windMatrices(rest,out,count,s,k){
 const t=s.tick/120,w=k.breezeStrength;
 for(let i=0;i<count*16;i+=16){
   const x=rest[i+12],y=rest[i+13],z=rest[i+14],a=t*1.17+s.wind*.51+x*1.7+z*1.35;
   const bend=w*(.069*sin(a)+.028*sin(a*1.94+y)+.017*sin(3.52*a+y*.6))*min(1,y*.58);
   const c=cos(bend),d=sin(bend);
   for(const n of [0,4,8]){
    out[i+n]=c*rest[i+n]-d*rest[i+n+1];out[i+n+1]=d*rest[i+n]+c*rest[i+n+1]
   }
   out[i+12]=x+bend*y*.19;out[i+13]=y+.17*bend;out[i+14]=z+bend*.22
 }
 return out
}
