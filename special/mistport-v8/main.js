import * as T from './three.js';
import {makeMarket} from './market.js';
import {walker} from './walk.js';
import {makePort} from './port.js';
import {makeCity} from './city.js';
import {lens} from './lens.js';
import {makeCraft} from './craft.js';
import {puddles} from './splash.js';
import {weather} from './weather.js';
import {createTraffic} from './traffic.js';
import {addWhales} from './whale.js';
import {makeWater} from './water.js';
import {createAudio} from './audio.js';
import {navigation} from './navigation.js';
import {createDeviceTier,createWatchTakeover} from '../../shared/ext/index.js';

const $=id=>document.getElementById(id),clamp=T.MathUtils.clamp,damp=T.MathUtils.damp;
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
const V=T.Vector3;
async function init(){
  const renderer=new T.WebGLRenderer({canvas:$('world'),powerPreference:'high-performance',alpha:false,antialias:false});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(64,1,.13,1880);
  scene.fog=new T.FogExp2(0x183946,.00355);
  scene.background=scene.fog.color;
  const sun=new T.DirectionalLight(0xa1eaff,1.22);sun.position.set(-12,42,-18);
  scene.add(new T.HemisphereLight(0x9bd7ff,0x343450,1.45),sun);
  const film=lens(renderer),audio=createAudio();
  const loader=new T.TextureLoader();
  const [poster,materials,facade]=await Promise.all(['posters.png','materials.png','facade.jpg'].map(id=>loader.loadAsync('./'+id)));
  facade.colorSpace=T.SRGBColorSpace;facade.anisotropy=4;
  materials.colorSpace=T.SRGBColorSpace;materials.anisotropy=4;
  poster.colorSpace=T.SRGBColorSpace;poster.anisotropy=4;
  const city=makeCity(scene,poster),traffic=createTraffic(scene),whales=addWhales(scene),water=makeWater(scene);
  const fx=weather(scene),craft=makeCraft(poster),nav=navigation(scene,city.blocks);
  scene.add(craft.group);
  const port=makePort(scene,materials,water);
  const market=makeMarket(scene,materials,water,facade,poster);
  await Promise.all([port.ready,market.ready]);
  const guard=createWatchTakeover({initialMode:'play',dedupWindowMs:650});
  const walk=walker(port,city,camera,craft,audio,notify,market,guard);
  const puddle=puddles(scene,market,audio);
  const mirrorFloors=[port.deck.floors,market.deck.floors];
  const glCtx=renderer.getContext?.();
  const dbgExt=glCtx?.getExtension?.('WEBGL_debug_renderer_info');
  const gpuRenderer=dbgExt&&glCtx?String(glCtx.getParameter(dbgExt.UNMASKED_RENDERER_WEBGL)||''):'';
  let scale=1,faceView=false,xrayOpen=new URLSearchParams(location.search).get('xray')==='1';
  const tierCtrl=createDeviceTier({
    targetFps:30,
    env:{search:location.search,gpuRenderer},
    onChange({profile,scale:nextScale}){
      scale=nextScale;
      fx.setDensity(profile.rainRatio,profile.particleRatio);
      water.setMirrorEnabled(profile.mirrorReflection);
      film.setOpticsEnabled(profile.opticsEnabled);
      syncTierButtons();
      resize();
    }
  });
  scale=tierCtrl.scale;
  fx.setDensity(tierCtrl.profile.rainRatio,tierCtrl.profile.particleRatio);
  water.setMirrorEnabled(tierCtrl.profile.mirrorReflection);
  film.setOpticsEnabled(tierCtrl.profile.opticsEnabled);
  function syncTierButtons(){
    document.querySelectorAll('[data-tier]').forEach(btn=>{
      btn.setAttribute('aria-pressed',String(btn.dataset.tier===tierCtrl.tier));
    });
  }
  function resize(){
    const w=innerWidth,h=innerHeight;
    camera.aspect=w/h;camera.updateProjectionMatrix();
    const capDpr=tierCtrl.profile.maxDpr;
    const ratio=Math.min(Math.max(faceView?1.24:1,devicePixelRatio),capDpr,Math.sqrt(2150000/(w*h)))*(faceView?Math.max(scale,.93):scale);
    film.resize(Math.max(1,Math.round(w*ratio)),Math.max(1,Math.round(h*ratio)));
  }
  resize();syncTierButtons();window.addEventListener('resize',resize);
  const pos=new V(0,76,90),prior=pos.clone(),motion=new V(),camPos=new V(),delta=new V();
  const colliders=city.blocks.concat(city.bridges,city.obstacles,port.colliders,market.colliders);
  const pathLen=nav.curve.getLength();
  let yaw=0,camYaw=0,roll=0,speed=0,lift=0,twist=0,power=0,t=0,glint=0,index=0;
  let tour=false,progress=0,mode=0,paused=false,sound=false,userSound=false,first=true;
  let joyX=0,joyY=0,drag=0,dragY=0,pointer=null,lastX,lastY,msgTimer;
  const keys=new Set(),menu=$('menu');
  let landing=null;
  const hide=()=>document.body.classList.toggle('clean');
  function notify(str){
    const el=$('notice');el.textContent=str;el.style.opacity=1;
    clearTimeout(msgTimer);msgTimer=setTimeout(()=>el.style.opacity=0,2050);
  }
  function setSound(value){
    sound=value;audio.toggle(value);
    $('sound').setAttribute('aria-pressed',value);
    $('sound').setAttribute('aria-label',value?'关闭声音':'开启声音');
  }
  function start(){
    $('help').style.opacity=0;
    if(!userSound){setSound(true);userSound=true}
  }
  function cruise(on,reason='cruise-toggle'){
    if(tour&&!on)guard.takeOver(reason,performance.now());
    else if(!tour&&on)guard.startWatch();
    tour=on;$('auto').setAttribute('aria-pressed',on);
    $('auto').querySelector('span').textContent=on?'接管驾驶':'自动巡航';
  }
  function setAction(text){
    if($('actionLabel').textContent!==text)$('actionLabel').textContent=text;
  }
  function embark(){
    if(landing||!walk.active)return;
    start();release();
    const b=walk.roof,fromStreet=walk.street;
    walk.exit();
    pos.copy(walk.car);pos.y+=fromStreet?13.55:5.25;
    yaw=camYaw=b?Math.PI/2:0;
    if(b)pos.z=b.z+b.d-2.54;
    speed=lift=twist=power=roll=0;
    prior.copy(pos);mode=0;drag=dragY=0;
    audio.chime();notify('引擎启动 · 已返回驾驶舱');
    setAction('空港下车');
  }
  function dock(site=null){
    if(landing)return;
    start();release();cruise(false);
    if(walk.active){
      if(site===market&&!walk.street)walk.exit();
      else {if(!walk.interact())embark();return}
    }
    $('roofAction').style.display='none';
    const local=!site&&Math.abs(pos.x)<8&&pos.z>75&&pos.z<131&&pos.y>73&&pos.y<97;
    landing={time:0,site,local,from:pos.clone(),az:camYaw,rot:yaw};
    speed=lift=twist=power=0;mode=0;
    document.body.classList.add('landing');
    $('notice').style.opacity=0;
    audio.chime();
  }
  function landingFrame(dt){
    const h=landing;
    h.time+=dt;
    const duration=h.site===market?2.4:h.local?2.27:.83;
    const u=Math.min(1,h.time/duration);
    const s=u*u*(3-2*u);
    $('fade').style.opacity=clamp((u-.76)/.22,0,1);
    if(h.site===market){
      // The last few metres of approach stay clear of the overhead trolley wires.
      pos.set(-160,2.16+(1-s)*(12.2-2.2*s),41+(1-s)*4.8);
      craft.group.visible=true;craft.group.position.copy(pos);
      craft.group.rotation.set(-.037*Math.sin(s*Math.PI),0,0);
      camera.position.set(-162.9+3.9*s,pos.y+2.25-1.13*s,pos.z+9.7-2.86*s);
      camera.lookAt(pos.x,pos.y+1.19,pos.z-3.2);
      camera.fov=65;camera.updateProjectionMatrix();camera.updateMatrixWorld();
      craft.update(t,0,.15);
    }else if(h.local){
      pos.lerpVectors(h.from,delta.set(0,70.91,120),s);
      pos.y+=1.25*Math.sin(s*Math.PI);
      craft.group.position.copy(pos);craft.group.rotation.set(0,-h.rot*(1-s),0);
      const az=h.az+angle(-1.11-h.az)*s,b=8.6-2.6*s;
      camera.position.set(pos.x-Math.sin(az)*b,pos.y+2.45-s,pos.z+Math.cos(az)*b);
      camera.lookAt(pos.x,pos.y+1.5-.88*s,pos.z);
      camera.updateMatrixWorld();craft.update(t,0,.12);
    }
    if(u>=1){
      walk.enter(h.site);pos.copy(walk.car);
      landing=null;document.body.classList.remove('landing');
      $('fade').style.opacity=0;
      walk.update(t,dt,keys,0,0);
    }
  }
  function reset(){
    if(walk.active)walk.exit();
    landing=null;document.body.classList.remove('landing');$('fade').style.opacity=0;
    release();mode=0;setAction('空港下车');
    cruise(false);
    pos.set(0,76,90);prior.copy(pos);
    progress=yaw=camYaw=drag=dragY=roll=speed=lift=twist=power=glint=index=0;motion.setScalar(0);
    nav.choose(0);$('help').style.opacity=1;
    $('notice').style.opacity=0;
  }
  function toggleTour(){
    if(landing)return;
    if(walk.active){embark();return}
    if(tour){cruise(false);notify('已切换至手动驾驶');return}
    if(progress>=1||pos.distanceTo(nav.curve.getPointAt(progress))>3||Math.abs(angle(yaw))>.25&&progress===0)reset();
    start();cruise(true);notify('巡航中 · 操作方向即可接管');
  }
  function changeView(){
    if(landing)return;
    if(walk.active){walk.reverse();return}
    mode=(mode+1)%3;
    notify(['追踪视角','第一人称','远景跟拍'][mode]);
  }
  function release(){
    keys.clear();joyX=joyY=drag=dragY=0;pointer=null;
    $('nub').style.transform='';document.querySelectorAll('.pressed').forEach(el=>el.classList.remove('pressed'));
  }
  function pause(value){
    paused=value;release();
    if(value)walk.stopVoice();
    audio.toggle(sound&&!value);
    if(value)menu.showModal();else menu.close();
  }
  function setXray(on){
    xrayOpen=Boolean(on);
    const panel=$('xrayPanel'),btn=$('xrayToggle');
    if(panel)panel.hidden=!xrayOpen;
    if(btn)btn.setAttribute('aria-pressed',String(xrayOpen));
    document.body.classList.toggle('xray-open',xrayOpen);
  }
  setXray(xrayOpen);
  if($('xrayToggle'))$('xrayToggle').onclick=()=>setXray(!xrayOpen);
  if($('xrayClose'))$('xrayClose').onclick=()=>setXray(false);
  document.querySelectorAll('[data-tier]').forEach(btn=>{
    btn.onclick=()=>{
      tierCtrl.setTier(btn.dataset.tier,'manual');
      notify('画质档位：'+tierCtrl.profile.label);
    };
  });
  const portraits=[
    '源叔每天把第一勺鱼汤浇回锅里。学徒问他为什么，他说，以前出海时，船上都这么敬潮水。',
    '她在旧唱片的内圈刻下收音地点。细看《天台微风》，能找到七号停机坪的坐标。',
    '小满认得这条街每一个上夜班的人。谁下班晚了，她就把那人的花放到门口，罩上一只颠倒的玻璃杯。',
    '他以前在白鹭号上检票。后来改行卖书，却还是习惯把书签夹在读者将要抵达的那一页。',
    '阿拓把港口的旧录音焊进了街机。关掉背景音乐，投币时能听见一颗螺帽落在甲板上。',
    '她从来不给最后一位客人盖杯盖。这样等船的人一抬头，就能看见热咖啡的雾往北飘。',
    '乔雨在雨衣内侧缝了个刚好能装下唱片的口袋。她说最怕送的东西是花，还有来不及说出口的话。'
  ];
  const profile=$('profile');
  $('portrait').onclick=()=>{
    const p=walk.talking;
    if(!p||p.object)return;
    $('still').classList.toggle('cast',$('portrait').classList.contains('cast'));
    $('still').style.backgroundPosition=$('portrait').style.backgroundPosition;
    $('who').textContent=p.name+'  /  '+p.shop;
    $('memo').textContent=portraits[market.crew.indexOf(p)];
    profile.showModal();
  };
  $('back').onclick=()=>profile.close();
  $('follow').onclick=()=>{if(!paused&&!landing&&walk.street&&!walk.talking){start();walk.follow()}};
  $('splash').onclick=()=>{if(!paused&&!landing&&walk.street){start();puddle.kick(walk,camera)}};
  $('marketAction').onclick=()=>{if(!walk.street)dock(market)};
  $('action').onclick=()=>dock();
  $('roofAction').onclick=()=>{const b=walk.roofAt(pos);if(b)dock(b)};
  $('returnCar').onclick=embark;
  $('turnBack').onclick=()=>walk.reverse();
  $('sound').onclick=()=>{userSound=true;setSound(!sound)};
  $('view').onclick=changeView;$('auto').onclick=toggleTour;
  $('pause').onclick=()=>pause(true);$('resume').onclick=()=>pause(false);
  $('clean').onclick=()=>{pause(false);hide()};
  $('reset').onclick=()=>{reset();pause(false)};
  menu.oncancel=e=>{e.preventDefault();pause(false)};
  const mapped=['KeyW','KeyS','KeyA','KeyD','KeyQ','KeyE','ShiftLeft','ShiftRight','Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','ControlLeft'];
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.altKey||paused||(e.ctrlKey&&!keys.has('ControlLeft')&&e.code!=='ControlLeft'))return;
    if(e.isComposing||e.target===$('ask')||$('modelPanel').open||$('study').open||e.defaultPrevented)return;
    if(profile.open){
      if(e.code==='KeyF'&&!e.repeat)profile.close();
      return;
    }
    if(walk.talking){
      if(!e.repeat&&/^Digit[123]$/.test(e.code))$('replies').children[Number(e.code.slice(-1))-1]?.click();
      if(e.code==='KeyF'&&!e.repeat)$('goodbye').onclick();
      return;
    }
    if(mapped.includes(e.code))e.preventDefault();
    if(e.repeat)return;
    if(landing&&e.code!=='Escape')return;
    if(e.code==='Space'&&walk.street){$('splash').onclick();return}
    if(mapped.includes(e.code)){
      start();if(!e.code.startsWith('Shift'))cruise(false,'flight-key');keys.add(e.code);return;
    }
    const acts={KeyX:()=>setXray(!xrayOpen),KeyL:$('follow').onclick,KeyJ:$('marketAction').onclick,KeyF:()=>dock(),KeyG:()=>{if(!walk.active)$('roofAction').onclick()},KeyP:toggleTour,KeyR:reset,KeyC:changeView,KeyH:hide,KeyM:$('sound').onclick,Escape:()=>pause(true)};
    if(acts[e.code])acts[e.code]();
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',release);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){release();if(!paused&&!walk.talking&&(tour||Math.abs(speed)>1||walk.active))pause(true)}});
  for(const el of document.querySelectorAll('[data-bind]')){
    el.onpointerdown=e=>{
      start();if(el.id!=='turbo')cruise(false);el.setPointerCapture(e.pointerId);
      keys.add(el.dataset.bind);el.classList.add('pressed');
    };
    el.onlostpointercapture=()=>{keys.delete(el.dataset.bind);el.classList.remove('pressed')};
  }
  const stick=$('stick');
  stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);start();cruise(false);steer(e)};
  function steer(e){
    if(!stick.hasPointerCapture(e.pointerId))return;
    const r=stick.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
    const m=Math.max(.33,Math.hypot(x,y));joyX=x/m;joyY=-y/m;
    $('nub').style.transform='translate('+(joyX*35)+'px,'+(-joyY*35)+'px)';
  }
  stick.onpointermove=steer;stick.onlostpointercapture=()=>{joyX=joyY=0;$('nub').style.transform=''};
  $('world').onpointerdown=e=>{
    if(document.body.classList.contains('clean')){hide();return}
    pointer=e.pointerId;$('world').setPointerCapture(pointer);lastX=e.clientX;lastY=e.clientY;
  };
  $('world').onpointermove=e=>{
    if(pointer!==e.pointerId)return;
    const x=e.clientX-lastX,y=e.clientY-lastY;
    if(walk.active)walk.look(x,y);
    else if(x||y){drag=angle(drag-x*.006);dragY=clamp(dragY+y*.004,-.62,1.04)}
    lastX=e.clientX;lastY=e.clientY;
  };
  $('world').onlostpointercapture=()=>{pointer=null};

  function hit(P,b,r){
    return P.y<b.h+r&&P.y>(b.b??-10)-r&&Math.abs(P.x-b.x)<b.w+r&&Math.abs(P.z-b.z)<b.d+r;
  }
  function move(dt){
    $('roofAction').style.display=!tour&&walk.roofAt(pos)?'flex':'none';
    prior.copy(pos);
    const down=(...s)=>Number(s.some(k=>keys.has(k)));
    power=damp(power,down('ShiftLeft','ShiftRight'),5,dt);
    let near=0;
    if(tour){
      const nearTurn=nav.curve.getTangentAt(progress).dot(nav.curve.getTangentAt(Math.min(1,progress+.024)));
      speed=damp(speed,(18+18*nearTurn+power*18)*clamp((1-progress)*48,.3,1),2.7,dt);
      progress=Math.min(1,progress+speed*dt/pathLen);
      nav.curve.getPointAt(progress,pos);
      const q=nav.curve.getTangentAt(Math.min(1,progress+.006));
      const turn=angle(Math.atan2(q.x,-q.z)-yaw);
      twist=clamp(turn*7,-2.2,2.2);yaw+=turn*(1-Math.exp(-8*dt));
      lift=q.y*speed;
      if(progress>=1){speed=0;lift=0;cruise(false);notify('抵达港湾 · 可自由探索')}
    }else{
      const forward=clamp(down('KeyW','ArrowUp')-down('KeyS','ArrowDown')+joyY,-1,1);
      const side=clamp(down('KeyD','ArrowRight')-down('KeyA','ArrowLeft')+joyX,-1,1);
      const up=clamp(down('KeyE','Space')-down('KeyQ','ControlLeft'),-1,1);
      const targetSpeed=forward<0?forward*19:(forward||power*.82)*(35+power*42);
      speed=damp(speed,targetSpeed,forward===0?1.8:2.75,dt);
      twist=damp(twist,side*(1.91-.33*power),8,dt);
      yaw+=twist*dt;
      lift=damp(lift,up*(20+14*power),5,dt);
      delta.set(Math.sin(yaw)*speed,lift,-Math.cos(yaw)*speed).multiplyScalar(dt);
      const nearby=colliders.filter(b=>Math.abs(pos.x-b.x)<b.w+10&&Math.abs(pos.z-b.z)<b.d+10);
      for(const coord of ['x','z','y']){
        pos[coord]=clamp(pos[coord]+delta[coord],coord==='y'?1.52:-650,coord==='y'?287:650);
        if(nearby.some(b=>hit(pos,b,3.2)))pos[coord]=prior[coord];
      }
      for(const b of nearby){
        if(pos.y>b.h+7)continue;
        const gap=Math.max(Math.abs(pos.x-b.x)-b.w,Math.abs(pos.z-b.z)-b.d);
        near=Math.max(near,clamp(1-gap/18,0,1));
      }
    }
    motion.subVectors(pos,prior).multiplyScalar(1/dt);
    const actual=Math.min(1,motion.length()/77);
    roll=damp(roll,-.18*twist*(.29+actual),5,dt);
    craft.group.position.copy(pos);
    craft.group.position.y+=.085*Math.sin(t*1.75)+.035*Math.sin(t*3.6);
    craft.group.rotation.set(lift*.0056-power*.036,-yaw,roll,'YXZ');craft.update(t,power,actual);
    craft.group.visible=mode!==1;
    camYaw+=angle(yaw-camYaw)*(1-Math.exp(-dt*(mode===1?13:7)));
    const portrait=clamp(1.2-camera.aspect,0,.85);
    let back=mode===1?0:(mode===2?13:8.55)+portrait*4.9+power*.84;
    if(pointer===null){drag*=Math.exp(-4.3*dt);dragY*=Math.exp(-4.3*dt)}
    const az=camYaw+drag, rise=Math.atan(mode===2?.35:.282);
    let high=mode===1?.56:back*Math.sin(rise+dragY)/Math.cos(rise);
    back*=Math.cos(rise+dragY)/Math.cos(rise);
    camPos.set(-Math.sin(az)*back,high,Math.cos(az)*back).add(pos);
    camPos.y=Math.max(.75,camPos.y);
    // Prevent the chase camera going inside a tower when reversing.
    if(mode!==1){
      const b=colliders.find(b=>hit(camPos,b,1.08));
      if(b){
        while(camPos.distanceTo(pos)>.5&&hit(camPos,b,1.08))camPos.lerp(pos,.1);
        if(camPos.distanceTo(pos)<4.9)craft.group.visible=false;
      }
    }
    camera.position.copy(camPos);camera.position.y+=.044*Math.sin(1.77*t);
    const pitch=mode===1?-.013:mode===2?-.165:-.077;
    const tilt=mode===1?dragY:Math.atan2(camPos.y-pos.y,back)-rise;
    camera.rotation.set(pitch-tilt+lift*.0022+Math.sin(t*2)*.0018,-az,roll*.34,'YXZ');
    camera.fov=(mode===1?72:63)+portrait*17+power*11+actual*3;
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    glint=Math.max(0,glint-dt*1.8);
    if(index<nav.gates.length&&pos.distanceTo(nav.gates[index])<8.2){
      index++;nav.choose(index);glint=.94;
      const finish=index===nav.gates.length;
      audio.chime(finish);fx.burst(pos,finish);
      notify(finish?'全航线完成 · 08 / 08':'航标已点亮  ·  0'+index+' / 08');
    }
    audio.update(actual,power,near);
    $('speed').textContent=String(Math.round(actual*77*3.6)).padStart(3,'0');
    $('ticks').firstElementChild.style.width=(3+actual*97)+'%';
    $('altitude').textContent=String(Math.round(pos.y)).padStart(3,'0');
    nav.draw(pos,camYaw,index,camera,dt);fx.update(t,dt,pos,yaw,motion,power);
  }
  walk.enter(market);pos.copy(walk.car);
  let last=performance.now(),lastXrayDraw=0;
  function updateXrayDom(now){
    if(!xrayOpen||now-lastXrayDraw<220)return;
    lastXrayDraw=now;
    const s=tierCtrl.stats(),wt=guard.snapshot(),wk=walk.telemetry();
    const w=$('world').width,h=$('world').height;
    const info=film.stats();
    const set=(id,val)=>{const el=$(id);if(el)el.textContent=val;};
    set('xTier',s.label+' ('+s.tier+') · 缩放 '+Math.round(s.scale*100)+'%');
    set('xRes',w+'×'+h+' · '+s.fpsMean+' FPS（P50 '+s.p50Ms+' / P95 '+s.p95Ms+' ms）');
    set('xDraw',info.calls+' DC · '+info.triangles.toLocaleString()+' 三角面');
    set('xFx','雨丝 '+fx.rainSegments+' · 镜像 '+(water.mirrorEnabled?'开':'关')+' · 光柱 '+(film.opticsEnabled?'开':'关'));
    set('xTakeover',wt.mode+' · 接管 '+wt.takeoverCount+' 次 · 防重播 '+wk.voice.suppressedCount+' · 防重记 '+wt.suppressedMemoryCount);
    set('xStory','主线 '+wk.quest+'/3 · 电报 '+wk.signal+'/3 · 事件 '+wk.eventsCount+' 条'+(wk.ending?' · 结局 '+wk.ending:''));
    set('xVoice',wk.voice.status+'（已播 '+wk.voice.playCount+' 次'+(wk.talkingName?' · 对话 '+wk.talkingName:'')+'）');
    const trustText=wk.peopleTrust.map(p=>p.name+(p.trust?'+'+p.trust:'')).join(' / ');
    set('xMemory',trustText+(wk.memories.length?' ｜ 自由记忆 '+wk.memories.map(m=>m.name||('#'+m.id+':'+m.turns+'轮')).join('、'):''));
  }
  window.__MISTPORT_DEBUG__={
    setTier(id){return tierCtrl.setTier(id,'api')},
    setXray,
    telemetry(){
      const info=film.stats();
      return {
        perf:tierCtrl.recordTelemetry({
          scene:'special/mistport-v8',backend:'WebGL2',device:gpuRenderer||navigator.userAgent,
          cssWidth:innerWidth,cssHeight:innerHeight,bufferWidth:$('world').width,bufferHeight:$('world').height,
          draws:info.calls,triangles:info.triangles,
          notes:'rainSegments='+fx.rainSegments+',mirror='+water.mirrorEnabled+',optics='+film.opticsEnabled
        }),
        takeover:guard.snapshot(),
        walk:walk.telemetry()
      };
    }
  };
  function frame(now){
    const real=(now-last)/1000;last=now;
    if(!paused&&!document.hidden){
      const dt=clamp(real,.001,.0667);t+=dt;
      if(landing||walk.active){
        if(landing)landingFrame(dt);
        else walk.update(t,dt,keys,joyX,joyY);
        glint=0;fx.update(t,dt,pos,yaw,motion.setScalar(0),0);
      }else move(dt);
      const eye=walk.active?camera.position:pos;
      city.update(t,eye);traffic(t,eye);whales(t);
      const terminal=port.update(t,dt,camera,walk.phase);
      market.deck.wet.value=fx.wet;
      const deck=market.update(t,dt,camera,walk.talking)||terminal;
      puddle.update(t,$('world').height,walk);
      $('splash').hidden=!walk.street||!walk.rain;
      water.update(renderer,camera,t,deck,mirrorFloors);
      const portrait=!!walk.talking&&!walk.talking.object;
      if(portrait!==faceView){faceView=portrait;resize()}
      film.render(scene,camera,t,power,glint,(walk.active?walk.rain:mode===1?1:.47)*fx.rain,portrait);
      if(first){first=false;$('cover').style.opacity=0;setTimeout(()=>$('cover').remove(),800)}
      tierCtrl.sampleFrame(real*1000);
      updateXrayDom(now);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
init().catch(e=>{console.error(e);$('loading').textContent='城市载入失败，请使用支持 WebGL 2 的浏览器重新打开。'});
