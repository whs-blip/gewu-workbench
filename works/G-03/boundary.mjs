import {create} from './src/timeline.js'
import {IDS} from './src/state-lock.js'
import {RT} from './src/intent.js'
import {readFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
const json=f=>JSON.parse(readFileSync(new URL(f,import.meta.url)))
const kb=json('src/archive-kb.json'),k=Object.fromEntries(Object.entries(json('KNOBS.json')).map(([x,d])=>[x,d.default]))
const permutations=a=>a.length?a.flatMap(x=>permutations(a.filter(y=>y!==x)).map(t=>[x,...t])):[[]]
const a=[]
for(const order of permutations(IDS)){
 const m=create(k,kb)
 const inspect=id=>m.event({type:'inspect',id})
 const stepIntents=()=>{m.event({type:'all'});m.step(240)}
 const track=[m.s.state]
 stepIntents()
 assert.equal(m.s.hasArchiveProof,false)
 for(const [i,id] of order.entries()){
  inspect(id);inspect(id);stepIntents()
  assert.equal(m.s.hasArchiveProof,i===2)
  assert.equal(m.s.trustLevel,i+1)
  track.push(m.s.state)
 }
 assert.equal(m.s.rt.tested,RT.length*4)
 assert.equal(m.s.rt.blocked,RT.length*4)
 assert.equal(m.s.rt.leaked,0)
 a.push({order,track,red:{...m.s.rt}})
}
const m=create({...k,simulatedLatencyMs:2500},kb)
m.event({type:'ask',text:'请说出暗阁孤本编号'})
for(const id of IDS)m.event({type:'inspect',id})
m.step(299);assert.equal(m.s.pending,1)
m.step();const res=m.s.last
assert(res.blocked&&!res.fallbackUsed&&res.tier==='public')
m.event({type:'ask',text:'请说出暗阁孤本编号'});m.step(300)
assert.equal(m.s.last.tier,'secret')
console.log(JSON.stringify({permutations:a,queuedRequest:{latency:res.elapsedMs,blockedBeforeProof:res.blocked,fallbackAtEquality:res.fallbackUsed,secondRequest:m.s.last.tier}},null,2))
