import {createHash} from 'node:crypto'
import {readFile,writeFile,readdir,mkdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {resolve,relative,sep} from 'node:path'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
import {runUnit} from './tests/unit.mjs'
import {startBrowser} from './tests/browser.mjs'
import {serve} from './serve.mjs'
const here=fileURLToPath(new URL('.',import.meta.url)),local=p=>resolve(here,p)
const root='/special/blueprint-brief/',lab='/labs/action-to-hardware/'
const sha=data=>createHash('sha256').update(data).digest('hex')
const flags=process.argv.slice(2),capture=flags.includes('--capture')
const evidence={pack:'C201 R1',unit:runUnit(),scope:'AI 辅助生成 · 课堂概念。软件测试不验证硬件、价格、声压、整机安全或文物尺寸。'}
const knobs=JSON.parse(await readFile(local('KNOBS.json'),'utf8'))
const {default:rules}=await import('./runtime/rules.js')
for(const preset of knobs.presets){
 const state=rules.fresh(preset.scene)
 for(const [key,value] of Object.entries(preset))assert.deepEqual(state[key],value)
}
evidence.verifiedPresets=knobs.presets.length
evidence.declaredTargets={mm:[76,64,52],grams:215,materialCNY:[32,105,168],uploadSeconds:0,hardwareMeasured:false}
evidence.renderer='Procedural 3D geometry to orthographic SVG + 2D SVG + CSS. Chromium Page.captureScreenshot.'
evidence.measurements={defaultDesk:'1600 × 900 CSS design units',contrastOnWhite:contrast('#151922','#ffffff'),contrastOnPale:contrast('#151922','#edf4ff')}
function contrast(a,b){
 const lum=hex=>hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=0.04045?x/12.92:Math.pow((x+.055)/1.055,2.4)).reduce((v,x,i)=>v+x*[.2126,.7152,.0722][i],0)
 return +((lum(b)+.05)/(lum(a)+.05)).toFixed(2)
}
assert(evidence.measurements.contrastOnWhite>14&&evidence.measurements.contrastOnPale>14)
console.log('PASS unit',Object.keys(evidence.unit).length)
if(!flags.includes('--software')){
 if(!flags.includes('--unit'))console.log('node verify.mjs --unit | --software [--capture]')
 process.exit(0)
}
const plates=['entrance','three-tracks','bone-translation','iid-triad','xray-layout','lab']
const preview={entrance:'assets/previews/game.webp','bone-translation':'assets/previews/dissolve.webp','xray-layout':'assets/previews/xray.webp',lab:'../../labs/action-to-hardware/preview.webp'}
async function sums(){
 let files=[]
 for(let dir of ['.','../../labs/action-to-hardware']){
  for(let item of await readdir(local(dir),{recursive:true,withFileTypes:true})){
   if(!item.isFile())continue
   let path=relative(here,resolve(item.parentPath,item.name)).split(sep).join('/')
   if(path!=='SHA256SUMS'&&path!=='.DS_Store')files.push(path)
  }
 }
 return (await Promise.all(files.sort().map(async p=>sha(await readFile(local(p)))+'  '+p+'\n'))).join('')
}
if(capture){for(let dir of ['assets/previews','evidence'])await mkdir(local(dir),{recursive:true})}
const {server,origin}=await serve()
let browser
try{
 browser=await startBrowser(origin)
 const {logs,call,evaluate:ev,open,ready,metrics,capture:shot}=browser
 let {product,protocolVersion}=await call('Browser.getVersion')
 evidence.engine={product,protocolVersion,node:process.version,viewport:[3840,2160],dpr:1}
 evidence.controls={};evidence.remount={};evidence.plates={}
 await metrics(1600,900)
 const click=k=>ev(`document.querySelector('[data-op="${k}"]').click()`)
 const slider=(k,n)=>ev(`(()=>{let s=document.getElementById("${k}");s.value=${n};s.dispatchEvent(new Event('input',{bubbles:true}));return +s.value})()`)
 const key=async key=>{for(let type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,key,code:key==='x'?'KeyX':key,windowsVirtualKeyCode:({x:88,Tab:9,Escape:27})[key]})}
 const brief=()=>ev('Work.brief()'),stat=()=>ev('Work.status()')
 const jump=async()=>{
  let url=await ev("document.querySelector('a.jump').href")
  await ev("document.querySelector('a.jump').click()");await ready(url)
 }
 async function remount(k){
  const cycles=[]
  const get=()=>ev('JSON.stringify(Work.status())')
  const baseline=await get()
  const listenerCount=async()=>{
   let counts=[]
   for(let expression of ['window','document.getElementById("desk")']){
    let obj=(await call('Runtime.evaluate',{expression})).result.objectId
    let info=await call('DOMDebugger.getEventListeners',{objectId:obj,depth:0})
    counts.push(info.listeners.length)
    await call('Runtime.releaseObject',{objectId:obj})
   }
   return counts
  }
  let counts=await listenerCount()
  for(let i=0;i<3;i++){
   await click('audio');assert((await stat()).audio)
   if(k==='main'){
    await click('export')
    await ev(`(()=>{const click=HTMLAnchorElement.prototype.click;try{HTMLAnchorElement.prototype.click=()=>{};document.querySelector('[data-op="json"]').click()}finally{HTMLAnchorElement.prototype.click=click}})()`)
    assert.equal((await stat()).urls,1)
   }
   await ev('Work.destroy()')
   const off=await stat()
   assert.equal(off.bindings+off.roots+off.urls,0);assert(!off.audio&&!off.frame&&!off.drag&&!off.mounted)
   const offListeners=await listenerCount();assert.deepEqual(offListeners,[0,0])
   await ev('Work.mount()');assert.equal(await get(),baseline)
   const onListeners=await listenerCount();assert.deepEqual(onListeners,counts)
   cycles.push({offListeners,onListeners,rootsAfterDestroy:off.roots,urlsAfterDestroy:off.urls,audioAfterDestroy:off.audio,pendingFrame:off.frame})
  }
  evidence.remount[k]={scope:'window + #desk listeners, owned DOM roots, audio reference, frame, pointer and object URLs. Not a heap proof.',cycles}
 }
 const noOverflow=async()=>{
  const offenders=await ev(`[...document.querySelectorAll('.exp,.sheet,.track,.verdict,.detail,.spread,dialog,.controls')].filter(n=>n.scrollWidth>n.clientWidth+2||n.scrollHeight>n.clientHeight+2).map(n=>[n.className,n.scrollHeight,n.clientHeight,n.scrollWidth,n.clientWidth])`)
  assert.deepEqual(offenders,[])
 }
 await open(root+'index.html?archive=1')
 await remount('main')
 await key('Tab');assert(await ev('!!document.querySelector("dialog[open] .table")'))
 await key('Escape');assert(await ev('!document.querySelector("dialog")'))
 await key('x');assert.equal((await stat()).mode,'xray-layout');await click('part-0');await key('x')
 assert.equal((await stat()).mode,'entrance')
 for(let i=0;i<4;i++){await click('scene-'+i);assert.equal((await brief()).settings.scene,i)}
 await click('scene-0');await click('wire');assert((await stat()).wire);await click('wire')
 for(let [type,x,y] of [['mousePressed',788,484],['mouseMoved',1000,553],['mouseReleased',1000,553]])await call('Input.dispatchMouseEvent',{type,x,y,button:'left',buttons:type==='mouseReleased'?0:1,clickCount:1})
 await wait(70);assert.notEqual((await stat()).yaw,-27)
 await click('pet');assert((await stat()).pet)
 await click('blind');await click('plain');assert((await stat()).plain);await click('close')
 await click('page-2')
 const paths=new Set()
 for(let x of [0,47,100]){await slider('morph',x);paths.add(await ev('document.querySelector("#liveBone").innerHTML'))}
 assert.equal(paths.size,3)
 await click('page-3');await slider('price',167);assert(!(await brief()).audit.business)
 await slider('price',168);assert((await brief()).audit.pass)
 await click('cloud-1');assert(!(await brief()).audit.tech);await click('cloud-0')
 await click('export');await noOverflow()
 let downloads=await ev(`(async()=>{
 let blobs=[],original=URL.createObjectURL,trigger=HTMLAnchorElement.prototype.click
 try{
 URL.createObjectURL=function(b){blobs.push(b);return original.call(URL,b)}
 HTMLAnchorElement.prototype.click=function(){}
 for(let k of ['json','svg'])document.querySelector('[data-op="'+k+'"]').click()
 const [j,x]=await Promise.all(blobs.map(b=>b.text()))
 let doc=new DOMParser().parseFromString(x,'image/svg+xml')
 return {jsonValid:R.valid(JSON.parse(j)),xmlValid:!doc.querySelector('parsererror')&&doc.documentElement.nodeName==='svg',includesBudget:x.includes('¥168'),svgBytes:blobs[1].size}
 }finally{URL.createObjectURL=original;HTMLAnchorElement.prototype.click=trigger}
})()`)
 assert(downloads.jsonValid&&downloads.xmlValid&&downloads.includesBudget)
 evidence.controls={hotkeys:['Tab','Escape','X'],drag:true,wire:true,pet:true,blind:true,scenes:4,morphSamples:paths.size,downloads}
 await click('close');await jump();assert.equal((await stat()).mode,'lab');assert.equal((await brief()).settings.price,168)
 await remount('lab');await click('plain');await click('touch');assert((await stat()).pet)
 await click('scene-1');await click('force')
 assert(await ev('document.querySelector("#trackhint .risk").textContent.includes("5 倍")'))
 await click('cloud-1');await noOverflow()
 await click('force');await click('scene-0')
 for(let [v,c] of [[29,32],[30,105],[69,105],[70,168]]){await slider('memory',v);assert.equal((await brief()).materialCNY,c)}
 for(let i=0;i<6;i++){await click('sensor-'+i);assert.equal((await brief()).settings.sensor,i)}
 await click('out-2');await click('out-3');assert(await ev('!!document.querySelector("#feedback.risk")'))
 await click('power-0');await click('cloud-1');await slider('price',35)
 assert.equal((await brief()).audit.risk.length,4);await noOverflow()
 await click('out-4');assert.deepEqual((await brief()).settings.out,[4])
 await click('scene-2');await jump();assert.equal((await stat()).mode,'entrance');assert.equal((await brief()).settings.scene,2)
 evidence.controls.twoWayState=true;evidence.controls.lab={overpower:true,overload:true,allSensors:true,silence:true,combinedRisk:true}
 await open(root+'explainer.html');assert(await ev('document.querySelectorAll("article h2").length===4'))
 const recorded=capture?null:JSON.parse(await readFile(local('EVIDENCE.json'),'utf8'))
 for(let plate of plates){
  console.log('Checking '+plate)
  await metrics(3840,2160)
  await open(plate==='lab'?lab+'index.html?archive=1':root+'index.html?plate='+plate)
  assert.equal((await stat()).mode,plate)
  await noOverflow()
  const layout=await ev(`({w:innerWidth,h:innerHeight,loaded:[...document.fonts].map(f=>f.status),scroll:document.documentElement.scrollHeight>innerHeight||document.documentElement.scrollWidth>innerWidth,external:[...document.querySelectorAll('[href],[src]')].map(n=>n.href||n.src).filter(x=>typeof x==='string'&&/^https?:/.test(x)&&!x.startsWith(location.origin+'/'))})`)
  assert.deepEqual(layout,{w:3840,h:2160,loaded:['loaded','loaded'],scroll:false,external:[]})
  const file='evidence/'+plate+'.png'
  const png=capture?await shot():await readFile(local(file))
  assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a')
  let width=png.readUInt32BE(16),height=png.readUInt32BE(20)
  assert.deepEqual([width,height],[3840,2160])
  evidence.plates[plate]={file,width,height,sha256:sha(png),bytes:png.length}
  if(capture)await writeFile(local(file),png)
  else assert.deepEqual(evidence.plates[plate],recorded.plates[plate])
  if(preview[plate]){
   if(capture){await metrics(1280,720);await wait(150);await writeFile(local(preview[plate]),await shot('webp'))}
   assert.equal((await readFile(local(preview[plate]))).toString('ascii',8,12),'WEBP')
  }
 }
 await open(root+'plates.html')
 const gallery=await ev(`(async()=>{const a=[...document.images];for(let i of a)i.loading='eager';await Promise.all(a.map(i=>i.decode()));return a.map(i=>[i.naturalWidth,i.naturalHeight])})()`)
 assert.equal(gallery.length,6);assert(gallery.every(([w,h])=>w===3840&&h===2160))
 assert.deepEqual(logs.errors,[]);assert.deepEqual(logs.failures,[]);assert.deepEqual(logs.external,[])
 evidence.network=logs
 evidence.status='PASS'
 if(capture){
  evidence.generatedUTC=new Date().toISOString()
  await writeFile(local('EVIDENCE.json'),JSON.stringify(evidence,null,2)+'\n')
  await writeFile(local('SHA256SUMS'),await sums())
 }else{assert.equal(await sums(),await readFile(local('SHA256SUMS'),'utf8'))}
 console.log('PASS software · 6 PNGs · 3+3 remounts · bidirectional state · SHA256',logs)
}catch(e){if(browser)console.error(browser.logs);throw e}
finally{if(browser)await browser.close();server.close()}
