import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {sha256} from '../vendor/sha256/sha256.js';
import {standardVectors, scan, walkDirectory, relative, assessCases, baselineMap, resolveRegistry} from '../portal/gate.js';
import {readSkill,compose} from '../portal/composer.js';

const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const entry=(path,s)=>({path,bytes:new TextEncoder().encode(s)});
const reference=data=>({algorithm:'SHA-256',version:1,files:data.map(({path,bytes})=>({path,sha256:digest(bytes),size:bytes.length}))});
const config={protocol:'http:'};
assert.equal(standardVectors(),true);
for (const n of [0,1,55,56,64,127,128,4096,131073]) {
  const bytes=Uint8Array.from({length:n},(_,i)=>(i*31+7)%256);
  assert.equal(sha256(bytes),digest(bytes));
}
const clean=[entry('nested/空文件.json',''),entry('live.html','<title>听瓷</title>'),entry('js/asset.js','// '+['https:','','cdn.jsdelivr.net','docs'].join('/'))];
const baseline=reference(clean);
assert.throws(()=>relative('../entry.html'));
assert.throws(()=>baselineMap(reference([clean[0],clean[0]])));
const good=await scan(clean,baseline,config);
assert.equal(good.integrity,true);
assert.equal(good.complete,false);
assert.equal(good.files.length,3);
assert.equal((await scan([],null,config)).integrity,false);
assert.equal((await scan(clean,baseline,{protocol:'file:'})).integrity,false);
assert.equal((await scan(clean,null,config)).integrity,false);
const edited=[clean[0],entry('live.html','<title>听瓷!</title>'),entry('new.js','')];
const bad=await scan(edited,baseline,config);
assert.deepEqual(bad.issues.map(({path,type})=>[path,type]),[
  ['live.html','文件内容变化'],['new.js','清单外新增'],['js/asset.js','文件缺失']]);
const names=[['sk','-'],['sk','-','ant','-'],['AI','za'],['ghp','_']];
for (const prefix of names) {
  const token=prefix.join('')+'x'.repeat(22);
  const secret=[entry('data.js','// next\nconst token="'+token+'";')];
  const report=await scan(secret,reference(secret),config);
  assert.equal(report.integrity,false);
  assert.equal(report.issues[0].line,2);
  assert(!JSON.stringify(report).includes(token));
}
for(const [path,content] of [
  ['main.js',"import x from '"+['https:','','cdn.jsdelivr.net','lib.js'].join('/')+"'"],
  ['index.html','<script src="'+['','','unpkg.com','other.js'].join('/')+'"></script>'],
  ['index.html','<img src="'+['https:','','images.example.org','image.png'].join('/')+'">'],
  ['style.css','a{background:url('+['https:','','remote.example','image.png'].join('/')+')}']
]){
  const cycle=[entry(path,content)];
  assert.equal((await scan(cycle,reference(cycle),config)).issues[0]?.type,'运行时外链',path);
}
const dir=(name,batches)=>({name,isDirectory:true,createReader:()=>({readEntries:ok=>ok(batches.shift()??[])})});
const f=name=>({isFile:true,name,file:ok=>ok(new Blob([name]))});
const paths=await walkDirectory(dir('root',[[f('a.js')],[dir('src',[[f('b.json')],[f('c.html')]])]]));
assert.deepEqual(paths.map(e=>e.path),['a.js','src/b.json','src/c.html']);
const registry=[{id:'B',entry:'b.html',resources:['b.json'],requires:['Pack-00']},{id:'G',entry:'g.html',resources:[],requires:['B']}];
const mounted=ps=>assessCases(registry,new Set(['shared/engine-shell.js',...ps])).map(c=>c.state);
assert.deepEqual(mounted(['g.html']),['未交付','缺依赖']);
assert.deepEqual(mounted(['b.html','g.html']),['缺依赖','缺依赖']);
assert.deepEqual(mounted(['b.html','b.json','g.html']),['已挂载','已挂载']);

const readJSON=async file=>JSON.parse(await readFile(new URL('../'+file,import.meta.url),'utf8'));
const truth=await readJSON('book_truth.json'), index=await readJSON('portal/registry.json');
const works=resolveRegistry(index,truth);
assert.equal(works.length,17);
assert.throws(()=>resolveRegistry(index.slice(1),truth));
assert.throws(()=>resolveRegistry([...index.slice(1),index[1]],truth));
const ids=new Set(truth.cases.map(row=>row.caseId));
assert.equal(ids.size,18);
assert(ids.has('Pack-00'));
const keys=new Set();
for(const row of truth.metrics){
  const key=JSON.stringify([row.caseId,row.metricId,row.revision]);
  assert(ids.has(row.caseId) && !keys.has(key),key);
  keys.add(key);
  if(row.value===null)assert(row.reason && row.status==='not-run');
}
const metrics=Object.fromEntries(truth.metrics.filter(r=>r.caseId==='Pack-00'&&r.revision===truth.revision).map(r=>[r.metricId,r.value]));
const knobs=await readJSON('KNOBS.json');
for(const [id,def] of Object.entries(knobs))assert.equal(metrics[id],def.default,id);
assert(Math.abs(metrics.contactAngle-180*Math.asin(metrics.gap/metrics.length)/Math.PI)<1e-8);
assert(Math.abs(metrics.contactHeight-(metrics.pivot[1]-Math.sqrt(metrics.length**2-metrics.gap**2)))<1e-8);
const figures=await readJSON('figure_manifest.json');
assert.equal(figures.figures.length,103);
assert.equal(figures.calibration.length,3);
assert.equal(new Set(truth.figures.map(f=>f.figureId)).size,106);
for(const f of truth.figures){
  const [path,group,n]=f.source.split('/');
  assert.equal(path,'figure_manifest.json#');
  assert.equal(figures[group][n].figureId,f.figureId);
  assert.equal(figures[group][n].caseId,f.caseId);
  assert(ids.has(f.caseId));
}
// A complete file set cannot compensate for missing credits or an absent work.
const credited='## 原作\n甲\n## 许可\n乙\n## 分工\n丙';
const signed=works.map(w=>({...w,evidence:'works/'+w.id+'/report.json',reviewed:true,revision:'test'}));
const data=[entry('CREDITS.md',credited),entry('shared/engine-shell.js',''),
  ...signed.flatMap(w=>[w.entry,...w.resources,w.evidence].map(p=>entry(p,p.endsWith('CREDITS.md')?credited:'{}')))];
const full=entries=>scan(entries,reference(entries),{...config,registry:signed});
assert.equal((await full(data)).complete,true);
assert.equal((await full([entry('CREDITS.md',credited+'待填'),...data.slice(1)])).complete,false);
assert.equal((await full(data.filter(e=>e.path!==works[0].entry))).complete,false);

const md=['---','name: sample','description: 试验技能','---',...[1,2,3,4,5].map(n=>'## 第'+n+'段\n每一段正文')].join('\n');
const item=(s,u='m')=>readSkill(s,md,{radius:{min:0,max:1,unit:u,label:'半径',step:0.1,default:0.3}});
const same=compose([item('A'),item('B')]);
assert.equal(same.fields.size,1);
assert.equal(same.fields.get('radius').sources.length,2);
assert.equal(same.markdown.split('每一段正文').length,11);
const conflict=compose([item('A'),item('B','cm')]);
assert.equal(conflict.markdown,null);
assert.equal(conflict.conflicts[0].ref,'B::radius');
assert.equal(compose([item('A'),item('B','cm')],new Map([['B::radius','radiusCm']])).fields.size,2);
assert.throws(()=>readSkill('C',md,{}));
console.log('门户核验通过：标准向量、独立逐字节复核、递归读取、完整性、凭据脱敏、外链、登记依赖与参数冲突。');
