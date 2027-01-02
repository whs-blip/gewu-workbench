import {clamp,seed,STOP} from './field.mjs'
const tau=2*Math.PI
function noise(ctx,rand,duration){
 const b=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*duration),ctx.sampleRate),data=b.getChannelData(0)
 for(let i=0;i<data.length;i++)data[i]=(rand()*2-1)*(.54+.26*Math.sin(tau*i/data.length*5)+.12*Math.sin(tau*i/data.length*19))
 return b
}
function filter(ctx,to,type,hz,q){
 const node=ctx.createBiquadFilter()
 node.type=type;node.frequency.value=hz;node.Q.value=q;node.connect(to);return node
}
function gain(ctx,to,vol){
 const node=ctx.createGain();node.gain.value=vol;node.connect(to);return node
}
function ramp(p,v,now,t){
 p.cancelScheduledValues(now);p.setValueAtTime(p.value,now);p.linearRampToValueAtTime(v,now+t)
}
// Pitch and loudness have separate envelopes. Every active source is stopped at a hard endpoint.
export function tape(voices,now){
 for(const {src,env} of voices){
  const param=src.playbackRate||src.frequency
  ramp(param,param.value*.025,now,STOP)
  ramp(env.gain,0,now,STOP)
  src.stop(now+STOP+.002)
 }
}
export class WinterSound {
 constructor(){this.ctx=null;this.active=false;this.voices=new Set();this.rng=seed(832);this.last=-1;this.hz=0;this.water=0}
 async enable(){
  if(!this.ctx){
   const c=this.ctx=new AudioContext()
   const guard=c.createDynamicsCompressor()
   guard.threshold.value=-16;guard.ratio.value=5;guard.connect(c.destination)
   this.pan=c.createStereoPanner();this.pan.connect(guard)
   this.out=gain(c,this.pan,.68)
   this.air=noise(c,this.rng,4)
   this.time=0;this.grains=0;this.note=0;this.arpeggio=0
  }
  await this.ctx.resume();this.active=true
 }
 mute(){
  this.active=false;this.hush()
 }
 hush(){
  if(!this.ctx)return
  tape(this.voices,this.ctx.currentTime);this.voices.clear()
  this.loops=null;this.grains=this.ctx.currentTime;this.last=-1
 }
 track(src,env,kind){
  const item={src,env,kind}
  this.voices.add(item);src.onended=()=>this.voices.delete(item)
  return item
 }
 layer(kind,freq,q){
  const c=this.ctx,env=gain(c,this.out,0),band=filter(c,env,'bandpass',freq,q)
  const src=c.createBufferSource();src.loop=true;src.buffer=this.air
  src.connect(band);src.start(0,this.rng()*3)
  return {...this.track(src,env,kind),band}
 }
 // Overlapping Hann grains: source cursor controls duration independently of radial pitch shift.
 grain(t,pitch,volume){
  const c=this.ctx,src=c.createBufferSource(),env=gain(c,this.out,0)
  src.buffer=this.air;src.loop=true;src.playbackRate.value=pitch
  const f=filter(c,env,'lowpass',1150,.42)
  src.connect(f)
  for(let j=0;j<=8;j++)env.gain.linearRampToValueAtTime(volume*(.5-.5*Math.cos(j*tau/8)),t+.026*j)
  src.start(t,this.time%4);src.stop(t+.21)
  this.track(src,env,'water')
 }
 tone(hz,level,duration,flute=false){
  const c=this.ctx,t=c.currentTime,env=gain(c,this.out,.00001)
  const src=c.createOscillator()
  if(flute){
   src.setPeriodicWave(c.createPeriodicWave(new Float32Array(6),new Float32Array([0,1,.31,.09,.06,.024])))
   src.frequency.value=hz
   for(let i=0;i<duration*24;i++)src.frequency.linearRampToValueAtTime(hz*(1+.004*Math.sin(i*1.32)),t+i/24)
   const breath=c.createBufferSource();breath.buffer=this.air
   breath.connect(filter(c,gain(c,env,.26),'bandpass',hz*2.8,1.5));breath.start();breath.stop(t+duration)
  }else{
   src.frequency.setValueAtTime(hz*1.23,t);src.frequency.exponentialRampToValueAtTime(hz,t+.052)
  }
  env.gain.linearRampToValueAtTime(level,t+(flute?.16:.008))
  if(flute)env.gain.linearRampToValueAtTime(level*.73,t+duration*.62)
  env.gain.exponentialRampToValueAtTime(.00001,t+duration)
  src.connect(env);src.start(t);src.stop(t+duration+.04)
  this.track(src,env,flute?'xiao':'water')
 }
 update({wind,leaves,water,rate,pan,range,finale}){
  if(!this.active)return
  const c=this.ctx,t=c.currentTime
  if(Math.max(wind,leaves,water)<.005&&!finale){if(this.loops)this.hush();return}
  if(t-this.last<.033)return
  if(!this.loops)this.loops=[this.layer('wind',380,3),this.layer('reed',3200,1.8),this.layer('water',84,.77)]
  const [air,reed,sea]=this.loops
  const elapsed=clamp(t-this.last,.01,.25)
  const speed=this.last<0?0:clamp((this.range-range)/elapsed,-38,38)
  const doppler=343/(343-speed)
  ramp(this.pan.pan,clamp(pan,-.88,.88),t,.07)
  for(const layer of this.loops)ramp(layer.src.playbackRate,doppler*Math.sqrt(rate),t,.08)
  ramp(air.band.frequency,(323+104*Math.sin(t*1.43))*doppler,t,.15)
  ramp(air.env.gain,.13*wind,t,.1);ramp(reed.env.gain,.12*leaves,t,.08)
  ramp(sea.env.gain,water*1.57,t,.09)
  if(water>.014){
   if(this.water<=.014)this.arpeggio=0
   this.grains=Math.max(t,this.grains)
   while(this.grains<t+.125){
    this.grain(this.grains,doppler,water*.185);this.grains+=.084;this.time+=.084*rate
   }
   if(t>this.noteAt||!this.noteAt){
    this.tone([523,784,1046,1318,1568][this.arpeggio++%5]*doppler,.039*water,.39)
    this.noteAt=t+(.085+this.rng()*.13)/rate
   }
  }else if(this.water>.014){
   const drops=[...this.voices].filter(v=>v.kind==='water'&&v.src!==sea.src)
   tape([...drops,sea],t)
   for(const v of drops)this.voices.delete(v)
   this.voices.delete([...this.voices].find(v=>v.src===sea.src))
   this.loops[2]=this.layer('water',84,.77)
  }
  if(finale&&t>this.note){
   const [hz,len]=[[293.66,1.4],[392,2.25],[440,1.18],[523.25,2.8],[493.88,1.21],[392,1.77],[329.63,1.4],[293.66,3.6]][this.hz++%8]
   this.tone(hz,.117,len,true);this.note=t+len*.91+(this.hz%8===0?2:0)
  }
  this.water=water;this.range=range;this.last=t
 }
}
