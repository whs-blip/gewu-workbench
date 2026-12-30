import {readFileSync,writeFileSync,readdirSync,mkdirSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {unit} from './unit.mjs'
import {serve} from './serve.mjs'
process.chdir(fileURLToPath(new URL('./',import.meta.url)))
const args=process.argv.slice(2),tests=unit()
if(args.includes('--unit')){console.log(JSON.stringify(tests,null,2));process.exit(0)}
const {chromium}=await import('playwright-core')
const {server,url}=await serve()
const preview=args.includes('--preview')||!existsSync('../../shared/renderer.js')
const sw=!!process.env.SWIFTSHADER
const b=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:sw?['--enable-unsafe-webgpu','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-angle=swiftshader','--use-gl=angle','--enable-features=Vulkan','--use-vulkan=swiftshader','--disable-vulkan-surface']:['--enable-unsafe-webgpu','--ignore-gpu-blocklist']})
const failures=[],env={chromium:b.version(),preview,sw,three:187}
const hash=f=>createHash('sha256').update(readFileSync(f)).digest('hex')
const record=(file,o)=>writeFileSync(file,JSON.stringify(o,null,2)+'\n')
const read=f=>JSON.parse(readFileSync(f))
async function open(t,width,height,clean=false,extra=''){
 const p=await b.newPage({deviceScaleFactor:1,viewport:{width,height}})
 p.on('console',m=>{if(m.type()==='error')failures.push(m.text())})
 p.on('pageerror',e=>failures.push(e.stack))
 p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(new URL(url).origin+'/'))failures.push(r.url())})
 await p.goto(url+'live.html?manual=1&backend='+t+(preview?'&preview=1':'')+(clean?'&clean=1':'')+extra,{timeout:90000})
 await p.waitForFunction(()=>!!window.chapter,null,{timeout:90000})
 return p
}
mkdirSync('evidence',{recursive:true})
async function cycles(t){
 const p=await open(t,744,414)
 let rows=[]
 const gpu=t==='webgpu'?await p.evaluate(async()=>{const a=await navigator.gpu.requestAdapter();return a?.info?.description||a?.info?.architecture}):await p.evaluate(()=>{let g=document.querySelector('#stage>canvas').getContext('webgl2');let ext=g.getExtension('WEBGL_debug_renderer_info');return ext?g.getParameter(ext.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER)})
 for(let i=0;i<10;i++){
  const row=await p.evaluate(async i=>{
   if(i)await window.startChapter()
   const c=window.chapter
   if(i===1)c.show('dissolve')
   if(i===2)c.show('xray')
   const {draw,triangles,tokenHash}=c.inspect()
   return {draw,triangles,tokenHash,...await c.dispose()}
  },i)
  assert(row.draw>0&&row.triangles>0);assert.equal(row.nodes+row.canvases+row.dialogs+row.remaining,0)
  assert.equal(row.after.geometries+row.after.textures,0,'检查渲染器保留对象')
  rows.push(row);console.log(t,i+1,row.remaining,row.after)
 }
 await p.close();assert.deepEqual(failures,[])
 record('evidence/'+t+'.json',{env,backend:t,gpu,rows,failures})
}
async function capture(){
 const p=await open('webgl',3840,2160,true)
 await p.evaluate(async()=>{await document.fonts.ready;document.body.classList.add('capturing');window.chapter.seek(240)})
 const frames=[]
 for(const mode of ['game','dissolve','xray']){
  const z=await p.evaluate(async m=>{
   window.chapter.show(m);await document.fonts.ready
   await new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(res)))
   return window.chapter.inspect()
  },mode)
  const file='evidence/'+mode+'.png'
  await p.screenshot({path:file,timeout:90000,animations:'disabled'})
  const f=readFileSync(file)
  assert.deepEqual([f.readUInt32BE(16),f.readUInt32BE(20),z.width,z.height],[3840,2160,3840,2160])
  assert.equal(z.tick,240)
  if(frames.length){assert.deepEqual(z.xyz,frames[0].xyz);assert.deepEqual(z.positions,frames[0].positions);assert.deepEqual(z.knobs,frames[0].knobs)}
  delete z.layout;frames.push({...z,file,sha256:hash(file)})
  console.log(file,f.length,z.draw,z.triangles)
  const webp=await p.evaluate(async m=>{
   const b=await fetch('evidence/'+m+'.png')
   const img=await createImageBitmap(await b.blob())
   const c=document.createElement('canvas');c.width=1600;c.height=900
   const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(img,0,0,c.width,c.height);img.close()
   return c.toDataURL('image/webp',.94).split(',')[1]
  },mode)
  writeFileSync('assets/previews/'+mode+'.webp',Buffer.from(webp,'base64'))
 }
 assert.equal(new Set(frames.map(z=>z.sha256)).size,3)
 await p.evaluate(()=>chapter.dispose());await p.close()
 assert.deepEqual(failures,[])
 record('evidence/frames.json',{env,frames,failures})
}
async function ui(){
 const p=await open('webgl',940,642)
 const reports=await p.evaluate(async()=>{
  const c=window.chapter
  function press(s){document.querySelector(s).click()}
  const action=v=>press('.media:not(dialog) [data-view="'+v+'"]')
  const results=[]
  for(let i=0;i<3;i++){
   press('#t'+i);action('poor')
   const {tokens,hueDistance}=await import('./src/design.js')
   const low=tokens(window.KNOBS)
   action('repair')
   const fixed=tokens(window.KNOBS)
   results.push([low.ratio,fixed.ratio,hueDistance(low.hue,fixed.hue)])
  }
  for(let view=0;view<5;view++)for(const fmt of ['16:9','4:5','9:16']){action(view);action(fmt)}
  // r3 新能力：声音字幕（静音触发）、教学深链接、定尺留影与视口复原
  c.setCaptions(true,true)
  press('#summer')
  const captionText=document.querySelector('#soundCaption').textContent
  const deepLink=c.getDeepLink({stage:'summer',mode:'dissolve',captions:true,clean:true})
  const beforeSize=c.inspect()
  const still=c.captureStill({width:640,height:360,download:false})
  const afterSize=c.inspect()
  c.setCaptions(false)
  const replay=await fetch('examples/replay.json').then(r=>r.json())
  c.initRecipe(replay);c.seek(370)
  const a=c.inspect();c.seek(0);c.seek(370);const z=c.inspect()
  c.step()
  const advance=c.inspect().tick-z.tick
  return {results,layout:z.layout,rewind:[a.positions,z.positions],advance,captionText,deepLink,
   stillOk:still.width===640&&still.height===360&&still.dataUrl.startsWith('data:image/png;base64,')&&beforeSize.width===afterSize.width&&beforeSize.height===afterSize.height}
 })
 for(const [lo,hi,d]of reports.results)assert(lo<4.5&&hi>=4.5&&d<.01)
 assert.equal(reports.advance,2);assert.deepEqual(...reports.rewind)
 assert(reports.captionText.includes('夏至')&&reports.stillOk)
 const du=new URL(reports.deepLink)
 assert(du.searchParams.get('stage')==='summer'&&du.searchParams.get('mode')==='dissolve'&&du.searchParams.get('captions')==='1')
 // 动态横竖屏视口重排核验（P5）
 const resizes=[]
 for(const [w,h] of [[420,780],[1280,720]]){
  await p.setViewportSize({width:w,height:h});await p.waitForTimeout(80)
  const st=await p.evaluate(()=>{
   const box=document.querySelector('#stage').getBoundingClientRect(),cv=document.querySelector('#stage>canvas')
   return {w:box.width,h:box.height,cw:cv.width,ch:cv.height,diff:Math.abs((cv.width/Math.max(1,cv.height))-(box.width/Math.max(1,box.height)))}
  })
  assert(st.diff<.05,JSON.stringify(st));resizes.push(st)
 }
 reports.resizes=resizes
 for(const [k,ext] of [['json','.json'],['svg','.svg']]){
  const ready=p.waitForEvent('download')
  await p.locator('.media:not(dialog) [data-view="'+k+'"]').click()
  const download=await ready
  assert(download.suggestedFilename().endsWith(ext))
  assert(readFileSync(await download.path()).length>200)
 }
 await p.evaluate(()=>chapter.dispose());await p.close()
 // 深链接冷启动 + ?asset=procedural 程序化九层斗拱替代实测
 const pDeep=await open('webgl',960,540,false,'&stage=summer&mode=dissolve&captions=1&asset=procedural')
 const deepState=await pDeep.evaluate(()=>{const z=window.chapter.inspect();return {mode:z.mode,captions:z.captions,dec:z.knobs.solarDeclination,source:z.source,draw:z.draw,tri:z.triangles}})
 assert(deepState.mode==='dissolve'&&deepState.captions&&Math.abs(deepState.dec-23.44)<1e-6&&deepState.source.includes('procedural')&&deepState.draw>0&&deepState.tri>0)
 reports.deepProcedural=deepState
 await pDeep.evaluate(()=>chapter.dispose())
 await pDeep.goto(url+'explainer.html')
 await pDeep.waitForLoadState('networkidle')
 await pDeep.close()
 assert.deepEqual(failures,[]);record('evidence/ui.json',{env,reports,failures})
}
function summary(){
 const frames=read('evidence/frames.json')
 for(const f of frames.frames)assert.equal(hash(f.file),f.sha256)
 const backends=['webgl','webgpu'].map(t=>read('evidence/'+t+'.json'))
 for(const rec of backends){assert.equal(rec.rows.length,10);assert.deepEqual(rec.failures,[])}
 const files={}
 function walk(path){
  for(const f of readdirSync(path||'.',{withFileTypes:true})){
   const name=path+f.name
   if(f.name.startsWith('.')||['EVIDENCE.json','node_modules','package-lock.json'].includes(f.name))continue
   if(f.isDirectory())walk(name+'/');else files[name]=hash(name)
  }
 }
 walk('')
 record('EVIDENCE.json',{caseId:'M-01',revision:'R2',recordedAt:new Date().toISOString(),tests,frames,backends,ui:read('evidence/ui.json'),scope:'资源归零统计作品持有的几何、材质、纹理 dispose 事件与场景、画布、弹窗残留。保留引擎内存计数，不等同驱动显存测量。',sha256:files})
}
try{
 const parts=args.filter(s=>!s.startsWith('--'))
 for(const op of parts.length?parts:['webgl','webgpu','capture','ui','summary']){
  if(op==='capture')await capture()
  else if(op==='ui')await ui()
  else if(op==='summary')summary()
  else if(['webgl','webgpu'].includes(op))await cycles(op)
  else throw Error(op)
 }
}finally{await b.close();server.close();if(failures.length)console.error(failures.slice(0,4))}
