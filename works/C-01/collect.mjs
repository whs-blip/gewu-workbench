import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,lstatSync,readdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {units} from './unit.mjs'
export const local=p=>new URL(p,import.meta.url),data=p=>readFileSync(local(p)),read=p=>JSON.parse(data(p)),sha=p=>createHash('sha256').update(data(p)).digest('hex')
export function inventory(dir=''){
 return readdirSync(local('./'+dir),{withFileTypes:true}).filter(x=>!x.name.startsWith('.')&&!['node_modules','__pycache__'].includes(x.name)&&!x.name.endsWith('.blend1')).flatMap(x=>{
  const f=dir+x.name
  assert(!x.isSymbolicLink(),'拒绝符号链接 '+f)
  return x.isDirectory()?inventory(f+'/'):[f]
 }).sort()
}
export function png(s){
 const f=s.file
 assert(['game','dissolve','xray','world'].includes(s.mode)&&f==='evidence/'+s.mode+'.png')
 assert(lstatSync(local(f)).isFile())
 const p=data(f)
 assert.equal(p.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
 assert.equal(p.subarray(12,16).toString(),'IHDR')
 assert.deepEqual([p.readUInt32BE(16),p.readUInt32BE(20),s.width,s.height],[3840,2160,3840,2160])
 assert.equal(p.subarray(-8,-4).toString(),'IEND')
 assert.equal(sha(f),s.sha256,f+' SHA-256 有变动')
}
export function derive(){
 const u=units(),browser=read('evidence/browser.json'),capture=read('evidence/capture.json'),resources=read('evidence/resources.json')
 const {cases}=browser,[lab,world,tsl,gpu,fallback]=cases,{shots}=capture
 const details=read('evidence/studies.json'),runs=[browser,capture,resources,details],errors=runs.flatMap(r=>r.errors),external=runs.flatMap(r=>r.external)
 assert.deepEqual(errors,[]);assert.deepEqual(external,[])
 assert(runs.every(x=>x.browser===browser.browser))
 assert.equal(cases.length,5)
 assert.deepEqual(cases.map(r=>r.stage),[0,1,0,0,1])
 assert.deepEqual([lab.backend,tsl.backend,gpu.backend],['WebGL2 · GLSL','WebGL2 · TSL','WebGPU · TSL'])
 assert(cases.slice(0,4).every(r=>r.asset==='Draco GLB'))
 assert.equal(fallback.asset,'程序几何')
 assert.deepEqual(fallback.shortcut.size,[3840,2160])
 assert(fallback.shortcut.clean&&!fallback.shortcut.captions&&fallback.still)
 assert.deepEqual(shots.map(r=>r.mode),['game','dissolve','xray'])
 assert.equal(new Set(shots.map(s=>s.sha256)).size,3)
 for(const s of shots){
  png(s);assert.deepEqual(s.camera,shots[0].camera);assert.equal(s.asset,'Draco GLB')
  assert(s.tick===360&&s.draws>0&&s.triangles>0&&s.backend===lab.backend)
 }
 const study=capture.world
 assert.equal(study.stage,1);assert.equal(study.tick,360);assert.equal(study.mode,'world');png(study)
 assert.deepEqual(details.studies.map(s=>s.pose),['duck','lamp','silk','opera','bowl'])
 for(const x of details.studies){
  assert.equal(x.file,'evidence/detail-'+x.pose+'.png')
  assert.equal(sha(x.file),x.sha256)
 }
 const near=(a,b)=>assert(Math.abs(a-b)<1e-10)
 assert.equal(lab.optical.length,8)
 for(const [d,zone,f,c] of lab.optical){
  const a=u.sweep[Math.round(d*10)]
  assert.equal(a.zone,zone);near(a.uniform,f);near(a.contrast,c)
 }
 assert.deepEqual(lab.power.map(p=>p.n),[1,2,3,4])
 for(const p of lab.power){
  const b=u.power[p.n];near(p.db,b.db);near(p.demandV,b.demandV)
  assert.equal(p.blocked,b.blocked);assert.equal(p.label.includes('已拦下'),b.blocked)
 }
 const sizes=[[1360,810],[390,844],[844,390],[1920,1080],[360,740]]
 for(const c of [lab,world])assert.deepEqual(c.layout.map(v=>[v.width,v.height]),sizes)
 const layouts=cases.flatMap(r=>r.layout),spills=layouts.flatMap(l=>l.spills)
 assert.deepEqual(spills,[])
 for(const l of layouts){
  assert(l.canvas.every(n=>n>0))
  for(const n of ['duck','opera','bowl','silk','lamp'])assert(l.geometry[n])
  for(const v of Object.values(l.geometry))assert(v.inside&&[...v.lo,...v.hi].every(n=>Math.abs(n)<=1))
  assert(l.geometry.duck.mm.every((v,i)=>Math.abs(v-[132,112,58][i])<.01))
 }
 assert.deepEqual(lab.transition,[0,.15625,.5,.84375,1])
 assert.deepEqual(world.toggle,[['lab',0],['world',1]])
 const w=world.world;assert.deepEqual(w.light,['天光尚好','灯已自明'])
 assert(w.nod>0&&w.heard===1&&w.caption.length&&w.rippleAge>=0&&w.rippleAge<1.95)
 assert.deepEqual(w.silk,[0,0])
 const r=lab.replay
 assert(r.hz===120&&r.error===0&&r.identical&&r.oldAudio===0&&r.heardBefore>0)
 assert.equal(resources.rows.length,10)
 for(const {before,after} of resources.rows)for(const k of ['geometries','textures','sources','audioContexts'])assert(before[k]>0&&after[k]===0)
 assert(browser.requests.length>15&&browser.requests.every(p=>/^\/(works\/C-01|vendor)\//.test(p)||p==='/mark.svg'))
 const environment={browser:'Chromium '+browser.browser,device:lab.device,renderer:lab.backend,asset:lab.asset,stage:'lab',three:'r187',playbackHz:120}
 const probes={
  P1:{title:'混光腔匀光临界',origin:'simulated',samples:u.sweep.length,redBelow:4,cyan:[7,10],at7:u.sweep[70],tested:lab.optical},
  P2:{title:'减法过载红线',origin:'simulated',routes:u.routes,firstBlocked:u.power.find(p=>p.blocked).n,tested:lab.power},
  P3:{title:'宋尊比例',origin:'derived',...u.duck,referenceCm:[34.5,15,29.3],decodedXYZmm:lab.layout[0].geometry.duck.mm},
  P4:{title:'切景、深链接与重排',origin:'measured',sizes,layouts:layouts.length,outOfBounds:spills.length,errors:errors.length,transition:lab.transition,toggle:world.toggle,interactions:w,renderers:cases.map(c=>c.backend),shortcut:fallback.shortcut},
  P5:{title:'固定步长与回放',origin:'measured',...r,seekPoints:u.seekPoints},
  P6:{title:'资源释放与离线',origin:'measured',cycles:resources.rows.length,backend:resources.backend,external:external.length,retained:Math.max(...resources.rows.map(v=>Object.values(v.after).reduce((a,b)=>a+b,0))),scope:'同一渲染器反复装卸，检查几何、纹理、音源与音频上下文。未采集浏览器进程总内存。'}
 }
 for(const p of Object.values(probes))p.status='pass'
 const values={},metrics=[]
 function metric(metricId,value,unit,origin,formulaOrSource,precision,samplingWindow,tolerance=0,env=environment){
  values[metricId]=value
  metrics.push({caseId:'C-01',revision:'R2',metricId,value,unit,origin,inputs:{source:'EVIDENCE.json#/values/'+metricId},formulaOrSource,precision,samplingWindow,tolerance,environment:env,status:'pending-review',evidencePath:'works/C-01/EVIDENCE.json',reviewedBy:null,reason:null})
 }
 const labWindow='d = 7 mm, t = 0.55, 中央灯距取 96 点'
 metric('C01_P1_U7',u.sweep[70].uniform,'1','simulated','Emin / Emean',5,labWindow)
 metric('C01_P1_CONTRAST7',u.sweep[70].contrast,'1','simulated','(Emax − Emin) / (Emax + Emin)',5,labWindow)
 metric('C01_P1_GLARE7',u.sweep[70].glare,'1','simulated','Emax / Emean',5,labWindow)
 metric('C01_P2_SOUND2',u.power[2].db,'dB(A)','simulated','10 log10(10^2.8 + n × 10^3.65)',2,'两路同时接通')
 metric('C01_P2_SOUND4',u.power[4].db,'dB(A)','simulated','10 log10(10^2.8 + n × 10^3.65)',2,'四路保护前')
 metric('C01_P2_V4',u.power[4].demandV,'V','simulated','max(0,5 − 0.19I − 1.18 max(0,I − 1.08))',3,'四路保护前')
 metric('C01_P3_RATIO_ERROR',u.duck.errorPercent,'%','derived','100 × |(112 / 132) / (29.3 / 34.5) − 1|',5,'静止时外包盒',.5)
 metric('C01_P4_SPILLS',spills.length,'个','measured','控件边界及五器顶点投影越界数',0,layouts.length+' 次布局采样',0,{...environment,stage:'lab / world',renderer:[lab.backend,tsl.backend,gpu.backend].join(' / '),asset:'GLB / procedural'})
 metric('C01_P5_SEEK',r.error,'tick','measured','两次定位第 1010 步的绝对差',0,'1010 → 1320 → 50 → 1010')
 metric('C01_P5_AUDIO',r.oldAudio,'次','measured','跳转前后累计启动音源之差',0,'回拖与前跳')
 metric('C01_P6_RETAINED',probes.P6.retained,'个','measured','逐轮销毁后四项计数之和的最大值',0,'10 次卸载')
 metric('C01_P6_EXTERNAL',external.length,'次','measured','浏览器同源以外的请求计数',0,'装卸、截帧、交互及深链接全程')
 return {caseId:'C-01',revision:'R2',environment,probes,shots,study,details,values,metrics,units:u,browser,resources,
  limits:['色温、光场、声级和电压均为演示模型，无实物仪表采样。','声级估算与设备音量无关。','水纹测试使用点按，麦克风未在实物设备上验证。','浏览器为无头软件渲染，未测试独立显卡。']}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const d=derive()
 d.files=Object.fromEntries(inventory().filter(p=>!['EVIDENCE.json','EVIDENCE.sha256'].includes(p)).map(f=>[f,sha(f)]))
 writeFileSync(local('EVIDENCE.json'),JSON.stringify(d,null,2)+'\n')
 writeFileSync(local('EVIDENCE.sha256'),sha('EVIDENCE.json')+'  EVIDENCE.json\n')
 console.log('P1–P6 PASS',d.metrics.length,'metrics',sha('EVIDENCE.json'))
}
