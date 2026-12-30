import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

async function download(page,id){
  const [d]=await Promise.all([page.waitForEvent('download'),page.evaluate(id=>document.getElementById(id).click(),id)]);
  return JSON.parse(await readFile(await d.path(),'utf8'));
}
async function drop(page,text,reject){
  const before=await page.evaluate(()=>({n:document.querySelectorAll('#messages .warn').length,p:shell.getPreset()}));
  await page.evaluate(text=>{
    const d=new DataTransfer();
    d.items.add(new File([text],'preset.json',{type:'application/json'}));
    window.dispatchEvent(new DragEvent('drop',{dataTransfer:d,bubbles:true,cancelable:true}))
  },text);
  if(reject){
    await page.waitForFunction(n=>document.querySelectorAll('#messages .warn').length>n,before.n);
    assert.deepEqual(await page.evaluate(()=>shell.getPreset()),before.p)
  }else{
    await page.waitForFunction(()=>document.querySelector('#toast').textContent.includes('已恢复'));
    assert.deepEqual(await page.evaluate(()=>shell.getPreset()),JSON.parse(text))
  }
}

export async function controls(page){
  const measured=await page.evaluate(async()=>{
    const $=s=>document.querySelector(s),click=s=>$(s).click();
    const test=(v,label)=>{if(!v)throw Error(label)};
    const set=(selector,v,name='change')=>{const e=$(selector);e.value=v;e.dispatchEvent(new Event(name,{bubbles:true}))};
    const {scene,tape,clock}=shell,view=scene.view;
    click('#pause');test(!clock.running,'暂停');
    const s=JSON.stringify(tape.s),before=view.snapshot();
    click('[data-mode=scene]');test(shell.state.mode==='scene','场景');
    for(const el of document.querySelectorAll('#orientation g')){
      el.dispatchEvent(new MouseEvent('click'));view.update(performance.now()+460);
      test(view.snapshot().ortho,'轴向投影')
    }
    test(view.snapshot().pos[2]>.2&&JSON.stringify(before)!==JSON.stringify(view.snapshot()),'旋转视角');
    click('#projection');test(!view.snapshot().ortho,'透视恢复');click('#resetCamera');
    test(s===JSON.stringify(tape.s),'暂停期间物态漂移');
    const first=tape.s.tick;click('#step');const delta=tape.s.tick-first;test(tape.s.tick===first+2&&!clock.running,'单步');
    for(const r of ['.1','.5','1']){set('#rate',r);test(clock.rate===Number(r),'倍率')}
    click('#play');test(clock.running,'播放');click('#pause');
    click('#dockToggle');click('#dockToggle');
    click('#hide');test(document.body.classList.contains('clean'),'隐藏界面');
    document.querySelector('#viewport').dispatchEvent(new KeyboardEvent('keydown',{key:'h',bubbles:true}));
    test(!document.body.classList.contains('clean'),'H 恢复界面');
    for(const name of ['fog','light','xray']){
      const b=shell.state[name];click('#'+name);test(shell.state[name]!==b,name);click('#'+name)
    }
    const knobs=[];
    for(const [key,d] of Object.entries(window.KNOBS)){
      set('#knob-'+key,d.max,'input');
      const link=JSON.parse(decodeURIComponent(location.hash.slice(3)));
      test(link.knobs[key]===d.max&&tape.values[key]===d.max&&+$('#value-'+key).value===d.max,key+' 滑块');
      set('#value-'+key,d.default);test(tape.values[key]===d.default&&+$('#knob-'+key).value===d.default,key+' 数值');
      knobs.push(key)
    }
    click('#sphere');test(!shell.state.plane,'球形');click('#plane');test(shell.state.plane,'平面');click('#sphere');
    click('#dragCenter');test($('#dragCenter').getAttribute('aria-pressed')==='true','拖动');click('#dragCenter');
    set('#search','Head','input');click('[data-node=Head] .name');test(!$('#selection').hidden,'节点选择');
    set('#search','','input');
    for(const key of ['r','e','q','w','f'])click('[data-key='+key+']');
    test(view.snapshot().target[0]>.1,'聚焦槌头');click('#resetCamera');
    const head=scene.model.root.getObjectByName('Head'),old=head.position.x;
    set('.vec input',old+.01);test(head.position.x===old+.01,'检视器位移');
    $('#selection>button:last-child').click();test(head.position.x===old,'恢复变换');
    click('[data-node=Mallet] .eye');
    test(!scene.model.mallet.visible&&$('#selection').hidden&&!$('.node.active'),'隐藏父级时解除选中');
    click('[data-node=Mallet] .eye');test(scene.model.mallet.visible,'恢复父级');
    click('[data-node=Bell] .name');set('#knob-mat-roughness',.41,'input');
    test(tape.values.roughness===.41&&scene.channels.original(scene.model.bell).roughness===.41,'材质回写');
    click('.nodeTitle button');
    set('#recipe','quiet');test(tape.values.angle===2,'轻摆');
    set('#recipe','cut');test(shell.state.mode==='dissolve','剖面');
    set('#recipe','clean');test(tape.values.angle===8&&!tape.values.damping,'无阻尼');
    click('[data-pane=console]');for(const el of document.querySelectorAll('[data-level]'))el.click();
    click('[data-level=all]');click('#clear');test(!$('#messages').children.length,'日志清除');
    click('[data-pane=timeline]');click('#strike');test(clock.running,'释放');click('#pause');
    for(let i=0;i<34;i++)shell.step();
    test(tape.s.last?.tick===34,'击钟步号');
    click('#saveSnap');const snap=JSON.stringify(tape.s);click('#step');click('#snaps button');
    test(JSON.stringify(tape.s)===snap&&!clock.running,'恢复快照');
    click('#rewind');test(!tape.s.tick&&clock.running,'回到起点');
    for(let i=0;i<34;i++)shell.step();
    test(JSON.stringify(tape.s)===snap&&!clock.running,'同一次击钟');
    click('[data-pane=profiler]');const sizes=[];
    for(const q of ['low','medium','high']){
      set('#quality',q);const metrics=shell.render();test(metrics.calls>0&&metrics.tri>0,'统计读数');
      sizes.push([scene.canvas.width,scene.canvas.height])
    }
    test(sizes[0][0]<sizes[1][0]&&sizes[1][0]<sizes[2][0],'画质没有改变缓冲区');
    test($('#wave').width>0&&$('#measure').textContent.includes('碰撞步'),'分析器');
    click('#fold');test($('#profiler').hidden,'收起抽屉');
    set('#quality','low');
    shell.setCaptions(true,true);
    test($('#soundCaptions').checked&&!$('#soundCaption').hidden&&$('#soundCaption').textContent.includes('声音字幕'),'声音字幕开关');
    const deep=shell.getDeepLink({stage:'cut',mode:'dissolve',xray:true,clean:true,captions:true});
    const du=new URL(deep);
    test(du.searchParams.get('stage')==='cut'&&du.searchParams.get('mode')==='dissolve'&&du.searchParams.get('xray')==='1'&&du.searchParams.get('captions')==='1'&&du.hash.startsWith('#p='),'教学深链接');
    shell.render();
    const beforeBuf=[scene.canvas.width,scene.canvas.height];
    const still=shell.captureStill({width:640,height:360,download:false});
    test(still.width===640&&still.height===360&&still.dataUrl.startsWith('data:image/png;base64,')&&scene.canvas.width===beforeBuf[0]&&scene.canvas.height===beforeBuf[1],'4K/定尺留影与视口复原');
    shell.setCaptions(false);
    return {knobs,sizes,stepDelta:delta,first:tape.s.last,explainer:$('#explain').href,deepLink:deep,stillBytes:still.dataUrl.length}
  });
  await page.context().grantPermissions(['clipboard-read','clipboard-write']);
  await page.evaluate(()=>document.getElementById('copy').click());
  await page.waitForFunction(()=>document.getElementById('toast').textContent.includes('已复制'));
  assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),page.url());
  const preset=await download(page,'export'), replay=await download(page,'saveReplay');
  assert.deepEqual(preset,await page.evaluate(()=>shell.getPreset()));
  assert.deepEqual(replay,await page.evaluate(()=>shell.exportReplay()));
  await drop(page,'{',true);
  await drop(page,JSON.stringify({...preset,version:9}),true);
  const broken=structuredClone(preset);broken.knobs.angle=18;
  await drop(page,JSON.stringify(broken),true);
  await page.evaluate(()=>shell.applyInput({type:'knob',key:'angle',value:2}));
  await drop(page,JSON.stringify(preset),false);
  const [picker]=await Promise.all([page.waitForEvent('filechooser'),page.evaluate(()=>document.getElementById('import').click())]);
  await picker.setFiles({name:'valid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(preset))});
  await page.waitForFunction(()=>document.getElementById('toast').textContent.includes('valid.json'));
  await page.locator('#audio').evaluate(el=>el.click());
  await page.waitForFunction(()=>shell.scene.audio.enabled);
  measured.audio=await page.evaluate(r=>{
    const {scene,tape}=shell,a=scene.audio;
    for(const b of document.querySelectorAll('#sounds button'))b.click();
    const sample={beds:a.beds.size,oscillators:a.voices.size,context:a.ctx.state};
    for(const b of [...document.querySelectorAll('#sounds button')].slice(-3))b.click();
    const sent=a.sent;shell.loadReplay(r);while(tape.s.tick<r.timeline.end)shell.step();
    return {...sample,hitEvents:a.sent-sent,tick:tape.s.last?.tick}
  },replay);
  assert.equal(measured.audio.hitEvents,1);assert.equal(measured.audio.tick,34);
  assert.equal(measured.audio.beds,3);assert(measured.audio.oscillators>0);
  await page.evaluate(()=>document.querySelector('#audio').click());
  return measured
}

export async function layout(page){
  const results=[];
  for(const [width,height] of [[1440,700],[390,844],[1280,720]]){
    await page.setViewportSize({width,height});
    await page.waitForTimeout(60);
    const data=await page.evaluate(()=>{
      document.body.classList.toggle('nodock',innerWidth<=810);
      const box=s=>document.querySelector(s).getBoundingClientRect(),t=box('.transport'),n=box('nav'),vp=box('#viewport');
      const overlap=t.left<n.right&&t.right>n.left&&t.top<n.bottom&&t.bottom>n.top;
      const {canvas}=shell.scene;
      const aspectDiff=Math.abs((canvas.width/Math.max(1,canvas.height))-(vp.width/Math.max(1,vp.height)));
      document.querySelector('#viewport').focus();
      return {width:innerWidth,height:innerHeight,overlap,overflow:document.documentElement.scrollWidth>innerWidth,
        keyboard:document.activeElement.id==='viewport',viewHeight:vp.height,canvas:[canvas.width,canvas.height],aspectDiff}
    });
    assert(!data.overlap&&!data.overflow&&data.keyboard&&data.viewHeight>180&&data.aspectDiff<0.06,JSON.stringify(data));
    await page.keyboard.press('h');assert(await page.locator('body.clean').count());
    await page.keyboard.press('Escape');assert(!await page.locator('body.clean').count());
    results.push(data)
  }
  return results
}

export async function remounts(page,count){
  const trace=[];
  for(let i=0;i<count;i++){
    const entry=await page.evaluate(async()=>{
      const old=window.shell;
      await window.remount();shell.suspend(true);
      const start=shell.tape.s.tick;document.getElementById('step').click();
      const {audio,canvas,scene}=old.scene;
      return {aborted:old.controller.signal.aborted,removed:!canvas.isConnected,roots:scene.children.length,
        audio:audio.ctx?.state||'unused',voices:audio.voices.size,beds:audio.beds.size,active:old.ready,
        delta:shell.tape.s.tick-start,canvases:document.querySelectorAll('#stage canvas').length,
        captions:document.querySelectorAll('#soundCaption').length,cleanBars:document.querySelectorAll('#cleanBar').length,
        resources:{...shell.scene.device.renderer.info.memory}}
    });
    assert(entry.aborted&&entry.removed&&!entry.roots&&!entry.active&&!entry.voices&&!entry.beds&&['closed','unused'].includes(entry.audio));
    assert.equal(entry.delta,2);assert.equal(entry.canvases,1);assert.equal(entry.captions,1);assert.equal(entry.cleanBars,1);
    trace.push(entry);console.log('卸载与挂载',i+1,'/',count)
  }
  return trace
}

