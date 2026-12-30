import assert from 'node:assert/strict';
import {instrument} from '../../shared/verify-harness.mjs';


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
       e.exportReplay().timeline.events.at(-1)?.value];
     if(!ok().every(v=>v===next))throw Error('滑块联动不一致 '+k+' '+ok());
     send(number,'change',old);
     if(!ok().every(v=>v===old))throw Error('数值框联动不一致 '+k+' '+ok());
     seen[k]=[old,next,old]
   }
   e.applyInput({type:'step'});
   const target=[e.tape.s.x,e.tape.s.y,e.tape.s.z,e.tape.values.seedIndex,e.tape.s.tick],tape=e.exportReplay();
   e.loadReplay(tape);e.applyInput({type:'seek',tick:tape.timeline.end});
   const same=[e.tape.s.x,e.tape.s.y,e.tape.s.z,e.tape.values.seedIndex,e.tape.s.tick].every((v,i)=>v===target[i]);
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
   const prev=window.shell,{scene,lesson}=prev;
   const renderer=scene.device.renderer,body=document.body,oldCanvas=scene.canvas;
   const targets=new Set(),disposed=new Set();
   scene.scene.traverse(o=>{if(o.geometry)targets.add(o.geometry)});
   for(const target of targets)target.addEventListener('dispose',()=>disposed.add(target));
   const before={...renderer.info.memory};
   await scene.audio.enable(true);
   const activeLayers=lesson.audio.layers.length,ctx=scene.audio.ctx;
   await window.remount();
   return {before,after:{...renderer.info.memory},targets:targets.size,releasedTargets:disposed.size,
     layers:lesson.audio.layers.length,activeLayers,filters:scene.audio.filters.size,closed:ctx.state==='closed',
     attached:document.querySelectorAll('#stage canvas').length,disconnected:!oldCanvas.isConnected&&!body.isConnected,
     aborted:prev.controller.signal.aborted,oldChildren:scene.scene.children.length,cache:scene.audio.beds.size,voices:lesson.audio.voices.size,
     oldReady:prev.ready,ready:window.shell.ready,lost:renderer.getContext().isContextLost()}
 });
 console.log('重挂检查',JSON.stringify(info));
 assert.ok(info.lost&&info.closed&&info.disconnected&&info.aborted&&!info.oldReady&&info.ready);
 assert.equal(info.attached,1);
 assert.equal(info.activeLayers,4);
 assert.equal(info.voices+info.layers+info.filters+info.oldChildren+info.cache,0);
 assert.equal(info.after.geometries+info.after.textures,0);
 assert.equal(info.releasedTargets,info.targets);
 return info
}
export async function workbench(browser,url,report){
 const page=await instrument(browser,url,report,480,318),errors=report.errors.length;
 try{
   page.setDefaultTimeout(480000);
   await page.goto(new URL('/works/G-02/live.html?backend=webgl&quality=low&manual=1',url).href);
   await page.waitForFunction(()=>{
     const loading=document.getElementById('loading');
     if(loading.textContent.includes('未完成'))throw Error(loading.textContent);
     return window.shell?.ready
   },null,{timeout:420000,polling:50});
   const config=await page.evaluate(()=>{
    const {scene,metrics}=window.shell;
    return {backend:scene.label,asset:scene.model.source,metrics,canvas:[scene.canvas.width,scene.canvas.height],
      quality:shell.state.quality,userAgent:navigator.userAgent}
   });
   assert.match(config.backend,/WebGL2/);assert.match(config.asset,/Draco/);
   assert.ok(config.metrics.calls>0&&config.metrics.tri>0);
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

async function lessonCheck(page){
 const report=await page.evaluate(async()=>{
  const e=window.shell,{scene:{model:{fx},audio,view},tape,state,lesson}=e;
  const $=id=>document.getElementById(id),click=id=>$(id).click(),press=key=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
  const saved=e.snapshot(),read=()=>[tape.s.x,tape.s.y,tape.s.z],r={};
  const check=(test,description)=>{if(!test)throw Error(description)};
  try{
   r.surfaces=['1','2','3'].map(k=>{press(k);return state.mode==='dissolve'?'scan':fx.white?'plaster':'stone'});
   r.cameras=new Set([...document.querySelectorAll('[data-cam]')].map(b=>{b.click();return JSON.stringify(view.snapshot())})).size;
   lesson.focus('tower');
   r.seeds=[];
   for(const b of document.querySelectorAll('[data-seed]')){
    b.click();const L=tape.level;
    r.seeds.push({seed:L.seed,pass:L.pass,steps:L.steps})
   }
   const fault=tape.level;
   e.render();
   const error=document.querySelector('#messages .error')?.textContent??'';
   const at=fault.nodes[fault.blocked.a];
   check(!fault.pass&&$('reachable').textContent==='FAIL'&&!$('console').hidden&&error.includes([at.x,at.y,at.z].join(', ')),'故障位置未进入控制台');
   r.fail={seed:fault.seed,at:[at.x,at.y,at.z],tri:e.metrics.tri,nodes:fault.nodes.length};
   click('repair');e.render();
   r.repaired={steps:tape.level.steps,nodes:tape.level.nodes.length,tri:e.metrics.tri};
   check(r.repaired.nodes>r.fail.nodes&&tape.level.pass&&$('reachable').textContent==='PASS','修复无效');
   click('repair');check(!tape.level.pass&&!tape.s.repaired,'撤销修复无效');
   lesson.seed(0);click('toggleBridge');
   for(let i=0;i<144;i++)e.step();
   check(tape.level.open&&tape.s.bridge===1&&tape.level.steps<tape.level.stepsBase,'配重未落下');
   r.bridge=[tape.level.stepsBase,tape.level.steps];
   click('toggleBridge');
   for(let i=0;i<144;i++)e.step();
   check(!tape.level.open&&tape.s.bridge===0,'配重未升起');
   const start=read();press('w');
   for(let i=0;i<20;i++)e.step();
   r.key=read();check(r.key.some((x,i)=>x!==start[i]),'行走无位移');
   press(' ');check(JSON.stringify(read())===JSON.stringify(start),'未回到入口');
   click('walk');for(let i=0;i<182;i++)e.step();
   const position=read(),replay=e.exportReplay();
   e.loadReplay(replay);e.applyInput({type:'seek',tick:replay.timeline.end});
   r.march=read();
   check(r.march.some((x,i)=>x!==start[i])&&r.march.every((x,i)=>x===position[i]),'漫步往返不一致');
   press('x');e.render();check(state.xray&&!$('pins').hidden,'透视面板未显示');
   r.pins=[...document.querySelectorAll('#pins button')].map(b=>b.textContent);
   const canvas=e.scene.canvas.getBoundingClientRect(),path=tape.level.path;
   const to=tape.level.nodes[path[Math.floor(path.length/2)]];
   const projected=view.camera.position.clone().set(to.x,to.y+.13,to.z).project(view.camera);
   const id=fx.pick({clientX:canvas.left+canvas.width*(1+projected.x)/2,clientY:canvas.top+canvas.height*(1-projected.y)/2});
   r.pick={target:to.id,hit:id};
   check(id===to.id&&lesson.walk(id)&&tape.s.route.at(-1)===id,'格点投影或寻路失配');
   document.querySelector('[data-pane="profiler"]').click();
   e.profiler($('wave'));r.profile=$('measure').textContent;
   check(r.profile.includes('可见'),'分析器未更新');
   await audio.enable(true);lesson.audio.update(tape,true);
   lesson.audio.impact(1,'step',tape.s);r.voices=lesson.audio.voices.size;
   check(r.voices>0&&lesson.audio.live,'声部未发音');
   e.applyInput({type:'seek',tick:12});check(!lesson.audio.live,'回放未静音');
   return r
  }finally{
   await audio.enable(false);e.restore(saved)
  }
 });
 assert.deepEqual(report.surfaces,['plaster','scan','stone']);
 assert.equal(report.cameras,5);
 assert.deepEqual(report.seeds.map(s=>s.seed),[1024,2048,4096,9999]);
 assert.deepEqual(report.seeds.map(s=>s.pass),[true,true,true,false]);
 assert.equal(report.pins.length,4);return report
}
