import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readdirSync,readFileSync,lstatSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {inflateSync} from 'node:zlib'
import {numerical,checkBrowser} from './unit.mjs'
export const root=fileURLToPath(new URL('./',import.meta.url))
export const raw=f=>readFileSync(resolve(root,f)),json=f=>JSON.parse(raw(f)),sha=b=>createHash('sha256').update(b).digest('hex')
export function files(dir=''){
 return readdirSync(resolve(root,dir),{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:1).flatMap(e=>{
 let p=dir+e.name
 assert(!e.isSymbolicLink()&&(e.isFile()||e.isDirectory()),'不接受链接 '+p)
 return e.isDirectory()?files(p+'/'):[p]})
}
export const resources=()=>files().filter(x=>x!=='live.html'&&!x.startsWith('evidence/')).map(x=>'works/C-02/'+x).sort()
export function png(b){
 assert.equal(b.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
 const z=[];let end=8,done=false
 while(end+12<=b.length){
 let n=b.readUInt32BE(end),k=b.toString('ascii',end+4,end+8)
 assert(end+n+12<=b.length)
 if(k==='IDAT')z.push(b.subarray(end+8,end+8+n))
 end+=n+12;if(k==='IEND'){done=true;break}
 }
 assert(done&&end===b.length);assert.equal(b.toString('ascii',12,16),'IHDR')
 const w=b.readUInt32BE(16),h=b.readUInt32BE(20)
 assert.deepEqual([w,h],[3840,2160]);assert.equal(b[24],8);assert([2,6].includes(b[25]))
 const size=h*(1+(b[25]===6?4:3)*w)
 const scan=inflateSync(Buffer.concat(z),{maxOutputLength:size})
 assert.equal(scan.length,size);assert(new Set(scan.subarray(size>>1,(size>>1)+16000)).size>24)
 return [w,h]
}
export function verify(){
 let list=files(),body=raw('EVIDENCE.json'),record=sha(body)
 assert.equal(raw('EVIDENCE.sha256').toString().trim(),record+'  EVIDENCE.json','证据全文摘要不一致')
 let e=JSON.parse(body)
 assert.equal(e.caseId,'C-02');assert.equal(e.revision,'R1')
 assert.deepEqual(Object.keys(e.files).sort(),list.filter(k=>!['EVIDENCE.json','EVIDENCE.sha256'].includes(k)).sort(),'清单与文件不符')
 for(let [f,d] of Object.entries(e.files)){assert.equal(sha(raw(f)),d,f+' 校验失败')}
 assert.deepEqual(e.probes,{...numerical(),...checkBrowser(e.browser,e.lifecycle)})
 let modes=['game','dissolve','xray']
 assert.deepEqual(e.shots.map(s=>s.mode),modes)
 for(let a of e.shots){
 assert.equal(a.file,'evidence/'+a.mode+'.png')
 assert.deepEqual(png(raw(a.file)),[3840,2160])
 assert.equal(a.sha256,e.files[a.file])
 for(let k of ['stage','tick','phase','clock','pose','matrix','projection','asset','path'])assert.deepEqual(a[k],e.shots[0][k],a.mode+' 机位或时刻不符')
 assert(a.counts.calls>0&&a.counts.triangles>0)
 }
 assert.equal(new Set(e.shots.map(s=>s.sha256)).size,3)
 let glb=raw('assets/lingfu.glb'),g=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)))
 assert(g.meshes.length>10&&g.meshes.every(m=>m.primitives.every(p=>p.extensions.KHR_draco_mesh_compression)))
 for(let name of ['walnut','bronze']){
 let data=raw('assets/'+name+'.glb')
 assert.equal(data.toString('ascii',0,4),'glTF')
 assert.equal(data.readUInt32LE(8),data.length)
 let model=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)))
 assert(model.images.length>0&&model.images.every(i=>i.bufferView!==undefined&&!i.uri))
 let mesh=model.meshes
 assert(mesh.some(m=>m.name.startsWith('relief'))&&!mesh.some(m=>/^(cap|wing)/.test(m.name)))
 let coords=mesh.flatMap(m=>m.primitives.map(p=>model.accessors[p.attributes.POSITION]))
 for(let [i,nominal]of [132,112,58].entries()){
 let extent=Math.max(...coords.map(a=>a.max[i]))-Math.min(...coords.map(a=>a.min[i]))
 assert(Math.abs(extent*1e3-nominal)<.01)
 }
 }
 assert(raw('assets/lingfu.blend').subarray(0,256).includes(Buffer.from('BLENDER17-01v05')))
 let ao=raw('assets/vertex-ao.bin');assert(ao.length===8+ao.readUInt32LE(4)*7)
 for(let [f,h]of [['CREDITS.md',3],['SKILL.md',5]]){
 let txt=raw(f).toString().split(/^## /m);assert.equal(txt.length,h+1);for(let t of txt.slice(1))assert(t.trim().includes('\n'))
 }
 assert.equal(new Set(e.metrics.map(m=>m.metricId)).size,e.metrics.length);assert(e.metrics.length>=6)
 for(let m of e.metrics){
 assert.deepEqual(Object.keys(m).sort(),'caseId revision metricId value unit origin inputs formulaOrSource precision samplingWindow tolerance environment status evidencePath reviewedBy reason'.split(' ').sort())
 assert(m.caseId==='C-02'&&m.revision==='R1'&&m.status==='pending-review'&&m.evidencePath==='works/C-02/EVIDENCE.json'&&m.reviewedBy===null&&m.reason===null)
 assert(Number.isFinite(m.value)&&['simulated','measured','derived'].includes(m.origin))
 const [f,p]=m.inputs.source.split('#/');assert.equal(f,'EVIDENCE.json');assert.equal(p.split('/').reduce((o,k)=>o[k],e),m.value)
 }
 return {e,record,list}
}
