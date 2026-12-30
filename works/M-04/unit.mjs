import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {Clock} from '../../shared/clock.js'
import {ergoTest} from './ergo-test.mjs'
import {simulation,anchors,score,hz,period,windows,sheet} from './src/score.js'

const file=f=>readFileSync(new URL(f,import.meta.url))
const hash=b=>createHash('sha256').update(b).digest('hex')
const defs=JSON.parse(file('KNOBS.json'))
const assets={gallery:hash(file('assets/gallery.glb')),visitor:hash(file('assets/visitor_rig.glb'))}
export function unit(){
 const {P1,P2,P3}=ergoTest()
 assert.equal(Object.keys(defs).length,16)
 assert.equal(windows.length,12)
 for(const [i,w] of windows.entries()){
  assert(w.begin<w.end&&w.end<anchors[Math.floor(i/4)+1]&&w.begin>anchors[Math.floor(i/4)])
  if(i)assert(windows[i-1].end<w.begin)
  const mid=score((w.begin+w.end)/2).weights
  assert.equal(mid.filter(x=>!Number.isInteger(x)).length,1)
  assert.equal(mid[i%4],Math.floor(i/4)+.5)
 }
 anchors.forEach((a,i)=>assert.deepEqual(score(a).weights,Array(4).fill(i)))
 const auto=simulation(defs),hand=simulation(defs)
 auto.send('kioskMode',1)
 const emit=s=>sheet(s.k,s.view(),assets)
 const assetHash=hash(JSON.stringify(assets))
 let shared=true
 for(const t of [0,period/2,period]){
  auto.seek(t);hand.step(t-hand.view().tick);hand.send('scrollProgress',auto.view().progress)
  const a=emit(auto),b=emit(hand)
  assert.equal(a.assetHash,assetHash);assert.equal(a.assetHash,b.assetHash)
  assert.notEqual(a.current.mode,b.current.mode)
  shared=shared&&a.stateHash===b.stateHash&&a.assetHash===b.assetHash
  assert(shared)
 }
 const P4={windows:windows.length,assetHash,stateHash:emit(hand).stateHash,shared}
 function trace(rate){
  const c=new Clock(),s=simulation(defs),frames=[]
  const sequence=new Map([[0,0],[120,9],[240,35],[360,67],[480,98],[600,100]])
  for(let i=0;i<=rate*(period/hz+6);i++){
   c.frame(i*1000/rate,()=>s.step())
   const t=s.view().tick
   assert.equal(t,i*hz/rate)
   if(sequence.has(t))s.send('scrollProgress',sequence.get(t))
   if(t===720)s.send('kioskMode',1)
   if(t%4)continue
   const v=s.view(),[x,y,z]=v.eye.map((x,j)=>x-v.target[j])
   frames.push([t,...v.eye,...v.target,Math.atan2(x,z),Math.atan2(y,Math.hypot(x,z)),...v.weights,v.light,v.pitch,v.progress])
  }
  return frames
 }
 const rates=[30,60,120],ref=trace(30)
 let maxError=0
 for(const rate of rates.slice(1)){
  const stream=trace(rate)
  assert.equal(stream.length,ref.length)
  stream.forEach((f,i)=>f.forEach((x,j)=>maxError=Math.max(maxError,Math.abs(x-ref[i][j]))))
 }
 assert(maxError<1e-6)
 const P5={rates,maxError,samples:ref.length,ticks:ref.at(-1)[0]}
 const demo=JSON.parse(file('examples/replay.json'))
 const live=simulation(defs),copy=simulation(defs)
 copy.load(demo);copy.seek(0)
 const snapshots=[]
 const collect=s=>JSON.stringify([s.k,s.view()])
 let replayError=0
 function compare(s,t){
  const actual=s.view(),expected=JSON.parse(snapshots[t])[1]
  for(const key of ['eye','target','weights','progress','light','pitch','ce','horizontal','center','top']){
   const ref=[].concat(expected[key])
   for(const [i,x]of [].concat(actual[key]).entries())replayError=Math.max(replayError,Math.abs(x-ref[i]))
  }
  assert.equal(collect(s),snapshots[t])
 }
 for(let t=0;t<=demo.tick;t++){
  if(t){live.step();copy.step()}
  for(const e of demo.events)if(e.at===t)live.send(e.key,e.value)
  snapshots.push(collect(live))
  compare(copy,t)
 }
 assert.deepEqual(live.replay(),copy.replay())
 const replayHash=hash(snapshots.join('\n'))
 for(let t=demo.tick;t>=0;t--){copy.seek(t);compare(copy,t)}
 assert.equal(replayError,0)
 const base=simulation(defs);base.step(360)
 const cue=emit(base)
 assert.deepEqual(cue,JSON.parse(file('examples/showreel-cue-sheet.json')))
 assert.deepEqual(cue.output,{width:3840,height:2160,fps:60,hz:120,ticks:5760,ticksPerFrame:2,frames:2880,periodSeconds:48})
 assert.equal(cue.cues.length,windows.length)
 const tags=cue.disclosure.implicit.AIGC,keys=Object.keys(tags)
 assert.deepEqual(keys,['Label','ContentProducer','ProduceID','ReservedCode1','ContentPropagator','PropagateID','ReservedCode2'])
 assert.equal(tags.Label,'1')
 assert(keys.every(key=>key.startsWith('Reserved')||tags[key]))
 assert(cue.disclosure.explicit&&cue.disclosure.standard==='GB 45438—2025')
 const P6={events:demo.events.length,ticks:demo.tick,maxError:replayError,replayHash,gbFields:keys.length,cueHash:hash(file('examples/showreel-cue-sheet.json'))}
 return {P1,P2,P3,P4,P5,P6}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(unit(),null,2))
