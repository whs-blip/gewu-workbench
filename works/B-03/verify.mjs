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
 await page.goto(url+'/works/B-03/live.html?backend='+kind+(procedural?'&asset=procedural':''));
 await page.waitForFunction(()=>{
   if(window.__READY__&&window.shell?.ready){shell.suspend(true);return true}
   if(document.querySelector('#loading')?.textContent.includes('未完成'))throw Error(document.querySelector('#loading').textContent)
 },null,{polling:25,timeout:420000});
 await page.evaluate(()=>{
   shell.suspend(true);shell.applyInput({type:'pause'});shell.tape.seek(1920);
   document.body.classList.add('clean');shell.state.capture=true;
 });
 return page
}

async function capture(b,url,report,kind){
 const page=await open(b,url,report,kind),shots={};
 const [width,height]=captureSize;
 await mkdir(local('assets/previews/'),{recursive:true});
 await page.setViewportSize({width,height});
 const convert=await b.newPage();
 for(const id of ['game','dissolve','xray']){
  const meta=await page.evaluate(id=>{
    const {scene,tape,state}=shell;
    state.xray=id==='xray';state.plane=false;state.quality='high';
    shell.applyInput({type:'mode',value:id==='dissolve'?id:'game'});
    scene.model.fx.lens.home();
    const stats=shell.render();
    const {s,f}=tape;
    return {tick:s.tick,seconds:s.tick/120,angle:s.angle,fall:s.fall,signal:f.signal,
      f:f.frequency,St:f.st,backend:scene.label,source:scene.model.source,
      size:[scene.canvas.width,scene.canvas.height],camera:scene.view.snapshot(),fov:scene.view.camera.fov,stats}
  },id);
  console.log(id,meta.size,meta.fov,meta.stats);assert.deepEqual(meta.size,captureSize);assert.equal(meta.tick,1920);assert.equal(meta.fov,26);
  if(id!=='game')for(const field of ['tick','angle','fall','signal','camera','backend','size','f','St'])
   assert.deepEqual(meta[field],shots.game[field]);
  const png=await page.screenshot({type:'png',timeout:540000});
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

async function backend(b,url,report,kind,procedural){
 const page=await open(b,url,report,kind,procedural,720,405);
 console.log(kind,'loaded');
 const data=await page.evaluate(async()=>{
   const {scene,state,tape}=shell,{src,fx}=scene.model;
   const {canvas,view}=scene;
   const observe=async()=>{
    const stats=shell.render(),gpu=fx.fluid;
    return {stats,reef:await gpu.probe(),boat:await gpu.probe('boat',80,24),tick:tape.s.tick,updates:gpu.stats.updates}
   };
   const start={stats:shell.metrics,reef:await fx.fluid.probe(),boat:await fx.fluid.probe('boat',80,24),tick:tape.s.tick,updates:fx.fluid.stats.updates};
   shell.applyInput({type:'step'});
   const values={};
   for(const q of ['low','medium','high']){state.quality=q;fx.snow.update(tape.s,tape.values,state,view.camera);values[q]=fx.snow.count}
   state.plane=true;shell.applyInput({type:'mode',value:'dissolve'});
   const next=await observe(),plane=next.stats;
   state.plane=false;shell.applyInput({type:'mode',value:'game'});
   const info={label:scene.label,asset:scene.model.source,solver:fx.fluid.backend,start,next,values,plane};
   if(scene.label.includes('GLSL')){
    const data=document.createElement('canvas');data.width=canvas.width;data.height=canvas.height;
    const g=data.getContext('2d',{willReadFrequently:true});
    function sample(){
     shell.render();g.drawImage(canvas,0,0);
     const lamp=src.emitter.position.clone().project(view.camera);
     const cx=(lamp.x+1)*data.width/2,cy=(1-lamp.y)*data.height/2;
     const roi=g.getImageData(Math.round(cx)-19,Math.round(cy)+10,38,47).data;
     let amber=0;
     for(let j=0;j<roi.length;j+=4)amber+=Math.max(0,roi[j]-roi[j+2]);
     return {amber,glow:fx.river.U.dyn.value.y,power:src.emitter.visible?src.emitter.intensity:0}
    }
    const on=sample();src.lamp.visible=false;const off=sample();
    const compute=fx.river.update;
    let frozen;
    try{
      fx.river.update=(...args)=>{compute(...args);fx.river.U.dyn.value.y=on.glow};
      frozen=sample()
    }finally{fx.river.update=compute;src.lamp.visible=true}
    info.P1={on,off,frozen,region:'38 × 47 px below the projected emitter'}
   }
   return info
 });
 console.log(kind,data.label,data.asset,JSON.stringify(data.P1||data.next));
 assert.equal(data.label,({webgl:'WebGL2 · GLSL',webgpu:'WebGPU · TSL',nodes:'WebGL2 · TSL'})[kind]);
 assert.match(data.asset,procedural?/程序网格/:/Draco/);
 assert.deepEqual(data.values,{low:8000,medium:20000,high:65000});
 assert.equal(data.next.tick-data.start.tick,2);assert.ok(data.next.updates>data.start.updates);
 for(const key of ['reef','boat']){
   for(const row of [data.start,data.next])assert.ok(row[key].length===4&&row[key].every(Number.isFinite));
   assert.notDeepEqual(data.next[key],data.start[key])
 }
 if(data.P1){
  const {on,off,frozen}=data.P1;
  assert.ok(on.glow>0&&on.power>0&&on.amber>off.amber);assert.equal(off.glow,0);assert.equal(off.power,0);
  assert.notEqual(frozen.glow,off.glow);assert.ok(frozen.amber>off.amber&&frozen.power===0)
 }
 await page.close();return data
}


const tasks=['capture','webgl','webgpu','nodes','bindings','workbench'];
async function run(b,url,key){
 const report={warnings:[],errors:[],browser:b.version(),softwareRequested:!has("hardware")};
 let result;
 if(key==='capture')result=await capture(b,url,report,has('capture-gpu')?'webgpu':'webgl');
 else if(key==='bindings')result=await (await import('./bindings.mjs')).bindingCheck(b,url,report);
 else if(key==='workbench')result=await (await import('./workbench-check.mjs')).checkWorkbench(b,url,report);
 else result=await backend(b,url,report,key,key==='nodes');
 console.log(key,'errors',report.errors,'warnings',report.warnings);
 assert.deepEqual(report.errors,[]);
 await save('evidence/'+key+'.json',{result,report})
}
async function compile(numeric){
 const sections={};
 for(const key of tasks){
  const record=await read('evidence/'+key+'.json');
  assert.deepEqual(record.report.errors,[]);sections[key]=record
 }
 const shots=sections.capture.result;
 assert.equal(sections.workbench.result.samples.length,10);
 for(const sample of sections.workbench.result.samples){
   assert.ok(sample.aborted&&sample.gpuReleased&&sample.closed&&sample.disconnected);
   assert.equal(sample.after.geometries+sample.after.textures,0)
 }
 const final=sections.workbench.result.releaseFinal;
 assert.equal(final.cycles.length,10);
 for(const sample of final.cycles){
   assert.equal(sample.normalMaps,sample.disposedMaps);assert.ok(sample.normalMaps>0);
   assert.equal(sample.after.geometries+sample.after.textures,0);
   assert.ok(sample.gpuReleased&&sample.oldBodyDetached&&sample.closed)
 }
 assert.equal(shots.game.tick,numeric.initial.tick);assert.equal(shots.game.f,numeric.P3.frequency);
 assert.ok(sections.webgl.result.P1.on.amber>sections.webgl.result.P1.off.amber);
 for(const item of Object.values(shots))assert.equal(digest(await readFile(local(item.path))),item.sha256);
 const manifest={};
 for(const file of (await readdir(base,{recursive:true,withFileTypes:true})).filter(d=>d.isFile())){
   const path=relative(fileURLToPath(base),file.parentPath+'/'+file.name).replaceAll('\\','/');
   if(path==='EVIDENCE.json'||path.includes('__pycache__')||path.includes('/.')||path.startsWith('.'))continue;
   const bytes=await readFile(local(path));manifest[path]={sha256:digest(bytes),bytes:bytes.length}
 }
 const group=(keys,result)=>{
   const reports=keys.map(k=>sections[k].report);
   const errors=reports.flatMap(r=>r.errors);
   return {software:reports.every(r=>r.softwareRequested),errors,warnings:reports.flatMap(r=>r.warnings),
    external:errors.filter(e=>Array.isArray(e)&&e[0]==='外部请求'),result}
 };
 const {P2,P3,P4,P5,P6}=numeric;
 const configs=['webgpu','webgl','nodes'];
 const capture=group(['capture'],{config:{backend:shots.game.backend,asset:shots.game.source,size:shots.game.size,
    metrics:shots.game.stats,browser:sections.capture.report.browser},
   frames:Object.entries(shots).map(([mode,frame])=>({mode,...frame,metrics:frame.stats,preview:'assets/previews/'+mode+'.webp'}))});
 const probes=group(['webgl'],{config:sections.webgl.result.label,P1:sections.webgl.result.P1,P2,P3,P4,P5,P6});
 const cycles=group(['workbench'],{config:final.config,samples:final.cycles});
 const backends=group(configs,configs.map(k=>{
   const row=sections[k].result;
   return {info:{backend:row.label,asset:row.asset,metrics:row.start.stats},status:row}
 }));
 const sources=Object.fromEntries(Object.entries(manifest).filter(([p])=>!p.startsWith('evidence/')).map(([p,d])=>[p,d.sha256]));
 const environment={node:process.version,platform:process.platform,architecture:process.arch,browser:sections.capture.report.browser};
 await save('EVIDENCE.json',{caseId:'B-03',revision:'R1',reviewed:false,
   spec:{stage:[12.6,12.2],waterDepth:2.1,fov:26,model:'MAC 168 × 64 · MacCormack · SOR 8 · 120 Hz'},
   capture,probes,cycles,backends,environment,gltfReport:'evidence/gltf-validation.json',
   numeric,sources,manifest,bindings:sections.bindings.result.records,lesson:sections.workbench.result.lesson,
   deviceNote:'浏览器验收记录实际后端，软件光栅出片耗时不能预估独显帧率。WebGL2 读回显存可能产生 ReadPixels 性能警告。'});
 console.log('EVIDENCE.json',Object.keys(manifest).length)
}
await mkdir(local('evidence/'),{recursive:true});
const choice=tasks.filter(has);
if(has('unit'))console.log(JSON.stringify(await unit(),null,2));
else if(has('compile'))await compile(await unit());
else{
 const {url,server}=await start(),browser=await launch(!has('hardware'));
 try{
  for(const key of choice.length?choice:tasks)await run(browser,url,key);
  if(!choice.length)await compile(await unit())
 }finally{await browser.close();server.close()}
}
