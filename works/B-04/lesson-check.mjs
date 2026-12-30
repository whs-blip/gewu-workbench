import assert from 'node:assert/strict';

// The verifier suspends RAF and measures A, B and the X view separately.
export async function lessonCheck(page){
 const report=await page.evaluate(async()=>{
   const e=window.shell,{scene:{model:{fx},view,audio},lesson:L,state}=e;
   const $=id=>document.getElementById(id),click=id=>$(id).click();
   const key=key=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
   const saved={lod:fx.lod,cam:view.snapshot(),state:{...state},enabled:audio.enabled};
   const r={};
   try{
    click('compile');
    const raw=$('draft').textContent,{skill,knobs}=L.compile();
    r.docs=$('reviewSheet').open&&raw===skill&&/^name: bridge-and-package$/m.test(raw)&&
      raw.includes('本帧绘制 '+e.metrics.calls+' 次')&&(raw.match(/^## /gm)||[]).length===5;
    r.defaults=Object.entries(knobs).filter(([k,v])=>v.default===e.tape.values[k]).length;
    click('closeSheet');
    click('review');document.querySelector('[data-topic="3"]').click();click('redactExample');
    r.redacted=$('testResult').classList.contains('failure')&&$('testInput').value==='[已脱敏]'&&
       $('topicText').textContent.includes('ESP32-C3 3.3V Logic');
    click('closeSheet');
    r.lod=['1','2','3'].map(k=>{key(k);return fx.lod});
    const shots=[...document.querySelectorAll('[data-cam]')].map(button=>{
      button.click();return JSON.stringify(view.snapshot())
    });
    r.cameras=new Set(shots).size;
    const {windowSVG}=await import('./src/patterns.js');
    const select=$('patternId');
    const original=e.tape.values.windowPattern;
    const old=e.snapshot();
    const plans=new Set();
    for(let j=1;j<=12;j++){
      select.value=String(j);
      select.dispatchEvent(new Event('change'));
      if(e.tape.values.windowPattern!==j)throw Error('漏窗编号未同步');
      plans.add(windowSVG(j))
    }
    r.patterns=plans.size;
    e.restore(old);
    if(e.tape.values.windowPattern!==original)throw Error('漏窗编号未恢复');
    const x=state.xray;key('x');r.xray=state.xray!==x;key('x');
    await audio.enable(true);
    L.audio.update(e.tape,true);
    r.layers=L.audio.layers.length;r.places=audio.filters.size;
    L.audio.strike(true);r.started=L.audio.live&&L.audio.voices.size>0;
    audio.silence();r.quiet=!L.audio.live
   }finally{
    if($('reviewSheet').open)click('closeSheet');
    await audio.enable(saved.enabled);
    fx.lod=saved.lod;Object.assign(state,saved.state);
    e.applyInput({type:'mode',value:state.mode});view.restore(saved.cam)
   }
   return r
 });
  const download=await Promise.all([page.waitForEvent('download'),page.evaluate(()=>document.getElementById('svgFile').click())]);
 const svg=download[0],stream=await svg.createReadStream(),buffers=[];
 for await(const bytes of stream)buffers.push(bytes);
 const {windowSVG}=await import('./src/patterns.js');
 assert.equal(Buffer.concat(buffers).toString('utf8'),windowSVG(await page.evaluate(()=>shell.tape.values.windowPattern)));
 await svg.delete();
 assert.deepEqual(report,{docs:true,defaults:16,redacted:true,lod:[1,2,3],cameras:5,
   patterns:12,xray:true,layers:4,places:4,started:true,quiet:true});
 return report
}
