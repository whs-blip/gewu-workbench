import assert from 'node:assert/strict';
import {unit} from './tests/story.mjs';
import {launch,instrument,openWork,screenshot,capture,record} from './shared/verify-harness.mjs';
import {start} from '../../serve.mjs';
import {readFile} from 'node:fs/promises';

const args=new Set(process.argv.slice(2));
const result=unit();
await record('unit.json',result);
console.log('轨迹与反例',result);
if(!args.has('--unit')){
  const {url,server}=await start();
  let browser;
  try{
    browser=await launch(args.has('--software'));
    assert.equal((await fetch(url+'/works/G-04/live.html',{method:'POST'})).status,405);
    assert.equal((await fetch(url+'/%2e%2e%2fpackage.json')).status,403);
    const kind=args.has('--webgpu')?'webgpu':args.has('--nodes')?'nodes':'webgl';
    const report={errors:[],warnings:[]};
    const p=await instrument(browser,url,report,1120,680);
    const info=report.info=await openWork(p,url,kind,args.has('--procedural'));
    console.log(info);
    if(kind==='webgpu')assert.match(info.backend,/^WebGPU/);
    if(args.has('--procedural'))assert.match(info.asset,/程序化/);
    const example=JSON.parse(await readFile(new URL('./examples/night.json',import.meta.url)));
    if(!args.has('--capture-only')){
      try{
        await screenshot(p,kind+'-title',1120,680);
        report.inputs=await p.evaluate(async sample=>{
          const $=id=>document.getElementById(id),a=(v,m)=>{if(!v)throw Error(m)};
          const event=(id,type)=>$(id).dispatchEvent(new Event(type,{bubbles:true}));
          const d=shell.story,buttons=()=>Array.from(document.querySelectorAll('#actBtns button'));
          const hit=id=>$(id).click();
          const draw=()=>shell.render();
          const pins=()=>Array.from($('pins').children);
          hit('begin');a(!shell.state.title&&shell.clock.running,'start');
          hit('freeze');a(!shell.clock.running,'pause');hit('freeze');a(shell.clock.running,'resume');
          hit('next');draw();buttons().at(-1).click();
          a(d.state.mark===2,'mark');hit('next');hit('next');draw();
          for(const j of [0,1,2,4])pins()[j].click();
          a(d.state.a.join()==='0,1,2','fourth blocked');
          pins()[1].click();pins()[1].click();
          a(d.state.a.length===3,'undo');shell.jump(55);draw();
          const rects=pins().map(b=>b.getBoundingClientRect());
          a(rects.every(r=>r.left>=0&&r.right<=innerWidth&&r.bottom<$('caption').getBoundingClientRect().top),'desktop markers overlap');
          hit('next');shell.jump(86);draw();
          a(d.time===86&&shell.story.pair(KNOBS)[0].flight.path.length===901,'bird');
          buttons()[1].click();a(shell.state.shot==='bird','flight camera');
          hit('next');a(d.time===110,'ride 2');hit('next');draw();
          pins()[3].click();a(!d.state.b.length,'swap rejected');pins()[2].click();pins()[3].click();
          a(d.state.b.length===3,'swap ready');hit('next');hit('next');hit('next');draw();
          a(d.time===180&&$('report').querySelectorAll('[data-eid]').length>0,'debrief');
          a($('report').querySelector('td')&&$('report').innerText.includes('绕路'),'both metrics');
          const sampleControls=shell.pack();hit('review');a(d.tick===0&&d.until===21600,'review');d.forward(21600);
          a(JSON.stringify(sampleControls)===JSON.stringify(shell.pack()),'replay mismatch');
          hit('audit');a(shell.state.mode==='scene','editor');
          hit('step');shell.seek(36);hit('step');a(d.tick===38,'step');
          $('rate').value='.5';event('rate','change');a(shell.clock.rate===.5,'rate');
          const initial={...KNOBS},tested=[];
          for(const key in initial){
            const el=$('knob-'+key),change=initial[key]===+el.min?+el.max:+el.min;
            el.value=change;event(el.id,'input');
            const hash=JSON.parse(decodeURIComponent(location.hash.slice(3)));
            a(KNOBS[key]===change&&hash.knobs[key]===change&&+$('value-'+key).value===change,key+' to state');
            KNOBS[key]=initial[key];a(+el.value===initial[key],key+' to panel');tested.push(key)
          }
          a(tested.length>10,'knobs');
          const station=shell.pack();
          try{shell.install({...sample,game:'wrong'});throw Error('bad replay accepted')}catch(e){a(e.message!=='bad replay accepted','validation')}
          a(JSON.stringify(station)===JSON.stringify(shell.pack()),'non-atomic import');
          for(const id of ['fog','light','xray']){
            const old=shell.state[id];hit(id);a(old!==shell.state[id],id);hit(id)
          }
          hit('plane');a(shell.state.plane,'plane');hit('sphere');a(!shell.state.plane,'sphere');
          hit('dragCenter');a($('dragCenter').getAttribute('aria-pressed')==='true','drag');hit('dragCenter');
          $('search').value='白环滚筒';event('search','input');
          const o=$('tree').querySelector('.node');a(o,'hierarchy');o.querySelector('.name').click();a(!$('selection').hidden,'select');
          $('tree').querySelector('.eye').click();a($('tree').querySelector('.dim'),'eye');$('tree').querySelector('.eye').click();
          $('search').value='';event('search','input');
          shell.install(sample);shell.seek(95*120);hit('saveSnap');
          const kn=KNOBS.rain;KNOBS.rain=0;$('snaps').lastChild.click();a(KNOBS.rain===kn&&d.time===95,'snapshot');
          $('quality').value='low';event('quality','change');
          shell.editor(false);shell.state.shot='auto';shell.play(false);
          return {tested,events:sampleControls.events,desktopBottom:Math.max(...rects.map(r=>r.bottom))}
        },example);
        console.log('控制与复演',report.inputs);
        await p.setViewportSize({width:390,height:844});
        report.mobile=await p.evaluate(()=>{
          shell.seek(59*120);shell.render();
          const labels=Array.from(document.querySelectorAll('#pins button'),b=>b.getBoundingClientRect());
          const top=document.querySelector('#caption').getBoundingClientRect().top;
          return {fit:labels.every(b=>b.left>=0&&b.right<=innerWidth&&b.bottom<top),bottom:Math.max(...labels.map(r=>r.bottom)),top}
        });
        await screenshot(p,kind+'-mobile',390,844);
        assert.equal(report.mobile.fit,true);
        await p.setViewportSize({width:708,height:430});
        report.channels=[];
        for(const c of ['albedo','normal','roughness','ao','wire','pbr']){
          const stats=await p.evaluate(c=>{
            const el=document.getElementById('channel');
            shell.mode(c==='pbr'?'dissolve':'game');shell.seek(94*120);
            el.value=c;el.dispatchEvent(new Event('change'));shell.render();
            return {...shell.metrics,channel:shell.state.channel}
          },c);
          assert.ok(stats.calls>0&&stats.tri>=0&&stats.channel===c);
          report.channels.push(stats)
        }
        await screenshot(p,kind+'-scan',708,430);
        await p.evaluate(()=>{
          shell.mode('game');shell.seek(21600);shell.render();
          document.querySelector('[data-view="1"]').click();
          document.querySelector('#report .nb-link').click()
        });
        await p.waitForTimeout(200);
        assert.ok(await p.locator('details.nb-log').evaluate(n=>n.open));
      }finally{
        await record(kind+'.json',report);
        console.log(JSON.stringify(report).slice(0,1700))
      }
    }
    if(!args.has('--quick')){
      await p.evaluate(()=>{shell.state.quality='high';shell.editor(false)});
      await capture(p);await record('stills-check.json',{errors:report.errors,warnings:report.warnings})
    }
    assert.deepEqual(report.errors,[]);console.log('完成',kind);
  }finally{await browser?.close();server.close()}
}
