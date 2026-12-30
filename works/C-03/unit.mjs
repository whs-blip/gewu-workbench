import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {initial,input,step,replay,level,breath,supply,pins,boot,ledPwmHz,demo,HZ} from './physics.mjs'
const text=f=>readFileSync(new URL(f,import.meta.url),'utf8'),read=f=>JSON.parse(text(f))
const near=(a,b,err)=>assert(Math.abs(a-b)<err,[a,b].join(' vs '))
const tick=(s,n)=>{for(let i=0;i<n;i++)step(s);return s}
function jitter(){
 let s=initial('lab'),a=initial('lab');input(a,'single',true)
 let min=Infinity,max=-Infinity,singlePeak=0,dualPeak=0,attempts=0
 for(let i=0;i<1200;i++){
  step(s);step(a);assert.equal(a.cm,s.cm)
  if(i%4===0)attempts++
  min=Math.min(min,s.cm);max=Math.max(max,s.cm)
  singlePeak=Math.max(singlePeak,a.db);dualPeak=Math.max(dualPeak,s.db)
 }
 assert.equal(s.counts[1],0);assert(s.counts[0]>=10&&min>=47.5&&max<=52.5&&min<48&&max>52)
 assert(singlePeak>55&&dualPeak<=42);assert.deepEqual(a.counts,s.counts);assert.equal(s.sounds,0)
 let g=initial();input(g,'noise',false);input(g,'distance',45)
 assert.equal(tick(g,35).mode,0);assert.equal(step(g).mode,1)
 input(g,'distance',60);assert.equal(tick(g,299).mode,1);assert.equal(step(g).mode,0)
 return {attempts,ticks:1200,min,max,single:s.counts[0],dual:s.counts[1],singlePeak,dualPeak,unit:'dB(A) 估算',wakeTicks:36,sleepTicks:300}
}
function firmware(){
 assert.deepEqual(pins,{sda:6,scl:7,led:4,servo:5});assert.deepEqual(boot,[2,8,9])
 const used=Object.values(pins);assert(!used.some(v=>boot.includes(v)));assert.equal(new Set(used).size,4)
 assert(ledPwmHz===4000&&ledPwmHz>3000)
 const sketch=text('firmware/houxi/houxi.ino'),build=read('firmware/build.json'),parity=read('firmware/parity.json')
 const sha=createHash('sha256').update(sketch).digest('hex')
 for(let r of [build,parity])assert.equal(sha,r.source)
 assert.equal(build.board,'esp32:esp32:esp32c3');assert(build.binary.size>0&&build.compilerOutput.some(s=>s.includes('Sketch uses')))
 assert.equal(parity.ticks,6400);assert.equal(parity.discreteMismatch,0);assert(Math.max(...Object.values(parity.maxError))<1e-8)
 for(let [name,k] of Object.entries({SDA_PIN:6,SCL_PIN:7,LED_PIN:4,SERVO_PIN:5,LED_HZ:ledPwmHz}))assert(sketch.includes(name+'='+k))
 for(let part of ['void setup()','void loop()','Wire.begin(SDA_PIN,SCL_PIN)','ledcAttachChannel(LED_PIN,LED_HZ,10,0)','ledcAttachChannel(SERVO_PIN,50,14,2)','nearTicks>=36','awayTicks>=300','guardEnd=tickNo+1440'])assert(sketch.includes(part))
 let d=read('firmware/houxi/diagram.json'),nets=d.connections.map(x=>x[0])
 assert(nets.includes('esp:4')&&nets.includes('esp:5')&&!boot.some(n=>nets.includes('esp:'+n)))
 const withCap=supply(true),withoutCap=supply(false)
 assert(!withCap.failed&&withoutCap.failed&&withoutCap.v3<2.7)
 let w=initial();input(w,'cap',false);step(w);assert.equal(w.resets,1);assert(w.failed&&!w.drive)
 input(w,'cap',true);step(w);assert(!w.failed);tick(w,150);assert.equal(w.light,.04)
 return {pins,boot,occupiedBoot:used.filter(v=>boot.includes(v)).length,ledPwmHz,withCap,withoutCap,board:build.board,core:build.esp32,sha,parityTicks:parity.ticks,discreteMismatch:parity.discreteMismatch,maxError:parity.maxError}
}
function periodicity(organic){
 const n=672,m=10
 let rows=Array.from({length:m},(_,i)=>Array.from({length:n},(_,j)=>breath((i*n+j)/HZ,organic)))
 let centered=rows.map(r=>{let mean=r.reduce((v,u)=>v+u)/n;return r.map(v=>v-mean)})
 let pairs=0,repeated=0,maxCorrelation=-Infinity,cycleLag=[]
 function pearson(x,y){
  let xy=0,a=0,b=0
  for(let j=0;j<x.length;j++){xy+=x[j]*y[j];a+=x[j]*x[j];b+=y[j]*y[j]}
  return xy/Math.sqrt(a*b)
 }
 for(let i=0;i<m;i++)for(let k=i+1;k<m;k++){
  let v=pearson(centered[i],centered[k]);maxCorrelation=Math.max(maxCorrelation,v);pairs++
  if(rows[i].every((u,j)=>u===rows[k][j]))repeated++
 }
 for(let lag=1;lag<m;lag++)cycleLag.push(pearson(centered.slice(0,m-lag).flat(),centered.slice(lag).flat()))
 assert.equal(pairs,45);assert.equal(repeated,0);assert(Math.max(maxCorrelation,...cycleLag)<1-1e-9)
 return {cycles:m,n,pairs,repeated,maxCorrelation,cycleLag}
}
export function numerical(){
 const P1=jitter(),P2=firmware()
 assert.equal(HZ,120);assert.deepEqual(read('examples/replay.json').events,demo)
 let s=initial(),enter=[[0,s.mode]],states=new Map(),peak=0
 const marks=[0,60,95,96,491,816,991,1651,2176,2177,3280,3616,3617,3999]
 for(let i=0;i<=4000;i++){
  for(let e of demo)if(e.tick===i)input(s,e.key,e.value)
  if(marks.includes(i))states.set(i,structuredClone(s))
  if(i===4000)break
  let old=s.mode;step(s)
  if(old!==s.mode)enter.push([s.tick,s.mode])
  if(s.mode===1)peak=Math.max(peak,s.angle)
  if(s.mode===3)assert.equal(s.light,.15)
  if(s.quiet)assert(!s.drive)
 }
 assert.deepEqual(enter,[[0,0],[96,1],[816,2],[2177,3],[3617,0]])
 assert.deepEqual(enter.slice(1),read('firmware/parity.json').transitions)
 const protection=(enter[4][0]-enter[3][0])/120
 assert.equal(protection,12);assert.equal(s.light,.04);assert(!s.drive&&peak>13.5&&peak<14.4)
 let taps=initial()
 for(let j=0;j<3;j++){input(taps,'bump',1);tick(taps,400)}
 input(taps,'bump',1);step(taps);assert.equal(taps.mode,0)
 input(taps,'bump',1);step(taps);assert.equal(taps.mode,3)
 tick(taps,1440);assert.equal(taps.mode,0)
 const P3={enter,protection,peakAngle:peak,restLight:s.light,restDrive:s.drive,taps:s.beats,quasi:periodicity(false),perlin:periodicity(true)}
 let count=0
 for(let i of marks.toReversed?.()??marks.slice().reverse()){assert.deepEqual(replay(i,demo),states.get(i));count++}
 return {P1,P2,P3,P5:{hz:HZ,checkpoints:count,error:0}}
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
 const {before,after,events,delta,failed,recovered,ino}=b.test
 assert.deepEqual(before,after);assert(events>0);assert.equal(delta,0);assert(failed&&recovered&&ino)
 assert.equal(b.layout.length,20)
 assert.equal(b.time.guard,3)
 assert.deepEqual(b.time.out.map(v=>v.hour),[7.5,12,17.7,23])
 assert(b.time.out.every((v,i)=>i%2?v.quiet&&!v.drive&&v.beats>0:v.drive&&!v.quiet&&!v.beats))
 let total=0
 for(let [id,name]of Object.entries({gl:'WebGL2 · GLSL',gpu:'WebGPU · TSL',tsl:'WebGL2 · TSL'})){
 const l=life[id];assert.equal(l.rows.length,10);assert.deepEqual(l.errors,[]);assert.deepEqual(l.external,[])
 for(let row of l.rows){
 assert.equal(row.actual,name);assert(row.before.geo>0&&row.before.tex>0&&row.before.audio>0&&row.before.contexts>0)
 assert.deepEqual(row.after,{geometry:0,texture:0,material:0,audio:0,contexts:0})
 assert.equal(row.renderer.geometries,0);assert.equal(row.renderer.textures,0);total++}
 }
 return {P4:{quietBeats:b.time.out.reduce((n,v)=>n+v.beats,0),layouts:b.layout.length,spills:b.layout.reduce((n,a)=>n+a.fail.length,0)},P5live:{resumeError:Math.abs(before.tick-after.tick),oldAudio:delta},P6:{cycles:total,retained:0,external:b.external.length}}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 let e=read('EVIDENCE.json')
 const v={...numerical(),...checkBrowser(e.browser,e.lifecycle)}
 assert.deepEqual(e.probes,v)
 console.log('P1–P6 PASS',v.P1,v.P2.parityTicks,v.P3.enter,v.P4,v.P5,v.P5live,v.P6)
}
