import * as T from './runtime.js';
import {OrbitControls} from './runtime.js';
import {gallery,plinth} from './case.js';
import {loadArtifact,names,titles,notes} from './artifact.js';

const $=s=>document.querySelector(s);
const canvas=$('#view'),booth=$('#booth'),loading=$('#loading'),sheet=$('dialog');
const amount=$('#amount'),intro=$('#story').innerHTML;
const nav=[...document.querySelectorAll('button[data-mode]')];
const V=T.Vector3, tau=2*Math.PI;
const compact=matchMedia('(pointer:coarse)').matches||innerWidth<760;
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const homeAngle=.22;
const text=(q,s)=>{$(q).textContent=s};
const smooth=t=>t*t*(3-2*t);
const clamp=T.MathUtils.clamp;
const lerp=T.MathUtils.lerp;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const svg='http://www.w3.org/2000/svg';
for(let i=0;i<60;i++){
  const l=document.createElementNS(svg,'path');
  l.setAttribute('d','M41 10v'+(i%5?3:7));
  l.setAttribute('opacity',i%5?'.48':'1');
  l.setAttribute('transform','rotate('+i*6+' 41 41)');
  $('#ticks').append(l);
}

async function init(){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
  const scene=new T.Scene();
  const {parts,counts,rest,bounds,offsets,total,opened,res}=await loadArtifact(scene,compact);
  text('#loading span','正在布光');
  const room=gallery(renderer,scene,compact),showStand=plinth(scene,parts);
  const camera=new T.PerspectiveCamera(28,1,.002,2);
  const rig=camera.clone(),orbit=new OrbitControls(rig,canvas);
  orbit.enableDamping=!reduce.matches;orbit.dampingFactor=.14;orbit.rotateSpeed=.73;orbit.zoomSpeed=1.02;
  orbit.zoomToCursor=true;orbit.screenSpacePanning=true;
  orbit.minDistance=.024;orbit.maxDistance=.85;orbit.maxTargetRadius=.092;
  orbit.autoRotateSpeed=.65;
  const ray=new T.Raycaster(),ndc=new T.Vector2();
  let mode='whole',item=-1,pan=null,split=0,motion=null,side=0,light=null;
  let width=0,height=0,portrait=false,base=0,id=0,last=0,dirty=true;
  let view=null,spin=false;
  let drawing=false;
  const tick=()=>{if(!drawing&&!id&&!document.hidden)id=requestAnimationFrame(draw)};
  const isSolo=()=>mode==='split'&&item>=0;
  const isMacro=()=>mode==='macro';
  const isOpen=()=>mode==='split';
  const face=()=>[.18,-.18,.24,.19,.35][item]??homeAngle;
  const panelHeight=()=>mode==='whole'?240:isOpen()&&!isSolo()?322:285;
  function cameraPose(detail=isMacro()){
    const solo=isSolo();
    const box=solo?bounds[item].clone().translate(offsets[item].clone().multiplyScalar(split)):isOpen()?opened:total;
    const target=box.getCenter(new V()),size=box.getSize(new V());
    const col=portrait?.92:.61;
    const row=portrait?Math.max(.24,(height-panelHeight())/height):(solo?.78:isOpen()?.711:.683);
    const a=size.x+.012, b=size.y+.013;
    const w=solo?a:Math.max(a,.158), h=solo?b:b+.009;
    const fit=Math.max(w/(col*width/height),h/row)/(2*Math.tan(14*Math.PI/180));
    let distance=fit, yaw=solo?face():homeAngle, elev=solo?.23:isOpen()?.075:.125;
    if(!solo)target.y-=.005;
    if(detail){
      const at=bounds[item],center=at.getCenter(new V());
      const f=[[.33,.61],[.18,.54],[.33,.43],[.77,.573],[.60,.41]][item];
      center.x=lerp(at.min.x,at.max.x,f[0]);
      center.y=lerp(at.min.y,at.max.y,f[1]);
      center.z=at.max.z-.004;
      target.copy(center);
      distance=fit*(portrait?.37:.32);yaw=face();elev=.08;
      if(item===1){yaw=-.42;elev=.17;if(!portrait)distance=fit*.265}
    }
    return {distance,yaw,elev,target};
  }
  function place(to){
    orbit.target.copy(to.target);
    rig.position.setFromSphericalCoords(to.distance,Math.PI/2-to.elev,to.yaw).add(orbit.target);
  }
  function current(){
    return {target:orbit.target.clone(),distance:orbit.getDistance(),yaw:orbit.getAzimuthalAngle(),elev:Math.PI/2-orbit.getPolarAngle()};
  }
  function animate(to,ms){
    pan={from:current(),to,at:performance.now(),duration:reduce.matches?0:ms};
    orbit.cursor.copy(to.target);
    tick();
  }
  function resize(){
    if(!canvas.clientWidth||!canvas.clientHeight)return;
    width=canvas.clientWidth;height=canvas.clientHeight;
    portrait=getComputedStyle($('.touch')).display!=='none';
    const pixels=compact?1550000:3700000;
    const ratio=Math.min(2,devicePixelRatio,Math.sqrt(pixels/(width*height)));
    renderer.setDrawingBufferSize(width,height,ratio);
    rig.aspect=width/height;
    const bottom=panelHeight()-39;
    const cy=portrait?Math.max(.21,((height-bottom)*.5+12)/height):.412;
    const cx=portrait?.5:width<1050?.638:.596;
    rig.setViewOffset(width,height,width*(.5-cx),height*(.5-cy),width,height);
    const pose=cameraPose();
    base=isMacro()?cameraPose(false).distance:pose.distance;
    if(!view){
      place(pose);orbit.cursor.copy(pose.target);orbit.update();
    }else{
      const now=current();now.distance*=pose.distance/view.distance;place(now);
      if(pan)pan.to=pose;
    }
    view=pose;tick();
  }
  function setSpin(on){
    spin=on;
    $('#spin').setAttribute('aria-pressed',String(on));
    $('#spin span').textContent=on?'暂停':'转台';
    orbit.autoRotate=on;tick();
  }
  function labels(){
    booth.dataset.mode=mode;
    nav.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
    text('#topic',item>=0?titles[item]:isOpen()?'四缝 · 五件':'脊上回眸');
    $('#story').innerHTML=item>=0?notes[item]:isOpen()?'点选任一件，单独翻看切面。<br>再合起来，看鳞纹如何相接。':intro;
    text('#split span',isOpen()?'一键合拢':'拆成五件');
    $('#spread').hidden=!isOpen()||isSolo();
    $('#seek').hidden=mode!=='whole';
    const picker=$('#picker');
    picker.hidden=mode==='whole';
    picker.replaceChildren();
    if(!picker.hidden){
      const namesShown=[isMacro()?'全貌':'全部',...names];
      namesShown.forEach((word,index)=>{
        const b=document.createElement('button');
        b.textContent=word;
        b.setAttribute('aria-pressed',String(item===index-1));
        b.onclick=()=>select(index===0&&isMacro()?'whole':mode,index-1);
        picker.append(b);
      });
    }
  }
  function select(next,index=-1,instant=false){
    const was=isOpen(),oldPose=current();
    const seek=mode==='whole'&&next==='macro'&&index===1;
    setSpin(false);
    mode=next;item=index;
    if(isSolo()&&(!was||motion)) {motion=null;spread(1)}
    labels();resize();
    const pose=cameraPose();
    if(was!==isOpen()||instant)motion={from:split,to:isOpen()?1:0,at:performance.now(),duration:instant||reduce.matches?0:1050};
    if(was&&isOpen()&&index<0)pose.yaw=oldPose.yaw;
    parts.forEach((p,i)=>p.visible=!isSolo()||i===item);
    dirty=true;
    place(oldPose);orbit.update();
    animate(pose,instant?0:seek?1550:was!==isOpen()?1050:680);
  }
  function spread(value){
    split=value;
    for(const [i,p] of parts.entries())p.position.copy(rest[i]).addScaledVector(offsets[i],split);
    amount.value=Math.round(split*100);
    text('#spread output',amount.value+'%');
    dirty=true;
  }
  amount.oninput=()=>{
    motion=null;
    setSpin(false);
    spread(Number(amount.value)/100);
  };
  amount.onchange=()=>{if(!split)select('whole')};
  function draw(time){
    id=0;drawing=true;
    const dt=Math.min(.065,(time-last)/1000);
    last=time;
    const progress=effect=>effect.duration?clamp((time-effect.at)/effect.duration,0,1):1;
    if(motion){
      const u=progress(motion);
      spread(lerp(motion.from,motion.to,smooth(u)));
      if(u>=1)motion=null;
    }
    if(pan){
      const u=progress(pan),t=smooth(u),{from,to}=pan;
      place({distance:lerp(from.distance,to.distance,t),elev:lerp(from.elev,to.elev,t),
        yaw:from.yaw+wrap(to.yaw-from.yaw)*t,target:from.target.clone().lerp(to.target,t)});
      if(u>=1)pan=null;
    }
    if(light){
      const u=progress(light);
      side=lerp(light.from,light.to,smooth(u));room.setLight(side);
      if(u>=1)light=null;
    }
    const moving=orbit.update(dt);
    const distance=orbit.getDistance();
    camera.copy(rig);
    // Keep the lens outside the object when the view tightens to a glaze detail.
    if(distance<.165){
      camera.position.sub(orbit.target).setLength(.165).add(orbit.target);
      camera.zoom=.165/distance;camera.updateProjectionMatrix();
    }
    showStand(orbit.getPolarAngle(),split,isSolo());
    if(dirty){renderer.shadowMap.needsUpdate=true;dirty=false}
    const deg=((orbit.getAzimuthalAngle()-homeAngle)/tau*360+720)%360;
    $('#ticks').setAttribute('transform','rotate('+(-deg)+' 41 41)');
    text('#dial output',Math.round(deg)%360+'°');
    text('#scale',(base/distance).toFixed(1)+'×');
    booth.classList.toggle('closeup',base/distance>1.35);
    renderer.render(scene,camera);
    drawing=false;
    if((moving&&orbit.enableDamping&&!reduce.matches)||pan||motion||light||spin)tick();
  }

  nav.forEach(b=>b.onclick=()=>select(b.dataset.mode,b.dataset.mode==='macro'?3:-1));
  const toggle=()=>select(isOpen()?'whole':'split');
  $('#split').onclick=toggle;
  $('#seek').onclick=()=>select('macro',1);
  $('#reset').onclick=()=>{setSpin(false);animate(cameraPose(),680)};
  $('#spin').onclick=()=>{pan=null;setSpin(!spin)};
  $('#dial').onclick=()=>{
    setSpin(false);
    const pose=current();pose.yaw+=Math.PI;
    animate(pose,1280);
  };
  $('#light').onclick=()=>{
    const target=$('#light').getAttribute('aria-pressed')==='true'?0:1;
    $('#light').setAttribute('aria-pressed',String(!!target));text('#light span',target?'侧光':'柔光');
    light={at:performance.now(),from:side,to:target,duration:reduce.matches?0:680};tick();
  };
  function zoom(factor){
    setSpin(false);
    const pose=current();
    pose.distance=clamp((pan?.to.distance||pose.distance)*factor,orbit.minDistance,orbit.maxDistance);
    animate(pose,245);
  }
  $('#in').onclick=()=>zoom(.76);$('#out').onclick=()=>zoom(1/.76);
  orbit.addEventListener('start',()=>{pan=null;setSpin(false)});
  orbit.addEventListener('change',tick);
  let down=null,tap=null;
  canvas.addEventListener('pointerdown',e=>{down=e.isPrimary&&e.button===0?e:null});
  canvas.addEventListener('pointercancel',()=>{down=null;tap=null});
  canvas.addEventListener('pointerup',e=>{
    if(!down||Math.hypot(e.clientX-down.clientX,e.clientY-down.clientY)>5||motion)return;
    down=null;
    const rect=canvas.getBoundingClientRect();
    ndc.set(2*(e.clientX-rect.left)/width-1,1-2*(e.clientY-rect.top)/height);
    ray.setFromCamera(ndc,camera);
    const hit=ray.intersectObjects(parts.filter(p=>p.visible),false)[0];
    if(!hit)return;
    if(mode==='whole'&&hit.object===parts[1]){
      select('macro',1);tap=null;return;
    }
    if(isOpen()&&!isSolo()){
      select('split',parts.indexOf(hit.object));tap=null;return;
    }
    if(tap&&e.timeStamp-tap.timeStamp<335&&Math.hypot(e.clientX-tap.clientX,e.clientY-tap.clientY)<18){
      const pose=current();
      pose.target.copy(hit.point);pose.distance=Math.max(.032,Math.min(.105,pose.distance*.4));
      animate(pose,475);tap=null;
    }else tap=e;
  });
  const showInfo=()=>{setSpin(false);sheet.showModal()};
  $('#status').onclick=showInfo;
  sheet.addEventListener('click',e=>{
    const b=sheet.getBoundingClientRect();
    if(e.target===sheet&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))sheet.close();
  });
  if(!document.fullscreenEnabled)$('#full').hidden=true;
  $('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
  window.addEventListener('keydown',e=>{
    if(sheet.open||e.altKey||e.ctrlKey||e.metaKey||e.target===amount)return;
    if(e.code==='KeyR')$('#reset').click();
    if(e.key==='Escape'&&mode!=='whole')select('whole');
    if(e.code==='Space'&&!e.target.closest('button,a')){e.preventDefault();toggle()}
    if(e.key==='+'||e.key==='=')zoom(.78);
    if(e.key==='-')zoom(1/.78);
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();pan=null;setSpin(false);orbit.rotateLeft(e.key==='ArrowLeft'?.15:-.15);tick();
    }
  });
  text('#provenance','格物工坊从屋脊走兽与螭吻取形，创作了这件青釉雕塑。主兽向下望，小兽却转过头去。两道视线，从同一条屋脊上分开。作品由人机协同创作。');
  text('#size','123.67 × 90.80 × 33.51 mm');
  text('#triangles',counts.reduce((a,b)=>a+b,0).toLocaleString('en-US')+' 个三角面');
  text('#surface',res+' px 色彩与法线，2K 粗糙度、遮蔽与釉层');
  text('#status','展签 ＋　'+(res/1024)+'K 青釉');
  const observer=new ResizeObserver(resize);
  observer.observe(canvas);resize();
  function fromLocation(instant){
    const part=/^#part-([1-5])$/.exec(location.hash);
    if(part)select('split',Number(part[1])-1,instant);
    else if(location.hash==='#split')select('split',-1,instant);
    else if(location.hash==='#watcher')select('macro',1,instant);
    else if(location.hash==='#label')showInfo();
    else if(location.hash==='#macro')select('macro',3,instant);
    else if(!instant)select('whole');
  }
  fromLocation(true);
  window.addEventListener('hashchange',()=>fromLocation(false));
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){cancelAnimationFrame(id);id=0}else tick();
  });
  window.addEventListener('pagehide',e=>{
    if(e.persisted)return;
    observer.disconnect();cancelAnimationFrame(id);orbit.dispose();
    const resources=new Set();
    scene.traverse(obj=>{
      if(obj.geometry)resources.add(obj.geometry);
      if(!obj.material)return;
      resources.add(obj.material);
      for(const value of Object.values(obj.material))if(value?.isTexture)resources.add(value);
    });
    for(const res of resources){res.dispose();res.image?.close?.()}
    room.dispose();renderer.dispose();
  });
  await renderer.compileAsync(scene,camera);
  tick();
  requestAnimationFrame(()=>{
    loading.style.opacity='0';
    setTimeout(()=>loading.remove(),360);
  });
}
init().catch(error=>{
  console.error(error);
  loading.innerHTML='<div><strong>檐兽</strong><p>暂时无法装配展品。请用启用硬件加速的浏览器打开完整展台。</p><button onclick="location.reload()">重新装配</button></div>';
});
