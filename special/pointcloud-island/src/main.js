import {PRESETS,buildVolumetricIsland,sampleIslandGroundY,extractImageDataFromSource} from './depth-engine.js';
import {buildColoredPLY,buildWatertightSTL,buildLayeredAcrylicSVG} from './exporters.js';
import {IslandSoundEngine} from './audio.js';
import {Renderer,shade} from './renderer.js';
const $=id=>document.getElementById(id),all=sel=>Array.from(document.querySelectorAll(sel));
const icons={
 mute:'M3 9h4l5-4v14l-5-4H3z M17 10l5 5m0-5-5 5',
 audio:'M2 9h4l5-4v14l-5-4H2z M15 8q4 4 0 8m3-11q7 7 0 14',
 expand:'M4 10V4h6m4 0h6v6m0 4v6h-6M4 14v6h6',
 sliders:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 dots:'M13.5 4a1.5 1.5 0 1 0-3 0 1.5 1.5 0 0 0 3 0 M5 8h.1M19 8h.1M5 16h.1M19 16h.1M12 20h.1M14 12a2 2 0 1 0-4 0 2 2 0 1 0 4 0',
 stack:'M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
 cube:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10',
 walk:'M13 5a1.6 1.6 0 1 0 0-3.2A1.6 1.6 0 1 0 13 5M6 13l2-4 5-1.5 3 5 4 .7M13 8l-2 7 5 2 1 5M11 15l-2 4-5 2',
 orbit:'M19 6l2 4-5 .5M20.6 10C17 2 1 6 2 13s17 8 20 0 M14 12a2 2 0 1 0-4 0 2 2 0 1 0 4 0',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',close:'M6 6l12 12M6 18 18 6',
 target:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 2v5m0 10v5M2 12h5m10 0h5',
 play:'M6 4l13 8-13 8z',pause:'M7 5h3v14H7zm7 0h3v14h-3z',skip:'M4 5l11 7-11 7zM19 5v14',
 left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',up:'M5 15l7-7 7 7',down:'M5 9l7 7 7-7',
 brush:'M9 14 19 3q1-1 2 0t0 2L11 16M9 14a3 3 0 0 0-5 2q0 3-2 4c7 1 10-1 9-4z',
 help:'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0M9 9a3 3 0 1 1 5.1 2.1Q12 12 12 14m0 3h.1',
 back:'M9 5l-7 7 7 7M3 12h15a3 3 0 0 0 3-3V6'
};
function setIcon(b,k){
 if(b.dataset.current===k)return;
 b.dataset.current=k;
 b.querySelector('svg')?.remove();
 b.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 24 24"><path '+(['play','pause'].includes(k)?'fill="currentColor" ':'')+'d="'+icons[k]+'"/></svg>');
}
all('[data-icon]').forEach(b=>setIcon(b,b.dataset.icon));
$('mark').innerHTML=Array.from({length:44},(_,i)=>{
 const a=2.399963*i,r=3.04*Math.sqrt(i),x=24+Math.cos(a)*r,y=24+Math.sin(a)*r;
 return '<circle cx="'+x.toFixed(2)+'" cy="'+y.toFixed(2)+'" r="'+(1.65-.017*i).toFixed(2)+'"/>';
}).join('');
const query=new URLSearchParams(location.search);
const canvas=$('glCanvas'),renderer=new Renderer(canvas,true),sound=new IslandSoundEngine();
const N=169,edits=new Float32Array(N*N);
const s={view:'cloud',home:[0,0],yaw:0,pitch:0,zoom:1,day:false,print:1,playing:false,auto:false,sculpt:0,clean:query.get('clean')==='1',panel:null,walk:{},panX:0,panY:0};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const keys=new Set(),pointers=new Map();
let source,field,revision=0,notice,edited=false,manual=false,last=0,raf=0,settle,drag,lastTap=0,refresh,zooming=false;
const quality=()=>!!renderer.gpu&&!renderer.gpu.lost;
const viewIds=['cloud','solid','crystal','roam'];
const ranges={Size:'size',Div:'divisionism',Relief:'reliefScale',Morph:'morph'};
function say(text){
 $('toast').textContent=text;$('toast').hidden=false;clearTimeout(notice);
 notice=setTimeout(()=>$('toast').hidden=true,2700);
}
function pct(el){
 el.style.setProperty('--pct',((el.value-el.min)/(el.max-el.min)*100)+'%');
}
function progress(){
 const el=$('rngPrint');el.value=Math.round(s.print*1000);pct(el);
 $('outPrint').textContent=Math.round(s.print*100)+'%';
 $('timeline').hidden=s.print>=1;
 const btn=$('btnReplayPrint');
 setIcon(btn,s.playing?'pause':'play');
 $('playLabel').textContent=s.playing?'暂停打印':s.print<1?'继续打印':'点云打印';
}
function pressed(el,state){el.setAttribute('aria-pressed',String(!!state))}
function sync(){
 const roam=s.view==='roam',open=s.panel;
 for(const [key,val] of Object.entries({roam,clean:s.clean,day:s.day,panel:open,sculpt:s.sculpt}))document.body.classList.toggle(key,!!val);
 $('drawer').hidden=!open;
 for(const [id,section] of [['controls','adjust'],['save','exports'],['brand','intro']]){
   $(section).hidden=section!==open;$(id).setAttribute('aria-expanded',String(open===section));
 }
 $('roamHud').hidden=!roam;$('sculptBanner').hidden=!s.sculpt;
 $('brush').hidden=true;
 $('statsBadge').textContent=field.particleCount.toLocaleString('en-US')+' 颗彩点　·　'+(quality()?'WebGL 2':'Canvas');
 for(const [attr,value] of Object.entries({view:s.view,preset:source.id,shape:s.islandShape,glyph:s.fine?'fine':s.voxel?'voxel':'sphere',theme:s.day?'day':'night'}))
   all('[data-'+attr+']').forEach(b=>pressed(b,b.dataset[attr]===value));
 pressed($('auto'),s.auto);pressed($('btnInvertDepth'),s.invertDepth);pressed($('upload'),source.id==='custom');
 pressed($('raise'),s.sculpt>0);pressed($('lower'),s.sculpt<0);
 $('zhTitleLabel').textContent=source.name;$('enTitleLabel').textContent=source.en;
 $('author').textContent=source.artist+(source.year?'   ·   '+source.year:'');
 $('serial').textContent=source.id==='custom'?'+':'0'+(1+PRESETS.indexOf(source));
 for(const [k,prop] of Object.entries(ranges)){
   const value=k==='Morph'&&s.view==='solid'?0:s[prop],el=$('rng'+k);el.value=Math.round(100*value);pct(el);
   $('out'+k).textContent=k==='Size'||k==='Relief'?value.toFixed(2)+'×':Math.round(value*100)+'%';
 }
 progress();
}
function draw(moving=false){
 if(!field)return;
 const width=Math.max(2,innerWidth),height=Math.max(2,innerHeight),gpu=quality()&&s.view!=='solid'&&s.morph>=.84;
 const limit=moving?(gpu?1950000:450000):(gpu?5100000:2700000);
 const ratio=Math.min(Math.sqrt(limit/(width*height)),moving?Math.min(1.35,devicePixelRatio||1):Math.max(1.65,Math.min(2.25,devicePixelRatio||1)));
 renderer.draw(field,s,Math.round(width*ratio),Math.round(height*ratio));
 $('loading').hidden=true;
}
function schedule(){
 if(!raf&&!manual&&!document.hidden)raf=requestAnimationFrame(loop);
}
function repaint(){sync();schedule()}
function loop(now){
 raf=0;if(manual||document.hidden)return;
 const dt=last?clamp((now-last)*.001,0,.15):0;last=now;
 step(dt);
 const live=s.playing||s.auto||s.view==='roam'&&(keys.size||s.walk.jumping)||pointers.size;
 draw(!!live||zooming);
 if(live)schedule();else last=0;
}
function step(dt){
 if(s.playing){
   const old=s.print;
   s.print=Math.min(1,old+dt/9);
   if(s.print>=1)s.playing=false;
   if(s.print>old&&!manual)sound.triggerRainDroplet(s.print);
   progress();
 }
 if(s.auto&&s.view!=='roam')s.yaw+=dt*.184;
 if(s.view==='roam')walk(dt);
}
function rebuild(){
 clearTimeout(refresh);refresh=0;edited=false;
 field=shade(buildVolumetricIsland(source,{...s,gridSize:N,sculptDelta:edits}));
 if(s.view==='roam')s.walk.y=sampleIslandGroundY(field,s.walk.x,s.walk.z)+.162;
 repaint();
}
function rebuildSoon(){
 edited=true;clearTimeout(refresh);refresh=setTimeout(rebuild,105);
}
function params(){
 Object.assign(s,{islandShape:source.shape,size:.32,fine:true,morph:1,divisionism:source.id==='custom'?.18:.45,reliefScale:1,invertDepth:false,voxel:false});
}
function resetCamera(){
 s.yaw=s.home[0];s.pitch=s.home[1];s.zoom=1;s.auto=false;s.panX=0;s.panY=0;
 if(s.view==='roam')spawn();
}
function load(p,replay=false){
 source=p;revision++;edits.fill(0);keys.clear();
 Object.assign(s,{view:'cloud',print:replay?0:1,playing:replay,home:p.angle,sculpt:0,panel:null});
 params();resetCamera();sound.setRoamMode(false);rebuild();
}
function switchArt(id,replay=false){
 const p=PRESETS.find(t=>t.id===id);
 if(p)load(p,replay);
}
function cycle(d){
 const i=PRESETS.indexOf(source);
 load(PRESETS[i<0?(d>0?0:PRESETS.length-1):(i+d+PRESETS.length)%PRESETS.length]);
}
function spawn(){
 const [x,z,yaw,pitch]=source.walk;
 s.walk={x,z,y:sampleIslandGroundY(field,x,z)+.162,vy:0,jump:0,jumping:false,bob:0};
 s.yaw=yaw;s.pitch=pitch;
}
function setView(mode){
 if(!viewIds.includes(mode))return;
 const old=s.view;
 s.view=mode;s.sculpt=0;s.panel=null;s.playing=false;s.print=1;s.auto=false;
 keys.clear();sound.setRoamMode(mode==='roam');
 if(mode==='roam')spawn();
 else if(old==='roam'||mode!==old)resetCamera();
 if(mode!=='solid'&&mode!=='roam')s.morph=1;
 repaint();
}
function walk(dt){
 const w=s.walk,forward=Number(keys.has('forward'))-Number(keys.has('back')),side=Number(keys.has('right'))-Number(keys.has('left'));
 const speed=Math.hypot(forward,side);
 if(speed){
   const t=.27*dt/speed,a=Math.sin(s.yaw),b=Math.cos(s.yaw);
   const x=w.x+(side*b-forward*a)*t,z=w.z-(forward*b+side*a)*t;
   const k=Math.round((z+.96)/field.spacing)*N+Math.round((x+.96)/field.spacing);
   if(Math.max(Math.abs(x),Math.abs(z))<.943&&field.mask[k]>.4){
      w.x=x;w.z=z;w.bob+=dt*9;
      if(!w.jumping&&!manual)sound.triggerFootstep(.63);
   }
 }
 if(w.jumping){w.vy-=dt*2.9;w.jump+=w.vy*dt;if(w.jump<=0){w.jump=0;w.jumping=false}}
 w.y=sampleIslandGroundY(field,w.x,w.z)+.162+w.jump+.003*Math.sin(w.bob);
}
function setPrint(p){
 if(s.view!=='cloud')setView('cloud');
 s.print=clamp(+p||0,0,1);s.playing=false;s.sculpt=0;s.morph=1;repaint();
}
function play(){
 if(s.view!=='cloud')setView('cloud');
 s.panel=null;s.sculpt=0;s.morph=1;
 if(s.print>=1){s.print=0;resetCamera()}
 s.playing=!s.playing;repaint();
}
function drawer(name){
 s.panel=s.panel===name?null:name;
 if(s.panel==='adjust'&&s.view==='roam'){setView('cloud');s.panel='adjust'}
 if(s.panel){s.sculpt=0;s.auto=false;s.playing=false;$('drawer').scrollTop=0}
 repaint();
}
function clean(value){
 s.panel=null;s.sculpt=0;s.clean=value;repaint();
}
function zoom(factor){
 if(s.view==='roam')return;
 s.zoom=clamp(s.zoom*factor,.34,4.6);
 zooming=true;clearTimeout(settle);schedule();settle=setTimeout(()=>{zooming=false;schedule()},150);
}
function on(id,fn){$(id).addEventListener('click',fn)}
for(const p of PRESETS){
 const btn=document.createElement('button'),img=document.createElement('img');
 img.src='./art/'+p.id+'.webp';img.alt='';img.draggable=false;
 btn.className='tile';btn.dataset.preset=p.id;btn.title=p.name;btn.setAttribute('aria-label',p.name);
 btn.append(img);btn.addEventListener('click',()=>load(p));$('presetStrip').append(btn);
}
all('[data-view]').forEach(b=>b.onclick=()=>setView(b.dataset.view));
on('brand',()=>drawer('intro'));on('help',()=>drawer('intro'));on('controls',()=>drawer('adjust'));
on('save',()=>drawer('exports'));on('close',()=>drawer(null));
on('prev',()=>cycle(-1));on('next',()=>cycle(1));on('btnCleanView',()=>clean(true));
on('btnExitRoam',()=>setView('cloud'));on('btnReplayPrint',play);on('finish',()=>setPrint(1));
on('plus',()=>zoom(1.21));on('minus',()=>zoom(1/1.21));
on('reset',()=>{resetCamera();repaint()});
on('auto',()=>{s.auto=!s.auto;s.sculpt=0;repaint()});
on('btnSound',async()=>{
 try{
   const active=await sound.toggle();
   sound.setRoamMode(s.view==='roam');pressed($('btnSound'),active);
   setIcon($('btnSound'),active?'audio':'mute');
   if(!sound.ctx)say('此设备没有可用的音频输出');
 }catch{say('无法打开声音，请检查浏览器的音频权限')}
});
on('defaults',()=>{params();edits.fill(0);s.view='cloud';s.print=1;s.day=false;resetCamera();rebuild()});
all('[data-theme]').forEach(b=>b.onclick=()=>{s.day=b.dataset.theme==='day';repaint()});
all('[data-shape]').forEach(b=>b.onclick=()=>{s.islandShape=b.dataset.shape;rebuild()});
all('[data-glyph]').forEach(b=>b.onclick=()=>{s.fine=b.dataset.glyph==='fine';s.voxel=b.dataset.glyph==='voxel';s.size=s.fine?.32:.88;if(s.view==='solid'){s.view='cloud';s.morph=1}repaint()});
on('btnInvertDepth',()=>{s.invertDepth=!s.invertDepth;rebuild()});
$('rngPrint').oninput=e=>setPrint(+e.target.value/1000);
for(const [k,prop] of Object.entries(ranges)){
 $('rng'+k).oninput=e=>{
   s[prop]=+e.target.value/100;
   if(k==='Morph'){s.view=s.morph?'cloud':'solid';s.print=1;s.playing=false}
   if((k==='Size'||k==='Div')&&s.view==='solid'){s.view='cloud';s.morph=1}
   if(k==='Div'||k==='Relief'){sync();rebuildSoon()}else repaint();
 };
}
on('btnSculptToggle',()=>{setView('cloud');s.sculpt=1;repaint()});
on('raise',()=>{s.sculpt=1;repaint()});on('lower',()=>{s.sculpt=-1;repaint()});
on('btnResetSculpt',()=>{edits.fill(0);rebuild()});on('done',()=>{s.sculpt=0;if(edited)rebuild();repaint()});
function paintAt(e){
 const p=renderer.projection;if(!p)return;
 const rx=(e.clientX*canvas.width/innerWidth-p.ox)/p.focal,ry=(p.oy-e.clientY*canvas.height/innerHeight)/p.focal;
 const dx=-p.sy*p.cp+rx*p.cy-ry*p.sy*p.sp,dz=-p.cy*p.cp-rx*p.sy-ry*p.cy*p.sp,dy=-p.sp+ry*p.cp;
 for(let i=0;i<750;i++){
    const d=2.6+i*.005,x=p.cx+dx*d,z=p.cz+dz*d;
    if(Math.max(Math.abs(x),Math.abs(z))>.96)continue;
    const y=p.cy0+dy*d,fy=sampleIslandGroundY(field,x,z);
    if(y>fy+.006)continue;
    if(y<fy-.045)return;
    const a=Math.round((x+.96)/field.spacing),b=Math.round((z+.96)/field.spacing);
    if(field.mask[b*N+a]<.42)return;
    const sign=e.altKey||e.buttons===2?-1:s.sculpt;
    for(let j=Math.max(b-11,0);j<Math.min(N,b+12);j++)for(let i=Math.max(a-11,0);i<Math.min(N,a+12);i++){
       const k=j*N+i,delta=.025*sign*Math.exp(-((i-a)**2+(j-b)**2)/36);
       edits[k]=clamp(edits[k]+delta,-.72,.65);
    }
    edited=true;
    if(!refresh)refresh=setTimeout(()=>{refresh=0;rebuild()},130);
    return;
 }
}
const distance=()=>{const [a,b]=[...pointers.values()];return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
canvas.addEventListener('pointerdown',e=>{
 if(s.panel){drawer(null);return}
 canvas.setPointerCapture(e.pointerId);
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 drag={x:e.clientX,y:e.clientY,moved:pointers.size>1,start:performance.now(),pan:e.shiftKey||e.button===2};
 if(s.auto){s.auto=false;pressed($('auto'),false)}
 if(s.sculpt&&pointers.size===1)paintAt(e);
});
canvas.addEventListener('pointermove',e=>{
 if(s.sculpt){
   $('brush').hidden=false;$('brush').style.left=e.clientX+'px';$('brush').style.top=e.clientY+'px';
 }
 if(!pointers.has(e.pointerId)||!drag)return;
 const pos=pointers.get(e.pointerId),dx=e.clientX-pos.x,dy=e.clientY-pos.y;
 const old=pointers.size===2?distance():0;
 pos.x=e.clientX;pos.y=e.clientY;
 if(Math.hypot(pos.x-drag.x,pos.y-drag.y)>5)drag.moved=true;
 if(old){zoom(distance()/old);return}
 if(s.sculpt){if(pointers.size===1)paintAt(e);return}
 if(s.view==='roam'){
   s.yaw+=dx*.0042;s.pitch=clamp(s.pitch+dy*.0042,-1.27,1.3);
 }else if(drag.pan){
   s.panX=clamp(s.panX+dx/innerWidth,-.84,.84);s.panY=clamp(s.panY+dy/innerHeight,-.84,.84);
 }else{
   s.yaw-=dx*.006;s.pitch=clamp(s.pitch+dy*.005,.054,1.51);
 }
 schedule();
});
canvas.onpointerleave=()=>$('brush').hidden=true;
function release(e){
 if(!pointers.delete(e.pointerId))return;
 if(s.sculpt&&edited){clearTimeout(refresh);refresh=0;rebuild()}
 if(drag&&!drag.moved&&!pointers.size&&!s.sculpt&&e.type==='pointerup'){
    if(s.clean)clean(false);
    else if(performance.now()-lastTap<340){resetCamera();repaint();lastTap=0}
    else lastTap=performance.now();
 }
 if(!pointers.size)drag=null;
 schedule();
}
for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,release);
canvas.oncontextmenu=e=>e.preventDefault();
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-clamp(e.deltaY*(e.deltaMode?15:1),-240,240)*.00139))},{passive:false});
const moveMap={KeyW:'forward',ArrowUp:'forward',KeyS:'back',ArrowDown:'back',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right'};
all('[data-move]').forEach(b=>{
 b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys.add(b.dataset.move);schedule()};
 b.onpointercancel=b.onpointerup=b.onlostpointercapture=()=>{keys.delete(b.dataset.move);schedule()};
});
window.addEventListener('keydown',e=>{
 if(e.metaKey||e.altKey||e.ctrlKey)return;
 const k=e.code;
 if(k==='Escape'){
    if(s.clean)clean(false);else if(s.panel)drawer(null);else if(s.sculpt)$('done').click();else if(s.view==='roam')setView('cloud');else if(s.print<1)setPrint(1);
    return;
 }
 if(e.target.tagName==='INPUT'&&['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','Space'].includes(k))return;
 if(s.view==='roam'&&moveMap[k]){keys.add(moveMap[k]);e.preventDefault();schedule();return}
 if(e.repeat)return;
 if(k==='KeyH')clean(!s.clean);
 if(k==='KeyM')$('btnSound').click();
 if(k==='KeyR')setView(s.view==='roam'?'cloud':'roam');
 if(k==='Digit0')$('reset').click();
 if(k==='ArrowLeft'||k==='ArrowRight')cycle(k==='ArrowLeft'?-1:1);
 if(k==='Space'&&(s.view==='roam'||e.target.tagName!=='BUTTON')){
    e.preventDefault();
    if(s.view==='roam'){
      if(!s.walk.jumping){s.walk.jumping=true;s.walk.vy=.86;schedule()}
    }else play();
 }
});
window.addEventListener('keyup',e=>keys.delete(moveMap[e.code]));
window.addEventListener('blur',()=>{keys.clear();pointers.clear();drag=null});
window.addEventListener('resize',schedule);
document.addEventListener('visibilitychange',()=>{
 last=0;keys.clear();if(document.hidden){cancelAnimationFrame(raf);raf=0}else schedule();
 if(sound.enabled&&sound.ctx)(document.hidden?sound.ctx.suspend():sound.ctx.resume()).catch(()=>{});
});
async function importFile(file){
 if(!file)return;
 if(!/^(image\/(png|webp|jpeg|gif|avif|bmp))$/i.test(file.type)){say('请选择 JPG、PNG、WebP、GIF、AVIF 或 BMP 图片');return}
 const token=++revision,url=URL.createObjectURL(file);
 try{
    const img=new Image();img.src=url;await img.decode();
    if(token!==revision)return;
    const pack=extractImageDataFromSource(img,510);
    load({...pack,id:'custom',name:file.name.replace(/\.[^/.]+$/,'')||'我的画作',artist:'本地影像',year:'',en:'Personal collection',shape:'square',angle:[.14,.86],walk:[0,.71,0,.05]});
    say('已居中裁方。可在「调节」中反转高低或局部微雕。');
 }catch{say('读取图片失败，请尝试其他图片')}
 finally{URL.revokeObjectURL(url)}
}
on('upload',()=>$('fileUpload').click());
$('fileUpload').onchange=e=>{importFile(e.target.files[0]);e.target.value=''};
window.addEventListener('dragover',e=>{e.preventDefault();$('dropOverlay').hidden=false});
window.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('dropOverlay').hidden=true});
window.addEventListener('drop',e=>{e.preventDefault();$('dropOverlay').hidden=true;importFile(e.dataTransfer.files[0])});
function download(blob,id,ext){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='Pointillist-'+id+'.'+ext;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
const formats={STL:[buildWatertightSTL,'model/stl'],PLY:[buildColoredPLY,'application/octet-stream'],SVG:[buildLayeredAcrylicSVG,'image/svg+xml']};
for(const [ext,[fn,type]] of Object.entries(formats))on('btnExport'+ext,()=>{
 if(edited)rebuild();
 try{download(new Blob([fn(field)],{type}),source.id,ext.toLowerCase());say(ext+' 文件已生成')}catch{say('生成失败，请释放一些内存再试')}
});
on('btnExportPNG',()=>{
 if(edited)rebuild();
 const id=source.id,copy={...s,panel:null,walk:{...s.walk}},f=field;
 const ratio=2560/Math.max(innerWidth,innerHeight);
 const w=Math.round(ratio*innerWidth),h=Math.round(ratio*innerHeight);
 say('正在绘制高清画面…');
 setTimeout(()=>{
   try{
    const output=document.createElement('canvas');
    new Renderer(output).draw(f,copy,w,h);
    output.toBlob(blob=>{if(blob){download(blob,id,'png');say('PNG 图片已生成')}else say('图片生成失败')},'image/png');
   }catch{say('图片生成失败，请释放一些内存再试')}
 },55);
});
function boot(){
 switchArt(PRESETS.find(p=>p.id===query.get('preset'))?.id||'jatte',query.get('rain')==='1');
 if(query.has('print'))setPrint(query.get('print'));
 if(viewIds.includes(query.get('view'))&&query.get('view')!=='cloud')setView(query.get('view'));
 window.__STAGE__={
    ready:true,setView,loadPreset:switchArt,setPrintProgress:setPrint,
    advance(dt){manual=true;cancelAnimationFrame(raf);raf=0;const n=Math.max(1,Math.ceil(dt*60));for(let j=0;j<n;j++)step(dt/n);draw()},
    resume(){manual=false;last=0;schedule()},
    getStats(){return {backend:quality()&&s.view!=='solid'&&s.morph>=.84?'webgl2':'canvas',presetId:source.id,viewMode:s.view,roamActive:s.view==='roam',particleCount:field.particleCount,printProgress:s.print,width:canvas.width,height:canvas.height}}
 };
}
try{boot()}catch(error){$('loading').textContent='无法初始化画面，请在新版浏览器中打开。';console.error(error)}
