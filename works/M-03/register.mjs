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
const caseId='M-03',revision='R1',prefix='works/M-03/',evidencePath=prefix+'EVIDENCE.json';
const own=r=>r.caseId===caseId,list=truth.cases.filter(own);
assert.equal(list.length,1,'须存在唯一 M-03 条目');
const item=list[0];
assert.equal(item.entry,prefix+'live.html');
assert([null,revision].includes(item.revision)&&!item.reviewed,'已审条目或其他版次请人工对照');
const replace=r=>own(r)&&r.revision===revision;
assert(truth.metrics.filter(replace).every(r=>!r.reviewedBy&&r.status==='pending-review'),'已审指标请人工对照');

// 只信任案例内的实际文件。沿用门户口径，入口和出版原图不重复计作运行资源。
const report=resolve(local,'EVIDENCE.json');
assert((await lstat(report)).isFile());
const raw=await readFile(report,'utf8'),e=JSON.parse(raw);
assert.equal(e.caseId,caseId);
assert.equal(e.revision,revision);
const {sha256,unit,render,remount}=e,resources=[evidencePath];
for(const key of ['live.html','SKILL.md','KNOBS.json','CREDITS.md','explainer.html','src/ledger.js','src/charts.js',
 'src/charts.css','src/nightingale-1858.json','src/music.js','src/simulation.js','ledger-test.mjs','unit.mjs','verify.mjs','register.mjs'])
  assert(sha256[key],'缺少摘要 '+key);
for(const [name,digest] of Object.entries(sha256)){
  assert(!/[\\:#?%\x00-\x1f]/.test(name)&&name.split('/').every(v=>v&&!v.startsWith('.')),name);
  const p=await realpath(resolve(local,name));
  assert(p.startsWith(local+sep),name);
  assert.equal(createHash('sha256').update(await readFile(p)).digest('hex'),digest,name+' 与证据不符');
  if(!name.startsWith('evidence/')&&name!=='live.html')resources.push(prefix+name);
}

const {P1,P2,P3,P4,P5,P6}=unit;
const catalog=JSON.parse(await readFile(resolve(local,'src/nightingale-1858.json'),'utf8'));
assert(P1.months===24&&P1.frozen&&P1.maxError>=0&&P1.maxError<1e-9);
assert(P2.pairs===P1.months*(P1.months-1)/2&&P2.maxError>=0&&P2.maxError<1e-9);
assert(Math.abs(P2.areaLF-1)<1e-9&&P2.linearLF>1);
assert(P3.zeroLF===1&&P3.cutLF>1&&P3.visualRatio>P3.ratio&&P3.alarm);
assert(P4.vectors===2&&P4.tampered&&P4.restored&&P4.byteChecks===Buffer.byteLength(JSON.stringify(catalog)));
assert.equal(P4.hash,createHash('sha256').update(JSON.stringify(catalog)).digest('hex'));
assert.deepEqual(P5.rates,[30,60,120]);
assert(P5.maxError>=0&&P5.maxError<1e-9&&P5.months===24&&P5.transitionSamples>0);
assert(P6.maxError===0&&P6.events>0&&P6.ticks>0&&P6.oldNotes===0);
const frames=render.frames,game=frames[0];
assert.deepEqual(frames.map(f=>f.mode),['game','dissolve','xray']);
assert(!render.errors?.length&&game.visibleTriangles>0&&game.pmrem&&game.backend&&Number.isInteger(game.tick));
for(const f of frames){
  assert(f.drawCalls>0&&f.triangles>0&&f.tick===game.tick&&f.width===3840&&f.height===2160,f.mode);
  assert.equal(f.backend,game.backend);
  assert.deepEqual(f.eye,game.eye);
  assert.deepEqual(f.target,game.target);
  const image='evidence/'+f.mode+'.png';
  assert(sha256[image],f.mode);
  const bytes=await readFile(resolve(local,image));
  assert(bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))&&
    bytes.readUInt32BE(16)===f.width&&bytes.readUInt32BE(20)===f.height,'原图尺寸不符 '+f.mode);
}

// 指标值一律由对应 JSON Pointer 读取。重挂次数取通过清理检查的原始行数。
const rows=[];
function push(metricId,path,unit,formulaOrSource,precision=0){
  const [domain,index]=path.split('/');
  const source=path.split('/').reduce((v,key)=>v[key],e);
  const batch=domain==='remount'?remount[index]:null;
  const value=batch?source.length:source;
  assert(Number.isFinite(value)&&value>=0,metricId);
  const samplingWindow=batch?'连续重挂':domain==='unit'?(index==='P5'||index==='P6'?'120 Hz 事件回放':'1854-04 至 1856-03'):'Game 单帧 · tick '+game.tick;
  const environment=domain==='unit'?{hz:120,runner:'unit.mjs'}:batch?
    {...e.remountEnv,backend:batch.backend,hz:120,...(batch.adapter?{adapter:batch.adapter}:{})}:
    {...e.environment,...render.environment,backend:game.backend,hz:120};
  rows.push({caseId,revision,metricId,value,unit,origin:'measured',inputs:{source:'EVIDENCE.json#/'+path},
    formulaOrSource,precision,samplingWindow,tolerance:precision?0.5*10**-precision:0,environment,
    status:'pending-review',evidencePath,reviewedBy:null,reason:null});
}
push('months','unit/P1/months','月','逐月核对日期及年化率的有效月数');
push('firstSum','unit/P1/firstSum','月率之和','1854-04 至 1855-03 的病亡年化千分率之和',1);
push('secondSum','unit/P1/secondSum','月率之和','1855-04 至 1856-03 的病亡年化千分率之和',1);
push('dropPct','unit/P1/dropPct','%','100 ×（首期月率和 − 次期月率和）÷ 首期月率和',5);
push('comparedPairs','unit/P2/pairs','对','按日期配对逐一检查等角扇区的面积比及相对变化');
push('areaLF','unit/P2/areaLF','比值','1854-12 至峰值月，平方根半径的扇区面积相对变化除以数据相对变化',6);
push('linearLF','unit/P2/linearLF','比值','同一对月份在线性半径下的谎言因子',6);
push('cutLF','unit/P3/cutLF','比值','截去比较月较小年化率的 65% 后，柱长相对变化除以数据相对变化',6);
push('byteChecks','unit/P4/byteChecks','处','规范 JSON 字节流逐位置单字节改动拦截数');
push('motionError','unit/P5/maxError','差值','不同刷新率下同一逻辑时刻的最大误差',8);
push('replayError','unit/P6/maxError','差值','事件流回放最大误差',8);
push('replaySamples','unit/P6/ticks','步','逐步核对的逻辑状态数');
for(const [key,u,note] of [['drawCalls','次/帧','作品态渲染器提交次数'],
  ['triangles','面/帧','作品态渲染器提交面数'],['visibleTriangles','面','可见面数，实例按实际数量展开']])
  push(key,'render/frames/0/'+key,u,note);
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
Object.assign(item,{revision,title:'玫瑰与手术刀 · 红砖营房×光学亚克力玫瑰仪',focus:'南丁格尔月度记录、等角扇区面积、谎言因子与数据可听化',resources:resources.sort(),evidence:evidencePath,reviewed:false});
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
  console.log('登记完成，保留 r2，M-03 R1 共 '+rows.length+' 项待复核');
}
