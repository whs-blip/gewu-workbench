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
 await page.goto(url+'/works/G-02/live.html?manual=1&quality='+(has('capture')||(!has('webgpu')&&!has('webgl')&&!has('nodes'))?'high':'low')+'&backend='+kind+(procedural?'&asset=procedural':''));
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
 const views=kind==='nodes'?['plaster','plane']:['stone','open','broken','repair','plaster','plane','xray'];
 for(const key of views){
  const m=await p.evaluate(async key=>{
    const {scene,lesson,state,tape}=shell,fx=scene.model.fx,r=scene.device.renderer;
    if(key==='open'){lesson.bridge();shell.applyInput({type:'pause'});tape.seek(144)}
    if(key==='broken')lesson.seed(3);
    if(key==='repair')lesson.repair();
    if(key==='plaster'){lesson.seed(0);lesson.skin(1)}
    if(key==='plane'){lesson.skin(2);state.plane=true}
    if(key==='xray'){lesson.skin(3);state.xray=true}
    const begin=performance.now(),stats=shell.render(),msSubmit=performance.now()-begin;
    const first=key==='stone'?fx.probe():null;
    if(r.backend?.device)await r.backend.device.queue.onSubmittedWorkDone();
    else (r.backend?.gl||r.getContext?.())?.finish?.();
    return {stats,first,msSubmit,msComplete:performance.now()-begin,geometry:r.info.memory.geometries,textures:r.info.memory.textures,
     landing:fx.flight.steps.geometry.uuid,beam:fx.bridge.deck.matrixWorld.elements,player:fx.player.root.position.toArray()}
  },key);
  data[key]=m;console.log(kind,key,m.stats.skin,m.stats.seed,m.stats.calls,m.stats.tri,m.stats.steps,m.stats.ratio);
  assert.ok(m.stats.calls>0&&m.stats.tri>0)
 }
 if(kind!=='nodes'){
  const {stone,open,broken,repair}=data;
  assert.equal(stone.first.clear,true);assert.equal(stone.first.behind,false);
  assert.ok(stone.stats.pass&&open.stats.pass&&open.stats.steps<stone.stats.steps);
  assert.notDeepEqual(open.beam,stone.beam);assert.equal(open.stats.bridge,1);
  assert.equal(broken.stats.seed,9999);assert.equal(broken.stats.pass,false);
  assert.equal(broken.stats.patchVertices,0);assert.ok(repair.stats.patchVertices>0&&repair.stats.pass);
  assert.notEqual(repair.landing,broken.landing);assert.ok(repair.stats.nodes>broken.stats.nodes)
 }
 assert.equal(data.plaster.stats.skin,'plaster');assert.equal(data.plane.stats.skin,'dissolve');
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
 await page.evaluate(()=>{
  shell.state.quality='high';shell.tape.seek(240);shell.scene.model.fx.lens.home()
 });
 const convert=await b.newPage();
 for(const id of ['game','dissolve','xray']){
  const meta=await page.evaluate(id=>{
    const {scene,tape,state}=shell;
    state.xray=id==='xray';state.plane=false;state.quality='high';
    shell.applyInput({type:'mode',value:id==='dissolve'?id:'game'});
    scene.model.fx.lens.home();
    const stats=shell.render();
    const {s,values}=tape;
    return {tick:s.tick,seconds:s.tick/120,pose:[s.x,s.y,s.z,s.yaw,s.bridge],route:tape.level.path,knobs:values,
      backend:scene.label,source:scene.model.source,size:[scene.canvas.width,scene.canvas.height],
      camera:scene.view.snapshot(),fov:scene.view.camera.fov,stats}
  },id);
  console.log(id,meta.size,meta.fov,meta.stats);
  assert.deepEqual(meta.size,captureSize);assert.equal(meta.tick,240);assert.equal(meta.stats.skin,id==='game'?'stone':id);
  assert.ok(meta.source.includes('Draco'));assert.equal(meta.stats.seed,1024);assert.equal(meta.fov,28);
  if(id!=='game')for(const field of ['tick','knobs','pose','camera','backend','size','route'])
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
  shots[id]={...meta,path:name,width,height,sha256:digest(png),bytes:png.length};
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
  const {stone,open,broken,repair}=sections[backend].output;
  assert.ok(stone.first.clear&&!stone.first.behind);
  assert.equal(stone.stats.steps,numeric.P2[0].stepsBase);
  assert.equal(open.stats.steps,numeric.P2[0].stepsShortcut);
  assert.ok(broken.stats.pass===false&&repair.stats.pass===true);
  assert.equal(repair.stats.nodes-broken.stats.nodes,numeric.P3.added);
  assert.ok(repair.stats.patchVertices>0&&broken.stats.patchVertices===0)
 }
 assert.equal(sections.nodes.output.plane.stats.skin,'dissolve');
 const plate=await read('examples/plate-240.json');
 const {Timeline}=await import('./src/timeline.js');
 const t=new Timeline(plate.timeline.initial);
 t.load(plate.timeline);t.seek(plate.timeline.end);
 assert.deepEqual(t.values,game.knobs);assert.deepEqual(t.level.path,game.route);assert.equal(t.s.tick,game.tick);
 for(const field of ['pos','target'])assert.ok(plate.camera[field].every((n,i)=>Math.abs(n-game.camera[field][i])<1e-8));
 const {readSkill}=await import('../../portal/composer.js');
 const {hasCredits}=await import('../../portal/gate.js');
 const doc=readSkill('G-02',await readFile(local('SKILL.md'),'utf8'),await read('KNOBS.json'));
 assert.equal(doc.name,'greybox-level-check');assert.equal(doc.definitions.size,16);
 assert.ok(hasCredits(await readFile(local('CREDITS.md'),'utf8')));
 for(const [mode,shot] of Object.entries(shots)){
   for(const field of ['tick','camera','knobs','route','pose'])assert.deepEqual(shot[field],game[field]);
   assert.equal(shot.tick,240);assert.deepEqual(shot.size,captureSize);assert.equal(shot.fov,28);
   assert.equal(shot.stats.skin,mode==='game'?'stone':mode);
   assert.equal(shot.stats.ratio,shot.stats.seen/shot.stats.total);
   const png=await readFile(local(shot.path));
   assert.equal(digest(png),shot.sha256);assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],captureSize);
   const webp=await readFile(local('assets/previews/'+mode+'.webp'));
   assert.equal(webp.toString('ascii',8,12),'WEBP');
   const type=webp.toString('ascii',12,16);
   const size=type==='VP8X'?[webp.readUIntLE(24,3)+1,webp.readUIntLE(27,3)+1]:
    [webp.readUInt16LE(26)&16383,webp.readUInt16LE(28)&16383];
   assert.deepEqual(size,[1600,900])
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
    return {info:{backend:row.label,asset:row.source,metrics:row.stone?.stats||row.plaster.stats},status:row}
 }));
 const sources=Object.fromEntries(Object.entries(manifest).filter(([p])=>!p.startsWith('evidence/')).map(([p,d])=>[p,d.sha256]));
 const environment={node:process.version,platform:process.platform,architecture:process.arch,browser};
 await save('EVIDENCE.json',{caseId:'G-02',revision:'R1',reviewed:false,
   spec:{stage:[9.6,9.6,13.8],fov:28,model:'graph and masonry',lightK:5600,beaconK:2600,Hz:120},
   shots,capture,probes,cycles,backends,environment,gltfReport,numeric,sources,manifest,bindings:work.knobs,lesson:work.lesson,
   deviceNote:'同一机位与第 240 步，倍率、太阳角度、桥态与起点采用默认值。提交数含渲染器实际计入的阴影通道。软件渲染数据不代表独显帧率。'});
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
