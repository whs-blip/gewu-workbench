import * as T from 'three';
import {EngineShell} from '../../../shared/engine-shell.js';
import {$,icon,press,toast} from '../../../shared/ui.js';
import {BRAND_NAME} from '../../../portal/brand.js';
import {program,area,maxTick,hz} from './hydro.js';
import {assets} from './procedural-assets.js';
import {animateSurface} from './reed.js';
import {follow} from './follow.js';
import {studio} from './studio.js';
import {waterSystem} from './water.js';
import {rainField,roof} from './rain.js';
import {precipitation} from './sound.js';
import {survey,chart} from './diagram.js';
import {structure} from './structure.js';

const query=new URLSearchParams(location.search),kind=query.get('backend')||'auto';
const response=await fetch('./KNOBS.json');
if(!response.ok)throw Error('未找到本章参数');
const defs=window.KNOBS=await response.json(),template=document.body.cloneNode(true);
document.title='海绵城市 · '+BRAND_NAME;
const text=(id,value)=>{const el=$(id);if(el.textContent!==value)el.textContent=value};
function display(s,k,m,stat){
 const warn=s.use>=.95,util=!warn&&s.use>=.9495?'<95.0':(s.use*100).toFixed(1);
 text('phase',['B　受控基线','A　灯色偏移','A　比例失真','A　停用复用'][s.stage]+'　'+k.rainRateMmHr+' mm/h');
 text('flags',(warn?'管流警戒':'管流')+' '+util+'%　'+(s.satTick!==null?'蓄层已满':'积水 '+s.surfaceMm.toFixed(2)+' mm'));
 text('waterTime',Math.floor(s.tick/hz/60)+'′ '+(s.tick/hz%60).toFixed(2)+'″');
 text('depth',s.surfaceMm.toFixed(4));text('head',s.bedHeadMm.toFixed(2));text('ratio',util+'%');
 for(const id of ['ratio','flags','barFill'])$(id).classList.toggle('alert',warn);
 $('barFill').style.width=s.use*100+'%';
 press($('locked'),!s.stage);press($('unlocked'),!!s.stage);
 text('poolStats','雨丝 '+m.active+' / '+m.capacity+'　独立几何 '+m.unpooled+'　'+stat.calls+' 次绘制\n顶点缓存 '+(m.bytes/1024).toFixed(1)+' KiB　已释放 '+m.retired+' 份');
}
async function city(engine){
 const {root,source,reason}=await assets(query.get('asset')==='procedural');
 if(reason)engine.log('warn','改用同源程序网格 · '+reason);
 const layers=root.children.slice(),overlay=new T.Group(),budget=[],drawSurvey=survey($('survey'));
 const grid=structure(),rain=rainField(overlay);overlay.add(grid.obj);
 const fx={rain,grid};let distortion=1;
 const line=engine.tape;
 if(!location.hash)line.seek(900*hz);
 // The moving layer carries a relative distortion. Editor transforms survive a return to B.
 function setRatio(v){
   layers[1].scale.x*=v/distortion;layers[4].scale.x*=distortion/v;distortion=v
 }
 function install(){
   const {device,channels,audio}=engine.scene;
   const light=studio(engine),water=waterSystem(overlay,device.nodes),sound=precipitation(audio);
   Object.assign(fx,{water,sound,light,follow:follow(engine,overlay)});
   Object.assign(engine.scene.base,engine.scene.transforms());
   const paint=engine.stats.paint;
   engine.stats.paint=(...args)=>{paint(...args);text('hitCount','出流 '+(line.s.q*1000).toFixed(3)+' L/s')};
   engine.profiler=(c,s)=>{
     chart(c,line.samples,budget);
     text('measure','地表 '+s.surface.toFixed(3)+'　蓄层 '+s.bed.toFixed(3)+'　排出 '+s.out.toFixed(3)+' m³　｜　雨丝池 / 独立几何　｜　守恒差 '+s.error.toExponential(1)+' m³')
   };
   device.draw=(scene,cam)=>{
     const s=line.s,k=line.values,{channel,mode,fog,light:on,xray}=engine.state;
     const scan=mode==='dissolve',pbr=channel==='pbr';
     const lit=!!(root.visible&&layers[0].visible&&k.lamp&&on&&pbr);
     light.update(lit,s.stage>0,fog);
     water.scan(k,scan,engine.state.plane);
     water.update(s,k,lit,layers,root.visible&&pbr,cam);
     rain.update(s,k,root.visible&&layers[0].visible&&pbr&&!scan,roof);
     grid.obj.visible=root.visible&&scan;
     if(grid.obj.visible)grid.update(channels.distance);
     sound.update(cam,k,s,engine.clock.running&&root.visible,[layers[0].visible,layers[0].visible,layers[3].visible]);
     const r=device.renderer;
     r.info.reset();water.road.pass?.draw(r,scene,cam,water.road.mesh);r.render(scene,cam);
     const info=r.info.render;
     const stat={calls:device.nodes?info.drawCalls:info.calls,tri:info.triangles,renderCalls:device.nodes?info.calls:null};
     const m=rain.meter;
     budget.push([m.active-m.unpooled,m.unpooled]);if(budget.length>160)budget.shift();
     document.body.classList.toggle('scan',scan);document.body.classList.toggle('study',xray);
     $('survey').hidden=!xray;
     if(xray)drawSurvey(cam,s,k,m,layers,budget);
     display(s,k,m,stat);return stat
   }
 }
 return {root,overlay,source,layers,fx,budget,
  pose(s,xray,k){
   if(!fx.light)install();
   setRatio(s.stage>=2?1.18:1);
   fx.follow.update(s,root.visible&&layers[0].visible&&layers[2].visible);
   fx.leaves=animateSurface(root,s.tick/hz,k,1000*s.inlet/area)
  },
  snapshot:()=>({distortion,rail:fx.follow.start}),restore:v=>{distortion=v?.distortion||1;fx.follow.restore(v?.rail)},
  dispose(){rain.release();fx.water?.dispose();fx.light?.dispose();fx.sound?.dispose()}
 }
}
async function boot(){
 const engine=window.shell=new EngineShell();
 const build=()=>city(engine);
 await engine.mount({build,defs,kind,program});
 const release=engine.dispose.bind(engine);
 engine.dispose=async()=>{
   if(!engine.ready)return;
   await release();
   const renderer=engine.scene.device.renderer;
   if(renderer.isWebGLRenderer)renderer.forceContextLoss()
 };
 const {tape,scene,applyInput,controller}=engine,{light}=scene.model.fx;
 const signal=controller.signal;
 const bind=(id,fn)=>$(id).addEventListener('click',fn,{signal});
 const change=(key,value)=>applyInput({type:'knob',key,value});
 const jump=tick=>{
   tick=Math.min(tick,maxTick);
   tape.tape.end=Math.max(tape.tape.end,tick);applyInput({type:'seek',tick})
 };
 for(const b of document.querySelectorAll('[data-jump]'))b.onclick=()=>jump(+b.dataset.jump*hz);
 for(const b of document.querySelectorAll('[data-cam]'))b.onclick=()=>{
   const id=b.dataset.cam;scene.model.fx.follow.stop();
   applyInput({type:'mode',value:id==='all'?'game':'scene'});light.shot(id)
 };
 bind('advance',()=>jump(tape.s.tick+10*hz));
 bind('locked',()=>change('contractMode',0));
 bind('unlocked',()=>{change('contractMode',1);applyInput({type:'play'})});
 bind('resetCamera',()=>{scene.model.fx.follow.stop();light.home()});
 bind('ride',()=>{
    applyInput({type:'mode',value:'scene'});scene.model.fx.follow.begin();applyInput({type:'play'})
 });
 bind('stress',()=>{
   change('contractMode',0);change('rainRateMmHr',44);change('poolCap',1200);change('permeability',.05);
   applyInput({type:'strike'});jump(10*hz);
   change('rainRateMmHr',220);change('poolCap',6000);jump(90*hz);applyInput({type:'play'})
 });
 $('audio').addEventListener('click',async e=>{
   e.stopImmediatePropagation();
   const {audio}=scene;
   try{await audio.enable(!audio.enabled);
     if(signal.aborted)return;
     press($('audio'),audio.enabled);icon($('audio'),audio.enabled?'sound':'muted');
     toast(audio.enabled?'空间雨声已开启 · 播放时可听':'已静音')
   }catch(err){toast(err.message)}
 },{signal,capture:true});
}
window.remount=async()=>{await window.shell.dispose();document.body.replaceWith(template.cloneNode(true));await boot()};
window.addEventListener('pagehide',e=>{if(!e.persisted)window.shell.dispose()});
await boot();
