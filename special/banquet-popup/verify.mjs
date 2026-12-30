import fs from 'node:fs'
import {spawnSync,spawn} from 'node:child_process'
import path from 'node:path'
import {once} from 'node:events'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const root=fileURLToPath(new URL('.',import.meta.url)),base=path.resolve(root,'../..')
const mode=process.argv[2]||'--unit'
process.chdir(root)
if(mode==='--unit'){
 await import('./tests/unit.mjs')
}else if(mode==='--software'){
const ids=['special/banquet-popup','labs/paper-fold']
const files=ids.flatMap(d=>fs.readdirSync(path.join(base,d),{recursive:true}).map(f=>path.join(d,f)).filter(f=>fs.statSync(path.join(base,f)).isFile()))
for(let f of files.filter(f=>/\.(html|js|mjs|css)$/.test(f))){
 let src=fs.readFileSync(path.join(base,f),'utf8')
 if(/\.m?js$/.test(f)){let result=spawnSync(process.execPath,['--check',path.join(base,f)]);assert.equal(result.status,0,String(result.stderr))}
 if(f.endsWith('.html')||f.endsWith('.css'))assert(!/(?:href|src)=["'](?:https?:)?\/\/|url\(["']?https?:/.test(src),f)
}
assert(fs.readFileSync('runtime/three.core.js','utf8').includes("REVISION = '187'"))
let ev=JSON.parse(fs.readFileSync('EVIDENCE.json'))
for(let q of ev.captures){
 const b=fs.readFileSync('evidence/'+q.name+'.png')
 assert.equal(b.readUInt32BE(16),3840);assert.equal(b.readUInt32BE(20),2160)
 assert.equal(createHash('sha256').update(b).digest('hex'),q.sha256)
}
assert.equal(ev.captures.length,6)
assert(fs.readFileSync('print/banquet_colour_A3_R2.pdf').subarray(0,4).toString()==='%PDF')
assert.equal(createHash('sha256').update(fs.readFileSync('print/banquet_colour_A3_R2.pdf')).digest('hex'),ev.colourSHA256)
assert.equal(createHash('sha256').update(fs.readFileSync('print/banquet_popup_1to1.svg')).digest('hex'),ev.engineering.masterSHA256)
for(let f of ['assets/previews/game.webp','assets/previews/dissolve.webp','assets/previews/xray.webp','../../labs/paper-fold/preview.webp'])assert.equal(fs.readFileSync(f).toString('ascii',8,12),'WEBP')
let port=Number(process.env.S4_PORT)||Math.floor(24000+Math.random()*9000)
let s=spawn(process.execPath,['serve.mjs',String(port)],{stdio:['ignore','pipe','inherit']})
try{
 await Promise.race([once(s.stdout,'data'),once(s,'exit').then(()=>{throw Error('服务提前退出')})])
 const url='http://127.0.0.1:'+port
 for(let f of files){
 let r=await fetch(url+'/'+f)
 assert(r.ok,f);let b=await r.arrayBuffer()
 assert.equal(b.byteLength,fs.statSync(path.join(base,f)).size,f)
 }
 for(let [a,b] of [ids,ids.slice().reverse()]){
 let html=await (await fetch(url+'/'+a+'/')).text()
 assert(html.includes('../../'+b+'/'))
 }
 for(let path of ['/works/','/book_truth.json'])assert.equal((await fetch(url+path)).status,404)
 console.log(JSON.stringify({ok:true,filesServed:files.length,bidirectional:true,restrictedRoots:ids,images4k:6,previewWebP:4,three:187}))
}finally{s.kill()}
}else throw Error('node verify.mjs --unit 或 --software')
