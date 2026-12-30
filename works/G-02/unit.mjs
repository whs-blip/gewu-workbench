import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {Clock} from '../../shared/clock.js';
import {hash,parseHash} from '../../shared/preset.js';
import {makeLevel,bfs} from './src/level.js';
import {Timeline,defaults,preset,validate} from './src/timeline.js';
import {runProbes} from './src/checks.js';
import {stairs} from './src/stairs.js';
import defs from './KNOBS.json' with {type:'json'};
import saved from './examples/preset.json' with {type:'json'};
import replay from './examples/replay.json' with {type:'json'};

// Independent repeated edge relaxation checks the BFS results, including
// disconnected cases and the direction of the drawbridge.
function distance(L){
 const d=L.nodes.map(()=>Infinity);d[L.start]=0;
 for(let pass=1;pass<L.nodes.length;pass++){
   let changed=false;
   for(const {a,b,bridge,pass:ok} of L.edges)if(ok&&(!bridge||L.open)){
     if(d[b]>d[a]+1){d[b]=d[a]+1;changed=true}
     if(!bridge&&d[a]>d[b]+1){d[a]=d[b]+1;changed=true}
   }
   if(!changed)break
 }
 return Number.isFinite(d[L.goal])?d[L.goal]:null
}
function sweep(k){
 let count=0;
 for(const seedIndex of [0,1,2,3])for(const shortcutOpen of [0,1])
 for(const elevationScale of [.6,1,1.6])for(const maxJumpHeight of [.6,1.15,1.8])
 for(const repaired of [false,true]){
   const L=makeLevel({...k,seedIndex,shortcutOpen,elevationScale,maxJumpHeight},repaired);
   assert.equal(distance(L),L.steps);count++;
   assert.equal(L.path.length>0,L.pass);
   assert.equal(L.blocked===null,L.pass);
   if(repaired)assert.ok(L.pass);
   if(seedIndex===3&&!repaired)assert.equal(L.pass,false);
   const reverse=bfs(L,L.bridge.b,L.bridge.a);
   assert.notEqual(reverse.length,2);
   for(const {a,b,dy,pass} of L.edges){
     assert.equal(pass,dy<=maxJumpHeight+1e-8);
     assert.ok(Math.abs(Math.abs(L.nodes[a].y-L.nodes[b].y)-dy)<1e-7)
   }
 }
 return count
}
function patchTriangles(k,repaired){
 const L=makeLevel({...k,seedIndex:3},repaired);
 const g=stairs(L);
 try{
   const faces=g.patch.index.count/3;
   assert.equal(faces>0,repaired);
   const positions=g.patch.attributes.position.array;
   assert.ok(positions.every(Number.isFinite));
   if(faces){
     g.patch.computeBoundingBox();
     for(const n of L.nodes.filter(n=>n.repair))assert.ok(g.patch.boundingBox.distanceToPoint(n)<1e-5)
   }
   return faces
 }finally{for(const geo of Object.values(g))geo.dispose()}
}
function schedule(p){
 const t=new Timeline(p),results=[];
 t.load(replay.timeline);t.seek(replay.timeline.end);
 const final=structuredClone([t.s,t.values]);
 assert.ok(t.level.open);assert.equal(t.s.node,t.level.goal);
 for(const rate of [30,60,120]){
   t.load(replay.timeline);const c=new Clock();
   for(let j=0;j<=rate*replay.timeline.end/120;j++)c.frame(j*1000/rate,h=>t.step(h));
   assert.deepEqual([t.s,t.values],final);
   results.push({rate,tick:t.s.tick,node:t.s.node,foot:t.s.foot});
   c.play(false);c.frame(replay.timeline.end*1000/120+100,h=>t.step(h));
   assert.equal(t.s.tick,replay.timeline.end);
   c.single(h=>t.step(h));assert.equal(t.s.tick,replay.timeline.end+2)
 }
 return results
}
export async function unit(){
 const k=defaults(defs),p=preset(defs,k);
 assert.deepEqual(saved,p);assert.deepEqual(validate(parseHash(hash(p)),defs),k);
 for(const [key,d] of Object.entries(defs)){
   for(const bad of [d.min-d.step,d.min+.5*d.step,d.max+d.step,NaN]){
     assert.throws(()=>validate(preset(defs,{...k,[key]:bad}),defs))
   }
 }
 const t=new Timeline(p);
 assert.throws(()=>t.step(.02));
 assert.throws(()=>validate({...p,seed:9999},defs));
 for(const bad of [{key:'miss'},{seq:13},{tick:-1},{key:'walk',value:90}]){
   const tape=structuredClone(replay.timeline);
   Object.assign(tape.events[1],bad);assert.throws(()=>t.load(tape))
 }
 assert.ok(t.move('w'));t.seek(110);assert.notEqual(t.s.node,t.level.start);
 t.input('seedIndex',3);assert.equal(t.walk(),false);
 t.repair();assert.ok(t.walk());t.seek(547);
 const snap=structuredClone(t.s);t.seek(0);t.seek(547);assert.deepEqual(t.s,snap);
 t.input('seedIndex',1);assert.equal(t.s.repaired,false);assert.equal(t.s.node,t.level.start);
 const rates=schedule(p);
 const patch={before:patchTriangles(k,false),after:patchTriangles(k,true)};
 return {caseId:p.caseId,revision:'R1',Hz:120,rates,configurations:sweep(k),patch,...runProbes(defs)}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(await unit(),null,2))
