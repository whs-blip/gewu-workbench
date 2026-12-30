import {levels,sat,defaults,rise} from './block.mjs'
import {props} from './journey.mjs'
const {PI,cos,sin,abs,hypot,atan2,exp}=Math
export const clamp=(a,l,h)=>Math.max(l,Math.min(h,a))
export const angle=x=>atan2(sin(x),cos(x))
export const front=(p,g)=>(p.x-g.x)*sin(g.a)+(p.z-g.z)*cos(g.a)
export const lateral=(p,g)=>(p.x-g.x)*cos(g.a)-(p.z-g.z)*sin(g.a)
export function via(p,a,b){
 const q=b.a-a.a+PI,c=cos(q),s=sin(q),x=p.x-a.x,z=p.z-a.z
 return {...p,x:b.x+c*x+s*z,z:b.z+c*z-s*x,i:b.i,yaw:angle(p.yaw+q),vx:c*p.vx+s*p.vz,vz:c*p.vz-s*p.vx}
}
export const roomStart=i=>i?3.49:-7.2
export const roomEnd=i=>i?i===6?7.42:8.14:-1.67
export function clear(i,x,z){
 if(!i&&((x<-1.33&&x> -4.62&&z>-2.36)||x< -5.48||x>2.45))return false
 if(i&&abs(x)>4.22)return false
 if(i===6&&z>5.86&&abs(x)>.925)return false
 if(z<roomStart(i)||z>roomEnd(i))return false
 return !props[i].some(([a,b,c,d])=>x>a&&x<b&&z>c&&z<d)
}
export const gate=(i,x=0,z=i?3.565:-6.15,a=0)=>({i,x,z,a,age:3})
export class Passage{
 constructor(){
  Object.assign(this,{i:1,x:-.34,z:3.53,yaw:.084,pitch:-.052,vx:0,vz:0,jump:0,vy:0,t:0,step:0,move:0,crosses:0,walk:false,turn:null,size:.823,wanted:.823,seaEpoch:null,crossTime:-8,glideIn:0,glideOut:0,aim:false,hue:0,active:0,flight:null,side:0,far:6,auto:false,surge:0,arrival:-16,gates:[gate(1,0,6.41,PI),gate(6,0,5.14,0)]})
 }
 get here(){return this.gates[this.side]}
 get there(){return this.gates[1-this.side]}
 near(){let [a,b]=this.gates
  if(a.i===b.i)this.side=+(hypot(a.x-this.x,a.z-this.z)>hypot(b.x-this.x,b.z-this.z))
  return this.here
 }
 goTo(i){
    if(i===this.i)return
    this.near()
    const exit=i===6?gate(6,0,5.14):gate(i)
    const dx=this.here.x-this.x,dz=this.here.z-this.z
    if(hypot(dx,dz)<.55){
      const x=this.here.x+sin(this.here.a)*.77,z=this.here.z+cos(this.here.a)*.77
      if(clear(this.i,x,z)){this.pullAway={x,z,rem:.72}}
    }
    if(front(this,this.here)<0)this.here.a=angle(this.here.a+PI)
    this.gates[1-this.side]=exit;this.far=i;this.here.age=0
    this.turn=atan2(this.here.x-this.x,this.here.z-this.z)
    this.coast=0;this.auto=this.aim=false;this.flight=null
 }
 point(d){return {x:this.x+d*sin(this.yaw),z:this.z+d*cos(this.yaw)}}
 designate(direction,tilt=this.pitch){
   // Nearest upright arch in the horizontal ray's free span.
   const theta=direction??this.yaw,dx=sin(theta),dz=cos(theta)
   let d=.2
   for(;d<5.1;d+=.05)if(!clear(this.i,this.x+d*dx,this.z+d*dz))break
   let reach=tilt<-.285?1.44/Math.tan(-tilt):5.06
   d=Math.min(reach,d-.18)
   if(d<.81)return null
   return gate(this.i,this.x+d*dx,this.z+d*dz,angle(theta+PI))
 }
 cast(k,direction,tilt){
    let to=this.designate(direction,tilt)
    if(!to||this.flight)return false
    k=k??this.active
    const other=this.gates[1-k]
    if(other.i===to.i&&hypot(to.x-other.x,to.z-other.z)<2.21*this.size)return false
    this.aim=false;this.auto=false
    this.flight={target:to,k,start:this.t,duration:.44,from:{x:this.x+.27*cos(this.yaw)+.6*sin(this.yaw),z:this.z-.27*sin(this.yaw)+.6*cos(this.yaw),y:this.eye()-.192}}
    return true
 }
 startWalk(){
    this.near();this.coast=0;this.glideIn=0;this.turn=null;this.auto=true;this.walkTime=0;this.aim=false
 }
 eye(){return 1.49+this.jump+.009*this.move*sin(this.step*10.31)-.007*this.surge+.0026*sin(this.t*1.72)}
 camera(){
   const r=.008*this.move*cos(this.step*5.16)
   return {x:this.x+r*cos(this.yaw),y:levels[this.i]+this.eye(),z:this.z-r*sin(this.yaw),heading:this.yaw,tilt:this.pitch,fov:92.8+.49*this.move+1.35*this.surge,roll:.0019*Math.sin(this.t*1.42)}
 }
 state(i=this.i){
    let s=defaults(this.t)
    Object.assign(s,{x:this.x,z:this.z,y:levels[i],i,yaw:this.yaw,d:[1,1,1,1,1,1,1],phase:this.step*5.17,walk:this.move,free:true})
    if(i!==6)s.t=this.t
    if(i===6)s.t=this.seaEpoch==null?82.65+.52*sin(this.t*.42):this.seaBase+(this.t-this.seaEpoch)
    if(this.here&&this.there)s.through={x:this.here.x,z:this.here.z,age:this.here.age,scale:this.size,room:this.there.i,gain:sat(1-.231*hypot(this.here.x-this.x,this.here.z-this.z))}
    return s
 }
 advance(dt,w=0,h=0,run=false){
   if(w||h){this.coast=0;this.turn=null;this.auto=false;this.pullAway=null}
   const n=Math.ceil(dt*100)
   for(let j=0;j<n;j++)this.tick(dt/n,w,h,run)
 }
 tick(dt,w,h,run){
   this.t+=dt
   this.size+=(this.wanted-this.size)*(1-exp(-dt*11))
   const wish=this.here.i===this.i?1-rise(hypot(this.here.x-this.x,this.here.z-this.z),.04,1.19):0
   this.surge+=(wish-this.surge)*(1-exp(-dt*7.31))
   for(let g of this.gates)g.age+=dt
   if(this.flight&&this.t-this.flight.start>=this.flight.duration){
     const {k,target}=this.flight;this.gates[k]=target;target.age=0;this.flight=null;this.active=1-k;this.side=k
     this.cue?.('bolt')
   }
   if(this.vy>0||this.jump>0){
     this.vy-=9.4*dt;this.jump=Math.max(0,this.jump+this.vy*dt)
     if(!this.jump){this.vy=0;this.cue?.('step')}
   }
   if(this.pullAway){
     let m=this.pullAway
     this.x+=(m.x-this.x)*(1-exp(-dt*6.3));this.z+=(m.z-this.z)*(1-exp(-dt*6.3))
     this.vx=this.vz=0
     m.rem-=dt
     if(m.rem<0)this.pullAway=null
     return
   }
   let pace=run?3.97:1.79
   if(this.turn!=null){
     this.yaw=angle(this.yaw+clamp(angle(this.turn-this.yaw)*(1-exp(-dt*5.71)),-3.7*dt,3.7*dt))
     this.pitch+=(-.045-this.pitch)*(1-exp(-dt*5))
     if(abs(angle(this.turn-this.yaw))<.002)this.turn=null
   }
   if(this.auto){
     let a=this.here,x=a.x-this.x,z=a.z-this.z,r=hypot(x,z)
     const err=angle(atan2(x,z)-this.yaw)
     if(r>.195)this.yaw=angle(this.yaw+clamp(err*(1-exp(-dt*6.8)),-4.23*dt,4.23*dt))
     this.pitch+=(-.025-this.pitch)*(1-exp(-dt*5.8))
     this.glideIn+=dt
     pace=1.32*rise(this.glideIn,0,.59)
     w=r<.25?1:1-rise(abs(err),.08,.84)
     this.walkTime+=dt
     if(this.walkTime>7)this.auto=false
   }
   if(this.coast>0){this.coast-=dt;w=1;pace=1.32*rise(this.coast,0,1.25)}
   const factor=pace/Math.max(1,hypot(w,h)),dx=factor*(w*sin(this.yaw)+h*cos(this.yaw)),dz=factor*(w*cos(this.yaw)-h*sin(this.yaw))
   const k=1-exp(-dt*(this.jump?.95:10.54))
   this.vx+=(dx-this.vx)*k;this.vz+=(dz-this.vz)*k
   const next={x:this.x+this.vx*dt,z:this.z+this.vz*dt}
   for(let j=0;j<2;j++){
     let g=this.gates[j],ex=this.gates[1-j]
     if(g.i!==this.i||g.age<.33||ex.age<.33)continue
     let before=front(this,g),after=front(next,g)
     if(before*after>0||Math.abs(after-before)<.00000005||(lateral(next,g)/(1.045*this.size))**2+((this.eye()-1.336)/(1.474*this.size))**2>.95)continue
     let target=via({...this,...next},g,ex)
     if(!clear(target.i,target.x,target.z))continue
     this.i=target.i;this.x=target.x;this.z=target.z;this.yaw=target.yaw;this.vx=target.vx;this.vz=target.vz
     if(target.i===6&&this.seaEpoch==null){this.seaBase=82.65+.52*sin(this.t*.42);this.seaEpoch=this.t}
     this.side=1-j;this.turn=null;this.crossTime=this.t;this.crosses++;this.cue?.('ice')
     if(this.auto){this.auto=false;this.coast=target.i===6?2.083:1.516}
     this.arrival=this.t
     return
   }
   if(clear(this.i,next.x,this.z))this.x=next.x;else this.vx=0
   if(clear(this.i,this.x,next.z))this.z=next.z;else this.vz=0
   
   let speed=hypot(this.vx,this.vz)
   this.move+=(sat(speed/1.41)*(this.jump>0?0:1)-this.move)*(1-exp(-dt*8))
   if(!this.jump)this.step+=speed*dt
 }
}
