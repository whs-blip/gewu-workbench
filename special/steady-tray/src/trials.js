import {make,room,step,DT,RX,RY,overlaps,solution,replay,S,stool,clamp} from '../../../labs/tray-inertia/sim.js'
export const finger=[0,10.99],offset=1.35
export function follow(p,x,y,d){let dx=x-p.x,dy=y-d-p.y;return [dx/.82,dy/.82]}
export function touchTrial(d){
let p=make(1)
for(let i=0;i<900&&p.state!=='done'&&p.state!=='spill';i++)step(p,...follow(p,...finger,d))
return p}
export const collisionTrial=()=>replay(3,[[271,0,1],[70,0,0],[210,1,0]])
// Shortest route on a 10 cm grid, Minkowski-expanded furniture. The stool is planned at its retracted position.
export function search(n){
const {rects,goal}=room(n),obs=n===3?[...rects,stool(1.65)]:rects
let q=[[0,9,-1]],seen=new Set()
for(let i=0;i<q.length;i++){
let [x,y]=q[i]
if(Math.hypot(x/10-goal[0],y/10-goal[1])<.09){
let out=[];while(i>=0){let [a,b,j]=q[i];out.unshift([a/10,b/10]);i=j}return out}
for(let [u,v] of [[x,y+1],[x-1,y],[x+1,y],[x,y-1]]){
let key=v*200+u;if(seen.has(key)||Math.abs(u)>42||v<5||v>102)continue
seen.add(key)
if(!obs.some(b=>overlaps(u/10,v/10,b)))q.push([u,v,i])
}}throw Error('不可达')}
export function first(p){return ['wall','spill'].map(k=>p.events.find(e=>e.k===k)).filter(Boolean)}
export function trials(n){
const path=search(n),runs=[replay(n,solution(n))]
if(n===3)runs.push(collisionTrial())
for(let sign of [-1,1])for(let perturb of [0,1,2,3]){
const p=make(n)
for(let t=0;t<900&&p.state!=='spill'&&p.state!=='done';t++){
let [x,y]=path[Math.min(path.length-1,Math.round(p.distance*10)+11)]
// Deliberate steering disturbances probe both sides of a found path.
let off=t>=114+perturb*45 && t<156+perturb*62?sign*(.87+perturb*.68):0
step(p,(x+off-p.x)/.92,(y-p.y)/.92)}
runs.push(p)}
return {path,hits:runs.flatMap(first),runs:runs.map(p=>p.state)}}
export const auto=[1,2,3].map(trials)
export const series=[[[26,0,1]],[[120,0,1],[15,0,-1]],[[120,0,1],[44,0,-1]],[]]
export function saved(){return replay(2,[[185,0,1],[20,0,-1],[2,0,1]])}
