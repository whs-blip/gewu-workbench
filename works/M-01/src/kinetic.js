import {cubic} from './design.js'
export const hz=120
export function height(k,x){
 if(x<=0)return 0
 let l=0,r=1,goal=.04+.922*x/2.2
 for(let j=0;j<22;j++){
  let t=(l+r)*.5
  if(cubic(k,t).x<goal)l=t
  else r=t
 }
 return (.71-cubic(k,(l+r)/2).y)*1.78
}
export function offsets(percent){
 const t=percent/100
 return Array.from({length:9},(_,i)=>i*(.23*t+.065*t*t*(3-2*t)))
}
export function frame(state,dt,speed,fn){
 state.carry+=Math.min(.05,Math.max(0,dt))*speed*hz
 let n=Math.floor(state.carry+1e-9)
 state.carry-=n
 for(let j=0;j<n;j++)fn(++state.tick)
}
export function playback(base,events,target){
 const k={...base}
 for(const a of events)if(a.tick<=target)k[a.key]=a.value
 return k
}
export function recipe(defs,obj){
 const k={}
 for(const [name,d] of Object.entries(defs)){
  const v=obj[name]??d.default
  if(typeof v!=='number'||!Number.isFinite(v)||v<d.min||v>d.max||Math.abs((v-d.min)/d.step-Math.round((v-d.min)/d.step))>1e-5)throw Error('参数越界 '+name)
  k[name]=v
 }
 return k
}

