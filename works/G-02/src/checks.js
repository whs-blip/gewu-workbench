import {sha256} from '../../../vendor/sha256/sha256.js';
import {makeLevel,bfs,SEEDS} from './level.js';
import {Timeline,defaults,preset} from './timeline.js';
import {testSight} from './sight.js';
import canonical from '../KNOBS.json' with {type:'json'};

function verify(condition,text){if(!condition)throw Error(text)}
const xyz=n=>[n.x,n.y,n.z];
export function topologyHash(L){
 // No preset identifiers or floating coordinates in this digest.
 const adjacency=L.adj.map(row=>[...row].sort((a,b)=>a-b));
 return sha256(new TextEncoder().encode(JSON.stringify(adjacency)))
}
function checkPlayback(p){
 const live=new Timeline(p),copy=new Timeline(p),positions=[];
 live.input('shortcutOpen',1);
 verify(live.walk(),'P6 无法启动行走');
 do{
   live.step();positions.push(xyz(live.s))
 }while(live.s.walking&&live.s.tick<4800);
 verify(live.s.node===live.level.goal,'P6 未抵达神龛');
 copy.load(JSON.parse(JSON.stringify(live.tape)));
 let maxError=0;
 const compare=i=>{
   const delta=xyz(copy.s).map((v,j)=>Math.abs(v-positions[i][j]));
   maxError=Math.max(maxError,...delta)
 };
 for(let i=0;i<positions.length;i++){copy.step();compare(i)}
 const final=JSON.stringify([live.s,live.values]);
 const tick=live.s.tick;
 for(const n of [Math.floor(.75*tick),13,Math.floor(.31*tick),tick,1,tick]){
   copy.seek(n);compare(n-1)
 }
 const replay=JSON.stringify([copy.s,copy.values])===final;
 verify(maxError===0&&replay,'P6 行走位置或时间轴回放存在偏差');
 return {tick,positions:positions.length,maxError,goal:live.s.node,replay}
}
export function runProbes(defs=canonical){
 const k=defaults(defs),p=preset(defs,k),normal=SEEDS.slice(0,3).map((seed,i)=>makeLevel({...k,seedIndex:i}));
 const P1=normal.map((L,i)=>{
   const hash=topologyHash(L);
   verify(L.pass&&hash===topologyHash(makeLevel({...k,seedIndex:i})),'P1 不可达或拓扑不确定');
   return {seed:L.seed,hash,pass:L.pass,nodes:L.nodes.length,edges:L.edges.length}
 });
 verify(new Set(P1.map(r=>r.hash)).size===normal.length,'P1 相同拓扑');
 const P2=normal.map((L,i)=>{
   const R=makeLevel({...k,seedIndex:i,shortcutOpen:1}),{a,b}=R.bridge;
   const oneWay=R.adj[a].includes(b)&&!R.adj[b].includes(a)&&!L.adj[a].includes(b);
   verify(oneWay&&bfs(R,a,b).length===2&&bfs(R,b,a).length!==2,'P2 桥方向不符');
   verify(L.steps===R.stepsBase&&R.steps===L.stepsShortcut&&R.steps<L.steps&&R.pass,'P2 未缩短');
   verify(R.path.some((id,j,route)=>id===b&&route[j-1]===a),'P2 最短路绕开了吊桥');
   return {seed:R.seed,stepsBase:R.stepsBase,stepsShortcut:R.stepsShortcut,saving:R.saving,oneWay}
 });
 const t=new Timeline(p);t.input('seedIndex',3);
 const broken=t.level,b=broken.blocked;
 verify(!broken.pass&&b&&!b.pass&&broken.reachable.includes(b.a)&&!broken.reachable.includes(b.b),'P3 未定位断口');
 const from=xyz(broken.nodes[b.a]),to=xyz(broken.nodes[b.b]);
 verify(Math.abs(to[1]-from[1])>k.maxJumpHeight&&!t.walk(),'P3 行者穿越断崖');
 verify(t.repair(true),'P3 未执行修复');
 const fixed=t.level,added=fixed.nodes.filter(n=>n.repair).length;
 verify(added>0&&fixed.pass&&fixed.path.some(i=>fixed.nodes[i].repair)&&!fixed.blocked,'P3 缺少实体过渡格');
 verify(t.repair(false)&&!t.level.pass&&topologyHash(t.level)===topologyHash(broken),'P3 撤销不符');
 const P3={seed:broken.seed,before:broken.pass,from,to,dy:b.dy,added,after:fixed.pass,steps:fixed.steps,undo:t.level.pass};
 const scale=defs.elevationScale.max,limit=k.maxJumpHeight;
 const raised=makeLevel({...k,elevationScale:scale});
 verify(!raised.pass&&raised.blocked?.dy>limit,'P4 跃阶上限未生效');
 const P4={seed:raised.seed,scale,dy:raised.blocked.dy,limit,pass:raised.pass};
 const P5=testSight();
 verify(P5.clear&&!P5.behind&&P5.blocker&&P5.hit.every(Number.isFinite),'P5 射线遮挡异常');
 return {P1,P2,P3,P4,P5,P6:checkPlayback(p)}
}
