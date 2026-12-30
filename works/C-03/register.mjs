import {verify,resources,root,sha} from './checks.mjs'
import {readFileSync,existsSync,lstatSync,openSync,closeSync,writeFileSync,fsyncSync,renameSync,unlinkSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
const argv=process.argv.slice(2)
assert(!argv.length||argv.length===1&&argv[0]==='--apply','请使用无参数预演或 --apply')
const apply=argv.length===1,file=resolve(root,'../../book_truth.json')
const {e,record}=verify()
const entry={caseId:'C-03',chapter:15,title:'器物呼吸与平静电路 · 迟滞原理台 ⇄ 书斋一日四时',focus:'45/60cm 迟滞防抖、ESP32-C3 安全退耦与 M0–M3 离线呼吸/掌心微振',requires:['Pack-00','C-02'],entry:'works/C-03/live.html',resources:resources(),revision:'R1',evidence:'works/C-03/EVIDENCE.json',reviewed:false}
const preview={dryRun:!apply,case:entry,metrics:e.metrics,evidenceSHA256:record}
if(!existsSync(file)){
 assert(!apply,'未找到总工程 book_truth.json，未写入')
 console.log(JSON.stringify({...preview,master:'本机独立预演，未找到总表'},null,2))
}else{
 let st=lstatSync(file);assert(st.isFile()&&!st.isSymbolicLink())
 let source=readFileSync(file),truth=JSON.parse(source)
 assert(truth.schemaVersion==='2.0'&&truth.revision==='r2','总表版本不符')
 assert(['cases','figures','metrics'].every(k=>Array.isArray(truth[k])))
 let hits=truth.cases.filter(c=>c.caseId==='C-03')
 assert.equal(hits.length,1,'总表须有且只有一个 C-03')
 assert(hits[0].chapter===15,'章节不匹配')
 Object.assign(hits[0],entry)
 truth.metrics=truth.metrics.filter(m=>m.caseId!=='C-03'||m.revision!=='R1').concat(e.metrics)
 if(!apply)console.log(JSON.stringify({...preview,master:'r2 匹配'},null,2))
 else{
 const tmp=file+'.'+randomUUID()+'.tmp';let created=false
 try{
 const fd=openSync(tmp,'wx',st.mode&0o777);created=true
 try{writeFileSync(fd,JSON.stringify(truth,null,2)+'\n');fsyncSync(fd)}finally{closeSync(fd)}
 assert.equal(sha(readFileSync(file)),sha(source),'总表已变化，未写入')
 assert(lstatSync(file).isFile());renameSync(tmp,file);created=false
 console.log('C-03 R1 已原位更新，保留 figures。')
 }finally{if(created)unlinkSync(tmp)}
 }
}
