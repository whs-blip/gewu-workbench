import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Clock,H} from '../shared/clock.js';
import {defaults,units,preset,validate,parseHash,hash} from '../shared/preset.js';
import {Timeline} from '../shared/timeline.js';
import {DESIGN,contact,contactPoint,radians,released,advance} from '../src/bell-motion.js';

const read=async path=>JSON.parse(await readFile(new URL('../'+path,import.meta.url),'utf8'));
const defs=await read('KNOBS.json'),keys=Object.keys(defs);
const recipe=changes=>preset(defs,{...defaults(defs),...changes});
const clean=recipe({angle:8,damping:0});
const close=(a,b,tol=1e-12)=>assert(Math.abs(a-b)<=tol,`${a} 超出 ${b} ± ${tol}`);

// 配方、菜单和回放对所有数字使用相同的参数定义。
const schema=(await read('schemas/preset.schema.json')).properties;
const replay=await read('schemas/replay.schema.json');
assert.deepEqual(schema.knobs.required,keys);
assert.deepEqual(schema.units.const,units(defs));
for(const key of ['version','caseId','seed'])assert.equal(schema[key].const,clean[key]);
const eventKeys=keys.filter(k=>k!=='angle');
assert.equal(replay.properties.timeline.properties.initial.$ref,'preset.schema.json');
assert.deepEqual(replay.$defs.event.oneOf.map(b=>b.properties.key.const),eventKeys);
for(const {properties:p} of replay.$defs.event.oneOf)
  assert.equal(p.value.$ref,'preset.schema.json#/properties/knobs/properties/'+p.key.const);
for(const [k,d] of Object.entries(defs)){
  const s=schema.knobs.properties[k];
  assert.deepEqual([s.minimum,s.maximum,s.multipleOf,s.default],[d.min,d.max,d.step,d.default],k);
  for(const x of [d.min,d.max,d.default]){
    const p=recipe({[k]:x});
    assert.deepEqual(validate(parseHash(hash(p)),defs),p.knobs);
  }
  for(const x of [d.min-d.step,d.max+d.step,d.min+d.step/2,NaN,Infinity,null,String(d.default)])
    assert.throws(()=>validate(recipe({[k]:x}),defs),k);
  const wrong=recipe();wrong.units[k]+='?';
  assert.throws(()=>validate(wrong,defs));
}
const copy=validate(clean,defs);copy.angle=0;
assert.equal(clean.knobs.angle,8);
for(const bad of ['#other=2','#p=%','#p={','#p=undefined'])assert.throws(()=>parseHash(bad));
for(const edit of [p=>p.version++,p=>p.caseId='B-01',p=>p.seed++,p=>p.extra=true,
  p=>delete p.units,p=>delete p.knobs.angle,p=>p.units=[],p=>p.knobs.extra=0,p=>p.units.extra='m']){
  const p=recipe();edit(p);assert.throws(()=>validate(p,defs));
}

// 独立采用毫米尺寸和能量守恒验算首次接触，不回用运行时积分函数。
const gap=190-160-18,theta=Math.asin(gap/180),height=370-Math.sqrt(180**2-gap**2);
assert.equal(gap,12);
assert.deepEqual(DESIGN.pivot,[.19,.37,0]);
assert.deepEqual([DESIGN.length,DESIGN.rim,DESIGN.head,DESIGN.g],[.18,.16,.018,9.81]);
close(contact,theta);close(contactPoint[1]*1000,height);
assert.deepEqual([contactPoint[0],contactPoint[2]],[.16,0]);
assert(height>180&&height<205);
close(radians(180),Math.PI);
assert(180*Math.sin(radians(2))<gap&&180*Math.sin(radians(8))>gap);
// 变量代换 sin(θ/2) = −sin(α/2) cos(φ) 消去静止释放时的积分奇点。
const alpha=8*Math.PI/180,m=Math.sin(alpha/2);
const dPhi=Math.acos(-Math.sin(theta/2)/m)/2048;
let time=0;
for(let i=0;i<2048;i++)time+=dPhi*Math.sqrt(.18/9.81/(1-(m*Math.cos((i+.5)*dPhi))**2));
const speed=Math.sqrt(2*9.81*.18*(Math.cos(theta)-Math.cos(alpha)))*Math.cos(theta);

function simulate(angle,damping,n){
  const s=released(angle),hits=[];
  for(let i=1;i<=n;i++){
    const before=s.theta,e=advance(s,damping);
    assert.equal(s.tick,i);
    assert(Number.isFinite(s.omega)&&s.theta<=theta+1e-10);
    if(e){
      hits.push(e);
      assert(before<theta&&s.omega<0&&s.locked);
      assert.equal(e.tick,i);assert.equal(e.id,hits.length);
      assert(e.time>(i-1)*H&&e.time<=i*H&&e.speed>0);
      assert.deepEqual(e.point,contactPoint);
      assert.equal(s.last,e);
    }
    assert.equal(s.hits,hits.length);
  }
  return hits;
}
assert.equal(simulate(2,0,1200).length,0);
assert.equal(simulate(0,0,120).length,0);
const [first,second]=simulate(8,0,120);
assert.equal(first.tick,Math.ceil(time/H));
close(first.time,time,.00025);close(first.speed,speed,.0001);
assert(second.tick>first.tick+1);
close(second.speed/first.speed,.54,.001);
const [damped]=simulate(8,defs.damping.default,120);
assert(damped.time>first.time&&damped.speed<first.speed);
assert(simulate(15,2.5,120).length>0);
// 仍在接触容差内即使朝钟唇运动也不得重复触发，分离后恢复。
const grazing={...released(8),locked:true,theta:theta-1e-10,omega:.1};
assert.equal(advance(grazing,0),null);
grazing.theta=theta-.0001;grazing.omega=.1;
assert.equal(advance(grazing,0).id,1);

// 使用合成帧时间戳，精确控制掉帧与暂停，避免测试依赖宿主调度。
assert.equal(H,1/120);
for(const [rate,count] of [[1,6],[.5,3],[.1,0]]){
  const clock=new Clock(),t=new Timeline(clean);
  clock.rate=rate;
  const step=h=>{assert.equal(h,H);t.step()};
  clock.frame(200,step);clock.frame(280,step);
  assert.equal(clock.raw,.08);assert.equal(t.s.tick,count);close(clock.acc,.05*rate-count*H);
  clock.play(false);
  const frozen=structuredClone(t.s);
  clock.frame(900,step);clock.frame(5000,step);assert.deepEqual(t.s,frozen);
  clock.single(step);assert(!clock.running);assert.equal(clock.acc,0);
  close((t.s.tick-count)*H,1/60);
  clock.play(true);clock.frame(15000,step);assert.equal(t.s.tick,count+2);
  clock.frame(15000+1000*H/rate,step);
  assert.equal(t.s.tick,count+2+(rate===.1?0:1));
  clock.reset();assert.equal(clock.acc,0);assert.equal(clock.raw,0);assert.equal(clock.last,null);
}
for(const rate of [1,.5,.1]){
  const c=new Clock(),t=new Timeline(clean);
  c.rate=rate;
  const step=()=>{if(t.step().hit)c.play(false)};
  for(let n=0;n<=first.tick/rate;n++){
    c.frame(n*1000*H,step);
    assert.equal(c.running,n<first.tick/rate);
  }
  assert.deepEqual(t.hits,[first]);assert.equal(t.s.tick,first.tick);assert(!c.running);
}
const stopped=new Clock();let calls=0;
stopped.frame(0,()=>assert.fail());stopped.frame(80,()=>{calls++;stopped.play(false)});
assert.equal(calls,1);

// 同步多次修改、保存碰撞帧、恢复后继续，重建姿态、接触锁和事件编号。
const live=new Timeline(clean);
live.input('volume',10);live.input('volume',70);
while(live.s.tick<first.tick)live.step();
assert.deepEqual(live.hits,[first]);
const snap=structuredClone({timeline:live.tape,tick:live.s.tick,s:live.s,values:live.values});
assert(snap.s.locked);
live.step();assert(!live.s.locked);
for(const k of eventKeys)live.input(k,defs[k].max);
while(live.s.tick<148)live.step();
live.input('damping',.15);
const loaded=new Timeline(recipe({angle:2}));
loaded.load(snap.timeline,defs);loaded.seek(snap.tick);
assert.deepEqual(loaded.s,snap.s);assert.deepEqual(loaded.values,snap.values);
assert.deepEqual(loaded.hits,[first]);assert.equal(loaded.step().hit,null);
const file=JSON.parse(JSON.stringify(live.tape));
loaded.load(file,defs);file.events[0].value=0;
assert.equal(loaded.tape.events[0].value,10);
assert.equal(loaded.values.volume,70);assert.equal(loaded.i,2);
for(let tick=1;tick<=live.tape.end;tick++){
  const {changed}=loaded.step();
  assert.equal(changed,tick===first.tick+1||tick===live.tape.end);
}
assert.deepEqual(loaded.s,live.s);assert.deepEqual(loaded.hits,live.hits);
assert.deepEqual(loaded.values,live.values);assert.deepEqual(loaded.samples,live.samples);
loaded.seek(1);loaded.input('damping',.5);
assert.equal(loaded.tape.end,1);assert.equal(loaded.tape.events.length,3);
assert.deepEqual(loaded.tape.events[2],{seq:2,key:'damping',value:.5,tick:1});
while(loaded.s.tick<600)loaded.step();
assert.equal(loaded.samples.length,480);
assert.equal(loaded.samples.at(-1)[0],loaded.s.theta);

// 拒收时不得将前面的合法事件部分写入当前状态。
const before=structuredClone(loaded);
for(const edit of [
  t=>t.version=0,t=>t.extra=true,t=>delete t.end,t=>t.end=4320001,t=>t.end=-1,t=>t.end=.5,
  t=>t.initial.knobs.angle=20,t=>t.initial.units.angle='rad',t=>t.initial.version=0,
  t=>t.events={},t=>t.events.length=200000,t=>t.events[0]=null,t=>t.events[0].tick=-1,
  t=>t.events.at(-1).tick=t.end+1,t=>t.events.at(-1).tick=1,t=>t.events[2].tick=.5,
  t=>t.events[1].seq=0,t=>t.events[1].extra=0,t=>t.events[1].key='__proto__',
  t=>t.events[1].key='angle',t=>t.events.at(-1).value=.005,t=>t.events.at(-1).value=NaN
]){
  const bad=structuredClone(live.tape);edit(bad);
  assert.throws(()=>loaded.load(bad,defs));
  assert.deepEqual(structuredClone(loaded),before);
}
loaded.load(new Timeline(clean).tape,defs);
assert.deepEqual(loaded.s,released(8));assert.deepEqual(loaded.hits,[]);
assert.equal(loaded.tape.end,0);assert.equal(loaded.samples.length,0);
console.log(`时钟、碰撞、配方及回放测试通过。无阻尼 8° 首次接触在第 ${first.tick} 步，模拟 ${first.time.toFixed(6)} s，能量积分 ${time.toFixed(6)} s。`);
