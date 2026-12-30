import tests from './tests/unit.mjs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {readFile,writeFile,readdir} from 'node:fs/promises'
import {createRequire} from 'node:module'
import {execFileSync} from 'node:child_process'
import os from 'node:os'
import {start} from './serve.mjs'
import {duration,edit,HALF} from './src/score.js'
console.log('unit OK',tests)
if(!process.argv.includes('--software'))process.exit(0)
const require=createRequire(import.meta.url),{chromium}=require('playwright')
const dest=fileURLToPath(new URL('./',import.meta.url)),home=fileURLToPath(new URL('../../',import.meta.url))
const capture=process.argv.includes('--capture'),digest=async p=>createHash('sha256').update(await readFile(p)).digest('hex')
const listing=['entrance','style-sheet','storyboard-cut','diorama-layers','timeline-crop','lab']
let data={generatedUTC:new Date().toISOString(),node:process.version,host:[os.type(),os.machine(),os.cpus()[0].model],units:tests,engine:'Three.js r187 / WebGL2',offline:true,screens:[],remounts:[],requests:0,networkViolations:[],runtimeErrors:[],edit}
let errors=data.runtimeErrors
const s=await start(0),root='http://127.0.0.1:'+s.address().port,startURL=root+'/special/cat-express/'
const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--no-sandbox','--disable-dev-shm-usage','--disable-gpu-watchdog']})
data.chromium=browser.version()
try{
 const ctx=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1})
 await ctx.route('**/*',route=>{let u=route.request().url();if(/^https?:/.test(u)&&new URL(u).origin!==root){data.networkViolations.push(u);return route.abort()}data.requests++;return route.continue()})
 const p=await ctx.newPage()
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-240))})
 p.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
 async function open(u){await p.goto(u);await p.waitForFunction(()=>window.ready===true);await p.evaluate(()=>document.fonts.ready)}
 await p.setViewportSize({width:3840,height:2160})
 for(let [i,name] of listing.entries()){
 let f=dest+'evidence/'+name+'.png'
 if(capture){
 await open(i===5?root+'/labs/diorama-cinema/?plate':startURL+'plates.html?plate='+name)
 if(!i)data.hero=await p.evaluate(()=>({canvas:[document.querySelector('canvas').width,document.querySelector('canvas').height],camera:renderInfo}))
 await p.screenshot({path:f,timeout:75000,animations:'disabled'})
 }
 const buf=await readFile(f),w=buf.readUInt32BE(16),h=buf.readUInt32BE(20)
 assert.equal(buf.subarray(1,4).toString(),'PNG');assert.deepEqual([w,h],[3840,2160])
 let hash=await digest(f);data.screens.push({file:'evidence/'+name+'.png',w,h,sha256:hash});console.log(name,hash)
 if(capture&&[0,2,3,5].includes(i))await require('sharp')(f).resize(1280).webp({quality:92}).toFile(i===5?home+'labs/diorama-cinema/preview.webp':dest+'assets/previews/'+({0:'game',2:'dissolve',3:'xray'})[i]+'.webp')
 }
 if(!capture){
 let old=JSON.parse(await readFile(dest+'EVIDENCE.json','utf8'));assert.deepEqual(data.screens,old.screens)
 const lines=(await readFile(dest+'SHA256SUMS','utf8')).trimEnd().split('\n')
 for(let item of lines){let [hash,name]=item.split('  ');assert.equal(await digest(home+name),hash,name)}console.log('SHA256SUMS OK',lines.length)}
 await p.setViewportSize({width:1280,height:720})
 await open(startURL)
 const read=async()=>await p.evaluate(()=>__CAT__.state),click=async k=>p.locator('#'+k).click(),key=async k=>p.keyboard.press(k)
 data.initial=await read()
 assert.ok(data.initial.gpu&&data.initial.calls>4)
 await key('t');await p.waitForFunction(()=>__CAT__.state.t>.12);await key('t');assert.ok(!(await read()).playing)
 await p.evaluate(()=>__CAT__.setTime(21));await key('ArrowRight');assert.ok(Math.abs((await read()).t-21-1/12)<1e-5)
 await click('fps');assert.equal((await read()).hz,60);await click('fps')
 await key('v');assert.ok((await read()).macro);await key('v');await key('c')
 await click('compare');assert.equal((await read()).match,false);await key('t')
 await click('compare');assert.equal((await read()).match,true);await key('t')
 await key('Tab');assert.ok(await p.locator('dialog').isVisible());await p.locator('[data-shot]').nth(3).click();assert.equal((await read()).t,21)
 await key('x');await p.waitForFunction(()=>__CAT__.state.angle===32)
 await p.click('[data-fault=plastic]');await p.click('[data-fault=reverse]');assert.ok((await read()).plastic&&(await read()).reverse);await p.click('[data-fault=fix]');assert.ok(!(await read()).plastic)
 await key('x');await p.waitForFunction(()=>__CAT__.state.angle===0)
 await click('format');await p.waitForTimeout(260)
 await p.mouse.move(656,320);await p.mouse.down();await p.mouse.move(395,350,{steps:3});await p.mouse.up();assert.ok(!(await read()).focus)
 await click('follow');await click('format')
 await p.mouse.move(1264,357);await p.mouse.down();await p.mouse.move(1216,405,{steps:3});await p.mouse.up()
 assert.ok((await read()).t>22)
 await click('sound');await p.click('[data-mute="0"]');await p.click('[data-solo="1"]');await click('sound')
 data.safe=await p.evaluate(()=>{let max=0,worst=0;for(let t of [0,3,10,11.75,12,13,15,17,19,21,24,27,30,31.92,32,36,39.25,43,47.92,50,51,52,56,58.5]){
 __CAT__.setTime(t);let x=__CAT__.state.eye[0],d=Math.abs(x-Math.max(253.125,Math.min(1346.875,x)));if(d>max){max=d;worst=t}}
 return {maxDistanceFromCenter:max,worst,checked:24}})
 assert.ok(data.safe.maxDistanceFromCenter<HALF-45)
 console.log('controls OK')
 for(let i=0;i<3;i++){
 await key('t');await p.waitForFunction(()=>__CAT__.state.playing)
 let rec=await p.evaluate(async()=>{let canvas=document.querySelector('#screen canvas'),gl=canvas.getContext('webgl2')
 await __CAT__.destroy()
 if(!gl.isContextLost()||canvas.isConnected)throw new Error('Stage still mounted')
 const {listeners,loops,contexts,tracks}=__CAT__.state;return {listeners,loops,contexts,tracks,stageCanvases:document.querySelectorAll('#screen canvas').length}})
 assert.ok(Object.values(rec).every(n=>n===0));await p.evaluate(()=>__CAT__.mount());let m=await read()
 assert.equal(m.loops,1);assert.equal(m.contexts,1);assert.equal(m.listeners,data.initial.listeners)
 data.remounts.push({glContextLost:true,detached:true,afterDestroy:rec,restoredListeners:m.listeners});console.log('remount',i+1)}
 await p.click('a[href*="labs/"]');await p.waitForURL('**/labs/diorama-cinema/');await p.waitForFunction(()=>window.ready)
 data.labHeight=await p.evaluate(()=>document.documentElement.scrollHeight);assert.ok(data.labHeight<=720)
 for(let k of ['dof','ref','left','again','flip'])await click(k)
 assert.ok(await p.evaluate(()=>__LAB__.state.flip));await p.evaluate(()=>__LAB__.align(1));await click('middle');await click('auto')
 for(let k of ['A','B']){await click(k);await p.waitForTimeout(120);await click('decide')}
 data.lab=await p.evaluate(()=>({state:__LAB__.state,completed:__LAB__.hits}));assert.equal(data.lab.completed.length,4)
 await p.click('header a');await p.waitForURL(startURL);await p.waitForFunction(()=>window.ready);data.links='both directions OK'
 await p.goto(startURL+'explainer.html');await p.goto(startURL+'plates.html');await p.waitForFunction(()=>window.ready)
 assert.deepEqual(data.networkViolations,[]);assert.deepEqual(errors,[])
}finally{await browser.close();s.close();if(errors.length)console.error(errors)}
const film=dest+'Cat-Express.mp4'
let movie=JSON.parse(execFileSync('ffprobe',['-v','error','-of','json','-show_entries','stream=width,height,duration,codec_name,sample_rate,channels,nb_frames,r_frame_rate',film]).toString())
assert.equal(movie.streams[0].width,1920);assert.equal(movie.streams[0].height,1080);assert.equal(+movie.streams[0].duration,duration);assert.equal(movie.streams[1].channels,2);assert.equal(+movie.streams[0].nb_frames,24*duration)
data.video={sha256:await digest(film),...movie,editClock:24,puppetRate:12,source:'render.mjs + mix.mjs + encode.sh'}
data.scope='资源计数覆盖舞台画布、调度循环、受管监听器、播放节点与 WebGL 上下文。未以软件渲染速度推断硬件帧率。微台时间戳来自自动点击。'
if(capture){
 await writeFile(dest+'EVIDENCE.json',JSON.stringify(data,null,2)+'\n')
 let sums=[]
 for(let dir of ['special/cat-express/','labs/diorama-cinema/']){
 for(let entry of (await readdir(home+dir,{recursive:true,withFileTypes:true})).filter(e=>e.isFile()&&e.name!=='SHA256SUMS')){
 let path=entry.parentPath.replace(/\/$/,'')+'/'+entry.name;sums.push(await digest(path)+'  '+path.slice(home.length))}}
 await writeFile(dest+'SHA256SUMS',sums.sort((a,b)=>a.slice(66).localeCompare(b.slice(66))).join('\n')+'\n')
}
console.log('PASS · 6 plates, cut, four tracks, lab, remounts, network, stereo')
