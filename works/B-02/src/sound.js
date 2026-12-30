// Three independently filtered beds, driven by rain flux and conduit flow.
// Use the engine listener, occlusion, compressor, fade and device lifecycle.
export function precipitation(audio){
 let channels=[],last=-Infinity;
 function open(){
   const c=audio.ctx;
   for(const [title,point,band,q,offset] of [
    ['沥青',[2,.06,2.4],4600,.83,0],['草叶',[-4,.42,2.7],1450,1.2,.73],['暗渠',[2,-2.3,6.2],194,2.2,1.56]]){
    const p=audio.spatial(point,audio.bed);p.refDistance=6;p.rolloffFactor=.48;
    const filter=c.createBiquadFilter();filter.type='bandpass';filter.frequency.value=band;filter.Q.value=q;
    const gain=c.createGain(),source=c.createBufferSource();source.buffer=audio.pink;source.loop=true;
    const shift=.86+offset*.19;source.playbackRate.value=shift;
    gain.gain.value=0;source.connect(filter).connect(gain).connect(p);source.start(0,offset);
    channels.push({title,p,source,filter,gain,shift,level:0})
   }
 }
 return {
  volumes:()=>channels.map(o=>o.level),
  update(camera,k,s,running,visible){
    if(!audio.enabled)return;
    if(!channels.length)open();
    const t=audio.ctx.currentTime;if(t-last<.05)return;last=t;
    const d=camera.getWorldDirection(camera.position.clone());
    const angle=Math.min(1,Math.max(0,-d.y)),i=Math.sqrt(k.rainRateMmHr/220);
    const values=[(.19+.49*angle)*i,(.23+.33*angle)*i,(.2+.78*(1-angle))*Math.sqrt(s.use)];
    channels.forEach(({gain,source,shift},j)=>{
     const v=running&&visible[j]?values[j]:0;
     channels[j].level=v;
     gain.gain.setTargetAtTime(v,t,.09);
     source.playbackRate.setTargetAtTime(shift*(.86+.17*(j===2?s.use:i)),t,.13)
    })
  },
  dispose(){
   for(const {source,p,gain,filter} of channels){source.stop();source.disconnect();filter.disconnect();gain.disconnect();p.release()}
   channels=[]
  }
 }
}
