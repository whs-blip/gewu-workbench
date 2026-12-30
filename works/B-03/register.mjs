// Explicit editorial step. The live work never writes to the shared project.
import {readFile,writeFile,readdir,stat} from 'node:fs/promises';
import assert from 'node:assert/strict';
const here=new URL('./',import.meta.url),path=new URL('../../book_truth.json',here);
const get=async p=>JSON.parse(await readFile(p,'utf8'));
const truth=await get(path),item=truth.cases.find(c=>c.caseId==='B-03');
assert(item?.entry==='works/B-03/live.html','总工程缺少 B-03 入口');
assert(!item.reviewed&&(!item.revision||item.revision==='R1'),'目标已复核或含另一版登记，请手工合并');
const evidence=await get(new URL('EVIDENCE.json',here));
assert(evidence.caseId===item.caseId&&evidence.revision==='R1');
const resources=[];
for(const pathName of await readdir(here,{recursive:true})){
 const name=pathName.replaceAll('\\','/');
 if(!(await stat(new URL(name,here))).isFile())continue;
 if(name==='live.html'||name.startsWith('evidence/')||name.includes('__pycache__')||name.startsWith('.'))continue;
 resources.push('works/B-03/'+name)
}
const evidencePath='works/B-03/EVIDENCE.json',revision='R1',caseId='B-03';
Object.assign(item,{title:'寒江涡雪 · 流体与孤舟调音台',focus:'涡街脱落、定步调度与数值越界回退',revision,resources:[...new Set([...item.resources,...resources])].sort(),evidence:evidencePath,reviewed:false});
const {initial,P3,h}=evidence.numeric;
const metrics=[
 ['Re',initial.Re,'1',1,{D:initial.flowD,U:1.6,nu:.004},'来流速度 × 等效直径 ÷ 运动黏度',null],
 ['frequency',P3.frequency,'Hz',4,{x:46,y:32},'有效上穿间隔数 ÷ 上穿总时长',initial.tick*h],
 ['St',P3.St,'1',4,{D:initial.flowD,U:1.6},'脱落频率 × 等效直径 ÷ 来流速度',initial.tick*h],
 ['CFL',initial.CFL,'1',3,{dx:.05,h},'局部双向绝对速度和的峰值 × 步长 ÷ 格距',initial.tick*h]
];
for(const [metricId,value,unit,precision,inputs,formulaOrSource,seconds] of metrics){
 const row={caseId,metricId,revision,value,unit,precision,inputs,formulaOrSource,
   origin:seconds?'simulated':'derived',samplingWindow:seconds?(metricId==='CFL'?'t = '+seconds+' s':(P3.crossings[0]*h).toFixed(5)+'–'+(P3.crossings.at(-1)*h).toFixed(5)+' s'):null,
   environment:seconds?{solver:'src/fluid.js',hz:1/h}:null,
   tolerance:.5*10**(-precision),status:seconds?'pending-review':'reference',evidencePath,reviewedBy:null,reason:null};
 const prior=truth.metrics.find(m=>m.caseId===caseId&&m.metricId===metricId&&m.revision===revision);
 if(prior)assert.deepEqual(prior,row,'同版数值条目已有不同记录 '+metricId);
 else truth.metrics.push(row)
}
if(process.argv.includes('--apply')){
 await writeFile(path,JSON.stringify(truth,null,2)+'\n');
 console.log('已写入 B-03。请独立复核差异并从项目根目录更新发布清单。')
}else console.log('预演，本次不写盘。',JSON.stringify(item,null,2),metrics)
