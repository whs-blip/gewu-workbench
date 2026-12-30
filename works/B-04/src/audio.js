 const turn=2*Math.PI;
 const ease=(p,v,t,k=.065)=>{p.cancelScheduledValues(t);p.setTargetAtTime(v,t,k)};
 // One deterministic, seam-crossfaded noise buffer shared by all resonators.
 function noise(c){
   const n=12*c.sampleRate,b=c.createBuffer(1,n,c.sampleRate),a=b.getChannelData(0);
   let seed=25719,x=0,y=0,z=0;
   for(let i=-c.sampleRate;i<n+c.sampleRate;i++){
     const w=2*((seed=seed*16807%2147483647)/2147483647)-1;
     x=.99765*x+.099046*w;y=.963*y+.2965164*w;z=.57*z+1.0526913*w;
     const p=.174*(x+y+z+.1848*w);
     if(i<0)continue;
     if(i<n)a[i]=p;
     else{const j=i-n,f=turn*j/(4*c.sampleRate);a[j]=p*Math.cos(f)+a[j]*Math.sin(f)}
   }
   return b
 }
const brass=[[504,1,2.7],[798,.41,2.4],[1345,.26,1.31],[2123,.21,.97],[3417,.05,.6]];
const timber=[[317,1,.18],[497,.54,.13],[1135,.36,.08],[2201,.2,.058]];
export class HallAudio{
 constructor(host,signal,model){
  this.model=model;this.host=host;this.live=false;this.layers=[];this.voices=new Set();
  this.on=[true,true,true];this.last=-1;this.prev=null;
  const enable=host.enable.bind(host),silence=host.silence.bind(host);
  host.enable=async on=>{
   await enable(on);if(signal.aborted)return;
   if(on&&!this.ctx)this.open();
   this.quiet()
  };
  host.silence=()=>{silence();this.quiet()};
  document.addEventListener('visibilitychange',()=>this.quiet(),{signal});
  signal.addEventListener('abort',()=>this.dispose(),{once:true})
 }
 get enabled(){return this.host.enabled}
 open(){
  const c=this.ctx=this.host.ctx,b=this.buffer=noise(c);
  for(const [i,at,hz,q,offset] of [
   [0,[-5.83,2.67,-.46],521,.82,2.9],[0,[6.14,2.64,1.12],2470,.61,7.34],
   [1,[5.62,2.197,2.04]],[2,[.6,1.87,1.82]]]){
   const gate=c.createGain();gate.gain.value=this.on[i]?1:0;
   gate.connect(i?this.host.hit:this.host.bed);
   const p=this.host.spatial(at,gate);p.refDistance=13;p.rolloffFactor=.55;
   const layer={i,gate,p};
   if(!i){
    const src=c.createBufferSource(),filter=c.createBiquadFilter(),env=c.createGain();
    src.buffer=b;src.loop=true;filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=q;env.gain.value=0;
    src.connect(filter).connect(env).connect(p);src.start(0,offset);
    Object.assign(layer,{src,filter,env})
   }
   this.layers.push(layer)
  }
 }
 setLayer(index,on){
  this.on[index]=on;
  for(const l of this.layers)if(l.i===index)ease(l.gate.gain,on?1:0,this.ctx.currentTime,.018)
 }
 quiet(){
  this.prev=null;this.last=-1;this.live=false;
  if(!this.ctx)return;
  const t=this.ctx.currentTime;
  for(const l of this.layers)if(l.env)ease(l.env.gain,0,t,.014);
  for(const v of this.voices){ease(v.env.gain,.00001,t,.006);v.src.stop(t+.032)}
 }
 strike(bell=false,gain=.095,phase=0){
  if(!this.enabled||!this.ctx||document.hidden||this.voices.size>30||!this.on[bell?1:2])return;
  const c=this.ctx,t=c.currentTime+(bell?.042:.006),target=this.layers[bell?2:3].p;
  const add=(src,level,duration,offset)=>{
   const env=c.createGain(),v={env,src};
   env.gain.setValueAtTime(.00001,t);env.gain.linearRampToValueAtTime(level,t+.003);
   env.gain.exponentialRampToValueAtTime(.00001,t+duration);
   src.connect(env).connect(target);this.voices.add(v);
   src.onended=()=>{src.disconnect();env.disconnect();this.voices.delete(v)};
   if(offset===undefined)src.start(t);else src.start(t,offset);
   src.stop(t+duration+.02)
  };
  const contact=c.createBufferSource();contact.buffer=this.buffer;
  add(contact,gain*.79,.028,1+phase%8);
  for(const [hz,level,d] of bell?brass:timber){
   const osc=c.createOscillator();osc.frequency.value=hz*(1+.016*Math.sin(phase));add(osc,gain*level,d)
  }
 }
 update(tape,running){
  if(!this.enabled||!this.ctx||document.hidden)return;
  const {s,values:k}=tape,t=this.ctx.currentTime,advance=this.prev==null?0:s.tick-this.prev;
  this.prev=s.tick;
  if(!running||advance<0||advance>12){if(this.live)this.quiet();return}
  const sec=s.tick/120,speed=k.breezeStrength;
  const gust=.58+.16*Math.sin(2.3*sec)+.17*Math.cos(1.118*sec)+.084*Math.cos(4.09*sec);
  const active=this.model.root.visible&&this.model.fx.lod>1;
  if(active&&speed>0&&advance>0){
   const block=Math.floor(s.tick/873),next=block*873+314+Math.floor(213*Math.sin(block*35.39));
   if(s.tick>=next&&s.tick-advance<next)this.strike(true,.037*Math.sqrt(speed),block)
  }
  if(this.live&&t-this.last<.04)return;
  this.last=t;const [air,leaf]=this.layers;
  const a=Math.sqrt(speed)*gust*active;
  ease(air.env.gain,a*.25,t);ease(leaf.env.gain,a*.31*Math.sqrt(k.bambooLeaves/24000),t);
  ease(air.filter.frequency,229+148*gust+86*speed,t);
  ease(leaf.filter.frequency,1840+1630*gust,t);this.live=true
 }
 dispose(){
  if(!this.ctx)return;
  this.quiet();
  for(const l of this.layers){
    if(l.src){l.src.stop();l.src.disconnect();l.filter.disconnect();l.env.disconnect()}
    l.p.release();l.gate.disconnect()
  }
  for(const v of this.voices){v.src.onended=null;v.src.disconnect();v.env.disconnect()}
  this.voices.clear();this.layers.length=0;this.buffer=this.ctx=null
 }
}
