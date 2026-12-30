import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {fold,paper as d,lift,model,bounds,stock,beam} from '../runtime/model.mjs'
let maxResidual=0
const near=(a,b)=>{let e=Math.abs(a-b);maxResidual=Math.max(e,maxResidual);assert(e<1e-9,a+' ≠ '+b)}
const len=P=>Math.hypot(...P),dot=(P,Q)=>P.reduce((a,p,j)=>a+p*Q[j],0)
for(let i=0;i<=1800;i++){
 let {O,L,R,Q,k}=fold(i/10)
 for(let P of [L,R]){
 near(len(P),Math.hypot(d.a,d.b));near(len(Q),d.ridge);near(dot(P,Q),k)
 near(len(P.map((p,i)=>p-Q[i])),Math.sqrt(d.a**2+d.b**2+d.ridge**2-2*k))
 }
 near(len([L[0]-R[0]]),2*d.a*Math.sin(i*Math.PI/3600))
}
let tested=0
let boxes=[]
for(let n=0;n<=2;n++){
 for(let j=0;j<=100;j++){
 const result=bounds(n,j/100)
 assert(result.pass);tested+=result.count
 if(!j)boxes.push(result.box)
 let m=model(0,n,j/100);near(m.v,0);near(m.S,0)
 }
}
assert.equal(bounds(1,.5,true).pass,false);near(bounds(1,1,true).box[1][1]-150,8)
near(model(180,1,1).strip(1,0)[0]-model(180,1,0).strip(1,0)[0],36)
assert(beam(90,1).drop<beam(0,1).drop)
assert(stock(350).gap<0&&stock(180).gap>0)
let xml=f=>readFileSync(new URL('../print/'+f,import.meta.url),'utf8')
let master=xml('banquet_popup_1to1.svg')
assert(master.includes('width="1260mm" height="891mm" viewBox="0 0 1260 891"'))
function parse(s){
 let q={}
 for(let k of ['Cut','Fold','Glue'])assert(s.includes('id="'+k+'" inkscape:groupmode="layer"'))
 for(let [,id,line] of s.matchAll(/<path id="([^"]+)" d="([^"]+)"/g)){
 assert(!q[id]);assert(/^M (?:[-.\d]+ [-.\d]+)(?: L [-.\d]+ [-.\d]+)+(?: Z)?$/.test(line))
 const type=id.split('-')[1];assert.equal(line.endsWith(' Z'),type!=='fold')
 const pts=line.slice(2).replace(' Z','').split(' L ').map(p=>p.split(' ').map(Number))
 for(let [x,y] of pts)assert(x>0&&x<420&&y>0&&y<297)
 if(type==='fold')assert(pts.length===2&&len(pts[0].map((u,i)=>u-pts[1][i]))>1)
 else assert(Math.abs(pts.reduce((a,[x,y],i)=>{let [X,Y]=pts[(i+1)%pts.length];return a+x*Y-y*X},0))>.03)
 q[id]={type,pts}
 }
 return q
}
const sign=([x,y],[u,v],[a,b])=>(u-x)*(b-y)-(v-y)*(a-x)
const cross=([a,b],[c,d])=>sign(a,b,c)*sign(a,b,d)<-1e-7&&sign(c,d,a)*sign(c,d,b)<-1e-7
const paths=parse(master),stats={cut:0,fold:0,glue:0}
let num=0,checks=0
for(let i=1;i<=9;i++){
 let s=xml('A3-0'+i+'.svg')
 assert(s.includes('width="420mm" height="297mm" viewBox="0 0 420 297"'))
 const q=parse(s),edges=[]
 for(let [id,p] of Object.entries(q)){
 assert.deepEqual(paths[id],p);stats[p.type]++;num++
 if(p.type==='cut')for(let j=0;j<p.pts.length;j++)edges.push([p.pts[j],p.pts[(j+1)%p.pts.length],id])
 }
 for(let j=0;j<edges.length;j++)for(let k=0;k<j;k++){
 checks++
 assert(!cross(edges[j],edges[k]),'刀线交叉 '+edges[j][2]+' '+edges[k][2])
 }
 for(let a of Object.values(q).filter(p=>p.type==='fold'))for(let pt of a.pts){
 const dist=([P,Q])=>{let u=Q[0]-P[0],v=Q[1]-P[1],t=Math.max(0,Math.min(1,((pt[0]-P[0])*u+(pt[1]-P[1])*v)/(u*u+v*v)))
 return Math.hypot(pt[0]-P[0]-t*u,pt[1]-P[1]-t*v)}
 assert(edges.some(e=>dist(e)<.001),'折线端点未接刀线 '+pt)
 }
 if(i<4){
 let p=q['s'+i+'-cut-base'].pts
 for(let t of [0,1]){let arr=p.map(a=>a[t]);near(Math.max(...arr)-Math.min(...arr),[300,210][t])}
 }else if(i<=6){
 let p=q['s'+i+'-cut-disk'].pts;for(let [x,y] of p){let radius=Math.hypot(x-95,y-110);assert(radius===0||Math.abs(radius-d.r)<.0001)}
 }
}
assert.equal(num,Object.keys(paths).length)
const {frame,duration}=await import('../runtime/tour.mjs')
let timelineFrames=0
for(let i=0;i<duration*24;i++){
 const q=frame(i/24)
 assert(Object.values(q).every(Number.isFinite))
 assert(q.p>=0&&q.p<=1&&q.zoom>0&&q.deg>=0&&q.deg<=180)
 timelineFrames++
}
for(let i=0;i<3;i++)assert.deepEqual(model(180,1,1).dish(i,0,0),model(180,2,0).dish(i,0,0))
assert.equal(frame(0).deg,0)
assert.equal(frame(duration).p,1)
console.log(JSON.stringify({ok:true,timelineFrames,servedAcrossTurn:3,angleSamples:1801,maxResidual,lift,closedPoses:303,testedVertices:tested,boxes,faultOverflow:8,svg:stats,cutSegmentPairs:checks,verifiedSheets:9}))
