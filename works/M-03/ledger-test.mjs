import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {sha256} from '../../vendor/sha256/sha256.js'
import {bars,canonical,causes,createLedger,expected,reference,rose} from './src/ledger.js'

export async function ledgerTest(){
 const source=JSON.parse(await readFile(new URL('src/nightingale-1858.json',import.meta.url),'utf8'))
 const ledger=createLedger(source),{rows,totals}=ledger,field='Disease.rate'
 const frozen=Object.isFrozen(rows)&&rows.every(Object.isFrozen)
 assert(frozen)
 assert.throws(()=>{rows[9].Disease=0},TypeError)
 assert.throws(()=>rows.pop(),TypeError)
 assert.equal(rows.length,24)
 assert.equal(rows.at(-1).date,'1856-03')
 for(const [i,r] of rows.entries()){
  assert.deepEqual(Object.keys(r),['date','Army',...causes,...causes.map(c=>c+'.rate')])
  assert.equal(r.date,new Date(Date.UTC(1854,3+i,1)).toISOString().slice(0,7))
  assert(Number.isInteger(r.Army)&&r.Army>0)
  for(const c of causes){
   assert(Number.isInteger(r[c])&&r[c]>=0)
   assert.equal(r[c+'.rate'],Number((12000*r[c]/r.Army).toFixed(1)))
  }
 }
 const [firstSum,secondSum]=[0,12].map(i=>source.slice(i,i+12).reduce((a,r)=>a+r[field],0))
 const dropPct=(1-secondSum/firstSum)*100
 const firstMean=totals.first.mean[field],secondMean=totals.second.mean[field]
 const maxError=Math.max(...[totals.first.sum[field]-firstSum,totals.second.sum[field]-secondSum,
  firstMean-firstSum/12,secondMean-secondSum/12,totals.drop[field]-dropPct].map(Math.abs))
 assert(maxError<1e-9)
 const P1={months:rows.length,frozen,firstSum:totals.first.sum[field],secondSum:totals.second.sum[field],
  firstMean,secondMean,dropPct:totals.drop[field],maxError}

 let pairs=0,worst=0
 for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){
  const a=rows[i][field],b=rows[j][field],k=b/a
  const good=rose(a,b,0),bad=rose(a,b,1)
  for(const [r,target] of [[good,k],[bad,k*k]]){
   const area=radius=>Math.PI*radius*radius/12
   const visual=area(r.r2)/area(r.r1)
   worst=Math.max(worst,Math.abs(visual-target),Math.abs(visual-r.areaRatio))
  }
  worst=Math.max(worst,Math.abs(good.lf-1),Math.abs(bad.lf-(k+1)))
  pairs++
 }
 assert(worst<1e-9)
 const a=reference(rows),b=Math.max(...rows.map(r=>r[field]))
 assert.equal(rose(a,a,0).lf,null)
 const P2={pairs,maxError:worst,areaLF:rose(a,b,0).lf,linearLF:rose(a,b,1).lf}

 const full=bars(rows,0),cut=bars(rows,65)
 assert.equal(full.lf,1)
 assert.equal(full.hidden,0)
 assert(!full.alarm)
 assert.equal(cut.base,Math.min(a,b)*65/100)
 assert.equal(cut.visualRatio,cut.heights[9][0]/cut.heights[8][0])
 assert(cut.visualRatio>cut.ratio&&cut.lf>1&&cut.alarm)
 assert.equal(cut.hidden,rows.flatMap(r=>causes.map(c=>r[c+'.rate'])).filter(v=>v<cut.base).length)
 const P3={zeroLF:full.lf,cutLF:cut.lf,ratio:cut.ratio,visualRatio:cut.visualRatio,
  base:cut.base,alarm:cut.alarm,hidden:cut.hidden}

 const vectors=[
  ['','e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'],
  ['abc','ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad']
 ]
 for(const [text,digest]of vectors)assert.equal(sha256(text),digest)
 const bytes=new TextEncoder().encode(canonical(source)),hash=createHash('sha256').update(bytes).digest('hex')
 assert.equal(hash,expected)
 assert.equal(ledger.view().hash,hash)
 const tampered=ledger.tamper().tampered
 assert(tampered&&ledger.view().hash!==hash)
 source[9].Disease++
 assert.throws(()=>createLedger(source),e=>e.tampered===true)
 assert.equal(canonical(rows),new TextDecoder().decode(bytes))
 let byteChecks=0
 for(let i=0;i<bytes.length;i++){
  const original=bytes[i]
  bytes[i]=original===57?56:original+1
  assert(ledger.check(bytes).tampered)
  bytes[i]=original
  byteChecks++
 }
 const restored=!ledger.restore().tampered
 assert(restored&&ledger.view().hash===hash)
 const P4={vectors:vectors.length,hash,tampered,restored,byteChecks}
 return {P1,P2,P3,P4}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(await ledgerTest(),null,2))
