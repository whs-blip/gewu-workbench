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
const backend=process.env.M03_BACKEND||'webgl'
assert(['webgl','webgpu','nodes'].includes(backend))
const report={backend,errors:[],warnings:[],offsite:[]}
const {url,server}=await serve()
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args})
 report.chromium=browser.version()
 const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1})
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
 assert.equal(report.frame.air,0)
 assert.equal(report.frame.layout,0)
 assert.equal(report.frame.encoding,0)
 if(process.env.M03_SCREEN)await page.screenshot({path:process.env.M03_SCREEN})
 await page.locator('#sound').click()
 await page.waitForFunction(()=>window.desk.audio.count()>0&&document.getElementById('sound').classList.contains('active'))

 // 从真实实例矩阵反投影扇片内点。命中和事件分别校验，避开屏幕工具条。
 report.pointer=await page.evaluate(()=>{
  const {stage:s,model,ledger,audio}=window.desk,canvas=document.getElementById('stage')
  const rect=canvas.getBoundingClientRect(),batch=s.dial.glassPanels[0].batch
  const initial=model.view().index
  for(const i of [10,8,11,7]){
   if(i===initial)continue
   const m=batch.matrix.clone()
   batch.getMatrixAt(i,m)
   for(const radius of [.76,.62,.88]){
    const p=s.eye.position.clone().set(radius,0,.032).applyMatrix4(m).project(s.eye)
    const x=rect.x+(1+p.x)*rect.width/2,y=rect.y+(1-p.y)*rect.height/2
    if(document.elementFromPoint(x,y)!==canvas||s.hit(p.x,p.y)!==i)continue
    return {i,x,y,initial,date:ledger.rows[i].date,y0:m.elements[13],z0:m.elements[14],
     silt:s.clay.scale.y,stroke:document.querySelector('.mc-bar').textContent,
     voicesBefore:audio.count(),groups:document.querySelectorAll('.m3chart [data-i]').length}
   }
  }
  throw Error('未找到不受工具条遮挡的月份扇片')
 })
 const target=report.pointer
 assert.equal(target.groups,24)
 assert.equal(target.initial,9)
 await page.mouse.move(target.x,target.y)
 report.hover=await page.evaluate(()=>{
  const {model}=window.desk,start=model.view()
  document.getElementById('step').click()
  const v=model.view()
  return {index:start.index,knob:window.KNOBS.monthIndex,input:+document.getElementById('monthIndex').value,
   steps:v.tick-start.tick,partial:v.lift[v.index]}
 })
 for(const key of ['index','knob','input'])assert.equal(report.hover[key],target.i,key)
 assert.equal(report.hover.steps,2)
 assert(report.hover.partial>0&&report.hover.partial<1)

 // 第二次实绘。实测选中扇片升程及线性面积变化，不用调用次数代替几何检查。
 report.lift=await page.evaluate(i=>{
  const $=s=>document.querySelector(s),d=window.desk
  $('.m3chart [data-enc="1"]').click()
  $('.m3chart [data-base="65"]').click()
  d.model.step(110,false)
  d.render()
  const batch=d.stage.dial.glassPanels[0].batch,m=batch.matrix.clone()
  batch.getMatrixAt(i,m)
  const reference=d.ledger.rows.find(r=>r.date==='1854-12')['Disease.rate']
  const k=d.ledger.rows[i]['Disease.rate']/reference
  return {index:d.model.view().index,selected:+$('.m3chart .current').dataset.i,date:$('.m3chart time').textContent,
   y:m.elements[13],z:m.elements[14],complete:d.model.view().lift[i],k,lf:d.stats().lf,bar:$('.mc-bar').textContent,
   label:$('.mc-area').textContent,alert:$('.mc-bar').classList.contains('alert'),cut:window.KNOBS.barTruncatePct,
   rate:+$('.mc-values .mc-kind0 b').textContent,expectedRate:d.ledger.rows[i]['Disease.rate']}
 },target.i)
 const t=report.lift
 assert.equal(t.index,target.i)
 assert.equal(t.selected,target.i)
 assert.equal(t.complete,1)
 assert.equal(t.date,target.date)
 assert.equal(t.rate,t.expectedRate)
 assert(t.y>target.y0&&t.z>target.z0)
 assert(Math.abs(t.lf-t.k-1)<1e-9)
 assert(t.alert&&t.cut===65&&t.bar!==target.stroke&&t.label.includes(t.lf.toFixed(3)))

 // 真实鼠标点击 SVG 月组，核对反向联动及全部参数往返。
 await page.locator('.m3chart g[data-i="12"]').click()
 report.controls=await page.evaluate(()=>{
  const $=s=>document.querySelector(s),d=window.desk
  const selected=d.model.view().index
  const changed=[]
  for(const n of document.querySelectorAll('#ranges input')){
   const saved=n.value
   n.value=n.value===n.max?n.min:n.max
   n.dispatchEvent(new Event('input'))
   const ok=+n.value===window.KNOBS[n.id]&&+n.value!==+saved
   n.value=saved;n.dispatchEvent(new Event('input'))
   if(ok&&window.KNOBS[n.id]===+saved)changed.push(n.id)
  }
  const first=d.stage.root.children.find(o=>o.name),visible=first.visible
  $('#tree label input').click()
  const toggled=first.visible!==visible
  $('#tree label input').click()
  $('#single').click()
  $('.m3chart [data-enc="0"]').click()
  $('.m3chart [data-base="0"]').click()
  $('#slice').click()
  const plane=d.model.view().plane,mode=d.stats().mode
  $('#slice').click()
  $('[data-mode=xray]').click()
  const xray=d.stats().mode
  $('button[data-mode=scene]').click()
  const scene=d.stats().mode
  $('button[data-mode=game]').click()
  return {selected,changed,toggled,restored:first.visible===visible,plane,mode,xray,scene,game:d.stats().mode}
 })
 const c=report.controls
 assert.equal(c.selected,12)
 assert.equal(new Set(c.changed).size,16)
 assert(c.toggled&&c.restored&&c.plane===1)
 assert.deepEqual([c.mode,c.xray,c.scene,c.game],['dissolve','xray','scene','game'])

 await page.locator('#tour').click()
 await page.waitForFunction(()=>window.desk.model.view().tour===1)
 report.tour=await page.evaluate(()=>{
  const d=window.desk,{model,audio,ledger}=d
  const months=[],start=model.view().tick
  const budget=Math.ceil(120*ledger.rows.length/window.KNOBS.sonifyTempo)
  while(model.view().tour&&model.view().tick-start<=budget){
   const i=model.view().index
   if(i!==months.at(-1))months.push(i)
   model.step()
  }
  const voices=audio.count(),active=model.view().tour
  window.KNOBS.volume=0
  const silent=audio.count()
  audio.note(9)
  const muted=silent===audio.count()
  window.KNOBS.volume=40
  audio.note(9)
  return {months,ticks:model.view().tick-start,budget,active,voices,muted,reopened:audio.count()>silent}
 })
 assert.deepEqual(report.tour.months,Array.from({length:24},(_,i)=>i))
 assert.equal(report.tour.active,0)
 assert.equal(report.tour.ticks,report.tour.budget)
 assert(report.tour.voices>target.voicesBefore&&report.tour.muted&&report.tour.reopened)

 // 第三次实绘。巡演到末月，读出八扇转角与淤泥网格缩放，核对异常副本未进入图表。
 report.after=await page.evaluate(()=>{
  const $=s=>document.querySelector(s),d=window.desk,{model,ledger,stage}=d
  const official=ledger.rows[9].Disease,hash=ledger.view().hash
  $('.m3chart [data-action=tamper]').click()
  const attack=ledger.view()
  model.send('tour',1)
  const blocked=!model.view().tour
  d.render()
  const stats=d.stats(),angles=stage.windows.map(w=>w.initial.angleTo(w.wing.quaternion))
  const guarded=!$('#warning').hidden&&$('#tour').disabled&&$('.mc-auth').classList.contains('alert')
  const chart={date:$('.m3chart time').textContent,bar:$('.mc-bar').textContent,normal:!$('.mc-bar').classList.contains('alert')}
  const quiet=d.audio.count()
  $('.m3chart [data-action=restore]').click()
  const restored=ledger.view().hash===hash&&!ledger.view().tampered&&!$('.mc-auth').classList.contains('alert')
  const isolated=official===ledger.rows[9].Disease&&Object.isFrozen(ledger.rows[9])
  const rollback=model.view().tick
  d.seek(0)
  const silentSeek=d.audio.count()===quiet
  d.seek(rollback)
  return {hash,attack,blocked,guarded,isolated,restored,stats,angles,silt:stage.clay.scale.y,
   quiet,silentSeek,chart,finalIndex:model.view().index}
 })
 const a=report.after
 assert(a.attack.tampered&&a.attack.hash!==a.hash&&a.blocked&&a.guarded&&a.isolated&&a.restored)
 assert.equal(a.quiet,target.voicesBefore)
 assert(a.silentSeek)
 assert.equal(a.finalIndex,23)
 assert.equal(a.stats.month,'1856-03')
 assert.equal(a.chart.date,a.stats.month)
 assert(a.chart.normal&&a.chart.bar===target.stroke)
 assert.equal(a.stats.layout,1)
 assert.equal(a.stats.encoding,0)
 assert.equal(a.stats.air,1)
 assert(a.angles.length===8&&a.angles.every(theta=>theta>1)&&a.silt<target.silt)
 const presetText=await readFile(new URL('./examples/preset.json',import.meta.url),'utf8')
 // 文件入口需整份接受或整份拒绝，错误配方不能污染已播放的时间轴。
 const checkpoint=await page.evaluate(()=>JSON.stringify(window.desk.model.replay()))
 await page.locator('#pick').setInputFiles({name:'out-of-range.json',mimeType:'application/json',
  buffer:Buffer.from(JSON.stringify({knobs:{...JSON.parse(presetText).knobs,monthIndex:8,radius:1000}}))})
 await page.waitForFunction(()=>document.querySelector('#logs .error')?.textContent.includes('配方范围'))
 const rejected=await page.evaluate(()=>JSON.stringify(window.desk.model.replay()))
 assert.equal(rejected,checkpoint)
 await page.locator('#pick').setInputFiles({name:'preset.json',mimeType:'application/json',buffer:Buffer.from(presetText)})
 await page.waitForFunction(()=>document.querySelector('#logs div')?.textContent.includes('已载入 preset.json'))
 report.imports=await page.evaluate(()=>({knobs:{...window.KNOBS}}))
 assert.deepEqual(report.imports.knobs,JSON.parse(presetText).knobs)
 report.imports.invalidRejected=rejected===checkpoint
 const tape=JSON.parse(await readFile(new URL('./examples/replay.json',import.meta.url),'utf8'))
 await page.locator('#pick').setInputFiles({name:'replay.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(tape))})
 await page.waitForFunction(()=>document.querySelector('#logs div')?.textContent.includes('已载入 replay.json'))
 assert.deepEqual(await page.evaluate(()=>window.desk.model.replay()),tape)
 report.imports.events=tape.events.length
 report.release=await page.evaluate(()=>window.desk.dispose())
 for(const key of ['audio','remaining','canvases','children'])assert.equal(report.release[key],0,key)

 await page.goto(url+'explainer.html')
 await page.waitForFunction(()=>document.querySelectorAll('#rows tr').length===24||document.getElementById('check')?.textContent.includes('实验已暂停'))
 report.paper=await page.evaluate(()=>{
  const $=id=>document.getElementById(id)
  const zero=+$('lf').textContent,k=+$('k').textContent
  $('linear').click()
  const linear=+$('lf').textContent
  $('to').value=$('from').value;$('to').dispatchEvent(new Event('change'))
  const same=$('lf').textContent
  $('to').value='23';$('to').dispatchEvent(new Event('change'))
  $('sqrt').click()
  const end=+$('lf').textContent
  $('cut').value='65';$('cut').dispatchEvent(new Event('input'))
  const cut=+$('barlf').textContent
  $('cut').value='0';$('cut').dispatchEvent(new Event('input'))
  const baseline=+$('barlf').textContent
  $('tamper').click()
  const intercepted=$('actual').textContent!==$('expected').textContent&&$('integrity').classList.contains('warn')
  $('restore').click()
  return {rows:$('rows').rows.length,zero,k,linear,same,end,cut,baseline,intercepted,actual:$('actual').textContent}
 })
 const p=report.paper
 assert.equal(p.rows,24)
 assert.equal(p.zero,1)
 assert(Math.abs(p.linear-p.k-1)<.001)
 assert.equal(p.same,'未定义')
 assert.equal(p.end,1)
 assert(p.cut>1&&p.baseline===1&&p.intercepted)
 assert.equal(p.actual,report.frame.hash)
 assert.deepEqual(report.errors,[])
 assert.deepEqual(report.offsite,[])
 report.passed=true
}catch(e){
 report.failure=e.stack||String(e)
 throw e
}finally{
 await browser?.close();server.close()
 const text=JSON.stringify(report,null,2)
 if(out){mkdirSync(dirname(out),{recursive:true});writeFileSync(out,text+'\n')}
 console.log(text)
}
