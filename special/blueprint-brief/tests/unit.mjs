import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const R=createRequire(import.meta.url)('../runtime/rules.js')
let counts={}
function check(k,fn){fn();counts[k]=true}
export function runUnit(){
check('routeAndLimits',()=>{
 assert.deepEqual([0,29,30,69,70,100].map(R.route),[0,0,1,1,2,2])
 for(let i=0;i<=100;i++)assert.equal(R.route(i),i<30?0:i<70?1:2)
 for(let x of [-1,101,NaN,undefined])assert.throws(()=>R.route(x))
 assert.deepEqual(R.scenes.map((_,i)=>R.route(R.fresh(i).memory)),[2,0,1,1])
})
check('overpowerAndRollback',()=>{
 let s=R.fresh(1)
 assert.equal(R.assess(s).pass,true);s.force=true
 const d=R.decide(1,12,true)
 assert.equal(d.overpower,true);assert.match(d.warning,/5 倍/);assert.equal(d.recommendation,0)
 assert.equal(R.assess(s).needs,false);s.force=false;assert.equal(R.assess(s).pass,true)
})
check('overload4AndSilence',()=>{
 assert.equal(R.sensors.length,6);assert.equal(R.outputs.length,5)
 for(let i=0;i<16;i++){let o=[0,1,2,3].filter(n=>(1<<n)&i);assert.equal(R.overload(o),i===15)}
 const s=R.fresh();s.out=R.toggle(s.out,2);assert(R.assess(s).pass);s.out=R.toggle(s.out,3);assert(!R.assess(s).pass)
 s.out=R.toggle(s.out,4);assert.deepEqual(s.out,[4]);assert(R.assess(s).pass);assert.deepEqual(R.toggle(s.out,0),[0])
})
check('bom',()=>{
 assert.deepEqual(R.tracks.map(R.sum),[32,105,168])
 assert.equal(R.tracks[2].parts.reduce((sum,[,v])=>sum+v,0),168)
})
check('silhouetteAndBoundary',()=>{
 assert.deepEqual(R.blind.map(x=>x.keeps),[false,true])
 assert(R.blind.every(x=>x.motion&&x.skin&&x.id))
 assert.equal(R.boundary.length,4);assert(R.boundary.every(a=>a.length===3&&a.every(x=>x.length>0)))
 assert.match(R.boundary.flat().join(''),/非史料原义/)
})
check('vennRegionAndPrice',()=>{
 const s=R.fresh();s.price=167;assert(!R.assess(s).business);s.price=168;assert(R.assess(s).business)
 let regions=new Set()
 for(let scene=0;scene<4;scene++)for(let power=0;power<3;power++)for(let price of [35,104,105,167,168,299])for(let cloud of [false,true])for(let memory of [20,45,82]){
  let a=R.assess({...R.fresh(scene),power,price,cloud,memory})
  assert.equal(a.pass,a.needs&&a.tech&&a.business)
  assert.deepEqual([[250,136],[169,264],[331,264]].map(([x,y])=>Math.hypot(a.x-x,a.y-y)<128),[a.needs,a.tech,a.business])
  regions.add(+a.needs*4+2*a.tech+Number(a.business))
 }
 assert.equal(regions.size,8)
})
check('briefRoundTripAndTamper',()=>{
 for(let i=0;i<4;i++){let b=JSON.parse(JSON.stringify(R.brief(R.fresh(i))));assert(R.valid(b));b.bom[0][1]++;assert(!R.valid(b))}
 assert(!R.valid({}));assert.throws(()=>R.brief({...R.fresh(),price:300}));assert(!R.validState({...R.fresh(),out:[4,1]}))
})
return counts
}
import {pathToFileURL} from 'node:url'
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(runUnit())
