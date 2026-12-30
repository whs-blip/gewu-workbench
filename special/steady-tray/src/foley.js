// Four local stereo recordings. All cues and both capture modes use this same mixer.
const clips=/*AUDIOBANK*/
const words={lift:'瓷碗碰托盘',foot:'木地板 · 嗒',wall:'咚，碰到边了',warn:'汤涌上来了',save:'呼，接回来了',spill:'汤冲出碗了',land:'啪嗒，汤落地',bell:'叮，上菜了',serve:'瓷碗落桌'}
class Sound {
 constructor(){this.volume=0;this.sub='';this.until=0;this.song=true;this.jobs=new Set();this.lastHit=-1;this.paused=false;this.n=0}
 async init(ctx,offline=false){
  this.ctx=ctx;this.offline=offline;this.buff={};this.ready=false
  const gain=(dest,v)=>{const g=ctx.createGain();g.gain.value=v;g.connect(dest);return g}
  this.bus=gain(ctx.destination,0);this.duck=gain(this.bus,1);this.band=gain(this.duck,this.song?.87:0)
  this.foley=gain(this.bus,1)
  this.room=gain(this.bus,1.17)
  this.filter=ctx.createBiquadFilter();this.filter.type='lowpass';this.filter.frequency.value=3500;this.filter.connect(this.room)
  await Promise.all(Object.keys(clips).map(async key=>{
   const b=Uint8Array.from(atob(clips[key]),ch=>ch.charCodeAt(0))
   const decoded=await ctx.decodeAudioData(b.buffer);if(this.ctx===ctx)this.buff[key]=decoded
  }))
  if(this.ctx!==ctx)return
  // Equal-power crossfade on the room tone, at the join only.
  const b=this.buff.room,ns=Math.round(b.sampleRate*.55),len=b.length-ns
  for(let i=0;i<b.numberOfChannels;i++){
    let v=b.getChannelData(i)
    for(let j=0;j<ns;j++){let theta=j/ns*Math.PI/2;v[len+j]=v[len+j]*Math.cos(theta)+v[j]*Math.sin(theta)}
  }
  this.ready=true
  for(let name of ['music','room']){
   const a=ctx.createBufferSource();a.buffer=this.buff[name];a.loop=true;a.loopStart=name==='room'?.55:0;a.loopEnd=Math.min(a.buffer.duration,name==='room'?16:24)
   a.connect(name==='music'?this.band:this.filter);a.start()
  }
  this.setGain()
 }
 setGain(){if(!this.ctx)return
  const a=this.ctx;this.bus.gain.setTargetAtTime(this.paused?0:this.volume/5,a.currentTime,.022)}
 start(v){
  this.volume=v
  if(v&&!this.ctx)this.loading=this.init(new AudioContext({latencyHint:'interactive'}))
  if(!this.ctx)return
  if(v)this.ctx.resume()
  this.setGain()
 }
 toggleScore(){this.song=!this.song;if(this.ctx&&this.band)this.band.gain.setTargetAtTime(this.song?.87:0,this.ctx.currentTime,.075)}
 pause(yes){this.paused=yes;this.setGain();if(yes)this.clear()}
 clear(){
  for(let s of this.jobs){try{s.stop()}catch{}}
  this.jobs.clear();this.n=0;this.lastHit=-1;this.until=0
  if(this.ctx){this.duck.gain.cancelScheduledValues(this.ctx.currentTime);this.duck.gain.setTargetAtTime(1,this.ctx.currentTime,.05)}
 }
 play(k,where=0,at){
  if(!words[k])return
  if(k!=='foot'||performance.now()>this.until){this.sub=words[k];this.until=performance.now()+(k==='foot'?165:620)}
  const a=this.ctx
  if(!this.ready||!this.volume||!a||this.paused)return
  const when=at??a.currentTime,pan=clamp(where*.13,-.68,.68)
  const hit=(key,start,dur,v,rate=1,delay=0,dx=0)=>{
    const src=a.createBufferSource(),g=a.createGain(),sp=a.createStereoPanner()
    const t=when+delay,T=t+dur/rate
    src.buffer=this.buff[key];src.playbackRate.value=rate;sp.pan.value=clamp(pan+dx,-1,1)
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.003);g.gain.setValueAtTime(v,T-Math.min(.059,dur/rate*.34));g.gain.linearRampToValueAtTime(0,T)
    src.connect(g).connect(sp).connect(this.foley)
    this.jobs.add(src);src.onended=()=>{this.jobs.delete(src);src.disconnect();g.disconnect();sp.disconnect()}
    src.start(t,start,dur)
  }
  const lower=(level,hold)=>{
    let gain=this.duck.gain;gain.cancelScheduledValues(when)
    gain.setTargetAtTime(level,when,.021);gain.setTargetAtTime(1,when+hold,.125)
  }
  switch(k){
   case 'foot':{
    let i=this.n++%6
    hit('fx',[.148,.427,.668,.896,1.401,1.826][i],.172,[.51,.52,.69,.46,.74,.54][i],[.80,.757,.88,.806,.77,.73][i],0,i%2?.08:-.08);break}
   case 'lift':hit('fx',2.593,.337,.79,1.13);hit('fx',2.963,.36,.39,.93,.074);break
   case 'wall':if(when-this.lastHit>.16){this.lastHit=when;hit('fx',6.77,.48,.69,.77);hit('fx',.148,.236,.55,.58,.023)}break
   case 'warn':lower(.53,.205);hit('wet',4.12,.455,.37,1.31);break
   case 'save':hit('fx',2.965,.37,.57,1.16);hit('fx',4.79,.53,1.09,1.3,.049);break
   case 'spill':lower(.25,.68);hit('wet',.239,.75,.53,1.14);hit('fx',2.592,.34,.38,.73,.018);break
   case 'land':hit('wet',4.122,1.49,.87,.92);hit('wet',1.553,.49,.26,.96,.11);break
   case 'bell':lower(.64,.28);hit('fx',11.65,1.87,.41,.9);break
   case 'serve':hit('fx',2.592,.365,.57,.8);hit('fx',.147,.205,.57,.63);break
  }
 }
 close(){this.clear();let a=this.ctx;this.ctx=null;this.ready=false;this.band=null;this.buff={};this.loading=null;return a?.close()}
}
