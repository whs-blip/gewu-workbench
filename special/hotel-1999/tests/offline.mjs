import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {statSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const {chromium}=createRequire(import.meta.url)('playwright')
const go=new URL('../../../labs/impasto-hotel/00-START.html',import.meta.url)
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--disable-dev-shm-usage','--disable-gpu-watchdog','--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const errors=[]
try{
 const p=await browser.newPage({viewport:{width:760,height:440},offline:true})
 p.setDefaultTimeout(180000)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
 p.on('request',r=>{if(r.url().startsWith('http'))errors.push(r.url())})
 await p.goto(go.href)
 const files=await p.evaluate(()=>[...document.links,...document.images].map(n=>n.href||n.src))
 for(const file of files)assert(statSync(fileURLToPath(file)).size>0)
 await p.evaluate(()=>Promise.all([...document.images].map(im=>{im.loading='eager';return im.decode()})))
 console.log('Local gallery assets and links',files.length)
 const link=await p.locator('a.button').last().evaluate(a=>a.href)
 const dest=new URL(link);dest.search='?still'
 await p.goto(dest.href)
 await p.waitForFunction(()=>!!window.pass)
 await p.keyboard.press('p')
 await p.evaluate(()=>pass.ready)
 let evidence=await p.evaluate(()=>{
    let rooms=[pass.p.i],views=[],k=0
    const mark=()=>{pass.draw(760,440);views.push([pass.p.i,pass.p.t])}
    for(let j=0;j<4400&&pass.tour;j++){
      pass.step(1/60)
      if(j%36===0&&j<260)mark()
      if(pass.p.crosses>k){k=pass.p.crosses;rooms.push(pass.p.i);mark()}
    }
    return {rooms,framesSampled:views.length,stats:pass.view.stats,audio:pass.master.c.state}
 })
 console.log(evidence)
 assert.deepEqual(evidence.rooms,[1,6,2,3,4,5,0])
 assert.equal(evidence.audio,'running')
 assert(evidence.stats.through>=1)
 assert(evidence.stats.allocations<=2)
 const trip=await p.evaluate(()=>{
   pass.reset();pass.walk()
   for(let j=0;j<350;j++)pass.step(1/60)
   pass.walk()
   for(let j=0;j<380;j++)pass.step(1/60)
   return [pass.p.i,pass.p.crosses]
 })
 assert.deepEqual(trip,[1,2]);await p.evaluate(()=>pass.dispose())
 await p.goto(go.href);await p.locator('a.button').first().click()
 await p.waitForFunction(()=>!!window.impression)
 for(const [i,count] of [[0,343615],[1,249650]]){
    const out=await p.evaluate(()=>{
       const m=impression.read(),size=impression.ply().size
       impression.sample(.43)
       const err=impression.read().glError
       impression.sample(1)
       return {day:m.day,count:m.count,size,err}
    })
    assert.equal(out.day,i);assert.equal(out.count,count)
    assert.equal(out.err,0);assert(out.size>count*15&&out.size<count*15+1024)
    console.log('Points',out)
 }
 const size=await p.evaluate(()=>{
    const h=atob(impression.snapshot().split(',')[1].slice(0,40))
    const view=new DataView(Uint8Array.from(h,c=>c.charCodeAt(0)).buffer)
    return [view.getUint32(16),view.getUint32(20)]
 })
 assert.deepEqual(size,[3840,2160]);assert.deepEqual(errors,[])
 console.log('Offline round trip and 4K export OK')
}finally{await browser.close()}
