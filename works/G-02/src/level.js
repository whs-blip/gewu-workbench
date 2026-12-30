import {summarize} from './paths.js';
export {bfs,flood} from './paths.js';
export const SEEDS=[1024,2048,4096,9999];
const names=['环廊叠井','错层双梯','拱门回折','断崖故障态'];
const pitch=1.525;
const q=n=>Math.round(n*1e6)/1e6;

// Each grammar describes turns, not a solved path. Rasterise galleries on
// a 5×5 plan. The two flights keep their landing heights when the risers vary.
function scheme(seed){
 if(seed===2048)return {
  lower:[[-2,2],[-2,-2],[0,-2],[0,-1]], spur:[[1,2],[1,1],[0,1]],
  upper:[[2,-1],[2,2],[-1,2],[-1,-1],[-2,-1],[-2,-2]], first:2,second:3
 };
 if(seed===4096)return {
  lower:[[2,2],[2,1],[1,1],[1,0],[2,0],[2,-2],[-1,-2],[-1,-1]],
  spur:[[-2,2],[-2,1],[-1,1]],
  upper:[[-2,-1],[-2,2],[1,2],[1,-1],[-2,-1],[-2,-2]],first:3,second:2
 };
 return {
  lower:[[-2,2],[-2,-2],[2,-2],[2,-1]],spur:[[2,2]],
  upper:[[1,-1],[1,2],[-2,2],[-2,-2]],first:2,second:2
 }
}
function raster(x,z,turns){
 const points=[];
 for(const [u,v] of turns)while(x!==u||z!==v){
   x+=Math.sign(u-x);z+=Math.sign(v-z);points.push([x,z])
 }
 return points
}
export function makeLevel(k,repaired=false){
 const {seedIndex,elevationScale:scale,maxJumpHeight:limit}=k;
 const seed=SEEDS[seedIndex],plan=scheme(seed);
 if(!seed||!(limit>0&&scale>0))throw RangeError('无效高塔参数');
 let state=seed;
 const rand=()=>{state=state*16807%2147483647;return state/2147483647};
 const open=!!k.shortcutOpen;
 const nodes=[],edges=[],arches=[];
 function point(x,y,z,repair=false){
   const id=nodes.length;nodes.push({id,x:q(x),y:q(y),z:q(z),repair});return id
 }
 function link(a,b,bridge=false){
   const dy=q(Math.abs(nodes[b].y-nodes[a].y));
   const edge={a,b,dy,pass:dy<=limit+1e-8,bridge};edges.push(edge);return edge
 }
 // Subdivide only broken walkable spans. A lifted bridge stays a distinct
 // directed edge and never receives permanent stone supports.
 function connect(a,b){
   const p=nodes[a],r=nodes[b],dy=Math.abs(r.y-p.y);
   if(!repaired||dy<=limit+1e-8){link(a,b);return}
   const n=Math.max(Math.ceil((dy-1e-8)/limit),Math.round(Math.hypot(r.x-p.x,r.z-p.z)/pitch));
   let prev=a;
   for(let j=1;j<n;j++){
     const t=j/n,mid=point(p.x+(r.x-p.x)*t,p.y+(r.y-p.y)*t,p.z+(r.z-p.z)*t,true);
     link(prev,mid);prev=mid
   }
   link(prev,b)
 }
 const start=point(-pitch,0,2*pitch);
 function flight(from,turns,first,upper){
   const f=nodes[from],points=raster(Math.round(f.x/pitch),Math.round(f.z/pitch),turns);
   const ridge=(.93+.09*rand())*scale;
   const risers=Array.from({length:5},()=>.9+rand()*.2);
   const steep=Math.floor(rand()*(upper&&seed===9999?3:5)),other=risers.reduce((s,n,i)=>s+(i===steep?0:n),0);
   const ids=[from];let y=f.y;
   for(let i=1;i<=points.length;i++){
     const j=i-first;
     if(j>=0&&j<5)y+=j===steep?ridge:risers[j]*(4-ridge)/other;
     // Collapse two consecutive platforms inside the straight ascent.
     if(upper&&seed===9999&&(i===2||i===3))continue;
     const [x,z]=points[i-1],end=upper&&i===points.length;
     const id=point(end?-2.7:x*pitch,y,end?-2.7:z*pitch);
     connect(ids.at(-1),id);ids.push(id)
   }
   return ids
 }
 const lower=flight(start,plan.lower,plan.first,false);
 const joint=lower.at(-1),upper=flight(joint,plan.upper,plan.second,true);
 const goal=upper.at(-1);
 const spur=raster(-1,2,plan.spur);
 let a=start;
 for(const [index,[x,z]] of spur.entries()){
   const id=point(pitch*x,3*(index+1)/spur.length,pitch*z);
   connect(a,id);a=id
 }
 const bridge=link(a,joint,true);
 if(seed===2048){
   // A second flight diverges on the inside of the western gallery.
   let last=start;
   for(let i=1;i<4;i++){
     const id=point(-pitch,i, pitch*(2-i));connect(last,id);last=id
   }
   connect(last,lower[6])
 }
 if(seed===4096){
   // A recessed lookout in a secondary bay, behind the return wall.
   connect(upper.at(-4),point(0,8,-2*pitch))
 }
 function gate(at,after){
   const p=nodes[at],r=nodes[after];
   arches.push({x:p.x,y:p.y,z:p.z,yaw:Math.atan2(r.x-p.x,r.z-p.z)})
 }
 const first=seed===4096?1:2;
 gate(lower[first],lower[first+1]);
 if(seed===2048)arches.push({x:0,y:4,z:-2*pitch,yaw:Math.PI/4});
 else gate(lower.at(-3),lower.at(-2));
 if(seed===2048)gate(upper.at(-4),upper.at(-3));else gate(upper.at(-3),upper.at(-2));
 if(seed===4096)gate(upper.at(-6),upper.at(-5));
 return summarize({seed,name:names[seedIndex],open,repaired,
   key:[seed,scale,limit,+open,+repaired].join('/'),nodes,edges,arches,start,goal,bridge})
}
