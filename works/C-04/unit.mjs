import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {initial,input,step,replay,HZ,rad,angleLimit,balance,contact,torque,scan,linkage,fit,bend,accounts,total,gates,policy,demo,widths,R} from './physics.mjs'
import {die} from './die.mjs'
const data=f=>readFileSync(new URL(f,import.meta.url),'utf8'),read=f=>JSON.parse(data(f))
const near=(n,v,t=1e-7)=>assert(Math.abs(n-v)<t,n+' ≠ '+v),round=x=>+x.toFixed(6)
function checkSheet(){
 let a=die(),mini=die(.15,3,true)
 assert.equal(a,data('cut/C-04_1to1.svg'));assert.equal(mini,data('cut/C-04_comb.svg'))
 assert(a.includes('width="300mm" height="210mm" viewBox="0 0 300 210"'))
 assert(mini.includes('width="160mm" height="50mm" viewBox="0 0 160 50"'))
 for(let s of [mini,a,die(0,2.85),die(.24,3.15)]){
 assert(!/NaN|Infinity/.test(s));assert(s.includes('id="engrave" fill="none" stroke="#0000ff"'))
 assert.equal(s.match(/stroke="#ff0000"/g).length,2)}
 const cuts=a.split('<g id="cut-inside"')[1],ext=cuts.split('<g id="cut-outside"')[1]
 const list=Array.from(cuts.matchAll(/<path id="([^"]+)" d="([^"]+)"\/>/g),m=>[m[1],m[2]])
 assert(list.length>=25&&list.every(([,d])=>/^M.*Z\s*$/.test(d)))
 const rects=name=>list.filter(([id])=>id.startsWith(name)).map(([,d])=>{
 const [,x,y,x2,,r]=/^M([\d.]+) ([\d.]+) L([\d.]+) ([\d.]+) A([\d.]+)/.exec(d)
 return {x:(+x+ +x2)/2,y:+y,width:round(+x2-x+2*r)}})
 let mortises=rects('mortise-'),slots=rects('flex-')
 assert.equal(mortises.length,5);assert(mortises.every(m=>m.width===2.85));assert.equal(slots.length,27)
 for(let [i,q] of slots.entries()){near(q.width,.56-.15);near(q.x,14.6+2.8*i);near(q.y,113.425+5.3*(i%2))}
 const minRadius=round(Math.min(...Array.from(ext.matchAll(/A([\d.]+) [\d.]+ 0 0 1/g),m=>+m[1]))-.075)
 assert(minRadius>=2&&Number.isFinite(minRadius))
 const audit=read('cut/audit.json')
 for(let v of audit){assert.equal(v.intersections+v.engravingCrossings,0);assert.deepEqual(v.combWidths,widths)}
 assert.equal(audit[0].cutLoops,list.length);assert.deepEqual(audit[0].mortises,mortises.map(q=>q.width));near(rects('hinge-panel')[0].width,84.15)
 assert.throws(()=>die(.25));assert.throws(()=>die(.15,NaN))
 return {closed:list.length,outer:audit[0].outerParts,mortise:mortises[0].width,minRadius,slots:slots.length,kerfOffset:.075,intersections:audit[0].intersections,comb:widths}
}
export function numerical(){
 const base=balance(),high=balance(0),fixed=balance(0,false),sweep=scan()
 near(base.mass,168);near(base.z,21.6,.001);near(high.z,54.8,.01);near(fixed.z,25.97,.01)
 assert(base.z<R&&high.unstable&&!fixed.unstable);near(base.limit,41.8,.01);near(sweep.best,3.6);assert(sweep.bound>2.5)
 for(let i=0;i<=3600;i++){
 let p=linkage(i/10).points
 for(let j=0;j<4;j++){let m=p[j],n=p[(j+1)%4];near(Math.hypot(m[0]-n[0],m[1]-n[1]),[7.5,23,16,26][j])}}
 let residual=0,falls=[]
 for(let a of [-25,25]){
 let angle=a*rad,c=contact(angle)
 near(c.dy+c.x*Math.sin(angle)+c.y*Math.cos(angle),0);assert(torque(angle,base)*a<0&&torque(angle,high)*a>0)
 const push=[{tick:0,key:'push',value:a}],zero={tick:0,key:'weight',value:0}
 let upright=replay(720,push),fall=replay(720,[zero,...push]),still=replay(720,[zero,{tick:0,key:'paired',value:false},...push])
 assert(!upright.fallen&&fall.fallen&&!still.fallen)
 residual=Math.max(residual,Math.abs(upright.theta/rad));assert(residual<.5);falls.push(round(fall.theta/rad))}
 const P1={mass:base.mass,z:round(base.z),zeroFixed:round(fixed.z),zeroRaised:round(high.z),shift:high.lift,arc:round(angleLimit/rad),push:25,residual,falls,torqueNmm:round(Math.abs(torque(25*rad,base))/1e6),...sweep,layers:base.layers}
 let k=fit(),b=bend()
 near(k.free,.3);near(k.finished,3);assert(k.ok&&k.force>=18&&k.force<=24&&fit(.15,3).loose)
 assert(b.ok&&b.min<=28.5&&b.count===27&&b.strain<2.4&&!bend(true).ok&&!bend(false,24).ok);near(b.strain,1.73,.01)
 const P2={...k,...b,force:round(k.force),strain:round(b.strain),table:widths.map(n=>fit(.15,n)),double:bend(true)}
 const P3=checkSheet()
 const [diy,batch]=accounts.map(total)
 assert.equal(accounts[0].length,8);assert.equal(diy,86.5);assert.equal(batch,129)
 let flags=gates();assert.deepEqual(flags,[true,true,true,true])
 const negative=[{stock:'PVC'},{oil:'heap'},{outer:1.9},{battery:'unprotected'}].map((v,i)=>!gates({...policy,...v})[i])
 assert(negative.every(Boolean));assert(!gates({...policy,stock:'leather'})[0]);assert(!gates({...policy,exhaust:false})[0])
 const P4={diy,batch,gates:flags.filter(Boolean).length,negative,accounts}
 assert.equal(HZ,120);const linear=initial()
 assert.deepEqual(read('examples/replay.json').events,demo)
 let checks=0
 for(let i=0;i<1450;i++){
 for(let v of demo.filter(e=>e.tick===i))input(linear,v.key,v.value)
 if(i%43===0||[89,491,1449].includes(i)){assert.deepEqual(linear,replay(i,demo));checks++}
 step(linear)}
 return {P1,P2,P3,P4,P5:{Hz:HZ,checks,ticks:linear.tick,events:linear.count}}
}
export function checkBrowser(b,life){
 assert.deepEqual(b.errors,[]);assert.deepEqual(b.external,[]);assert.deepEqual(b.clean,[true,true])
 let hit=b.routes.find(x=>x.asset==='Draco GLB');assert(hit.hits>0);hit.bounds.forEach((n,i)=>near(n,[132,112,58][i],.01))
 for(let route of ['WebGPU · TSL','WebGL2 · TSL','WebGL2 · GLSL'])assert(b.routes.some(x=>x.actual===route))
 assert(b.routes.some(x=>x.asset==='procedural'))
 for(let stage of ['world','lab']){
 assert(b.routes.some(x=>x.stage===stage))
 for(let f of [x=>x.w<x.h,x=>x.w>x.h])assert(b.layout.some(x=>x.stage===stage&&f(x)))}
 for(let k of [0,1,2])assert(b.layout.some(x=>x.leaf===k))
 assert(!b.layout.some(x=>x.fail.length))
 const {before,after,events,delta,changed}=b.test
 assert.deepEqual(before,after);assert(events>0&&changed);assert.equal(delta,0);assert.equal(before.tick,491)
 assert.equal(b.layout.length,20)
 assert(b.time.drift<.5&&b.time.tipped&&b.time.fixed);near(b.time.peak,25)
 assert.equal(b.time.exportBytes,Buffer.byteLength(die()))
 let total=0
 for(let [id,name]of Object.entries({gl:'WebGL2 · GLSL',gpu:'WebGPU · TSL',tsl:'WebGL2 · TSL'})){
 const l=life[id];assert.equal(l.rows.length,10);assert.deepEqual(l.errors,[]);assert.deepEqual(l.external,[])
 for(let row of l.rows){
 assert.equal(row.actual,name);assert(row.before.geo>0&&row.before.tex>0&&row.before.audio>0&&row.before.contexts>0)
 assert.deepEqual(row.after,{geometry:0,texture:0,material:0,audio:0,contexts:0})
 assert.equal(row.renderer.geometries,0);assert.equal(row.renderer.textures,0);total++}
 }
 return {P5live:{layouts:b.layout.length,spills:b.layout.reduce((n,a)=>n+a.fail.length,0),resumeError:Math.abs(before.tick-after.tick),oldAudio:delta,...b.time},P6:{cycles:total,retained:0,external:b.external.length}}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 let e=read('EVIDENCE.json')
 const v={...numerical(),...checkBrowser(e.browser,e.lifecycle)}
 assert.deepEqual(e.probes,v)
 console.log('P1–P6 PASS',v.P1.z,v.P2.force,v.P3.closed,v.P4.diy,v.P5,v.P5live,v.P6)
}
