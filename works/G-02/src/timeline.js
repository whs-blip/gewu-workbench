import {check,exact,units,defaults} from '../../../shared/preset.js';
import {H} from '../../../shared/clock.js';
import {SEEDS,makeLevel,bfs} from './level.js';
import canonical from '../KNOBS.json' with {type:'json'};
export {H,defaults};
const id='G-02',bridgeTicks=144;
export const maxTick=4320000;
const validTick=n=>Number.isInteger(n)&&n>=0&&n<=maxTick;
const validNode=n=>Number.isInteger(n)&&n>=0&&n<128;
const clamp=t=>Math.max(0,Math.min(1,t));
const rise=t=>t*t*(3-2*t);
const mix=(x,y,t)=>x+(y-x)*t;

export function preset(defs,knobs){
 return {version:1,caseId:id,seed:SEEDS[knobs.seedIndex],units:units(defs),knobs:{...knobs}}
}
function checkNumber(v,d){
 check(Number.isFinite(v)&&v>=d.min&&v<=d.max,d.label+' 超出范围');
 const q=(v-d.min)/d.step;
 check(Math.abs(q-Math.round(q))<1e-6,d.label+' 步长无效')
}
export function validate(p,defs){
 exact(p,['version','caseId','seed','units','knobs']);
 check(p.version===1&&p.caseId===id&&p.seed===SEEDS[p.knobs?.seedIndex],'配方种子与索引不符');
 const keys=Object.keys(defs);exact(p.units,keys);exact(p.knobs,keys);
 for(const key of keys){
  check(p.units[key]===defs[key].unit,defs[key].label+' 单位不符');
  checkNumber(p.knobs[key],defs[key])
 }
 return {...p.knobs}
}
function checkEvent(key,value,defs){
 if(Object.hasOwn(defs,key))checkNumber(value,defs[key]);
 else check(key==='walk'?validNode(value):key==='home'?value===1:
   key==='repair'&&(value===0||value===1),'无效的高塔输入')
}

function stand(s,L,id){
 const {x,y,z}=L.nodes[id],aim=L.nodes[L.adj[id][0]];
 const yaw=aim?Math.atan2(aim.x-x,aim.z-z):0;
 Object.assign(s,{node:id,x,y,z,yaw,walking:false,route:[],next:null,progress:0,elapsed:0})
}
function queue(s,L,route){
 s.route=route.slice(1);s.next=s.route[0]??null;s.walking=s.next!==null;
 if(s.walking){
   const a=L.nodes[s.node],b=L.nodes[s.next];
   s.yaw=Math.atan2(b.x-a.x,b.z-a.z)
 }
}
function transition(t,key,value){
 const {s,level:L,values:k}=t;
 if(key==='home'){stand(s,L,L.start);return}
 if(key==='walk'){
   const route=bfs(L,s.next??s.node,value);
   check(route.length,'目标格点不可达');
   queue(s,L,s.next===null?route:[s.node,...route]);return
 }
 if(key==='repair')s.repaired=!!value;
 else k[key]=value;
 if(!['seedIndex','elevationScale','maxJumpHeight','shortcutOpen','repair'].includes(key))return;
 if(key==='seedIndex')s.repaired=false;
 const next=t.level=makeLevel(k,s.repaired);
 if(key==='seedIndex'){
   stand(s,next,next.start);s.bridge=k.shortcutOpen;s.lift=s.bridge*bridgeTicks;return
 }
 if(key==='shortcutOpen'&&s.next!==null&&next.adj[s.node].includes(s.next)){
   const from=s.next,goal=s.route.at(-1);
   const route=bfs(next,from,goal);
   queue(s,next,[s.node,...(route.length?route:[from])]);return
 }
 // A stair repair can insert several vertex IDs. Preserve the landing by
 // world plan position instead of keeping an index into the old adjacency.
 const prev=L.nodes[s.node];
 const near=next.nodes.find(n=>n.x===prev.x&&n.z===prev.z&&Math.abs(n.y-prev.y)<2);
 stand(s,next,near?.id??next.start)
}

function half(L,p){
 let r=.455;
 for(const e of L.edges)if(e.a===p.id||e.b===p.id){
   const other=L.nodes[e.a===p.id?e.b:e.a];
   r=Math.min(r,.33*Math.hypot(other.x-p.x,other.z-p.z))
 }
 return r
}
function advance(s,L){
 s.tick++;
 const target=L.open?bridgeTicks:0;
 if(target!==s.lift){
   s.lift+=Math.sign(target-s.lift);
   s.bridge=rise(s.lift/bridgeTicks)
 }
 if(!s.walking)return;
 const a=L.nodes[s.node],b=L.nodes[s.next];
 const onBridge=L.bridge.a===s.node&&L.bridge.b===s.next;
 if(onBridge&&s.bridge!==1)return;
 const d=Math.hypot(b.x-a.x,b.z-a.z),length=Math.hypot(d,b.y-a.y);
 const ticks=Math.ceil(length/(2.35*H));
 const t=++s.elapsed/ticks;
 const run=Math.max(1,Math.round(length/.57));
 const previous=Math.floor(s.progress*run),now=Math.floor(t*run);
 s.foot+=now-previous;

 s.x=mix(a.x,b.x,t);s.z=mix(a.z,b.z,t);
 const bob=.026*Math.sin(Math.PI*run*t)**2;
 // Ease inward on level northern landings to pass the trailing wall roots.
 if(a.z===b.z&&a.z< -2.9&&Math.max(a.x,b.x)>2.9&&a.y===b.y)s.z+=.26*Math.sin(Math.PI*t);
 if(onBridge){
   // Low landing occupies .415 m. The upper bearing sits .55 + .065 m
   // inside its landing. Between them the open deck has constant slope.
   s.y=mix(a.y,b.y,clamp((t*d-.415)/(d-1.03)))+bob
 }else if(a.y===b.y)s.y=a.y+bob;
 else{
   // Evaluate in the uphill direction even when descending. The same .194 m
   // limit and landing margins determine the actual tread geometry in stairs.js.
   const [low,high,u]=a.y<b.y?[a,b,t]:[b,a,1-t];
   const start=half(L,low),span=d-start-half(L,high);
   const count=Math.ceil((high.y-low.y)/.194),stride=span/count;
   const along=(u*d-start+.071)/stride;
   const fraction=clamp((along+1.05)/count);
   s.y=mix(low.y,high.y,fraction)+bob
 }
 s.progress=t;
 if(s.elapsed===ticks){
   s.x=b.x;s.y=b.y;s.z=b.z;s.node=b.id;s.progress=0;s.elapsed=0;
   queue(s,L,s.route)
 }
}
export class Timeline{
 constructor(p){this.reset(p)}
 reset(p){
   this.tape={version:1,initial:structuredClone(p),events:[],end:0};this.seek(0)
 }
 input(key,value){
   checkEvent(key,value,canonical);
   check(this.i<199999,'输入过多');
   const events=this.tape.events,tick=this.s.tick;
   events.length=this.i;this.tape.end=tick;
   events.push({seq:this.i,tick,key,value});this.due()
 }
 home(){this.input('home',1);return true}
 repair(enabled=!this.s.repaired){
   if(!!enabled===this.s.repaired||enabled&&this.level.pass)return false;
   this.input('repair',+!!enabled);return true
 }
 walk(id=this.level.goal){
   const L=this.level,s=this.s;
   if(!validNode(id)||!L.nodes[id])return false;
   if(id===L.goal&&s.node===id&&!s.walking&&L.pass)this.home();
   if(!bfs(L,s.next??s.node,id).length)return false;
   this.input('walk',id);return true
 }
 move(key){
   const dirs={w:[0,-1],a:[-1,0],s:[0,1],d:[1,0]},dir=dirs[key];
   if(!dir)return false;
   const L=this.level,at=this.s.next??this.s.node,p=L.nodes[at];
   let best=.6,id=null;
   for(const n of L.adj[at]){
     const q=L.nodes[n],dx=q.x-p.x,dz=q.z-p.z;
     const dot=(dx*dir[0]+dz*dir[1])/Math.hypot(dx,dz);
     if(dot>best){id=n;best=dot}
   }
   if(id===null&&(key==='w'||key==='s'))id=bfs(L,at,key==='w'?L.goal:L.start)[1];
   return validNode(id)&&this.walk(id)
 }
 due(){
   const first=this.i,events=this.tape.events;
   while(this.i<events.length&&events[this.i].tick===this.s.tick){
     const {key,value}=events[this.i++];transition(this,key,value)
   }
   return this.i!==first
 }
 step(h=H){
   check(h===H,'固定步长为 1/120 s');advance(this.s,this.level);
   this.tape.end=Math.max(this.tape.end,this.s.tick);
   return {hit:null,changed:this.due()}
 }
 seek(tick){
   check(validTick(tick),'时间轴越界');
   this.i=0;this.samples=[];this.hits=[];
   this.values={...this.tape.initial.knobs};
   this.level=makeLevel(this.values);
   const bridge=this.values.shortcutOpen;
   this.s={tick:0,theta:0,hits:0,last:null,repaired:false,bridge,lift:bridge*bridgeTicks,foot:0};
   stand(this.s,this.level,this.level.start);this.due();
   while(this.s.tick<tick){
     const end=Math.min(tick,this.tape.events[this.i]?.tick??tick);
     while(this.s.tick<end&&(this.s.walking||this.s.bridge!==this.values.shortcutOpen))advance(this.s,this.level);
     this.s.tick=end;this.due()
   }
   this.tape.end=Math.max(tick,this.tape.end)
 }
 load(t,defs=canonical){
   exact(t,['version','initial','events','end']);
   validate(t.initial,defs);
   check(t.version===1&&validTick(t.end)&&Array.isArray(t.events)&&t.events.length<200000,'无效回放');
   let last=0;
   for(const [i,e] of t.events.entries()){
     exact(e,['seq','key','value','tick']);
     check(validTick(e.tick)&&e.seq===i&&e.tick>=last&&e.tick<=t.end,'时序无效');
     check(typeof e.key==='string','非法输入');checkEvent(e.key,e.value,defs);last=e.tick
   }
   // Verify target IDs in the actual generated level before replacing a live take.
   const trial=new Timeline(t.initial);trial.tape=structuredClone(t);trial.seek(t.end);
   this.tape=trial.tape;this.seek(0)
 }
}
export const program={
 id,Timeline,preset,validate,resetKey:null,release:()=> '回到塔基',
 recipes:{baseline:{},twin:{seedIndex:1},turns:{seedIndex:2},fault:{seedIndex:3},bridge:{shortcutOpen:1},cut:{radius:3.4,cy:4}}
}
