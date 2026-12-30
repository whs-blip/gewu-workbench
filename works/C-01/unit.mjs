import {strict as assert} from 'node:assert'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
import * as T from './runtime/three/three.module.js'
import {make} from './forms.mjs'
import {pose,route,load,optics} from './physics.mjs'
const r=name=>JSON.parse(readFileSync(new URL(name,import.meta.url)))
export function units(){
 let sweep=[]
 for(let i=0;i<=140;i++){
  let {field,...s}=optics(i/10);sweep.push(s)
  if(i>0)assert(s.contrast<sweep[i-1].contrast)
  for(let t of [0,.55,1]){
   let v=optics(i/10,t)
   assert.equal(v.zone==='red',i<40);assert.equal(v.zone==='cyan',i>=70&&i<=100)
  }
 }
 let power=Array.from({length:49},(_,i)=>load(i))
 for(let p of power){
  assert.equal(p.blocked,p.n>=4)
  if(p.n>=4)assert(p.db>42&&p.demandV<4.65)
  else assert(p.db<=42&&p.demandV>4.65)
 }
 for(let i=0;i<48;i++)assert.deepEqual(route([i],Math.floor(i/6)),[i%6])
 assert.deepEqual(route([0,1,2,3],0),[])
 let box=new T.Box3()
 for(let [name,o] of Object.entries(make(T)))if(/^(head|duck)__/.test(name))box.union(new T.Box3().setFromArray(o.p))
 let {x,y,z}=box.getSize(new T.Vector3()),ratio=y/x,ref=29.3/34.5
 let duck={mm:[x,z,y],ref,ratio,errorPercent:100*Math.abs(ratio/ref-1),errorVs085:100*Math.abs(ratio/.85-1)}
 ;[132,58,112].forEach((a,i)=>assert(Math.abs(a-duck.mm[i])<.002));assert(duck.errorPercent<.5&&duck.errorVs085<.5)
 let {events,seed}=r('./examples/replay.json')
 let reference=Array.from({length:1441},(_,i)=>JSON.stringify(pose(events,i,seed)))
 for(let i=1440;i>=0;i--)assert.equal(JSON.stringify(pose(events,i,seed)),reference[i])
 assert.equal(pose(events,758,seed).mix,1)
 assert.equal(pose(events,650,seed).mix,0)
 return {stepHz:120,redEndsExclusive:4,cyanStarts:7,cyanEnds:10,sweep,power,duck,routes:48,seekPoints:1441,seekError:0}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){let u=units();console.log('PASS',u.duck,u.seekPoints,'ticks',u.routes,'routes',u.sweep.length,'optical samples')}
