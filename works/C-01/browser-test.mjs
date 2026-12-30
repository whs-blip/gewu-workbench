// Rebuild from local sources, one run at a time. Requires Playwright in the testing environment only.
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {strict as assert} from 'node:assert'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {start} from './serve.mjs'
import {units} from './unit.mjs'
const {chromium}=createRequire(import.meta.url)('playwright'),dir=fileURLToPath(new URL('.',import.meta.url))
const write=(p,x)=>writeFileSync(dir+p,JSON.stringify(x,null,2)+'\n'),read=p=>JSON.parse(readFileSync(dir+p)),hash=p=>createHash('sha256').update(readFileSync(dir+p)).digest('hex')
const which=process.argv[2]||'all'
let errors=[],external=[],requests=new Set()
const {url,server}=await start()
let browser
async function visit(params,width=840,height=520){
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,serviceWorkers:'block'})
 page.setDefaultTimeout(210000)
 page.on('pageerror',e=>{console.log('page error',e.message);errors.push(e.message)})
 page.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,320));errors.push(m.text().slice(0,320))}})
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+new URL(r.url()).pathname)})
 await page.route('**/*',r=>{let v=new URL(r.request().url());if(v.origin!==new URL(url).origin&&!['blob:','data:'].includes(v.protocol)){external.push(v.hostname);return r.abort()}requests.add(v.pathname);return r.continue()})
 await page.goto(url+'?'+params)
 await page.waitForFunction(()=>!!window.chamber)
 await page.evaluate(()=>document.fonts.ready)
 return page
}
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,args:['--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-unsafe-webgpu','--enable-features=Vulkan','--use-vulkan=swiftshader','--autoplay-policy=no-user-gesture-required']})
 if(['all','cycles'].includes(which)){
  let page=await visit('stage=lab&tick=0&clean=1',440,280)
  let rows=await page.evaluate(()=>chamber.cycles(10))
  console.log('Cycles',rows[0],rows.at(-1))
  write('evidence/resources.json',{rows,errors,external,browser:browser.version(),backend:await page.evaluate(()=>chamber.path)})
  await page.close()
 }
 if(['all','shots'].includes(which)){
  let page=await visit('clean=1&stage=lab&tick=360&renderer=glsl',3840,2160),shots=[]
  for(let mode of ['game','dissolve','xray']){
   let stats=await page.evaluate(mode=>{
    chamber.mode(mode)
    const c=document.querySelector('#stage3d')
    return {mode,width:c.width,height:c.height,tick:chamber.state().tick,camera:chamber.camera(),draws:chamber.counts.draws,triangles:chamber.counts.triangles,backend:chamber.path,asset:chamber.asset}
   },mode)
   assert.equal(stats.width,3840);assert.equal(stats.height,2160);assert.equal(stats.asset,'Draco GLB')
   if(shots.length){assert.deepEqual(stats.camera,shots[0].camera);assert.equal(stats.tick,shots[0].tick)}
   let file='evidence/'+mode+'.png'
   await page.screenshot({path:dir+file,animations:'disabled',timeout:180000})
   shots.push({...stats,file,sha256:hash(file)});console.log('Shot',mode,shots.at(-1).sha256)
  }
  const world=await page.evaluate(()=>{
   chamber.seek(360);chamber.goWorld(true);chamber.seek(360);chamber.mode('game')
   const c=document.querySelector('#stage3d')
   return {mode:'world',width:c.width,height:c.height,tick:chamber.state().tick,stage:chamber.state().stage,camera:chamber.camera(),draws:chamber.counts.draws,triangles:chamber.counts.triangles,backend:chamber.path,asset:chamber.asset}
  })
  world.file='evidence/world.png'
  await page.screenshot({path:dir+world.file,animations:'disabled',timeout:210000})
  world.sha256=hash(world.file)
  console.log('World',world.sha256)
  await page.close();write('evidence/capture.json',{shots,world,errors,external,browser:browser.version()})
 }
 if(['all','studies'].includes(which)){
  const page=await visit('stage=lab&tick=360&clean=1',1440,1000)
  const studies=[]
  for(const pose of ['duck','lamp','silk','opera','bowl']){
    const camera=await page.evaluate(pose=>{chamber.focus(pose);return chamber.camera()},pose)
    let file='evidence/detail-'+pose+'.png'
    await page.screenshot({path:dir+file,animations:'disabled',timeout:180000})
    studies.push({pose,camera,file,sha256:hash(file)})
    console.log('Close',pose)
  }
  await page.close();write('evidence/studies.json',{studies,errors,external,browser:browser.version()})
 }
 if(['all','probes'].includes(which)){
  const tests=units(),cases=[]
  for(let [stage,renderer,asset] of [['lab','glsl','glb'],['world','glsl','glb'],['lab','tsl','glb'],['lab','webgpu','glb'],['world','glsl','procedural']]){
   const page=await visit('stage='+stage+'&renderer='+renderer+'&asset='+asset+'&tick=0',1360,810)
   let row=await page.evaluate(()=>({stage:chamber.state().stage,asset:chamber.asset,backend:chamber.path,layout:[]}))
   if(renderer==='glsl')row.device=await page.evaluate(()=>{
     const g=document.getElementById('stage3d').getContext('webgl2'),extension=g.getExtension('WEBGL_debug_renderer_info')
     return g.getParameter(extension?.UNMASKED_RENDERER_WEBGL||g.RENDERER)
   })
   let sizes=renderer==='glsl'&&asset==='glb'?[[1360,810],[390,844],[844,390],[1920,1080],[360,740]]:[[1360,810]]
   for(let [width,height] of sizes){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))))
    let sample=await page.evaluate(()=>{
     chamber.seek(0)
     const visible=el=>el.getBoundingClientRect().width>0
     const spills=[...document.querySelectorAll('header a,header button,header select,footer button,#poses button')].filter(visible).filter(el=>{const r=el.getBoundingClientRect();return r.x<-.5||r.right>innerWidth+.5||r.y<-.5||r.bottom>innerHeight+.5}).map(el=>el.textContent)
     const frame=document.querySelector('#stage3d')
     return {width:innerWidth,height:innerHeight,canvas:[frame.width,frame.height],spills,geometry:chamber.bounds()}
    })
    row.layout.push(sample)
    console.log(renderer,stage,width,sample.spills,sample.canvas,Object.keys(sample.geometry).filter(k=>!sample.geometry[k].inside))
    if(process.env.QA_DIR&&renderer==='glsl'&&asset==='glb'&&[390,844,1360].includes(width))await page.screenshot({path:process.env.QA_DIR+'/'+stage+width+'.png'})
   }
   if(renderer==='glsl'&&asset==='glb'&&stage==='lab'){
    row.optical=await page.evaluate(()=>[0,3.9,4,6.9,7,10,10.1,14].map(x=>{
     let d=document.querySelector('#depth');d.value=x;d.dispatchEvent(new Event('input'))
     let {uniform,contrast,zone}=chamber.probe().optics
     return [x,zone,uniform,contrast,document.querySelector('#zone').textContent]
    }))
    row.power=await page.evaluate(()=>{
     let q=[...document.querySelectorAll('#matrix input')],out=[]
     for(let i of [0,0,16,21]){q[i].click();out.push({...chamber.probe().power,label:document.querySelector('#warning').textContent})}
     return out
    })
    row.replay=await page.evaluate(async rep=>{
     await chamber.startSound();chamber.listen([2]);let start=chamber.heard()
     chamber.read(rep,false);chamber.seek(1010);let a=chamber.state()
     chamber.seek(1320);chamber.seek(50);chamber.seek(1010)
     let b=chamber.state(),later=chamber.heard()
     return {hz:rep.hz,tick:b.tick,error:Math.abs(a.tick-b.tick),identical:JSON.stringify(a)===JSON.stringify(b),heardBefore:start,oldAudio:later-start}
    },read('examples/replay.json'))
    row.transition=await page.evaluate(rep=>{
     chamber.read(rep,false);return [650,677,704,731,758].map(t=>{chamber.seek(t);return chamber.state().mix})
    },read('examples/replay.json'))
   }
   if(renderer==='glsl'&&asset==='glb'&&stage==='world'){
    await page.setViewportSize({width:1360,height:810})
    await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))))
    row.world=await page.evaluate(async()=>{
     const surface=document.getElementById('stage3d'),r=surface.getBoundingClientRect()
     const emit=(id,type)=>{
      const [x,y]=chamber.point(id)
      surface.dispatchEvent(new PointerEvent(type,{pointerId:1,clientX:r.x+(x+1)*r.width/2,clientY:r.y+(1-y)*r.height/2}))
     }
     const dusk=document.getElementById('dusk'),light=[]
     for(const d of [0,1]){
      dusk.value=d;dusk.dispatchEvent(new Event('input'));chamber.seek(0)
      light.push(document.getElementById('zone').textContent)
     }
     await chamber.startSound()
     emit('duck','pointermove');chamber.seek(24)
     const nod=chamber.state().nod
     await new Promise(ok=>setTimeout(ok,48))
     emit('silk','pointermove')
     const silk=[chamber.state().age[2],chamber.state().age[5]],heard=chamber.heard(),caption=document.getElementById('sub').textContent
     chamber.seek(48)
     return {light,nod,silk,heard,caption}
    })
    const bowl=await page.evaluate(()=>{
      const [x,y]=chamber.point('bowl'),r=document.getElementById('stage3d').getBoundingClientRect()
      return [r.x+(x+1)*r.width/2,r.y+(1-y)*r.height/2]
    })
    await page.mouse.click(...bowl)
    row.world.rippleAge=await page.evaluate(()=>chamber.state().age[4])
    console.log('World',row.world)
    await page.evaluate(()=>{chamber.seek(0)})
    row.toggle=await page.evaluate(()=>{
     let a=[];for(let i=0;i<2;i++){document.querySelector('#stage').click();chamber.seek(0);a.push([new URL(location.href).searchParams.get('stage'),chamber.state().mix])}return a
    })
   }
   if(stage==='world'&&asset==='procedural'){
    await page.keyboard.press('h')
    await page.keyboard.press('c')
    const [shot]=await Promise.all([page.waitForEvent('download',{timeout:140000}),page.keyboard.press('Shift+P')])
    const png=readFileSync(await shot.path())
    row.shortcut={size:[png.readUInt32BE(16),png.readUInt32BE(20)],filename:shot.suggestedFilename(),clean:await page.evaluate(()=>document.body.classList.contains('clean')),captions:await page.evaluate(()=>document.querySelector('#caption').classList.contains('on'))}
    console.log('Shortcut',row.shortcut)
    await page.keyboard.press('h')
    await page.locator('#still').click()
    row.still=await page.evaluate(()=>document.querySelector('#still').classList.contains('on'))
   }
   if(renderer!=='glsl'){
    for(let m of ['dissolve','xray','game'])await page.evaluate(m=>chamber.mode(m),m)
    if(process.env.QA_DIR)await page.screenshot({path:process.env.QA_DIR+'/'+renderer+'.png'})
   }
   cases.push(row);write('evidence/browser.json',{cases,errors,external,browser:browser.version(),requests:[...requests].sort()})
   await page.close()
  }
 }
}finally{server.close();await browser?.close()}
