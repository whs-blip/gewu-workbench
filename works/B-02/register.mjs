// Explicit editorial step. The live work never writes to the shared project.
import {readFile,writeFile,readdir,stat} from 'node:fs/promises';
import assert from 'node:assert/strict';
const here=new URL('./',import.meta.url),path=new URL('../../book_truth.json',here);
const get=async p=>JSON.parse(await readFile(p,'utf8'));
const truth=await get(path),item=truth.cases.find(c=>c.caseId==='B-02');
assert(item?.entry==='works/B-02/live.html','总工程缺少 B-02 入口');
assert(!item.reviewed&&(!item.revision||item.revision==='R1'),'目标已复核或含另一版登记，请手工合并');
const evidence=await get(new URL('EVIDENCE.json',here));
assert(evidence.caseId===item.caseId&&evidence.revision==='R1');
const resources=[];
for(const pathName of await readdir(here,{recursive:true})){
 const name=pathName.replaceAll('\\','/');
 if(!(await stat(new URL(name,here))).isFile())continue;
 if(name==='live.html'||name.startsWith('evidence/')||name.includes('__pycache__')||name.startsWith('.'))continue;
 resources.push('works/B-02/'+name)
}
const evidencePath='works/B-02/EVIDENCE.json',revision='R1',caseId='B-02';
Object.assign(item,{title:'海绵城市',focus:'暴雨五层剖面、水量守恒与对象池压力',revision,resources:[...new Set([...item.resources,...resources])].sort(),evidence:evidencePath,reviewed:false});
const hydro=evidence.spec.hydro;
const metrics=[
 ['catchment',hydro.area,'m²',2,{width:12.6,length:12.2},'宽 × 深',null],
 ['qFull',hydro.fullFlowLps,'L/s',4,{D:.15,n:.013,S:.0015},'曼宁满管均匀流',null],
 ['rain15',hydro.rain15m3,'m³',3,{rain:200},'逐步累计入流',900],
 ['low15',hydro.depthMm.low15,'mm',4,{rain:200,permeability:.05},'地表体积 ÷ 集水面积 × 1000',900],
 ['high15',hydro.depthMm.high15,'mm',4,{rain:200,permeability:.95},'地表体积 ÷ 集水面积 × 1000',900],
 ['high30',hydro.depthMm.high30,'mm',4,{rain:200,permeability:.95},'地表体积 ÷ 集水面积 × 1000',1800]
];
for(const [metricId,value,unit,precision,inputs,formulaOrSource,seconds] of metrics){
 const row={caseId,metricId,revision,value,unit,precision,inputs,formulaOrSource,
   origin:seconds?'simulated':'derived',samplingWindow:seconds?'0–'+seconds+' s':null,
   environment:seconds?{solver:'src/hydro.js',hz:hydro.hz}:null,
   tolerance:.5*10**(-precision),status:seconds?'pending-review':'reference',evidencePath,reviewedBy:null,reason:null};
 const prior=truth.metrics.find(m=>m.caseId===caseId&&m.metricId===metricId&&m.revision===revision);
 if(prior)assert.deepEqual(prior,row,'同版数值条目已有不同记录 '+metricId);
 else truth.metrics.push(row)
}
if(process.argv.includes('--apply')){
 await writeFile(path,JSON.stringify(truth,null,2)+'\n');
 console.log('已写入 B-02。请独立复核差异并从项目根目录更新发布清单。')
}else console.log('预演，本次不写盘。',JSON.stringify(item,null,2),metrics)
