import {verify,resources,root,sha} from './checks.mjs'
import {readFileSync,existsSync,lstatSync,openSync,closeSync,writeFileSync,fsyncSync,renameSync,unlinkSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
const argv=process.argv.slice(2)
assert(!argv.length||argv.length===1&&argv[0]==='--apply','请使用无参数预演或 --apply')
const apply=argv.length===1,file=resolve(root,'../../book_truth.json')
const {e,record}=verify()
const entry={caseId:'X-01',chapter:17,title:'格物美术馆联展 · 同源信号剖面台 ⇄ 第一人称推门看展',focus:'一源三态事件总线共振、实木门廊第一道画框、强光嘈杂断网压测与 SHA-256 归档',requires:['Pack-00','G-04','M-03','C-02'],entry:'works/X-01/live.html',resources:resources(),revision:'R1',evidence:'works/X-01/EVIDENCE.json',reviewed:false}
const preview={dryRun:!apply,case:entry,metrics:e.metrics,evidenceSHA256:record}
if(!existsSync(file)){
 assert(!apply,'未找到总工程 book_truth.json，未写入')
 console.log(JSON.stringify({...preview,master:'本机独立预演，未找到总表'},null,2))
}else{
 let st=lstatSync(file);assert(st.isFile()&&!st.isSymbolicLink())
 let source=readFileSync(file),truth=JSON.parse(source)
 assert(truth.schemaVersion==='2.0'&&truth.revision==='r2','总表版本不符')
 assert(['cases','figures','metrics'].every(k=>Array.isArray(truth[k])))
 let hits=truth.cases.filter(c=>c.caseId==='X-01')
 assert.equal(hits.length,1,'总表须有且只有一个 X-01')
 assert(hits[0].chapter===17,'章节不匹配')
 Object.assign(hits[0],entry)
 truth.metrics=truth.metrics.filter(m=>m.caseId!=='X-01'||m.revision!=='R1').concat(e.metrics)
 if(!apply)console.log(JSON.stringify({...preview,master:'r2 匹配'},null,2))
 else{
 const tmp=file+'.'+randomUUID()+'.tmp';let created=false
 try{
 const fd=openSync(tmp,'wx',st.mode&0o777);created=true
 try{writeFileSync(fd,JSON.stringify(truth,null,2)+'\n');fsyncSync(fd)}finally{closeSync(fd)}
 assert.equal(sha(readFileSync(file)),sha(source),'总表已变化，未写入')
 assert(lstatSync(file).isFile());renameSync(tmp,file);created=false
 console.log('X-01 R1 已原位更新，保留 figures。')
 }finally{if(created)unlinkSync(tmp)}
 }
}
