import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {err,ratio,solve,linkage,replay,initial,step,DEG} from './physics.mjs'
import {fresh,inspect,breakBridge,edt,brush,W,V,h} from './wing.mjs'
const near=(n,v,t)=>assert(Math.abs(n-v)<t,n+' 与 '+v+' 相差超限')
const read=n=>JSON.parse(readFileSync(new URL(n,import.meta.url)))
export function numerical(){
 const P1={box:[132,58,112],original:[34.5,15,29.3],ratio,errorPercent:err}
 assert(err<.5)
 const base=solve(),{F,margin,gamma,sweep,nod}=base
 assert.equal(F,1);assert.equal(margin,19);near(gamma,46.04,.02);near(sweep,48.27,.01);near(nod,13.8,.01)
 let aa=[],bb=[],res=0
 for(let i=0;i<=3600;i++){
 const q=linkage(i*Math.PI/1800)
 aa.push(q.a*DEG);bb.push(q.b*DEG)
 for(let [a,b,l] of [['O','A',14],['A','B',42],['B','D',36],['D','O',45],['E','K',20],['K','H',20],['D','E',7.83]])
 res=Math.max(res,Math.abs(Math.hypot(q[a][0]-q[b][0],q[a][1]-q[b][1])-l))
 }
 const extent=a=>Math.max(...a)-Math.min(...a)
 near(extent(aa),sweep,.001);near(extent(bb),nod,.001);assert(res<1e-8)
 for(let a=100;a<=360;a++)assert.equal(solve(a/10).zone,a>330?'red':a>175?'yellow':'jade')
 assert(solve(34).stop&&solve(14,22.9).stop&&!solve(14,23).stop)
 const P2={F,margin,gamma,sweep,nod,dead34:solve(34).stop,dead22:solve(14,22).stop,maxClosureError:res,samples:aa.length}
 const plank=fresh(),view=(m,s=2.6)=>{let {count,sizes,min,alarm,weak}=inspect(m,s);return {count,sizes,min,weak,alarm,islands:Math.max(0,count-1)}}
 let intact=view(plank),d=edt(plank).d
 assert.equal(intact.count,1);assert(!intact.alarm&&intact.min>=2.6)
 let checked=0
 for(let i=0;i<plank.length;i+=251)if(plank[i]){
 let q=Infinity;for(let j=0;j<plank.length;j++)if(!plank[j])q=Math.min(q,(j%W-i%W)**2+((j/W|0)-(i/W|0))**2)
 assert.equal(d[i],q);checked++
 }
 let small=new Uint8Array(V*W)
 for(let y=50;y<59;y++)small.fill(1,W*y+30,W*y+190)
 let adult=view(small,2),child=view(small)
 assert(!adult.alarm&&child.alarm);near(adult.min,2.25,.02)
 breakBridge(plank);let torn=view(plank);assert(torn.alarm&&torn.islands>0)
 plank.set(fresh());let fixed=view(plank);assert.deepEqual(intact,fixed)
 const P3={step:h,shape:[W,V],intact,torn,fixed,adult,child,checked}
 let log=read('examples/replay.json').events,s=initial(),states=[]
 for(let i=0;i<=1440;i++){
 states.push({...s,hit:0});step(s,log.filter(e=>e.tick===i))
 }
 for(let i=1440;i>=0;i-=1)assert.deepEqual(replay(i,log),states[i])
 let P5={ticks:states.length,frequency:120,seekError:0}
 return {P1,P2,P3,P5}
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
 const {before,after,events,delta,broken,restored}=b.test
 assert.deepEqual(before,after);assert(events>0);assert.equal(delta,0);assert(broken.count>1&&restored.count===1)
 let total=0
 for(let [id,name]of Object.entries({gl:'WebGL2 · GLSL',gpu:'WebGPU · TSL',tsl:'WebGL2 · TSL'})){
 const l=life[id];assert.equal(l.rows.length,10);assert.deepEqual(l.errors,[]);assert.deepEqual(l.external,[])
 for(let row of l.rows){
 assert.equal(row.actual,name);assert(row.before.geo>0&&row.before.tex>0&&row.before.audio>0&&row.before.contexts>0)
 assert.deepEqual(row.after,{geometry:0,texture:0,material:0,audio:0,contexts:0})
 assert.equal(row.renderer.geometries,0);assert.equal(row.renderer.textures,0);total++}
 }
 return {P4:{layouts:b.layout.length,spills:b.layout.reduce((n,a)=>n+a.fail.length,0)},P5live:{resumeError:Math.abs(before.tick-after.tick),oldAudio:delta},P6:{cycles:total,retained:0,external:b.external.length}}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 let e=read('EVIDENCE.json')
 const v={...numerical(),...checkBrowser(e.browser,e.lifecycle)}
 assert.deepEqual(e.probes,v)
 console.log('P1–P6 PASS',v.P2,v.P3.intact,v.P4,v.P5,v.P6)
}
