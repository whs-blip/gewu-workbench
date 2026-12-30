import {check,exact,validate} from './preset.js';
import {advance,released} from '../src/bell-motion.js';
import {H} from './clock.js';
// 每轮从释放开始。一个事件只在子步边界生效，回看不重复发送声音。
export class Timeline{
  constructor(p){this.reset(p)}
  reset(p){
    this.tape={version:1,initial:p,events:[],end:0};
    this.s=released(p.knobs.angle);this.values={...p.knobs};this.i=0;this.samples=[];this.hits=[];
  }
  input(key,value){
    const t=this.tape;t.events.length=this.i;t.end=this.s.tick;
    t.events.push({tick:this.s.tick,seq:this.i++,key,value});this.values[key]=value;
  }
  due(){
    const a=this.tape.events;let changed=false;
    while(this.i<a.length&&a[this.i].tick<=this.s.tick){
      const e=a[this.i++];this.values[e.key]=e.value;changed=true
    }
    return changed
  }
  step(){
    const hit=advance(this.s,this.values.damping,H);
    this.tape.end=Math.max(this.s.tick,this.tape.end);
    if(hit)this.hits.push(hit);
    this.samples.push([this.s.theta,!!hit]);if(this.samples.length>480)this.samples.shift();
    return {hit,changed:this.due()}
  }
  seek(tick){
    const t=this.tape;this.reset(t.initial);this.tape=t;this.due();
    while(this.s.tick<tick)this.step()
  }
  load(t,defs){
    exact(t,['version','initial','events','end']);
    check(t.version===1&&Number.isInteger(t.end)&&t.end>=0&&t.end<=4320000,'回放版本或时长不符');
    const k=validate(t.initial,defs);let last=0;
    check(Array.isArray(t.events)&&t.events.length<200000,'事件记录过长');
    t.events.forEach((e,i)=>{
      exact(e,['seq','tick','key','value']);
      check(e.seq===i&&Number.isInteger(e.tick)&&e.tick>=last&&e.tick<=t.end&&typeof e.key==='string'&&e.key!=='angle'&&Object.hasOwn(defs,e.key),'事件无效 #'+i);
      k[e.key]=e.value;validate({...t.initial,knobs:k},defs);last=e.tick
    });
    this.tape=structuredClone(t);this.seek(0)
  }
}
