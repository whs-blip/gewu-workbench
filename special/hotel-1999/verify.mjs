import {readFileSync,existsSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {start} from './serve.mjs'
import './tests/unit.mjs'
const base=dirname(fileURLToPath(import.meta.url))
if(existsSync(resolve(base,'SHA256SUMS'))){
 for(let row of readFileSync(resolve(base,'SHA256SUMS'),'utf8').trim().split('\n')){
   const hash=row.slice(0,64),path=row.slice(66)
   let content=readFileSync(resolve(base,path))
   assert.equal(createHash('sha256').update(content).digest('hex'),hash,path)
   if(path.endsWith('.png')&&path.startsWith('evidence/')){
     assert.equal(content.readUInt32BE(16),3840)
     assert.equal(content.readUInt32BE(20),2160)
   }
 }
 console.log('File hashes and dimensions OK')
}
if(process.argv.includes('--software')){
 const {chromium}=createRequire(import.meta.url)('playwright')
 let server=start(0)
 await new Promise(resolve=>server.once('listening',resolve))
 const baseURL='http:'+String.fromCharCode(47,47)+'127.0.0.1:'+server.address().port
 const args=['--disable-dev-shm-usage','--disable-gpu-watchdog','--enable-unsafe-swiftshader','--use-angle=swiftshader']
 if(process.argv.includes('--gpu'))args.push('--enable-unsafe-webgpu','--use-vulkan=swiftshader','--enable-features=Vulkan','--disable-vulkan-surface','--use-webgpu-adapter=swiftshader')
 let browser
 try{
   browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args})
   const p=await browser.newPage({viewport:{width:768,height:432}}),errors=[]
   p.on('request',r=>{let link=r.url();if(link.startsWith('http')&&!link.startsWith(baseURL+'/'))errors.push(link)})
   p.on('pageerror',e=>errors.push(e.message))
   p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
   p.setDefaultTimeout(120000)
   const gpu=process.argv.includes('--gpu')
   await p.goto(baseURL+'/special/hotel-1999/'+(gpu?'?backend=gpu':''))
   await p.waitForFunction(()=>!!window.hotel)
   await p.locator('#start').click()
   await p.waitForFunction(()=>hotel.read().audio==='running'&&hotel.read().time>.08)
   let backend=await p.evaluate(()=>hotel.read().backend)
   console.log('render backend',backend)
   assert.equal(backend,gpu?'WebGPU':'WebGL2')
   await p.evaluate(()=>hotel.pause(false))
   for(let t of [4,17,30,42,57,68,87.72]){
     let r=await p.evaluate(async n=>{
       hotel.seek(n);await new Promise(f=>requestAnimationFrame(()=>requestAnimationFrame(f)))
       return hotel.read()
     },t)
     assert.equal(r.time,t)
     assert(r.voices>0)
   }
   await p.keyboard.press('b');await p.keyboard.press('b')
   assert.equal(await p.evaluate(()=>hotel.read().mode),2)
   await p.keyboard.press('b')
   await p.locator('#book').click()
   await p.locator('a[href*=impasto-hotel]').first().click()
   await p.waitForFunction(()=>!!window.lab)
   await p.locator('header a').click()
   await p.waitForFunction(()=>!!window.hotel)
   const release=await p.evaluate(async()=>{
     const {sound}=await import('./runtime/film/mix.js')
     const sizes=[]
     for(let i=0;i<3;i++){
       const engine=await sound()
       await engine.dispose()
       sizes.push(engine.live())
     }
     return sizes
   })
   assert.deepEqual(release,[0,0,0])
   assert.deepEqual(errors,[])
   console.log('Scenes, layers, offline links, three audio disposals OK')
 }finally{if(browser)await browser.close();server.close()}
}
