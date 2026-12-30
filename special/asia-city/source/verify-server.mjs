import {spawn} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const proc=spawn(process.execPath,['serve.mjs','0'],{cwd:new URL('..',import.meta.url)})
try{
 const [msg]=await once(proc.stdout,'data')
 const url=msg.toString().match(/http:\/\/[^\s]+/)[0]
 for(const p of ['','index.html?film','original/Asia-City.html']){
  const res=await fetch(url+p);assert(res.ok)
  const bytes=readFileSync(new URL('../'+(p||'index.html').split('?')[0],import.meta.url))
  assert(bytes.equals(Buffer.from(await res.arrayBuffer())))
 }
 const f='film/ASIA-CITY_R2.2_35s.mp4'
 const res=await fetch(url+f,{headers:{Range:'bytes=1000-1240'}});assert.equal(res.status,206)
 assert(readFileSync(new URL('../'+f,import.meta.url)).subarray(1000,1241).equals(Buffer.from(await res.arrayBuffer())))
 assert.equal((await fetch(url+'source/engine.cjs')).status,404)
 console.log('OK localhost / entry, film mode, original, MP4 range requests and source exclusion')
}finally{proc.kill()}
