import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile,readdir} from 'node:fs/promises';
import {launch,instrument,openWork,digest} from '../../shared/verify-harness.mjs';
import {start} from '../../serve.mjs';
import {unit,json} from './checks.mjs';
const at=path=>new URL(path,import.meta.url);
const options=new Set(process.argv.slice(2));
const save=(path,data)=>writeFile(at(path),Buffer.isBuffer(data)?data:JSON.stringify(data,null,2)+'\n');
const steps=['capture','probes','cycles','backends'];
const selected=steps.filter(id=>options.has('--'+id));
const software=options.has('--software');
const only=options.has('--unit');
const spec=await unit();
console.log('120 Hz · 资产 · 中脊 · 檐面',JSON.stringify(spec));
if(only)process.exit(0);
for(const p of ['evidence/','assets/previews/'])await mkdir(at(p),{recursive:true});
async function view(p,name){
 const state=await p.evaluate(name=>{
   document.body.classList.add('clean');
   shell.applyInput({type:'mode',value:name==='dissolve'?'dissolve':'game'});
   shell.state.capture=true;shell.state.plane=false;shell.state.xray=name==='xray';
   shell.applyInput({type:'seek',tick:108000});
   const metrics=shell.render(),c=shell.scene.canvas,view=shell.scene.view;
   return {tick:shell.tape.s.tick,metrics,width:c.width,height:c.height,fov:view.camera.fov,camera:view.snapshot(),
      actualRatio:shell.tape.s.use,waterLevelMm:shell.tape.s.bedHeadMm,capacity:shell.scene.model.fx.rain.meter.active}
 },name);
 assert.deepEqual([state.width,state.height,state.tick,state.fov],[3840,2160,108000,26]);
 const png=await p.screenshot({type:'png',timeout:480000}),path='evidence/'+name+'.png';
 assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[3840,2160]);
 await save(path,png);
 const preview='assets/previews/'+name+'.webp';
 const reduced=await p.evaluate(async path=>{
   const img=new Image();img.src=path;await img.decode();
   const canvas=document.createElement('canvas');canvas.width=1440;canvas.height=810;
   const ctx=canvas.getContext('2d');ctx.imageSmoothingQuality='high';
   ctx.drawImage(img,0,0,1440,810);
   return canvas.toDataURL('image/webp',.93).split(',')[1]
 },path);
 const webp=Buffer.from(reduced,'base64');assert.equal(webp.toString('ascii',8,12),'WEBP');
 await save(preview,webp);
 return {...state,path,bytes:png.length,sha256:digest(png),preview,webpHash:digest(webp)}
}
async function capture(page,open){
 const config=await open(page,'webgl');
 assert.match(config.asset,/Draco/);
 await page.setViewportSize({width:3840,height:2160});
 const frames=[];
 for(const name of ['game','dissolve','xray']){
   const frame=await view(page,name);console.log('4K',name,frame.sha256);frames.push(frame)
 }
 assert.equal(new Set(frames.map(o=>o.sha256)).size,3);
 assert.equal(new Set(frames.map(o=>JSON.stringify(o.camera))).size,1);
 return {config,frames}
}
async function cycles(p,open){
 const config=await open(p,'webgl'),samples=[];
 for(let i=0;i<10;i++){
   const info=await p.evaluate(async()=>{
     const old=window.shell,s=old.scene,r=s.device.renderer;
     await s.audio.enable(true);s.model.fx.sound.update(s.view.camera,old.tape.values,old.tape.s,true,[true,true,true]);
     const before={...r.info.memory},ctx=s.audio.ctx;
     await window.remount();shell.suspend(true);
     return {before,after:{...r.info.memory},disconnected:!s.canvas.isConnected,contexts:document.querySelectorAll('#stage canvas').length,
       aborted:old.controller.signal.aborted,closed:ctx.state==='closed',channels:s.model.fx.sound.volumes().length,
       voices:s.audio.filters.size,oldChildren:s.scene.children.length,oldReady:old.ready,ready:shell.ready,lost:r.getContext().isContextLost()}
   });
   console.log('重挂',i+1,JSON.stringify(info));
   assert(info.closed&&info.aborted&&info.disconnected&&info.ready&&!info.oldReady&&info.contexts===1&&info.lost);
   assert.equal(info.voices+info.channels+info.oldChildren,0);
   assert.equal(info.after.geometries+info.after.textures,0);
   assert.deepEqual(info.after,samples[0]?.after||info.after);
   assert.deepEqual(info.before,samples[0]?.before||info.before);
   samples.push(info)
 }
 return {config,samples}
}
async function run(key){
 const {server,url}=await start();
 let browser;
 const report={software,errors:[],warnings:[],external:[]};
 try{
   browser=await launch(software);
   const open=(page,kind,proc=false)=>openWork(page,url+'/works/B-02/',kind,proc);
   const tab=async(w=480,h=364)=>{
     const page=await instrument(browser,url,report,w,h);
     page.on('pageerror',e=>console.error(e.stack.slice(0,680)));
     page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,960))});
     await page.route('**/*',route=>{
       const u=new URL(route.request().url());
       if(u.protocol==='blob:'||u.protocol==='data:'||u.origin===url)return route.continue();
       report.external.push(u.hostname);return route.abort()
     });
     return page
   };
   const p=await tab();
   if(key==='capture')report.result=await capture(p,open);
   if(key==='cycles')report.result=await cycles(p,open);
   if(key==='probes'||key==='backends'){
     const checks=await import('./browser-checks.mjs');
     report.result=await checks[key](p,open,tab,spec);
   }
   await p.evaluate(()=>window.shell?.dispose());await p.close();
   if(report.errors.length)console.error(JSON.stringify(report.errors).slice(0,1700));
   assert.equal(report.errors.length+report.external.length,0);
   await save('evidence/'+key+'.json',report);
   console.log(key,'通过',report.warnings.length,'条浏览器警告')
 }finally{await browser?.close();server.closeAllConnections();server.close()}
}
if(!options.has('--report'))for(const key of selected.length?selected:steps)await run(key);
if(!selected.length||options.has('--report')){
 const evidence={caseId:'B-02',revision:'R1',reviewed:false,spec};
 for(const key of steps){
   const data=await json('evidence/'+key+'.json');assert.equal(data.errors.length+data.external.length,0);
   evidence[key]=data
 }
 const cycles=evidence.cycles.result.samples;
 assert.equal(cycles.length,10);
 assert(cycles.every(v=>v.after.geometries===0&&v.after.textures===0&&v.aborted&&v.closed&&v.lost&&v.contexts===1));
 assert.equal(evidence.backends.result.length,3);
 assert.equal(evidence.capture.result.frames.length,3);
 const initial=evidence.probes.result;
 for(const key of ['P1','P2','P3','P4','P5','P6'])assert(initial[key]);
 evidence.environment={node:process.version,platform:process.platform,architecture:process.arch};
 evidence.gltfReport='evidence/gltf-validation.json';
 evidence.lowLightSHA256=digest(await readFile(at('evidence/low-light.png')));
 for(const f of evidence.capture.result.frames){
   assert.equal(digest(await readFile(at(f.path))),f.sha256);
   assert.equal(digest(await readFile(at(f.preview))),f.webpHash)
 }
 evidence.sources={};
 for(const dir of ['src','schemas','examples']){
   for(const name of (await readdir(at(dir+'/'))).sort()){
     const path=dir+'/'+name;evidence.sources[path]=digest(await readFile(at(path)))
   }
 }
 for(const file of ['live.html','explainer.html','KNOBS.json','assets/asset-manifest.json'])evidence.sources[file]=digest(await readFile(at(file)));
 await save('EVIDENCE.json',evidence);console.log('已汇总 EVIDENCE.json')
}
