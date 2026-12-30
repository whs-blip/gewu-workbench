import {Vector3} from 'three';
import {goalLight} from './sight.js';
import {$,all,button,icon,press,toast} from '../../../shared/ui.js';
import {TowerAudio} from './audio.js';
const put=(id,value)=>{const e=$(id),t=String(value);if(e.textContent!==t)e.textContent=t};
const metric=value=>Number.isFinite(value)?value.toFixed(2):'—';
const steps=value=>Number.isInteger(value)?value:'—';
const pct=value=>Number.isFinite(value)?metric(value)+'%':'—';
const coord=p=>'('+[p.x,p.y,p.z].join(', ')+')';
const largest=L=>L.blocked||L.edges.reduce((a,b)=>b.dy>a.dy?b:a);
function bindAudio(engine,signal){
 const audio=new TowerAudio(engine.scene.audio,signal,engine.scene.model);
 const enable=async on=>{
  await engine.scene.audio.enable(on);
  if(signal.aborted)return;
  press($('audio'),on);icon($('audio'),on?'sound':'muted');
  toast(on?'塔内声场已开启':'已静音')
 };
 $('audio').addEventListener('click',e=>{
  e.stopImmediatePropagation();enable(!audio.enabled).catch(err=>toast(err.message))
 },{signal,capture:true});
 const box=$('sounds');box.replaceChildren();
 for(const [i,name] of ['堂音','脚步','吊桥','石阶'].entries()){
  const b=button(name,()=>{
   if(!audio.enabled)enable(true).catch(err=>toast(err.message));
   else audio.setLayer(i,!audio.on[i]);
   press(b,audio.on[i])
  });
  press(b,audio.on[i]);box.append(b)
 }
 return audio
}
function links(engine){
 const pins=$('pins'),c=$('survey'),g=c.getContext('2d'),buttons=all('#pins button');
 return (L,sight)=>{
  const show=engine.state.xray;
  if(c.hidden===show)c.hidden=pins.hidden=!show;
  if(!show)return;
  const {s,values}=engine.tape;
  const badge=L.pass?'PASS':'FAIL';
  put('seedStats','#'+L.seed+'   '+badge);
  put('reachStats',L.name+'　可达 '+L.reachable.length+' / '+L.nodes.length);
  buttons[0].dataset.fail=!L.pass;
  put('stepsStats','闭 '+steps(L.stepsBase)+'  /  开 '+steps(L.stepsShortcut));
  put('shortcutStats',L.saving==null?'当前无法比较':'单向通行　节省 '+pct(L.saving));
  put('deltaStats','Δy '+metric(L.maxDelta)+' m');
  put('jumpStats','最大跳高 '+metric(values.maxJumpHeight)+' m');
  put('sightStats',sight.visible?'直视信标':'信标遮挡');
  put('ratioStats','露头 '+pct(sight.ratio===null?null:100*sight.ratio)+'　'+sight.seen+' / '+sight.total);
  const r=c.getBoundingClientRect(),w=r.width,h=r.height;
  if(!w||!h)return;
  const d=devicePixelRatio,scale=Math.max(.76,Math.min(w/1280,h/720));
  if(c.width!==Math.round(w*d))c.width=Math.round(w*d);
  if(c.height!==Math.round(h*d))c.height=Math.round(h*d);
  g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);
  const target=[goalLight,L.nodes[L.bridge.b],L.nodes[largest(L).a],s];
  for(let i=0;i<4;i++){
   const p=target[i],v=new Vector3(p.x,p.y+[0,.25,.17,1.6][i],p.z).project(engine.scene.view.camera);
   if(Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))>1)continue;
   const b=buttons[i].getBoundingClientRect(),x=(i%2?b.left:b.right)-r.left,y=(b.bottom+b.top)/2-r.top;
   const endX=w*(1+v.x)*.5,endY=h*(1-v.y)*.5;
   const hue=getComputedStyle(buttons[i]).getPropertyValue('--mark');
   g.strokeStyle=hue;g.lineWidth=.79*scale;g.globalAlpha=.68;
   g.setLineDash([3*scale,4*scale]);g.beginPath();g.moveTo(x,y);g.lineTo(.62*x+.38*endX,y);g.lineTo(endX,endY);g.stroke();
   g.globalAlpha=1;g.setLineDash([]);g.beginPath();g.arc(endX,endY,4.5*scale,0,Math.PI*2);g.stroke()
  }
 }
}
function profile(canvas,L,s,sight){
 const d=devicePixelRatio,w=canvas.width/d,h=canvas.height/d,g=canvas.getContext('2d');
 if(w<40||h<25)return;
 g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);
 g.font='11px monospace';g.fillStyle='#c4d2df';
 const x0=10,x1=w*.63,b=h-22,y=20,base=x1+21;
 const max=Math.max(...L.nodes.map(n=>n.y));
 const X=i=>x0+i*(x1-x0)/Math.max(1,L.path.length-1),Y=v=>b-v*(b-y)/max;
 g.fillText('路径高程 m  /  视线脉冲',x0,12);
 g.strokeStyle='#535961';g.beginPath();
 for(const v of [0,max/2,max]){g.moveTo(x0,Y(v));g.lineTo(x1,Y(v))}
 g.stroke();
 if(!L.path.length)g.fillText('FAIL　没有完整路径',x0+4,(b+y)/2);
 g.beginPath();g.strokeStyle='#c1d9ef';g.lineWidth=1.8;
 L.path.forEach((id,i)=>g.lineTo(X(i),Y(L.nodes[id].y)));g.stroke();
 const index=L.path.indexOf(s.node);
 if(index!==-1){
  const along=L.path[index+1]===s.next?s.progress:0;
  g.beginPath();g.fillStyle='#fff';g.arc(X(index+along),Y(s.y),3,0,Math.PI*2);g.fill()
 }
 for(const [i,t] of sight.stations.entries()){
  const height=t.visible?11:4;
  g.fillStyle=t.visible?'#81dec2':'#d7a768';
  g.fillRect(X(i),h-4-height,Math.max(1,X(1)-x0-1),height)
 }
 const length=Math.max(L.stepsBase,L.stepsShortcut,1);
 for(const [i,n] of [L.stepsBase,L.stepsShortcut].entries()){
  const top=14+i*h*.46;
  g.fillStyle=i?'#83dcbd':'#d1b48c';g.fillText((i?'开桥 ':'闭桥 ')+steps(n)+' 步',base,top);
  if(n!=null)g.fillRect(base,top+5,(w-base-10)*n/length,Math.min(h*.13,12))
 }
}
export function lesson(engine){
 const {scene,state,tape,controller:{signal}}=engine,{fx}=scene.model;
 const audio=bindAudio(engine,signal),showPins=links(engine);
 const mode=value=>engine.applyInput({type:'mode',value});
 const knob=(key,value)=>engine.applyInput({type:'knob',key,value});
 const start=()=>engine.applyInput({type:'play'});
 const seed=i=>knob('seedIndex',i);
 function bridge(){
  knob('shortcutOpen',+!tape.level.open);
  start()
 }
 function repair(){
  if(!tape.level.repaired&&tape.level.pass)return false;
  const inserted=!tape.level.repaired,ok=tape.repair(inserted);
  if(ok)engine.log('info',inserted?'已重建过渡石阶　新增 '+tape.level.nodes.filter(n=>n.repair).length+' 个格点':'撤销架阶，恢复原始剖面');
  return ok
 }
 function walk(id=tape.level.goal){
  const ok=tape.walk(id);
  if(ok)start();else toast('当前位置到该点不可达');
  return ok
 }
 let lastCam='tower';
 function focus(id){
  mode(id==='tower'?'game':'scene');fx.lens.align(id);lastCam=id
 }
 function skin(i){
  state.xray=false;fx.white=i===1;state.channel='pbr';state.plane=false;
  if(i===2&&tape.values.radius<=0)knob('radius',window.KNOBS.radius.default);
  mode(i===2?'dissolve':lastCam==='tower'?'game':'scene')
 }
 for(const b of all('[data-seed]'))b.onclick=()=>seed(+b.dataset.seed);
 for(const b of all('[data-cam]'))b.onclick=()=>focus(b.dataset.cam);
 for(const b of all('[data-skin]'))b.onclick=()=>skin(+b.dataset.skin);
 for(const b of all('[data-mode]'))b.addEventListener('click',()=>{state.xray=false;fx.white=false;if(b.dataset.mode==='game')lastCam='tower'},{signal,capture:true});
 $('recipe').addEventListener('change',()=>{state.xray=false;fx.white=false;lastCam='tower'},{signal,capture:true});
 $('resetCamera').addEventListener('click',()=>{lastCam='tower'},{signal});
 $('toggleBridge').onclick=bridge;
 $('repair').onclick=repair;
 $('walk').onclick=()=>walk();
 $('inspect').onclick=()=>$('xray').click();
 $('xray').addEventListener('click',()=>{if(state.mode==='dissolve')mode('scene');fx.white=false},{signal,capture:true});
 const home=()=>{tape.home();$('viewport').focus({preventScroll:true})};
 $('strike').addEventListener('click',e=>{e.stopImmediatePropagation();home()},{signal,capture:true});
 window.addEventListener('keydown',e=>{
  if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target.matches('input,select,textarea,[contenteditable]'))return;
  const key=e.key.toLowerCase();
  if(!['w','a','s','d','x','1','2','3',' '].includes(key))return;
  if(key===' '&&e.target.matches('button,a,summary'))return;
  e.preventDefault();e.stopImmediatePropagation();
  if(key==='x')$('xray').click();
  else if(key===' ')home();
  else if('123'.includes(key))skin(+key);
  else if(tape.move(key))start();
  else toast('该方向没有可行边')
 },{signal,capture:true});
 let down;
 scene.canvas.addEventListener('pointerdown',e=>{down=e.isPrimary&&e.button===0?[e.clientX,e.clientY]:null},{signal});
 scene.canvas.addEventListener('pointerup',e=>{
  if(!down)return;
  const [x,y]=down;down=null;
  if(Math.hypot(e.clientX-x,e.clientY-y)>4||state.mode==='dissolve'&&!state.xray)return;
  const id=fx.pick(e);
  if(Number.isInteger(id)){e.stopImmediatePropagation();walk(id)}
 },{signal,capture:true});
 for(const b of all('[data-audit]'))b.onclick=()=>{
  const i=+b.dataset.audit;
  if(i!==2)return focus(['tower','bridge',null,'beacon'][i]);
  const L=tape.level,p=L.nodes[largest(L).a];
  mode('scene');lastCam='';
  scene.view.restore({pos:[p.x+5,p.y+3.8,p.z+7],target:[p.x,p.y+.55,p.z],zoom:1,ortho:false})
 };
 let lastKey='',fail=false;
 function update(){
  const {level:L,s,values:k}=tape,sight=fx.sight;
  if(state.mode==='dissolve'){fx.white=false;state.xray=false}
  if(lastKey!==L.key){
   const detail='#'+L.seed+'　'+L.name+'　';
   if(!L.pass&&L.blocked){
    const {a,b,dy}=L.blocked;
    engine.log('error',detail+'FAIL　断崖 '+a+' '+coord(L.nodes[a])+' → '+b+' '+coord(L.nodes[b])+'　Δy '+dy+' m > '+k.maxJumpHeight+' m');
    if(!fail){
     if($('console').hidden)document.querySelector('[data-pane="console"]').click();
     document.querySelector('[data-level="all"]').click()
    }
   }else if(L.pass)engine.log('info',detail+'PASS　BFS '+L.steps+' 步　闭桥 '+steps(L.stepsBase)+' / 开桥 '+steps(L.stepsShortcut));
   fail=!L.pass;lastKey=L.key
  }
  document.body.classList.toggle('study',state.xray);
  document.body.classList.toggle('scan',state.mode==='dissolve');
  put('hitCount','格点 '+s.node+'　'+L.reachable.length+' / '+L.nodes.length+' 可达');
  put('stageMode','#'+L.seed+'　'+L.name);
  put('reachable',L.pass?'PASS':'FAIL');$('reachable').dataset.fail=!L.pass;
  put('steps',steps(L.steps));
  put('visible',sight.visible?'瞭望':'庇护');
  put('delta','Δy '+metric(L.maxDelta)+' / '+metric(k.maxJumpHeight)+' m');
  put('sight','露头 '+pct(sight.ratio===null?null:sight.ratio*100));
  put('benefit',steps(L.stepsBase)+' → '+steps(L.stepsShortcut)+' 步　'+pct(L.saving));
  put('toggleBridge',L.open?'升起配重吊桥':'放下配重吊桥');
  put('repair',L.repaired?'撤销修复':'自动架设石阶修复');
  $('repair').disabled=!L.repaired&&L.pass;
  $('walk').disabled=!L.pass;
  put('labPhase',L.pass?'格点 '+s.node+'　'+(s.walking?'漫步中':'静止'):'断崖　'+L.blocked?.a+' → '+L.blocked?.b);$('labPhase').dataset.fail=!L.pass;
  put('labTick','STEP '+s.tick+'　'+(s.tick/120).toFixed(3)+' s');
  for(const el of all('[data-seed]'))press(el,+el.dataset.seed===k.seedIndex);
  for(const el of all('[data-skin]'))press(el,!state.xray&&+el.dataset.skin===(state.mode==='dissolve'?2:fx.white?1:3));
  for(const el of all('[data-cam]'))press(el,el.dataset.cam===(state.mode==='game'?'tower':lastCam));
  press($('inspect'),state.xray);press($('toggleBridge'),L.open);
  showPins(L,sight);audio.update(tape,engine.clock.running)
 }
 engine.profiler=canvas=>{
  profile(canvas,tape.level,tape.s,fx.sight);
  put('measure','高程与视线　翠绿直视 · 琥珀遮挡　'+fx.sight.seen+' / '+fx.sight.total+' 可见　捷径节省 '+pct(tape.level.saving))
 };
 const paint=engine.stats.paint.bind(engine.stats);
 engine.stats.paint=(...args)=>{paint(...args);update()};
 signal.addEventListener('abort',()=>{$('survey').width=$('survey').height=1},{once:true});
 engine.lesson={focus,skin,seed,bridge,repair,walk,audio,update}
}
