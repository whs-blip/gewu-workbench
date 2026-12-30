import {createRequire} from 'node:module'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {start} from './serve.mjs'
const {chromium}=createRequire(import.meta.url)('playwright')
const base=fileURLToPath(new URL('.',import.meta.url))
const dest=resolve(process.env.FU_OUTPUT||'fu-results')
mkdirSync(dest,{recursive:true})
const save=(n,d)=>writeFileSync(resolve(dest,n),Buffer.isBuffer(d)?d:JSON.stringify(d,null,2))
const args=['--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']
if(process.env.CPU_RENDER)args.push('--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-unsafe-webgpu','--enable-features=Vulkan','--use-vulkan=swiftshader')
const {url,server}=await start()
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args})
const errors=[],external=[],warnings=[],layout=[],routes=[]
async function make(){
 const p=await browser.newPage({viewport:{width:960,height:540}});p.setDefaultTimeout(240000)
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,500))})
 p.on('console',m=>{if(m.type()==='error'||m.text().startsWith('{'))console.log(m.text().slice(0,350));if(m.type()==='error')errors.push(m.text().slice(0,500));if(m.type()==='warning'&&!m.text().includes('stall'))warnings.push(m.text().slice(0,150))})
 p.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status())})
 p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(new URL(url).origin+'/'))external.push(r.url())})
 await p.route('**/*',route=>{let u=route.request().url();return /^https?:/.test(u)&&!u.startsWith(new URL(url).origin+'/')?route.abort():route.continue()})
 return p
}
async function open(query){
 const p=await make()
 await p.goto(url+'?pause=1&'+query)
 await p.waitForFunction(()=>window.ready===true)
 let d=await p.evaluate(()=>{
 fu.draw()
 const render=fu.eng.counts
 const sample=document.createElement('canvas');sample.width=48;sample.height=27
 const ctx=sample.getContext('2d');ctx.drawImage(document.querySelector('#view'),0,0,48,27)
 const bytes=ctx.getImageData(0,0,48,27).data
 return {actual:fu.eng.actual,asset:fu.eng.src,bounds:fu.eng.bounds,hits:fu.eng.hits,stage:fu.options().stage,mode:fu.options().mode,render,levels:new Set(bytes).size}
 })
 assert(d.levels>20&&d.render.calls>0)
 console.log(query,d);routes.push({...d,query});return p
}
async function check(p,w,h){
 await p.setViewportSize({width:w,height:h})
 await p.waitForFunction(([w,h])=>innerWidth===w&&innerHeight===h,[w,h])
 await p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))))
 let record=await p.evaluate(()=>{
 const visible=e=>e.getClientRects().length>0
 let fail=[],dialog=document.querySelector('dialog')
 const selectors=dialog.open?'#scroll,.leaf,#plan,#hash,#credits,#seal,#settings,dialog nav,dialog header':'.chrome,#stage,#door,#motto,#slips,#touch,#states,#title,#hint,#key,#states,#inspector,#watch,#gizmo'
 for(let e of document.querySelectorAll(selectors))if(visible(e)){
 let r=e.getBoundingClientRect()
 let box=dialog.open?dialog.getBoundingClientRect():{left:0,right:innerWidth}
 if(r.x<box.left-1||r.right>box.right+1||e.scrollWidth-e.clientWidth>2||!dialog.open&&(r.top< -1||r.bottom>innerHeight+1))fail.push([e.id||e.tagName,Math.round(r.x),Math.round(r.right),Math.round(r.top),Math.round(r.bottom),e.scrollWidth,e.clientWidth])
 }
 return {stage:fu.options().stage,leaf:dialog.open?fu.status().leaf:null,w:innerWidth,h:innerHeight,scroll:dialog.open?dialog.scrollHeight-dialog.clientHeight:0,fail}
 })
 layout.push(record);console.log(JSON.stringify(record))
}
async function snap(){
 let p=await open('stage=lab&phase=.85&tick=244&clean=1')
 const shots=[]
 for(let mode of ['game','dissolve','xray','world']){
 if(mode==='world'){await p.close();p=await open('stage=world&tick=244&clean=1')}
 let info=await p.evaluate(async mode=>{fu.pause();fu.seek(244);
 let {blob,meta}=await fu.photo(mode==='world'?'game':mode)
 window.bytes=new Uint8Array(await blob.arrayBuffer())
 return {...meta,mode,size:bytes.length}
 },mode)
 let data=[]
 for(let off=0;off<info.size;off+=512*1024){
 let s=await p.evaluate(i=>{let r='';for(let j=i;j<Math.min(bytes.length,i+524288);j+=16384)r+=String.fromCharCode(...bytes.subarray(j,j+16384));return btoa(r)},off)
 data.push(Buffer.from(s,'base64'))}
 let buf=Buffer.concat(data);assert.equal(buf.length,info.size)
 assert.deepEqual([buf.readUInt32BE(16),buf.readUInt32BE(20)],[3840,2160])
 shots.push(info);save(mode+'.png',buf);save('shots.json',shots)
 console.log(mode,buf.length,info.tick)
 }
 await p.close()
}
async function test(){
 const p=await open('stage=world&offline=1')
 const run=()=>p.evaluate(()=>({perf:fu.perf,obs:fu.booklet.record(),s:fu.state(),d:fu.status()}))
 const cold=await run()
 console.log('cold',cold.perf)
 await p.setViewportSize({width:1280,height:720})
 const pic=async name=>{await p.screenshot({path:resolve(dest,name+'.png')})}
 await pic('entryUI')
 await p.keyboard.press('Tab')
 await p.waitForSelector('#folio[open]')
 await pic('folioUI')
 await p.keyboard.press('e');await p.keyboard.press('e')
 let hash=await p.evaluate(()=>document.querySelector('#hash').textContent)
 let received=p.waitForEvent('download');await p.click('#sign')
 const downloaded=readFileSync(await (await received).path())
 assert.deepEqual(downloaded,readFileSync(resolve(base,'CREDITS.md')))
 await p.fill('#human','临时自动化校样，不写入归档')
 await p.waitForFunction(old=>document.querySelector('#hash').textContent!==old,hash)
 const edited=await p.evaluate(()=>document.querySelector('#hash').textContent)
 await p.keyboard.press('Escape')
 await p.evaluate(()=>{fu.folio(1);document.querySelector('#start').click();fu.pause();document.querySelector('#rate').click();document.querySelector('#rate').click()})
 let clocks=await p.evaluate(async()=>{
 let f=fu.booklet.record
 const samples=[]
 for(let t of [1,5100,15100,30040]){
 let n=f().elapsedMs
 if(t>n)await new Promise(ok=>setTimeout(ok,t-n))
 samples.push(f().elapsedMs)}
 while(f().endedMs===null)await new Promise(ok=>setTimeout(ok,20))
 return {samples,...f()}})
 console.log('clock',clocks.endedMs)
 await p.evaluate(()=>{fu.pause();fu.seek(0);document.querySelector('#noMotion').click()})
 await p.keyboard.press('w');await p.evaluate(()=>fu.pause())
 let atScreen=await p.evaluate(()=>{fu.draw();let v=fu.eng.cam;return {h:2*Math.atan(Math.tan(v.fov*Math.PI/360)*v.aspect)*180/Math.PI,eye:v.position.y,z:v.position.z,site:fu.state().site}})
 console.log(atScreen)
 await p.keyboard.press('a');await p.keyboard.press('e')
 let lit=await p.evaluate(()=>{fu.pause();return fu.state()})
 await p.keyboard.press('d')
 const near=await p.evaluate(()=>{fu.pause();for(let i=0;i<198;i++)fu.next(false);fu.draw();return fu.state()})
 await pic('closeUI')
 await p.evaluate(()=>{fu.go(4,true);fu.pause();fu.next();fu.draw()})
 let quiet=await p.evaluate(()=>fu.state().quiet)
 await p.evaluate(()=>{fu.go(0,true);fu.pause();fu.draw()})
 await p.keyboard.press('h');await p.keyboard.press('c')
 let clean=await p.evaluate(()=>[fu.status().clean,document.querySelector('#caption').textContent.length>0])
 await p.keyboard.press('h')
 for(let [w,h]of [[390,844],[844,390],[1280,768],[320,660],[1024,680]]){await check(p,w,h);if(w===390)await pic('phoneUI')}
 await p.evaluate(()=>fu.folio(0))
 for(let [w,h]of [[390,844],[844,390],[1280,768]]){
 for(let i=0;i<3;i++){await check(p,w,h);await p.keyboard.press('e')}}
 await p.keyboard.press('q')
 let leaf=await p.evaluate(()=>fu.status().leaf)
 await p.keyboard.press('Tab');await p.keyboard.press('l')
 await p.waitForFunction(()=>fu.options().stage==='lab');await check(p,844,390)
 await p.keyboard.press('l');await p.waitForFunction(()=>fu.options().stage==='world')
 let time=await p.evaluate(async()=>{
 await fu.hear()
 let a=await(await fetch('examples/replay.json')).json();fu.loadData(a);fu.pause()
 for(let i=0;i<491;i++)fu.next()
 let before=fu.state(),events=fu.status().notes
 fu.seek(89);fu.seek(491)
 let after=fu.state(),delta=fu.status().notes-events
 fu.command('lux',6500);fu.command('db',75);fu.command('offline',true)
 let style=getComputedStyle(document.querySelector('#inspector'))
 let colors=[style.color,style.backgroundColor],caps=fu.status().cc
 fu.command('returnTest');fu.pause()
 for(let i=0;i<119;i++)fu.next()
 let pre=fu.state();fu.next();let post=fu.state()
 return {before,after,events,delta,pre,post,stage:fu.options().stage,colors,caps}})
 await p.close()
 const b=await open('stage=lab&phase=.7')
 for(let [w,h]of [[390,844],[844,390],[1280,768],[320,660],[1024,680]]){await check(b,w,h);if(w===1280)await b.screenshot({path:resolve(dest,'labUI.png')})}
 await b.close()
 const proof={browser:browser.version(),args,cold,layout,routes,hash,edited,clocks,atScreen,lit,near,quiet,leaf,clean,time,external,errors,warnings}
 save('browser.json',proof)
 for(let q of ['stage=lab&path=gpu&mode=dissolve','stage=world&path=tsl&mode=dissolve','stage=world&asset=procedural']){
 let page=await open(q);await page.close();save('browser.json',proof)}
 assert.equal(layout.length,20);assert(!layout.some(q=>q.fail.length))
}

async function remount(){
 for(let k of ['gl','gpu','tsl']){
 let p=await make()
 await p.route('**/live.html',r=>r.fulfill({body:readFileSync(resolve(base,'live.html'),'utf8').split('<title>')[0]+'<title>Lifecycle</title>',contentType:'text/html'}))
 await p.goto(url)
 const rows=await p.evaluate(async path=>(await import('./lifecycle.mjs')).lifecycle(path),k)
 save('life-'+k+'.json',{rows,external,errors});await p.close()
 }}
try{
 if(process.argv.includes('--capture'))await snap()
 else if(process.argv.includes('--life'))await remount()
 else await test()
 assert.deepEqual(external,[]);assert.deepEqual(errors,[])
}finally{await browser.close();server.close()}
