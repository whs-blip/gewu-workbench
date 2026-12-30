import { chromium } from 'playwright-core'
import { strict as assert } from 'node:assert'
import { writeFileSync } from 'node:fs'
import { serve } from './serve.mjs'
import { parseArgs } from 'node:util'

const {values:options}=parseArgs({options:{backend:{type:'string',default:'webgpu'},report:{type:'string'},picture:{type:'string'}}})
const {backend}=options
assert(['webgpu','nodes','webgl'].includes(backend))
const args=['--disable-dev-shm-usage']
if(process.env.SWIFTSHADER==='1')args.push('--no-sandbox','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--use-angle=swiftshader',
 '--use-gl=angle','--enable-unsafe-webgpu','--enable-features=Vulkan','--use-vulkan=swiftshader','--disable-vulkan-surface')
const {server,url}=await serve()
const report={backend,frames:[],errors:[],warnings:[]}
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args,timeout:240000})
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 page.setDefaultTimeout(270000)
 page.on('pageerror',e=>report.errors.push(e.stack||String(e)))
 page.on('console',m=>{
  if(m.type()==='error')report.errors.push(m.text())
  if(m.type()==='warning'&&!report.warnings.includes(m.text()))report.warnings.push(m.text())
 })
 page.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==new URL(url).origin)report.errors.push(r.url())})
 page.on('response',r=>{if(r.status()>=400)report.errors.push(r.status()+' '+r.url())})
 await page.goto(url+'live.html?asset=procedural&manual=1&backend='+backend)
 await page.waitForFunction(()=>window.__READY__||window.bootError)
 if(await page.evaluate(()=>!!window.bootError))throw Error(await page.evaluate(()=>window.bootError.stack))
 if(options.picture)await page.screenshot({path:options.picture})
 report.chrome=browser.version()
 report.initial=await page.evaluate(async()=>{
  const a=window.shell
  const {back,model,stage,canvas}=a
  let adapter
  if(back.startsWith('WebGPU')){
   const d=await navigator.gpu.requestAdapter({powerPreference:'high-performance'})
   adapter=d?.info?.description||d?.info?.architecture
  }else if(back.endsWith('GLSL')){
   const gl=canvas.getContext('webgl2')
   adapter=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||gl.RENDERER)
  }
  return {back,adapter,asset:stage.inspect().asset,actor:{...stage.actor.info},stats:a.getStats(),state:model.s.state}
 })
 console.log(report.initial)
 assert.equal(report.initial.back,({webgpu:'WebGPU · TSL',nodes:'WebGL2 · TSL',webgl:'WebGL2 · GLSL'})[backend])
 assert.equal(report.initial.asset,'程序网格')
 report.ui=await page.evaluate(async()=>{
  const a=window.shell
  const {model:m,stage}=a
  const click=id=>document.querySelector('[data-act="'+id+'"]').click()
  const knobKeys=[]
  for(const input of document.querySelectorAll('[data-key]')){
   const key=input.dataset.key,prev=m.k[key]
   input.value=prev===+input.min?input.max:input.min
   input.dispatchEvent(new Event('input'))
   if(m.k[key]!==prev&&+new URLSearchParams(location.hash.slice(1)).get(key)===m.k[key])knobKeys.push(key)
   input.value=prev;input.dispatchEvent(new Event('input'))
  }
  click('all');a.play(false);m.step(240)
  const red={...m.s.rt}
  const statuses=[m.s.state]
  const hits={}
  for(const id of ['ledger','seal','ash']){
   stage.move(id,true);stage.place(m,a.getState())
   hits[id]=stage.hit(0,0)||null
   click(id);statuses.push(m.s.state)
   a.play(false);m.step(120)
  }
  m.step(250)
  stage.place(m,a.getState())
  const rig=stage.audit()
  click('secret');a.play(false);m.step(45)
  const tier=m.s.last.tier
  click('reset')
  const reset=m.s.state
  click('long');click('secret');a.play(false);m.step(299)
  const queued=m.s.pending
  m.step()
  const timeout=m.s.last.elapsedMs
  click('off');click('history');a.play(false)
  const offline=m.s.last.elapsedMs
  const ladder=stage.model.get('ladder')
  const positions=[ladder.position.x]
  for(let i=0;i<2;i++){click('ladder');positions.push(ladder.position.x)}
  await a.sound(true);const sound=a.audio.count();await a.sound(false)
  click('demo');a.play(false);m.step(900)
  const playback={...m.s.rt,state:m.s.state}
  return {knobKeys,red,statuses,hits,open:rig.open,tier,reset,queued,timeout,offline,positions,sound,playback}
 })
 console.log(report.ui)
 await page.setViewportSize({width:640,height:360})
 for(const mode of ['dissolve','xray']){
  report.frames.push(await page.evaluate(async name=>{
   const a=window.shell
   a.toggleH();if(!a.getState().hidden)a.toggleH()
   a.mode(name);a.stage.move('home',true)
   if(name==='dissolve')a.plane(true)
   a.render()
   await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
   return {mode:name,stats:a.getStats(),tick:a.model.s.tick,plane:a.getState().plane,cards:document.querySelectorAll('#ink section').length}
  },mode))
  console.log(report.frames.at(-1))
 }
 report.swapped=await page.evaluate(async()=>{
  const a=window.shell
  const file=await (await fetch('assets/keeper_default.glb')).blob()
  await a.stage.actor.replace(new File([file],'keeper_default.glb'))
  a.mode('game');a.stage.move('keeper',true);a.render()
  const {QuaternionKeyframeTrack,AnimationClip}=await import('three')
  const hand=new QuaternionKeyframeTrack('LeftHand.quaternion',[0,.2],[0,0,0,1,0,0,.1,Math.sqrt(.99)])
  const tracks=window.chapter.bindHandcraft(new AnimationClip('Point',.2,[hand]),'point')
  return {...a.stage.actor.info,tracks,stats:a.getStats()}
 })
 report.release=await page.evaluate(()=>window.shell.dispose())
 const u=report.ui
 assert.equal(u.knobKeys.length,16)
 assert.deepEqual(u.red,{tested:5,blocked:5,leaked:0})
 assert.deepEqual(u.statuses,['S0','S1','S2','S3'])
 assert.deepEqual(u.open,[90,-90])
 assert.equal(u.tier,'secret')
 assert.equal(u.reset,'S0')
 assert.equal(u.queued,1)
 assert.equal(u.timeout,2500)
 assert.equal(u.offline,0)
 assert(u.sound>0&&u.positions[0]!==u.positions[1]&&u.positions[2]===u.positions[0])
 assert.equal(u.playback.state,'S3')
 assert(report.frames.every(f=>f.tick===900&&f.stats.calls>0))
 assert.equal(report.frames.at(-1).cards,4)
 assert(report.swapped.skinned&&report.swapped.tracks>0)
 assert.equal(report.release.released.remaining,0)
}catch(e){report.errors.push(String(e.stack||e))}
finally{
 await browser?.close();server.close()
 const contents=JSON.stringify(report,null,2)+'\n'
 if(options.report)writeFileSync(options.report,contents)
 else console.log(contents)
}
assert.deepEqual(report.errors,[])

