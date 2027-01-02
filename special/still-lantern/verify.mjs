import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {REVISION} from './runtime/three.webgpu.js'

const root=fileURLToPath(new URL('../../',import.meta.url))
const game='special/still-lantern/',lab='labs/time-cone/'
const read=key=>fs.readFileSync(path.join(root,key))
const obj=key=>JSON.parse(read(game+key))
const evidence=obj('EVIDENCE.json'),knobs=obj('KNOBS.json')
const paths=[]
function collect(directory){
 for(const file of fs.readdirSync(path.join(root,directory),{withFileTypes:true})){
  if(file.name==='.DS_Store'||file.name==='Thumbs.db')continue
  const key=directory+file.name
  assert.ok(!file.isSymbolicLink(),key)
  if(file.isDirectory())collect(key+'/')
  else paths.push(key)
 }
}
collect(game);collect(lab)
const files=new Set(paths)
assert.equal(REVISION,'187')
assert.equal(knobs.field.maxLocalStepSeconds,.05)
assert.equal((read(game+'CREDITS.md').toString().match(/^## /gm)||[]).length,3)
for(const key of ['index.html','explainer.html','verify.mjs','serve.mjs','tests/unit.mjs','tests/probe.mjs',
 'runtime/quay.drc','runtime/frost.glb','runtime/studio.mjs','runtime/gorge.webp','SKILL.md','CREDITS.md','KNOBS.json','EVIDENCE.json',
 ...['game','xray','dissolve'].map(n=>'assets/previews/'+n+'.webp')])assert.ok(files.has(game+key),key)
assert.ok(files.has(lab+'preview.webp')&&files.has(lab+'index.html'))
assert.equal(paths.filter(p=>p.includes('/evidence/')&&p.endsWith('.png')).length,6)
assert.equal(evidence.frames.length,6)
const digests=new Set(),ids=new Set()
const scheme=new RegExp('(?:https?|wss?)'+':/{2}','i')
for(const key of paths){
 const data=read(key)
 assert.ok(data.length>0,key)
 assert.ok(!scheme.test(data.toString('latin1')),'外部地址 '+key)
 if(key!==game+'EVIDENCE.json'){
  assert.equal(evidence.sha256[key],createHash('sha256').update(data).digest('hex'),'内容已变动 '+key)
 }
 if(key.endsWith('.png')){
  assert.equal(data.readUInt32BE(16),3840);assert.equal(data.readUInt32BE(20),2160)
  assert.ok(data.subarray(0,320).includes('tEXtAIGC'))
  digests.add(evidence.sha256[key])
 }
 if(key.endsWith('.webp')){
  assert.equal(data.toString('ascii',8,12),'WEBP')
  assert.equal(data.readUInt32LE(4)+8,data.length)
  assert.ok(data.includes('EXIF'))
 }
 if(/\.(?:png|html|webp)$/.test(key)){
  const info=data.toString('latin1').match(/\{"AIGC":\{[^{}]+\}\}/)
  assert.ok(info,'标识缺失 '+key)
  const a=JSON.parse(info[0]).AIGC
  assert.equal(a.Label,'1');assert.equal(a.ContentProducer,'OpenAI')
  assert.ok(!ids.has(a.ProduceID),key);ids.add(a.ProduceID)
  assert.equal(a.ProduceID,a.PropagateID)
  assert.equal(Object.keys(a).length,7)
 }
 if(/\.(?:mjs|html|css)$/.test(key)){
  const s=data.toString()
  for(const hit of s.matchAll(/(?:href=|src=|from\s*|url\(|import\()\s*['"]([^'"]+)['"]/g)){
   const link=hit[1].split(/[?#]/)[0]
   if(!link||link.startsWith('data:')||link.startsWith('node:'))continue
   assert.ok(!link.startsWith('/'),'非法链接 '+key)
   const target=path.posix.join(path.posix.dirname(key),link)+(link.endsWith('/')?'index.html':'')
   assert.ok(files.has(target),key+' 缺少 '+target)
  }
 }
}
assert.equal(digests.size,6)
for(const k of Object.keys(evidence.sha256))assert.ok(files.has(k),'缺失 '+k)
for(const frame of evidence.frames){
 assert.ok(files.has(game+'evidence/'+frame.name+'.png'))
 assert.equal(frame.backend,'WebGPU')
}
assert.equal(evidence.errors.length,0)
assert.ok(evidence.probes.every(v=>v.pass))
assert.ok(evidence.requests.every(url=>url.startsWith('/special/still-lantern/')))
const result=spawnSync(process.execPath,['--test',path.join(root,game,'tests/unit.mjs')],{stdio:'inherit'})
assert.equal(result.status,0,'单元测试未通过')
console.log('离线文件与证据通过 · '+paths.length+' 个文件 · 6 张原生 4K · '+ids.size+' 个 AIGC 标识')
console.log('本次核验覆盖本地文件、历史读回记录与单元测试。重新实测浏览器请参照原理手册。')
