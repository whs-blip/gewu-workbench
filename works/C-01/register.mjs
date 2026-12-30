import {strict as assert} from 'node:assert'
import {openSync,closeSync,writeFileSync,readFileSync,fsyncSync,renameSync,unlinkSync,existsSync,lstatSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {check} from './verify.mjs'
import {local,sha} from './collect.mjs'
const args=process.argv.slice(2)
assert(!args.length||(args.length===1&&args[0]==='--apply'),'只接受 --apply 或无参数')
const apply=args.length===1,truthURL=local('../../book_truth.json'),ev=check(),prefix='works/C-01/'
const resources=[...Object.keys(ev.files),'EVIDENCE.json','EVIDENCE.sha256'].filter(f=>f!=='live.html'&&!f.startsWith('evidence/')).map(f=>prefix+f).sort()
const item={caseId:'C-01',chapter:13,title:'活态文创五器 · 混光腔原理台 ⇄ 黄昏书房长案',focus:'7mm 混光腔匀光临界、8×6 减法交互与黄昏书房无屏陪伴',requires:['Pack-00'],entry:prefix+'live.html',resources,revision:'R2',evidence:prefix+'EVIDENCE.json',reviewed:false}
const summary={dryRun:!apply,case:item,metrics:ev.metrics,sha256:sha('EVIDENCE.json')}
function patch(raw){
 const t=JSON.parse(raw)
 assert(t.$schema==='schemas/book_truth.schema.json'&&t.schemaVersion==='2.0'&&t.revision==='r2','需要 schemaVersion 2.0 与 revision r2')
 assert(['cases','metrics','figures'].every(n=>Array.isArray(t[n])),'总表结构不符')
 const matches=t.cases.filter(x=>x.caseId==='C-01')
 assert(matches.length===1&&matches[0].chapter===13,'须有且只有一条第 13 章 C-01')
 const figures=JSON.stringify(t.figures)
 Object.assign(matches[0],item)
 const pending=new Map(ev.metrics.map(m=>[m.metricId,m]))
 t.metrics=t.metrics.flatMap(old=>{
  if(old.caseId!=='C-01'||old.revision!=='R2')return [old]
  const m=pending.get(old.metricId)
  if(!m)return [old]
  pending.delete(old.metricId);return [m]
 })
 t.metrics.push(...pending.values())
 for(const m of ev.metrics)assert.equal(t.metrics.filter(x=>x.caseId===m.caseId&&x.revision===m.revision&&x.metricId===m.metricId).length,1,'重复指标，停止写入')
 assert.equal(JSON.stringify(t.figures),figures)
 return JSON.stringify(t,null,2)+'\n'
}
if(!apply){
 if(existsSync(truthURL)){assert(lstatSync(truthURL).isFile());patch(readFileSync(truthURL,'utf8'));summary.master='r2 已匹配'}
 else summary.master='未挂载总表，仅预演'
 console.log(JSON.stringify(summary,null,2))
}else{
 assert(existsSync(truthURL),'找不到 ../../book_truth.json，不会新建总表')
 const lock=local('../../.book_truth.C-01.lock'),tmp=local('../../.book_truth.'+randomUUID()+'.tmp')
 const handle=openSync(lock,'wx',0o600)
 let created=false
 try{
  const st=lstatSync(truthURL);assert(st.isFile(),'总表必须是普通文件')
  const before=readFileSync(truthURL),after=Buffer.from(patch(before.toString('utf8')))
  if(!before.equals(after)){
   const fd=openSync(tmp,'wx',st.mode&0o777);created=true
   try{writeFileSync(fd,after);fsyncSync(fd)}finally{closeSync(fd)}
   assert.equal(sha('EVIDENCE.json'),summary.sha256)
   assert(lstatSync(truthURL).isFile()&&before.equals(readFileSync(truthURL)),'写入前总表发生变化')
   renameSync(tmp,truthURL);created=false
  }
  console.log(before.equals(after)?'无需变更':'已原位更新','C-01 R2 ·',ev.metrics.length,'项指标 · figures 保持不变')
 }finally{
  if(created)unlinkSync(tmp)
  closeSync(handle);unlinkSync(lock)
 }
}
