import {$,all,button,element,toast,icon,press,save} from './ui.js';
import {logger} from './console.js';
import {profiler} from './profiler.js';
import {inspector} from './inspector.js';
import {hierarchy,visible} from './hierarchy.js';
import {mount} from './scene-adapter.js';
import {Clock,H} from './clock.js';
import {defaults,hash,parseHash,check,exact} from './preset.js';
import {timbres} from './audio-engine.js';

export class EngineShell{
  async mount({build,defs,program,kind='auto'}){
    const {Timeline,preset,validate}=program;
    const controller=this.controller=new AbortController(),signal=controller.signal;
    const listen=(n,k,f)=>n.addEventListener(k,f,{signal});
    const click=(id,f)=>listen($(id),'click',f);
    const log=this.log=logger(signal),notify=t=>{log('warn',t);toast(t)};
    const clock=this.clock=new Clock(),stats=this.stats=profiler();
    const make=knobs=>preset(defs,knobs);
    const state=this.state={mode:'game',channel:'pbr',light:true,fog:true,quality:'high',xray:false,plane:false,capture:false,captions:false};
    const tape=this.tape=new Timeline(make(defaults(defs)));
    const snaps=[],owned=[],k=()=>tape.values;
    let selected=null,dragCenter=false,pane='console',lastWall=0,started=performance.now(),playTo=null,captionTimer=null,resizeObs=null;
    const mountOwned=(parent,el)=>{if(parent&&el){parent.append(el);owned.push(el)}return el};
    for(const o of all('[data-icon]'))icon(o,o.dataset.icon);
    const scene=this.scene=await mount({host:$('stage'),build,kind,log,signal,onChange:changed,onPick:o=>{if(!dragCenter)select(o)}});
    const {model,view,channels,audio,center}=scene;
    if(signal.aborted){await scene.dispose();return}
    $('backend').value=kind;$('source').textContent=model.source;$('engine').textContent=scene.label;
    const captionEl=mountOwned($('viewport'),element('div','','captionPill'));
    captionEl.id='soundCaption';captionEl.setAttribute('role','status');captionEl.setAttribute('aria-live','polite');captionEl.hidden=true;
    function emitCaption(text){
      if(!state.captions||!text||signal.aborted)return;
      captionEl.textContent='[声] '+text;captionEl.hidden=false;
      clearTimeout(captionTimer);captionTimer=setTimeout(()=>{if(!signal.aborted)captionEl.hidden=true},3400);
    }
    this.emitCaption=emitCaption;
    audio.onCaption=text=>emitCaption(text);
    let captionInput=null,cleanCaptionBtn=null;
    function setCaptions(on,announce=false){
      state.captions=Boolean(on);
      if(captionInput)captionInput.checked=state.captions;
      if(cleanCaptionBtn)press(cleanCaptionBtn,state.captions);
      if(!state.captions){clearTimeout(captionTimer);captionEl.hidden=true}
      else if(announce)emitCaption('声音字幕已开启（静音与嘈杂展厅可见）');
    }
    this.setCaptions=setCaptions;
    const getDeepLink=(opts={})=>{
      const u=new URL(location.href);
      const recipeVal=$('recipe')?.value;
      const stage=opts.stage!==undefined?opts.stage:(recipeVal&&recipeVal!=='custom'?recipeVal:null);
      const nextMode=opts.mode??state.mode;
      const nextXray=opts.xray??state.xray;
      const nextClean=opts.clean??document.body.classList.contains('clean');
      const nextCaptions=opts.captions??state.captions;
      if(stage)u.searchParams.set('stage',stage);else u.searchParams.delete('stage');
      if(nextMode&&nextMode!=='game')u.searchParams.set('mode',nextMode);else u.searchParams.delete('mode');
      if(nextXray)u.searchParams.set('xray','1');else u.searchParams.delete('xray');
      if(nextClean)u.searchParams.set('clean','1');else u.searchParams.delete('clean');
      if(nextCaptions)u.searchParams.set('captions','1');else u.searchParams.delete('captions');
      u.hash=hash(make(k()));
      return u.href;
    };
    this.getDeepLink=getDeepLink;
    const copyDeepLink=async()=>{
      const link=getDeepLink();
      try{await navigator.clipboard.writeText(link);toast('已复制教学深链接')}catch{prompt('复制教学深链接',link)}
      log('info','教学深链接 · '+link);return link
    };
    this.copyDeepLink=copyDeepLink;
    const captureStill=(opts={})=>{
      const width=Math.max(320,Math.min(7680,Math.round(opts.width??3840)));
      const height=Math.max(180,Math.min(4320,Math.round(opts.height??2160)));
      const withPlaque=opts.withPlaque!==false,doDownload=opts.download!==false;
      const backdrop=(ctx,w,h)=>{
        const g=ctx.createRadialGradient(w*.48,h*.43,0,w*.48,h*.43,Math.max(w,h)*.72);
        g.addColorStop(0,'#375055');g.addColorStop(.56,'#18292f');g.addColorStop(1,'#10181e');
        ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
      };
      const out=scene.renderStill(state,k(),tape.s,width,height,backdrop);
      if(withPlaque){
        const ctx=out.getContext('2d'),pad=Math.round(width*.028),barH=Math.round(height*.11);
        const shade=ctx.createLinearGradient(0,height-barH*1.6,0,height);
        shade.addColorStop(0,'rgba(12,17,22,0)');shade.addColorStop(1,'rgba(12,17,22,0.72)');
        ctx.fillStyle=shade;ctx.fillRect(0,height-barH*1.6,width,barH*1.6);
        const title=(document.querySelector('.brand')?.textContent?.trim()||program.id);
        const epigraph=model.epigraph||'';
        ctx.textBaseline='bottom';ctx.fillStyle='rgba(235,214,179,0.92)';
        ctx.font=`600 ${Math.round(height*.022)}px "Noto Serif CJK SC",serif`;
        ctx.fillText(title,pad,height-pad-(epigraph?Math.round(height*.028):0));
        if(epigraph){
          ctx.fillStyle='rgba(218,224,232,0.78)';
          ctx.font=`400 ${Math.round(height*.0155)}px "Noto Serif CJK SC",serif`;
          ctx.fillText(epigraph,pad,height-pad);
        }
        const meta=`${program.id} · ${state.mode.toUpperCase()}${state.xray?' · X-RAY':''} · ${width}×${height} · ${scene.label} · STEP ${tape.s.tick}`;
        ctx.textAlign='right';ctx.fillStyle='rgba(204,214,226,0.74)';
        ctx.font=`500 ${Math.round(height*.0135)}px "SFMono-Regular",Consolas,monospace`;
        ctx.fillText(meta,width-pad,height-pad);ctx.textAlign='left';
      }
      const filename=`${program.id.toLowerCase()}-${state.mode}-${width}x${height}-step${tape.s.tick}.png`;
      const dataUrl=out.toDataURL('image/png');
      if(doDownload){
        const a=element('a');a.href=dataUrl;a.download=filename;a.click();
        toast(`已导出 ${width}×${height} 观展留影`);log('info','4K 观展留影 · '+filename)
      }
      return {width,height,filename,dataUrl}
    };
    this.captureStill=captureStill;
    const cleanBar=mountOwned($('viewport'),element('div','','cleanBar'));
    cleanBar.id='cleanBar';cleanBar.setAttribute('aria-label','纯净观展快捷操作');
    const cleanSnapBtn=button('4K 留影',()=>captureStill(),'导出 4K 观展留影 · Shift+P');icon(cleanSnapBtn,'photo');
    cleanCaptionBtn=button('声音字幕',()=>setCaptions(!state.captions,true),'切换声音字幕 · C');icon(cleanCaptionBtn,'captions');press(cleanCaptionBtn,false);
    const cleanLinkBtn=button('复制深链',()=>copyDeepLink(),'复制当前教学节点深链接');icon(cleanLinkBtn,'link');
    const cleanExitBtn=button('退出观展',()=>clean(),'退出纯净观展 · H');icon(cleanExitBtn,'full');
    cleanBar.append(cleanSnapBtn,cleanCaptionBtn,cleanLinkBtn,cleanExitBtn);
    const tree=hierarchy(scene.roots,select,toggleVisible);
    const panel=inspector(defs,{roughnessTarget:model.roughnessTarget,clear:()=>select(null),knob,change:changed,invalid:n=>notify(n+' 超出可用范围或步长不符'),undo:o=>{
      const v=scene.base[o.name];o.position.fromArray(v.p);o.quaternion.fromArray(v.q);o.scale.fromArray(v.s);
      model.resetNode?.(o,tape.s);changed(o)
    }});
    function select(o){
      if(o&&!visible(o))o=null;
      dragCenter=false;press($('dragCenter'),false);
      selected=o;tree.set(o);panel.select(o,o?channels.original(o):null);
      view.attach(o);
      if(o){$('inspector').open=true;log('info','选中 '+(o.userData.label||o.name))}
    }
    function changed(o){
      if(o===center){
        for(const dim of 'xyz'){
          const id='c'+dim,d=defs[id],x=Math.min(d.max,Math.max(d.min,+center.position[dim].toFixed(3)));
          if(x!==k()[id])tape.input(id,x)
        }
        sync();return
      }
      for(const dim of 'xyz')o.scale[dim]=Math.max(.001,o.scale[dim]);
      model.moved?.(o,tape.s);panel.refresh();
      if(!o.isLight&&o!==scene.roots[1])$('source').textContent='变换试样 · 碰撞沿用校准坐标';
    }
    function toggleVisible(o){
      o.visible=!o.visible;
      if(o===scene.roots[1]){state.light=o.visible;press($('light'),state.light)}
      if(selected&&!visible(selected))select(null);
      if(!o.visible)audio.silence()
    }
    let hashTimer,lastHash=-Infinity;
    function sync(write=true){
      clearTimeout(hashTimer);
      if(model.roughnessTarget)channels.original(model.roughnessTarget).roughness=k().roughness;
      panel.sync(k(),state.plane);audio.gain(k().volume/100);
      const url=hash(make(k()));
      if(write&&location.hash!==url){
        const commit=()=>{if(!signal.aborted){history.replaceState(null,'',url);lastHash=performance.now()}};
        if(performance.now()-lastHash<90&&document.activeElement?.type==='range')hashTimer=setTimeout(commit,110);
        else commit()
      }
      $('explain').href='./explainer.html'+url;
      for(const n of ['channel','quality'])$(n).value=state[n];
      for(const n of ['xray','fog','light'])press($(n),state[n]);
      press($('sphere'),!state.plane);press($('plane'),state.plane);
      all('[data-mode]').forEach(b=>press(b,b.dataset.mode===state.mode));
      press($('audio'),audio.enabled);icon($('audio'),audio.enabled?'sound':'muted');
      transport()
    }
    function transport(){
      press($('play'),clock.running);press($('pause'),!clock.running);$('rate').value=clock.rate===1?'1':String(clock.rate).slice(1)
    }
    function showEvent(){
      const e=tape.s.last;
      $('event').textContent=e?'#'+e.id+' · STEP '+e.tick+'\n'+e.time.toFixed(4)+' s':'';
    }
    function mode(m){
      if(m!=='dissolve'&&dragCenter)select(null);
      state.mode=m;
      if(m==='game'){select(null);view.reset()}
      if(m==='dissolve')$('cutPanel').open=true;
      sync()
    }
    function knob(id,v){
      const next={...k(),[id]:v};validate(make(next),defs);
      if(id===program.resetKey){reset(next,false)}
      else{
        tape.input(id,v);
        if(['cx','cy','cz','radius','azimuth','elevation','burn','noise'].includes(id)){
          state.mode='dissolve';if(id==='azimuth'||id==='elevation')state.plane=true
        }
      }
      $('recipe').value='custom';sync()
    }
    function run(on){clock.play(on);transport()}
    function reset(values,go){
      audio.silence();tape.reset(make(values));clock.reset();playTo=null;
      started=performance.now();showEvent();run(go);sync()
    }
    function strike(){reset(k(),true);log('info',program.release(k())+' · '+clock.rate+'×')}
    function step(){
      const {hit,changed}=tape.step();
      if(changed)sync();
      if(hit){
        lastWall=(performance.now()-started)/1000;
        const sent=model.onHit?.(hit,audio);
        const cap=model.captionForHit?model.captionForHit(hit,sent):('触碰 #' + hit.id + (sent?' · 发声':' · 静音触发') + ' · ' + hit.speed.toFixed(2) + ' m/s');
        if(!sent||model.captionForHit)emitCaption(cap);
        log('info','#'+hit.id+' · 接触步 '+hit.tick+' · 模拟 '+hit.time.toFixed(5)+' s · 本次播放经过 '+lastWall.toFixed(3)+' s · '+hit.speed.toFixed(4)+' m/s · '+(sent?'发声':'静默'));
        showEvent()
      }
      if(playTo!==null&&tape.s.tick>=playTo){playTo=null;run(false);sync()}
    }
    function seek(tick){
      check(Number.isInteger(tick)&&tick>=0&&tick<=tape.tape.end,'无效的回放步号');
      audio.silence();clock.reset();run(false);playTo=null;tape.seek(tick);showEvent();sync()
    }
    function replay(){
      const end=tape.tape.end;seek(0);started=performance.now();playTo=end||null;run(end>0)
    }
    function applyInput(event){
      switch(event.type){
        case 'knob':knob(event.key,event.value);break;
        case 'play':run(true);break;
        case 'pause':run(false);break;
        case 'step':playTo=null;clock.single(step);transport();break;
        case 'strike':strike();break;
        case 'seek':seek(event.tick);break;
        case 'mode':check(['scene','game','dissolve'].includes(event.value),'未知视口');mode(event.value);break;
        default:throw Error('未知输入')
      }
    }
    this.applyInput=applyInput;this.step=step;
    this.snapshot=()=>structuredClone({state,rate:clock.rate,cam:view.snapshot(),scene:scene.transforms(),pose:model.snapshot(),physical:tape.s,timeline:tape.tape,tick:tape.s.tick,acc:clock.acc});
    this.restore=snap=>{
      select(null);Object.assign(state,snap.state);clock.rate=snap.rate;
      scene.apply(snap.scene);model.restore(snap.pose);view.restore(snap.cam);
      tape.load(snap.timeline,defs);seek(snap.tick);clock.acc=snap.acc;tree.show();sync()
    };
    function snapshot(){
      const s=this.snapshot();snaps.push(s);
      const b=button('v'+snaps.length+'  ·  '+(s.tick*H).toFixed(3)+' s',()=>{this.restore(s);log('info','恢复 '+b.textContent)});
      $('snaps').prepend(b)
    }
    this.exportReplay=()=>({version:1,caseId:program.id,camera:view.snapshot(),rate:clock.rate,timeline:structuredClone(tape.tape)});
    this.loadReplay=r=>{
      exact(r,['version','caseId','camera','rate','timeline']);check(r.version===1&&r.caseId===program.id&&[.1,.5,1].includes(r.rate),'无效回放版本或倍率');
      exact(r.camera,['pos','target','ortho','zoom']);
      for(const a of [r.camera.pos,r.camera.target])check(Array.isArray(a)&&a.length===3&&a.every(x=>Number.isFinite(x)&&Math.abs(x)<200),'镜头坐标错误');
      check(typeof r.camera.ortho==='boolean'&&Number.isFinite(r.camera.zoom)&&r.camera.zoom>=.1&&r.camera.zoom<=12,'无效镜头');
      tape.load(r.timeline,defs);clock.rate=r.rate;view.restore(r.camera);replay()
    };
    this.loadPreset=p=>{const v=validate(p,defs);reset(v,false);$('recipe').value='custom'};
    this.getPreset=()=>make(k());
    async function readFile(f){
      if(!f)return;
      try{
        check(f.size<=16*1024*1024,'文件超出 16 MiB');const p=JSON.parse(await f.text());
        if(p?.timeline)this.loadReplay(p);else this.loadPreset(p);
        toast('已恢复 '+f.name);log('info','载入 '+f.name)
      }catch(e){notify('导入已拒绝 · '+e.message)}
    }
    $('file').onchange=e=>{readFile.call(this,e.target.files[0]);e.target.value=''};
    listen(window,'dragover',e=>{e.preventDefault();document.body.classList.add('drag')});
    listen(window,'dragleave',()=>document.body.classList.remove('drag'));
    listen(window,'drop',e=>{e.preventDefault();document.body.classList.remove('drag');readFile.call(this,e.dataTransfer.files[0])});
    for(const n of ['play','pause','step','strike'])click(n,()=>applyInput({type:n}));
    click('reset',()=>{reset(k(),false);scene.apply(scene.base);model.restore(0);select(null);tree.show();state.light=true;$('source').textContent=model.source;sync()});
    click('resetCamera',view.reset);
    $('rate').onchange=e=>{clock.rate=+e.target.value;log('info','播放速率 '+clock.rate+'×')};
    all('[data-mode]').forEach(b=>b.onclick=()=>mode(b.dataset.mode));
    $('backend').onchange=e=>{const u=new URL(location.href);u.searchParams.set('backend',e.target.value);location.assign(u.href)};
    for(const n of ['quality','channel'])$(n).onchange=e=>{state[n]=e.target.value;if(n==='quality'){const [bw,bh]=scene.syncViewport(state);$('pixels').textContent=bw+' × '+bh}log('info',e.target.selectedOptions[0].textContent)};
    for(const n of ['xray','fog','light'])click(n,()=>{
      state[n]=!state[n];if(n==='light'){scene.roots[1].visible=state.light;if(selected&&!visible(selected))select(null);tree.show()}sync()
    });
    click('audio',async()=>{try{await audio.enable(!audio.enabled);sync();toast(audio.enabled?'声音已开启 · 请敲钟试听':'已静音')}catch(e){notify(e.message)}});
    for(const sound of timbres){
      const b=button(sound,async()=>{if(!audio.enabled){await audio.enable(true);sync()}press(b,audio.audition(sound))});
      $('sounds').append(b)
    }
    const occ=element('label','遮挡试听　'),slider=element('input');slider.type='range';slider.min=0;slider.max=100;slider.value=0;
    slider.oninput=()=>audio.occlusion=+slider.value/100;occ.append(slider);$('sounds').append(occ);
    const soundPanel=$('soundPanel');
    if(soundPanel){
      const capWrap=mountOwned(soundPanel,element('label','','captionSwitch'));
      captionInput=element('input');captionInput.type='checkbox';captionInput.id='soundCaptions';captionInput.checked=state.captions;
      captionInput.onchange=()=>setCaptions(captionInput.checked,true);
      const capTxt=element('span','声音字幕（静音可见 · C）');
      capWrap.append(captionInput,capTxt);
    }
    const knobsBox=$('knobs');
    if(knobsBox){
      const extraRow=mountOwned(knobsBox,element('div','','deepLinkTools'));
      const deepBtn=button('复制教学深链接',()=>copyDeepLink(),'复制含配方、视口与无障碍状态的直达链接');deepBtn.id='copyDeepLink';icon(deepBtn,'link');
      const snapBtn=button('导出 4K 留影',()=>captureStill(),'导出 3840×2160 观展静帧 · Shift+P');snapBtn.id='snap4k';icon(snapBtn,'photo');
      extraRow.append(deepBtn,snapBtn);
    }
    click('dragCenter',()=>{
      if(dragCenter){select(null);return}
      select(null);mode('dissolve');dragCenter=true;press($('dragCenter'),true);
      center.position.set(k().cx,k().cy,k().cz);view.attach(center)
    });
    for(const n of ['sphere','plane'])click(n,()=>{state.plane=n==='plane';mode('dissolve')});
    $('recipe').onchange=e=>{
      const v=defaults(defs),type=e.target.value;
      Object.assign(v,program.recipes[type]);
      state.plane=false;state.channel='pbr';mode(type==='cut'?'dissolve':'game');reset(v,false)
    };
    click('copy',async()=>{lastHash=-Infinity;sync();try{await navigator.clipboard.writeText(location.href);toast('已复制配方链接')}catch{prompt('复制配方链接',location.href)}});
    click('export',()=>save('preset.json',make(k())));click('saveReplay',()=>save('replay.json',this.exportReplay()));
    for(const n of ['import','loadReplay'])click(n,()=>$('file').click());
    click('saveSnap',snapshot.bind(this));click('rewind',replay);$('seek').oninput=e=>seek(+e.target.value);
    function open(n){
      const closing=n===pane&&!$(pane).hidden;pane=n;
      for(const b of all('[data-pane]')){const on=!closing&&b.dataset.pane===n;$(b.dataset.pane).hidden=!on;press(b,on)}
      $('fold').style.transform=closing?'':'rotate(180deg)'
    }
    all('[data-pane]').forEach(b=>b.onclick=()=>open(b.dataset.pane));click('fold',()=>open(pane));
    const syncPixels=()=>{if(this.ready&&!signal.aborted){const [bw,bh]=scene.syncViewport(state);$('pixels').textContent=bw+' × '+bh}};
    let lastMobile=innerWidth<=810;
    const dock=closed=>{document.body.classList.toggle('nodock',closed);press($('dockToggle'),!closed);syncPixels()};
    dock(lastMobile);click('dockToggle',()=>dock(!document.body.classList.contains('nodock')));
    listen(window,'resize',()=>{
      const mobile=innerWidth<=810;
      if(mobile!==lastMobile){lastMobile=mobile;dock(mobile)}
      else syncPixels();
    });
    const clean=()=>{document.body.classList.toggle('clean');$('viewport').focus({preventScroll:true})};click('hide',clean);
    listen($('viewport'),'dblclick',()=>{if(document.body.classList.contains('clean'))clean()});
    let tap=0;
    listen(scene.canvas,'pointerup',e=>{
      if(e.pointerType==='touch'&&document.body.classList.contains('clean')){
        if(performance.now()-tap<330)clean();tap=performance.now()
      }
    });
    listen(window,'keydown',e=>{
      if(e.ctrlKey||e.metaKey||e.altKey||e.repeat||e.target.matches('input,select,textarea,[contenteditable]'))return;
      const key=e.key.toLowerCase();
      if(key==='p'&&e.shiftKey){e.preventDefault();captureStill();return}
      if(key==='c'){setCaptions(!state.captions,true);toast(state.captions?'声音字幕已开启（静音可见）':'声音字幕已关闭');return}
      if(key==='h'||key==='escape'&&document.body.classList.contains('clean')){clean();return}
      if(key==='escape'){select(null);if(innerWidth<=810)dock(true);return}
      if(key==='f'){view.key('f');return}
      if(e.target!==document.body&&!$('viewport').contains(e.target))return;
      if(key===' '){e.preventDefault();strike()}
      if(key==='x')$('xray').click();
      if(['q','w','e','r'].includes(key)&&(!dragCenter||key==='w'||key==='q')){
        if(dragCenter&&key==='q')select(null);else view.key(key)
      }
    });
    const urlPreset=()=>{try{this.loadPreset(parseHash(location.hash))}catch(e){notify('链接未载入 · '+e.message)}};
    listen(window,'hashchange',urlPreset);
    const query=new URLSearchParams(location.search);
    if(query.has('stage')){
      const st=query.get('stage');
      if(program.recipes&&Object.hasOwn(program.recipes,st)){
        const v=defaults(defs);Object.assign(v,program.recipes[st]);
        reset(v,false);$('recipe').value=st;if(st==='cut')state.mode='dissolve';
      }else notify('未找到教学节点 '+st+'，已回退默认配方');
    }
    sync(false);if(location.hash)urlPreset();
    if(query.has('mode')){
      const m=query.get('mode');
      if(['scene','game','dissolve'].includes(m))mode(m);else notify('未知视口模式 '+m);
    }
    if(query.get('xray')==='1'||query.get('xray')==='true'){state.xray=true;sync(false)}
    if(query.get('captions')==='1'||query.get('captions')==='true'){setCaptions(true,false)}
    if(query.get('clean')==='1'||query.get('clean')==='true'){document.body.classList.add('clean')}
    log('info',scene.label+' · '+model.source+' · 120 Hz 固定子步');
    let id,pausedLoop=false;
    const render=(now=performance.now(),interval=0)=>{
      document.body.classList.toggle('capturing',Boolean(state.capture));
      const out=scene.render(state,k(),tape.s,now);
      stats.paint(now,interval,out,tape,this.profiler);
      if(selected===model.dynamic)panel.refresh();
      $('pixels').textContent=scene.canvas.width+' × '+scene.canvas.height;
      this.metrics=out;return out
    };
    if(typeof ResizeObserver!=='undefined'){
      resizeObs=new ResizeObserver(()=>{
        if(signal.aborted||!this.ready)return;
        const [bw,bh]=scene.syncViewport(state);
        $('pixels').textContent=bw+' × '+bh;
      });
      resizeObs.observe($('viewport'));
    }
    function loop(now){
      if(signal.aborted||pausedLoop)return;
      clock.frame(performance.now(),step);render(now,clock.raw);id=requestAnimationFrame(loop)
    }
    this.render=render;
    this.suspend=on=>{pausedLoop=on;cancelAnimationFrame(id);clock.last=null;if(!on)id=requestAnimationFrame(loop)};
    this.stop=()=>cancelAnimationFrame(id);
    this._cleanup=()=>{clearTimeout(captionTimer);clearTimeout(hashTimer);resizeObs?.disconnect();for(const el of owned)el.remove();owned.length=0;document.body.classList.remove('capturing')};
    listen(document,'visibilitychange',()=>clock.last=null);
    render();started=performance.now();$('loading').hidden=true;id=requestAnimationFrame(loop);this.ready=true;
    return this
  }
  async dispose(){
    this.ready=false;this.stop?.();this._cleanup?.();this.controller?.abort();await this.scene?.dispose();
  }
}
