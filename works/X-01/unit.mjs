import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {initial,input,step,replay,TransmediaEventBus,bus,spring,geometry,Z,baseZeta,ledHz,adapt,contrast,windowIndex,demo,HZ,stops,gates} from './physics.mjs'
const data=f=>readFileSync(new URL(f,import.meta.url)),read=f=>JSON.parse(data(f)),hash=f=>createHash('sha256').update(f).digest('hex')
const near=(a,b,t=1e-8)=>assert(Math.abs(a-b)<t,a+' 与 '+b+' 不符')
export function numerical(){
 assert.equal(HZ,120);assert(bus instanceof TransmediaEventBus);assert.equal(baseZeta,.68);assert.deepEqual(Z,[.62,.78,.78])
 let calls=0,seen=[],maxLag=0,off=bus.on((f,s)=>{
 assert(Object.isFrozen(f));assert.deepEqual(Object.keys(f),['motifId','phase','emberLit','idleSec']);assert.equal(f.motifId,'M02')
 for(let i=0;i<3;i++){maxLag=Math.max(maxLag,s.tick-s.receive[i]);assert.equal(s.receive[i],s.tick)}
 calls++;if(calls<=4)seen.push(f)})
 const s=initial()
 for(let n of [.25,0,.86,1]){let f=input(s,n===1?'ignite':'phase',n)
 assert.deepEqual(s.target,[n,n,n]);assert.throws(()=>{f.phase=-1})}
 let sample=[]
 for(let i=0;i<240;i++){step(s);if(i%24===0)sample.push(s.a.map(q=>q[0]))}
 off()
 assert.equal(maxLag,0);s.a.forEach(([v])=>near(v,1,.0001));assert.equal(calls,244)
 const g=geometry();near(g.gamma,46.04,.02);near(g.wing,48.27,.02);assert(Math.abs(g.ratio/g.woodRatio-1)<.005)
 let P1={maxLag,baseZeta,zeta:Z,calls,firstFrames:seen,sample,wing:g.wing,gamma:g.gamma,nod:s.a[2][0]*13.8}
 const lux=[0,360,1999,2000,6500].map(x=>({lux:x,...adapt(x,40)}))
 for(let row of lux){assert.equal(row.day,row.lux>=2000);assert(row.contrast>=9.2)}
 assert.equal(contrast('#000000','#ffffff'),21)
 assert(!adapt(2000,74).cc&&adapt(2000,75).cc&&adapt(360,35,true).cc)
 assert.equal(ledHz,4000)
 let states=[0],k=initial();input(k,'offline',true);input(k,'ignite')
 for(let i=0;i<1860;i++){
 if([310,321,332].includes(i))input(k,'ignite')
 step(k);if(states.at(-1)!==k.m)states.push(k.m)}
 assert.deepEqual(states,[0,1,2,1,3,0])
 let P2={lux,dayContrast:lux.at(-1).contrast,at75:Number(adapt(360,75).cc),ledHz,states}
 let a=initial();input(a,'go',11);input(a,'ignite');input(a,'lux',6500);input(a,'offline',true)
 for(let i=0;i<7199;i++)step(a)
 assert(a.fire&&a.idle===7199);step(a)
 assert(!a.fire&&!a.idle&&a.site===0&&!a.offline&&a.p===0&&a.target.every(x=>x===0)&&a.a.flat().every(x=>x===0))
 assert.deepEqual(gates(a),[true,true,true,false,true])
 let phases=[-1,0,4999.99,5000,14999.99,15000,29999.99,30000].map(windowIndex)
 assert.deepEqual(phases,[-1,0,0,1,1,2,2,-1])
 const sha=hash(data('CREDITS.md'))
 assert.match(sha,/^[0-9a-f]{64}$/)
 let P3={idleSec:a.tick/HZ,resetTick:a.tick,sha,phases}
 near(g.eye,1.65);near(g.dist,4.60);assert(g.up<=20&&g.angle<=60)
 let x=initial();input(x,'move',[0,1]);for(let j=0;j<285;j++)step(x)
 assert(x.z<2&&x.z>1.3&&x.door===1);input(x,'move',[0,0])
 input(x,'go',4);for(let j=0;j<600;j++)step(x)
 assert(x.quiet);input(x,'touch');assert.equal(x.notes,1)
 input(x,'go',13);step(x);assert(x.near&&x.local>0)
 let y=initial();input(y,'go',3)
 for(let j=0;j<720;j++)step(y)
 near(y.z,stops[3][2]);assert(y.near)
 let P4={...g,entryDistance:stops[0][2]+3.05,approach:Math.hypot(y.x-2.22,y.z+.64)}
 let linear=initial(),checks=0
 assert.deepEqual(read('examples/replay.json').events,demo)
 for(let j=0;j<1500;j++){for(let e of demo)if(e.tick===j)input(linear,e.key,e.value)
 if(j%37===0||[89,491,1499].includes(j)){assert.deepEqual(linear,replay(j,demo));checks++}
 step(linear)}
 return {P1,P2,P3,P4,P5:{checks,Hz:HZ,ticks:linear.tick,events:linear.notes}}
}
export function checkBrowser(b,life,island){
 assert.deepEqual(b.errors,[]);assert.deepEqual(b.external,[]);assert.deepEqual(b.clean,[true,true])
 let hit=b.routes.find(x=>x.asset==='Draco GLB');assert(hit.hits>0);hit.bounds.forEach((n,i)=>near(n,[132,112,58][i],.01))
 for(let route of ['WebGPU · TSL','WebGL2 · TSL','WebGL2 · GLSL'])assert(b.routes.some(x=>x.actual===route))
 assert(b.routes.some(x=>x.asset==='procedural'))
 for(let stage of ['world','lab']){
 assert(b.routes.some(x=>x.stage===stage))
 for(let f of [x=>x.w<x.h,x=>x.w>x.h])assert(b.layout.some(x=>x.stage===stage&&f(x)))}
 for(let k of [0,1,2])assert(b.layout.some(x=>x.leaf===k))
 assert(!b.layout.some(x=>x.fail.length));assert.equal(b.layout.length,20)
 assert.equal(b.leaf,2);assert.equal(b.hash,hash(data('CREDITS.md')));assert.notEqual(b.hash,b.edited)
 assert.equal(b.cold.obs.endedMs,null)
 assert(b.cold.obs.phases.every(x=>!x.actions.length&&!x.observation))
 assert.equal(b.clocks.rate,1);assert(b.clocks.endedMs>=30000&&b.clocks.endedMs<31000)
 assert(b.clocks.samples.at(-1)===30000)
 let {h,eye,z,site}=b.atScreen
 near(z,1.55);near(eye,1.65);assert(h<=60&&site===2)
 assert(b.lit.fire&&b.near.near&&b.quiet)
 let {before,after,events,delta,pre,post,stage,colors,caps}=b.time
 assert.equal(pre.idle,7199);assert(!post.fire&&post.site===0&&post.idle===0&&stage==='world')
 assert.deepEqual(before,after);assert.equal(before.tick,491);assert(events>0);assert.equal(delta,0)
 assert(caps);assert.deepEqual(colors,['rgb(32, 30, 23)','rgb(251, 239, 209)'])
 for(let e of ['errors','late','external'])assert.deepEqual(island[e],[])
 const lab=island.proof,clock=island.timings
 assert.equal(lab.net,false);assert(lab.notes>0);assert.equal(new Set(lab.modes).size,4)
 assert.equal(lab.reset.length,10);assert(lab.reset.every(r=>!r.p&&r.idle===0&&!r.fire&&!r.site))
 assert.equal(new Set(lab.counts.map(x=>x.geo+','+x.tex)).size,1)
 assert(Object.values(island.dispose).every(v=>v===0))
 assert(clock.entryMs<=3000&&clock.entryMs>0&&clock.flushMs>=clock.submittedMs)
 let total=0
 for(let [id,name]of Object.entries({gl:'WebGL2 · GLSL',gpu:'WebGPU · TSL',tsl:'WebGL2 · TSL'})){
 const l=life[id];assert.equal(l.rows.length,10);assert.deepEqual(l.errors,[]);assert.deepEqual(l.external,[])
 for(let row of l.rows){
 assert.equal(row.actual,name);assert(row.before.geo>0&&row.before.tex>0&&row.before.audio>0&&row.before.contexts>0)
 assert.deepEqual(row.after,{geometry:0,texture:0,material:0,audio:0,contexts:0})
 assert.equal(row.renderer.geometries,0);assert.equal(row.renderer.textures,0);total++}
 }
 const cold=b.cold.perf.entryMs;assert(cold>0&&cold<=3000)
 return {P5live:{layouts:b.layout.length,spills:b.layout.reduce((n,a)=>n+a.fail.length,0),resumeError:Math.abs(before.tick-after.tick),oldAudio:delta,sandMs:b.clocks.endedMs,entryMs:cold,submittedMs:b.cold.perf.submittedMs,hFOV:h},P6:{cycles:total,welcomeMs:clock.entryMs,submissionMs:clock.submittedMs,readbackMs:clock.flushMs,offlineResets:lab.reset.length,lateRequests:island.late.length,retained:Math.max(...Object.values(life).flatMap(l=>l.rows.map(r=>r.renderer.geometries+r.renderer.textures))),external:b.external.length}}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const e=read('EVIDENCE.json'),v={...numerical(),...checkBrowser(e.browser,e.lifecycle,e.island)}
 assert.deepEqual(e.probes,v)
 console.log('P1–P6 PASS',v.P1.maxLag,v.P2.dayContrast,v.P3.resetTick,v.P4.angle,v.P5,v.P5live,v.P6)
}
