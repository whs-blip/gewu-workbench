import {connect} from './host.js';
import {create} from './timeline.js';
import {loadStage} from './stage.js';
import {createAudio} from './audio.js';
import {panel} from './panel.js';
import {read} from './source.js';
const params=new URLSearchParams(location.search),el=id=>document.getElementById(id);
const defs=window.KNOBS=await read('KNOBS.json'),kb=await read('src/archive-kb.json');
const rowOf=row=>Array.isArray(row)?{label:row[0],min:row[1],max:row[2],step:row[3],default:row[4],unit:''}:row;
const defaults=Object.fromEntries(Object.entries(defs).map(([name,row])=>[name,rowOf(row).default]));
const template=document.body.cloneNode(true);
function check(k){
 for(let [key,v] of Object.entries(k)){
  if(!Object.hasOwn(defs,key))throw Error('未知旋钮 '+key);
  const d=rowOf(defs[key]);
  if(!Number.isFinite(v)||v<d.min||v>d.max||v!==d.default&&Math.abs((v-d.min)/d.step-Math.round((v-d.min)/d.step))>1e-5)throw Error('旋钮越界 '+key)
 }
}
function fromHash(){
 let p=new URLSearchParams(location.hash.slice(1)),k={};
 for(let key of Object.keys(defs))if(p.has(key))k[key]=Number(p.get(key));
 check(k);return k
}
async function mount(){
 let canvas=el('stage');const ink=el('ink'),view=el('view'),controller=new AbortController,{signal}=controller;
 const kind=params.get('backend')||'auto',manual=params.has('manual'),proc=params.get('asset')==='procedural';
 const model=create({...defaults,...fromHash()},kb),audio=createAudio();

 const host=await connect(kind,canvas),r=host.renderer,back=host.back;canvas=host.canvas
 const T=await import(host.nodes?'three/webgpu':'three'),N=host.nodes?await import('three/tsl'):null
 const stage=await loadStage(T,N,proc,kb,ink,r)
 const demo=await read('examples/replay.json')
 r.toneMappingExposure=1.10
 const state={mode:'game',quality:params.get('quality')||'high',playing:!manual,rate:1,audio:false,hidden:params.has('pure'),plane:false,tick:0,maxTick:0,asset:stage.model.asset};
 const stats={fps:null,ms:null,calls:0,tri:0},times=[];
 let controls,stamp=performance.now(),start=stamp,frame=0,carry=0,oldlog,drawn=0,drag=null,disposed=false,logging=0;
 function listen(obj,ev,fn,extra={}){obj.addEventListener(ev,fn,{...extra,signal})}
 function resize(){
  const w=Math.max(1,view.clientWidth),h=Math.max(1,view.clientHeight);
  const q=({high:1,medium:.79,low:.54})[state.quality]||1;
  const d=manual?1:Math.min(window.devicePixelRatio||1,1.75)*q;
  r.setDrawingBufferSize(w,h,d);stage.resize(w/h)
 }
 function sync(){
  document.body.classList.toggle('pure',state.hidden);document.body.dataset.mode=state.mode;
  state.tick=model.s.tick;state.maxTick=Math.max(state.maxTick,state.tick);
  resize();controls?.sync()
 }
 function url(){
  history.replaceState(null,'','#'+new URLSearchParams(model.k).toString())
 }
 function logNew(){oldlog=model.s.last}
 function draw(dt=0,force=false){
  if(disposed)return;
  const wall=performance.now();
  if(state.playing){
   carry+=dt*120*state.rate;let n=Math.floor(carry+1e-9);carry-=n;model.step(n)
  }
  state.tick=model.s.tick;state.maxTick=Math.max(state.maxTick,state.tick);
  stage.place(model,state,dt,canvas.width,canvas.height);logNew();audio.update(model.k,model.s,state.playing,stage.eye);
  r.info.reset();r.render(stage.scene,stage.eye);
  const info=r.info.render;
  stats.calls=info.drawCalls??info.calls;stats.tri=info.triangles;
  if(drawn){times.push(wall-drawn);if(times.length>60)times.shift();stats.ms=times.reduce((a,b)=>a+b,0)/times.length;stats.fps=stats.ms>0?1000/stats.ms:null}
  drawn=wall;
  if(force||wall-logging>90){controls?.update();logging=wall}
 }
 function step(){state.playing=false;model.step(2);sync();draw(0,true)}
 function play(on){state.playing=on;stamp=performance.now();carry=0;controls?.sync()}
 function seek(t){
  state.playing=false;model.seek(Math.max(0,Math.round(t)));oldlog=model.s.last;audio.seek(model.s);carry=0;url();sync();draw(0,true)
 }
 function doEvent(e){
  if(e.type==='knob')check({[e.key]:e.value});
  state.maxTick=model.s.tick;model.event(e);
  if(e.type==='inspect')stage.move(e.id);
  if(e.type==='reset'){stage.move('home',true);oldlog=null;audio.seek(model.s)}
  if(e.type!=='knob'&&e.type!=='reset')play(true);
  if(e.type==='knob')url();logNew();if(e.type!=='knob')controls?.sync();controls?.update()
 }
 function preset(data){
  const obj=data.knobs?data:{knobs:data};check(obj.knobs);
  const rec=obj.events?obj:{version:1,hz:120,knobs:obj.knobs,tick:0,events:[]};
  if(!Number.isSafeInteger(rec.tick)||rec.tick<0)throw Error('回放时刻无效');
  for(const {event:e} of rec.events)if(e.type==='knob')check({[e.key]:e.value});
  let test=create(defaults,kb);test.load(rec);test.seek(Math.max(rec.tick,rec.events.at(-1)?.at||0));
  model.load(rec);oldlog=model.s.last;audio.seek(model.s);stage.move('home',true);state.maxTick=Math.max(rec.tick,...rec.events.map(x=>x.at));play(false);sync();url()
 }
 const api={hosted:!!host,model,defs,canvas,root:stage.root,back,abort:signal,getState:()=>({...state}),getStats:()=>({...stats}),getGizmo:()=>stage.eye.quaternion.clone(),
  camera:name=>stage.move(name),mode(name){state.mode=name;if(name==='game')stage.move('home');sync()},
  toggleH(){state.hidden=!state.hidden;sync()},quality(q){state.quality=q;sync()},rate(n){state.rate=Number(n);controls.sync()},
  async sound(on){await audio.enable(on);state.audio=on;controls.sync()},plane(on){state.plane=on;controls.sync()},
  step,play,seek,doEvent,preset,stage,render:()=>draw(0,true),audio};
 
 api.demo=()=>{preset({...demo,tick:0});play(true)}
 window.chapter={
  capture(mode,tick=demo.tick,pose='wide'){
   state.hidden=true;state.mode=mode
   preset({...demo,tick});stage.move(pose,true);draw(0,true)
   return {...stage.inspect(),mode,tick:model.s.tick,eye:stage.eye.position.toArray(),target:stage.look.toArray(),
    backend:back.includes('WebGPU')?'webgpu':host.nodes?'nodes':'webgl',width:canvas.width,height:canvas.height,
    drawCalls:stats.calls,triangles:stats.tri,proof:model.s.hasArchiveProof,rt:{...model.s.rt},mechanics:stage.audit()}
  },dispose:()=>api.dispose(),bindHandcraft:stage.actor.bindHandcraft
 }
 controls=panel(api);sync();
 const ro=new ResizeObserver(()=>{if(canvas.width!==view.clientWidth||canvas.height!==view.clientHeight)resize()});ro.observe(view);
 listen(window,'hashchange',()=>{let values=fromHash();for(let [key,value] of Object.entries(values))if(value!==model.k[key])doEvent({type:'knob',key,value});controls.sync()});
 listen(window,'keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey||e.repeat||e.target.matches('input,textarea,select,[contenteditable]'))return;
  if(e.code==='KeyH')api.toggleH();if(e.code==='KeyX')api.mode(state.mode==='xray'?'game':'xray');
  if(e.code==='Space'){e.preventDefault();if(e.shiftKey)doEvent({type:'reset'});else play(!state.playing)}
 });
 listen(canvas,'pointerdown',e=>{drag={x:e.clientX,y:e.clientY,m:0};canvas.setPointerCapture(e.pointerId);canvas.focus()});
 listen(canvas,'pointermove',e=>{
  if(!drag)return;
  let x=e.clientX-drag.x,y=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;drag.m+=Math.abs(x)+Math.abs(y);
  if(drag.m>4)stage.orbit(x,y,0)
 });
 listen(canvas,'wheel',e=>{e.preventDefault();stage.orbit(0,0,e.deltaY)},{passive:false});
 listen(canvas,'pointerup',e=>{
  if(drag&&drag.m<5){
   let b=canvas.getBoundingClientRect(),id=stage.hit((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);
   if(id)doEvent({type:'inspect',id})
  }drag=null
 });
 listen(canvas,'pointercancel',()=>drag=null);
 function loop(){let now=performance.now(),dt=Math.min(.05,Math.max(0,(now-stamp)/1000));stamp=now;
  if(!document.hidden)draw(dt);frame=requestAnimationFrame(loop)}
 api.dispose=async()=>{
  if(disposed)return;disposed=true;cancelAnimationFrame(frame);ro.disconnect();controller.abort();controls.dispose();await audio.dispose();
  const before={...r.info.memory};const released=await stage.dispose();const postScene={...r.info.memory};await host.dispose();const after={...r.info.memory};
  if(r.isWebGLRenderer)r.forceContextLoss();canvas.remove();
  return {canvases:document.querySelectorAll("#stage").length,before,postScene,after,released,audio:audio.count(),children:stage.root.children.length,aborted:signal.aborted}
 };
 el('wait').hidden=true;if(!manual||!params.has('defer'))draw(0,true);stamp=performance.now();if(!manual)frame=requestAnimationFrame(loop);
 return api
}
async function start(){
 try{window.shell=await mount();window.__READY__=true}
 catch(e){window.bootError=e;el('wait').hidden=false;el('wait').textContent='未能装配书阁\n'+e.message;console.error(e)}
}
window.remount=async()=>{window.__READY__=false;const release=await window.shell.dispose();document.body.replaceWith(template.cloneNode(true));await start();return release};
window.addEventListener('pagehide',e=>{if(!e.persisted)window.shell?.dispose()});
await start()

