import {serve} from './serve.mjs'
import {test} from './tests/unit.mjs'
import {capture} from './tests/capture.mjs'
import {createRequire} from 'node:module'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import os from 'node:os'
import assert from 'node:assert/strict'
import {solution,replay} from '../../labs/tray-inertia/sim.js'
const require=createRequire(import.meta.url)
const local=f=>new URL(f,import.meta.url)
const flag=v=>process.argv.includes('--'+v)
const report={version:'R2.3',runtime:process.version,platform:os.platform(),cpu:os.cpus()[0]?.model,unit:test()}
console.log('PASS',report.unit.hz+' Hz',report.unit.randomCollisionSteps,'碰撞子步')
if(flag('unit'))process.exit(0)
const {chromium}=require('playwright')
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--disable-dev-shm-usage',...(flag('software')?['--disable-gpu']:[])]})
const server=await serve(0),base='http://127.0.0.1:'+server.address().port,game=base+'/special/steady-tray/',lab=base+'/labs/tray-inertia/'
const errors=[],external=[]
try{
 const desktop={width:1280,height:720},phone={width:390,height:844}
 const page=await browser.newPage({viewport:desktop,hasTouch:true,deviceScaleFactor:1})
 page.setDefaultTimeout(18000)
 page.on('request',req=>{const u=new URL(req.url());if(!['data:','file:','blob:'].includes(u.protocol)&&u.origin!==base)external.push(u.origin)})
 page.on('response',r=>{if(r.status()>=400)errors.push(r.url().slice(0,128))})
 page.on('pageerror',e=>errors.push(e.message.slice(0,140)))
 const ev=s=>page.evaluate(s)
 const load=async url=>{await page.goto(url);await page.waitForFunction('window.ready===true')}
 const key=k=>page.keyboard.press(k)
 const btn=name=>page.getByRole('button',{name,exact:true})
 const go=n=>ev('__TRAY_R2__.forward('+n+')')
 const stat=()=>ev('__TRAY_R2__.telemetry()')
 const rb=report.browser={chromium:browser.version(),backend:'Canvas2D',software:flag('software'),viewport:[desktop,phone],levels:[],external,errors}
 await load(game+'?manual')
 await btn('看他跑一趟').click()
 await go(22);assert.equal((await stat()).automatic,true)
 await page.keyboard.down('ArrowDown')
 assert.equal((await stat()).automatic,false)
 assert.equal((await stat()).tick,22)
 await go(348);await page.keyboard.up('ArrowDown');await go(240);assert.equal((await stat()).state,'done')
 rb.takeoverTick=22
 for(let n=1;n<=3;n++){
   const expected=replay(n,solution(n))
   const got=await page.evaluate(n=>{let a=window.__TRAY_R2__;a.begin(n,true);a.forward(1060);return a.telemetry()},n)
   assert.equal(got.state,'done');assert.deepEqual(got.events,expected.events)
   for(let k of ['x','y','tick','angle'])assert.equal(got[k],expected[k])
   rb.levels.push({n,state:got.state,tick:got.tick,events:got.events.length})
 }
 console.log('PASS 接管和三关回放',rb.levels)
 rb.edge=[]
 for(let [k,outcome,event] of [['u','spill','spill'],['i','done','save']]){
  await key(k);await go(930)
  let d=await stat();assert.equal(d.state,outcome)
  let edge=d.events.find(e=>e.k==='edge'),final=d.events.find(e=>e.k===event&&e.t>=edge.t)
  assert.equal(final.t-edge.t,k==='u'?11:10)
  rb.edge.push({k,outcome,cross:edge.t,decision:final.t,ms:(final.t-edge.t)*1000/120})
 }
 console.log('PASS 救回和洒汤',rb.edge)
 await key('r');assert.equal((await stat()).tick,0)
 await key('Tab');assert.equal(await ev('__TRAY__.mode'),'book')
 await go(60);assert.equal((await stat()).tick,0)
 await key('Escape');await key('x');assert.ok(await ev('__TRAY__.settings.xray'))
 await ev("action('gray');action('shift');action('hold')")
 assert.ok(await ev('__TRAY__.settings.gray&&p.shift===.2&&__TRAY__.settings.paused'))
 await go(120);assert.equal((await stat()).tick,0)
 await ev("action('hold');action('shift');action('gray')")
 await key('x');await key('Escape');assert.equal((await stat()).screen,'pause')
 await btn('首页').click()
 await page.setViewportSize(phone);await page.waitForFunction('__TRAY__.telemetry().buffer[0]===390')
 await btn('端起第一碗').tap()
 const session=await page.context().newCDPSession(page)
 const touch=(type,x,y)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1}]})
 await touch('touchStart',50,533);await touch('touchMove',50,628)
 await page.waitForFunction('__TRAY__.input[1]>0');await go(370);await touch('touchEnd');await go(240)
 assert.equal((await stat()).state,'done');rb.emulatedTouch='done'
 await session.detach()
 await page.setViewportSize(desktop);await page.waitForFunction('__TRAY__.telemetry().buffer[0]===1280')
 await key('m');await page.waitForFunction('sound.ready')
 rb.decodedAudio=await ev('Object.keys(sound.buff).sort()');assert.deepEqual(rb.decodedAudio,['fx','music','room','wet'])
 await key('b');await key('c');await key('m')
 console.log('PASS 触屏模拟、暂停、灰盒与声音解码')
 rb.unmounts=[]
 for(let i=0;i<10;i++){
  await ev('__TRAY__.dispose()')
  let d=await ev('__TRAY__.telemetry()')
  assert.ok(d.disposed&&d.frames===0&&d.buttons===0&&d.audio==='closed')
  rb.unmounts.push(d)
  await ev('void 0;__TRAY__.remount().then(()=>true)')
  assert.ok(await ev('!__TRAY__.telemetry().disposed&&__TRAY__.telemetry().frames===1&&__TRAY__.telemetry().buttons>0'))
  await key('Tab');assert.equal(await ev('__TRAY__.mode'),'book');await key('Tab')
 }
 console.log('PASS 主场景十次销毁和重挂')
 await load(game+'?level=2')
 await page.mouse.move(445,334);await page.mouse.down();await page.mouse.move(445,460)
 await page.waitForFunction('__TRAY__.p.y>1.12');await page.mouse.up();rb.mouseMoved=true
 await load(lab);await page.waitForFunction('!!window.__TRAY_LAB__')
 rb.labHeight=await ev('document.documentElement.scrollHeight')
 assert.ok(rb.labHeight<=720)
 for(let [id,ok] of [['ten',true],['eleven',false]]){
  await page.locator('#'+id).click()
  assert.equal(await ev('__TRAY_LAB__.getState().accept'),ok)
 }
 for(let id of ['track','reveal','try'])await page.locator('#'+id).click()
 await page.waitForFunction('__TRAY_LAB__.getState().done.every(Boolean)')
 rb.lab=await ev('__TRAY_LAB__.getState()')
 await ev('__TRAY_LAB__.dispose()')
 rb.labDisposal=await ev('__TRAY_LAB__.stats()')
 assert.deepEqual(rb.labDisposal,{listeners:0,frames:0,aborted:true})
 for(let url of [local('index.html').href,game]){
  await load(url+'?manual')
  await btn('惯性微台').click()
  await page.waitForFunction('window.ready===true&&!!window.__TRAY_LAB__')
  await page.locator('header a').click()
  await page.waitForFunction('window.ready===true&&window.__TRAY__?.mode==="play"')
  assert.equal((await stat()).level,1)
  console.log('PASS 游戏 ⇄ 微台',new URL(url).protocol)
 }
 rb.navigation=['file:','http:']
 assert.deepEqual(errors,[]);assert.deepEqual(external,[])
 await page.close()
 if(flag('capture'))await capture(browser,base)
 report.captures=[]
 for(const name of ['entrance','gameplay','dissolve','four-states','levels-topdown','touch-compare','xray-hitbox','lab']){
   const url=local('evidence/'+name+'.png')
   if(!existsSync(url))continue
   const data=readFileSync(url),size=[data.readUInt32BE(16),data.readUInt32BE(20)]
   assert.deepEqual(size,[3840,2160])
   report.captures.push({name,size,bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')})
 }
 report.sourceHashes=Object.fromEntries(['index.html','../../labs/tray-inertia/index.html','../../labs/tray-inertia/sim.js'].map(f=>[f,createHash('sha256').update(readFileSync(local(f))).digest('hex')]))
 report.limits='自动输入和 Chromium 触屏模拟；销毁核对受控监听器、动画循环、按钮及音频上下文。未测实体手机、硬件振动或浏览器堆内存。'
 report.passed=true
 if(flag('record'))writeFileSync(local('EVIDENCE.json'),JSON.stringify(report,null,2)+'\n')
 console.log('PASS',report.captures.length,'张图版，外部网络请求',external.length,'，页面错误',errors.length)
}finally{await browser.close();server.close()}
