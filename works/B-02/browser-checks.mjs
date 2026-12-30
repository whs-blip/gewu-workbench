import assert from 'node:assert/strict';
import {json} from './checks.mjs';
import {writeFile} from 'node:fs/promises';

// Work in the framebuffer immediately after a real render, before compositing.
function optical(lit){
 const {scene}=shell;
 document.body.classList.add('clean');
 shell.applyInput({type:'knob',key:'lamp',value:+lit});
 const stats=shell.render(),screen=scene.canvas;
 const c=document.createElement('canvas'),W=c.width=512,H=c.height=288,g=c.getContext('2d');
 g.drawImage(screen,0,0,W,H);
 const pixels=g.getImageData(0,0,W,H).data;
 function read(data){
   let dark=0,sum=0;const values=[];
   for(let y=0;y<H;y++)for(let x=0;x<W;x++){
     const i=4*(y*W+x),l=.2126*data[i]+.7152*data[i+1]+.0722*data[i+2];
     if(l<64)dark++;
     if(x/W>.49&&x/W<.653&&y/H>.348&&y/H<.412){values.push(l);sum+=l}
   }
   values.sort((a,b)=>a-b);
   const quant=q=>values[Math.floor(q*values.length)];
   return {darkShare:dark/(W*H),contrast:quant(.95)-quant(.05),mean:sum/values.length,pixels:values.length}
 }
 const {rt}=scene.model.fx.water.road.pass;
 return {metrics:stats,frame:[screen.width,screen.height],mirror:[rt.width,rt.height],sample:read(pixels),flat:read(pixels.fill(255))}
}
async function boundaries(){
 const {Box3}=await import('three'),{model}=shell.scene,manifest=await (await fetch('./assets/asset-manifest.json')).json();
 const layers=model.layers;
 const expected=[[-.5,0],[-.86,-.5],[-1.31,-.86],[-3.3,-1.31],[-4.2,-3.3]];
 function check(){
  return layers.map((o,i)=>{
   const box=new Box3().setFromObject(o,true),span=[box.min.y,i?box.max.y:new Box3().setFromObject(o.getObjectByName('RoadBase'),true).max.y];
   return {name:o.name,span,err:Math.max(...span.map((v,j)=>Math.abs(v-expected[i][j])))}
  })
 }
 const base=check(),backup=layers[1].scale.y;
 layers[1].scale.y*=1.1;const broken=check().filter(v=>v.err>.001);layers[1].scale.y=backup;
 const snap=shell.snapshot(),pooled=model.fx.rain;
 shell.applyInput({type:'step'});const delta=shell.tape.s.tick-snap.tick;
 shell.restore(snap);
 const restored=check(),all=[];
 model.root.traverse(o=>{if(o.isMesh)all.push([o.name,o.parent.name])});
 const assets=Object.entries(manifest.meshes).every(([name,s])=>all.some(([k,l])=>k===name&&l===s.layer));
 return {base,broken,restored,assets,leaves:model.fx.leaves,delta,capacity:pooled.meter.capacity}
}
async function stress(){
 const $=id=>document.getElementById(id);
 const {tape,scene,applyInput}=shell,{model,device}=scene,m=model.fx.rain.meter;
 const check=(yes,msg)=>{if(!yes)throw Error(msg)};
 const snap=shell.snapshot(),byUI=[];
 for(const [key,d] of Object.entries(window.KNOBS)){
   const slider=$('knob-'+key),v=d.default===d.max?d.min:d.max;
   slider.value=v;slider.dispatchEvent(new Event('input',{bubbles:true}));
   check(tape.values[key]===v&&+$('value-'+key).value===v&&location.hash,'参数绑定错误 '+key);byUI.push(key)
 }
 shell.restore(snap);$('stress').click();
 const warning=tape.s.warningTick,baseVolume=tape.s.inlet;
 const clock=performance.now(),times=[];
 const slider=$('knob-poolCap');
 for(let i=0;i<11;i++){
   await new Promise(resolve=>setTimeout(resolve,Math.max(0,clock+i*100-performance.now())));
   times.push(performance.now()-clock);
   slider.value=i%2?1200:6000;slider.dispatchEvent(new Event('input',{bubbles:true}))
 }
 const independent=baseVolume===tape.s.inlet;
 await scene.audio.enable(true);
 const record=()=>{
   const data=shell.render();
   return {...m,stage:tape.s.stage,scale:model.layers[1].scale.x,key:scene.roots[1].getObjectByName('Key').color.getHex(),
     calls:data.calls,geometries:device.renderer.info.memory.geometries,volumes:model.fx.sound.volumes(),level:model.fx.water.pool.position.y}
 };
 const B=record(),s0=tape.s.inlet;
 check(B.active===6000&&warning!==null&&tape.s.use>=.95&&$('flags').textContent.includes('警戒'),'暴雨未触发');
 // Same state, same rain. Compare pooled and separate geometries at 1,200 streams.
 applyInput({type:'knob',key:'poolCap',value:1200});
 const reference=record();$('unlocked').click();const tint=record();
 check(tape.s.inlet===s0&&tint.key!==reference.key,'灯色反例未成立');
 for(let i=0;i<240;i++)shell.step();const size=record();
 check(size.scale!==reference.scale,'比例反例未成立');
 for(let i=0;i<240;i++)shell.step();const separate=record();
 check(separate.allocated>=1200&&separate.unpooled===1200&&separate.calls>reference.calls&&separate.geometries>reference.geometries,'分配反例未成立');
 const orig=tape.s.inlet;$('locked').click();const recovered=record();
 check(recovered.allocated===recovered.retired&&recovered.unpooled===0&&recovered.geometries===reference.geometries&&recovered.calls===reference.calls&&
  recovered.scale===reference.scale&&recovered.key===reference.key&&orig===tape.s.inlet,'切回基线后资源或水量异常');
 check(B.volumes.length===3&&B.volumes.every(v=>v>0),'声部未就绪');
 check(Math.abs(recovered.level+1.31-tape.s.bedHeadMm*.001)<1e-6,'弯月高度不符');
 check(independent,'雨丝修改了入水量');
 return {byUI,warning,baseVolume,independent,uiIntervalsMs:times.slice(1).map((v,i)=>+(v-times[i]).toFixed(2)),B,reference,tint,size,separate,recovered}
}
async function narrow(p){
 await p.setViewportSize({width:390,height:844});
 const mobile=await p.evaluate(()=>{
   document.body.classList.remove('clean');document.body.classList.add('nodock');
   document.body.style.filter='brightness(25%)';
   shell.render();
   const el=document.querySelector('#flags'),block=document.querySelector('#display');
   const check=()=>{
    const a=el.getBoundingClientRect(),b=block.getBoundingClientRect(),vp=document.querySelector('#viewport').getBoundingClientRect();
    const overlap=['tools','orientation','stats','strike'].some(id=>{
     const t=document.getElementById(id).getBoundingClientRect();
     return t.right>a.left&&t.left<a.right&&t.top<a.bottom&&t.bottom>a.top
    });
    return a.left>=vp.left&&a.right<=vp.right&&a.top>=vp.top&&a.bottom<=vp.bottom&&a.right<=b.right&&el.scrollWidth<=el.clientWidth+1&&!overlap
   };
   const ok=check(),label=el.textContent,css=getComputedStyle(el);
   const data={ok,label,fontPx:parseFloat(css.fontSize),filter:getComputedStyle(document.body).filter,width:innerWidth,rect:el.getBoundingClientRect().toJSON()};
   el.style.cssText='width:20px;overflow:hidden;white-space:nowrap';data.clipRejected=!check();el.style.cssText='';
   return data
 });
 const png=await p.screenshot({type:'png',timeout:240000});
 await writeFile(new URL('evidence/low-light.png',import.meta.url),png);
 const sample=await p.evaluate(async r=>{
   const img=new Image();img.src='./evidence/low-light.png';await img.decode();
   const c=document.createElement('canvas'),g=c.getContext('2d');c.width=r.width;c.height=r.height;
   g.drawImage(img,-r.x,-r.y);
   const v=g.getImageData(0,0,c.width,c.height).data,lum=[];
   for(let i=0;i<v.length;i+=4)lum.push(.2126*v[i]+.7152*v[i+1]+.0722*v[i+2]);
   lum.sort((a,b)=>a-b);
   return {p05:lum[Math.floor(lum.length*.05)],p98:lum[Math.floor(lum.length*.98)]}
 },mobile.rect);
 console.log('窄屏',mobile,sample);
 assert(mobile.label.includes('警戒')&&mobile.label.includes('%')&&mobile.ok&&mobile.clipRejected&&mobile.fontPx>=12&&sample.p98-sample.p05>22);
 return {...mobile,sample}
}
export async function probes(p,open,tab,spec){
 const config=await open(p,'webgl');
 await p.setViewportSize({width:704,height:396});
 const lit=await p.evaluate(optical,true),off=await p.evaluate(optical,false);
 console.log('光学',lit,off);
 const contrast=v=>v.contrast>18&&v.darkShare>.16&&v.darkShare<.94;
 const reflects=(day,night)=>day.mean-night.mean>1;
 assert(contrast(lit.sample)&&!contrast(lit.flat),'明度分布或反例未通过');
 assert.deepEqual(lit.frame,lit.mirror);assert(reflects(lit.sample,off.sample)&&!reflects(lit.sample,lit.sample),'倒影联动失败');
 const P2=await p.evaluate(boundaries);
 console.log('剖面',JSON.stringify(P2));
 assert(P2.assets&&P2.leaves===480&&P2.delta===2&&P2.base.every(x=>x.err<.001));
 assert.deepEqual(P2.restored,P2.base);assert.deepEqual(P2.broken.map(o=>o.name),['L2']);
 await p.setViewportSize({width:384,height:224});
 const P4=await p.evaluate(stress);console.log('散装与恢复',P4.separate.calls,P4.recovered.calls);
 const P5=await narrow(p);
 const P1={baseline:lit.sample,overexposed:lit.flat},P3={rays:spec.rays,lit,off,frozenRejected:!reflects(lit.sample,lit.sample)};
 const r=await tab();
 await r.route('**/sponge_city.glb',route=>route.fulfill({status:200,contentType:'model/gltf-binary',body:Buffer.from('unavailable')}));
 const fallback=await open(r,'webgl');
 assert.match(fallback.asset,/降级.*程序/);
 const replay=await json('examples/replay.json');
 const P6=await r.evaluate(replay=>{
   shell.loadReplay(replay);shell.applyInput({type:'seek',tick:replay.timeline.end});
   const a=shell.tape.s.inlet;
   const t=shell.exportReplay();shell.loadReplay(t);shell.applyInput({type:'seek',tick:t.timeline.end});
   return {end:t.timeline.end,events:t.timeline.events.length,replay:a===shell.tape.s.inlet&&a>0,metrics:shell.render()}
 },replay);
 assert(P6.replay);await r.evaluate(()=>shell.dispose());await r.close();
 return {config,P1,P2,P3,P4,P5,P6:{...P6,fallback}}
}
export async function backends(p,open,tab){
 const results=[];
 for(const [kind,proc] of [['webgpu',false],['nodes',false],['webgl',true]]){
   const r=results.length?await tab(432,336):p;
   const info=await open(r,kind,proc);
   console.log('渲染路径',info.backend,info.asset);
   if(kind==='webgpu')assert.match(info.backend,/WebGPU/);
   if(kind==='nodes')assert.match(info.backend,/WebGL2.*TSL/);
   if(proc)assert.match(info.asset,/程序/);
   const status=await r.evaluate(async()=>{
     const {scene,state,applyInput}=shell;
     const c=scene.canvas;
     document.body.classList.add('clean');
     const frames=[];
     for(const mode of ['game','sphere','plane']){
       state.plane=mode==='plane';
       applyInput({type:'mode',value:mode==='game'?'game':'dissolve'});
       const metrics=shell.render();
       const a=document.createElement('canvas');a.width=128;a.height=96;
       const ctx=a.getContext('2d');ctx.drawImage(c,0,0,128,96);
       const v=ctx.getImageData(0,0,128,96).data;
       await scene.device.renderer.backend?.device?.queue?.onSubmittedWorkDone();
       let dark=0,bright=0,energy=0;
       for(let i=0;i<v.length;i+=4){
        const x=v[i]+v[i+1]+v[i+2];
        if(x<150)dark++;if(x>365)bright++;
        energy+=x
       }
       frames.push({mode,metrics,dark,bright,energy,grid:scene.model.fx.grid.obj.geometry.drawRange.count})
     }
     const snap=shell.snapshot();
     document.querySelector('#ride').click();
     const rail=[];
     for(const jump of [0,720,720]){
        for(let i=0;i<jump;i++)shell.step();
        scene.model.pose(shell.tape.s,false,shell.tape.values);
        rail.push(scene.view.snapshot().target)
     }
     shell.restore(snap);
     return {frames,rail,blades:scene.model.fx.leaves,fov:scene.view.camera.fov,layerNames:scene.model.layers.map(v=>v.name)}
   });
   console.log('帧统计',JSON.stringify(status));
   assert(status.rail[0][1]>status.rail[2][1]&&status.rail[2][1]<-.85);assert.equal(status.blades,480);assert.equal(status.fov,26);
   assert(status.frames.every(o=>o.metrics.tri>250000&&o.bright>0&&o.dark>0));
   assert(status.frames.slice(1).every(o=>o.grid>0));
   assert.equal(new Set(status.frames.map(f=>f.energy)).size,3);
   results.push({info,status});
   await r.evaluate(()=>shell.dispose());
   if(r!==p)await r.close()
 }
 return results
}
