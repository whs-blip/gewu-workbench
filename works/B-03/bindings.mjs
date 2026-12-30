import assert from 'node:assert/strict';
import {instrument,openWork} from '../../shared/verify-harness.mjs';

export async function bindingCheck(browser,url,report){
 const page=await instrument(browser,url,report,640,388);
 try{
  const config=await openWork(page,new URL('/works/B-03/',url),'webgl');
  const records=await page.evaluate(()=>{
   const result=[];
   shell.suspend(true);shell.applyInput({type:'pause'});
   shell.applyInput({type:'seek',tick:0});
   const hash=key=>JSON.parse(decodeURIComponent(location.hash.slice(3))).knobs[key];
   for(const [key,d] of Object.entries(KNOBS)){
    const target=Number((d.default+(d.default<d.max?d.step:-d.step)).toFixed(6));
    const a=document.getElementById('knob-'+key),b=document.getElementById('value-'+key);
    a.value=target;a.dispatchEvent(new Event('input',{bubbles:true}));
    const last=shell.exportReplay().timeline.events.at(-1);
    const observed=[+b.value,shell.tape.values[key],hash(key),shell.getPreset().knobs[key],last.value];
    b.value=d.default;b.dispatchEvent(new Event('change',{bubbles:true}));
    const restored=[+a.value,shell.tape.values[key],hash(key),shell.getPreset().knobs[key]];
    result.push({key,target,observed,initial:d.default,restored,event:last.key})
   }
   return result
  });
  assert.equal(records.length,16);
  for(const row of records){
    assert.equal(row.key,row.event);assert.notEqual(row.target,row.initial);
    assert.ok(row.observed.every(x=>x===row.target),row.key);
    assert.ok(row.restored.every(x=>x===row.initial),row.key)
  }
  await page.evaluate(()=>shell.dispose());
  return {config,records}
 }finally{await page.close()}
}
