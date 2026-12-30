import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {area,hz,storage,Qfull,pipeDepth,tau,program,Timeline,preset,validate} from './src/hydro.js';
import {defaults,hash,parseHash} from '../../shared/preset.js';
import {readSkill} from '../../portal/composer.js';
import {hasCredits} from '../../portal/gate.js';
const load=f=>readFile(new URL(f,import.meta.url),'utf8');
const read=async f=>JSON.parse(await load(f));
const close=(a,b,tol)=>assert(Math.abs(a-b)<tol,'实算 '+a+'，期望 '+b+'，容差 '+tol);

export async function runUnit(){
  const defs=await read('KNOBS.json'),initial=await read('examples/preset.json'),replay=await read('examples/replay.json');
  const p=opt=>preset(defs,{...defaults(defs),...opt});
  assert.equal(hz,120);assert.deepEqual(p({}),initial);assert.deepEqual(parseHash(hash(initial)),initial);
  assert.deepEqual(validate(initial,defs),defaults(defs));
  const skill=readSkill(program.id,await load('SKILL.md'),defs);
  assert.equal(skill.name,'effect-contract');assert.equal(skill.definitions.size,Object.keys(defs).length);
  assert(hasCredits(await load('CREDITS.md')));
  const schema=await read('schemas/preset.schema.json'),events=(await read('schemas/replay.schema.json')).$defs.event.oneOf;
  assert.deepEqual(schema.properties.units.const,initial.units);
  assert.deepEqual(events.map(c=>c.properties.key.const),Object.keys(defs));
  for(const [key,d] of Object.entries(defs)){
    const rule=schema.properties.knobs.properties[key];
    assert.deepEqual([rule.minimum,rule.maximum,rule.multipleOf,rule.default],[d.min,d.max,d.step,d.default]);
    for(const v of [d.min,d.max,d.default])validate(p({[key]:v}),defs);
    for(const v of [d.min-d.step,d.max+d.step,d.min+d.step/2,null,NaN])assert.throws(()=>validate(p({[key]:v}),defs))
  }
  for(const recipe of Object.values(program.recipes))validate(p(recipe),defs);
  for(const change of [q=>q.caseId='Pack-00',q=>q.seed++,q=>q.units.radius='mm',q=>delete q.knobs.cy,q=>q.knobs.extra=1]){
    const copy=p({});change(copy);assert.throws(()=>validate(copy,defs))
  }
  close(area,153.72,1e-10);close(storage,8.854272,1e-10);close(1000*Qfull,5.8983,.00005);
  const simulate=(values,seconds=900)=>{
    const t=new Timeline(p(values));t.seek(seconds*hz);
    assert(t.s.maxLoss<1e-8&&t.s.bed<=storage&&t.s.surface>=0);
    return t.s
  };
  const lo=simulate({permeability:.05}),hi=simulate({permeability:.95}),full=simulate({permeability:.95},1800);
  close(lo.inlet,7.686,1e-8);close(hi.inlet,7.686,1e-8);
  close(lo.surfaceMm,13.8515,.00005);close(hi.surfaceMm,.125,.00005);close(full.surfaceMm,13.0369,.00005);
  assert.equal(hi.warningTick,null);assert.equal(full.satTick,130965);assert.equal(full.warningTick,136453);
  close(hi.surface,.05*area*200/3600000*tau*(1-Math.exp(-900/tau)),1e-7);
  assert.deepEqual(simulate({permeability:.05,poolCap:6000,windAngleDeg:-35,lamp:0}),lo);
  const quiet=simulate({permeability:.05,rainRateMmHr:44}),heavy=simulate(program.recipes.storm);
  assert.equal(quiet.warningTick,null);assert(heavy.surfaceMm>quiet.surfaceMm);
  const warn=new Timeline(p(program.recipes.storm));warn.seek(heavy.warningTick-1);
  assert(warn.s.use<.95);warn.step();assert(warn.s.use>=.95&&warn.s.warningTick===warn.s.tick);
  close(pipeDepth(.5),.5,1e-9);close(pipeDepth(1),.819629449,1e-9);assert.equal(pipeDepth(0),0);
  for(let i=1;i<=100;i++){
    const d=pipeDepth(i/100),a=2*Math.acos(1-2*d);
    const A=(a-Math.sin(a))/8,R=A/(a/2);
    close(A*R**(2/3)/(Math.PI/4*.25**(2/3)),i/100,1e-9)
  }
  const t=new Timeline(initial);t.load(replay.timeline,defs);
  assert.deepEqual(t.values,initial.knobs);
  for(const [tick,stage] of [[480,1],[719,1],[720,2],[959,2],[960,3],[1200,0]]){
    t.seek(tick);assert.equal(t.s.stage,stage)
  }
  t.seek(t.tape.end);const end=structuredClone(t.s);
  t.seek(1);t.seek(t.tape.end);assert.deepEqual(t.s,end);
  assert.deepEqual(t.tape,replay.timeline);
  const untouched=structuredClone(t.tape);
  for(const change of [r=>r.events[1].seq--,r=>r.events[1].tick=0,r=>r.events[1].key='__proto__',r=>r.events[0].value=73,r=>r.end=1,r=>r.initial.seed=1]){
    const copy=structuredClone(t.tape);change(copy);assert.throws(()=>t.load(copy,defs));assert.deepEqual(t.tape,untouched)
  }
  t.seek(600);t.input('lamp',0);t.input('permeability',.4);assert.equal(t.tape.end,600);
  assert.equal(t.tape.events.at(-1).seq,t.tape.events.length-1);
  const fork=new Timeline(initial);fork.load(t.tape,defs);fork.seek(600);
  assert.deepEqual(fork.values,t.values);assert.deepEqual(fork.s,t.s);
  const stage=new Timeline(p({contractMode:1}));stage.seek(480);assert.equal(stage.s.stage,3);
  stage.input('contractMode',0);assert.equal(stage.s.stage,0);stage.input('contractMode',1);assert.equal(stage.s.stage,1);
  const visual=new Timeline(initial),reference=new Timeline(initial);
  for(let i=0;i<900;i++){
    visual.input('poolCap',i%2?6000:1200);
    for(let j=0;j<12;j++){visual.step();reference.step()}
    assert.deepEqual(visual.s,reference.s)
  }
  return {hz,area,storage,fullFlowLps:1000*Qfull,rain15m3:hi.inlet,depthMm:{low15:lo.surfaceMm,high15:hi.surfaceMm,high30:full.surfaceMm},
    maxResidualM3:Math.max(...[lo,hi,full,quiet,heavy].map(s=>s.maxLoss)),stormWarningTick:heavy.warningTick,highBedFullTick:full.satTick,
    highWarningTick:full.warningTick,slotEvents:visual.tape.events.length,exampleTicks:replay.timeline.end,
    replayRoundtrip:true,parameterCount:skill.definitions.size}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(await runUnit(),null,2));
