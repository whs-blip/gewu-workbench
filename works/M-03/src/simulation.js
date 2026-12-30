import {H} from '../../../shared/clock.js'
import {reference,rose} from './ledger.js'
const pi=Math.PI
export const hz=1/H
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
export function dialState(index,morph){
 const side=index<12?1:-1,j=index%12
 const start=pi-(j+.5)*pi/6
 const end=pi*.5-(index+.5)*pi/12
 const delta=Math.atan2(Math.sin(end-start),Math.cos(end-start))
 return {angle:start+morph*delta,width:pi/(6+6*morph),cx:side*3.38*(1-morph),
  cy:7.31+.19*morph,z:.31+side*.23*Math.sin(pi*morph),scale:1+.105*morph}
}
export function measure(rows,rate,encoding){
 const k=rate/reference(rows)
 return 1.9*(Math.sqrt(k)*(1-encoding)+k*encoding)
}
const ease=(current,goal,delta)=>{
 if(current===goal)return goal
 return current+clamp(goal-current,-delta,delta)
}
const curve=t=>t*t*(3-2*t)
export function simulation(defs,L,note=()=>{}){
 const defaults=Object.fromEntries(Object.entries(defs).map(([key,d])=>[key,d.default]))
 const k={},lift=Array(24)
 let tick,events=[],cursor,phase,tour,tamper,plane,layout,encoding,air
 function reset(){
  Object.assign(k,defaults)
  tick=cursor=phase=tour=tamper=plane=0
  layout=k.layoutMode;encoding=k.encodingMode;air=+(k.monthIndex>=12)
  lift.fill(0);lift[k.monthIndex]=1
 }
 reset()
 function selected(i,audible){
  k.monthIndex=i
  if(audible&&!tamper)note(i)
 }
 function normalize(key,value){
  const d=Object.hasOwn(defs,key)?defs[key]:['tour','plane','tamper'].includes(key)?{min:0,max:1,step:1}:null
  if(!d||!Number.isFinite(value))throw Error('未知事件或参数错误')
  return +clamp(d.min+Math.round((value-d.min)/d.step)*d.step,d.min,d.max).toFixed(6)
 }
 function apply(key,value,audible){
  if(key==='tour'){
   tour=value&&!tamper?1:0;phase=0
   if(tour)selected(0,audible)
  }else if(key==='tamper'){
   tamper=value;if(tamper)tour=0
   if(!!value!==L.view().tampered)value?L.tamper():L.restore()
  }else if(key==='plane')plane=value
  else if(key==='monthIndex'){tour=0;phase=0;selected(value,audible)}
  else k[key]=value
 }
 function send(key,value){
  value=normalize(key,value)
  if(key==='monthIndex'&&k[key]===value&&!tour)return
  events.length=cursor
  events.push({at:tick,key,value});cursor++
  apply(key,value,true)
 }
 function execute(audible){
  while(cursor<events.length&&events[cursor].at===tick){
   const {key,value}=events[cursor++];apply(key,value,audible)
  }
 }
 function step(n=1,audible=true){
  for(let i=0;i<n;i++){
   tick++
   if(tour){
    phase+=k.sonifyTempo
    if(phase>=hz){
     phase-=hz
     if(k.monthIndex===23){tour=0;phase=0}
     else selected(k.monthIndex+1,audible)
    }
   }
   layout=ease(layout,k.layoutMode,H/1.05)
   encoding=ease(encoding,k.encodingMode,H/.64)
   air=ease(air,+(k.monthIndex>=12),H/.73)
   for(let i=0;i<24;i++)lift[i]=ease(lift[i],+(i===k.monthIndex),H/.135)
   // send 在当前步结束后记录输入。回放也应在本步插值完成后执行。
   execute(audible)
  }
 }
 function seek(to){
  if(!Number.isSafeInteger(to)||to<0||to>hz*60*120)throw Error('回放时长须在两小时内')
  reset()
  if(L.view().tampered)L.restore()
  execute(false);step(to,false)
 }
 function replay(){return {version:1,hz,tick,events:structuredClone(events)}}
 function load(r){
  if(r.version!==1||r.hz!==hz||!Array.isArray(r.events)||!Number.isSafeInteger(r.tick)||r.tick<0||r.tick>hz*7200)throw Error('回放版本或时长不符')
  const list=r.events.map(({at,key,value},i)=>{
   if(!Number.isSafeInteger(at)||at<(r.events[i-1]?.at||0)||at>hz*7200||normalize(key,value)!==value)throw Error('回放参数超出范围')
   return {at,key,value}
  })
  events=list;seek(r.tick)
 }
 function view(){
  const index=k.monthIndex,month=L.rows[index],status=L.view(),d=curve(encoding)
  const v1=reference(L.rows),v2=month['Disease.rate'],kRatio=v2/v1
  const a=measure(L.rows,v2,d)/1.9
  const lf=kRatio===1?null:(a*a-1)/(kRatio-1)
  return {tick,index,month,phase,tour,plane,tamper:status.tampered,hash:status.hash,layout:curve(layout),
   encoding:d,air:curve(air),lf,lift:lift.map(curve),linearLF:rose(v1,v2,1).lf}
 }
 return {k,step,send,view,seek,replay,load,get end(){return events.at(-1)?.at??0}}
}
