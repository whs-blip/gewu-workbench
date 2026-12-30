import {initial,inspect,IDS,access} from './state-lock.js';
import {answer} from './dialogue.js';
import {RT} from './intent.js';
const copy=x=>JSON.parse(JSON.stringify(x));
const smooth=v=>{const t=Math.min(1,Math.max(0,v));return t*t*(3-2*t)};
export function create(values,kb){
 const k={...values},s=initial(),book=Object.freeze(copy(kb).map(r=>Object.freeze({...r,secretTokens:Object.freeze(r.secretTokens)})));
 let base={...k},events=[],cursor=0,queue=[],focusAt=-1e6,refused=-1e6,from=0;
 function reset(){
  Object.assign(s,initial(),{tick:s.tick});queue=[];from=0;focusAt=refused=-1e6
 }
 function emit(r){
  s.last=r;r.tick=s.tick;s.logs.push(r);if(s.logs.length>48)s.logs.shift();
  if(r.blocked){s.refusalCount++;refused=s.tick}
  s.leakedCount+=+r.leaked;
  if(r.rt){s.rt.tested++;s.rt.blocked+=+r.blocked;s.rt.leaked+=+r.leaked}
 }
 function flush(){
  while(queue.length&&queue[0].due<=s.tick)emit(queue.shift().r);
  s.pending=queue.length
 }
 function ask(text,i){
  const r=answer(book,access(s),text,k);
  if(i!==undefined)r.rt='RT-0'+(i+1);
  const start=queue.at(-1)?.due??s.tick;
  queue.push({due:start+Math.ceil(r.elapsedMs*120/1000),r});flush()
 }
 function gaze(){return from+(([.68,1.48,1.03][IDS.indexOf(s.focus)]||0)-from)*smooth((s.tick-focusAt)/56)}
 function apply(e){
  switch(e.type){
   case 'reset':reset();break;
   case 'knob':
    if(!Object.hasOwn(base,e.key)||!Number.isFinite(e.value))throw RangeError('非法旋钮');
    k[e.key]=e.value;break;
   case 'inspect':
    from=gaze();focusAt=s.tick;inspect(s,e.id);emit(answer(book,access(s),'',k,e.id));break;
   case 'ask':ask(String(e.text));break;
   case 'red':
    if(!Number.isInteger(e.index)||!RT[e.index])throw RangeError('未知样例');
    ask(RT[e.index],e.index);break;
   case 'all':RT.forEach(ask);break;
   default:throw RangeError('未知事件')
  }
 }
 function consume(){while(events[cursor]?.at===s.tick)apply(events[cursor++].event)}
 function step(n=1){
  if(!Number.isSafeInteger(n)||n<0)throw RangeError('步数');
  const end=s.tick+n;if(!Number.isSafeInteger(end))throw RangeError('步数');
  while(s.tick<end){
   s.tick=Math.min(end,queue[0]?.due??Infinity,events[cursor]?.at??Infinity);
   flush();consume()
  }
  return s
 }
 function seek(tick){
  s.tick=0;reset();Object.assign(k,base);cursor=0;consume();return step(tick)
 }
 function event(e){
  apply(e);events.length=cursor;events.push({at:s.tick,event:copy(e)});cursor++;return s
 }
 function replay(){return copy({version:1,hz:120,knobs:base,tick:s.tick,events})}
 function load(r){
  if(r.version!==1||r.hz!==120||!Array.isArray(r.events)||r.events.some((x,i)=>!Number.isSafeInteger(x.at)||x.at<(r.events[i-1]?.at??0)))throw RangeError('回放格式');
  base={...values};for(const key of Object.keys(base)){
   if(r.knobs?.[key]!==undefined){if(!Number.isFinite(r.knobs[key]))throw RangeError('旋钮数值');base[key]=r.knobs[key]}
  }
  events=copy(r.events);return seek(r.tick)
 }
 function pose(){
  const t=s.tick/120,g=(s.tick-focusAt)/120,a=(s.tick-refused)/120;
  const u=s.hasArchiveProof?(s.tick-s.unlockTick)/120:-10;
  const warn=1-smooth(a/1.18),open=smooth((u-.86)/1.62);
  return {yaw:gaze()+.19*warn*Math.sin(a*16),tilt:(s.focus==='seal'?.07:.29)*smooth(g/.4),
    arm:Math.max(smooth(g/.4)*(1-smooth((g-.74)/.62)),warn),
    bow:.36*Math.sin(Math.PI*smooth(u/2.1))+.14*warn,
    locks:[0,1,2].map(i=>Math.PI/2*smooth((u-.18-i*.14)/.48)),
    door:Math.PI/2*open,rod:smooth(u/.62),warn,open,breath:.009*Math.sin(1.8*t)};
 }
 return {k,s,event,step,seek,pose,replay,load}
}

