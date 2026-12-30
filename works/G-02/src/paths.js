// Distances are graph hops. A lowered drawbridge permits one direction only.
export function adjacency(L,open){
 const adj=L.nodes.map(()=>[]);
 for(const {a,b,bridge,pass} of L.edges){
   if(!pass||(bridge&&!open))continue;
   adj[a].push(b);
   if(!bridge)adj[b].push(a)
 }
 return adj
}
export function flood(L,from=L.start,open=L.open){
 const adj=open===L.open?L.adj:adjacency(L,open);
 const parent=adj.map(()=>-1),distance=adj.map(()=>-1),order=[from];
 distance[from]=0;
 for(let head=0;head<order.length;head++){
   const i=order[head];
   for(const j of adj[i])if(distance[j]===-1){
     parent[j]=i;distance[j]=distance[i]+1;order.push(j)
   }
 }
 return {parent,distance,order}
}
export function bfs(L,from=L.start,to=L.goal,open=L.open){
 if(!L.nodes[from]||!L.nodes[to])return [];
 const {parent,distance}=flood(L,from,open);
 if(distance[to]<0)return [];
 const path=[];
 for(let i=to;i!==-1;i=parent[i])path.push(i);
 return path.reverse()
}
export function summarize(L){
 L.adj=adjacency(L,L.open);
 const {order,distance}=flood(L);
 L.reachable=order;
 L.base=bfs(L,L.start,L.goal,false);
 L.shortcut=bfs(L,L.start,L.goal,true);
 L.path=L.open?L.shortcut:L.base;
 const hops=path=>path.length?path.length-1:null;
 L.steps=hops(L.path);L.stepsBase=hops(L.base);L.stepsShortcut=hops(L.shortcut);
 L.pass=L.steps!==null;
 L.saving=L.stepsBase&&L.stepsShortcut!==null?100*(L.stepsBase-L.stepsShortcut)/L.stepsBase:null;
 L.maxDelta=Math.max(...L.edges.map(e=>e.dy));
 // Trace the intended route with height tests lifted, then locate the first
 // cut separating the actual reachable component from an unreachable tile.
 L.blocked=null;
 if(!L.pass){
   const all={...L,edges:L.edges.map(e=>({...e,pass:true}))};
   all.adj=adjacency(all,L.open);
   const intended=bfs(all);
   const i=intended.findIndex(id=>distance[id]<0);
   const a=intended[i-1],b=intended[i];
   L.blocked={...L.edges.find(e=>e.a===a&&e.b===b||e.a===b&&e.b===a),a,b}
 }
 return L
}
