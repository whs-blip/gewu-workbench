// Metres, seconds, Y up, north along -Z. A game model, not a bird-strike risk estimate.
import {windows as lamps} from './shops.js';
export const headingLimit = 8; // degrees from north, measured from the moving centroid
export const flightRate = 30;
const H=1/flightRate, T=30, speed=142/T, turnLimit=Math.tan(headingLimit*Math.PI/180);
const strength=[1.12,0.91,0.95,1.51,1.2,1.02];
const slots=[[0,.6,4.8],[0,.82,-5.9]];
for(const sign of [-1,1]){
  for(const [x,y,z] of [[1.95,.2,-4.4],[3.97,-.32,-3.3],[5.97,0,-2.12],[7.78,.31,-1.1],[9.81,-.44,.33],
                         [1.15,-.45,-.7],[3.27,-1.01,.55],[5.25,-.75,1.62],[7.14,-1.11,2.8],[9.22,-.2,4.05]])
    slots.push([sign*x, y+.25*Math.sin(x*sign*3), z+sign*.38*Math.cos(x*2.4)]);
}
function mean(rows){return [0,1,2].map(k=>rows.reduce((n,r)=>n+r[k],0)/rows.length)}
const avg=mean(slots);
const rest=slots.map(a=>a.map((x,i)=>x-avg[i]));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function fly(closed,wind=0,attraction=1){
  if(!Array.isArray(closed)||closed.some(i=>!Number.isInteger(i)||i<0||i>=6)||new Set(closed).size!==closed.length
     || !Number.isFinite(wind)||Math.abs(wind)>1||!Number.isFinite(attraction)||attraction<.3||attraction>1.8)
    throw new RangeError('窗号、风或引光系数超出范围');
  const open=lamps.map((_,i)=>!closed.includes(i));
  const frames=[], path=[], events=[];
  let flock=rest.map(([x,y,z])=>[x,y+22,z+70,0,0,-speed]);
  let ticks=0, wasOff=false, peak=0, top=0;
  for(let n=0;n<=T*flightRate;n++){
    const time=n*H, center=mean(flock);
    frames.push(flock); path.push(center);
    if(n){
      const dx=center[0]-path[n-1][0], dz=path[n-1][2]-center[2];
      const off=Math.abs(dx)>turnLimit*dz;
      if(off)ticks++;
      if(off!==wasOff)events.push({time,text:off?'群心航向向'+(dx>0?'东':'西')+'偏过 '+headingLimit+'°':'群心航向回到北向 ±'+headingLimit+'° 内'});
      wasOff=off;
      if(Math.abs(center[0])>Math.abs(peak)){peak=center[0];top=time}
    }
    if(n===T*flightRate)break;
    const gust=wind*(.41+.22*Math.sin(.81*time)+.11*Math.cos(1.42*time));
    flock=flock.map(([x,y,z,u,v,w],i)=>{
      // Cohere to a loose chevron. Neighbours share their heading and separate at close quarters.
      const [a,b,c]=rest[i];
      let ax=0,ay=0,az=0,near=0,du=0,dv=0,dw=0;
      for(let j=0;j<flock.length;j++)if(i!==j){
        const p=flock[j],dx=x-p[0],dy=y-p[1],dz=z-p[2],d2=dx*dx+dy*dy+dz*dz;
        if(d2>=24)continue;
        const weight=1-d2/24;
        near+=weight;du+=(p[3]-u)*weight;dv+=(p[4]-v)*weight;dw+=(p[5]-w)*weight;
        if(d2<4.41){
          const repulse=2.15*(2.1/Math.sqrt(Math.max(.001,d2))-1);
          ax+=dx*repulse;ay+=dy*repulse;az+=dz*repulse;
        }
      }
      if(near){ax+=du/near*1.05;ay+=dv/near*.6;az+=dw/near*.7}
      // Artificial lamp field. Spread depends on altitude. Peripheral birds respond to the same
      // bearing as the flock, weighted by their own 3D distance from each lit window.
      let light=0,dip=0;
      for(let j=0;j<lamps.length;j++)if(open[j]){
        const [lx,ly,lz]=lamps[j],dx=lx-x,dz=lz-z,dy=y-ly;
        const brightness=strength[j]*Math.exp(-.5*((dx*dx+dy*dy)/440+(dz+6)**2/49));
        light+=brightness*(lx*.41-center[0]*.26+dx*.036);
        dip+=brightness;
      }
      ax+=gust+attraction*light-.26*center[0]-1.28*u +1.55*(center[0]+a-x)+.19*Math.sin(.74*time+i*2.2);
      ay+=1.5*(22+b+.39*Math.sin(.54*time+i*1.61)+.41*Math.sin(.66*time)-y)-1.63*v-.82*dip*attraction;
      az+=1.3*(70-time*speed+c+.56*Math.sin(.64*time+.93*i)-z)-1.5*(speed+w);
      u=clamp(u+H*ax,-4.4,4.4);v=clamp(v+H*ay,-1.55,1.55);w=clamp(w+H*az,-6,-3.55);
      return [x+u*H,y+v*H,z+w*H,u,v,w];
    });
  }
  events.push({time:top,text:'群心距中线最远 '+Math.abs(peak).toFixed(2)+' m，位于'+(peak>=0?'东':'西')+'侧'});
  events.sort((a,b)=>a.time-b.time);
  function sample(s){
    const f=clamp(s,0,T)*flightRate,i=Math.min(frames.length-2,Math.floor(f)),q=f-i;
    const mix=(a,b)=>a.map((v,k)=>v+(b[k]-v)*q);
    return {center:mix(path[i],path[i+1]),birds:frames[i].map((p,k)=>mix(p,frames[i+1][k]))};
  }
  return {path,events,headingLimit,duration:T,deviation:ticks/flightRate,sample};
}
