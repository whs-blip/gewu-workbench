// Run without flags to inspect the B-04 replacement. Only --apply updates the book.
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {readFile,writeFile,rename,unlink,realpath,lstat} from 'node:fs/promises';
import {join,dirname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {isDeepStrictEqual} from 'node:util';

const caseId='B-04',revision='R2',prefix='works/B-04/',evidencePath=prefix+'EVIDENCE.json';
const here=await realpath(dirname(fileURLToPath(import.meta.url)));
const book=join(here,'../../book_truth.json'),info=await lstat(book);
assert(info.isFile(),'真相源必须是普通文件');
const original=await readFile(book,'utf8'),truth=JSON.parse(original);
const own=m=>m.caseId===caseId;
const current=truth.cases.filter(own);
assert.equal(current.length,1,'总工程须有唯一 B-04 条目');
const [item]=current,previous=item.revision;
assert.equal(item.entry,prefix+'live.html','章节入口异常');
assert([null,'R1',revision].includes(previous),'不自动降级其他版本');

const evidence=JSON.parse(await readFile(join(here,'EVIDENCE.json'),'utf8'));
assert(evidence.caseId===caseId&&evidence.revision===revision,'证据的章节或版次不符');
const {manifest,numeric,shots}=evidence;
for(const file of ['live.html','src/main.js','explainer.html','KNOBS.json','SKILL.md','CREDITS.md','verify.mjs','register.mjs']){
 assert(manifest?.[file],'证据清单缺少 '+file)
}
// Begin from R2's checked list. Never import an unlisted file left by the previous edition.
const resources=[evidencePath];
for(const [name,record] of Object.entries(manifest)){
 assert(!/[\\:#?%\x00-\x1f]/.test(name)&&name.split('/').every(dir=>dir&&!dir.startsWith('.')),'无效相对路径 '+name);
 const path=await realpath(join(here,name));
 assert(path.startsWith(here+sep),'超出章节目录 '+name);
 const data=await readFile(path);
 assert.equal(data.length,record.bytes,'文件长度改变 '+name);
 assert.equal(createHash('sha256').update(data).digest('hex'),record.sha256,'文件摘要改变 '+name);
 if(name!=='live.html'&&name!=='EVIDENCE.json'&&!name.startsWith('evidence/'))resources.push(prefix+name)
}

const shot=shots?.game,s=shot?.stats;
const integer=n=>Number.isSafeInteger(n)&&n>=0;
assert(s&&integer(shot.tick)&&shot.backend,'请先完成实机试片验真');
for(const key of ['tiles','bricks','stems','leaves','instances','masters','calls','tri','paths']){
 assert(integer(s[key])&&s[key]>0,'计数异常 '+key)
}
assert.equal(s.instances,s.tiles+s.bricks+s.stems+s.leaves,'合批实例总数不符');
assert(Number.isFinite(s.sunElevation)&&s.sunElevation>=15&&s.sunElevation<=68,'太阳高度角异常');
for(let i=1;i<=6;i++)assert(numeric?.['P'+i]!=null,'缺少 P'+i+' 证据');
const {P2,P4,P5}=numeric;
assert(integer(P2.geometries)&&P2.geometries>=3000&&P2.geometries===P2.materials&&
       integer(P2.bytes)&&P2.bytes>0&&P2.remaining===0,'构件资源回收异常');
assert(Array.isArray(P4)&&P4.length===12&&P4.every(n=>integer(n)&&n>1)&&P4.includes(s.paths),'漏窗轮廓计数异常');
assert(P5.total===7&&P5.caught===P5.total&&P5.falsePositives===0,'脱敏反例未通过');

const rows=[];
function metric(metricId,key,unit,formulaOrSource,origin='measured',probe=null,precision=0){
 const value=(probe?numeric[probe]:s)[key];
 const inputs={source:'EVIDENCE.json#/'+(probe?'numeric/'+probe:'shots/game/stats')+'/'+key};
 rows.push({caseId,metricId,revision,value,unit,origin,inputs,formulaOrSource,precision,
  samplingWindow:probe?probe+' · 随章反例试验':'Game 单帧 · tick '+shot.tick,
  tolerance:precision?.5*10**(-precision):0,
  environment:probe?{test:'unit.mjs',probe}:{backend:shot.backend,asset:shot.source,hz:120},
  status:'pending-review',evidencePath,reviewedBy:null,reason:null})
}
metric('tileCount','tiles','片','筒瓦、板瓦与瓦当实例之和');
metric('brickRafterCount','bricks','件','墙砖与椽木实例之和');
metric('bambooStemCount','stems','件','竹竿和细枝实例之和');
metric('leafCount','leaves','片','竹叶实例池当前使用数量');
metric('instanceCount','instances','件','当前构件池中各类实例总数');
metric('masterCount','masters','类','构件母体批次数');
metric('drawCalls','calls','次/帧','renderer.info 记录的本帧提交总数');
metric('renderedTriangles','tri','三角形/帧','renderer.info 记录的本帧绘制三角形总数');
metric('sunElevation','sunElevation','°','本帧平行光的高度角参数','design',null,2);
metric('windowPaths','paths','条','当前选中漏窗的外框与内孔闭合路径数','derived');
metric('releasedGeometry','geometries','件','独立几何体销毁事件计数','measured','P2');
metric('releasedMaterials','materials','件','独立材质销毁事件计数','measured','P2');
metric('releasedBufferBytes','bytes','B','释放的属性数组与索引字节之和，估算值不含驱动开销','derived','P2');
metric('remaining','remaining','件','清理后散装组的剩余子节点数','measured','P2');
metric('redacted','caught','项','本章凭据反例中完整拦截的样本数','measured','P5');
metric('falsePositives','falsePositives','项','本章合规对照样本被误拦截的数量','measured','P5');

const removed=truth.metrics.filter(m=>own(m)&&m.revision==='R1');
const replaced=truth.metrics.filter(m=>own(m)&&m.revision===revision);
if(previous===revision&&item.reviewed||replaced.some(m=>m.reviewedBy!=null)){
 throw Error('当前 R2 已有人工作出的审阅记录，请复核后合并')
}
Object.assign(item,{title:'百窗复廊 · 建筑构件实例化与跨工具审校工坊',
 focus:'建筑构件实例化、漏窗矢量桥接与跨工具审校',revision,
 resources:resources.sort(),evidence:evidencePath,reviewed:false});
truth.metrics=truth.metrics.filter(m=>!own(m)||!['R1',revision].includes(m.revision)).concat(rows);
if(!process.argv.includes('--apply')){
 console.log('登记预演，未写入。',JSON.stringify({previous,removed:removed.map(m=>m.metricId),item,rows},null,2))
}else if(isDeepStrictEqual(JSON.parse(original),truth)){
 console.log('B-04 R2 已登记且与本次证据一致，未写入。')
}else{
 const temp=book+'.'+randomUUID()+'.tmp';
 try{
   await writeFile(temp,JSON.stringify(truth,null,2)+'\n',{flag:'wx',mode:info.mode&0o777,flush:true});
   assert.equal(await readFile(book,'utf8'),original,'真相源已被其他操作更新，请重新预演');
   await rename(temp,book)
 }finally{
   await unlink(temp).catch(e=>{if(e.code!=='ENOENT')throw e})
 }
 console.log('B-04 已登记 R2，移除 '+removed.length+' 条 R1 指标，写入 '+rows.length+' 条待复核记录。请检查差异后刷新门户清单。')
}
