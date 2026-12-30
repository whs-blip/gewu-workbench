import * as T from 'three';
import {clamp,smooth} from './game.js';
const vec=a=>new T.Vector3(...a);
const pose=(eye,at,fov=54,roll=0)=>({eye:vec(eye),at:vec(at),fov,roll});
function fade(a,b,u){
  return {eye:a.eye.lerp(b.eye,u),at:a.at.lerp(b.at,u),fov:T.MathUtils.lerp(a.fov,b.fov,u),roll:T.MathUtils.lerp(a.roll,b.roll,u)}
}
export function shoot(camera,story,pair,title,wall,override='auto'){
  const t=story.time,ar=camera.aspect,port=clamp((1.15-ar)*1.7);
  let speed=0,steer=0,cycle=false,flight=null,air=0,p;
  const ring=()=>pose([3.62,2.28,1.45],[5.94,2.37,0],51);
  const high=()=>pose([0,59+port*3,23],[0,1.7,7],64);
  const rise=u=>fade(ring(),pose([1.86,13,6],[5.88,2.35,0],54),u);
  function flyby(f,s){
    const [x,y,z,v]=f.sample(s).birds[0];
    const follow=pose([x+.12,y+.96,z+2.52+port*2],[x,y+.18,z-1.12],49,-v*.036);
    const profile=pose([x+1.36,y+.35,z-1.58-port],[x,y,z-.08],45,.025*Math.cos(s));
    const above=pose([x-1,y+6.9,z+4],[x,y-4,z-8],65);
    const side=smooth(1,6,s)*(1-smooth(6,10,s))+smooth(22,26,s)*(1-smooth(28,30,s));
    let result=fade(follow,above,smooth(10,13,s)*(1-smooth(15,17,s)));
    // Swing around the wing tip; keep the lens outside the articulated span.
    const blended=fade(result,profile,side);blended.eye.x+=Math.sin(side*Math.PI)*1.83;
    if(override==='bird')return pose([x+.06,y+.99,z+2.55+port*1.4],[x,y+.19,z-1.22],48,-v*.036);
    if(override==='portrait')return profile;
    if(override==='above')return above;
    return blended
  }
  if(title){
    const a=wall*.19;
    p=pose([.12+Math.sin(a)*.34,1.66+.045*Math.sin(a*2),8+.48*Math.cos(a)],[2.48+port*2.12,2.46-port*.78,0],56+port*14);
    cycle=true
  }else if(t<35){
    cycle=t<32.4;steer=story.steering();
    const v=clamp(t/27),z=38-v*34,x=steer*1.35;
    speed=t<27?34/27:0;
    const look=smooth(18,29,t);
    const rider=pose([x,1.64+.013*Math.cos(4*t),z],
      [x+steer*1.3+look*5.94,1.81+look*.55,z-9+look*5],62-7*look,-steer*.04+.004*Math.sin(t*2.6));
    p=fade(rider,ring(),smooth(31.7,35,t))
  }else if(t<46){
    p=t<40?rise(smooth(35,40,t)):fade(rise(1),high(),smooth(40,46,t))
  }else if(t<80){
    p=high();
    if(story.until===21600&&t>=58){
      // Replays keep the same decisions, but the camera has time to visit the returning ferry.
      const pan=smooth(60,73,t),ferryZ=54-t*.71;
      const ferry=pose([67+7*pan,10+5*pan,ferryZ+16-30*pan],[41,3.6,ferryZ-1],44,.014*Math.sin(t*.39));
      p=fade(p,ferry,smooth(58,65,t)*(1-smooth(73,80,t)))
    }
  }else if(t<110||(t>=145&&t<165)){
    const b=t>=145;air=b?(t-145)*1.5:t-80;
    flight=pair[+b].flight;
    p=flyby(flight,air);
    if(air<3.4&&override==='auto')p=fade(high(),p,smooth(0,3.4,air));
  }else if(t<130||(t>=165&&t<180)){
    const b=t>=165,s=b?(t-165)*4/3:t-110;
    const r=pair[+b].ride,[x,z]=r.sample(s),[u,w]=r.sample(s+.45),[a,c]=r.sample(s-.14);
    const heading=Math.atan2(u-a,c-w);
    const future=r.sample(s+.85),past=r.sample(s-.8);
    const curve=Math.atan2(future[0]-x,z-future[1])-Math.atan2(x-past[0],past[1]-z);
    steer=Math.sin(curve)*.4;
    speed=r.distance/20;cycle=true;
    p=pose([x,1.65+.016*Math.sin(s*6),z],[x+Math.sin(heading)*6,1.85,z-Math.cos(heading)*6],64,-.085*steer)
  }else p=high();
  camera.position.copy(p.eye);camera.up.set(0,1,0);
  camera.lookAt(p.at);camera.rotateZ(p.roll);camera.fov=p.fov;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  return {cycle,speed,steer,flight,air}
}
