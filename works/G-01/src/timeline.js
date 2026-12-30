import {check,exact,units,defaults} from '../../../shared/preset.js';
import {H} from '../../../shared/clock.js';
import {initial,input,step} from './mechanics.js';
import canonical from '../KNOBS.json' with {type:'json'};
export {H,defaults};
const id='G-01',SEED=501;
export const maxTick=4320000;
const validTick=n=>Number.isInteger(n)&&n>=0&&n<=maxTick;

export function preset(defs,knobs){
 return {version:1,caseId:id,seed:SEED,units:units(defs),knobs:{...knobs}}
}
function checkNumber(v,d){
 check(Number.isFinite(v)&&v>=d.min&&v<=d.max,d.label+' 超出范围');
 const q=(v-d.min)/d.step;
 check(Math.abs(q-Math.round(q))<1e-6,d.label+' 步长无效')
}
export function validate(p,defs){
 exact(p,['version','caseId','seed','units','knobs']);
 check(p.version===1&&p.caseId===id&&p.seed===SEED,'配方版本或案例不符');
 const keys=Object.keys(defs);exact(p.units,keys);exact(p.knobs,keys);
 for(const key of keys){
  check(p.units[key]===defs[key].unit,defs[key].label+' 单位不符');
  checkNumber(p.knobs[key],defs[key])
 }
 return {...p.knobs}
}

function eventOK(key,v,defs){
 if(Object.hasOwn(defs,key)){checkNumber(v,defs[key]);return}
 const index=n=>Number.isInteger(n)&&n>=0&&n<=2;
 const pair=Array.isArray(v)&&v.length===2;
 const valid=key==='law'? Number.isInteger(v)&&v>=1&&v<=5:
  key==='move'? pair&&v.every(n=>Number.isFinite(n)&&Math.abs(n)<=1):
  key==='turn'? v===1||v===-1:key==='action'?v===1:
  key==='select'||key==='camera'? index(v):
  key==='mirror'? pair&&index(v[0])&&Number.isFinite(v[1])&&Math.abs(v[1])<=90:false;
 check(valid,'无效机关控制 '+key)
}

export const captureTick=56;
function plan(law,photo){
 const events=[];
 function set(tick,key,value){events.push({seq:events.length,tick,key,value})}
 function move(t,x,z){set(t,'move',[x,z])}
 set(0,'law',law);
 const action=t=>set(t,'action',1);
 let end;
 if(law===1){
   move(0,1,0);
   if(photo)end=captureTick;
   else{
     for(const t of [56,118,196])action(t);
     move(264,0,0);end=315
   }
 }else if(law===2){
   action(16);
   for(let i=0;i<18;i++)set(32+i*4,'turn',1);
   action(124);
   for(let i=0;i<24;i++)set(140+i*4,'turn',-1);
   end=400
 }else if(law===3){
   set(0,'turn',-1);move(0,1,0);move(147,-1,0);
   set(230,'turn',1);move(300,0,0);action(321);end=360
 }else if(law===4){
   action(8);action(92);
   move(120,-1,0);move(165,0,-1);move(313,1,0);move(358,0,-1);move(400,0,0);end=455
 }else{
   for(const t of [86,206,300,398,501,600])action(t);
   end=650
 }
 return {version:1,initial:preset(canonical,defaults(canonical)),events,end}
}

export class Timeline{
 constructor(p){this.reset(p)}
 reset(p){
   this.tape={version:1,initial:structuredClone(p),events:[],end:0};
   this.cache=new Map();this.rewind()
 }
 rewind(){
   this.i=0;this.hits=[];this.values={...this.tape.initial.knobs};
   this.s=initial(this.values);this.samples=[];this.observe()
 }
 observe(){
   const s=this.s;
   if(this.samples.at(-1)?.[0]===s.tick)this.samples.pop();
   this.samples.push([s.tick,s.theta,s.omega,s.coyoteLeft,s.offsetMs]);
   if(this.samples.length>721)this.samples.shift()
 }
 input(key,value){
   eventOK(key,value,canonical);
   const {tick}=this.s,{events}=this.tape;
   check(this.i<199999,'回放事件过多');
   events.length=this.i;this.tape.end=tick;
   for(const n of this.cache.keys())if(n>=tick)this.cache.delete(n);
   events.push({seq:this.i,tick,key,value:structuredClone(value)});this.due();this.observe()
 }
 due(){
   const {events}=this.tape;
   let changed=false;
   while(this.i<events.length&&events[this.i].tick<=this.s.tick){
     const {key,value}=events[this.i++];
     input(this.s,this.values,key,value);changed=true
   }
   return changed
 }
 step(h=H){
   check(h===H,'固定子步为 1/120 s');
   step(this.s,this.values);
   const changed=this.due();
   this.tape.end=Math.max(this.tape.end,this.s.tick);this.observe();
   if(this.s.tick%120===0){
     this.cache.set(this.s.tick,structuredClone({s:this.s,i:this.i,values:this.values,samples:this.samples}));
     if(this.cache.size>8)this.cache.delete(this.cache.keys().next().value)
   }
   return {hit:null,changed}
 }
 seek(tick){
   check(validTick(tick),'回放步号超出范围');
   const best=Math.max(-1,...[...this.cache.keys()].filter(n=>n<=tick));
   if(best<0)this.rewind();else Object.assign(this,structuredClone(this.cache.get(best)));
   this.due();this.observe();
   while(this.s.tick<tick)this.step()
 }
 load(t,defs=canonical){
   exact(t,['version','initial','events','end']);
   check(t.version===1&&validTick(t.end),'回放版本或时长不符');
   validate(t.initial,defs);
   check(Array.isArray(t.events)&&t.events.length<200000,'回放事件过多');
   let last=0;
   for(const [i,e] of t.events.entries()){
     exact(e,['seq','tick','key','value']);
     check(e.seq===i&&validTick(e.tick)&&e.tick>=last&&e.tick<=t.end,'回放事件时序错误 #'+i);
     check(typeof e.key==='string','事件键错误');eventOK(e.key,e.value,defs);last=e.tick
   }
   this.tape=structuredClone(t);this.cache=new Map();this.seek(0)
 }
 demo(law=this.s.law){eventOK('law',law,canonical);this.load(plan(law,false));return this.tape.end}
 capture(){this.load(plan(1,true));this.seek(captureTick);return this.s}
}

export const program={
 id,Timeline,preset,validate,resetKey:null,
 release:()=> '机关石苑 · 从起点重排',
 recipes:{
   baseline:{},
   grace:{coyoteMs:200,fallGravityScale:1.35},
   agile:{coyoteMs:50,fallGravityScale:2.7,lanternFn:3},
   critical:{lanternZeta:1},
   trail:{lanternZeta:1.5,lanternFn:1.5},
   cut:{radius:3.2,cx:.3}
 }
};
