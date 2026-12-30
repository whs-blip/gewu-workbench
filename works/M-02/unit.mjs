import {strict as assert} from 'node:assert'
import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {curatorTest} from './curator-test.mjs'
import {createCurator} from './src/curator.js'
import {initial,advance,filament,surface,home,panels} from './src/motion.js'
import {H} from '../../shared/clock.js'

const json=async file=>JSON.parse(await readFile(new URL(file,import.meta.url),'utf8'))
const sup=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])))

// 在并非整帧边界的逻辑步切换目标。每次换向前先走完旧目标剩下的子步。
function trajectories(sources){
 assert.equal(1/H,120)
 const rates=[30,60,120],limit=600
 const track=[0,47,113,189,274,351,416,503].map((tick,i)=>{
  const source=sources[[0,2,1,3,4,5,0,3][i]]
  const a=surface(source.page,source.u,source.v,.03)
  const b=surface('label',.087,(355+(i%4+.5)*(941/4))/1440,.046)
  const goal=i%3===2?[...surface('label',.54,.64,.376),panels.label.tilt]:home(source)
  return {tick,a,b,goal}
 })
 const run=rate=>{
  const stride=120/rate,s=initial(home(sources[3])),samples=[]
  let index=0
  for(let frame=stride;frame<=limit;frame+=stride){
   while(s.tick<frame){
    if(track[index+1]?.tick===s.tick)index++
    const to=Math.min(frame,track[index+1]?.tick??limit)
    advance(s,track[index].goal,to-s.tick)
   }
   assert.equal(s.tick,frame)
   if(s.tick%4!==0)continue
   const {a,b}=track[index]
   const thread=[0,.17,.5,.81,1].flatMap(t=>filament(a,b,t,s.tick))
   assert.deepEqual(thread.slice(0,3),a)
   assert.deepEqual(thread.slice(-3),b)
   samples.push({motion:[...s.p,...s.v],thread})
  }
  return samples
 }
 const ref=run(120)
 const diffs=rates.slice(0,2).map(rate=>{
  const trace=run(rate)
  assert.equal(ref.length,trace.length)
  const error=key=>Math.max(...trace.map((s,i)=>sup(s[key],ref[i][key])))
  return {rate,motionError:error('motion'),filamentError:error('thread')}
 })
 const maxError=Math.max(...diffs.flatMap(d=>[d.motionError,d.filamentError]))
 const motionRange=Math.max(...ref.map(s=>sup(s.motion.slice(0,3),ref[0].motion)))
 const threadRange=Math.max(...ref.map(s=>sup(s.thread,ref[0].thread)))
 assert(maxError<1e-6&&motionRange>0&&threadRange>0)
 return {rates,ticks:limit,samples:ref.length,changes:track.length-1,motionRange,threadRange,diffs,maxError}
}

export async function unit(){
 const sources=await json('src/sources.json')
 const {P1,P2,P3,P4,P6}=await curatorTest(sources)
 const P5=trajectories(sources)
 const c=createCurator(sources)
 const replay=await json('examples/replay.json')
 c.load(replay)
 const end=c.view()
 assert.equal(end.phase,'Approved')
 assert.equal(end.chaosName,'ready')
 assert.equal(Array.from(end.approvedText).length,80)
 c.seek(0);c.step(replay.tick)
 assert.deepEqual(c.view(),end)
 return {P1,P2,P3,P4,P5,P6:{...P6,exampleTick:end.tick,exampleHash:end.hash}}
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(await unit(),null,2))

