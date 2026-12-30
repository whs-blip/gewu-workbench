import{chromium}from'playwright'
import {start}from'../serve.mjs'
import {resolve} from 'node:path'
import {writeFileSync,mkdirSync}from'node:fs'
import assert from 'node:assert/strict'
const dir=resolve(process.env.FU_OUTPUT||'fu-results')
mkdirSync(dir,{recursive:true})
const {url,server}=await start()
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required',...(process.env.CPU_RENDER?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[])]})
try{
 const context=await browser.newContext({viewport:{width:960,height:540}})
 const p=await context.newPage(),external=[],errors=[],late=[]
 let down=false
 p.on('pageerror',e=>errors.push(String(e)))
 p.on('request',r=>{if(r.url().startsWith('http')){if(!r.url().startsWith(new URL(url).origin+'/'))external.push(r.url());if(down)late.push(r.url())}})
 p.setDefaultTimeout(150000)
 await p.goto(url+'?pause=1&stage=world&offline=1')
 await p.waitForFunction(()=>window.ready)
 const timings=await p.evaluate(()=>{let g=fu.eng.r.getContext();g.finish();let pixel=new Uint8Array(4)
 g.readPixels(480,270,1,1,g.RGBA,g.UNSIGNED_BYTE,pixel)
 return {...fu.perf,flushMs:performance.now(),pixel:Array.from(pixel)}})
 console.log(timings)
 await context.setOffline(true);down=true
 const proof=await p.evaluate(async()=>{
 await fu.hear();fu.command('offline',true);fu.command('go',11);fu.command('ignite');fu.pause()
 const net=navigator.onLine,modes=[0],counts=[]
 for(let j=0;j<2010;j++){
 if([316,338,357].includes(j)){fu.command('ignite');fu.pause()}
 fu.next()
 let m=fu.state().m
 if(m!==modes.at(-1))modes.push(m)
 if([164,340,392,1978].includes(j)){fu.draw();counts.push(fu.eng.counts)}
 }
 let notes=fu.status().notes
 let reset=[]
 for(let n=0;n<10;n++){
 fu.command('phase',.8);fu.pause()
 for(let j=0;j<7200;j++)fu.next(false)
 let s=fu.state()
 reset.push({tick:s.tick,p:s.p,site:s.site,idle:s.idle,fire:s.fire})
 }
 fu.command('go',13);fu.pause()
 for(let j=0;j<543;j++)fu.next(false)
 fu.draw()
 return {net,modes,counts,notes,reset}
 })
 console.log(proof.modes,proof.counts)
 assert.equal(proof.net,false);assert.equal(proof.notes>0,true)
 assert(proof.reset.every(e=>!e.fire&&!e.p&&!e.site&&e.idle===0));assert.equal(new Set(proof.modes).size,4)
 const meta=await p.evaluate(async()=>{
 let {blob,meta}=await fu.photo('game')
 window.bytes=new Uint8Array(await blob.arrayBuffer())
 return {...meta,size:bytes.length}})
 let data=[]
 for(let off=0;off<meta.size;off+=524288)data.push(Buffer.from(await p.evaluate(i=>{
 let r='';for(let j=i;j<Math.min(bytes.length,i+524288);j+=16384)r+=String.fromCharCode(...bytes.subarray(j,j+16384));return btoa(r)},off),'base64'))
 writeFileSync(resolve(dir,'bird.png'),Buffer.concat(data))
 const dispose=await p.evaluate(()=>fu.dispose())
 const all={timings,proof,meta,errors,external,late,dispose}
 writeFileSync(resolve(dir,'island.json'),JSON.stringify(all,null,2))
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.deepEqual(late,[])
}finally{await browser.close();server.close()}

