import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {serve} from './serve.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
import {dirname} from 'node:path'
import {parseArgs} from 'node:util'
import assert from 'node:assert/strict'

const {values,positionals}=parseArgs({allowPositionals:true,options:{report:{type:'string'}}})
const out=values.report||positionals[0]
const sw=process.env.SWIFTSHADER==='1'||/\/browser\/chromium$/.test(process.env.CHROME_PATH||'')
const args=['--disable-dev-shm-usage']
if(sw)args.push('--no-sandbox','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--use-angle=swiftshader',
 '--use-gl=angle','--enable-unsafe-webgpu','--enable-features=Vulkan','--use-vulkan=swiftshader','--disable-vulkan-surface')
const backend=process.env.M04_BACKEND||'webgl'
assert(['webgl','webgpu','nodes'].includes(backend))
const report={backend,passed:false,errors:[],warnings:[],offsite:[]}
const {url,server}=await serve()
let browser,page
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args})
 report.chromium=browser.version()
 page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1})
 page.setDefaultTimeout(420000)
 page.on('pageerror',e=>report.errors.push(e.stack||String(e)))
 page.on('response',r=>{if(r.status()>=400)report.errors.push(r.status()+' '+r.url())})
 page.on('console',m=>{
  if(m.type()==='error')report.errors.push(m.text())
  if(m.type()==='warning'&&!report.warnings.includes(m.text()))report.warnings.push(m.text())
 })
 page.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==new URL(url).origin)report.offsite.push(r.url())})
 await page.goto(url+'live.html?manual=1&backend='+backend)
 await page.waitForFunction(()=>window.__READY__===true||!!window.bootError)
 const error=await page.evaluate(()=>window.bootError?String(window.bootError.stack||window.bootError):'')
 if(error)throw Error(error)
 report.frame=await page.evaluate(()=>window.desk.stats())
 assert.equal(report.frame.backend,backend)
 assert(report.frame.drawCalls>0&&report.frame.pmrem&&report.frame.visibleTriangles>0)
 if(process.env.M04_SCREEN)await page.screenshot({path:process.env.M04_SCREEN})
 const click=id=>page.locator('#'+id).click({timeout:90000})
 const download=async(id,name)=>{
  const pending=page.waitForEvent('download',{timeout:120000})
  await click(id)
  const file=await pending
  assert.equal(file.suggestedFilename(),name)
  return JSON.parse(await readFile(await file.path(),'utf8'))
 }
 await click('sound')
 await page.waitForFunction(()=>window.desk.audio.count()>0&&document.getElementById('sound').classList.contains('active'))
 report.audio={voices:await page.evaluate(()=>window.desk.audio.count())}
 assert(report.audio.voices>1)
 // 从已挂载模型的肩、肘求出上臂中点，从脸朝向所在的竖直面反投影目标角。
 async function drag(key){
  const path=await page.evaluate(key=>{
   const {stage:s}=window.desk,r=s.rig,c=document.getElementById('stage'),b=c.getBoundingClientRect()
   const arm=key==='armElevation'
   s.camera(arm?'joint':'wide',true)
   const xy=p=>{
    p.project(s.eye)
    const x=b.x+(1+p.x)*b.width/2,y=b.y+(1-p.y)*b.height/2
    if(document.elementFromPoint(x,y)!==c)throw Error(key+' 投影不在视口')
    return [x,y]
   }
   const a=r.point(r.shoulder),u=r.point(r.elbow),angle=78*Math.PI/180
   const start=arm?a.clone().lerp(u,.5):a.clone().set(-1.55,0,-.48)
   const end=arm?a.clone().add(a.clone().set(0,-.28*Math.cos(angle),-.28*Math.sin(angle))):start.clone().setZ(-2.48)
   return {start:xy(start),end:xy(end),before:window.KNOBS[key],
    initialJoint:Math.atan2(a.z-u.z,a.y-u.y)*180/Math.PI}
  },key)
  await page.mouse.move(...path.start)
  await page.mouse.down()
  try{
   assert(await page.evaluate(()=>window.desk.stage.dragging),'未命中 '+key)
   await page.mouse.move(...path.end,{steps:8})
  }finally{await page.mouse.up()}
  return {...path,...await page.evaluate(key=>{
   const d=window.desk,r=d.stage.rig
   r.update(window.KNOBS,d.model.view())
   const e=r.point(r.elbow).sub(r.point(r.shoulder))
   return {after:window.KNOBS[key],slider:+document.getElementById(key).value,dragging:d.stage.dragging,
    joint:Math.atan2(-e.z,-e.y)*180/Math.PI,view:r.point(r.eyes).z+4.68}
  },key)}
 }
 report.arm=await drag('armElevation')
 assert(!report.arm.dragging&&report.arm.after===report.arm.slider&&Math.abs(report.arm.after-78)<2)
 assert(Math.abs(report.arm.initialJoint-report.arm.before)<1e-6)
 assert(Math.abs(report.arm.joint-report.arm.after)<1e-6)
 report.floor=await drag('viewDistance')
 assert(!report.floor.dragging&&report.floor.after===report.floor.slider&&Math.abs(report.floor.after-2.2)<.05)
 assert(Math.abs(report.floor.view-report.floor.after)<1e-6)
 report.alerts=await page.evaluate(()=>{
  const $=id=>document.getElementById(id),d=window.desk
  $('near').click()
  const near=d.model.view()
  $('stress').click();$('play').click()
  d.render()
  const stress=d.model.view(),warning=$('warning').hidden?'':$('warning').textContent
  const report={top:near.top,near:near.near,ce:stress.ce,risk:stress.risk,warning,
   dose:[window.KNOBS.armElevation,window.KNOBS.sessionSeconds],red:$('deck').querySelectorAll('.red').length}
  $('pause').click();$('reset').click();$('step').click()
  return {...report,restored:[window.KNOBS.viewDistance,window.KNOBS.armElevation,d.model.view().risk],
   step:d.model.view().tick-stress.tick}
 })
 const a=report.alerts
 assert(a.top>25&&a.near&&a.risk==='red'&&a.ce>=80&&a.red===2&&a.warning.includes('25°'))
 assert.deepEqual(a.dose,[85,180])
 assert.deepEqual(a.restored,[4.2,25,'green'])
 assert.equal(a.step,2)
 await click('sound')
 await page.waitForFunction(()=>!document.getElementById('sound').classList.contains('active'))
 report.audio.muted=true
 report.controls=await page.evaluate(()=>{
  const $=s=>document.querySelector(s),d=window.desk
  const changed=[]
  for(const n of document.querySelectorAll('#ranges input')){
   const saved=n.value
   n.value=n.value===n.max?n.min:n.max
   n.dispatchEvent(new Event('input'))
   const ok=+n.value===window.KNOBS[n.id]&&+n.value!==+saved
   n.value=saved;n.dispatchEvent(new Event('input'))
   if(ok&&window.KNOBS[n.id]===+saved)changed.push(n.id)
  }
  const obj=d.stage.root.children.find(o=>o.name),visible=obj.visible
  $('#tree label input').click();const toggled=obj.visible!==visible
  $('#tree label input').click()
  $('#slice').click()
  const plane=d.model.view().plane,mode=d.stats().mode
  $('#slice').click()
  const modes=['scene','xray','game'].map(id=>{
   $('button[data-mode="'+id+'"]').click()
   return d.stats().mode
  })
  const menus=['#quality','#rate'].map(id=>Array.from($(id).options,opt=>{
   const n=$(id);n.value=opt.value;n.dispatchEvent(new Event('change'))
   return n.value
  }))
  const cues=[0,1,2,3].map(i=>{
   $('#cue'+i).click()
   const v=d.model.view()
   return [v.act,v.progress,v.pitch,v.light]
  })
  $('#scrub').value=45;$('#scrub').dispatchEvent(new Event('input'))
  return {changed,toggled,restored:obj.visible===visible,plane,mode,modes,menus,cues,weights:d.model.view().weights}
 })
 const c=report.controls
 assert.equal(new Set(c.changed).size,16)
 assert(c.toggled&&c.restored&&c.plane===1&&c.mode==='dissolve')
 assert.deepEqual(c.modes,['scene','xray','game'])
 assert.deepEqual(c.menus,[['high','medium','low'],['.1','.5','1','2']])
 assert.deepEqual(c.cues.map(a=>a.slice(0,2)),[[0,0],[1,35],[2,69],[3,100]])
 for(const j of [2,3])assert.equal(new Set(c.cues.map(a=>a[j])).size,4)
 assert(c.weights[0]===2&&c.weights[1]>1&&c.weights[1]<2&&c.weights[2]===1&&c.weights[3]===1)
 await click('kiosk')
 report.loop=await page.evaluate(()=>{
  const d=window.desk,m=d.model,before=d.cue()
  m.step(before.output.ticks/2);const mid=m.view()
  m.step(before.output.ticks/2);const after=d.cue()
  return {start:before.stateHash,end:after.stateHash,mid:mid.progress,ticks:after.current.tick-before.current.tick}
 })
 assert.equal(report.loop.start,report.loop.end)
 assert.equal(report.loop.mid,100)
 assert.equal(report.loop.ticks,5760)
 const cue=await download('cuefile','showreel-cue-sheet.json')
 assert.deepEqual(cue,await page.evaluate(()=>window.desk.cue()))
 assert.equal(cue.current.mode,'kiosk')
 assert.equal(cue.output.frames,2880)
 assert.equal(cue.cues.length,12)
 assert.equal(cue.disclosure.standard,'GB 45438—2025')
 assert.equal(cue.disclosure.implicit.AIGC.Label,'1')
 report.cue={hash:cue.stateHash,output:cue.output,disclosure:cue.disclosure}
 await click('kiosk')
 await click('pause')
 // 替换同一份 GLB，应有新对象和新材质，内容摘要不变。
 const rig=()=>page.evaluate(()=>{
  const {rig:r}=window.desk.stage
  return {uuid:r.wrapper.uuid,hash:r.hash,heated:r.heated.length,parts:r.arm.size,
   joints:[r.shoulder,r.elbow,r.wrist,r.neck].map(n=>n.name)}
 })
 const before=await rig()
 const picker=page.waitForEvent('filechooser',{timeout:120000})
 await click('swap')
 await (await picker).setFiles({name:'visitor_rig.glb',mimeType:'model/gltf-binary',
  buffer:await readFile(new URL('./assets/visitor_rig.glb',import.meta.url))})
 const swapped=async old=>{
  await page.waitForFunction(id=>!document.getElementById('swap').disabled&&window.desk.stage.rig.wrapper.uuid!==id,old.uuid,{timeout:60000})
  const current=await rig()
  assert.equal(current.hash,old.hash)
  assert.deepEqual(current.joints,old.joints)
  assert(current.heated>0&&current.parts>0)
  return current
 }
 const imported=await swapped(before)
 await click('defaultRig')
 report.visitor={before,imported,restored:await swapped(imported)}
 await click('cue1')
 // 手动模式无 RAF 主循环。进入测试全屏后实绘一次，再等待真实的五秒定时器。
 const answer=await page.evaluate(()=>{
  document.getElementById('blind').click()
  window.desk.render()
  return window.desk.stats().act
 })
 await page.locator('#question[open]').waitFor({timeout:120000})
 await page.locator('#question button[data-a="'+answer+'"]').click()
 const ticket=await download('ticket','clearance.json')
 assert.equal(ticket.result,'待复核')
 assert(ticket.checks.trial&&ticket.trials.length===1&&ticket.trials[0].elapsedMs>=4990)
 assert(ticket.correct===1&&ticket.wcag>=4.5&&ticket.checks.fields&&ticket.checks.load&&ticket.checks.angles)
 for(const id of ['explicitOk','implicitOk','siteOk'])await page.locator('#'+id).check()
 const checked=await download('ticket','clearance.json')
 assert(Object.values(checked.checks).every(Boolean))
 assert.equal(checked.result,'课堂核验完成')
 report.clearance={simulated:true,elapsedMs:ticket.trials[0].elapsedMs,wcag:ticket.wcag,initial:ticket.result,
  checked:checked.result,checks:checked.checks,note:'自动化样例。未进行观众实测、现场审核或发行认证。'}
 for(const id of ['explicitOk','implicitOk','siteOk'])await page.locator('#'+id).uncheck()
 const replay=await download('record','replay.json')
 const preset=await download('preset','preset.json')
 assert.deepEqual(preset.knobs,await page.evaluate(()=>({...window.KNOBS})))
 await click('demo')
 await page.locator('#pick').setInputFiles({name:'replay.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(replay))})
 await page.waitForFunction(()=>document.querySelector('#logs div')?.textContent.includes('已载入 replay.json'))
 assert.deepEqual(await page.evaluate(()=>window.desk.model.replay()),replay)
 report.replay={events:replay.events.length,tick:replay.tick}
 assert.equal(await page.locator('#logs .error').count(),0)
 report.release=await page.evaluate(()=>window.desk.dispose())
 for(const key of ['audio','remaining','canvases','children'])assert.equal(report.release[key],0,key)
 assert(report.release.aborted)
 await page.goto(url+'explainer.html')
 await page.waitForFunction(()=>document.getElementById('viewDistance')||document.getElementById('controls')?.textContent.includes('实验加载失败'))
 report.paper=await page.evaluate(()=>{
  const $=id=>document.getElementById(id)
  const initial=['horizontal','center','top','ce'].map(id=>+$(id).value)
  $('stress').click();const stress=[+$('ce').value,$('readings').dataset.risk]
  $('near').click();const near=[+$('top').value,$('readings').dataset.near]
  $('reset').click()
  $('progress').value=45;$('progress').dispatchEvent(new Event('input'))
  const zones=Array.from($('zone-test').children,b=>{b.click();return $('zone-msg').textContent})
  return {initial,stress,near,zones,hot:document.querySelectorAll('.track b.hot').length,link:$('apply').hash}
 })
 const p=report.paper
 const baseline=[...report.frame.angles,report.frame.ce]
 p.initial.forEach((v,i)=>assert(Math.abs(v-baseline[i])<=.0051))
 assert.equal(p.stress[1],'red')
 assert(Math.abs(p.stress[0]-a.ce)<.0051&&Math.abs(p.near[0]-a.top)<.0051&&p.near[1]==='true')
 assert(p.hot===1&&p.link.includes('scrollProgress=45'))
 ;['亲密','个人','社交','公共'].forEach((zone,i)=>assert(p.zones[i].includes(zone)))
 assert.deepEqual(report.errors,[])
 assert.deepEqual(report.offsite,[])
 report.passed=true
}catch(e){
 report.failure=e.stack||String(e)
 if(page&&!report.release)report.release=await page.evaluate(()=>window.desk?.dispose()).catch(()=>null)
 throw e
}finally{
 await browser?.close();server.close()
 const text=JSON.stringify(report,null,2)
 if(out){mkdirSync(dirname(out),{recursive:true});writeFileSync(out,text+'\n')}
 console.log(text)
}
