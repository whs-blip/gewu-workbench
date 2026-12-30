import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {createCurator,wordDiff,warning,states,palette,contrast} from './src/curator.js'
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex')
const archiveURL=new URL('src/sources.json',import.meta.url)
const fakeUser={type:'add',locator:'本地测试 · 自录手记 01',quote:'纸背可见纤维方向。'}
function must(c,e){assert.equal(c.send(e),true,JSON.stringify(e))}
function assertHash(c){assert.equal(c.hash(),digest(c.view().official));return c.hash()}
export async function curatorTest(catalog){
 const sources=catalog??JSON.parse(await readFile(archiveURL,'utf8'))
 const create=()=>createCurator(sources)
 const ids=sources.map(s=>s.id)
 assert.equal(ids.length,6)
 assert.deepEqual([...ids].sort(),['C1','C2','F1','F2','F3','F4'])
 const a=create()
 must(a,{type:'task',index:2})
 const mixed=a.view().rows
 const suspect=mixed.filter(r=>!r.sourceId)
 assert.equal(suspect.length,2)
 assert(suspect.every(r=>r.label===warning&&!r.accepted&&r.marker==='[⚠待核实]'))
 assert(!a.send({type:'approve'}))
 const verified=mixed.filter(r=>r.sourceId)
 assert.equal(verified.length,4)
 for(const r of verified)assert(sources.some(s=>s.id===r.sourceId&&s.quote&&s.locator))
 for(const r of suspect){
  const index=mixed.indexOf(r)
  assert(!a.send({type:'vote',index,value:1}))
  must(a,{type:'vote',index,value:0})
 }
 must(a,fakeUser)
 const extra=a.view().rows.at(-1)
 assert.equal(extra.sourceId,'U1')
 assert.equal(a.view().sources.find(s=>s.id===extra.sourceId).quote,extra.text)
 assert.equal(a.view().canApprove,false)
 must(a,{type:'vote',index:a.view().rows.length-1,value:1})
 must(a,{type:'approve'})
 assert(a.view().official.every(r=>r.sourceId))
 assert.equal(a.view().official.at(-1).sourceId,'U1')
 for(const n of [2,3])must(a,{...fakeUser,locator:'本地测试 · '+n})
 assert(!a.send(fakeUser))
 const P1={verified:verified.length,bound:verified.filter(r=>ids.includes(r.sourceId)).length,unsupported:suspect.length,
  flagged:suspect.filter(r=>r.label===warning).length,customId:extra.sourceId,customLimit:a.view().sources.length-sources.length}
 const b=create()
 const hashes=[assertHash(b)]
 for(const index of [0,1,3,2,0]){
  const before=assertHash(b)
  must(b,{type:'task',index});assert.equal(b.view().phase,'Dry-Run')
  if(index===0)assert.equal(Array.from(b.view().rows.map(r=>r.text).join('')).length,80)
  assert.equal(assertHash(b),before)
  b.view().rows.forEach((r,i)=>{if(!r.sourceId)must(b,{type:'vote',index:i,value:0})})
  assert.equal(b.hash(),before)
  must(b,{type:'approve'});assert.equal(b.view().phase,'Approved')
  assert.throws(()=>{b.view().official[0].text='越界写入'},TypeError)
  assert.notEqual(b.hash(),before);hashes.push(assertHash(b))
 }
 const undo=[],redo=[]
 while(b.view().canUndo){must(b,{type:'undo'});undo.push(assertHash(b))}
 while(b.view().canRedo){must(b,{type:'redo'});redo.push(assertHash(b))}
 assert.deepEqual(undo,hashes.slice(0,-1).reverse());assert.deepEqual(redo,hashes.slice(1))
 const hashErrors=[...undo,...redo].filter((h,i)=>h!==(i<5?hashes[4-i]:hashes[i-4])).length
 assert.equal(hashErrors,0)
 const P2={hashes,undo,redo,hashErrors,approvals:hashes.length-1}
 must(b,{type:'undo'});must(b,{type:'task',index:3});must(b,{type:'approve'});assert(!b.view().canRedo)
 const c=create(),initial=assertHash(c),modes=[]
 for(let i=0;i<5;i++){
  must(c,{type:'chaos',value:i});modes.push(c.view().chaosName)
  if(i===1){
   c.step(59);assert.equal(Array.from(c.view().stream).length,9)
   must(c,{type:'cancel'});c.step(500)
   assert(!c.view().preview);assert.equal(c.view().stream,'')
  }
  if(i===3)assert.equal(Array.from(c.view().overflow).length,2400)
  assert.equal(assertHash(c),initial)
 }
 assert.deepEqual(modes,states)
 must(c,{type:'chaos',value:1});c.step(479)
 assert.equal(c.view().chaos,1);c.step()
 assert(c.view().preview&&c.view().chaos===2)
 must(c,{type:'approve'})
 const retained=assertHash(c)
 must(c,{type:'chaos',value:4});assert.equal(c.view().hash,retained)
 must(c,{type:'chaos',value:3})
 const P3={modes,overflowCharacters:Array.from(c.view().overflow).length,cancelHash:initial,errorHash:c.view().hash}
 assert.equal(contrast('#000000','#ffffff'),21)
 assert.equal(contrast('#bbccee','#bbccee'),1)
 const before='屋有八等，用不同的材。',after='材有八等，因房屋的大小而选用。'
 const parts=wordDiff(before,after)
 assert.equal(parts.filter(i=>i.kind!=='add').map(i=>i.text).join(''),before)
 assert.equal(parts.filter(i=>i.kind!=='del').map(i=>i.text).join(''),after)
 const signs=Array.from(new Set(parts.map(p=>p.label).filter(Boolean))).sort()
 assert.deepEqual(signs,['[＋增]','[－删]'].sort())
 const P4=[0,1].map(safe=>{
  const p=palette(safe)
  assert(p.ratios.every(i=>i.value>=4.50))
  must(c,{type:'safe',value:safe})
  assert.equal(c.view().contrast,p.min)
  return {safe,minContrast:p.min,pairs:p.ratios.length,signs}
 })
 const d=create(),events=new Map([
  [1,{type:'task',index:2}],[7,{type:'vote',index:2,value:0}],[13,{type:'vote',index:5,value:0}],[18,{type:'approve'}],
  [32,{type:'undo'}],[67,{type:'redo'}],[80,{type:'safe',value:1}],[82,{type:'chaos',value:0}],[96,{type:'chaos',value:1}],
  [230,{type:'cancel'}],[275,{type:'chaos',value:3}],[300,{type:'chaos',value:4}],[330,{type:'chaos',value:2}],
  [360,fakeUser],[372,{type:'vote',index:4,value:1}],[391,{type:'approve'}],[420,{type:'undo'}],[430,{type:'redo'}],
  [448,{type:'chaos',value:1}],[975,{type:'approve'}]
 ])
 const snapshots=[digest(d.view())]
 for(let i=1;i<=1000;i++){
  d.step();if(events.has(i))must(d,events.get(i))
  snapshots.push(digest(d.view()))
 }
 const tape=d.replay(),runner=create()
 runner.load(tape);assert.deepEqual(runner.view(),d.view())
 runner.seek(0)
 let maxError=0
 for(let i=0;i<snapshots.length;i++){
  if(i)runner.step()
  maxError=Math.max(maxError,Number(digest(runner.view())!==snapshots[i]))
 }
 for(let i=snapshots.length-1;i>=0;i--){
  runner.seek(i)
  maxError=Math.max(maxError,Number(digest(runner.view())!==snapshots[i]))
 }
 assert.equal(maxError,0)
 runner.load(tape)
 const bad=structuredClone(tape)
 bad.events[0].event={type:'approve'}
 assert.throws(()=>runner.load(bad))
 assert.deepEqual(runner.view(),d.view())
 const P6={ticks:snapshots.length,events:tape.events.length,trace:digest(snapshots),maxError}
 return {P1,P2,P3,P4,P6}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(await curatorTest(),null,2))

