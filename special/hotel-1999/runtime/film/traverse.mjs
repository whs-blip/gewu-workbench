import {angle,clear} from './threshold.mjs'
// The sleeping rooms have short sightlines. Ease to a stop before their tables.
// The open terrace has another metre of travel and a longer pause for the chime.
const order=[1,6,2,3,4,5,0],ramp=x=>{let u=Math.min(1,Math.max(0,x));return u*u*u*(10+u*(-15+6*u))}
const frames=[
 // approach, settle, pitch, hold, finishing angle
 [1.29,-.43,-.044,4.52,-.51],
 [1.19,-.45,-.04,3.93,-.34],
 [1.21,-.29,.092,4.01,-.41],
 [1.16,.37,.032,4.11,.5],
 [1.15,-.52,-.17,4.04,-.625],
 [1.28,-.21,-.118,3.86,-.29],
 [2.075,-.04,.012,5.91,.086]
]
export function traverse(p){
 const route=order.slice(order.indexOf(p.i)).concat(order.slice(0,order.indexOf(p.i)))
 let stage='ready',time=0,j=0,rotation=0,from=0,pitch=0,switched=false,prev=p.crosses
 const turn=()=>{
   stage='turn';time=0;from=p.yaw;pitch=p.pitch;switched=false
   let q=angle(Math.atan2(p.here.x-p.x,p.here.z-p.z)-from)
   if(Math.abs(q)>3.02&&((j%2===0)!==(q<0)))q-=Math.sign(q)*2*Math.PI
   rotation=q
 }
 p.auto=false;p.aim=false;p.turn=null;p.coast=0;p.flight=null
 if(p.there.i!==route[1])p.goTo(route[1])
 return {step(dt){
   time+=dt
   if(stage==='ready'&&time>1.21){stage='walk';time=0;p.startWalk()}
   if(stage==='see'){
     const [,yaw,tilt,hold,last]=frames[p.i],v=ramp(time/(hold*.76)),u=ramp((time-hold*.45)/(hold*.55))
     p.yaw=angle(from+yaw*v+(last-yaw)*u)
     p.pitch=pitch+(tilt-pitch)*v+(.026-.046*(p.i===4))*u
     if(time>=hold){
       if(j===6)return false
       turn()
     }
   }
   if(stage==='turn'){
     let k=ramp(time/4.07)
     if(!switched&&time>.24){
       p.goTo(route[j+1]);p.turn=null;switched=true
       p.hue=(p.hue+2)%4
     }
     // One small forward step while turning. Retain the real collision bounds.
     if(p.i>0&&p.i<6&&time<2.32){
       let dz=.73*(ramp(time/2.32)-ramp((time-dt)/2.32))
       if(clear(p.i,p.x,p.z+dz)){p.z+=dz;p.step+=dz}
     }
     p.yaw=angle(from+rotation*k);p.pitch=pitch+(-.066-pitch)*k+.066*Math.sin(k*Math.PI)
     if(time>4.95){time=0;stage='walk';p.startWalk()}
   }
   p.advance(dt)
   if(prev!==p.crosses){
     prev=p.crosses;j++;time=0;stage='see';from=p.yaw;pitch=p.pitch
     p.coast=frames[p.i][0]
   }
   if(stage==='walk'&&time>7.5)return false
   return true
 },get index(){return j},get phase(){return stage}}
}
