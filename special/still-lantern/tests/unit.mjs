import {createRequire} from 'node:module'
// The packaged Draco decoder also supports the Node CommonJS environment.
globalThis.require=createRequire(import.meta.url)
globalThis.__dirname=import.meta.dirname
import {readFileSync} from 'node:fs'
import {readStudio} from '../runtime/studio.mjs'
const bytes=readFileSync(new URL('../runtime/frost.glb',import.meta.url))
const parts=await readStudio(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {clamp,focus,energy,kernel,timeScale,localStep,impact,seed,wake,DEG,lock,CAP,STOP} from '../runtime/field.mjs'
import {isoPoint} from '../runtime/xray.mjs'
import {advance,voyage,tick,source,target,views,cameraPath} from '../runtime/voyage.mjs'

const near=(a,b,eps=1e-9)=>assert.ok(Math.abs(a-b)<eps,a+' ≠ '+b)
const lamp=(theta=18)=>({...focus(theta),lit:true,c:{x:0,y:0,z:0},d:{x:0,y:0,z:-1},radius:-1,source:{x:source[0],y:source[1],z:source[2]}})
test('8° 至 48°，半角和倍率都有边界',()=>{
 assert.equal(focus(-21).angle,8);assert.equal(focus(72).angle,48)
 near(focus(8).rate,1.5);near(focus(48).rate,.7)
 assert.ok(focus(8).range>focus(48).range)
 for(let a=8;a<=48;a++){
  const k=focus(a)
  near(kernel(k.outer,1,k),0);near(kernel(k.inner,1,k),1)
  near(kernel((k.inner+k.outer)/2,1,k),.5)
  near(kernel(1,.625*k.range,k),.5)
  near(kernel(1,k.range,k),0)
 }
})
test('光锥顶点、后方、边缘、熄灯与全局波',()=>{
 const f=lamp()
 for(const point of [[0,0,0],[1,0,0],[0,0,2],[0,0,-40],[1,0,-1]])assert.equal(timeScale(...point,f),0)
 near(timeScale(0,0,-1,f),1);f.lit=false
 near(timeScale(0,0,-1,f),0);f.radius=2
 near(timeScale(...source,f),1);near(timeScale(0,0,-1,f),0)
 f.radius=60;near(timeScale(0,0,-1,f),1)
})
test('三维采样与独立的几何角度判别一致',()=>{
 const f=lamp(26),r=seed(37)
 for(let i=0;i<500;i++){
  const x=r()*13-6,y=r()*12-6,z=r()*36-34
  const s=timeScale(x,y,z,f),h=Math.hypot(x,y,z)
  assert.ok(Number.isFinite(s)&&s>=0&&s<=1)
  assert.equal(s>0,Math.acos(-z/h)<26*DEG&&h<f.range)
 }
})
test('局部步长有速度乘子、零域与最终封顶',()=>{
 near(localStep(.016,1,1.5),.024);near(localStep(.25,.9,1.5),CAP)
 near(localStep(-2,1,1),0);near(localStep(.01,0,1.5),0);near(STOP,.18)
})
test('两条等值线在三档焦距上都满足隐式方程',()=>{
 for(const a of [8,24,48])for(const level of [.25,.75])for(let j=1;j<=60;j++){
  const f=lamp(a),[r,z]=isoPoint(f,level,j/60)
  near(timeScale(r,0,-z,f),level,.0001)
 }
})
test('聚焦天平与按立体角数值积分的光通量一致',()=>{
 for(const a of [8,22,48]){
  const f=lamp(a),{intensity}=energy(a)
  let sum=0
  for(let i=0;i<1024;i++)sum+=kernel(f.outer+(1-f.outer)*(i+.5)/1024,1,f)
  near(sum*(1-f.outer)/1024*Math.PI*2*intensity,1,1e-7)
 }
})
test('挡板对照可以复现两种结局',()=>{
 assert.equal(impact(.25,false).hit,false);assert.equal(impact(.25,true).hit,true)
 assert.equal(impact(.25,true).path.length,11)
 assert.ok(impact(.25,true).path.at(-1)<.05)
})
test('交替涡与确定性种子',()=>{
 const a=seed(911),b=seed(911)
 for(let i=0;i<10;i++)near(a(),b())
 assert.notDeepEqual(wake(.1,2,.125),wake(.1,2,.25))
 near(wake(.3,2,.13)[0],wake(.3,2,2.77)[0])
})
test('错过落点必须复位，提前熄灯不会误过关',()=>{
 assert.equal(lock(3,false,4.6),'locked');assert.equal(lock(3,true,4.6),'moving')
 assert.equal(lock(-5,true,4.6),'retry')
 const g=voyage(),f=lamp()
 g.stage=1;g.theta=-4.58
 f.c={x:0,y:1.03,z:-6};tick(g,.05,f)
 assert.equal(g.theta,56);assert.ok(g.warning>0);assert.equal(advance(g),false)
 g.stage=2;g.warning=0;g.height=.764;f.c={x:0,y:.48,z:-15};tick(g,.05,f)
 assert.equal(g.height,4.32)
})
test('三幕通关、6 m 跨距、门禁、停灯、终幕',()=>{
 const g=voyage(),f=lamp(22),dt=.05
 const aim=()=>{const [x,y,z]=target(g);f.c={x,y,z:z+4};f.lit=true}
 function run(until,maxFrames=600){
  for(let i=0;i<maxFrames&&!until();i++){
   aim();tick(g,dt,f)
   assert.ok(cameraPath(g).flat().every(Number.isFinite))
  }
  assert.ok(until())
 }
 assert.equal(advance(g),false)
 for(let i=0;i<30;i++){aim();tick(g,dt,f)}
 near(g.reel,0)
 Object.assign(f,focus(12));run(()=>g.ready)
 assert.equal(advance(g),true);run(()=>g.stage===1)
 near(cameraPath(g)[0][2],views[1][0][2])
 run(()=>g.theta<1);assert.ok(6.52*Math.cos(g.theta*DEG)>6)
 f.lit=false;tick(g,dt,f);assert.ok(g.ready);advance(g);run(()=>g.stage===2)
 run(()=>g.height<1.05);f.lit=false;tick(g,dt,f)
 assert.ok(g.ready);advance(g);run(()=>g.stage===3)
 run(()=>g.stage===4);run(()=>g.radius>50)
 assert.equal(g.fire,1)
})

test('两节翼与身体共享时间，暗区不漂移，复照后同步推进',async()=>{
 const {Scene,MeshBasicMaterial}=await import('../runtime/three.webgpu.js')
 const {makeLife}=await import('../runtime/life.mjs')
 const scene=new Scene(),step=makeLife(scene,new MeshBasicMaterial(),parts)
 const bird=scene.getObjectByName('苍鹭'),f=lamp(12)
 const [x,y,z]=bird.position.toArray()
 f.c={x,y,z:z+3}
 const pose=()=>[...bird.position.toArray(),...bird.children.flatMap(w=>[w.rotation.x,w.children[0].rotation.x])]
 step(.03,f)
 const lit=pose()
 f.d.x=1;f.d.z=0
 for(let i=0;i<16;i++)step(.05,f)
 assert.deepEqual(pose(),lit)
 f.d.x=0;f.d.z=-1
 step(.03,f)
 const resumed=pose()
 for(const i of [0,3,4,5,6])assert.notEqual(resumed[i],lit[i])
 f.lit=false
 step(.25,f)
 assert.deepEqual(pose(),resumed)
})
test('灯、蓑翁、渡船、绞盘与浮冰有完整的索引和材质数据',async()=>{
 const {Scene,MeshBasicMaterial,BufferGeometry}=await import('../runtime/three.webgpu.js')
 const {makeCraft}=await import('../runtime/craft.mjs')
 const rig=makeCraft(new Scene(),new MeshBasicMaterial(),new BufferGeometry(),parts)
 for(const m of [rig.hand,rig.skiff,rig.ferry,rig.wind,rig.ice,rig.tree]){
  const {attributes:a,index}=m.geometry
  assert.ok(index.count>0&&index.count%3===0)
  for(const attr of Object.values(a)){
   assert.equal(attr.count,a.position.count)
   assert.ok(attr.array.every(Number.isFinite),m.name)
  }
  assert.ok(index.array.every(i=>i<a.position.count),m.name)
 }
 assert.ok(rig.hand.geometry.attributes.finish.array.includes(4))
 assert.ok(rig.skiff.geometry.attributes.finish.array.includes(5))
})

test('Blender 数据按部件分开，所有三角形均有有限坐标和有效索引',()=>{
 assert.deepEqual(Object.keys(parts).sort(),['breaker','heron','lamp','panes','tip0','tip1','wing0','wing1'])
 for(const [key,g] of Object.entries(parts)){
  const n=g.attributes.position.count
  assert.ok(g.index.count%3===0&&g.index.count>0,key)
  assert.ok(g.index.array.every(v=>v<n),key)
  for(const a of Object.values(g.attributes)){
   assert.equal(a.count,n,key)
   assert.ok(a.array.every(Number.isFinite),key)
  }
 }
 assert.equal(parts.breaker.attributes.position.count,256*237)
 assert.equal(parts.panes.index.count,36)
 assert.deepEqual([...new Set(parts.lamp.attributes.finish.array)].sort((x,y)=>x-y),[0,2,4,8,10])
})
test('不完整的 GLB 无法被当作完整模型加载',async()=>{
 await assert.rejects(()=>readStudio(new ArrayBuffer(28)),/GLB/)
})
