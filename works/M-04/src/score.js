import {H} from '../../../shared/clock.js'
import {sha256} from '../../../vendor/sha256/sha256.js'
import {evaluate} from './ergo.js'

export const hz=1/H,period=48*hz
export const acts=['静场','尺幅','共振','留白'],anchors=[0,35,69,100],tracks=['镜头','幕面','天光','声景']
export const windows=anchors.slice(0,-1).flatMap((p,i)=>tracks.map((track,j)=>({
 track,from:acts[i],to:acts[i+1],begin:p+3+j*6,end:p+8+j*6
})))
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
const keyframes=[
 [10.81,11.35,25.38, 0,.65,-.54,.57,149,.25],
 [9.70,10.5,24.55, 0,.48,-.55,1.06,183,.52],
 [7.2,9.6,24.3, 0,.59,-.7,1.28,228,.75],
 [5.2,11.42,25.15, 0,.58,-.64,.69,131,.28]
]
export const phaseAt=t=>50-50*Math.cos(2*Math.PI*(t%period)/period)
export function score(p){
 const weights=tracks.map((name,j)=>windows.reduce((v,w,i)=>v+(i%4===j?smooth((p-w.begin)/(w.end-w.begin)):0),0))
 function read(j,c){
  const w=weights[j],i=Math.min(2,Math.floor(w))
  return keyframes[i][c]+(keyframes[i+1][c]-keyframes[i][c])*(w-i)
 }
 const eye=[0,1,2].map(i=>read(0,i)),target=[3,4,5].map(i=>read(0,i))
 return {p,weights,eye,target,act:Math.round(weights[1]),screen:weights[1],light:read(2,6),pitch:read(3,7),reverb:read(3,8)}
}
export function simulation(defs){
 const defaults=Object.fromEntries(Object.entries(defs).map(([id,d])=>[id,d.default]))
 const k={},events=[]
 let tick,cursor,start,plane
 function init(){Object.assign(k,defaults);tick=cursor=start=plane=0}
 init()
 function normalize(key,value){
  const d=Object.hasOwn(defs,key)?defs[key]:key==='plane'?{min:0,max:1,step:1}:null
  if(!d||!Number.isFinite(value))throw Error('参数错误')
  return +Math.min(d.max,Math.max(d.min,d.min+Math.round((value-d.min)/d.step)*d.step)).toFixed(6)
 }
 function apply(key,value){
  if(key==='plane'){plane=value;return}
  if(key==='kioskMode'&&value!==k.kioskMode){
   if(value)start=tick
   else k.scrollProgress=+phaseAt(tick-start).toFixed(1)
  }
  if(key==='scrollProgress')k.kioskMode=0
  k[key]=value
 }
 function send(key,value){
  value=normalize(key,value)
  events.length=cursor
  events.push({at:tick,key,value});cursor++;apply(key,value)
 }
 function execute(){
  while(cursor<events.length&&events[cursor].at===tick){
   const e=events[cursor++];apply(e.key,e.value)
  }
 }
 function step(n=1){for(let j=0;j<n;j++){tick++;execute()}}
 function check(t){if(!Number.isSafeInteger(t)||t<0||t>hz*7200)throw Error('支持两小时内的时间轴')}
 function seek(t){
  check(t);init()
  while(cursor<events.length&&events[cursor].at<=t){tick=events[cursor].at;execute()}
  tick=t
 }
 function replay(){return {version:1,hz,tick,events:structuredClone(events)}}
 function load(r){
  if(r.version!==1||r.hz!==hz||!Array.isArray(r.events))throw Error('回放格式无效')
  check(r.tick)
  const list=r.events.map(({at,key,value},i)=>{
   check(at)
   if(at<(r.events[i-1]?.at??0)||normalize(key,value)!==value)throw Error('事件次序或数值越界')
   return {at,key,value}
  })
  events.length=0;for(const e of list)events.push(e)
  seek(r.tick)
 }
 function view(){
  const phase=k.kioskMode?(tick-start)%period:tick%period
  const progress=k.kioskMode?phaseAt(phase):k.scrollProgress
  return {tick,phase,plane,progress,...score(progress),...evaluate(k)}
 }
 return {k,view,send,step,seek,load,replay,get end(){return events.at(-1)?.at??0}}
}
export const identity=Object.freeze({id:'M-04',version:'R1',screen:[4.4,2.1,.95,-4.68],acts,anchors,windows,keyframes})
export function stateHash(k,v,assets){
 const {kioskMode,scrollProgress,...shared}=k
 return sha256(JSON.stringify({identity,assets,shared,progress:v.progress,phase:v.phase,plane:v.plane,pose:v.eye,target:v.target,weights:v.weights}))
}
export function marks(id){
 return {Label:'1',ContentProducer:'OpenAI',ProduceID:id,ReservedCode1:'',ContentPropagator:'OpenAI',PropagateID:id,ReservedCode2:''}
}
export const explicit='AI 生成 · 教学演示'
export const labelInfo=id=>({standard:'GB 45438—2025',explicit,implicit:{AIGC:marks(id)},review:'教学文件字段自检，发行主体和传播编号需按实际发布复核'})
export function sheet(k,v,assets){
 const hash=stateHash(k,v,assets)
 const at=p=>Math.round(Math.acos(1-p/50)/(2*Math.PI)*period)
 return {title:'清水美术馆 · 狭缝光与具身工效舱',...identity,assetHash:sha256(JSON.stringify(assets)),assets,stateHash:hash,
  output:{width:3840,height:2160,fps:60,hz,ticks:period,ticksPerFrame:hz/60,frames:period/2,periodSeconds:period/hz},
  current:{mode:k.kioskMode?'kiosk':'interactive',tick:v.tick,phase:v.phase,plane:v.plane,progress:v.progress,knobs:{...k}},
  cues:windows.map(w=>({...w,forward:[at(w.begin),at(w.end)],reverse:[period-at(w.end),period-at(w.begin)]})),
  cycle:'p = 50 - 50 cos(2π tick / '+period+')',disclosure:labelInfo('M04-'+hash.slice(0,20))}
}
