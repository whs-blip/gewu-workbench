import assert from 'node:assert/strict';

// Run after the chapter has mounted and the RAF loop has been suspended.
// All values below come from the actively mounted EngineShell instance.
export async function lessonCheck(page){
  const result=await page.evaluate(async()=>{
    const {shell:e}=window,{lesson:l,tape:t,scene}=e;
    const original=e.snapshot(),url=location.href,body=document.body.className;
    const audioWasOn=scene.audio.enabled,visible=document.querySelector('.pane:not([hidden])')?.id;
    const press=(name)=>document.querySelector(name).click();
    const results={};
    try{
      document.body.classList.remove('clean');
      l.select(1);results.laminar={tick:t.s.tick,Re:t.f.re,version:t.s.version};
      l.select(2);results.wake={tick:t.s.tick,St:t.f.st,version:t.s.version};
      l.select(5);
      results.caps=[30,60,120].map(hz=>{
        const cap=document.getElementById('cap');cap.value=hz;cap.dispatchEvent(new Event('change'));return l.rate
      });
      results.lenses=Array.from(document.querySelectorAll('[data-cam]'),b=>b.dataset.cam);
      results.schedules=await l.compare();
      press('#curves');
      const slider=document.getElementById('knob-snowFallSpeed');
      slider.value='1.2';slider.dispatchEvent(new Event('input'));
      const preset=e.getPreset(),hash=JSON.parse(decodeURIComponent(location.hash.slice(3)));
      results.knob=[t.values.snowFallSpeed,Number(document.getElementById('value-snowFallSpeed').value),preset.knobs.snowFallSpeed,hash.knobs.snowFallSpeed];
      e.loadPreset(preset);
      results.preset=e.getPreset().knobs.snowFallSpeed;
      const knob=(key,value)=>e.applyInput({type:'knob',key,value});
      knob('crossWind',1.25);knob('lanternGlow',1.4);
      e.applyInput({type:'step'});
      const replay=e.exportReplay(),reference=t.dump();
      e.loadReplay(replay);e.applyInput({type:'seek',tick:replay.timeline.end});
      results.sequence=replay.timeline.events.map(entry=>entry.seq);
      results.replay={tick:t.s.tick,angle:t.s.angle===reference.s.angle,wind:t.s.wind===reference.s.wind,
        pressure:t.f.p.every((v,i)=>Object.is(v,reference.flow.p[i]))};
      await scene.audio.enable(true);
      e.applyInput({type:'play'});e.render();
      const sent=l.audio.sent;
      results.audio={voices:l.audio.layers.length,running:l.audio.live};
      e.applyInput({type:'seek',tick:0});e.render();
      results.audio.silent=!l.audio.live&&l.audio.sent===sent;
      await scene.audio.enable(false);
      l.select(5);
      l.select(3);const safe=t.dump();
      e.applyInput({type:'step'});results.steps=t.s.tick-safe.s.tick;results.mm=(t.s.fall-safe.s.fall)*1000;
      knob('lanternGlow',1.32);
      const at=t.s.tick;
      l.select(4);
      const error=l.fault;
      press('#locate');
      results.fault={type:error?.name,reason:error?.message,stopped:!e.clock.running&&t.s.tick===at,
        console:!document.getElementById('console').hidden,source:document.getElementById('site').textContent};
      results.rollback=l.rollback()&&t.s.tick===safe.s.tick&&t.s.version===3&&t.values.lanternGlow===safe.values.lanternGlow;
      return results
    }finally{
      if(l.fault)l.rollback();
      const open=document.querySelector('.pane:not([hidden])')?.id;
      if(open!==visible)press('[data-pane="'+(visible||open)+'"]');
      if(scene.audio.enabled!==audioWasOn)await scene.audio.enable(audioWasOn);
      document.body.className=body;e.restore(original);e.render();history.replaceState(null,'',url)
    }
  });
  assert.deepEqual(result.laminar,{tick:0,Re:10,version:1});
  assert.equal(result.wake.tick,1920);assert.ok(result.wake.St>0);assert.equal(result.wake.version,2);
  assert.deepEqual(result.caps,[30,60,120]);
  assert.deepEqual(result.lenses,['river','lantern','glass','wake','map']);
  assert.deepEqual(result.schedules.map(r=>r.hz),result.caps);
  for(const r of result.schedules){
    assert.equal(r.steps,240);assert.equal(r.frames,r.hz*2);
    assert.ok(r.f>0);assert.equal(r.f,result.schedules[0].f);
    assert.ok(Math.abs(r.snow-1.8)<1e-9&&Math.abs(r.wrong-r.snow*r.hz/60)<1e-9);
    assert.equal(r.mismatch,0);assert.ok(r.values>0)
  }
  assert.deepEqual(result.knob,[1.2,1.2,1.2,1.2]);assert.equal(result.preset,1.2);
  assert.deepEqual(result.sequence,[0,1]);
  assert.deepEqual(result.replay,{tick:2,angle:true,wind:true,pressure:true});
  assert.deepEqual(result.audio,{voices:5,running:true,silent:true});
  assert.equal(result.steps,2);assert.ok(Math.abs(result.mm-15)<1e-8);
  assert.equal(result.fault.type,'RangeError');assert.match(result.fault.reason,/Fo = 0\.8000/);
  assert.match(result.fault.source,/checkStep/);
  assert.ok(result.fault.stopped&&result.fault.console&&result.rollback);
  return result
}
