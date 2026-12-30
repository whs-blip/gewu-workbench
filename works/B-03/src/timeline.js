import {check,exact,units,defaults} from '../../../shared/preset.js';
import {H} from '../../../shared/clock.js';
import {RiverFlow,warm} from './fluid.js';
import {checkpoints} from './fluid-cold.js';
export {H,defaults};
const id='B-03',seed=31120;
const G=9.81,L=.36,ZETA=.16,OMEGA=Math.sqrt(G/L);
const fields=['inflowSpeed','viscosity','vorticity'];
const seeds=[...checkpoints,warm];
export const maxTick=4320000;
export const trialStep=.5;
export function checkStep(flow,h){
  const diffusion=flow.viscosity*h/(flow.dx*flow.dx);
  if(!(h>0)||!Number.isFinite(diffusion)||diffusion>.25){
    throw new RangeError('Fo = '+diffusion.toFixed(4)+'，超过 0.25　·　Δt = '+(h*1000).toFixed(2)+' ms')
  }
  if(h!==H)throw new RangeError('子步必须为 1/120 s');
  return diffusion
}
export function freshMotion(version=5){
  return {tick:0,angle:Math.PI/30,rate:0,fall:0,wind:0,S:[0,0,0],C:[0,0,0],version,hits:0,last:null,theta:Math.PI/30}
}
export function acceleration(m,k){
  const t=m.tick*H;
  const gust=k.crossWind*(.75*Math.sin(1.62*t+.4)+.25*Math.sin(4.12*t+1.1));
  return 3.2*gust-2*ZETA*OMEGA*m.rate-OMEGA**2*m.angle
}
export function motionStep(m,k){
  m.rate+=acceleration(m,k)*H;m.angle+=m.rate*H;m.theta=m.angle;
  // Integrate sin(2y₀ + 2 * descent − βt) once for each depth, then apply
  // the initial phase of each snowflake in the vertex stage.
  for(let j=0;j<3;j++){
    const phase=2*m.fall-(1.1+j*.35)*m.tick*H;
    m.S[j]+=k.crossWind*Math.sin(phase)*H;
    m.C[j]+=k.crossWind*Math.cos(phase)*H
  }
  m.wind+=k.crossWind*H;m.fall+=k.snowFallSpeed*H;m.tick++
}
export function preset(defs,knobs){
  return {version:1,caseId:id,seed,units:units(defs),knobs:{...knobs}}
}
function checkNumber(v,d){
  check(Number.isFinite(v)&&v>=d.min&&v<=d.max,d.label+' 超出范围');
  const q=(v-d.min)/d.step;
  check(Math.abs(q-Math.round(q))<1e-6,d.label+' 步长无效')
}
export function validate(p,defs){
  exact(p,['version','caseId','seed','units','knobs']);
  check(p.version===1&&p.caseId===id&&p.seed===seed,'配方版本或案例不符');
  const keys=Object.keys(defs);exact(p.units,keys);exact(p.knobs,keys);
  for(const key of keys){
    check(p.units[key]===defs[key].unit,defs[key].label+' 单位不符');
    checkNumber(p.knobs[key],defs[key])
  }
  return {...p.knobs}
}
const validTick=n=>Number.isInteger(n)&&n>=0&&n<=maxTick;
export class Timeline{
  constructor(p){this.reset(p)}
  reset(p){
    this.tape={version:1,initial:structuredClone(p),events:[],end:0,edition:5};
    this.cache=new Map();this.hits=[];this.seek(0)
  }
  state(s){
    this.s=s;
    Object.defineProperties(s,{flow:{get:()=>this.f},motion:{get:()=>s}})
  }
  edition(v){
    check([1,2,3,5].includes(v),'未知版本');
    this.s.version=this.tape.edition=v
  }
  input(key,value){
    check(Object.hasOwn(this.values,key)&&Number.isFinite(value),'无效物理参数');
    const {events}=this.tape,{tick}=this.s;
    check(this.i<199999,'回放事件过多');
    events.length=this.i;this.tape.end=tick;
    for(const n of this.cache.keys())if(n>=tick)this.cache.delete(n);
    events.push({tick,seq:this.i,key,value});this.due()
  }
  due(){
    let changed=false;
    const {events}=this.tape;
    while(this.i<events.length&&events[this.i].tick<=this.s.tick){
      const {key,value}=events[this.i++];
      if(fields.includes(key)&&value!==this.values[key]){
        this.f.set({[key]:value});
        this.samples=[[this.s.tick,this.f.signal,this.f.peak]]
      }
      this.values[key]=value;changed=true
    }
    return changed
  }
  step(h=H){
    checkStep(this.f,h);
    this.f.step();motionStep(this.s,this.values);
    if(!Number.isFinite(this.f.peak))throw new RangeError('速度场含非有限值');
    const {tick,signal,peak}=this.f;
    this.tape.end=Math.max(this.tape.end,tick);
    this.samples.push([tick,signal,peak]);if(this.samples.length>721)this.samples.shift();
    const changed=this.due();
    if(tick%120===0){
      this.cache.set(tick,this.dump());
      if(this.cache.size>40)this.cache.delete(this.cache.keys().next().value)
    }
    return {hit:null,changed}
  }
  dump(){
    return {s:structuredClone(this.s),values:{...this.values},i:this.i,flow:this.f.dump(),samples:this.samples.map(r=>r.slice())}
  }
  restore(saved){
    this.f.load(saved.flow);this.state(structuredClone(saved.s));
    this.values={...saved.values};this.i=saved.i;this.samples=saved.samples.map(r=>r.slice())
  }
  seek(tick){
    check(validTick(tick),'回放步号超出范围');
    const {initial,events,edition}=this.tape;
    const best=Math.max(-1,...[...this.cache.keys()].filter(n=>n<=tick));
    const reference=fields.every(k=>initial.knobs[k]===warm[k]);
    const limit=events.length?Math.min(tick,events[0].tick):tick;
    const seed=reference&&seeds.findLast(x=>x.tick<=limit);
    if(best>=0&&(!seed||best>=seed.tick)){
      this.restore(this.cache.get(best));this.s.version=edition
    }else{
      this.state(freshMotion(edition));this.i=0;this.values={...initial.knobs};
      if(seed){
        this.f.load(seed);this.samples=seed.history.map(row=>row.slice());
        for(let i=0;i<seed.tick;i++)motionStep(this.s,this.values)
      }else{
        this.f=new RiverFlow(this.values);
        this.samples=[[0,this.f.signal,this.f.peak]]
      }
    }
    this.due();
    while(this.s.tick<tick)this.step();
    this.tape.end=Math.max(this.tape.end,tick)
  }
  load(t,defs){
    exact(t,['version','initial','events','end','edition']);
    check(t.version===1&&validTick(t.end)&&[1,2,3,5].includes(t.edition),'回放版本或时长不符');
    validate(t.initial,defs);
    check(Array.isArray(t.events)&&t.events.length<200000,'事件记录过长');
    let last=0;
    for(const [i,e] of t.events.entries()){
      exact(e,['seq','tick','key','value']);
      check(e.seq===i&&validTick(e.tick)&&e.tick>=last&&e.tick<=t.end,'事件时序错误 #'+i);
      check(typeof e.key==='string'&&Object.hasOwn(defs,e.key),'事件参数无效 #'+i);
      checkNumber(e.value,defs[e.key]);last=e.tick
    }
    this.tape=structuredClone(t);this.cache=new Map();
    // Cached native snapshots are attached by the in-process restore path only.
    // Replay files always resimulate from validated initial conditions.
    if(this.resumeAt)this.cache.set(this.resumeAt.s.tick,this.resumeAt);
    this.seek(0)
  }
}
export const program={
  id,Timeline,preset,validate,resetKey:null,
  release:k=>'重启绕流 · '+k.inflowSpeed+' m/s',
  recipes:{
    baseline:{},
    calm:{inflowSpeed:.4,viscosity:.02,vorticity:0,crossWind:.15,snowFallSpeed:.4},
    wake:{lanternGlow:.7,fogDensity:.018},
    snow:{snowFallSpeed:2.3,crossWind:1.8,lanternGlow:1.62,fogDensity:.045},
    cut:{radius:2.87}
  }
};
