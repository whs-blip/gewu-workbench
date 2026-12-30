import {readFile} from 'node:fs/promises';
import {windowSVG} from './src/patterns.js';
import {readSkill} from '../../portal/composer.js';
import {runProbes} from './src/checks.js';
import defs from './KNOBS.json' with {type:'json'};
import sample from './examples/preset.json' with {type:'json'};
import example from './examples/replay.json' with {type:'json'};
import {Timeline,preset,validate,defaults} from './src/timeline.js';
import {Clock} from '../../shared/clock.js';
import {hash,parseHash} from '../../shared/preset.js';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
export async function unit(){
 const file=path=>readFile(new URL(path,import.meta.url),'utf8');
 for(let n=1;n<=12;n++){
   const name='examples/windows/'+String(n).padStart(2,'0')+'.svg';
   assert.equal(await file(name),windowSVG(n),name);
 }
 const doc=readSkill('B-04',await file('SKILL.md'),defs);
 assert.equal(doc.name,'bridge-and-package');assert.equal(doc.definitions.size,16);
 const k=defaults(defs),p=preset(defs,k);
 assert.deepEqual(sample,p);assert.deepEqual(validate(parseHash(hash(p)),defs),k);
 for(const [key,d] of Object.entries(defs)){
   for(const bad of [d.min-d.step,d.min+.5*d.step,d.max+d.step,NaN]){
     assert.throws(()=>validate(preset(defs,{...k,[key]:bad}),defs))
   }
 }
 const t=new Timeline(p);t.load(example.timeline);t.seek(example.timeline.end);
 const final=structuredClone([t.s,t.values]);t.seek(119);t.seek(example.timeline.end);
 assert.deepEqual(final,[t.s,t.values]);
 const rates=[];
 for(const rate of [30,60,120]){
  t.load(example.timeline);
  const clock=new Clock();
  for(let j=0;j<=rate*4;j++)clock.frame(j*1000/rate,h=>t.step(h));
  assert.deepEqual([t.s,t.values],final);
  clock.play(false);clock.frame(4700,h=>t.step(h));assert.equal(t.s.tick,480);
  clock.single(h=>t.step(h));assert.equal(t.s.tick,482);
  rates.push({rate,steps:t.s.tick,wind:t.s.wind})
 }
 for(const invalid of [{key:'unknown'},{seq:13},{tick:-1},{value:1234}]){
  const tape=structuredClone(example.timeline);Object.assign(tape.events[1],invalid);assert.throws(()=>t.load(tape))
 }
 return {caseId:'B-04',revision:'R2',seed:p.seed,Hz:120,rates,...runProbes(defs)}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(await unit())
