import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {Clock,H} from '../../shared/clock.js';
import {hash,parseHash} from '../../shared/preset.js';
import {Timeline,preset,validate,defaults} from './src/timeline.js';
import {probes} from './src/probes.js';
import {traceLight} from './src/mechanics.js';

const load=async path=>JSON.parse(await readFile(new URL(path,import.meta.url),'utf8'));
export async function unit(){
 const defs=await load('KNOBS.json'),base=defaults(defs),p=preset(defs,base);
 assert.equal(Object.keys(defs).length,16);
 assert.deepEqual(p,await load('examples/preset.json'));
 assert.deepEqual(validate(parseHash(hash(p)),defs),base);
 for(const [key,d] of Object.entries(defs)){
   for(const value of [d.min,d.max])assert.equal(validate(preset(defs,{...base,[key]:value}),defs)[key],value);
   for(const value of [NaN,d.min-d.step,d.min+d.step/2,d.max+d.step])assert.throws(()=>validate(preset(defs,{...base,[key]:value}),defs));
 }
 const results=probes();
 const alt=defs.sunElevation;
 for(let angle=alt.min;angle<=alt.max;angle+=alt.step){
   const optics=traceLight({...base,sunElevation:angle});
   assert.ok(optics.focused&&optics.angles.length===3)
 }
 const tape=new Timeline(p),clock=new Clock(),advance=h=>tape.step(h);
 clock.play(false);clock.frame(0,advance);clock.frame(100,advance);assert.equal(tape.s.tick,0);
 clock.single(advance);assert.equal(tape.s.tick,2);assert.equal(clock.running,false);
 assert.throws(()=>tape.step(H*2));
 const demos=[];
 for(let law=1;law<=5;law++){
   const end=tape.demo(law);tape.seek(end);
   assert.equal(tape.s.law,law);assert.ok(tape.s.won);
   const live=structuredClone([tape.s,tape.samples,tape.values]);
   const copy=new Timeline(p);copy.load(JSON.parse(JSON.stringify(tape.tape)),defs);copy.seek(end);
   assert.deepEqual([copy.s,copy.samples,copy.values],live);
   tape.seek(Math.floor(end*.6));tape.seek(end);assert.deepEqual([tape.s,tape.samples,tape.values],live);
   const s=tape.s;
   demos.push({law,tick:s.tick,won:s.won,events:tape.tape.events.length,attempts:s.attempts,
    result:[s.progress,s.gate,s.bank,s.z,s.combo][law-1]});
 }
 const opening=new Timeline(p);opening.input('law',5);opening.input('action',1);opening.input('action',1);
 assert.equal(opening.s.judged,1);assert.equal(opening.s.hitBeats,1);
 const gold=await load('examples/replay.json');
 assert.equal(gold.caseId,p.caseId);tape.load(gold.timeline,defs);tape.seek(gold.timeline.end);
 assert.ok(tape.s.won&&tape.s.progress===3);
 for(const event of [{key:'camera',value:3},{key:'move',value:[1,1.1]},{key:'action',value:0},{seq:42},{tick:-1},{key:'mirror',value:[1,NaN]}]){
   const wrong=structuredClone(gold.timeline);Object.assign(wrong.events[1],event);assert.throws(()=>tape.load(wrong,defs))
 }
 const frame=structuredClone(tape.capture());
 assert.equal(frame.guards.length,2);assert.ok(frame.guards.every(g=>g.rays.length===32));
 assert.ok(frame.optics.focused&&!frame.grounded&&frame.coyoteLeft>0);
 // The same outward path with each of the three camera rewards.
 const banking=[];
 for(const camera of [0,1,2]){
   const t=new Timeline(p);t.input('law',3);t.input('camera',camera);t.input('move',[1,0]);
   t.seek(147);t.input('move',[-1,0]);t.seek(300);t.input('move',[0,0]);t.seek(321);t.input('action',1);
   assert.equal(t.s.carried,0);assert.ok(t.s.won);banking.push(t.s.bank)
 }
 assert.ok(banking[0]>banking[1]&&banking[1]>banking[2]&&banking[2]>0);
 const loss=new Timeline(p);loss.input('law',3);loss.input('move',[1,0]);loss.seek(89);loss.input('move',[0,0]);
 assert.ok(loss.s.carried>0);loss.seek(1550);assert.equal(loss.s.carried+loss.s.bank,0);
 const sneak=new Timeline(p);sneak.input('law',2);sneak.input('mirrorAngle',5);
 assert.ok(!sneak.s.optics.focused);sneak.input('law',4);
 assert.ok(sneak.s.optics.focused&&sneak.values.mirrorAngle===0);
 sneak.input('move',[1,0]);sneak.seek(45);sneak.input('move',[0,-1]);sneak.seek(200);
 assert.ok(sneak.s.attempts>0);
 return {caseId:p.caseId,seed:p.seed,h:H,parameterCount:Object.keys(defs).length,...results,
  demos,banking,caught:sneak.s.attempts,replay:{tick:gold.timeline.end,events:gold.timeline.events.length},
  capture:{tick:frame.tick,elapsed:frame.elapsedMs,left:frame.coyoteLeft,theta:frame.theta,omega:frame.omega,gate:frame.gate,gear:frame.gear}}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify(await unit(),null,2));
