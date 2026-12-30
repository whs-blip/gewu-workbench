import assert from 'node:assert/strict'
import {sample,four} from '../runtime/film/reel.mjs'
import {Journey,walkable} from '../runtime/film/journey.mjs'
import {levels} from '../runtime/film/block.mjs'
for(let fn of [sample,four]){
 let prev,largest=0,out=0
 for(let i=0;i<=24*(fn===sample?90:60);i++){
  let {s,cam}=fn(i/24)
  if(prev)largest=Math.max(largest,Math.hypot(prev.x-cam.x,prev.y-cam.y,prev.z-cam.z))
  prev=cam
  if(!walkable(s.i,s.x,s.z,s)){if(out<4)console.log("off",i,s.i,s.z);out++}
 }
 assert.ok(largest<.28);assert.equal(out,0);console.log("max m/frame",largest,"walk exceptions",out)
}
for(let j of [0,3,6,12,18,23.6,30,37,45,51.2,52.7,57.5,66,79.2,86]){
 for(let k of [0,1,2,3,4,5,6]){
 let {s,cam}=sample(j),m=new Journey(s,cam),tick=()=>{let steps=0;while(m.jobs.length&&steps++<4000)m.update(.016);assert.ok(steps<4000)}
 tick()
 if(k===m.s.i)continue
 assert(m.ride(k,true));tick()
 assert.equal(m.s.i,k);assert.ok(Math.abs(m.s.y-levels[k])<1e-6);assert.ok(Number.isFinite(m.cam.x+m.cam.y+m.cam.heading))
 assert.ok(k?m.s.z>3.51&&m.s.d[k]===1:m.s.z<-2)
 }
}
console.log('navigation OK')
import {cutoff} from '../runtime/film/mix.js'
for(let n=0;n<=90;n++){
   if(n)assert(cutoff(n)>cutoff(n-1))
}
assert.equal(cutoff(0),380)
assert.ok(Math.abs(cutoff(90)-14000)<1e-7)
let visits=new Set()
for(let k=0;k<=2160;k++){
 const t=k/24,{s,cam}=sample(t)
 assert.deepEqual(sample(t),{s,cam})
 if(Math.abs(s.y-levels[s.i])>.001){
   assert(Math.abs(cam.x)<1.1&&Math.abs(cam.z)<1.1)
   assert(s.gate<.15&&s.back>.9)
 }
 if(s.z>3.5||s.i===0&&s.z<-2.68)visits.add(s.i)
}
assert.equal(visits.size,7)
console.log('Seven stops, gated travel, deterministic poses and door cutoff OK')

// Validate both models, including positions behind the main camera-facing surfaces.
const {island}=await import('../../../labs/impasto-hotel/points/islands.mjs')
for(const [day,n] of [[false,343615],[true,249650]]){
 const {xyz,wire,count}=island(day)
 assert.equal(count,n)
 assert(xyz.every(Number.isFinite)&&wire.every(Number.isFinite))
 assert(xyz.length>n*10&&wire.length%6===0)
 let lo=Infinity,hi=-Infinity
 for(let i=0;i<count;i++){
   let off=i*10
   lo=Math.min(lo,xyz[off+1]);hi=Math.max(hi,xyz[off+1])
   for(let j=3;j<6;j++)assert(xyz[off+j]>=0&&xyz[off+j]<=1)
   assert(xyz[off+9]<4)
 }
 assert(hi-lo>3.8)
 console.log('RGB cloud points',n,'Y range',lo,hi)
}

{
 const { Passage, via:transfer, angle:wrap }=await import('../runtime/film/threshold.mjs')
 const { traverse:tour }=await import('../runtime/film/traverse.mjs')
 const { default:check }=await import('node:assert/strict')
 for(const fps of [20,30,60,120]){
    const actor=new Passage(),route=tour(actor),path=[actor.i]
    let df=0,dp=0,da=0
    for(let i=0;i<fps*80;i++){
      const prev=actor.camera(),old=actor.crosses,after=transfer(actor,actor.here,actor.there)
      if(!route.step(1/fps))break
      const cam=actor.camera(),crossed=old!==actor.crosses
      df=Math.max(df,Math.abs(cam.fov-prev.fov))
      if(crossed){
        path.push(actor.i);dp=Math.max(dp,Math.hypot(after.x-actor.x,after.z-actor.z))
        da=Math.max(da,Math.abs(wrap(after.yaw-actor.yaw)))
      }
    }
    check.deepEqual(path,[1,6,2,3,4,5,0])
    check(dp<1.35/fps && da<.02 && df<4/fps)
    console.log('Portal',fps,'Hz',actor.t.toFixed(2),'s max FOV delta',df.toFixed(4),'degrees, threshold displacement',dp.toFixed(4),'m')
 }
}
