import {warm} from './fluid-warm.js';
export {warm};
// 两块独立的局部水线域，共享相同的 MAC 离散与 1/120 s 时钟。
// 正方向为 +x、+z，故从上看正涡量顺时针。岸礁保留已验算的 168 × 64 网格。
// 舟域在主线程以 0.16 m 间距推进，每次绘制在显卡上细化到 0.08 m。
function domain(W,H,dx,cx,cy,hull){
const N=W*H,dt=1/120,dtX=dt/dx,r=hull?3:5,px=cx+(hull?22:4*r);
const field=()=>new Float32Array(N);
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const water=field(),openX=field(),openY=field(),factor=field(),ink=field();
const start=W+1,end=N-W-1,interior=Math.fround(1.81/4);
for(let j=1;j<H-1;j++)for(let i=1;i<W;i++){
  const k=i+j*W;
  const a=hull?((i-cx)*r*dx/2.14)**2+((j-cy)*r*dx/.445)**2:(i-cx)**2+(j-cy)**2;
  if(a>r*r){
    water[k]=1;
    if(hull){
      if(i>cx-6 && i<cx+14 && a<(r+.94)**2)ink[k]=1;
    }else if(i<=cx+1&&a<(r+1.6)**2)ink[k]=1;
  }
}
// MAC face arrays. At cell k, left velocity is a[k], top velocity b[k].
for(let k=start;k<end;k++){
  openX[k]=water[k]*water[k-1];
  openY[k]=water[k]*water[k-W];
}
for(let j=1;j<H-1;j++)for(let i=1;i<W-1;i++){
  const k=i+j*W;
  if(water[k])factor[k]=1.81/(openX[k]+openX[k+1]+openY[k]+openY[k+W]);
}
// Two-pass semi-Lagrangian MacCormack, bounded by the donor neighbourhood.
// A single-cell ghost rim covers the domain exits, including fast local flow.
function sample(src,x,y){
  return interpolate(src,clamp(x,1e-5,W-1.00001),clamp(y,1e-5,H-1.00001))
}
function interpolate(src,x,y){
  const ix=x|0,iy=y|0,a=x-ix,b=y-iy,p=ix+iy*W;
  const l=src[p],r=src[p+1],m=src[p+W],n=src[p+W+1];
  return (l+(r-l)*a)*(1-b)+(m+(n-m)*a)*b
}
function correct(src,original,k,i,j,x,y){
  x=clamp(x,1e-5,W-1.00001);y=clamp(y,1e-5,H-1.00001);
  const fixed=src[k]+(original[k]-interpolate(src,x,y))*.5;
  // 反向落点在 (x,y)。镜像回 (i,j) 的原始供体，限制 MacCormack 过冲。
  const home=clamp(2*i-Math.ceil(x),0,W-2)+clamp(2*j-Math.ceil(y),0,H-2)*W;
  const o=original[home],d=original[home+1],f=original[home+W],g=original[home+W+1];
  return clamp(fixed,Math.min(o,d,f,g),Math.max(o,d,f,g))
}
const unitX=field(),unitY=field(),fields=['a','b','p','smoke'];
let basis=false;
function unpack(str){
  const raw=atob(str);
  if(raw.length!==4*N&&raw.length!==16*N)throw Error('流场数据尺寸不正确');
  const data=new DataView(new ArrayBuffer(raw.length));
  for(let i=0;i<raw.length;i++)data.setUint8(i,raw.charCodeAt(i));
  const arr=new Float32Array(raw.length/4);
  for(let i=0;i<arr.length;i++)arr[i]=data.getFloat32(i*4,true);
  return arr
}
return class MAC{
  constructor({inflowSpeed=1.6,viscosity=.004,vorticity=1.5}={}){
    Object.assign(this,{w:W,h:H,dx,dt,cx,cy,r,px,py:cy,tick:0,inflowSpeed,viscosity,vorticity});
    this.u=field();this.v=field();this.curl=field();this.smoke=field();
    this.a=field();this.b=field();this.p=field();this.ua=field();this.vb=field();this.traced=field();
    this.sa=field();this.sb=field();this.press=field();
    this.previous=new Float32Array(4*N);this.hasPrevious=false;
    this.revision=0;
    this.peak=this.cfl=this.signal=0;
    this.crossings=[];this.frequency=this.st=null;this.armed=false;
    // Solenoidal response to one unit of inflow. Reuse for changes of boundary
    // speed so that a slider event does not dump a pressure impulse at the inlet.
    if(!basis){
      for(let j=1;j<H-1;j++)for(let i=1;i<W;i++){
        const k=i+j*W;
        if(i===1||openX[k])this.a[k]=1;
      }
      this.project(700);unitX.set(this.a);unitY.set(this.b);this.p.fill(0);basis=true
    }
    for(let k=0;k<N;k++){
      this.a[k]=unitX[k]*inflowSpeed;this.b[k]=unitY[k]*inflowSpeed
    }
    for(let j=1;j<H-1;j++)for(let i=1;i<W;i++){
      const k=i+j*W;
      // A single small wake perturbation at startup. No periodic forcing.
      if(openY[k])this.b[k]+=.08*inflowSpeed*Math.exp(-((i-cx-(hull?16:2*r))**2+(j-cy)**2)/18);
    }
    this.project(40);
    this.p.fill(0);
    this.measure();
  }
  get re(){return 2*r*dx*this.inflowSpeed/this.viscosity}
  set(changes){
    const {inflowSpeed,viscosity,vorticity}={inflowSpeed:this.inflowSpeed,viscosity:this.viscosity,vorticity:this.vorticity,...changes};
    if(inflowSpeed===this.inflowSpeed&&viscosity===this.viscosity&&vorticity===this.vorticity)return this;
    if(![inflowSpeed,viscosity,vorticity].every(Number.isFinite)||inflowSpeed<=0||viscosity<=0||vorticity<0||viscosity*dt/(dx*dx)>.25)throw Error('流速、黏度或涡量参数不合法');
    const delta=inflowSpeed-this.inflowSpeed;
    if(delta!==0)for(let k=0;k<N;k++){
      this.a[k]+=delta*unitX[k];this.b[k]+=delta*unitY[k]
    }
    Object.assign(this,{inflowSpeed,viscosity,vorticity});
    this.crossings=[];this.armed=false;this.hasPrevious=false;this.revision++;
    this.measure();
    return this
  }
  dump(){
    const {tick,inflowSpeed,viscosity,vorticity,armed,crossings}=this;
    const state={version:1,tick,inflowSpeed,viscosity,vorticity,armed,crossings:crossings.slice()};
    for(const key of fields)state[key]=this[key].slice();
    state.previous=this.hasPrevious?this.previous.slice():null;
    return state
  }
  load(data){
    const {version,tick,inflowSpeed,viscosity,vorticity,armed,crossings}=data;
    if(version!==1||!Number.isInteger(tick)||tick<0||!Array.isArray(crossings))throw Error('流场快照不正确');
    for(const key of fields){
      const a=typeof data[key]==='string'?unpack(data[key]):data[key];
      if(a.length!==N||!a.every(Number.isFinite))throw Error('流场快照数据异常');
      this[key].set(a)
    }
    this.hasPrevious=!!data.previous;
    if(this.hasPrevious){
      const seed=typeof data.previous==='string'?unpack(data.previous):data.previous;
      if(seed.length!==this.previous.length||!seed.every(Number.isFinite))throw Error('上个子步的流场种子无效');
      this.previous.set(seed)
    }
    this.revision++;
    Object.assign(this,{tick,inflowSpeed,viscosity,vorticity,armed,crossings:crossings.slice()});
    this.measure(false);return this
  }
  project(count){
    const {a,b,p,press}=this;
    for(let j=1;j<H-1;j++){
      const k=j*W+W-1;
      a[k]=a[k-1];
    }
    for(let k=start;k<end;k++)if(factor[k]){
      press[k]=a[k]-a[k+1]+b[k]-b[k+W];
    }
    for(let n=0;n<count;n++){
      for(let k=start;k<end;k++)if(factor[k]){
        // 四邻无障碍时保留相同的加法顺序，省去四次掩模读取。
        const neighbours=factor[k]===interior
          ?press[k]+p[k-1]+p[k+1]+p[k-W]+p[k+W]
          :press[k]+openX[k]*p[k-1]+openX[k+1]*p[k+1]+openY[k]*p[k-W]+openY[k+W]*p[k+W];
        p[k]=(1-1.81)*p[k]+factor[k]*neighbours;
      }
    }
    for(let k=start;k<end;k++){
      if(openX[k])a[k]+=p[k-1]-p[k];
      if(openY[k])b[k]+=p[k-W]-p[k]
    }
    for(let i=0;i<W;i++){
      a[i]=a[W+i];a[N-W+i]=a[N-W*2+i]
    }
    for(let j=1;j<H-1;j++){
      const k=j*W+W-1;
      b[k]=b[k-1];a[k-W+1]=a[k-W+2];
    }
  }
  measure(update=true){
    const {a,b,u,v,curl}=this;
    let top=0,cfl=0,div=0;
    for(let k=start;k<end;k++)if(factor[k]){
      u[k]=.5*(a[k]+a[k+1]);v[k]=.5*(b[k]+b[k+W]);
      cfl=Math.max(cfl,Math.abs(u[k])+Math.abs(v[k]));
      div=Math.max(div,Math.abs(a[k+1]-a[k]+b[k+W]-b[k]))
    }
    for(let k=start;k<end;k++)if(factor[k]){
      curl[k]=(b[k+1]+b[k+W+1]-b[k-1]-b[k+W-1]-a[k+W]-a[k+W+1]+a[k-W]+a[k-W+1])/(4*dx);
      top=Math.max(top,Math.abs(curl[k]))
    }
    this.peak=top;this.cfl=cfl*dtX;this.div=div/dx;
    const prev=this.signal,now=this.signal=v[px+W*cy],threshold=.035*this.inflowSpeed;
    if(update&&now < -threshold)this.armed=true;
    if(update&&this.armed&&prev<0&&now>=0){
      this.crossings.push(this.tick-1-prev/(now-prev));this.armed=false;
      if(this.crossings.length>6)this.crossings.shift();
    }
    const times=this.crossings;
    this.frequency=times.length>=4&&(this.tick-times[times.length-1])*dt<this.dx*2*r*14/this.inflowSpeed?
      (times.length-1)/((times[times.length-1]-times[0])*dt):null;
    this.st=this.frequency?this.frequency*dx*2*r/this.inflowSpeed:null
  }
  // 最后一子步的输入保留给两条 GPU 路径。固定输入，避免 seek 或刷新率引入额外时间。
  pack(out){
    const {u,v,curl,smoke}=this;
    for(let i=0;i<N;i++){
      const k=4*i;out[k]=u[i];out[k+1]=v[i];out[k+2]=curl[i];out[k+3]=smoke[i]
    }
    return out
  }
  step(){
    this.pack(this.previous);this.hasPrevious=true;this.revision++;
    const {a,b,u,v,curl,ua,vb,sa,sb,smoke,traced}=this;
    const visc=this.viscosity*dtX/dx,eps=this.vorticity*dtX*dx*dx;
    for(let j=1;j<H-1;j++)for(let i=1;i<W-1;i++){
      const k=i+j*W;
      if(!water[k])continue;
      const nx=Math.abs(curl[k+1])-Math.abs(curl[k-1]);
      const ny=Math.abs(curl[k+W])-Math.abs(curl[k-W]);
      const c=eps*curl[k]/Math.sqrt(nx*nx+ny*ny+1e-12);
      if(openX[k]){
        const vy=.5*(v[k-1]+v[k]);
        ua[k]=sample(a,i-dtX*a[k],j-dtX*vy);
        sa[k]=visc*(a[k-1]+a[k+1]+a[k-W]+a[k+W]-4*a[k])+ny*c
      } else if(i===1)ua[k]=this.inflowSpeed;
      if(openY[k]){
        const vx=.5*(u[k-W]+u[k]);
        vb[k]=sample(b,i-dtX*vx,j-dtX*b[k]);
        sb[k]=visc*(b[k-1]+b[k+1]+b[k-W]+b[k+W]-4*b[k])-nx*c
      }
      traced[k]=sample(smoke,i-dtX*u[k],j-dtX*v[k])
    }
    for(let j=1;j<H-1;j++){
      const k=j*W+W-1;
      ua[k-W+1]=ua[k-W+2];ua[k]=ua[k-1];vb[k]=vb[k-1];traced[k]=traced[k-1]
    }
    for(let i=0;i<W;i++){
      ua[i]=ua[W+i];ua[N-W+i]=ua[N-W*2+i]
    }
    for(let j=1;j<H-1;j++)for(let i=1;i<W-1;i++){
      const k=i+j*W;
      if(!water[k])continue;
      if(openX[k]){
        const vy=.5*(v[k-1]+v[k]);
        sa[k]+=correct(ua,a,k,i,j,i+dtX*a[k],j+dtX*vy);
      }
      if(openY[k]){
        const vx=.5*(u[k-W]+u[k]);
        sb[k]+=correct(vb,b,k,i,j,i+dtX*vx,j+dtX*b[k]);
      }
      this.press[k]=correct(traced,smoke,k,i,j,i+dtX*u[k],j+dtX*v[k]);
    }
    for(let j=1;j<H-1;j++)for(let i=1;i<W-1;i++){
      const k=i+j*W;
      a[k]=openX[k]?sa[k]:i===1?this.inflowSpeed:0;
      b[k]=openY[k]?sb[k]:0;
      smoke[k]=ink[k]?1:this.press[k]
    }
    this.project(8);this.tick++;this.measure()
  }
}

}
const Reef=domain(168,64,.05,26,32,false),Hull=domain(80,24,.16,20,12,true);
export class RiverFlow extends Reef {
  constructor(knobs){super(knobs);this.boat=new Hull(knobs)}
  step(){super.step();this.boat.step()}
  set(changes){super.set(changes);this.boat.set(changes);return this}
  dump(){return {...super.dump(),boat:this.boat.dump()}}
  load(data){
    if(!data.boat||data.boat.tick!==data.tick)throw Error('两个水线域的子步必须相同');
    super.load(data);this.boat.load(data.boat);return this
  }
}
