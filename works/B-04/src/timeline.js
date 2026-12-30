import {check,exact,units,defaults} from '../../../shared/preset.js';
import {H} from '../../../shared/clock.js';
import {SEED} from './parts.js';
export {H,defaults};
const id='B-04';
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
import canonical from '../KNOBS.json' with {type:'json'};
export class Timeline {
 constructor(p){this.reset(p)}
 reset(p){this.tape={version:1,initial:structuredClone(p),events:[],end:0};this.seek(0)}
 due(){
   const {events}=this.tape,first=this.i;
   while(this.i<events.length&&events[this.i].tick<=this.s.tick){
     const {key,value}=events[this.i++];
     this.values[key]=value
   }
   return first!==this.i
 }
 input(key,value){
   check(Object.hasOwn(canonical,key),'未知构件参数');checkNumber(value,canonical[key]);
   check(this.i<199999,'操作记录已满');
   const {events}=this.tape,tick=this.s.tick;
   events.length=this.i;this.tape.end=tick;
   events.push({tick,seq:this.i,key,value});this.due()
 }
 // Wind speed has 0.01 m/s resolution. Sum exact integer centi-units before converting to metres.
 advance(count){
   const s=this.s;
   s.travel+=Math.round(100*this.values.breezeStrength)*count;
   s.wind=s.travel/12000;s.tick+=count
 }
 step(h=H){
   check(h===H,'必须按 1/120 s 积分');
   this.advance(1);this.tape.end=Math.max(this.s.tick,this.tape.end);
   return {hit:null,changed:this.due()}
 }
 seek(tick){
   check(validTick(tick),'时间轴越界');
   this.values={...this.tape.initial.knobs};this.i=0;this.hits=[];this.samples=[];
   this.s={tick:0,theta:0,travel:0,wind:0,hits:0,last:null};
   this.due();
   while(this.s.tick<tick){
     const next=Math.min(tick,this.tape.events[this.i]?.tick??tick);
     this.advance(next-this.s.tick);this.due()
   }
   this.tape.end=Math.max(tick,this.tape.end)
 }
 load(t,defs=canonical){
   exact(t,['version','initial','events','end']);validate(t.initial,defs);
   check(t.version===1&&validTick(t.end)&&Array.isArray(t.events)&&t.events.length<200000,'无效回放');
   let last=0;
   for(const [i,e] of t.events.entries()){
     exact(e,['seq','key','value','tick']);
     check(validTick(e.tick)&&e.seq===i&&e.tick>=last&&e.tick<=t.end,'时序无效');
     check(typeof e.key==='string'&&Object.hasOwn(defs,e.key),'回放参数无效');
     checkNumber(e.value,defs[e.key]);last=e.tick
   }
   this.tape=structuredClone(t);this.seek(0)
 }
}
export const program={
 id,Timeline,preset,validate,resetKey:null,release:()=> '从第零步重新布置',
 recipes:{baseline:{},early:{sunAzimuth:-36,sunElevation:23},late:{sunAzimuth:49,sunElevation:20},
 calm:{breezeStrength:0},study:{tileDensity:.45,bambooLeaves:5500},cut:{radius:2.65,cx:2.8}}
};
