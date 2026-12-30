import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {designTests} from './design-unit.mjs'
import {layoutEvidence} from './src/media.js'
import {tokens} from './src/design.js'
import {height,offsets,frame,playback,recipe} from './src/kinetic.js'
const file=n=>readFileSync(new URL(n,import.meta.url))
const json=n=>JSON.parse(file(n))
export function unit(){
 const result=designTests(),defs=json('KNOBS.json'),k=recipe(defs,{})
 const bin=file('assets/eave.glb'),doc=JSON.parse(bin.subarray(20,20+bin.readUInt32LE(12)))
 assert.equal(doc.nodes.length,9);assert.equal(Object.keys(k).length,16)
 const bounds=doc.nodes.map(n=>{
  const a=doc.meshes[n.mesh].primitives.map(p=>{
   assert.ok(p.extensions.KHR_draco_mesh_compression)
   return doc.accessors[p.attributes.POSITION]
  })
  return [Math.min(...a.map(v=>v.min[1])),Math.max(...a.map(v=>v.max[1]))]
 })
 let minGap=Infinity,minWing=Infinity,pairs=0
 for(let q=25;q<=95;q++)for(let x=0;x<=222;x++){
  const xx=x/100;minWing=Math.min(minWing,Math.max(3.982,4.003+height({curveTension:q/100},xx)*1.04))
 }
 bounds[8][0]=Math.min(bounds[8][0],minWing,3.982)
 for(let percent=0;percent<=100;percent++){
  const lift=offsets(percent)
  for(let i=0;i<9;i++)for(let j=i+1;j<9;j++){
   const gap=bounds[j][0]+lift[j]-bounds[i][1]-lift[i]
   assert(gap>=0);minGap=Math.min(gap,minGap);pairs++
  }
 }
 const rec=json('examples/replay.json'),trace=fps=>{
  const states=[],clock={tick:0,carry:0}
  for(let i=0;i<rec.endTick/120*fps;i++)frame(clock,1/fps,1,t=>{
   const p=playback(k,rec.events,t)
   states.push([t,tokens(p).tokenHash,...offsets(p.explodeFactor)])
  })
  assert.equal(states.length,rec.endTick);return states
 }
 const ref=trace(120)
 assert.deepEqual(trace(30),ref);assert.deepEqual(trace(60),ref)
 result.P5={bounds,minGap,pairs,hz:[30,60,120],ticks:ref.length}
 const layouts=[]
 for(let themePreset=0;themePreset<=2;themePreset++){
  const settings={...k,themePreset},m=layoutEvidence(settings)
  assert.equal(m.length,15);assert.equal(new Set(m.map(i=>i.tokenHash)).size,1)
  assert.equal(m[0].tokenHash,tokens(settings).tokenHash)
  layouts.push({themePreset,tokenHash:m[0].tokenHash,views:m.length,testedPairs:m.reduce((s,a)=>s+a.pairs,0)})
 }
 let rewind=0
 for(let i=ref.length-1;i>=0;i--){
  let p=playback(rec.knobs,rec.events,i+1)
  assert.equal(tokens(p).tokenHash,ref[i][1])
  offsets(p.explodeFactor).forEach((v,j)=>rewind=Math.max(rewind,Math.abs(v-ref[i][2+j])))
 }
 assert.equal(rewind,0);result.P6={layouts,rewind}
 return result
}
if(import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(unit(),null,2))
