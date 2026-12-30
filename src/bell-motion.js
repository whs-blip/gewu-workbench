import {H} from '../shared/clock.js';
export const DESIGN={pivot:[.19,.37,0],length:.18,head:.018,rim:.16,g:9.81,restitution:.54};
export const contact=Math.asin((DESIGN.pivot[0]-DESIGN.rim-DESIGN.head)/DESIGN.length);
export const contactPoint=[DESIGN.rim, DESIGN.pivot[1]-DESIGN.length*Math.cos(contact),0];
export const radians=x=>x*Math.PI/180;
export function released(angle){return {tick:0,theta:-radians(angle),omega:0,locked:false,hits:0,last:null}}
function integrate(theta,v,h,k){
  const a=(x,u)=>-DESIGN.g/DESIGN.length*Math.sin(x)-k*u;
  const half=v+.5*h*a(theta,v);
  return [theta+h*half, v+h*a(theta+.5*h*v,half)];
}
// 在第一次跨过钟唇的子步内求交。撞后积分剩余的时间。
export function advance(s,k,h=H){
  let [x,v]=integrate(s.theta,s.omega,h,k),hit=null;
  if(s.theta<contact-1e-8)s.locked=false;
  if(!s.locked&&s.theta<contact&&x>=contact&&v>0){
    let lo=0,hi=h;
    for(let i=0;i<22;i++){const t=(lo+hi)/2;if(integrate(s.theta,s.omega,t,k)[0]<contact)lo=t;else hi=t}
    const u=integrate(s.theta,s.omega,hi,k)[1];
    hit={id:++s.hits,tick:s.tick+1,time:s.tick*h+hi,speed:u*DESIGN.length*Math.cos(contact),point:[...contactPoint]};
    s.locked=true;s.last=hit;
    [x,v]=integrate(contact,-DESIGN.restitution*u,h-hi,k);
  }
  s.theta=x;s.omega=v;s.tick++;return hit
}
