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
const caseId='M-04',revision='R1',prefix='works/M-04/',evidencePath=prefix+'EVIDENCE.json';
const own=r=>r.caseId===caseId,list=truth.cases.filter(own);
assert.equal(list.length,1,'须存在唯一 M-04 条目');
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
for(const key of ['live.html','SKILL.md','KNOBS.json','CREDITS.md','explainer.html','src/main.js','src/ergo.js',
 'src/score.js','src/art.js','src/music.js','src/visitor.js','src/stage.js','src/panels.js','src/workbench.css',
 'assets/gallery.glb','assets/visitor_rig.glb','examples/replay.json','ergo-test.mjs','unit.mjs','verify.mjs','register.mjs'])
  assert(sha256[key],'缺少摘要 '+key);
for(const [name,digest] of Object.entries(sha256)){
  assert(!/[\\:#?%\x00-\x1f]/.test(name)&&name.split('/').every(v=>v&&!v.startsWith('.')),name);
  const p=await realpath(resolve(local,name));
  assert(p.startsWith(local+sep),name);
  assert.equal(createHash('sha256').update(await readFile(p)).digest('hex'),digest,name+' 与证据不符');
  if(!name.startsWith('evidence/')&&name!=='live.html'&&name!=='EVIDENCE.json')resources.push(prefix+name);
}

const {P1,P2,P3,P4,P5,P6}=unit;
const angleError=Math.max(Math.abs(P1.horizontal-55.30),Math.abs(P1.center-5.44),
  Math.abs(P1.top-19.05),Math.abs(P1.nearTop-38.85));
assert(angleError<.05&&Math.abs(angleError-P1.maxError)<1e-9&&!P1.warning&&P1.nearWarning);
assert(P2.baseCE<40&&P2.stressCE>100&&P2.baseRisk==='green'&&P2.stressRisk==='red');
assert(P2.maxTorqueError>=0&&P2.maxTorqueError<1e-6&&P2.anglePairs>0&&P2.timePairs>0);
assert.deepEqual(P3.zones,['亲密','个人','社交','公共']);
assert(P3.tests>=P3.zones.length);
const assets={gallery:sha256['assets/gallery.glb'],visitor:sha256['assets/visitor_rig.glb']};
assert.equal(P4.assetHash,createHash('sha256').update(JSON.stringify(assets)).digest('hex'));
assert(P4.shared===true&&P4.windows===12&&/^[0-9a-f]{64}$/.test(P4.stateHash));
assert.deepEqual(P5.rates,[30,60,120]);
assert(P5.maxError>=0&&P5.maxError<1e-6&&P5.samples>0&&P5.ticks>0);
assert(P6.maxError===0&&P6.events>0&&P6.ticks>0&&P6.gbFields===7&&/^[0-9a-f]{64}$/.test(P6.cueHash));
const frames=render.frames,game=frames[0];
assert.deepEqual(frames.map(f=>f.mode),['game','dissolve','xray']);
assert(!render.errors?.length&&game.visibleTriangles>0&&game.pmrem&&game.backend&&Number.isInteger(game.tick));
assert(game.arm===28&&Math.abs(game.ce-P2.baseCE)<1e-6);
for(const f of frames){
  assert(f.drawCalls>0&&f.triangles>0&&f.tick===game.tick&&f.width===3840&&f.height===2160,f.mode);
  assert.equal(f.backend,game.backend);
  assert.equal(f.hash,game.hash);
  assert.deepEqual(f.angles,game.angles);
  assert.deepEqual(f.eye,game.eye);
  assert.deepEqual(f.target,game.target);
  const image='evidence/'+f.mode+'.png';
  assert(sha256[image]&&sha256[image]===f.sha256,f.mode);
  assert.equal(sha256['assets/previews/'+f.mode+'.webp'],f.previewSha256);
  const bytes=await readFile(resolve(local,image));
  assert(bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))&&
    bytes.readUInt32BE(16)===f.width&&bytes.readUInt32BE(20)===f.height,'原图尺寸不符 '+f.mode);
}

// 指标值一律由对应 JSON Pointer 读取。重挂次数取通过清理检查的原始行数。
const rows=[];
const windows={P1:'眼高 1.60 m，视距 4.20 m 与 1.80 m',P2:'抬臂 0–120°，交互 0–300 s',
 P3:'距离样本及边界',P4:'四幕间三次转场',P5:'30 / 60 / 120 Hz 调度',P6:'120 Hz 事件回放'};
function push(metricId,path,unit,formulaOrSource,precision=0){
  const [domain,index]=path.split('/');
  const source=path.split('/').reduce((v,key)=>v[key],e);
  const batch=domain==='remount'?remount[index]:null;
  const value=batch?source.length:source;
  assert(Number.isFinite(value)&&value>=0,metricId);
  const samplingWindow=batch?'连续重挂':domain==='unit'?windows[index]:'Game 单帧 · tick '+game.tick;
  const environment=domain==='unit'?{hz:120,runner:'unit.mjs'}:batch?
    {...e.remountEnv,backend:batch.backend,hz:120,...(batch.adapter?{adapter:batch.adapter}:{})}:
    {...e.environment,...render.environment,backend:game.backend,hz:120};
  const origin=domain!=='unit'?'measured':index==='P2'||index==='P5'||index==='P6'?'simulated':'derived';
  rows.push({caseId,revision,metricId,value,unit,origin,inputs:{source:'EVIDENCE.json#/'+path},
    formulaOrSource,precision,samplingWindow,tolerance:precision?0.5*10**-precision:0,environment,
    status:'pending-review',evidencePath,reviewedBy:null,reason:null});
}
push('horizontal','unit/P1/horizontal','°','基准水平视角，二倍 arctan(半幕宽 / 视距)',2);
push('center','unit/P1/center','°','基准幕心仰角，arctan((幕心高 − 眼高) / 视距)',2);
push('top','unit/P1/top','°','基准幕顶仰角，arctan((幕顶高 − 眼高) / 视距)',2);
push('nearTop','unit/P1/nearTop','°','1.80 m 近站时的幕顶仰角',2);
push('baseCE','unit/P2/baseCE','%','28° 往返抬臂 45 s 的模型耐力消耗',3);
push('stressCE','unit/P2/stressCE','%','85° 往返抬臂 180 s 的模型耐力消耗',3);
push('torqueError','unit/P2/maxTorqueError','N·m','平均力矩解析式与中点求积的最大偏差',9);
push('hallTests','unit/P3/tests','项','霍尔距离分区核验样本数');
push('trackWindows','unit/P4/windows','个','四轨转场时段数');
push('motionError','unit/P5/maxError','差值','不同刷新率下同一逻辑时刻的最大误差',8);
push('replayError','unit/P6/maxError','差值','事件流回放最大误差',8);
push('replaySamples','unit/P6/ticks','步','逐步核对的逻辑状态数');
push('gbFields','unit/P6/gbFields','项','展映清单 AIGC 对象字段数，仅作结构自检');
for(const [key,u,note] of [['drawCalls','次/帧','作品态渲染器提交次数'],
  ['triangles','面/帧','作品态渲染器提交面数'],['visibleTriangles','面','可见面数，实例按实际数量展开']])
  push(key,'render/frames/0/'+key,u,note);
for(const backend of ['webgl','webgpu']){
  const i=remount.findIndex(b=>b.backend===backend),batch=remount[i];
  assert(batch&&batch.rows.length===10&&!batch.errors?.length,backend+' 重挂记录缺失或异常');
  for(const [index,r] of batch.rows.entries()){
    assert(r.cycle===index+1&&r.backend===backend&&r.drawCalls>0&&r.before.geometries>0&&r.before.textures>0);
    assert(r.remaining===0&&r.canvases===0&&r.after.geometries===0&&r.after.textures===0,backend+' 卸载有残留');
    for(const n of [r.after.total,r.audio,r.children])if(n!==undefined)assert.equal(n,0);
    if(r.aborted!==undefined)assert.equal(r.aborted,true);
  }
  push(backend==='webgl'?'remounts':'webgpuRemounts','remount/'+i+'/rows','次',backend+' 重挂与卸载的有效记录数');
}
Object.assign(item,{revision,title:'清水美术馆 · 安藤风狭缝光与具身工效舱',focus:'四轨步进叙事、视距与抬臂工效仿真、同源展映和标识核验',resources:resources.sort(),evidence:evidencePath,reviewed:false});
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
  console.log('登记完成，保留 r2，M-04 R1 共 '+rows.length+' 项待复核');
}
