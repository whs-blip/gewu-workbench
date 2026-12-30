import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {Clock} from '../../shared/clock.js'
import {createLedger} from './src/ledger.js'
import {dialState,hz,measure,simulation} from './src/simulation.js'
import {pitch} from './src/music.js'
import {ledgerTest} from './ledger-test.mjs'

const json=async path=>JSON.parse(await readFile(new URL(path,import.meta.url),'utf8'))
const observed=sim=>{
 const v=sim.view()
 return {...v,knobs:{...sim.k}}
}

function compareClocks(defs,raw){
 const rates=[30,60,120],tempo=5
 const highest=Math.max(...raw.map(r=>r['Disease.rate']))
 const tones=raw.map(r=>r['Disease.rate']).sort((a,b)=>a-b).map(v=>pitch(v,highest))
 assert(tones.every((f,i)=>f>0&&(!i||f<tones[i-1])))
 function sample(rate){
  const L=createLedger(raw),clock=new Clock(),months=[],tracks=[]
  const sim=simulation(defs,L,i=>months.push(i))
  sim.send('sonifyTempo',tempo)
  sim.send('tour',1)
  const events=new Map([[27,['layoutMode',1]],[101,['encodingMode',1]],[399,['layoutMode',0]],[487,['encodingMode',0]]])
  let tick=0,morphs=0
  function substep(){
   sim.step()
   tick++
   if(events.has(tick))sim.send(...events.get(tick))
   if(tick%4)return
   const v=sim.view(),dial=dialState(v.index,v.layout)
   if((v.layout>0&&v.layout<1)||(v.encoding>0&&v.encoding<1))morphs++
   tracks.push([v.tick,v.index,v.tour,v.phase,v.air,v.layout,v.encoding,...v.lift,
    dial.angle,dial.width,dial.cx,dial.cy,dial.z,dial.scale,
    measure(L.rows,v.month['Disease.rate'],v.encoding),v.lf??0])
  }
  clock.play(true)
  for(let f=0;f<=rate*5;f++)clock.frame(1000*f/rate,substep)
  assert.equal(tick,5*hz)
  assert.equal(sim.view().tour,0)
  assert(morphs>0)
  assert.deepEqual(months,raw.map((_,i)=>i))
  return {tracks,tick,months,morphs}
 }
 const samples=rates.map(sample),base=samples.at(-1)
 let maxError=0
 for(const current of samples.slice(0,-1)){
  assert.equal(current.tracks.length,base.tracks.length)
  for(let i=0;i<base.tracks.length;i++){
   const a=current.tracks[i],b=base.tracks[i]
   for(let j=0;j<b.length;j++)maxError=Math.max(maxError,Math.abs(a[j]-b[j]))
  }
 }
 assert(maxError<1e-9)
 return {rates,ticks:base.tick,samples:base.tracks.length,transitionSamples:base.morphs,months:base.months.length,
  lowHz:Math.min(...tones),highHz:Math.max(...tones),maxError}
}

function seekTest(defs,raw,tape){
 const sim=simulation(defs,createLedger(raw))
 const states=[],trace=createHash('sha256')
 let cursor=0,alerts=0
 // 人工输入按本步完成后的次序记账。回放必须还原该步，不能抢先插值。
 for(let t=0;t<=tape.tick;t++){
  if(t)sim.step()
  while(tape.events[cursor]?.at===t){
   const e=tape.events[cursor++]
   sim.send(e.key,e.value)
  }
  const state=observed(sim)
  states.push(state)
  if(state.tamper)alerts++
  assert.equal(state.tick,t)
  trace.update(JSON.stringify(state))
 }
 const replay=sim.replay()
 assert.deepEqual(replay,tape)
 assert(alerts>0&&!states.at(-1).tamper)
 let oldNotes=0,maxError=0
 const player=simulation(defs,createLedger(raw),()=>oldNotes++)
 player.load(replay)
 for(let tick=replay.tick;tick>=0;tick--){
  player.seek(tick)
  const a=observed(player),b=states[tick]
  for(const prop of ['layout','air','encoding','index','phase','lf']){
   maxError=Math.max(maxError,Math.abs(a[prop]-b[prop]))
  }
  for(let i=0;i<24;i++)maxError=Math.max(maxError,Math.abs(a.lift[i]-b.lift[i]))
  assert.deepEqual(a,b,'倒拖状态不一致，tick '+tick)
 }
 assert.equal(oldNotes,0)
 for(let t=1;t<=replay.tick;t++){
  player.step(1,false)
  assert.deepEqual(observed(player),states[t],'正向回放不一致，tick '+t)
 }
 assert.equal(maxError,0)
 return {ticks:states.length,events:cursor,tamperTicks:alerts,oldNotes,maxError,trace:trace.digest('hex')}
}

export async function unit(){
 const [defs,raw,tape]=await Promise.all(['KNOBS.json','src/nightingale-1858.json','examples/replay.json'].map(json))
 assert.equal(hz,120)
 return {...await ledgerTest(),P5:compareClocks(defs,raw),P6:seekTest(defs,raw,tape)}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(await unit(),null,2))
