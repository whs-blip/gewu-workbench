import {H} from '../../../shared/clock.js';
import {MIRRORS,GUARDS,TARGET,SUN_AZ,BRIDGE,BLOCKS,EMBERS,GATE,ALTAR,RADIUS,BUFFER_MS} from './layout.js';
const {PI,sin,cos,atan2,sqrt,abs,exp,hypot,round,floor,max,min}=Math;
const rad=PI/180,clamp=(x,l,h)=>min(h,max(l,x)),approach=(v,t,d)=>v+clamp(t-v,-d,d);
export const gearTeeth=[36,20,28],length=.42,gravity=18,impulse=5.68,runSpeed=4.5;
const spawn=[-4.796666666666667,BRIDGE[0].h,4.75];
const dtMs=1000*H,hitRadius=.126,epsilon=1e-8;
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const sum=(a,b,f=1)=>[a[0]+b[0]*f,a[1]+b[1]*f,a[2]+b[2]*f];
const sub=(a,b)=>sum(a,b,-1);
const unit=a=>a.map(x=>x/hypot(...a));
const angle=(a,b)=>Math.acos(clamp(abs(dot(unit(a),unit(b))),0,1));
export const reflect=(d,n)=>sum(d,n,-2*dot(d,n));
export const sunDir=elev=>[sin(SUN_AZ)*cos(elev*rad),-sin(elev*rad),cos(SUN_AZ)*cos(elev*rad)];
const piers=[-1,1].map(i=>({x:i*1.87,z:GATE[2],w:1.1,d:1,h:4.1}));
const walls=BLOCKS.concat(piers);
const leaf={x:0,z:GATE[2],w:2.66,d:.36,h:3};
const guardFoot=GUARDS.map(([x,,z])=>({x,z,w:1.1,d:1.1,h:1.65}));
const buttresses=[-1,1].flatMap(i=>[4,2,1].map((v,j)=>({x:i*(2.95+1.18*j),z:-5.27,w:1.168,d:1.33,h:(v+(i<0?1:0))*.507})));
const walkBlocks=walls.concat(guardFoot,buttresses);
const circles=[[0,-.95,1.15],...MIRRORS.map(([x,,z])=>[x,z,.49])];

// Return the first positive entry parameter of p+t*d, including all three slab pairs.
export function slab(p,d,o){
 const lo=[o.x-o.w/2,o.y||0,o.z-o.d/2],hi=[lo[0]+o.w,lo[1]+o.h,lo[2]+o.d];
 let a=0,b=Infinity;
 for(let k=0;k<3;k++){
  if(abs(d[k])<1e-12){if(p[k]<lo[k]||p[k]>hi[k])return Infinity;continue}
  const u=(lo[k]-p[k])/d[k],v=(hi[k]-p[k])/d[k];
  a=max(a,min(u,v));b=min(b,max(u,v));
  if(a>b)return Infinity
 }
 return a
}
const inside=(x,z,b,pad=0)=>abs(x-b.x)<=b.w*.5+pad&&abs(z-b.z)<=b.d*.5+pad;
function edge(p,d){
 let t=Infinity;
 for(const i of [0,2]){
  const u=i===0?6.3:6.1;
  if(abs(d[i])>1e-12)t=min(t,((d[i]>0?u:-u)-p[i])/d[i])
 }
 return t
}
function solid(p,d,gate){
 let near=edge(p,d);
 if(d[1]<0)near=min(near,-p[1]/d[1]);
 for(const b of walkBlocks)near=min(near,slab(p,d,b));
 return min(near,slab(p,d,{...leaf,y:gate*3}))
}
function disk(p,d,c,n,r){
 const denom=dot(d,n);
 if(abs(denom)<1e-10)return Infinity;
 const t=dot(sub(c,p),n)/denom;
 return t>epsilon&&hypot(...sub(sum(p,d,t),c))<=r?t:Infinity
}
export function traceLight(k,angles=[k.mirrorAngle,0,0],gate=0){
 const incoming=sunDir(k.sunElevation);
 const path=[...MIRRORS,TARGET];
 // A gimballed zero position compensates solar altitude. User offsets rotate only about Y.
 const normals=MIRRORS.map((p,i)=>{
  const d=i?unit(sub(p,path[i-1])):incoming,r=unit(sub(path[i+1],p));
  const [x,y,z]=unit(sub(r,d)),a=angles[i]*rad;
  return [x*cos(a)+z*sin(a),y,z*cos(a)-x*sin(a)]
 });
 const targetNormal=unit(sub(MIRRORS[2],TARGET));
 const source=sum(path[0],incoming,-min(10,edge(path[0],incoming.map(x=>-x))-.01));
 const segments=[],bends=[],ids=[];
 let p=source,d=incoming,focused=false,previous=-1;
 for(let pass=0;pass<7;pass++){
  let t=solid(p,d,gate),index=-1;
  for(let i=0;i<3;i++){
   if(previous===i)continue;
   const hit=disk(p,d,path[i],normals[i],RADIUS);
   if(hit<t){index=i;t=hit}
  }
  const lamp=disk(p,d,TARGET,targetNormal,hitRadius);
  if(lamp<t){t=lamp;index=3}
  const b=sum(p,d,t);
  segments.push({a:p,b,index,d});
  if(index===3){focused=ids.join(',')==='0,1,2';break}
  if(index<0)break;
  const n=normals[index],r=unit(reflect(d,n));
  bends.push({index,incidence:angle(d,n),reflection:angle(r,n),point:b,d,r});
  ids.push(index);previous=index;p=b;d=r
 }
 return {segments,normals,angles:bends,ids,focused}
}

const half=18*rad,range=7.6;
function wrap(a){return atan2(sin(a),cos(a))}
export function survey(p,yaw,player,gate=0){
 const rays=[],pitch=-.218;
 for(let i=0;i<32;i++){
  const a=yaw+half*(2*i/31-1),d=[sin(a)*cos(pitch),sin(pitch),cos(a)*cos(pitch)];
  rays.push(sum(p,d,min(range,solid(p,d,gate))))
 }
 // Exact extra visibility query to the player's upper torso prevents angular aliasing.
 const v=sub([player.x,player.y+(player.sneak ? .71:1.08),player.z],p);
 const distance=hypot(...v),delta=abs(wrap(atan2(v[0],v[2])-yaw));
 const occluder=solid(p,unit(v),gate),blocked=occluder<distance-1e-6;
 const detected=!blocked&&distance<=range&&delta<=half+1e-10;
 return {yaw,rays,delta,detected,distance,blocked,occluder}
}
function guards(s){
 return GUARDS.map((p,i)=>{
   const yaw=(i?-1:1)*(.82+.7*sin(s.tick*H*(i ? .83:1.06)+(i?2.5:-.15)));
   return survey(p,yaw,s,s.gate)
 })
}

// Exact zero-order-hold solution of θ''+2ζωθ'+ω²θ=−a/L over one simulator tick.
export function spring(theta,omega,acceleration,fn,zeta,h=H){
 const w=2*PI*fn,b=zeta*w,k=w*w,u=-acceleration/(length*k),x=theta-u;
 const d=b*b-k,q=sqrt(abs(d)),a=q*h;
 const C=d>0?Math.cosh(a):cos(a),S=q<1e-8?h:(d>0?Math.sinh(a):sin(a))/q;
 const e=exp(-b*h);
 return {theta:u+e*(C*x+S*(omega+b*x)),omega:e*(C*omega-S*(k*x+b*omega))}
}

function emit(s,type,value=0){
 const e={type,tick:s.tick,id:++s.sequence,value};
 s.events.push(e);if(s.events.length>32)s.events.shift()
}
function complete(s){
 if(!s.won){s.won=true;emit(s,'win')}
}
export function plate(x,z){
 if(z<3.4)return -1;
 return BRIDGE.findIndex(b=>inside(x,z,b,1e-9))
}
function floorAt(x,z){
 return z<3.4?0:(BRIDGE[plate(x,z)]?.h??-Infinity)
}
const starts=[null,spawn,[-4,0,-.60],ALTAR,[0,0,2.2],[0,0,2.15]];
function place(s){
 const [x,y,z]=starts[s.law];
 Object.assign(s,{x,y,z,vx:0,vy:0,vz:0,grounded:true,yaw:s.law===1?PI/2:PI,
   walk:0,walkBeat:0,land:0,elapsedMs:0,coyoteLeft:0,bufferLeft:0,departed:-1,
   jumping:false,progress:0,alarm:0,exposure:0,sneak:false})
}
export function initial(k){
 const s={tick:0,age:0,sequence:0,events:[],law:1,won:false,camera:1,angles:[k.mirrorAngle,0,0],
   selected:0,near:-1,move:[0,0],theta:0,omega:0,hits:0,last:null,gate:0,gear:0,
   picked:EMBERS.map(()=>false),stored:EMBERS.map(()=>false),carried:0,bank:0,multiplier:1,remaining:12,
   beat:0,deltaMs:0,offsetMs:null,combo:0,rate:0,hitBeats:0,judged:0,lastBeat:0,ripple:0,
   attempts:0,drive:0};
 place(s);refresh(s,k);
 return s
}
export function refresh(s,k){
 s.angles[0]=k.mirrorAngle;
 s.optics=traceLight(k,s.angles,s.gate);
 s.guards=guards(s);
 s.multiplier=[1.6,1,.7][s.camera];
 s.deltaMs=(s.beat-round(s.beat))*60000/k.rhythmBpm;
 s.coyoteLeft=!s.grounded&&!s.jumping?max(0,k.coyoteMs-s.elapsedMs):0
}
function setLaw(s,k,n){
 // Stealth starts with a usable gate, even after an unfinished mirror puzzle.
 if(n===4)k.mirrorAngle=0;
 const {tick,events,sequence,gear,camera,theta,omega,gate,hits,last}=s;
 Object.assign(s,initial(k),{tick,events,sequence,gear,camera,theta,omega,gate,hits,last,law:n});
 if(n===2){s.angles=[k.mirrorAngle,-18,24];s.gate=0;s.near=0}
 place(s);refresh(s,k)
}
function rotate(s,k,i,a){
 s.selected=i;
 const newAngle=round(clamp(a,-90,90)*10)/10;
 if(newAngle===s.angles[i])return;
 s.angles[i]=newAngle;if(i===0)k.mirrorAngle=newAngle;
 const old=s.optics.focused;
 refresh(s,k);emit(s,'mirror',newAngle);
 if(!old&&s.optics.focused)emit(s,'focus')
}
function jump(s){
 s.vy=impulse;s.grounded=false;s.jumping=true;s.coyoteLeft=0;s.bufferLeft=0;
 emit(s,'jump',s.elapsedMs)
}
export function rhythmHit(ms){return abs(ms)<=130+1e-9}
function mark(s,hit,offset,target){
 s.judged++;s.combo=hit?s.combo+1:0;
 if(hit){s.hitBeats++;s.ripple=1}
 s.rate=s.hitBeats/s.judged;s.offsetMs=offset;s.lastBeat=target;
 emit(s,hit?'chime':'miss',offset);
 if(s.combo>=4)complete(s)
}
export function act(s,k){
 switch(s.law){
  case 1:
   if(s.grounded)s.departed=plate(s.x,s.z);
   if(s.grounded||(!s.jumping&&s.elapsedMs<=k.coyoteMs+1e-9))jump(s);
   else s.bufferLeft=BUFFER_MS;
   break;
  case 2:s.selected=(s.selected+1)%3;break;
  case 3:
   if(hypot(s.x-ALTAR[0],s.z-ALTAR[2])<=1.52&&s.carried>0){
    s.bank+=s.carried;s.stored=s.picked.slice();s.carried=0;s.remaining=12;emit(s,'bank',s.bank);complete(s)
   }
   break;
  case 4:s.sneak=!s.sneak;break;
  case 5:{
   const target=round(s.beat),ms=(s.beat-target)*60000/k.rhythmBpm;
   if(target>s.lastBeat||!s.judged)mark(s,rhythmHit(ms),ms,target);
   break
  }
 }
}
export function input(s,k,key,value){
 if(key==='law')setLaw(s,k,value);
 else if(key==='move')s.move=value.slice();
 else if(key==='action')act(s,k);
 else if(key==='mirror')rotate(s,k,...value);
 else if(key==='select')s.selected=value;
 else if(key==='turn'){
   if(s.law===2)rotate(s,k,s.selected,s.angles[s.selected]+value);
   else s.camera=(s.camera+value+3)%3
 }else if(key==='camera')s.camera=value;
 else if(key==='mirrorAngle')rotate(s,k,0,value);
 else k[key]=value;
 refresh(s,k)
}


function free(x,z,s){
 if(s.gate*3<1.4&&inside(x,z,leaf,.22))return false;
 for(const b of walkBlocks)if(inside(x,z,b,.22))return false;
 for(const [cx,cz,r] of circles)if(hypot(x-cx,z-cz)<r+.22)return false;
 return true
}
function axisMotion(s,a,h){
 const dv=gravity*(a>0?1:h)*H;
 if(a>0&&a<dv){
   const t=a/gravity;
   s.y+=.5*a*t-.5*gravity*h*(H-t)**2;s.vy=-gravity*h*(H-t)
 }else{s.y+=(a-.5*dv)*H;s.vy=a-dv}
}
function lost(s){
 if(s.law===3){
   s.picked=s.stored.slice();s.carried=0;s.remaining=12
 }
 emit(s,'fall');s.attempts++;place(s)
}
function actor(s,k){
 const [ax,az]=s.move,mag=max(1,hypot(ax,az)),speed=(s.sneak?1.65:runSpeed)/mag;
 const px=s.x,pz=s.z,py=s.y,u=s.vx,v=s.vz;
 s.vx=approach(u,ax*speed,24*H);s.vz=approach(v,az*speed,24*H);
 const x=clamp(px+s.vx*H,-6.08,6.08);
 const z=clamp(pz+s.vz*H,-5.88,5.88);
 if(free(x,pz,s))s.x=x;else s.vx=0;
 if(free(s.x,z,s))s.z=z;else s.vz=0;
 if((s.x===px&&s.vx*px>0))s.vx=0;
 if((s.z===pz&&s.vz*pz>0))s.vz=0;
 const dx=s.x-px,dz=s.z-pz,dist=hypot(dx,dz);
 if(dist>1e-8)s.yaw=atan2(dx,dz);
 const f=floorAt(s.x,s.z);
 s.land=max(0,s.land-5.6*H);
 if(s.grounded){
   if(Number.isFinite(f)){
     s.y=f;s.walk+=dist;
     if(s.walk>=s.walkBeat+.45){s.walkBeat=s.walk;emit(s,'step')}
   }else{
     // Compute the exact fraction of the tick spent beyond the lip.
     const id=plate(px,pz),b=BRIDGE[id];
     const t=b&&dx?(b.x+Math.sign(dx)*b.w/2-px)/dx:dz?(3.4-pz)/dz:0;
     s.grounded=false;s.departed=id;s.elapsedMs=dtMs*(1-clamp(t,0,1));
     const dt=s.elapsedMs*.001;s.vy=-gravity*k.fallGravityScale*dt;s.y+=s.vy*dt*.5
   }
 }else{
   if(!s.jumping)s.elapsedMs+=dtMs;
   axisMotion(s,s.vy,k.fallGravityScale);
   if(s.vy<=0&&py>=f&&s.y<=f){
     const id=plate(s.x,s.z);
     if(s.jumping&&id===s.progress+1&&s.departed===s.progress){
       s.progress=id;if(s.law===1&&id===3)complete(s)
     }
     if(id<0)s.progress=0;
     s.y=f;s.grounded=true;s.jumping=false;s.elapsedMs=0;s.land=1;
     emit(s,'land',-s.vy);s.vy=0;
     // The impact loses a small part of the horizontal speed.
     s.vx*=.90;s.vz*=.90;
     if(s.bufferLeft>0){s.departed=id;jump(s)}
   }
   if(s.y<-.93)lost(s)
 }
 s.bufferLeft=max(0,s.bufferLeft-dtMs);
 s.drive=((s.vx-u)*sin(s.yaw)+(s.vz-v)*cos(s.yaw))/H;
 const springState=spring(s.theta,s.omega,s.drive,k.lanternFn,k.lanternZeta);
 Object.assign(s,springState)
}
function treasure(s){
 if(s.carried>0){
  s.remaining-=H;
  if(s.remaining<=1e-8){lost(s);return}
 }
 for(let i=0;i<EMBERS.length;i++){
  const [x,,z]=EMBERS[i];
  if(!s.picked[i]&&hypot(s.x-x,s.z-z)<.58){
    const depth=hypot(x-ALTAR[0],z-ALTAR[2]);
    const score=round(100*(1+depth/4)*s.multiplier);
    s.picked[i]=true;s.carried+=score;emit(s,'pickup',score)
  }
 }
}
function evade(s){
 if(s.won)return;
 s.alarm=0;
 for(const g of s.guards)if(!g.blocked&&g.distance<range){
   s.alarm=max(s.alarm,clamp(1-(g.delta-half)/.46,0,1))
 }
 if(s.guards.some(g=>g.detected)){
   if(!s.exposure)emit(s,'alert');
   s.exposure+=dtMs;
   if(s.exposure>=350-1e-8){emit(s,'caught');place(s);s.attempts++;s.guards=guards(s);return}
 }else s.exposure=0;
 if(abs(s.x)<1.1&&s.z<-4.68&&s.gate>.5)complete(s)
}
export function step(s,k){
 const old=floor(s.beat);s.tick++;s.age++;
 s.beat+=k.rhythmBpm*H/60;
 if(abs(s.beat-round(s.beat))<1e-10)s.beat=round(s.beat);
 s.ripple=max(0,s.ripple-H*2.25);
 actor(s,k);
 s.gate=approach(s.gate,s.optics.focused?1:0,1.3*H);
 s.gear+=(s.optics.focused ? .67:.08)*H*(1+.62*cos(2*PI*s.beat));
 refresh(s,k);
 if(s.law===2){
   const j=MIRRORS.findIndex(([x,,z])=>hypot(s.x-x,s.z-z)<=1.6);
   if(j>=0&&s.near!==j)s.selected=j;s.near=j;
   if(s.gate===1&&s.optics.focused)complete(s)
 }
 if(s.law===3)treasure(s);
 if(s.law===4)evade(s);
 if(s.law===5){
   if(floor(s.beat)!==old)emit(s,'beat',floor(s.beat));
   const target=s.lastBeat+1,ms=(s.beat-target)*60000/k.rhythmBpm;
   if(ms>130+1e-9)mark(s,false,ms,target)
 }
}
export function forecast(s,k){
 const track=[[s.x,s.y,s.z]],p={y:s.y,vy:s.jumping?s.vy:impulse};
 for(let i=1;i<=115;i++){
   const y=p.y;axisMotion(p,p.vy,k.fallGravityScale);
   const x=s.x+s.vx*i*H,z=s.z+s.vz*i*H,f=floorAt(x,z);
   if(p.vy<0&&p.y<=f&&y>=f){track.push([x,f,z]);break}
   if(abs(x)>6.3||abs(z)>6.1||p.y<-1)break;
   if(i%2===0)track.push([x,p.y,z])
 }
 return track
}
