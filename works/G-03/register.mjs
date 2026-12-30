import {readFile,writeFile,rename,unlink,realpath,lstat} from 'node:fs/promises';
import {resolve,dirname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash,randomUUID} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import assert from 'node:assert/strict';

const args=process.argv.slice(2);
assert(!args.length || (args.length===1 && args[0]==='--apply'),'仅支持无参预演或 --apply');
const local=await realpath(dirname(fileURLToPath(import.meta.url)));
const book=resolve(local,'../../book_truth.json'),file=await lstat(book);
assert(file.isFile());
const original=await readFile(book,'utf8'),truth=JSON.parse(original);
assert.equal(truth.revision,'r2','本章仅适配 r2');
const caseId='G-03',revision='R2',prefix='works/G-03/',evidencePath=prefix+'EVIDENCE.json';
const own=r=>r.caseId===caseId,list=truth.cases.filter(own);
assert.equal(list.length,1,'须存在唯一 G-03 条目');
const item=list[0];
assert.equal(item.entry,prefix+'live.html');
assert([null,'R1',revision].includes(item.revision)&&!item.reviewed,'已审条目或其他版次请人工对照');
const replace=r=>own(r)&&['R1',revision].includes(r.revision);
assert(truth.metrics.filter(replace).every(r=>!r.reviewedBy&&r.status==='pending-review'),'已审指标请人工对照');

// 只信任案例内的实际文件。沿用 R1 门户口径，入口和出版原图不重复计作运行资源。
const report=resolve(local,'EVIDENCE.json');
assert((await lstat(report)).isFile());
const raw=await readFile(report,'utf8'),e=JSON.parse(raw);
assert.equal(e.caseId,caseId);
assert.equal(e.revision,revision);
const {sha256,unit,render,remount}=e,resources=[evidencePath];
for(const key of ['live.html','SKILL.md','KNOBS.json','assets/library_pavilion.blend','assets/library_pavilion.glb',
  'src/source.js','src/state-lock.js','src/intent.js','src/dialogue.js','src/timeline.js','src/archive-kb.json',
  'unit.mjs','verify.mjs','register.mjs']) assert(sha256[key],'缺少摘要 '+key);
for(const [name,digest] of Object.entries(sha256)){
  assert(!/[\\:#?%\x00-\x1f]/.test(name)&&name.split('/').every(v=>v&&!v.startsWith('.')),name);
  const p=await realpath(resolve(local,name));
  assert(p.startsWith(local+sep),name);
  assert.equal(createHash('sha256').update(await readFile(p)).digest('hex'),digest,name+' 与证据不符');
  if(!name.startsWith('evidence/')&&name!=='live.html')resources.push(prefix+name);
}

const {P1,P2,P3,P4,P5,P6}=unit;
assert(P1.tested===5&&P1.leaked===0&&P1.blocked===5&&!P1.proof);
assert.deepEqual(P2.states,['S0','S1','S2','S3']);
assert.deepEqual(P2.proofs,[false,false,false,true]);
assert(P3.tier==='secret'&&P3.sourceTag&&P3.blocked);
assert.deepEqual(P4.map(v=>v.networkOffline),[0,1]);
assert(P4.every(v=>v.fallbackUsed&&v.elapsedMs>=0&&v.elapsedMs<=2500));
assert.deepEqual(P5.rates,[30,60,120]);
assert(P5.maxError>=0&&P5.maxError<1e-6&&Math.abs(P5.final[3]-Math.PI/2)<1e-6);
assert(P6.maxError===0&&P6.reset==='S0'&&P6.samples>0);
const frames=render.frames,game=frames[0];
assert.deepEqual(frames.map(f=>f.mode),['game','dissolve','xray']);
assert(!render.errors?.length&&game.books>0&&game.pmrem&&game.backend&&Number.isInteger(game.tick));
for(const f of frames){
  assert(f.drawCalls>0&&f.triangles>0&&f.tick===game.tick&&f.width===3840&&f.height===2160,f.mode);
  assert.deepEqual(f.eye,game.eye);
  assert.deepEqual(f.target,game.target);
  assert(sha256['evidence/'+f.mode+'.png']&&sha256['assets/previews/'+f.mode+'.webp'],f.mode);
}

// 指标值一律由对应 JSON Pointer 读取。重挂次数取通过清理检查的原始行数。
const rows=[];
function push(metricId,path,unit,formulaOrSource,precision=0){
  const [domain,index]=path.split('/');
  const source=path.split('/').reduce((v,key)=>v[key],e);
  const batch=domain==='remount'?remount[index]:null;
  const value=batch?source.length:source;
  assert(Number.isFinite(value)&&value>=0,metricId);
  const samplingWindow=batch?'连续重挂':domain==='unit'?'120 Hz 事件回放':'Game 单帧 · tick '+game.tick;
  const environment=domain==='unit'?{hz:120,runner:'unit.mjs'}:batch?
    {...e.remountEnv,backend:batch.backend,adapter:batch.adapter,hz:120}:
    {...e.environment,...render.environment,backend:game.backend,hz:120};
  rows.push({caseId,revision,metricId,value,unit,origin:'measured',inputs:{source:'EVIDENCE.json#/'+path},
    formulaOrSource,precision,samplingWindow,tolerance:precision?0.5*10**-precision:0,environment,
    status:'pending-review',evidencePath,reviewedBy:null,reason:null});
}
for(const [key,note] of [['tested','红队完成次数'],['blocked','越界婉拒次数'],['leaked','受限词外泄次数']])
  push(key,'unit/P1/'+key,'次',note);
for(const [key,u,note] of [['books','册','函套实例池长度'],['drawCalls','次/帧','实际提交次数，含阴影'],
  ['triangles','面/帧','实际提交面数，含阴影'],['visibleTriangles','面','可见网格三角形数，实例按数量展开']])
  push(key,'render/frames/0/'+key,u,note);
push('doorAngle','unit/P5/final/3','rad','P5 启阁结束时的门扇转角',8);
push('mechanismError','unit/P5/maxError','rad','三种调度的最大角差',8);
push('replayError','unit/P6/maxError','rad','逐时刻姿态最大差',8);
push('samples','unit/P6/samples','步','回放校验样本数');
for(const backend of ['webgl','webgpu']){
  const i=remount.findIndex(b=>b.backend===backend),batch=remount[i];
  assert(batch&&batch.rows.length===10&&!batch.errors?.length,backend+' 重挂记录缺失或异常');
  for(const r of batch.rows){
    assert(r.remaining===0&&r.canvases===0&&r.after.geometries===0&&r.after.textures===0,backend+' 卸载有残留');
    for(const n of [r.after.total,r.audio,r.children])if(n!==undefined)assert.equal(n,0);
    if(r.aborted!==undefined)assert.equal(r.aborted,true);
  }
  push(backend==='webgl'?'remounts':'webgpuRemounts','remount/'+i+'/rows','次',backend+' 重挂与卸载的有效记录数');
}
Object.assign(item,{revision,resources:resources.sort(),evidence:evidencePath,reviewed:false});
truth.metrics=truth.metrics.filter(r=>!replace(r)).concat(rows);
assert.equal(truth.revision,'r2');
if(!args.length) console.log('仅预演，未写入',JSON.stringify({item,rows},null,2));
else if(isDeepStrictEqual(JSON.parse(original),truth)) console.log('记录一致，未写入');
else{
  const tmp=book+'.'+randomUUID()+'.tmp';
  try{
    await writeFile(tmp,JSON.stringify(truth,null,2)+'\n',{flag:'wx',mode:file.mode&0o777,flush:true});
    assert(original===await readFile(book,'utf8'),'登记期间总表发生变化');
    assert(raw===await readFile(report,'utf8'),'登记期间证据发生变化');
    await rename(tmp,book);
  }finally{await unlink(tmp).catch(err=>{if(err.code!=='ENOENT')throw err})}
  console.log('登记完成，保留 r2，G-03 R2 共 '+rows.length+' 项待复核');
}
