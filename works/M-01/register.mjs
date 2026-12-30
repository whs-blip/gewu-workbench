import {existsSync,readFileSync,writeFileSync,renameSync,unlinkSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {strict as assert} from 'node:assert'
const dir=fileURLToPath(new URL('./',import.meta.url))
const id='M-01',base='works/M-01/',path=dir+'../../book_truth.json'
export function patch(book,evidence){
 assert.equal(book.revision,'r2','总工程 revision 必须为 r2')
 const copy=structuredClone(book)
 const container=copy.cases
 if(!container||typeof container!=='object')throw Error('cases 字段形态不支持')
 const matches=Array.isArray(container)?container.filter(c=>(c.caseId??c.id)===id):[container[id]].filter(Boolean)
 assert.equal(matches.length,1,'需唯一的 M-01 预留条目')
 const c=matches[0],resources=Object.keys(evidence.sha256).filter(n=>n!=='live.html'&&n!=='EVIDENCE.json'&&!n.startsWith('evidence/')).map(n=>base+n).sort()
 if(c.resources&&!Array.isArray(c.resources))throw Error('无法安全映射 resources')
 if(c.resources?.some(v=>typeof v!=='string'))throw Error('resources 含结构化元数据，请先对照总工程规范')
 Object.assign(c,{revision:evidence.revision||'R2',entry:base+'live.html',evidence:base+'EVIDENCE.json',resources,reviewed:false})
 if('title' in c)c.title='飞檐与字骨 · 斗拱与动态字形令牌'
 copy.metrics??=[]
 assert(Array.isArray(copy.metrics),'metrics 格式不兼容')
 const name=base+'EVIDENCE.json',rev=evidence.revision||'R2'
 const measures=[
  ['contrastMin',Math.min(...evidence.tests.P1.map(e=>e.fixed)),'ratio','tests/P1','min(fixed)'],
  ['gapMin',evidence.tests.P5.minGap,'m','tests/P5/minGap','min(next.loY - prior.hiY)'],
  ['replayError',evidence.tests.P6.rewind,'m','tests/P6/rewind','max(abs(deltaY))'],
  ['cleanup',Math.max(...evidence.backends.flatMap(b=>b.rows.map(r=>r.remaining))),'objects','backends','max(objects - disposeEvents)']
 ]
 copy.metrics=copy.metrics.filter(m=>m.caseId!==id||!measures.some(([n])=>n===m.metricId))
 for(const [metricId,value,unit,fragment,formulaOrSource] of measures){
  assert(Number.isFinite(value))
  copy.metrics.push({caseId:id,metricId,revision:rev,value,unit,origin:'measured',inputs:{source:name+'#/'+fragment},formulaOrSource,precision:6,samplingWindow:rev,tolerance:0,environment:evidence.frames.env,status:'pending-review',evidencePath:name,reviewedBy:null,reason:null})
 }
 return copy
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const evidence=JSON.parse(readFileSync(dir+'EVIDENCE.json'))
 for(const [file,hash]of Object.entries(evidence.sha256)){
  assert.equal(createHash('sha256').update(readFileSync(dir+file)).digest('hex'),hash,file)
 }
 if(!existsSync(path))throw Error('未发现根目录 book_truth.json，未写入')
 const before=readFileSync(path,'utf8'),after=patch(JSON.parse(before),evidence)
 console.log(JSON.stringify({revision:after.revision,caseId:id,files:Object.keys(evidence.sha256).length+1,metrics:after.metrics.filter(m=>m.caseId===id)},null,2))
 if(process.argv.includes('--apply')){
  const temp=path+'.M01.'+process.pid
  writeFileSync(temp,JSON.stringify(after,null,2)+'\n',{flag:'wx'})
  try{assert.equal(before,readFileSync(path,'utf8'),'文件并发变更，取消写入');renameSync(temp,path)}
  finally{if(existsSync(temp))unlinkSync(temp)}
 }else console.log('预演结束，未写入')
}
