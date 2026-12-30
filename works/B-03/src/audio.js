import {Vector3} from 'three';
 const turn=2*Math.PI, frac=x=>x-Math.floor(x);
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

// One context and listener shared with EngineShell. Keep the stereo wind bed
// wide, with hull wash, hat and wake in world space.
export class RiverAudio{
  constructor(host,signal,model){
    this.model=model;
    this.host=host;this.layers=[];this.phase=0;this.lap=0;this.last=-1;this.sent=0;
    this.on=[true,true,true,true];
    const enable=host.enable.bind(host),silence=host.silence.bind(host);
    host.enable=async on=>{
      await enable(on);
      if(signal.aborted)return;
      if(on&&!this.ctx)this.open();
      this.quiet()
    };
    host.silence=()=>{silence();this.quiet()};
    document.addEventListener('visibilitychange',()=>this.quiet(),{signal});
    signal.addEventListener('abort',()=>this.dispose(),{once:true})
  }
  get enabled(){return this.host.enabled}
  quiet(){
    this.prev=null;this.live=false;this.last=-1;this.phase=this.lap=0;
    if(!this.ctx)return;
    const t=this.ctx.currentTime;
    ease(this.master.gain,0,t,.012);
    for(const {env} of this.layers)ease(env.gain,0,t,.008)
  }
  open(){
    const c=this.ctx=this.host.ctx,buffer=noise(c),master=this.master=c.createGain();
    master.gain.value=0;master.connect(this.host.bed);
    for(const [id,hz,q,place,start,rate] of [[0,186,.77,-.48,2.7,.91],[0,391,1.1,.54,8.1,1.04],
      [1,681,1.3,[0,.03,.43],4.18,.89],[2,105,4.7,[1,.02,0],10.2,.97],[3,3580,1.6,[-.43,1.1,.01],6.5,1.23]]){
      const src=c.createBufferSource(),res=c.createBiquadFilter(),env=c.createGain(),gate=c.createGain();
      gate.gain.value=this.on[id]?1:0;gate.connect(master);
      let p;
      if(id===0){p=c.createStereoPanner();p.pan.value=place;p.connect(gate)}
      else{p=this.host.spatial(place,gate);p.refDistance=13;p.rolloffFactor=.58}
      src.buffer=buffer;src.loop=true;src.playbackRate.value=rate;
      res.type='bandpass';res.frequency.value=hz;res.Q.value=q;env.gain.value=0;
      src.connect(res).connect(env).connect(p);src.start(0,start);
      const node=id===2?this.model?.rock:this.model?.boat;
      const local=id?new Vector3(...place):null;
      this.layers.push({id,src,res,env,p,gate,node,local})
    }
  }
  setLayer(index,on){
    this.on[index]=on;
    for(const layer of this.layers)if(layer.id===index)ease(layer.gate.gain,on&&layer.visible!==false?1:0,this.ctx.currentTime,.04)
  }
   update({running,tick,frequency,crossWind=1,snowFallSpeed=1,inflowSpeed=1.6}){
     if(!this.enabled||!this.ctx||document.hidden)return;
     const t=this.ctx.currentTime,advance=this.prev==null?0:tick-this.prev;
     this.prev=tick;
     if(!running||advance<0||advance>6){
       if(this.live){
         ease(this.master.gain,0,t,.015);
         ease(this.layers[4].env.gain,0,t,.006)
       }
       this.live=false;return
     }
     const [wind,air,wash,eddy,hat]=this.layers,dt=advance/120,valid=Number.isFinite(frequency)&&frequency>0;
     this.phase=valid?frac(this.phase+dt*frequency):0;
     this.lap=frac(this.lap+dt*(.27+.15*inflowSpeed));
     if(!valid&&this.voiced){ease(eddy.env.gain,0,t,.025);this.voiced=false}
     // Only inspect newly integrated snow ticks. No timer queue to replay after a seek.
     if(this.live)for(let j=0;j<advance;j++){
       const n=tick-j,r=frac(Math.sin(n*7.213)*21897.3);
       if(r>=snowFallSpeed*.018)continue;
       const g=hat.env.gain;
       g.cancelScheduledValues(t);g.setValueAtTime(.00001,t);
       g.linearRampToValueAtTime(.042+.026*r/.054,t+.004);
       g.exponentialRampToValueAtTime(.00001,t+.049);this.sent++;break
     }
     if(this.live&&t-this.last<.05)return;
     this.last=t;
     for(const layer of [wash,eddy,hat]){
       const {p,node,local,id}=layer;
       if(!node)continue;
       const visible=node.visible&&(id!==3||node.getObjectByName('Angler')?.visible!==false);
       if(visible!==layer.visible){
         layer.visible=visible;ease(layer.gate.gain,visible&&this.on[id]?1:0,t,.04)
       }
       const pos=node.localToWorld(local.clone());
       for(const k of 'xyz')ease(p['position'+k.toUpperCase()],pos[k],t,.04)
     }
     const u=tick/120,windLevel=crossWind/2,flux=Math.sqrt(inflowSpeed/2.8);
     const gust=.58+.21*Math.sin(u*.73)+.21*Math.sin(u*1.11+1.2);
     const wave=(.5+.5*Math.sin(turn*this.lap+.67*Math.sin(u*.924)))**3;
     ease(wind.res.frequency,122+148*gust+40*windLevel,t);
     ease(wind.env.gain,(.14+.26*windLevel)*(.62+.52*gust),t);
     ease(air.res.frequency,315+157*gust+105*windLevel,t);
     ease(air.env.gain,.064+.136*windLevel*gust,t);
     ease(wash.res.frequency,412+387*wave+124*flux,t);
     ease(wash.env.gain,(.063+.173*wave)*flux,t);
     if(valid){ease(eddy.env.gain,(.11+.075*Math.sin(turn*this.phase))*flux,t);this.voiced=true}
     ease(this.master.gain,1.55,t,this.live?.05:.083);this.live=true
   }

  dispose(){
    if(!this.ctx)return;
    this.quiet();
    for(const {src,res,env,p,gate} of this.layers){
      src.stop();src.disconnect();res.disconnect();env.disconnect();gate.disconnect();
      if(p.release)p.release();else p.disconnect()
    }
    this.layers.length=0;this.master.disconnect();this.master=this.ctx=null
  }
}
