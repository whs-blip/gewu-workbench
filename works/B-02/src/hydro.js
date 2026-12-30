// B-02. Volumes in m³, flows in m³/s, depths in mm. SI Manning equation.
import {exact,check,units} from '../../../shared/preset.js';
import {H} from '../../../shared/clock.js';

export const hz=1/H, area=12.6*12.2, bedArea=.4*area, thickness=.45, porosity=.32;
export const storage=bedArea*porosity*thickness, tau=45, D=.15, slope=.0015, n=.013;
export const Qfull=Math.PI*D**2/4*(D/4)**(2/3)*Math.sqrt(slope)/n;
export const maxTick=4320000;
const id='B-02', seed=126122;

// Circular segment with wetted angle a, A/Afull=(a−sin a)/(2π), R/Rfull=1−sin(a)/a.
// Take the first free-surface root, before the maximum-discharge branch.
export function pipeDepth(use){
  check(Number.isFinite(use)&&use>=0&&use<=1,'无效管流利用率');
  if(use===0)return 0;
  let lo=0,hi=1.5*Math.PI;
  for(let i=0;i<38;i++){
    const a=(lo+hi)/2,w=a-Math.sin(a);
    if((w/(2*Math.PI))*(w/a)**(2/3)<use)lo=a;else hi=a
  }
  return .5*(1-Math.cos((lo+hi)/4))
}

export function initialState(){
  return {
    tick:0, inlet:0, surface:0, bed:0, out:0, surfaceMm:0, bedHeadMm:0, bedRatio:0,
    flowIn:0, flowBed:0, q:0, use:0, peakUse:0, error:0, maxLoss:0,
    warningTick:null, satTick:null, stage:0, hits:0, last:null, theta:0,
    get pipeFill(){return pipeDepth(this.use)}
  }
}

// The timestep uses the previous surface store to evaluate the outgoing flow.
// Full bed rejection immediately remains on the surface. Rain streaks are cosmetic.
export function advance(s,k){
  const I=area*k.rainRateMmHr/3600000, cap=Qfull*k.culvertCapacity;
  const dv=I/hz, take=Math.min(dv*k.permeability,Math.max(0,storage-s.bed));
  const q=Math.min(s.surface/tau,cap);
  s.tick++;
  s.inlet+=dv;s.bed+=take;s.surface+=dv-take-q/hz;s.out+=q/hz;
  s.flowIn=I;s.flowBed=take*hz;s.q=q;s.use=q/cap;
  s.surfaceMm=1000*s.surface/area;
  s.bedHeadMm=1000*s.bed/(bedArea*porosity);s.bedRatio=s.bed/storage;
  if(s.warningTick===null&&s.use>=.95)s.warningTick=s.tick;
  if(s.satTick===null&&s.bed>=storage)s.satTick=s.tick;
  s.peakUse=Math.max(s.peakUse,s.use);
  s.error=Math.abs(s.inlet-s.bed-s.surface-s.out);s.maxLoss=Math.max(s.maxLoss,s.error);
  return s
}

export function preset(defs,knobs){
  return {version:1,caseId:id,seed,units:units(defs),knobs:{...knobs}}
}
function validateValue(v,d){
  check(Number.isFinite(v)&&v>=d.min&&v<=d.max,d.label+' 范围无效');
  const count=(v-d.min)/d.step;
  check(Math.abs(count-Math.round(count))<1e-6,d.label+' 步长无效')
}
export function validate(p,defs){
  exact(p,['version','caseId','seed','units','knobs']);
  check(p.version===1&&p.caseId===id&&p.seed===seed,'配方不属于当前版本的海绵城市');
  const keys=Object.keys(defs);exact(p.units,keys);exact(p.knobs,keys);
  for(const key of keys){
    check(p.units[key]===defs[key].unit,defs[key].label+' 单位不符');
    validateValue(p.knobs[key],defs[key])
  }
  return {...p.knobs}
}
const validTick=v=>Number.isInteger(v)&&v>=0&&v<=maxTick;
export class Timeline{
  constructor(p){this.reset(p)}
  reset(p){
    this.tape={version:1,initial:structuredClone(p),events:[],end:0};
    this.rewind()
  }
  rewind(){
    this.values={...this.tape.initial.knobs};this.s=initialState();this.i=0;
    this.modeTick=0;this.samples=[];this.hits=[];this.due()
  }
  due(){
    const {events}=this.tape,{s,values}=this;let changed=false;
    while(this.i<events.length&&events[this.i].tick<=s.tick){
      const {key,value}=events[this.i++];
      if(key==='contractMode'&&values[key]!==value)this.modeTick=s.tick;
      values[key]=value;changed=true
    }
    s.stage=values.contractMode?1+Math.min(2,Math.floor((s.tick-this.modeTick)/(2*hz))):0;
    return changed
  }
  input(key,value){
    check(Object.hasOwn(this.values,key)&&Number.isFinite(value),'未知参数或数值无效');
    const {events}=this.tape;
    check(this.i<199999,'回放事件达到上限');
    // Editing in the past branches the history at the current tick.
    events.length=this.i;this.tape.end=this.s.tick;
    events.push({tick:this.s.tick,seq:this.i,key,value});this.due()
  }
  step(){
    const s=advance(this.s,this.values);
    this.tape.end=Math.max(this.tape.end,s.tick);
    const changed=this.due();
    if(s.tick%hz===0){
      this.samples.push([s.tick,s.surface,s.bed,s.out,s.use]);
      if(this.samples.length>1800)this.samples.shift()
    }
    return {hit:null,changed}
  }
  seek(tick){
    check(validTick(tick),'回放步号超出范围');
    this.rewind();
    while(this.s.tick<tick)this.step()
  }
  load(t,defs){
    exact(t,['version','initial','events','end']);
    check(t.version===1&&validTick(t.end),'回放版本或时长不符');
    validate(t.initial,defs);
    check(Array.isArray(t.events)&&t.events.length<200000,'事件记录过长');
    let last=0;
    for(const [i,e] of t.events.entries()){
      exact(e,['seq','tick','key','value']);
      check(e.seq===i&&Number.isInteger(e.tick)&&e.tick>=last&&e.tick<=t.end,'事件时序错误 #'+i);
      check(typeof e.key==='string'&&Object.hasOwn(defs,e.key),'事件参数无效 #'+i);
      validateValue(e.value,defs[e.key]);last=e.tick
    }
    this.tape=structuredClone(t);this.rewind()
  }
}

export const program={
  id,Timeline,preset,validate,resetKey:null,
  release:v=>'从干燥地表开始降雨 · '+v.rainRateMmHr+' mm/h',
  recipes:{
    baseline:{},quiet:{permeability:.95},clean:{permeability:.05},
    cut:{cx:1.1,cy:-1.35,cz:3.2,radius:4.4},
    storm:{rainRateMmHr:220,permeability:.05,poolCap:6000},
    drift:{contractMode:1}
  }
};
