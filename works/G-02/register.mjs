// Run without flags to inspect the G-02 replacement. Only --apply updates the book.
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {readFile,writeFile,rename,unlink,realpath,lstat} from 'node:fs/promises';
import {join,dirname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {isDeepStrictEqual} from 'node:util';

const caseId='G-02',revision='R1',prefix='works/G-02/',evidencePath=prefix+'EVIDENCE.json';
const here=await realpath(dirname(fileURLToPath(import.meta.url)));
const book=join(here,'../../book_truth.json'),info=await lstat(book);
assert(info.isFile(),'真相源必须是普通文件');
const original=await readFile(book,'utf8'),truth=JSON.parse(original);
const own=m=>m.caseId===caseId;
const current=truth.cases.filter(own);
assert.equal(current.length,1,'总工程须有唯一 G-02 条目');
const [item]=current,previous=item.revision;
assert.equal(item.entry,prefix+'live.html','章节入口异常');
assert([null,revision].includes(previous),'不自动降级其他版本');

const evidence=JSON.parse(await readFile(join(here,'EVIDENCE.json'),'utf8'));
assert(evidence.caseId===caseId&&evidence.revision===revision,'证据的章节或版次不符');
const {manifest,numeric,shots}=evidence;
for(const file of ['live.html','src/main.js','explainer.html','KNOBS.json','SKILL.md','CREDITS.md','verify.mjs','register.mjs']){
 assert(manifest?.[file],'证据清单缺少 '+file)
}
// Register only verified files.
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
for(const key of ['stepsBase','stepsShortcut','nodes','edges','calls','tri','total'])assert(integer(s[key])&&s[key]>0,'计数错误 '+key)
assert(s.pass&&s.stepsShortcut<s.stepsBase&&s.ratio===s.seen/s.total&&s.seen<=s.total);
const {P1,P2,P3,P4,P5,P6}=numeric;
assert(new Set(P1.map(x=>x.hash)).size===3&&P1.every(r=>r.pass));
assert(P2.every(r=>r.oneWay&&r.stepsBase>r.stepsShortcut)&&P2.find(r=>r.seed===s.seed).stepsBase===s.stepsBase);
assert(!P3.before&&P3.after&&!P3.undo&&P3.added>0&&!P4.pass&&P4.dy>P4.limit);
assert(P5.clear&&!P5.behind&&P6.replay&&P6.maxError===0);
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
metric('cells','nodes','个','可行走格点数组的长度','derived');
metric('candidates','edges','条','候选连接数，包含吊桥','derived');
metric('stepsBase','stepsBase','步','移除捷径后 BFS 的最短边数','derived');
metric('stepsShortcut','stepsShortcut','步','接通单向边后 BFS 的最短边数','derived');
metric('saving','saving','%','100 × (1 − 开启步数 / 闭合步数)','derived',null,4);
metric('maxDelta','maxDelta','m','候选连接最大绝对高差','derived',null,6);
metric('exposed','seen','个','路线上信标无遮挡的站位数量');
metric('visFraction','ratio','1','可见站位数 / 当前路径站位总数','derived',null,6);
metric('drawCalls','calls','次/帧','读取本帧 renderer.info.render 的对应计数器');
metric('triangles','tri','面/帧','本帧提交三角面计数，含阴影通道');
metric('brokenCliff','dy','m','故障边两个高度值之差','derived','P3',6);
metric('patchCount','added','个','修复前后节点数量差','derived','P3');
metric('replayError','maxError','m','逐步对照与折返后的坐标差最大值','measured','P6',8);
const replaced=truth.metrics.filter(m=>own(m)&&m.revision===revision);
if(previous===revision&&item.reviewed||replaced.some(m=>m.reviewedBy!=null)){
 throw Error('当前 R1 已有人工作出的审阅记录，请复核后合并')
}
Object.assign(item,{title:'沉眠圣所 · 白垩石膏与枯木遗迹垂直高塔',
 focus:'垂直空间生成、有向最短路、断崖修复与视线遮挡',revision,
 resources:resources.sort(),evidence:evidencePath,reviewed:false});
truth.metrics=truth.metrics.filter(m=>!own(m)||m.revision!==revision).concat(rows);
if(!process.argv.includes('--apply')){
 console.log('登记预演，未写入。',JSON.stringify({previous,replacing:replaced.map(m=>m.metricId),item,rows},null,2))
}else if(isDeepStrictEqual(JSON.parse(original),truth)){
 console.log('G-02 R1 已登记且与本次证据一致，未写入。')
}else{
 const temp=book+'.'+randomUUID()+'.tmp';
 try{
   await writeFile(temp,JSON.stringify(truth,null,2)+'\n',{flag:'wx',mode:info.mode&0o777,flush:true});
   assert.equal(await readFile(book,'utf8'),original,'真相源已被其他操作更新，请重新预演');
   await rename(temp,book)
 }finally{
   await unlink(temp).catch(e=>{if(e.code!=='ENOENT')throw e})
 }
 console.log('G-02 已登记 R1，写入 '+rows.length+' 条待复核记录。请检查差异后刷新门户清单。')
}
