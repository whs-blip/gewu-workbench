import {verify,resources,root,sha} from './checks.mjs'
import {readFileSync,existsSync,lstatSync,openSync,closeSync,writeFileSync,fsyncSync,renameSync,unlinkSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
const argv=process.argv.slice(2)
assert(!argv.length||argv.length===1&&argv[0]==='--apply','请使用无参数预演或 --apply')
const apply=argv.length===1,file=resolve(root,'../../book_truth.json')
const {e,record}=verify()
const entry={caseId:'C-04',chapter:16,title:'不倒翁手感与真机开料 · 重心试梳台 ⇄ 桌面拨推与 1:1 刀模',focus:'刚体抗倾覆重心核算、2.85mm 切缝免胶试梳、27 道单曲活页与真机 SVG 刀模',requires:['Pack-00','C-02','C-03'],entry:'works/C-04/live.html',resources:resources(),revision:'R1',evidence:'works/C-04/EVIDENCE.json',reviewed:false}
const preview={dryRun:!apply,case:entry,metrics:e.metrics,evidenceSHA256:record}
if(!existsSync(file)){
 assert(!apply,'未找到总工程 book_truth.json，未写入')
 console.log(JSON.stringify({...preview,master:'本机独立预演，未找到总表'},null,2))
}else{
 let st=lstatSync(file);assert(st.isFile()&&!st.isSymbolicLink())
 let source=readFileSync(file),truth=JSON.parse(source)
 assert(truth.schemaVersion==='2.0'&&truth.revision==='r2','总表版本不符')
 assert(['cases','figures','metrics'].every(k=>Array.isArray(truth[k])))
 let hits=truth.cases.filter(c=>c.caseId==='C-04')
 assert.equal(hits.length,1,'总表须有且只有一个 C-04')
 assert(hits[0].chapter===16,'章节不匹配')
 Object.assign(hits[0],entry)
 truth.metrics=truth.metrics.filter(m=>m.caseId!=='C-04'||m.revision!=='R1').concat(e.metrics)
 if(!apply)console.log(JSON.stringify({...preview,master:'r2 匹配'},null,2))
 else{
 const tmp=file+'.'+randomUUID()+'.tmp';let created=false
 try{
 const fd=openSync(tmp,'wx',st.mode&0o777);created=true
 try{writeFileSync(fd,JSON.stringify(truth,null,2)+'\n');fsyncSync(fd)}finally{closeSync(fd)}
 assert.equal(sha(readFileSync(file)),sha(source),'总表已变化，未写入')
 assert(lstatSync(file).isFile());renameSync(tmp,file);created=false
 console.log('C-04 R1 已原位更新，保留 figures。')
 }finally{if(created)unlinkSync(tmp)}
 }
}
