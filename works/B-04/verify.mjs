import {mkdir,readFile,writeFile,readdir} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import {relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {start} from '../../serve.mjs';
import {launch,instrument,digest} from '../../shared/verify-harness.mjs';
import {unit} from './unit.mjs';

const base=new URL('./',import.meta.url),local=name=>new URL(name,base);
const has=s=>process.argv.includes('--'+s);
const save=(name,data)=>writeFile(local(name),JSON.stringify(data,null,2)+'\n');
const read=async name=>JSON.parse(await readFile(local(name),'utf8'));
const captureSize=[3840,2160];

async function open(b,url,report,kind,procedural=false,w=576,h=324){
 const page=await instrument(b,url,report,w,h);
 page.setDefaultTimeout(480000);
 page.on('pageerror',err=>console.error(err.message));
 await page.goto(url+'/works/B-04/live.html?manual=1&quality='+(has('capture')||(!has('webgpu')&&!has('webgl')&&!has('nodes'))?'high':'low')+'&backend='+kind+(procedural?'&asset=procedural':''));
 await page.waitForFunction(()=>{
   if(window.__READY__&&window.shell?.ready){shell.suspend(true);return true}
   if(document.querySelector('#loading')?.textContent.includes('未完成'))throw Error(document.querySelector('#loading').textContent)
 },null,{polling:25,timeout:420000});
 await page.evaluate(()=>{
   shell.suspend(true);shell.applyInput({type:'pause'});shell.tape.seek(0);
   document.body.classList.add('clean');shell.state.capture=true;
 });
 return page
}

async function backend(b,url,report,kind){
 const p=await open(b,url,report,kind,kind==='nodes',404,232);
 const data=await p.evaluate(()=>({label:shell.scene.label,source:shell.scene.model.source,version:navigator.userAgent,boot:shell.metrics}));
 console.log(kind,data);
 assert.ok(data.label.includes(kind==='webgpu'?'WebGPU':'WebGL2')&&data.label.includes(kind==='webgl'?'GLSL':'TSL'));
 assert.ok(data.source.includes(kind==='nodes'?'程序':'Draco'));
 for(const key of (kind==='nodes'?['medium','plane']:['A','leak','B','plane','grey','white'])){
  const m=await p.evaluate(async key=>{
    const {scene,lesson,state,tape}=shell,fx=scene.model.fx,r=scene.device.renderer;
    const begin=performance.now();
    let released;
    if(key==='A')lesson.loose();
    if(key==='leak')lesson.inject();
    if(key==='B'){released=lesson.batch()}
    if(key==='medium'){state.quality=key;shell.applyInput({type:'knob',key:'wallWeathering',value:.8})}
    if(key==='plane'){
      state.quality='low';shell.applyInput({type:'step'});
      shell.applyInput({type:'mode',value:'dissolve'});state.plane=true
    }
    if(key==='grey'||key==='white'){lesson.setLod(key==='grey'?1:2);state.plane=false}
    const stats=shell.render(),msSubmit=performance.now()-begin;
    if(r.backend?.device)await r.backend.device.queue.onSubmittedWorkDone();
    else (r.backend?.gl||r.getContext?.())?.finish?.();
    return {stats,released,msSubmit,msComplete:performance.now()-begin,tick:tape.s.tick,
      leaks:fx.pool.leaks,geometry:r.info.memory.geometries,textures:r.info.memory.textures}
  },key);
  data[key]=m;console.log(kind,key,m)
 }
 if(kind!=='nodes'){
  const {A,leak,B}=data;
  assert.equal(A.stats.loose,2400);assert.equal(A.stats.drawn,B.stats.instances);assert.equal(leak.leaks,600);
  assert.ok(leak.stats.calls>=A.stats.calls+600&&A.stats.calls>B.stats.calls+2300);
  assert.equal(B.released.remaining,0);assert.equal(B.released.geometries,3000);assert.equal(B.released.materials,3000);
  assert.equal(B.stats.drawn,38352);assert.ok(B.stats.calls<100);assert.equal(B.released.bytes,(await unit()).P2.bytes);
 }else{
  assert.equal(data.medium.stats.instances,38352)
 }
 assert.equal(data.plane.tick,2);
 await p.screenshot({timeout:960000});await p.evaluate(()=>shell.dispose());await p.close();assert.deepEqual(report.errors,[]);
 return data
}
async function task(k){
 const {server,url}=await start(),browser=await launch(!has('hardware'));
 const report={warnings:[],errors:[],browser:browser.version(),softwareRequested:!has("hardware")};
 try{
   const output=await (k==='capture'?capture(browser,url,report,has('primary-gpu')?'webgpu':'webgl'):
      k==='workbench'?(await import('./workbench-check.mjs')).workbench(browser,url,report):backend(browser,url,report,k));
   await save('evidence/'+k+'.json',{output,report});return output
 }finally{await browser.close();server.close();if(report.errors.length)console.error(report.errors.slice(0,3))}
}

async function capture(b,url,report,kind){
 const page=await open(b,url,report,kind),shots={};
 const [width,height]=captureSize;
 await mkdir(local('assets/previews/'),{recursive:true});
 await page.setViewportSize({width,height});
 const A=await page.evaluate(()=>{
   shell.state.quality='high';shell.applyInput({type:'knob',key:'sunElevation',value:37});shell.tape.seek(240);
   shell.scene.model.fx.lens.home();shell.lesson.loose();
   const m=shell.render();const released=shell.lesson.batch();
   return {m,released}
 });
 console.log('A',A);assert.equal(A.m.loose,2400);assert.equal(A.released.remaining,0);
 const convert=await b.newPage();
 for(const id of ['game','dissolve','xray']){
  const meta=await page.evaluate(id=>{
    const {scene,tape,state}=shell;
    state.xray=id==='xray';state.plane=false;state.quality='high';
    shell.applyInput({type:'mode',value:id==='dissolve'?id:'game'});
    scene.model.fx.lens.home();
    const stats=shell.render();
    const {s,values}=tape;
    return {tick:s.tick,seconds:s.tick/120,comparison:scene.model.fx.pool.counts.cleanA,wind:s.wind,knobs:values,
      backend:scene.label,source:scene.model.source,size:[scene.canvas.width,scene.canvas.height],
      camera:scene.view.snapshot(),fov:scene.view.camera.fov,stats}
  },id);
  console.log(id,meta.size,meta.fov,meta.stats);
  assert.deepEqual(meta.size,captureSize);assert.equal(meta.tick,240);assert.equal(meta.stats.instances,38352);
  assert.ok(meta.source.includes('Draco'));assert.equal(meta.comparison,A.m.calls);assert.equal(meta.fov,26);
  if(id!=='game')for(const field of ['tick','knobs','wind','camera','backend','size','comparison'])
    assert.deepEqual(meta[field],shots.game[field]);
  const png=await page.screenshot({type:'png',timeout:960000});
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],captureSize);
  const name='evidence/'+id+'.png';await writeFile(local(name),png);
  const preview=await convert.evaluate(async data=>{
    const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();
    const c=document.createElement('canvas');c.width=1600;c.height=900;
    const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(img,0,0,1600,900);
    return c.toDataURL('image/webp',.94).split(',')[1]
  },png.toString('base64'));
  await writeFile(local('assets/previews/'+id+'.webp'),Buffer.from(preview,'base64'));
  shots[id]={...meta,splitStats:A.m,splitReleased:A.released,path:name,width,height,sha256:digest(png),bytes:png.length};
  console.log(id,meta.backend,meta.tick,meta.size,png.length);
  assert.deepEqual(report.errors,[])
 }
 assert.equal(new Set(Object.values(shots).map(s=>s.sha256)).size,3);
 await convert.close();await page.close();return shots
}

const tasks=['webgpu','webgl','nodes','workbench','capture'];
async function compile(numeric){
 const sections={};
 for(const key of tasks){
   const rec=await read('evidence/'+key+'.json');
   assert.deepEqual(rec.report.errors,[]);sections[key]=rec
 }
 const shots=sections.capture.output,game=shots.game,work=sections.workbench.output;
 assert.equal(work.samples.length,10);assert.equal(Object.keys(work.knobs.seen).length,16);
 for(const s of work.samples){
   assert.ok(s.closed&&s.lost&&s.aborted&&s.disconnected&&s.ready&&!s.oldReady);
   assert.equal(s.after.geometries+s.after.textures+s.layers+s.filters+s.cache,0);
   assert.equal(s.targets,s.releasedTargets);
 }
 for(const backend of ['webgpu','webgl']){
   const {A,leak,B}=sections[backend].output;
   assert.equal(A.stats.loose,2400);assert.equal(leak.stats.drawn,A.stats.drawn+600);
   assert.equal(B.stats.drawn,38352);assert.ok(B.stats.calls<100);
   assert.equal(leak.geometry-B.geometry,3000);
   assert.equal(B.released.geometries+B.released.materials,6000);
   assert.equal(B.released.remaining,0);assert.equal(B.released.bytes,numeric.P2.bytes)
 }
 const plate=await read('examples/plate-240.json');
 const {Timeline}=await import('./src/timeline.js');
 const checkPlay=new Timeline(plate.timeline.initial);
 checkPlay.load(plate.timeline);checkPlay.seek(plate.timeline.end);
 assert.deepEqual(checkPlay.values,game.knobs);
 assert.equal(checkPlay.s.wind,game.wind);assert.equal(checkPlay.s.tick,game.tick);
 for(const key of ['pos','target'])assert.ok(plate.camera[key].every((v,i)=>Math.abs(v-game.camera[key][i])<1e-8));
 assert.equal(plate.camera.ortho,game.camera.ortho);assert.equal(plate.camera.zoom,game.camera.zoom);
 const definitions=await read('KNOBS.json');
 const {readSkill}=await import('../../portal/composer.js');
 assert.equal(readSkill('B-04',await readFile(local('SKILL.md'),'utf8'),definitions).name,'bridge-and-package');
 for(const shot of Object.values(shots)){
   assert.equal(shot.tick,240);assert.deepEqual(shot.camera,game.camera);
   assert.deepEqual(shot.size,captureSize);assert.equal(shot.stats.instances,numeric.P3.at(-1).instances);
   assert.equal(shot.stats.paths,numeric.P4[shot.knobs.windowPattern-1]);
   const png=await readFile(local(shot.path));
   assert.equal(digest(png),shot.sha256);
   assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],captureSize)
 }
 const manifest={};
 const files=(await readdir(base,{recursive:true,withFileTypes:true})).filter(d=>d.isFile());
 for(const file of files){
   const path=relative(fileURLToPath(base),(file.parentPath??file.path)+'/'+file.name).replaceAll('\\','/');
   if(path==='EVIDENCE.json'||path.includes('__pycache__')||path.includes('/.')||path.startsWith('.'))continue;
   const bytes=await readFile(local(path));manifest[path]={sha256:digest(bytes),bytes:bytes.length}
 }
 const asset=await read('assets/asset-manifest.json');
 for(const rec of asset.files)assert.deepEqual(manifest['assets/'+rec.path],{sha256:rec.sha256,bytes:rec.bytes});
 const gltfReport='evidence/gltf-validator.json',validation=await read(gltfReport);
 assert.equal(validation.issues.numErrors,0);
 const group=(keys,result)=>{
   const reports=keys.map(k=>sections[k].report);
   const errors=reports.flatMap(r=>r.errors);
   return {software:reports.every(r=>r.softwareRequested!==false),errors,warnings:reports.flatMap(r=>r.warnings),
     external:errors.filter(e=>Array.isArray(e)&&e[0]==='外部请求'),result}
 };
 const configs=['webgpu','webgl','nodes'],browser=sections.capture.report.browser||sections.webgl.report.browser;
 const capture=group(['capture'],{config:{backend:game.backend,asset:game.source,size:game.size,metrics:game.stats,browser},
   frames:Object.entries(shots).map(([mode,frame])=>({mode,...frame,metrics:frame.stats,preview:'assets/previews/'+mode+'.webp'}))});
 const {P1,P2,P3,P4,P5,P6}=numeric;
 const probes=group(['webgl','webgpu'],{P1,P2,P3,P4,P5,P6});
 const cycles=group(['workbench'],{config:work.config,samples:work.samples});
 const backends=group(configs,configs.map(k=>{
    const row=sections[k].output;
    return {info:{backend:row.label,asset:row.source,metrics:row.B?.stats||row.medium.stats},status:row}
 }));
 const sources=Object.fromEntries(Object.entries(manifest).filter(([p])=>!p.startsWith('evidence/')).map(([p,d])=>[p,d.sha256]));
 const environment={node:process.version,platform:process.platform,architecture:process.arch,browser};
 await save('EVIDENCE.json',{caseId:'B-04',revision:'R2',reviewed:false,
   spec:{stage:[14.4,5.2,4.8],fov:26,model:'InstancedMesh',lightK:3800,Hz:120},
   shots,capture,probes,cycles,backends,environment,gltfReport,numeric,sources,manifest,bindings:work.knobs,lesson:work.lesson,
   deviceNote:'三态使用同一机位与第 240 步，启动仰角 30°，试片仰角 37°。计数含各后端实际计入的阴影通道。字节为独立顶点属性和索引数组之和，未推算独显帧率。'});
 console.log('EVIDENCE.json',Object.keys(manifest).length,'files')
}
await mkdir(local('evidence/'),{recursive:true});
const choice=tasks.filter(has);
if(has('unit'))console.log(JSON.stringify(await unit(),null,2));
else if(has('compile'))await compile(await unit());
else{
 for(const key of choice.length?choice:tasks)await task(key);
 if(!choice.length)await compile(await unit())
}
