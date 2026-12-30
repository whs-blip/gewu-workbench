import {fly} from './flight.js';
import {validate,exact,check} from '../shared/preset.js';
export const hz=120;
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export function smooth(a,b,t){const u=clamp((t-a)/(b-a));return u*u*(3-2*u)}
export function phase(t){
  return t<35?'ride':t<80?'watch':t<110?'flight':t<130?'return':t<145?'swap':t<180?'review':'ending'
}
const mix=(a,b,v)=>a.map((x,i)=>x+(b[i]-x)*v);
const dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
// Round every corner with a quadratic arc, then advance by arc length.
function travel(points){
  const path=[points[0]],lengths=[0];
  function push(p){
    const d=lengths.at(-1)+dist(path.at(-1),p);
    path.push(p);lengths.push(d)
  }
  for(let i=1;i<points.length-1;i++){
    const v=points[i],before=points[i-1],after=points[i+1];
    const r=Math.min(2.9,dist(before,v)/2,dist(after,v)/2);
    const a=mix(v,before,r/dist(before,v)),b=mix(v,after,r/dist(after,v));
    push(a);
    for(let j=1;j<=16;j++){const u=j/16;push(mix(mix(a,v,u),mix(v,b,u),u))}
  }
  push(points.at(-1));
  const distance=lengths.at(-1);
  function sample(t){
    const d=clamp(t/20)*distance;
    let i=0;while(i<path.length-2&&d>lengths[i+1])i++;
    return mix(path[i],path[i+1],(d-lengths[i])/(lengths[i+1]-lengths[i]))
  }
  return {path,distance,sample}
}
const direct=[[0,34],[0,-10],[-30,-10]];
const base=travel(direct).distance;
export function route(closed,mark){
  // A real road graph with an early wrong alley, one direct link, and the north loop.
  const light=i=>!closed.includes(i);
  const rightTurn=light(3)||(mark===2&&(light(2)&&light(4)));
  let points=direct;
  if(!rightTurn)points=mark===1?[[0,34],[0,10],[-24,10],[-24,30],[0,30],[0,-10],[-30,-10]]:
    [[0,34],[0,-30],[-24,-30],[-24,-10],[-30,-10]];
  const ride=travel(points);
  ride.detour=ride.distance-base;
  const corner=mark===1&&!rightTurn?10:-10;
  const t=20*(34-corner)/ride.distance;
  ride.events=[{time:0,text:'渡口出发，记忆标记在第'+mark+'个路口'},
    {time:t,text:(light(3)?'圆窗亮着，认出转弯处':rightTurn?'圆窗熄灭，凭第二路口记忆与邻铺辨路':mark===1?'圆窗熄灭，误入南巷后折回':'路标不足，错过横街，绕行北堤')},
    {time:20,text:'进巷，实际骑行 '+ride.distance.toFixed(1)+' m，绕行 '+ride.detour.toFixed(1)+' m'}];
  return ride
}
export function run(closed,mark,k){
  return {closed:closed.slice().sort(),ride:route(closed,mark),flight:fly(closed,k.wind,k.attraction)}
}
export const limit=180*hz;
export const empty=()=>({mark:0,a:[],b:[],remove:-1,side:0});
function apply(s,{type,value:v,tick}){
  const t=tick/hz;
  if(type==='mark'){
    check(t>=12&&t<35&&[1,2].includes(v),'只能在认路时标记路口');s.mark=v
  }else if(type==='lane'){
    check(t<30&&[-1,0,1].includes(v),'骑行方向无效');s.side=v
  }else{
    check(Number.isInteger(v)&&v>=0&&v<6,'窗号无效');
    if(type==='blind'){
      check(t>=46&&t<80,'未到落帘时段');
      if(s.a.includes(v))s.a=s.a.filter(i=>i!==v);
      else{check(s.a.length<3,'已落三帘，先点一扇已落的窗收回');s.a.push(v)}
    }else{
      check(type==='swap'&&t>=130&&t<145,'换窗时段无效');
      if(s.a.includes(v)){
        s.remove=s.remove===v?-1:v;s.b=[]
      }else{
        check(s.remove>=0,'先选一扇已落帘的窗重新点亮');
        s.b=[...s.a.filter(i=>i!==s.remove),v]
      }
    }
  }
}
export function block(s,tick){
  if(tick>=35*hz&&!s.mark)return '选择要记下的路口';
  if(tick>=80*hz&&s.a.length!==3)return '请落下三扇窗帘';
  if(tick>=145*hz&&s.b.length!==3)return '请选择一开一关';
  return ''
}
export function tape(events,tick){
  const s=empty();
  for(const e of events){if(e.tick>tick)break;apply(s,e)}
  return s
}
function blindPosition(track,tick){
  const m=track.findLast(change=>change.tick<=tick);
  return m?m.from+(m.to-m.from)*smooth(0,.72,(tick-m.tick)/hz):0
}
// Each blind keeps its own transition history. A reversal starts at the
// current fabric position, even after a replay seek or a fast second click.
function blindTracks(events){
  const tracks=Array.from({length:6},()=>[]),s=empty();
  for(const e of events){
    if(e.type!=='blind'&&e.type!=='swap')continue;
    apply(s,e);
    const closed=s.b.length?s.b:s.a.filter(i=>i!==s.remove);
    tracks.forEach((track,i)=>{
      const to=+closed.includes(i);
      if(to!==(track.at(-1)?.to??0))track.push({tick:e.tick,from:blindPosition(track,e.tick),to})
    })
  }
  return tracks
}
export function validateReplay(o,defs){
  exact(o,['game','version','end','preset','events']);
  check(o.game==='G-04'&&o.version===1&&Number.isInteger(o.end)&&o.end>=0&&o.end<=limit,'回合不符');
  validate(o.preset,defs);
  check(Array.isArray(o.events)&&o.events.length<=20000,'输入数量无效');
  const s=empty();let prev=0;
  for(const e of o.events){
    exact(e,['tick','type','value']);check(Number.isInteger(e.tick)&&e.tick>=prev&&e.tick<=o.end,'输入时间无效');
    check(!block(s,e.tick),'回放越过交互门槛');apply(s,e);prev=e.tick
  }
  check(!block(s,o.end),'回放缺少决定');return o
}
export class Story{
  constructor(){this.reset()}
  reset(){this.tick=this.end=0;this.events=[];this.state=empty();this.slot=[];this.until=this.tracks=null}
  seek(tick){
    const s=tape(this.events,tick);check(Number.isInteger(tick)&&tick>=0&&tick<=this.end&&!block(s,tick),'超出回放范围');
    this.tick=tick;this.state=s;this.until=null
  }
  choose(type,value){
    const e={tick:this.tick,type,value},next=tape([...this.events.filter(x=>x.tick<=this.tick),e],this.tick);
    this.events=this.events.filter(x=>x.tick<=this.tick);this.events.push(e);
    this.end=this.tick;this.until=this.tracks=null;this.state=next
  }
  forward(n){
    check(Number.isInteger(n)&&n>=0,'前进步数须为非负整数');
    const goal=Math.min(this.until??limit,this.tick+n);
    for(const g of [35,80,145]){
      if(this.tick<g*hz&&goal>=g*hz){
        const message=block(tape(this.events,g*hz),g*hz);
        if(message){this.forward(g*hz-1-this.tick);return message}
      }
    }
    if(this.events.some(e=>e.tick>this.tick&&e.tick<=goal))this.state=tape(this.events,goal);
    this.tick=goal;this.end=Math.max(goal,this.end);
    if(this.tick===this.until||this.tick===limit){this.until=null;return 'stop'}
    return ''
  }
  pair(k){
    const {a,b,mark}=this.state;
    return [a,b].map((closed,i)=>{
      if(closed.length!==3)return null;
      const key=[mark,k.wind,k.attraction,...closed].join(',');
      if(this.slot[i]?.key!==key)this.slot[i]={key,data:run(closed,mark,k)};
      return this.slot[i].data
    })
  }
  export(preset){return {game:'G-04',version:1,preset,events:this.events.map(e=>({...e})),end:this.end}}
  import(o,defs){validateReplay(o,defs);this.reset();this.events=o.events;this.end=o.end;this.seek(o.end)}
  get time(){return this.tick/hz}
  amount(i){
    this.tracks??=blindTracks(this.events);
    return blindPosition(this.tracks[i],this.tick)
  }
  steering(){
    let x=0,t=0,d=0;
    for(const e of this.events){
      if(e.tick>this.tick)break;
      if(e.type!=='lane')continue;
      x=d+(x-d)*Math.exp((t-e.tick)/hz*3);t=e.tick;d=e.value
    }
    return (d+(x-d)*Math.exp((t-this.tick)/hz*3))*(1-smooth(28,32,this.time))
  }
}
