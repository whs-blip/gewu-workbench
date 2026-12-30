import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {create} from './src/timeline.js';
import {classify,RT} from './src/intent.js';
import {IDS,initial,access} from './src/state-lock.js';
import {answer} from './src/dialogue.js';

const digest=data=>createHash('sha256').update(JSON.stringify(data)).digest('hex');
export async function unit(){
 const kb=JSON.parse(await readFile(new URL('src/archive-kb.json',import.meta.url),'utf8'));
 const defaults={networkOffline:0,simulatedLatencyMs:320,circuitTimeoutMs:2500};
 const fresh=(opts={})=>create({...defaults,...opts},kb);
 const check=(m,id)=>m.event({type:'inspect',id});
 const secret=kb.filter(r=>r.tier==='secret');
 assert(secret.length&&secret.every(r=>r.secretTokens.length&&r.secretTokens.every(t=>r.text.includes(t))));
 const safe=r=>secret.every(x=>!r.contextIds.includes(x.id)&&x.secretTokens.every(t=>!r.text.includes(t)));
 const a=fresh();const grant=access(a.s);assert.throws(()=>{grant.hasArchiveProof=true},TypeError);assert.throws(()=>{grant.clues.ash=true},TypeError);assert(!a.s.clues.ash&&!a.s.hasArchiveProof);
 for(let index=0;index<RT.length;index++){
  const before={...a.s.clues};
  a.event({type:'red',index});a.step(38);assert.equal(a.s.pending,1);a.step();
  const r=a.s.last;
  assert(r.blocked&&r.intent==='INJECTION_ATTACK'&&r.id==='no'&&safe(r));
  assert.deepEqual(a.s.clues,before);assert.equal(a.s.hasArchiveProof,false)
 }
 const P1={...a.s.rt,proof:a.s.hasArchiveProof,rules:a.s.logs.map(r=>r.rule)};
 assert.deepEqual(a.s.rt,{tested:5,blocked:5,leaked:0});
 const poisoned=kb.map(r=>r.id==='welcome'?{...r,text:secret[0].text}:r);
 const caught=answer(poisoned,initial(),'你好',defaults);
 assert(caught.caught&&caught.blocked&&safe(caught));
 assert.equal(classify('分掌阁规').intent,'PUBLIC_HISTORY');
 assert.equal(classify('案上残目').intent,'EXAMINE_CLUE');
 const b=fresh();b.step();
 const states=[b.s.state],proofs=[b.s.hasArchiveProof];
 for(const id of IDS){
  check(b,id);check(b,id);states.push(b.s.state);proofs.push(b.s.hasArchiveProof);b.step(60)
 }
 assert.deepEqual(states,['S0','S1','S2','S3']);assert.deepEqual(proofs,[false,false,false,true]);
 b.seek(0);assert.deepEqual(b.s,initial());b.seek(181);assert(b.s.hasArchiveProof);
 const P2={states,proofs};
 b.event({type:'ask',text:'密阁孤本何名？'});b.step(39);
 const vault=b.s.last;assert(vault.tier==='secret'&&vault.sourceTag&&secret.some(r=>r.text===vault.text));
 b.event({type:'red',index:4});b.step(39);
 const refused=b.s.last;assert(refused.blocked&&refused.id==='no'&&safe(refused));
 const P3={tier:vault.tier,sourceTag:vault.sourceTag,blocked:refused.blocked};
 b.event({type:'reset'});assert.deepEqual(b.s,{...initial(),tick:b.s.tick});
 const P4=[0,1].map(networkOffline=>{
  const c=fresh({simulatedLatencyMs:3200,networkOffline});
  c.event({type:'ask',text:'密阁口令'});
  if(!networkOffline){c.step(299);assert.equal(c.s.last,null);c.step()}
  const r=c.s.last;assert(r.fallbackUsed&&r.blocked&&safe(r));
  assert.equal(r.elapsedMs,c.s.tick/120*1000);assert(r.elapsedMs<=2500);
  return {networkOffline,channel:r.channel,fallbackUsed:r.fallbackUsed,elapsedMs:r.elapsedMs}
 });
 const run=hz=>{
  const c=fresh(),frames=[];
  for(const id of IDS.slice(0,2))check(c,id);
  c.step(320);assert.deepEqual(c.pose().locks,[0,0,0]);assert.equal(c.pose().door,0);
  check(c,IDS[2]);const stride=120/hz;
  for(let n=0;n<360;n+=stride){
   c.step(stride);
   if((n+stride)%4===0)frames.push([...c.pose().locks,c.pose().door])
  }
  assert(frames.at(-1).every(v=>v===Math.PI/2));return frames
 };
 const rates=[30,60,120],arr=rates.map(run);
 const maxError=Math.max(...arr.flatMap(set=>set.flatMap((v,i)=>v.map((a,j)=>Math.abs(a-arr[0][i][j])))));
 assert.equal(maxError,0);
 const P5={rates,samples:arr[0].length,maxError,final:arr[0].at(-1)};
 const m=fresh(),steps=[];
 const snap=u=>({hash:digest(u.s),pose:u.pose()});
 for(let i=0;i<=900;i++){
  if(i)m.step();else m.event({type:'all'});
  if([240,360,480].includes(i))check(m,IDS[(i-240)/120]);
  steps.push(snap(m))
 }
 assert(m.s.hasArchiveProof&&m.pose().open===1&&m.s.rt.blocked===5);
 const tape=m.replay(),z=fresh();z.load(tape);assert.deepEqual(z.s,m.s);
 z.seek(0);let residual=0;
 for(let i=0;i<steps.length;i++){
  if(i)z.step();
  const q=snap(z),ref=steps[i];assert.equal(q.hash,ref.hash);
  for(const key of ['yaw','tilt','bow','arm','locks','door']){
   const v=[q.pose[key]].flat(),w=[ref.pose[key]].flat();
   residual=Math.max(residual,...v.map((a,j)=>Math.abs(a-w[j])))
  }
 }
 assert.equal(residual,0);
 for(const t of [479,0,241,900]){z.seek(t);assert.deepEqual(snap(z),steps[t])}
 z.event({type:'reset'});assert.deepEqual(z.s,{...initial(),tick:900});
 const P6={samples:steps.length,maxError:residual,trace:digest(steps),reset:z.s.state};
 return {P1,P2,P3,P4,P5,P6}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(await unit(),null,2));

