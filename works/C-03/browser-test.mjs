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
 const p=await browser.newPage({viewport:{width:960,height:540}});p.setDefaultTimeout(120000)
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,500))})
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500));if(m.type()==='warning'&&!m.text().includes('stall'))warnings.push(m.text().slice(0,150))})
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
 const selectors=dialog.open?'#scroll,#plate,#seal,#settings,dialog nav,dialog header':'.chrome,#stage,#door,#motto,#slips,#touch,#palm,#title,#hint,#key,#sky,#states,#inspector,#watch,#gizmo'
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
 let p=await open('stage=lab&tick=873&clean=1')
 const shots=[]
 for(let mode of ['game','dissolve','xray','world']){
 if(mode==='world'){await p.close();p=await open('stage=world&hour=17.8&cm=33&tick=873&clean=1')}
 let info=await p.evaluate(async mode=>{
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
 let p=await open('stage=world')
 assert.equal(routes[0].stage,'world')
 const time=await p.evaluate(()=>{
 let out=[]
 fu.command('distance',34)
 for(let h of [7.5,12,17.7,23]){
 fu.command('clock',h);let a=fu.state().beats
 for(let i=0;i<850;i++)fu.next(false)
 fu.draw();let s=fu.state()
 out.push({hour:s.clock,quiet:s.quiet,drive:s.drive,light:s.light,beats:s.beats-a,mode:s.mode})}
 fu.go(3);for(let i=0;i<130;i++)fu.next(false)
 return {out,guard:fu.state().mode}
 })
 assert.equal(time.guard,3);assert(time.out.every((s,i)=>i%2?s.quiet&&!s.drive&&s.beats>0:!s.quiet&&s.beats===0))
 for(let [w,h]of [[1440,810],[390,844],[844,390],[360,740],[1024,768]])await check(p,w,h)
 await p.keyboard.press('Tab')
 for(let [w,h] of [[1280,760],[390,844],[844,390]]){
 for(let i=0;i<3;i++){await check(p,w,h);assert.equal(layout.at(-1).leaf,i);await p.keyboard.press('e')}}
 await p.keyboard.press('q');assert.equal(await p.evaluate(()=>fu.status().leaf),2)
 await p.keyboard.press('Tab')
 await p.keyboard.press('l');await p.waitForFunction(()=>fu.options().stage==='lab');await check(p,844,390)
 await p.keyboard.press('l');await p.waitForFunction(()=>fu.options().stage==='world')
 await p.keyboard.press('h');if(await p.evaluate(()=>fu.status().cc))await p.keyboard.press('c');await p.keyboard.press('c')
 const clean=await p.evaluate(()=>[fu.status().clean,document.querySelector('#caption').textContent.length>0])
 assert.deepEqual(clean,[true,true]);await p.close()
 p=await open('stage=lab');assert.equal(routes.at(-1).stage,'lab')
 for(let [w,h] of [[390,844],[844,390],[1280,768],[320,660],[1024,680]])await check(p,w,h)
 const test=await p.evaluate(async()=>{
 const data=await (await fetch('./examples/replay.json')).json()
 fu.loadData(data);fu.seek(0)
 await fu.hear()
 for(let i=0;i<491;i++)fu.next()
 let before=fu.state(),events=fu.status().notes
 fu.seek(89);fu.seek(491)
 let after=fu.state(),delta=fu.status().notes-events
 await fu.hear()
 fu.showStage('lab',true);fu.command('cap',false);fu.next(false);let drop=fu.state()
 fu.command('cap',true);fu.next(false);let normal=fu.state()
 let r=await fetch('firmware/houxi/houxi.ino');let code=await r.text()
 return {before,after,delta,events,failed:drop.failed,recovered:!normal.failed,ino:r.ok&&code.includes("void setup()")}
 })
 assert.deepEqual(test.before,test.after);assert.equal(test.delta,0);assert(test.events>0);assert(test.failed&&test.recovered&&test.ino)
 await p.close()
 for(let query of ['stage=lab&path=gpu&mode=dissolve','stage=world&path=tsl&mode=dissolve','stage=world&asset=procedural']){
 p=await open(query)
 await p.evaluate(()=>{fu.draw();fu.selectMode('xray');fu.draw()});await p.close()}
 assert.equal(routes.at(-1).asset,'procedural')
 save('browser.json',{browser:browser.version(),args,layout,routes,test,time,clean,errors,external,warnings})
 assert(!layout.some(r=>r.fail.length))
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
