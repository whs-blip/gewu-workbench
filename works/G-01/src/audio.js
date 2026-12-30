import {MIRRORS,TARGET} from './layout.js';

function ease(p,v,t,tau=.025){
 p.cancelScheduledValues(t);
 p.setTargetAtTime(Math.max(.00001,v),t,tau)
}
function gravel(c){
 const n=Math.round(c.sampleRate*12),seam=c.sampleRate;
 const b=c.createBuffer(1,n,c.sampleRate),a=b.getChannelData(0);
 let p=0,q=0,r=0,s=540303;
 for(let i=-seam;i<n+seam;i++){
  const w=2*((s=s*48271%2147483647)/2147483647)-1;
  p=.99765*p+.099046*w;q=.963*q+.2965164*w;r=.57*r+1.0526913*w;
  const x=.19*(p+q+r+.1848*w);
  if(i<0)continue;
  if(i<n)a[i]=x;
  else{
    const j=i-n,theta=j/seam*Math.PI*.5;
    a[j]=x*Math.cos(theta)+a[j]*Math.sin(theta)
  }
 }
 return b
}
export class CourtAudio{
 constructor(host,signal){
  this.host=host;
  this.on=[true,true,true,true,true];this.layers=[];this.voices=new Set();this.live=false;
  const enable=host.enable.bind(host),stop=host.silence.bind(host);
  host.enable=async on=>{
   await enable(on);
   if(signal.aborted)return;
   if(on&&!this.ctx)this.open();
   this.quiet()
  };
  host.silence=()=>{stop();this.quiet()};
  document.addEventListener('visibilitychange',()=>this.quiet(),{signal});
  signal.addEventListener('abort',()=>this.dispose(),{once:true})
 }
 open(){
  const c=this.ctx=this.host.ctx;
  this.buffer=gravel(c);
  for(const [j,pos] of [[0,null],[1,[0,0,0]],[2,MIRRORS[0]],[3,[0,2,-3.4]],[4,TARGET]]){
   const gate=c.createGain();gate.gain.value=+this.on[j];
   gate.connect(j===0?this.host.bed:this.host.hit);
   const p=pos?this.host.spatial(pos,gate):gate;
   if(pos){p.refDistance=8;p.rolloffFactor=.6}
   this.layers.push({gate,p})
  }
  this.wind=[[-.52,221,0],[.56,407,5.69]].map(([pan,freq,offset])=>{
   const o=c.createBufferSource(),f=c.createBiquadFilter(),env=c.createGain(),p=c.createStereoPanner();
   o.buffer=this.buffer;o.loop=true;p.pan.value=pan;
   f.type='bandpass';f.frequency.value=freq;f.Q.value=.83;env.gain.value=0;
   o.connect(f).connect(env).connect(p).connect(this.layers[0].gate);
   o.start(0,offset);return {o,f,env,p,freq}
  })
 }
 layer(i,on){
  this.on[i]=on;
  if(this.ctx)ease(this.layers[i].gate.gain,+on,this.ctx.currentTime,.02)
 }
 voice(i,hz,gain,decay,noise=0){
  if(this.voices.size>=30||!this.on[i])return;
  const c=this.ctx,t=c.currentTime,env=c.createGain(),a=env.gain;
  const src=noise?c.createBufferSource():c.createOscillator(),filter=noise?c.createBiquadFilter():null;
  if(noise){
    src.buffer=this.buffer;filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=noise;
    src.connect(filter).connect(env)
  }else{
    src.frequency.setValueAtTime(hz*1.018,t);src.frequency.setTargetAtTime(hz,t,.008);src.connect(env)
  }
  a.setValueAtTime(.00001,t);a.linearRampToValueAtTime(gain,t+.004);
  a.exponentialRampToValueAtTime(.00001,t+decay);
  env.connect(this.layers[i].p);
  const voice={src,filter,env};
  this.voices.add(voice);
  src.onended=()=>{
   src.disconnect();filter?.disconnect();env.disconnect();this.voices.delete(voice)
  };
  if(noise)src.start(t,(this.lastID*1.793)%9);else src.start(t);
  src.stop(t+decay+.01)
 }
 chime(i,hz,amp){
  this.voice(i,2740,.21*amp,.055,3);
  for(const [ratio,gain,duration]of [[1,.47,1.35],[1.48,.22,.91],[2.53,.16,.45],[3.77,.09,.29],[5.89,.06,.17]])
   this.voice(i,hz*ratio,amp*gain,duration)
 }
 event(e,s){
  const a=e.value;
  switch(e.type){
   case 'step':case 'land':case 'jump':case 'fall':{
     const force=e.type==='land'?.34+.62*Math.min(1,Math.sqrt(a/7)):s.sneak?.16:e.type==='step'?.39:.56;
     this.voice(1,150+9*(e.id%5),.74*force,.19,1.3);
     this.voice(1,1300+73*(e.id%7),.58*force,.115,2.1);
     this.voice(1,4173,.21*force,.068,1.1);break
   }
   case 'mirror':
    if(this.ctx.currentTime-this.scrape<.047)break;
    this.scrape=this.ctx.currentTime;
    this.voice(2,807+a*1.2,.58,.145,8);this.voice(2,116,.09,.13);break;
   case 'pickup':this.chime(2,535,.36);break;
   case 'bank':this.chime(2,432,.69);break;
   case 'focus':this.chime(2,326,1);break;
   case 'caught':this.voice(3,88,.44,.31,1.5);break;
   case 'beat':this.voice(4,134,.11,.18);this.voice(4,1982,.18,.084,2.8);break;
   case 'chime':this.chime(4,[349.23,440,523.25,587.33][(s.combo+3)%4],1.12);break;
   case 'miss':this.voice(4,387,.19,.16,1.6);break
  }
 }
 update(tape,running){
  if(!this.ctx||!this.host.enabled||document.hidden)return;
  const c=this.ctx,t=c.currentTime,s=tape.s;
  if(!running||this.live&&(s.tick<this.prev||s.tick-this.prev>13||s.sequence<this.lastID||s.law!==this.law)){
   if(this.live)this.quiet();
   return
  }
  if(!this.live){
   this.live=true;this.law=s.law;this.lastID=s.sequence;
   this.prev=s.tick;this.nextPulse=s.tick;this.pulse=0;this.last=-1;this.scrape=-1
  }
  if(t-this.last>=.05){
   this.last=t;
   const age=s.tick/120,gust=.51+.24*Math.sin(age*.58)+.14*Math.sin(age*.83)+.095*Math.cos(age*1.27);
   for(const {f,env,freq} of this.wind){
     ease(f.frequency,freq*(.62+.72*gust),t,.075);
     ease(env.gain,.115+.205*gust,t,.09)
   }
   for(const [i,at] of [[1,[s.x,s.y+.1,s.z]],[2,MIRRORS[s.selected]]]){
    const p=this.layers[i].p;
    for(const [j,ch] of ['X','Y','Z'].entries()){
     const param=p['position'+ch];param.cancelScheduledValues(t);param.setTargetAtTime(at[j],t,.028)
    }
   }
  }
  for(const e of s.events)if(e.id>this.lastID){
   this.lastID=e.id;
   if(e.tick>=this.prev)this.event(e,s)
  }
  if(s.law===4&&s.alarm>0){
   const ticks=Math.round(120*(.61-.48*s.alarm));
   this.nextPulse=Math.min(this.nextPulse,s.tick+ticks);
   if(s.tick>=this.nextPulse){
    const hz=[98,82.4,92.5,65.4][this.pulse++%4];
    this.voice(3,hz,.23+.34*s.alarm,.19);this.voice(3,270,.3,.08,1.6);
    this.nextPulse=s.tick+ticks
   }
  }else{this.pulse=0;this.nextPulse=s.tick}
  this.prev=s.tick
 }
 quiet(){
  if(!this.ctx)return;
  this.live=false;const t=this.ctx.currentTime;
  for(const w of this.wind)ease(w.env.gain,.00001,t,.012);
  for(const voice of this.voices){
   ease(voice.env.gain,.00001,t,.008);voice.src.stop(t+.06)
  }
 }
 dispose(){
  const c=this.ctx;
  if(!c)return;
  this.quiet();
  for(const {src,filter,env}of this.voices){
   src.onended=null;src.stop();src.disconnect();filter?.disconnect();env.disconnect()
  }
  this.voices.clear();
  for(const {o,f,env,p} of this.wind){o.stop();o.disconnect();f.disconnect();env.disconnect();p.disconnect()}
  for(const {p,gate}of this.layers){p.release?.();gate.disconnect()}
  this.layers.length=this.wind.length=0;this.buffer=null;this.ctx=null
 }
}
