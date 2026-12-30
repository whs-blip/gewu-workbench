import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Story,hz,limit,phase,route,validateReplay} from '../src/game.js';
import {fly,flightRate} from '../src/flight.js';
import {defaults,preset,hash,parseHash} from '../shared/preset.js';

const defs=JSON.parse(readFileSync(new URL('../KNOBS.json',import.meta.url),'utf8'));
const k=defaults(defs),recipe=preset(defs,k);
const windows=[0,1,2,3,4,5],key=ids=>ids.slice().sort().join('');
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-8,x+' ≠ '+y);
const event=(t,type,value)=>({tick:Math.round(t*hz),type,value});
function example(mark,a,remove,add){
  return {game:'G-04',version:1,end:limit,preset:structuredClone(recipe),events:[
    event(4,'lane',-1),event(17,'mark',mark),
    ...a.map((id,i)=>event(47+i,'blind',id)),
    event(131,'swap',remove),event(133,'swap',add)
  ]};
}
function invalidInputs(){
  let rejected=0;
  const original=example(1,[0,1,2],2,3),s=new Story();
  s.import(original,defs);
  for(const breakIt of [
    r=>r.game='G-03',r=>r.version++,r=>r.end=-1,r=>r.end++,r=>r.end-=.5,
    r=>r.notes='',r=>r.events=null,r=>r.events=Array(20001).fill(event(4,'lane',0)),
    r=>r.events[1].tick=hz*11,r=>r.events[1].tick=hz*35,r=>r.events[0].tick=7.3,
    r=>r.events[0].value=2,r=>r.events[1].value=0,r=>r.events[1].type='score',
    r=>r.events[0].extra=true,r=>r.events[2].tick=46*hz-1,r=>r.events[3].value='1',
    r=>r.events[3].value=6,r=>r.events[4].value=-1,r=>r.events[4].tick=80*hz,
    r=>r.events.splice(5,0,event(52,'blind',4)),r=>r.events[5].tick=129*hz,
    r=>r.events[5].value=4,r=>r.events[6].tick=145*hz,r=>r.events[6].value=0,
    r=>r.events.reverse(),r=>r.events.pop(),r=>r.events.splice(1,1),r=>r.events.splice(4,1),
    r=>r.preset.seed++,r=>r.preset.caseId='B-01',r=>delete r.preset.knobs.wind,
    r=>r.preset.units.attraction='%',r=>r.preset.knobs.wind=NaN,r=>r.preset.knobs.wind=1.01,
    r=>r.preset.knobs.wind=.001,r=>r.preset.knobs.radius=null
  ]){
    const copy=structuredClone(original);
    breakIt(copy);
    assert.throws(()=>s.import(copy,defs),'非法回放应被拒绝 '+rejected);
    assert.deepEqual(s.export(recipe),original,'导入失败后必须保留旧局');
    rejected++;
  }
  return rejected;
}
function fastEdits(){
  const s=new Story();
  for(const bad of [-1,.25,NaN,Infinity,'2'])assert.throws(()=>s.forward(bad));
  assert.equal(s.tick,0);
  s.forward(20*hz);s.choose('mark',1);s.forward(30*hz);s.choose('blind',0);
  s.forward(.3*hz);
  const a=s.amount(0),t=s.tick;
  assert.ok(a>0&&a<1);
  s.choose('blind',1);close(s.amount(0),a);close(s.amount(1),0);
  s.forward(.1*hz);
  const x=s.amount(0),y=s.amount(1);
  assert.ok(x>a&&y>0);
  s.choose('blind',0);close(s.amount(0),x);close(s.amount(1),y);
  s.forward(.1*hz);assert.ok(s.amount(0)<x&&s.amount(1)>y);
  s.forward(hz);close(s.amount(0),0);close(s.amount(1),1);
  s.choose('blind',0);s.choose('blind',2);
  s.forward(131*hz-s.tick);s.choose('swap',1);s.forward(.3*hz);
  const part=s.amount(1);
  assert.ok(part>0&&part<1);s.choose('swap',3);close(s.amount(1),part);
  s.forward(hz);close(s.amount(1),0);close(s.amount(3),1);
  const replay=new Story();replay.import(s.export(recipe),defs);
  replay.seek(t);close(replay.amount(0),a);close(replay.amount(1),0);
  replay.seek(131*hz+.3*hz);close(replay.amount(1),part);
  replay.seek(t);replay.choose('blind',0);replay.forward(hz);close(replay.amount(0),0);
}
function controls(){
  assert.equal(limit,180*hz);
  for(const [t,name] of [[0,'ride'],[35,'watch'],[80,'flight'],[110,'return'],[130,'swap'],[145,'review'],[180,'ending']])
    assert.equal(phase(t),name);
  assert.deepEqual(parseHash(hash(recipe)),recipe);
  const s=new Story();
  assert.throws(()=>s.choose('mark',2));
  s.choose('lane',1);s.forward(hz);assert.ok(s.steering()>0&&s.steering()<=1);
  // Large jumps and single ticks must respect exactly the same three gates.
  for(const [at,type,values] of [[35,'mark',[1]],[80,'blind',[0,1,2]],[145,'swap',[2,3]]]){
    assert.ok(s.forward(limit));
    assert.equal(s.tick,at*hz-1);
    assert.ok(s.forward(1));assert.equal(s.tick,at*hz-1);
    for(const value of values)s.choose(type,value);
    if(type==='blind')assert.throws(()=>s.choose('blind',4));
  }
  assert.equal(s.forward(1),'');assert.equal(s.forward(limit),'stop');
  assert.equal(s.tick,limit);
  const runs=s.pair(k);
  assert.deepEqual(runs.map(r=>r.closed),[[0,1,2],[0,1,3]]);
  assert.ok(runs[0].ride.detour<runs[1].ride.detour);
  assert.notDeepEqual(runs[0].flight.path,runs[1].flight.path);
  const copy=JSON.parse(JSON.stringify(s.export(recipe)));
  s.reset();s.import(copy,defs);s.seek(0);s.forward(limit);
  assert.deepEqual(s.pair(k).map(r=>r.flight.path),runs.map(r=>r.flight.path));
  s.seek(115*hz);assert.deepEqual(windows.map(id=>s.amount(id)),[1,1,1,0,0,0]);
  s.seek(135*hz);assert.deepEqual(windows.map(id=>s.amount(id)),[1,1,1,0,0,0]);
  assert.throws(()=>s.seek(limit+1));
  s.seek(24*hz);s.choose('mark',2);
  assert.equal(s.end,24*hz);assert.deepEqual(s.state.a,[]);
  assert.throws(()=>s.seek(limit));
  assert.deepEqual(s.pair(k),[null,null]);
}
function measurement(f,report){
  assert.equal(f.path.length,1+flightRate*f.duration);
  assert.equal(f.duration,30);
  assert.ok(f.events.length&&f.events.every((e,i)=>e.time>=0&&e.time<=f.duration&&(!i||e.time>=f.events[i-1].time)&&e.text.length));
  let ticks=0;
  for(let n=0;n<f.path.length;n++){
    const [x,y,z]=f.path[n],{birds}=f.sample(n/flightRate);
    assert.equal(birds.length,22);
    let sx=0,sy=0,sz=0;
    for(const p of birds){
      sx+=p[0];sy+=p[1];sz+=p[2];
      report.lowestCentreMetres=Math.min(report.lowestCentreMetres,p[1]);
      assert.ok(p[1]>18.1,'翼展与街区屋顶之间应有净空');
    }
    close(sx/birds.length,x);close(sy/birds.length,y);close(sz/birds.length,z);
    if(n){
      const prev=f.path[n-1];
      assert.ok(z<prev[2]);
      if(Math.abs(Math.atan2(x-prev[0],prev[2]-z))*180/Math.PI>f.headingLimit)ticks++;
    }
  }
  close(ticks/flightRate,f.deviation);
  report.flights++;
}
export function unit(){
  controls();fastEdits();
  const report={invalidReplaysRejected:invalidInputs(),windowSets:0,memoryRoutes:0,oneWindowSwaps:0,
    changedDetours:0,changedDeviationTimes:0,flights:0,lowestCentreMetres:Infinity};
  const plans=new Map();
  for(const a of windows)for(const b of windows)for(const c of windows)if(a<b&&b<c){
    const ids=[a,b,c],f=fly(ids,k.wind,k.attraction);
    plans.set(key(ids),{ids,f});report.windowSets++;
    const repeat=fly([c,a,b],k.wind,k.attraction);
    assert.deepEqual(repeat.path,f.path);assert.deepEqual(repeat.events,f.events);
    assert.deepEqual(repeat.sample(13.475),f.sample(13.475));
    measurement(f,report);
    for(const wind of [defs.wind.min,defs.wind.max])for(const attraction of [defs.attraction.min,defs.attraction.max]){
      const test=fly(ids,wind,attraction);
      assert.notDeepEqual(test.path,f.path);
      measurement(test,report);
    }
  }
  for(const {ids,f} of plans.values())for(const mark of [1,2]){
    const r=route(ids,mark);
    assert.ok(r.distance>0&&r.detour>=0);
    assert.equal(r.detour>0,ids.includes(3)&&(mark===1||ids.includes(2)||ids.includes(4)));
    const length=r.path.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p[0]-r.path[i][0],p[1]-r.path[i][1]),0);
    close(length,r.distance);close(length-route([],mark).distance,r.detour);
    assert.deepEqual(r.sample(0),r.path[0]);assert.deepEqual(r.sample(20),r.path.at(-1));
    report.memoryRoutes++;
    for(const remove of ids)for(const add of windows)if(!ids.includes(add)){
      const next=ids.filter(id=>id!==remove).concat(add);
      const s=new Story(),rec=example(mark,ids,remove,add);
      validateReplay(rec,defs);s.import(rec,defs);
      assert.deepEqual(s.state.b,next);
      assert.deepEqual(windows.map(id=>s.amount(id)),windows.map(id=>+next.includes(id)));
      const other=plans.get(key(next)).f;
      assert.notDeepEqual(f.path,other.path);
      if(f.deviation!==other.deviation)report.changedDeviationTimes++;
      if(route(next,mark).detour!==r.detour)report.changedDetours++;
      report.oneWindowSwaps++;
    }
  }
  assert.equal(report.windowSets,20);assert.equal(report.memoryRoutes,40);assert.equal(report.oneWindowSwaps,360);
  assert.ok(report.changedDetours>0&&report.changedDeviationTimes>0);
  return report;
}
