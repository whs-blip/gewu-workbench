// 默认只预演。证据由 verify.mjs 生成，登记不等于人工复核通过。
import {readFile,writeFile,readdir,stat} from 'node:fs/promises';
import assert from 'node:assert/strict';

const here=new URL('./',import.meta.url),book=new URL('../../book_truth.json',here);
const read=async url=>JSON.parse(await readFile(url,'utf8'));
const caseId='G-01',revision='R1',prefix='works/G-01/',evidencePath=prefix+'EVIDENCE.json';
const truth=await read(book),item=truth.cases.find(c=>c.caseId===caseId);
assert.equal(item?.entry,prefix+'live.html','总工程缺少 G-01 入口');
assert(!item.reviewed&&(!item.revision||item.revision===revision),'目标已复核或含另一版登记，请手工合并');
const evidence=await read(new URL('EVIDENCE.json',here));
assert(evidence.caseId===caseId&&evidence.revision===revision,'证据的章节或版本不符');
const shot=evidence.shots?.game,stats=shot?.stats;
assert(stats,'请先运行完整验真，缺少 Game 试片统计');
for(const key of ['calls','tri'])assert(Number.isSafeInteger(stats[key])&&stats[key]>0,'无效的计数 '+key);
for(const key of ['elapsed','left','theta','omega','gate','gear'])assert(Number.isFinite(stats[key]),'无效的模拟量 '+key);
assert(stats.gate>=0&&stats.gate<=1&&stats.left>=0&&stats.elapsed>=0,'状态超出边界');
assert.equal(stats.law,1,'登记应使用断桥实景');
assert.equal(evidence.numeric?.P6?.identical,true,'回放一致性尚未通过');
const resources=new Set(item.resources);
for(const entry of await readdir(here,{recursive:true})){
 const name=entry.replaceAll('\\','/');
 if(name==='live.html'||/^(?:evidence|node_modules)\//.test(name)||/(?:^|\/)(?:\.|__pycache__|Thumbs\.db)/.test(name))continue;
 if((await stat(new URL(name,here))).isFile())resources.add(prefix+name);
}
Object.assign(item,{
 title:'日晷石苑 · 晴昼五律机关台',focus:'统一操控、五种游戏机制与二阶风灯动力学',
 revision,resources:[...resources].sort(),evidence:evidencePath,reviewed:false
});

const tick=shot.tick??stats.tick;
const samplingWindow=Number.isInteger(tick)?'Game 单帧 · tick '+tick:'Game 试片单帧';
const fields=[
 ['edgeTime','elapsed','ms',3,'以桥面交点的子步比例重建离崖时间'],
 ['coyoteLeft','left','ms',3,'宽容窗减已离崖时长，截取非负部分'],
 ['lanternTheta','theta','rad',6,'当前固定步的二阶风灯摆角'],
 ['lanternOmega','omega','rad/s',6,'当前固定步的二阶风灯角速度'],
 ['gateTravel','gate','1',6,'实际开启高度除以 3 m 全行程'],
 ['gearPhase','gear','rad',6,'输入齿轮转过的累计角度'],
 ['drawCalls','calls','次/帧',0,'引擎记录的 Game 单帧绘制调用总数'],
 ['renderedTriangles','tri','三角形/帧',0,'引擎记录的 Game 单帧三角形总数']
];
const rows=fields.map(([metricId,key,unit,precision,formulaOrSource])=>{
 const draw=key==='calls'||key==='tri';
 return {caseId,metricId,revision,value:stats[key],unit,precision,
  origin:draw?'measured':'simulated',inputs:{source:'EVIDENCE.json#/shots/game/stats/'+key},
  formulaOrSource,samplingWindow,tolerance:precision?0.5*10**(-precision):0,
  environment:draw?{counter:'renderer.info',backend:shot.backend??stats.backend??evidence.backend??null}:{solver:'src/mechanics.js',hz:120},
  status:'pending-review',evidencePath,reviewedBy:null,reason:null};
});
const extra=[
 ['jumpUp','P2','upMs','ms',4,'竖向速度从起跳值衰减到零'],
 ['jumpDown','P2','downMs','ms',4,'从顶点到再次接触同高平台'],
 ['reflectionAngleError','P3','maxError','rad',12,'三镜入射角与反射角之差绝对值的最大值'],
 ['guardBlocked','P4','clipped','条',0,'两组 32 条视线在指定石柱上的截断数'],
 ['springOvershoot','P5','under','1',6,'阻尼比 0.38 时单位阶跃的峰值超调比例']
];
for(const [metricId,key,name,unit,precision,formulaOrSource] of extra){
 const value=evidence.numeric[key][name];
 assert(Number.isFinite(value),'探针未运行 '+key);
 rows.push({caseId,metricId,revision,value,unit,precision,origin:'simulated',
  inputs:{source:'EVIDENCE.json#/numeric/'+key+'/'+name},formulaOrSource,samplingWindow:key+' · 边界试验',
  tolerance:precision?0.5*10**(-precision):0,environment:{solver:'src/probes.js',hz:120},
  status:'pending-review',evidencePath,reviewedBy:null,reason:null})
}
for(const row of rows){
 const prior=truth.metrics.find(m=>m.caseId===caseId&&m.metricId===row.metricId&&m.revision===revision);
 if(prior)assert.deepEqual(prior,row,'同版数值条目已有不同记录 '+row.metricId);
 else truth.metrics.push(row);
}
if(process.argv.includes('--apply')){
 await writeFile(book,JSON.stringify(truth,null,2)+'\n');
 console.log('已登记 G-01，数值待人工复核。请检查差异后从总工程根目录更新发布清单。');
}else console.log('登记预演，未写盘。',JSON.stringify({item,rows},null,2));
