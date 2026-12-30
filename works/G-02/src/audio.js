// The shared master, limiter and space listener stay in EngineShell.
const ramp=(param,value,time,rate=.04)=>{
 param.cancelScheduledValues(time);
 param.setTargetAtTime(value,time,rate)
};
const partials={
 step:[[96,.86,.13],[225,.58,.085],[438,.23,.049]],
 chain:[[714,.36,.17],[1442,.21,.31],[1813,.1,.25]],
 lock:[[83,.92,.46],[233,.58,.58],[436,.33,.78],[1150,.12,.47]],
 stone:[[71,.83,.47],[193,.39,.18],[377,.25,.14],[511,.09,.09]]
};
export class TowerAudio{
 constructor(host,signal,model){
  this.host=host;this.model=model;this.on=[true,true,true,true];this.layers=[];this.voices=new Set();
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
 get enabled(){return this.host.enabled}
 open(){
  const c=this.ctx=this.host.ctx;
  for(const [i,at] of [[0,[0,9,0]],[1,[0,0,0]],[2,[0,4,0]],[3,[0,5,0]]]){
   const gate=c.createGain();gate.gain.value=+this.on[i];gate.connect(i?this.host.hit:this.host.bed);
   const p=this.host.spatial(at,gate);p.refDistance=14;p.rolloffFactor=.74;
   this.layers.push({gate,p})
  }
  // Reflections off the floor, two galleries and the open roof ring.
  const ir=c.createBuffer(2,Math.floor(c.sampleRate*2.67),c.sampleRate);
  let seed=387;
  for(let j=0;j<2;j++){
   const a=ir.getChannelData(j);
   for(let n=0;n<a.length;n++){
    const t=n/c.sampleRate;
    seed=seed*48271%2147483647;
    a[n]=(2*seed/2147483647-1)*.24*Math.exp(-t*2.6)*Math.min(1,t*17)
   }
   for(const time of [.028,.041,.055,.078])a[Math.floor((time+j*.0035)*c.sampleRate)]+=.77
  }
  this.reverb=c.createConvolver();this.reverb.buffer=ir;
  this.wet=c.createGain();this.wet.gain.value=.44;
  this.reverb.connect(this.wet).connect(this.host.master);
  for(const {gate} of this.layers)gate.connect(this.reverb);
  const src=this.wind=c.createBufferSource(),filter=this.filter=c.createBiquadFilter(),env=this.bed=c.createGain();
  src.buffer=this.host.pink;src.loop=true;filter.type='bandpass';filter.frequency.value=145;filter.Q.value=1.3;env.gain.value=0;
  src.connect(filter).connect(env).connect(this.layers[0].p);src.start()
 }
 setLayer(i,value){
  this.on[i]=value;
  if(this.ctx)ramp(this.layers[i].gate.gain,+value,this.ctx.currentTime,.012)
 }
 quiet(){
  this.prev=null;this.live=false;
  if(!this.ctx)return;
  const t=this.ctx.currentTime;
  ramp(this.bed.gain,0,t,.015);
  for(const v of this.voices){ramp(v.env.gain,.00001,t,.007);v.src.stop(t+.035)}
 }
 impact(i,kind,at,energy=1){
  if(!this.enabled||!this.ctx||document.hidden||!this.on[i]||this.voices.size>24)return;
  const c=this.ctx,t=c.currentTime+.004,p=this.layers[i].p;
  for(const [n,v] of [at.x,at.y,at.z].entries())ramp(p['position'+'XYZ'[n]],v,t-.004,.004);
  const sound=(src,a,d,offset=0)=>{
   const env=c.createGain(),v={env,src};
   env.gain.setValueAtTime(.00001,t);env.gain.linearRampToValueAtTime(a*energy,t+.004);
   env.gain.exponentialRampToValueAtTime(.00001,t+d);
   src.connect(env).connect(p);
   src.onended=()=>{src.disconnect();env.disconnect();this.voices.delete(v)};
   this.voices.add(v);src.start(t,offset);src.stop(t+d+.025)
  };
  const dust=c.createBufferSource();dust.buffer=this.host.pink;
  sound(dust,.49,kind==='stone'?.19:.069,t%2);
  for(const [hz,a,d] of partials[kind]){
   const src=c.createOscillator();src.frequency.value=hz;
   if(kind==='stone'||kind==='step')src.frequency.exponentialRampToValueAtTime(hz*.78,t+d);
   sound(src,a*.31,d)
  }
 }
 update({s,level:L},running){
  if(!this.enabled||!this.ctx||document.hidden)return;
  const prev=this.prev,dt=prev?s.tick-prev.tick:0;
  if(dt<0||dt>12||!this.model.root.visible||prev?.seed!==L.seed&&prev){this.quiet();return}
  this.prev={tick:s.tick,foot:s.foot,bridge:s.bridge,seed:L.seed,repair:s.repaired};
  const now=this.ctx.currentTime;
  if(prev&&!prev.repair&&s.repaired)this.impact(3,'stone',L.nodes.find(n=>n.repair)||s);
  if(!running){
   if(this.live)ramp(this.bed.gain,0,now,.014);
   this.live=false;return
  }
  if(!this.live||now-this.last>.08){
   const pulse=Math.sin(s.tick/211)+.42*Math.sin(s.tick/48);
   ramp(this.filter.frequency,119+26*pulse,now,.18);
   ramp(this.bed.gain,.65+.11*pulse,now,.19);
   this.last=now;this.live=true
  }
  if(!prev||!dt)return;
  if(s.foot>prev.foot)this.impact(1,'step',s,.68+.1*(s.foot%2));
  if(prev.bridge!==s.bridge){
   const pivot=L.nodes[L.bridge.b];
   if(s.bridge===1||s.bridge===0)this.impact(2,'lock',pivot);
   else if(Math.floor(prev.bridge*9)!==Math.floor(s.bridge*9))this.impact(2,'chain',pivot,.7)
  }
 }
 dispose(){
  if(!this.ctx)return;
  this.quiet();
  this.wind.stop();this.wind.disconnect();this.filter.disconnect();this.bed.disconnect();
  this.reverb.disconnect();this.wet.disconnect();
  for(const l of this.layers){l.p.release();l.gate.disconnect()}
  for(const v of this.voices){v.src.onended=null;v.src.disconnect();v.env.disconnect()}
  this.voices.clear();this.layers.length=0;this.ctx=null
 }
}
