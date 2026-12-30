import assert from 'node:assert/strict';
import {instrument} from '../../shared/verify-harness.mjs';
import {lessonCheck} from './lesson-check.mjs';

async function controls(page){
 const sample=await page.evaluate(()=>{
   const e=window.shell,saved=e.snapshot(),read=()=>JSON.parse(decodeURIComponent(location.hash.slice(3))).knobs;
   const initial=e.getPreset(),seen={};
   function send(el,type,v){el.value=String(v);el.dispatchEvent(new Event(type,{bubbles:true}))}
   for(const [k,d] of Object.entries(window.KNOBS)){
     const slider=document.getElementById('knob-'+k),number=document.getElementById('value-'+k);
     const old=e.tape.values[k],next=+(old+(old+d.step>d.max?-d.step:d.step)).toFixed(5);
     send(slider,'input',next);
     const ok=()=>[+slider.value,+number.value,read()[k],e.tape.values[k],e.getPreset().knobs[k],
       e.exportReplay().timeline.events.at(-1)?.value,e.lesson.compile().knobs[k].default];
     if(!ok().every(v=>v===next))throw Error('滑块联动不一致 '+k+' '+ok());
     send(number,'change',old);
     if(!ok().every(v=>v===old))throw Error('数值框联动不一致 '+k+' '+ok());
     seen[k]=[old,next,old]
   }
   e.applyInput({type:'step'});
   const target=[e.tape.s.wind,e.tape.s.travel,e.tape.values.windowPattern,e.tape.s.tick],tape=e.exportReplay();
   e.loadReplay(tape);e.applyInput({type:'seek',tick:tape.timeline.end});
   const same=[e.tape.s.wind,e.tape.s.travel,e.tape.values.windowPattern,e.tape.s.tick].every((v,i)=>v===target[i]);
   e.restore(saved);
   if(JSON.stringify(initial)!==JSON.stringify(e.getPreset()))throw Error('恢复配方存在差异');
   return {seen,same,tick:tape.timeline.end}
 });
 assert.equal(Object.keys(sample.seen).length,16);
 assert.ok(sample.same&&sample.tick===2);
 return sample
}
async function remount(page){
 const info=await page.evaluate(async()=>{
   const prev=window.shell,{scene,lesson,tape}=prev,{fx}=scene.model;
   const renderer=scene.device.renderer,body=document.body,oldCanvas=scene.canvas;
   const targets=fx.pool.batches.map(b=>b.mesh),disposed=new Set();
   for(const target of targets)target.addEventListener('dispose',()=>disposed.add(target));
   const before={...renderer.info.memory};
   await scene.audio.enable(true);
   const activeLayers=lesson.audio.layers.length,ctx=scene.audio.ctx;
   await window.remount();
   return {before,after:{...renderer.info.memory},targets:targets.length,releasedTargets:disposed.size,
     layers:lesson.audio.layers.length,activeLayers,filters:scene.audio.filters.size,closed:ctx.state==='closed',
     attached:document.querySelectorAll('#stage canvas').length,disconnected:!oldCanvas.isConnected&&!body.isConnected,
     aborted:prev.controller.signal.aborted,oldChildren:scene.scene.children.length,cache:lesson.history.length,voices:lesson.audio.voices.size,pool:fx.pool.layer.children.length,
     oldReady:prev.ready,ready:window.shell.ready,lost:renderer.getContext().isContextLost()}
 });
 console.log('重挂检查',JSON.stringify(info));
 assert.ok(info.lost&&info.closed&&info.disconnected&&info.aborted&&!info.oldReady&&info.ready);
 assert.equal(info.attached,1);
 assert.equal(info.activeLayers,4);
 assert.equal(info.voices+info.pool+info.layers+info.filters+info.oldChildren+info.cache,0);
 assert.equal(info.after.geometries+info.after.textures,0);
 assert.equal(info.releasedTargets,info.targets);
 return info
}
export async function workbench(browser,url,report){
 const page=await instrument(browser,url,report,480,318),errors=report.errors.length;
 try{
   await page.goto(new URL('/works/B-04/live.html?backend=webgl&quality=low&manual=1',url).href);
   await page.waitForFunction(()=>{
     const loading=document.getElementById('loading');
     if(loading.textContent.includes('未完成'))throw Error(loading.textContent);
     return window.shell?.ready
   },null,{timeout:180000,polling:50});
   const config=await page.evaluate(()=>{
    const {scene,metrics}=window.shell;
    return {backend:scene.label,asset:scene.model.source,metrics,canvas:[scene.canvas.width,scene.canvas.height],
      quality:shell.state.quality,userAgent:navigator.userAgent}
   });
   assert.match(config.backend,/WebGL2/);assert.match(config.asset,/Draco/);
   assert.ok(config.metrics.instances>=36000&&config.metrics.masters>0);
   const lesson=await lessonCheck(page),knobs=await controls(page);
   console.log('工作台',config,lesson,knobs);
   const samples=[];
   for(let i=0;i<10;i++){
     const sample=await remount(page);
     if(i>1)assert.deepEqual(sample.before,samples[1].before);
     samples.push(sample)
   }
   await page.evaluate(()=>window.shell.dispose());
   assert.deepEqual(report.errors.slice(errors),[]);
   return {config,lesson,knobs,samples}
 }finally{await page.close()}
}
