import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import {DT,make,replay,step,norm,clamp,overlaps,boxes,timely,solution,coast,dynamics,pose,WARN,LIMIT} from '../../../labs/tray-inertia/sim.js'
import {scope} from '../runtime/stage.js'
import {search,touchTrial,offset,series,collisionTrial,saved,auto} from '../src/trials.js'
export function test(){
assert.equal(DT,1/120)
let a=make();for(let i=0;i<12;i++)step(a,0,1)
assert(a.sy<0&&a.sx===0)
let b=replay(1,[[165,0,1],[16,0,-1]])
assert(b.sy>WARN&&b.sy<LIMIT)
let curve=coast(),fast=coast(5.4),brake=coast(3,12)
assert(curve.at(-1).x>fast.at(-1).x&&fast.at(-1).x>brake.at(-1).x)
assert(curve.some(q=>q.y>4)&&Math.abs(curve.at(-1).y)<.05)
let x=17,v=0,min=0
for(let i=0;i<500;i++){[x,v]=dynamics(x,v,0);min=Math.min(min,x)}
assert(min<0&&Math.abs(x)<.00001)
for(let g=0;g<=180;g+=5){
assert(timely(1.54,1.54+g/1000,g));assert(!timely(1.54,1.54+g/1000+.00001,g));assert(!timely(1.54,1.539,g))}
const rescue=saved()
assert.equal(pose(rescue),2)
assert.equal(rescue.events.filter(e=>e.k==='save').length,1)
assert.equal(replay(2,[[185,0,1],[20,0,-1],[2,0,1]],{grace:0}).state,'spill')
let results=[]
for(let n=1;n<=3;n++){
let path=search(n),p=make(n)
assert(path.length>80)
for(let [count,u,v] of solution(n))for(let j=0;j<count;j++){
step(p,u,v)
assert(!boxes(p).some(b=>overlaps(p.x,p.y,b)))}
assert.equal(p.state,'done')
assert.deepEqual(p,replay(n,solution(n)))
assert(!p.events.some(e=>e.k==='wall'))
const prev=structuredClone(p);step(p,1,-1);assert.deepEqual(p,prev)
results.push({level:n,steps:p.tick,routeNodes:path.length,simulationOutcomes:auto[n-1].runs,hotspots:auto[n-1].hits})
}
assert.equal(collisionTrial().state,'spill')
let direct=touchTrial(0),adjusted=touchTrial(offset)
assert.equal(direct.state,'spill');assert.equal(adjusted.state,'done')
assert.deepEqual(series.map(q=>pose(replay(1,q))),[1,2,3,0])
let seed=5351,rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
let samples=0
for(let n=1;n<=3;n++)for(let run=0;run<90;run++){
let p=make(n)
for(let k=0;k<740&&p.state!=='done'&&p.state!=='spill';k++){
let angle=run%2===0?Math.floor(k/28)*.39+run:Math.sin(.021*k+run)*.45
const x=k<run*4?0:Math.sin(angle),y=k<run*4?1:Math.cos(angle)
step(p,x,y);samples++
assert(Number.isFinite(p.angle))
for(let b of boxes(p))assert(!overlaps(p.x,p.y,b),'发生穿透 '+JSON.stringify([n,run,k,p.x,p.y,b]))
}}
const target=new EventTarget();let count=0
for(let i=0;i<30;i++){
let sub=scope();sub.on(target,'ping',()=>count++);target.dispatchEvent(new Event('ping'))
sub.close();target.dispatchEvent(new Event('ping'))
assert.equal(sub.count().listeners,0);assert.equal(count,i+1)}
return {passed:true,hz:1/DT,freeResponseMin:min,randomCollisionSteps:samples,disposalCycles:30,graceCases:111,levels:results,
touch:[direct,adjusted].map(p=>({state:p.state,y:p.y,events:p.events.filter(e=>e.k!=='foot')})),rescue:rescue.events.filter(e=>e.k!=='foot')}}
if(process.argv[1]===fileURLToPath(import.meta.url)){
const report=test();console.log('PASS',report.hz+' Hz',report.randomCollisionSteps,'无穿透步，三关可达，回放一致，宽容窗边界和销毁通过。')}
