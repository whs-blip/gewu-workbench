import * as T from 'three';
import {$,all,button,icon,press,save,toast} from './ui.js';
import {logger} from './console.js';
import {hierarchy,visible} from './hierarchy.js';
import {inspector} from './inspector.js';
import {transform} from './transform.js';
import {createChannels} from './channels.js';
import {preset,defaults,validate,parseHash,hash} from './preset.js';
import {profiler} from './profiler.js';
import {Clock} from './clock.js';
import {makeRenderer} from './renderer.js';

export class EngineShell{
  async mount(build){
    const signal=new AbortController().signal,log=logger(signal),stats=profiler();
    const warn=t=>{log('warn',t);toast(t)};
    const params=new URLSearchParams(location.search),kind=params.get('backend')||'auto';
    const defs=await (await fetch('./KNOBS.json')).json();
    const clock=this.clock=new Clock(),scene=new T.Scene(),device=await makeRenderer(kind,log);
    const canvas=device.renderer.domElement;$('stage').append(canvas);
    const model=await build(scene,device,params);
    const {story,audio,roots,cam}=model;
    const center=new T.Object3D();center.name="ScanCenter";scene.add(center);
    const channels=createChannels(model.scan,device.nodes);
    const state=this.state={title:true,quality:innerWidth<820?'medium':'high',mode:'game',channel:'pbr',light:true,fog:true,xray:false,shot:'auto',plane:false,capture:false};
    this.scene={scene,device,model,canvas,label:device.label};this.story=story;
    let k=defaults(defs),suspended=false,selected=null,pending='',wall=0,output=true;
    const presetNow=()=>preset(defs,k),pack=()=>story.export(presetNow());
    const active=()=>document.body.classList.contains('cinema');
    const click=(id,fn)=>$(id).onclick=fn;
    const on=(what,name,fn)=>what.addEventListener(name,fn,{signal});
    const base=new Map();
    roots.forEach(r=>r.traverse(o=>base.set(o,[o.position.clone(),o.quaternion.clone(),o.scale.clone()])));
    for(const el of all('[data-icon]'))icon(el,el.dataset.icon);
    $('backend').value=kind;$('engine').textContent=device.label;$('source').textContent=model.source;
    const tree=hierarchy(roots,select,o=>{
      o.visible=!o.visible;if(selected&&!visible(selected))select(null)
    });
    const view=transform(scene,canvas,{change,pick:ray=>{
      const h=ray.intersectObjects(roots,true).find(({object:o})=>visible(o)&&o.isMesh&&o!==model.skip);
      select(h?.object??null)
    }},signal);
    const panel=inspector(defs,{clear:()=>select(null),invalid:n=>warn(n+' 超出范围'),change,knob,undo(o){
      const [p,q,s]=base.get(o);o.position.copy(p);o.quaternion.copy(q);o.scale.copy(s);change(o)
    }});
    function select(o){
      selected=o;tree.set(o);panel.select(o,o?channels.original(o):null);
      view.attach(o);press($('dragCenter'),false);
      if(o){$('inspector').open=true;log('info','检视 '+(o.userData.label||o.name||o.type))}
    }
    function change(o){
      if(o===center){
        for(const axis of 'xyz'){
          const name='c'+axis,d=defs[name];
          k[name]=Math.max(d.min,Math.min(d.max,+o.position[axis].toFixed(2)))
        }
        sync()
      }else panel.refresh()
    }
    function mode(m){
      state.mode=m;select(null);view.enable(m!=='game');
      if(m==='dissolve')$('cutPanel').open=true;
      for(const el of all('[data-mode]'))press(el,m===el.dataset.mode);
      $('orientation').hidden=$('tools').hidden=m==='game'
    }
    function knob(name,v){
      const p=preset(defs,{...k,[name]:v});
      k=validate(p,defs);
      if($('cutKnobs').contains($('knob-'+name))){
        if(name==='azimuth'||name==='elevation')state.plane=true;
        if(state.mode!=='dissolve')mode('dissolve')
      }
      $('recipe').value='custom';sync()
    }
    function sync(){
      panel.sync(k,state.plane);center.position.set(k.cx,k.cy,k.cz);
      const url=hash(presetNow());
      if(location.hash!==url)history.replaceState(null,'',url);
      $('explain').href='./explainer.html'+url;
      press($('sphere'),!state.plane);press($('plane'),state.plane);
      for(const name of ['quality','channel'])$(name).value=state[name];
      for(const name of ['light','fog','xray'])press($(name),state[name]);
      for(const name of ['mute','audio']){
        const yes=audio.enabled&&!audio.muted;press($(name),yes);icon($(name),yes?'sound':'muted')
      }
      transport()
    }
    const knobs=Object.create(null);
    for(const key of Object.keys(defs))Object.defineProperty(knobs,key,{enumerable:true,get:()=>k[key],set:v=>knob(key,v)});
    window.KNOBS=knobs;
    function transport(){
      press($('play'),clock.running);press($('pause'),!clock.running);
      $('rate').value=clock.rate===1?'1':String(clock.rate).slice(1)
    }
    function play(v){clock.play(v);transport()}
    function editor(on){
      document.body.classList.toggle('cinema',!on);document.body.classList.remove('clean');
      if(on){
        if(innerWidth<810)document.body.classList.add('nodock');
        play(false);mode('scene');view.reset()
      }else{mode('game');Object.assign(state,{channel:'pbr',light:true,fog:true,xray:false});sync()}
    }
    function toggle(){
      if(state.title){start();return}
      if(story.time>=180){replay();return}
      play(!clock.running)
    }
    async function sound(force=false){
      try{
        if(!force&&audio.enabled&&!audio.muted){audio.mute(true);output=false}
        else{await audio.enable();output=true}
        sync()
      }catch(e){warn('音频未启用，'+e.message)}
    }
    function start(){
      story.reset();Object.assign(state,{title:false,shot:'auto'});editor(false);play(true);
      if(output)sound(true).then(()=>audio.cue('ferry',-.6));
      log('info','渡口出发')
    }
    async function demo(){
      try{
        if(output)await sound(true);
        const data=await (await fetch('./examples/night.json')).json();
        install(data);replay();audio.cue('ferry',-.6)
      }catch(e){warn(e.message)}
    }
    function choose(type,id){
      try{
        story.choose(type,id);audio.cue(type==='lane'||type==='mark'?'bell':'blind',type==='lane'?id*.48:id%2?.72:-.72);
        log('info',story.time.toFixed(3)+' s  '+type+' '+id)
      }catch(e){warn(e.message)}
    }
    const step=(n=1)=>{
      const prev=story.tick,recorded=story.until!==null;
      const message=story.forward(n);
      if(recorded&&n<=2)for(const e of story.events){
        if(e.tick<=prev||e.tick>story.tick)continue;
        if(e.type==='mark')audio.cue('bell',-.24);
        if(e.type==='blind'||e.type==='swap')audio.cue('blind',e.value%2?.72:-.72)
      }
      if(message){play(false);if(message!=='stop')warn(message);else if(story.time===180)audio.cue('finish')}
      return message
    };
    function jump(to){
      const n=Math.round(to*120)-story.tick;
      if(n<0)return;
      const msg=step(n);if(!msg)play(true)
    }
    function next(){jump([12,35,46,80,110,130,145,165,180].find(n=>n>story.time)??180)}
    function seek(n){story.seek(n);state.title=false;play(false);clock.reset()}
    function replay(){
      if(!story.end){warn('还没有可重放的片段');return}
      seek(0);story.until=story.end;state.shot='auto';editor(false);play(true)
    }
    function install(o){
      if(o.game){
        story.import(o,defs);k=validate(o.preset,defs);state.title=false;play(false);log('info','已校验回放 · '+o.end+' 步');
        if(active()&&o.end<21600)replay()
      }else k=validate(o,defs);
      $('recipe').value='custom';sync()
    }
    function file(what){pending=what;$('file').value='';$('file').click()}
    async function load(f){
      if(!f)return;
      try{
        if(f.size>3e6)throw Error('文件过大');
        const data=JSON.parse(await f.text());
        if(pending&&!!data.game!==(pending==='replay'))throw Error('请选取'+(pending==='replay'?'回放':'配方')+'文件');
        install(data)
      }catch(e){warn('拒绝导入 · '+e.message)}
    }
    $('file').onchange=e=>load(e.target.files[0]);
    on(window,'dragover',e=>e.preventDefault());
    on(window,'drop',e=>{e.preventDefault();pending='';load(e.dataTransfer.files[0])});
    const download=()=>save('replay.json',pack());
    const movie=model.movie({warn,export:pack,start,demo,choose,toggle,sound:()=>sound(),edit:()=>editor(true),file,replay,save:download,next,jump});
    click('play',()=>{state.title=false;play(true)});click('pause',()=>play(false));
    click('step',()=>{state.title=false;play(false);clock.acc=0;step(2)});
    $('rate').onchange=e=>clock.rate=+e.target.value;
    click('home',()=>editor(false));click('strike',()=>editor(false));click('reset',start);
    click('audio',()=>sound());click('resetCamera',()=>{if(state.mode==='game')mode('scene');view.reset()});
    click('dockToggle',()=>document.body.classList.toggle('nodock'));
    const hide=()=>document.body.classList.toggle('clean');click('hide',hide);
    for(const el of all('[data-mode]'))el.onclick=()=>mode(el.dataset.mode);
    for(const id of ['light','fog','xray'])click(id,()=>{state[id]=!state[id];sync()});
    for(const id of ['quality','channel'])$(id).onchange=e=>{state[id]=e.target.value;sync()};
    $('backend').onchange=e=>{
      const url=new URL(location.href);url.searchParams.set('backend',e.target.value);
      try{sessionStorage.setItem('north-renderer',JSON.stringify({data:pack(),tick:story.tick,title:state.title}))}catch{}
      location.href=url.href
    };
    for(const n of ['sphere','plane'])click(n,()=>{state.plane=n==='plane';mode('dissolve');sync()});
    click('dragCenter',()=>{const on=$('dragCenter').getAttribute('aria-pressed')!=='true';mode('dissolve');view.attach(on?center:null);press($('dragCenter'),on)});
    for(const [id,label] of Object.entries({ferry:'汽笛',bell:'车铃',blind:'卷帘',bird:'燕鸥',finish:'尾奏'})){
      $('sounds').append(button(label,async()=>{await sound(true);audition=performance.now()+3100;audio.update({time:story.time,volume:k.volume/100,running:true});audio.cue(id)}))
    }
    let audition=0;
    $('recipe').onchange=e=>{
      const r=e.target.value;k={...defaults(defs),...({quiet:{wind:-.69,rain:.96,fog:15},clean:{wind:0,rain:.04,bloom:.21,fog:5},cut:{radius:6.4,cz:1}}[r]||{})};
      mode(r==='cut'?'dissolve':'scene');sync()
    };
    click('import',()=>file('preset'));click('export',()=>save('preset.json',presetNow()));
    click('copy',async()=>{try{await navigator.clipboard.writeText(location.href);toast('配方链接已复制')}catch{warn('请从地址栏复制配方链接')}});
    click('saveReplay',download);click('loadReplay',()=>file('replay'));click('rewind',replay);
    click('saveSnap',()=>{
      const data=pack(),tick=story.tick;
      const b=button('第 '+tick+' 步',()=>{install(data);seek(tick)});$('snaps').append(b)
    });
    $('seek').oninput=e=>seek(+e.target.value);
    const pane=name=>{
      for(const el of all('[data-pane]')){press(el,name===el.dataset.pane);$(el.dataset.pane).hidden=el.dataset.pane!==name}
    };
    for(const el of all('[data-pane]'))el.onclick=()=>pane($(el.dataset.pane).hidden?el.dataset.pane:null);
    click('fold',()=>pane(all('.pane').every(n=>n.hidden)?'console':null));
    on(document,'visibilitychange',()=>{if(document.hidden)play(false)});
    on(window,'keydown',e=>{
      if(e.target.matches('input,select,textarea')||e.altKey||e.ctrlKey||e.metaKey)return;
      const key=e.key.toLowerCase();
      if(e.repeat)return;
      if(key==='h')hide();
      else if(key==='escape'){document.body.classList.remove('clean');editor(false)}
      else if(key==='tab'&&e.target.matches('body,#viewport,canvas,#editor,#strike')){e.preventDefault();editor(active())}
      else if(key===' '){e.preventDefault();toggle()}
      else if(active()){
        if(state.title){if(key==='enter'&&e.target===document.body)start();return}
        if(story.until===21600)return;
        if(story.time<27&&['a','d','arrowleft','arrowright'].includes(key))choose('lane',['a','arrowleft'].includes(key)?-1:1);
        if(/^[1-6]$/.test(key)){
          if(story.time>=12&&story.time<35&&+key<=2)choose('mark',+key);
          else if(story.time>=46&&story.time<80)choose('blind',+key-1);
          else if(story.time>=130&&story.time<145)choose('swap',+key-1)
        }
      }else if(['q','w','e','r','f'].includes(key))view.key(key);
      else if(key==='x')$('xray').click()
    });
    on(window,'keyup',e=>{if(!state.title&&!story.until&&active()&&story.time<27&&['a','d','arrowleft','arrowright'].includes(e.key.toLowerCase()))choose('lane',0)});
    function readHash(){if(location.hash)try{install(parseHash(location.hash))}catch(e){warn('拒绝配方 · '+e.message);sync()}}
    on(window,'hashchange',readHash);mode('game');play(false);readHash();sync();
    try{
      const v=sessionStorage.getItem('north-renderer');
      if(v){sessionStorage.removeItem('north-renderer');const p=JSON.parse(v);editor(true);install(p.data);seek(p.tick);state.title=p.title}
    }catch(e){warn(e.message)}
    const viewport=$('viewport');
    const render=(now=performance.now())=>{
      const w=viewport.clientWidth,h=viewport.clientHeight;
      if(w<2||h<2)return;
      device.resize(w,h,state.quality,state.capture);view.resize(w/h,false);view.update(now);
      const game=state.mode==='game',camera=game?cam:view.camera;
      cam.aspect=w/h;
      const pair=story.pair(k),time=state.title?wall:story.time;
      device.renderer.toneMappingExposure=k.exposure;
      const a=k.azimuth*Math.PI/180,e=k.elevation*Math.PI/180;
      channels.update({center:[k.cx,k.cy,k.cz],radius:k.radius,plane:state.plane,normal:[Math.cos(a)*Math.cos(e),Math.sin(e),Math.sin(a)*Math.cos(e)],time,burn:k.burn,noise:k.noise,dissolve:state.mode==='dissolve',channel:state.channel});
      const {speed,stat}=model.paint(time,story,pair,k,camera,state);
      audio.update({phase:state.title?'title':model.phase(story.time),time,speed,rain:k.rain,wind:k.wind,volume:k.volume/100,running:clock.running||now<audition||state.title||story.time>=180,rate:clock.rate});
      if(active())movie(cam,pair,k,state,clock.running);
      else{
        panel.refresh();
        $('pixels').textContent=canvas.width+' × '+canvas.height;
        stats.paint(now,clock.raw,stat,{s:{tick:story.tick,hits:story.events.filter(x=>x.tick<=story.tick).length},tape:story},0,c=>model.chart(c,pair,stats.frames))
      }
      this.metrics=stat
    }
    const tick=()=>{
      if(!suspended){
        const now=performance.now();clock.frame(now,()=>step());if(state.title&&active())wall+=Math.min(clock.raw,.05);render(now)
      }
      requestAnimationFrame(tick)
    };
    Object.assign(this,{render,suspend:v=>{suspended=v;clock.reset()},choose,seek,jump,editor,install,mode,pack,play,start,sync,view,channels});
    render();$('loading').hidden=true;log('info',device.label+' · '+model.source);this.ready=true;
    requestAnimationFrame(tick)
  }
}
