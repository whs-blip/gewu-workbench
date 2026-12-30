import {$,all,button,icon,press,toast} from '../../../shared/ui.js';
import {H,program,defaults,trialStep} from './timeline.js';
import {RiverAudio} from './audio.js';
import {survey} from './lesson-survey.js';
const put=(id,v)=>{const el=$(id);if(el.textContent!==v)el.textContent=v};
const fmt=(n,d=3)=>Number.isFinite(n)?n.toFixed(d):'待测';
const versions=['','低速层流 · 看船身与礁石的轮廓','涡街 · 看礁后交替的尾迹','快照 · 继续调整后可用 v4 检验回退','已停机 · 在控制台定位第一处错误','定稿 · 选 v3 存档，选 v4 练习回退'];
function identical(a,b){
  if(a===b)return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object')return false;
  if(ArrayBuffer.isView(a)){
    if(a.constructor!==b.constructor||a.byteLength!==b.byteLength)return false;
    const x=new Uint8Array(a.buffer,a.byteOffset,a.byteLength),y=new Uint8Array(b.buffer,b.byteOffset,b.byteLength);
    return x.every((v,i)=>v===y[i])
  }
  const keys=Object.keys(a);
  return keys.length===Object.keys(b).length&&keys.every(k=>identical(a[k],b[k]))
}
function graph(c,line,beats){
  const ctx=c.getContext('2d'),w=c.width,h=c.height;
  if(!w||!h)return;
  const end=line.s.tick,rows=line.samples,peak=Math.max(1,...rows.map(row=>row[2]));
  const x=n=>w*(1-(end-n)/720);
  const speed=Math.max(.001,...rows.map(row=>Math.abs(row[1]))),zero=h*.31;
  ctx.clearRect(0,0,w,h);
  ctx.fillStyle='#35404a';for(let i=0;i<7;i++)ctx.fillRect(w*i/6,0,1,h);
  ctx.fillRect(0,h*.62,w,1);ctx.fillRect(0,h*.84,w,1);
  ctx.fillStyle='#516673';ctx.fillRect(0,zero,w,1);
  ctx.lineWidth=Math.max(1.5,devicePixelRatio);
  ctx.beginPath();
  for(const [n,v] of rows)ctx.lineTo(x(n),zero-h*.265*v/speed);
  ctx.strokeStyle='#7fd8c6';ctx.stroke();ctx.fillStyle='#ffcf88';
  for(const n of line.f.crossings){
    ctx.beginPath();ctx.arc(x(n),zero,3*devicePixelRatio,0,Math.PI*2);ctx.fill()
  }
  ctx.beginPath();
  for(const [n,,value] of rows)ctx.lineTo(x(n),h*(.825-.18*value/peak));
  ctx.strokeStyle='#91c7ff';ctx.stroke();ctx.fillStyle='#d79e63';
  for(const [n,steps] of beats){
    const dh=steps*h*.025;ctx.fillRect(x(n),h-dh,Math.max(1,w/720),dh)
  }
}

function scheduling(defs,signal){
  const button=$('compare'),back=$('curves'),lab=$('clockLab');
  function show(on){
    $('wave').hidden=on;button.hidden=on;lab.hidden=back.hidden=!on
  }
  let job=null;
  function compare(){
    show(true);
    if(job)return job;
    $('rates').replaceChildren();
    put('rateSummary','准备定稿参数，分别初始化三份独立流场。');
    const worker=new Worker(new URL('./lesson-clock.js',import.meta.url),{type:'module'});
    job=new Promise((resolve,reject)=>{
      const stop=()=>{worker.terminate();resolve(null)};
      signal.addEventListener('abort',stop,{once:true});
      worker.onmessage=({data})=>{
        const {start,rows,done}=data;
        const tr=document.createElement('tr'),r=rows.at(-1);
        for(const text of [r.hz+' Hz',r.frames,r.steps,fmt(r.f,5),fmt(r.snow),r.mismatch,fmt(r.wrong)]){
          const cell=document.createElement('td');cell.textContent=text;tr.append(cell)
        }
        $('rates').append(tr);
        if(!done){put('rateSummary','从第 '+start+' 步起算，已完成 '+rows.length+' / 3');return}
        put('rateSummary','自第 '+start+' 步起，分别对照 30 Hz 的 '+r.values.toLocaleString()+' 个流场分量。末列故意按每帧 1/60 秒累加。');
        resolve(rows);
        signal.removeEventListener('abort',stop)
      };
      worker.onerror=e=>{signal.removeEventListener('abort',stop);reject(new Error(e.message))};
      worker.postMessage(defs)
    }).finally(()=>{worker.terminate();job=null});
    return job
  }
  button.addEventListener('click',()=>compare().catch(e=>put('rateSummary','复算未完成 · '+e.message)),{signal});
  back.addEventListener('click',()=>show(false),{signal});
  return compare
}
function bindAudio(engine,signal){
  const audio=new RiverAudio(engine.scene.audio,signal,engine.scene.model.src);
  const enable=async on=>{
    await engine.scene.audio.enable(on);
    if(signal.aborted)return;
    press($('audio'),on);icon($('audio'),on?'sound':'muted');
    toast(on?'寒江声场已开 · 播放时可听':'已静音')
  };
  $('audio').addEventListener('click',e=>{
    e.stopImmediatePropagation();enable(!audio.enabled).catch(err=>toast(err.message))
  },{signal,capture:true});
  const box=$('sounds');box.replaceChildren();
  for(const [i,name] of ['寒风','水拍','涡鸣','雪落'].entries()){
    const b=button(name,()=>{
      if(!audio.enabled)enable(true).catch(err=>toast(err.message));
      else audio.setLayer(i,!audio.on[i]);
      press(b,audio.on[i])
    });
    press(b,audio.on[i]);box.append(b)
  }
  return audio
}
export function lesson(engine,defs){
  const {controller:{signal},tape:line,scene,clock}=engine;
  const audio=bindAudio(engine,signal),drawSurvey=survey($('survey'),engine),compare=scheduling(defs,signal);
  const bind=(id,fn)=>$(id).addEventListener('click',fn,{signal});
  let safe=null,fault=null,beats=[],lastTick=line.s.tick,lastFall=line.s.fall,lastStep=null;
  let cap=60,raf=0,next=0,stopped=true;
  const selectPane=name=>{
    if($(name).hidden)document.querySelector('[data-pane="'+name+'"]').click()
  };
  function setRate(hz){
    if(![30,60,120].includes(hz))throw new RangeError('仅限 30 / 60 / 120 Hz');
    cap=hz;next=0;$('cap').value=String(hz);engine.stats.frames.length=0
  }
  $('cap').onchange=e=>setRate(+e.target.value);
  // H is the shell's in-window clean view. Only the explicit full-screen
  // control requests browser full screen, and only on a trusted click.
  if(document.fullscreenEnabled){
    $('hide').title='全屏观画 · H 隐藏或恢复界面';
    bind('hide',async e=>{
      if(!e.isTrusted||document.fullscreenElement)return;
      try{await document.documentElement.requestFullscreen()}
      catch{engine.log('info','浏览器没有进入全屏，已改用窗口内观画。')}
    });
    document.addEventListener('fullscreenchange',()=>{
      if(!document.fullscreenElement)document.body.classList.remove('clean')
    },{signal})
  }
  // Game, dissolve and X-ray are separate display states. A camera button
  // changes only the viewpoint, so it keeps an active field survey.
  for(const b of all('[data-mode]')){
    b.addEventListener('click',()=>{engine.state.xray=false},{signal,capture:true})
  }
  $('xray').addEventListener('click',()=>{
    if(engine.state.mode==='dissolve')engine.applyInput({type:'mode',value:'scene'})
  },{signal,capture:true});
  window.addEventListener('keydown',e=>{
    if(e.key.toLowerCase()!=='x'||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.target.matches('input,select,textarea,[contenteditable]')||e.target===document.body||$('viewport').contains(e.target))return;
    $('xray').click()
  },{signal});
  const snapshot=engine.snapshot,restore=engine.restore;
  engine.snapshot=()=>({...snapshot(),lesson:{state:line.dump(),beats:beats.map(row=>row.slice()),cap,lastStep}});
  engine.restore=record=>{
    audio.quiet();
    line.resumeAt=record.lesson?.state;
    try{restore(record)}finally{line.resumeAt=null}
    beats=record.lesson?.beats.map(row=>row.slice())??[];
    setRate(record.lesson?.cap??60);lastTick=line.s.tick;lastFall=line.s.fall;lastStep=record.lesson?.lastStep??null
  };
  engine.profiler=c=>{
    if(!$('clockLab').hidden){put('measure','定稿 v5　·　模拟 2 秒　·　固定子步 1/120 秒');return}
    graph(c,line,beats);
    put('measure','6 s　青线 P 横速 '+fmt(line.f.signal)+' m/s　金点 上穿 '+line.f.crossings.filter(t=>t>=line.s.tick-720).length+' 次　蓝线 |ω| 峰值 '+fmt(line.f.peak,2)+' s⁻¹　金柱 每帧 '+(beats.at(-1)?.[1]??'—')+' 步')
  };
  const paint=engine.stats.paint.bind(engine.stats);
  engine.stats.paint=(now,interval,stat,tape,plot)=>{
    const {f,s,values:k}=line,delta=s.tick-lastTick;
    if(delta>0&&delta<=6){
      beats.push([s.tick,delta]);
      while(beats.length&&beats[0][0]<=s.tick-720)beats.shift();
      lastStep={steps:delta,mm:(s.fall-lastFall)*1000}
    }else if(delta!==0){
      beats=[];lastStep=null;audio.quiet()
    }
    lastTick=s.tick;lastFall=s.fall;
    paint(now,interval,stat,tape,plot);
    drawSurvey();
    const v=fault?4:s.version;
    put('hitCount','Re '+fmt(f.re,1)+'　St '+fmt(f.st,4));
    put('re',fmt(f.re,1));put('frequency',fmt(f.frequency,4));put('st',fmt(f.st,4));
    put('labPhase','θ '+fmt(s.angle*180/Math.PI,2)+'°　雪程 '+fmt(s.fall,3)+' m');
    put('labTick','STEP '+s.tick+'　·　'+fmt(s.tick*H)+' s');
    put('beatLabel','h '+fmt(H*1000,2)+' ms  ·  CFL '+fmt(f.cfl));
    put('substep',lastStep?'上次推进 '+lastStep.steps+' 步　Δy '+fmt(lastStep.mm,2)+' mm':'暂停后单步　检查两次积分');
    put('versionNote',versions[v]);
    for(const el of all('[data-v]'))press(el,+el.dataset.v===v);
    document.body.classList.toggle('study',engine.state.xray);
    document.body.classList.toggle('scan',engine.state.mode==='dissolve');
    audio.update({...k,tick:s.tick,frequency:f.frequency,running:clock.running&&!fault&&!document.hidden&&scene.model.root.visible})
  };
  function lock(on){
    document.body.classList.toggle('fault',on);$('alertStrip').hidden=!on;
    for(const el of all('header,aside,.viewbar,.actions,#tools,#orientation,#drawer .tabs'))el.inert=on;
    for(const el of all('[data-v],#step,#play,#strike,#reset,#warm,#cap,#rewind,#seek'))el.disabled=on;
    if(on){document.body.classList.remove('clean');if(innerWidth<=810)document.body.classList.add('nodock')}
  }
  function store(){
    line.edition(3);safe=engine.snapshot();
    engine.log('info','v3 安全快照 · 第 '+line.s.tick+' 步 · 两个水线域与镜头已存')
  }
  function inject(){
    if(!safe||line.s.version!==3)store();
    try{line.step(trialStep)}
    catch(err){
      if(!(err instanceof RangeError))throw err;
      fault=err;line.s.version=4;audio.quiet();
      selectPane('console');document.querySelector('[data-level=all]').click();lock(true);
      const entry=err.name+'　'+err.message;
      put('firstError',entry);engine.log('error',entry);
      const frame=String(err.stack).split('\n').find(l=>l.includes('checkStep'))||'';
      const site=frame.match(/timeline\.js[^:]*:(\d+):(\d+)/);
      put('site','checkStep(flow, h) ← Timeline.step(h)　·　src/timeline.js'+(site?' 第 '+site[1]+' 行，第 '+site[2]+' 列':''));
      const fo=line.f.viscosity*trialStep/(line.f.dx**2);
      put('diagnosis','误用 '+trialStep+' 秒使中心权重 1 − 4Fo = '+fmt(1-4*fo)+'。已在写入前停机。回退至第 '+safe.tick+' 步后，按 1/120 秒推进。');
      $('traceSource').hidden=true;put('locate','定位首行病灶');$('console').scrollTop=0
    }
  }
  function rollback(){
    if(!safe||!fault)return false;
    engine.restore(safe);
    if(!identical(line.dump(),safe.lesson.state))throw new Error('恢复内容不符，保持停机');
    fault=null;lock(false);engine.render();
    engine.log('info','回退至 v3　·　第 '+line.s.tick+' 步。两处流场缓冲逐字节相同，灯摆、雪程与采样史一致。');
    toast('已回退，第 '+line.s.tick+' 步');return true
  }
  function select(v){
    if(fault||![1,2,3,4,5].includes(v))return false;
    engine.applyInput({type:'pause'});audio.quiet();
    if(v===3)store();
    else if(v===4)inject();
    else{
      const recipe=v===1?'calm':v===2?'wake':'baseline';
      engine.loadPreset(program.preset(defs,{...defaults(defs),...program.recipes[recipe]}));
      line.edition(v);$('recipe').value=recipe;
      if(v!==1)line.seek(1920);
      beats=[];lastStep=null;lastTick=line.s.tick;lastFall=line.s.fall;
      engine.state.xray=false;engine.applyInput({type:'mode',value:'game'});
      engine.log('info','v'+v+' · '+versions[v])
    }
    engine.render();return true
  }
  for(const el of all('[data-cam]'))el.onclick=()=>{
    const id=el.dataset.cam;
    engine.applyInput({type:'mode',value:id==='river'?'game':'scene'});
    scene.model.fx.lens.align(id);
    if(innerWidth<=810)document.body.classList.add('nodock');
    engine.render()
  };
  for(const el of all('[data-v]'))el.onclick=()=>select(+el.dataset.v);
  bind('warm',()=>select(5));bind('back',rollback);
  bind('locate',()=>{
    const out=$('traceSource');out.hidden=!out.hidden;put('locate',out.hidden?'定位首行病灶':'收起定位')
  });
  bind('observe',()=>{selectPane('profiler');if(innerWidth<=810)document.body.classList.add('nodock');engine.render()});
  // Reject shortcuts and imports before any shell listener mutates a faulted scene.
  const block=e=>{if(fault){e.preventDefault();e.stopImmediatePropagation()}};
  for(const type of ['keydown','drop','hashchange'])window.addEventListener(type,block,{capture:true,signal});
  const input=engine.applyInput;
  engine.applyInput=e=>{if(!fault)return input(e)};
  function frame(now){
    if(stopped||signal.aborted)return;
    if(!fault&&now>=next-.5){
      const ms=1000/cap;
      next+=ms;if(next<=now)next=now+ms;
      clock.frame(performance.now(),engine.step);engine.render(now,clock.raw)
    }
    raf=requestAnimationFrame(frame)
  }
  engine.suspend=on=>{
    cancelAnimationFrame(raf);stopped=on;clock.last=null;next=0;
    if(on)audio.quiet();else raf=requestAnimationFrame(frame)
  };
  engine.stop=()=>engine.suspend(true);
  const sheet=$('survey');
  signal.addEventListener('abort',()=>{
    safe=null;beats=[];line.cache.clear();sheet.width=sheet.height=1
  },{once:true});
  engine.lesson={select,rollback,compare,get fault(){return fault},get rate(){return cap},setRate,audio}
}
