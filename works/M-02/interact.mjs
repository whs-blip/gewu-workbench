import {chromium} from 'playwright-core'
import {serve} from './serve.mjs'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {url,server}=await serve()
const sw=process.env.SWIFTSHADER==='1'
const args=sw?['--disable-dev-shm-usage','--no-sandbox','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--use-angle=swiftshader','--use-gl=angle','--enable-unsafe-webgpu','--enable-features=Vulkan','--use-vulkan=swiftshader','--disable-vulkan-surface']:[]
const report={errors:[],warnings:[],offsite:[]}
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args})
 report.chromium=browser.version()
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 page.setDefaultTimeout(300000)
 page.on('pageerror',e=>report.errors.push(e.stack))
 page.on('response',r=>{if(r.status()>=400)report.errors.push(r.status()+' '+r.url())})
 page.on('console',m=>{
  if(m.type()==='error')report.errors.push(m.text())
  if(m.type()==='warning')report.warnings.push(m.text())
 })
 page.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==new URL(url).origin)report.offsite.push(r.url())})
 await page.goto(url+'live.html?backend='+(process.env.M02_BACKEND||'webgl')+'&manual=1')
 await page.waitForFunction(()=>window.__READY__||!!window.bootError)
 if(await page.evaluate(()=>!!window.bootError))throw Error(await page.evaluate(()=>window.bootError.stack))
 report.frame=await page.evaluate(()=>window.desk.stats())
 if(process.env.M02_SCREEN)await page.screenshot({path:process.env.M02_SCREEN})
 await page.locator('#sound').click()
 await page.waitForFunction(()=>window.desk.audio.count()>0)
 report.tests=await page.evaluate(()=>{
  const $=sel=>document.querySelector(sel)
  const click=(op,i)=>{const n=$('[data-op="'+op+'"]'+(i==null?'':'[data-index="'+i+'"]'));if(!n||n.disabled)throw Error('按钮未启用 '+op+' '+i);n.click()}
  const {model,stage}=window.desk,v=model.view
  const original=v().hash
  click('task',2);click('point',2)
  const blocked=v().blocked,guarded=$('[data-op=approve]').disabled,locked=v().hash===original
  click('no',2);click('no',5);click('approve')
  const changed=v().hash!==original
  click('undo');const rollback=v().hash===original;click('redo')
  const stamp=v().hash
  click('chaos',1);model.step(90);const streaming=v().stream.length
  click('cancel');model.step(560)
  const canceled=v().hash===stamp&&!v().preview
  click('chaos',3)
  const scroll=$('.ed-scroll'),overflow=scroll.textContent.length,
    contains=scroll.scrollWidth<=scroll.clientWidth+1&&scroll.scrollHeight>scroll.clientHeight
  click('chaos',4);const preserved=v().hash===stamp&&$('.ed-error p').textContent===v().approvedText
  click('chaos',0);click('chaos',2);click('safe')
  const form=$('#editor form')
  form.elements.quote.value='凡构屋之制，皆以材为祖。'
  form.elements.locator.value='校读练习 · 营造法式卷四'
  form.requestSubmit()
  const custom=v().rows.at(-1).sourceId
  click('yes',v().rows.length-1);click('approve')
  const approved=v().hash
  const n=v().tick
  $('#step').click()
  const step=v().tick-n
  let count=0
  for(const el of document.querySelectorAll('#ranges input')){
   const start=el.value
   el.value=el.value===el.max?el.min:el.max
   el.dispatchEvent(new Event('input'))
   if(+el.value===window.KNOBS[el.id])count++
   el.value=start;el.dispatchEvent(new Event('input'))
  }
  $('#tree label input').click()
  const toggled=!stage.root.children.find(o=>o.name).visible
  $('#tree label input').click()
  const P=stage.bench.getObjectByName('lever'),pt=P.position.clone()
  pt.set(5.1,.31,3.34).project(stage.eye)
  const b=$('#stage').getBoundingClientRect(),lever=stage.hit(pt.x,pt.y,v())
  return {blocked,guarded,locked,changed,rollback,streaming,canceled,overflow,contains,preserved,custom,approved,
   stamp,step,count,toggled,lever,xy:[b.x+(.5+pt.x/2)*b.width,b.y+(.5-pt.y/2)*b.height]}
 })
 const q=report.tests
 await page.mouse.click(...q.xy)
 report.undoLever=await page.evaluate(()=>window.desk.model.view().hash)
 await page.keyboard.down('Shift');await page.mouse.click(...q.xy);await page.keyboard.up('Shift')
 report.redoLever=await page.evaluate(()=>window.desk.model.view().hash)
 report.release=await page.evaluate(()=>window.desk.dispose())
 await page.goto(url+'explainer.html')
 await page.locator('#rows #decision2').waitFor()
 report.paper=await page.evaluate(()=>{
  const buttons=[...document.querySelectorAll('#rows button')].length
  for(let i=0;i<buttons;i++)document.querySelectorAll('#rows button')[i].click()
  document.querySelector('#approve').click()
  const signed=!document.querySelector('#undo').disabled
  document.querySelector('#undo').click()
  return {buttons,signed,redo:!document.querySelector('#redo').disabled}
 })
 assert.deepEqual(report.errors,[])
 assert.deepEqual(report.offsite,[])
 for(const key of ['guarded','locked','changed','rollback','canceled','contains','preserved','toggled'])assert(q[key],key)
 assert.equal(q.blocked,2);assert(q.streaming>0);assert.equal(q.overflow,2400);assert.equal(q.custom,'U1')
 assert.equal(q.step,2);assert.equal(q.count,16);assert.equal(q.lever?.lever,true)
 assert.equal(report.undoLever,q.stamp);assert.equal(report.redoLever,q.approved)
 assert.equal(report.release.audio,0);assert(report.paper.signed&&report.paper.redo)
}finally{
 await browser?.close();server.close()
 const data=JSON.stringify(report,null,2)
 if(process.argv[2])writeFileSync(process.argv[2],data)
 console.log(data)
}
