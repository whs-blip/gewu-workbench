// 《熄灯以北》声轨。只在用户手势中创建音频上下文，所有声源均在本机合成。
const clamp=(x,min=0,max=1)=>Math.min(max,Math.max(min,x));
const frequency=midi=>440*2**((midi-69)/12);
const chords=[
  [38,45,52,57,65],[34,41,50,57,62],[41,48,55,60,64],[36,43,52,55,62],
  [31,38,46,53,57],[38,45,53,57,64],[34,41,50,53,60],[33,40,50,52,57]
];
const melody=[[69,72,76],[74,69],[67,72,69],[67],[65,69,72],[74,76],[77,72,69],[64,62]];
function smooth(p,v,t,s=.065){
  p.cancelScheduledValues(t);p.setTargetAtTime(v,t,s);
}
function gain(c,level){
  const g=c.createGain();g.gain.value=level;return g;
}
function compressor(c,threshold,knee,ratio,attack,release){
  const d=c.createDynamicsCompressor();
  for(const [k,v] of Object.entries({threshold,knee,ratio,attack,release}))d[k].value=v;
  return d;
}
function pinkLoop(c,rand){
  const n=c.sampleRate*12,cross=Math.round(c.sampleRate*.25);
  const buffer=c.createBuffer(1,n,c.sampleRate),data=buffer.getChannelData(0);
  let a=0,b=0,d=0;
  for(let i=0;i<n+cross;i++){
    const w=rand()*2-1;
    a=.99765*a+w*.099046;b=.963*b+w*.2965164;d=.57*d+w*1.0526913;
    const val=(a+b+d+.1848*w)*.15;
    if(i<n)data[i]=val;
    else{
      const t=(i-n)*Math.PI/(cross*2);
      data[i-n]=Math.cos(t)*val+Math.sin(t)*data[i-n];
    }
  }
  return buffer;
}
// A narrow lane with three early bounces and a diffuse wet tail.
function alley(c,rand){
  const ir=c.createBuffer(2,Math.round(c.sampleRate*1.74),c.sampleRate);
  for(let ch=0;ch<2;ch++){
    const a=ir.getChannelData(ch);
    for(let i=Math.round(.028*c.sampleRate);i<a.length;i++)
      a[i]=(rand()*2-1)*.145*Math.exp(-5.3*i/a.length);
    for(const [m,k] of [[6.1,.85],[11.8,.59],[25.4,.37]])
      a[Math.round((m+ch*.63)*c.sampleRate/343)]=k;
  }
  return ir;
}
export class Sound{
  constructor(){
    this.enabled=false;this.muted=false;this.running=true;this.volume=.7;
    this.active=new Set();this.lastUpdate=-Infinity;this.lastTime=-Infinity;
    this.phase='title';this.randSeed=91079;
  }
  random(){return (this.randSeed=this.randSeed*16807%2147483647)/2147483647}
  async enable(){
    if(!this.ctx){
      const c=this.ctx=new AudioContext();
      this.master=gain(c,0);this.dry=gain(c,1);
      const shelf=c.createBiquadFilter();
      shelf.type='highshelf';shelf.frequency.value=6200;shelf.gain.value=-4.5;
      const verb=c.createConvolver();verb.buffer=alley(c,()=>this.random());
      this.voice=gain(c,1);this.voice.connect(verb).connect(gain(c,.29)).connect(this.dry);
      this.voice.connect(this.dry);
      this.dry.connect(compressor(c,-14,18,3.2,.008,.22)).connect(shelf)
        .connect(compressor(c,-1.5,0,20,.001,.05)).connect(gain(c,.75)).connect(this.master);
      this.master.connect(c.destination);
      this.noise=pinkLoop(c,()=>this.random());
      this.rainL=this.bed(2950,.72,-.77);this.rainR=this.bed(2630,.81,.77);
      this.air=this.bed(240,.98,.14);this.tyre=this.bed(900,.47,0);this.hum=this.bed(98,3,-.1);
    }
    await this.ctx.resume();
    this.enabled=true;this.mute(false);
  }
  bed(hz,q,pan){
    const c=this.ctx,source=c.createBufferSource(),level=gain(c,0);
    const shape=c.createBiquadFilter();shape.type='bandpass';shape.frequency.value=hz;shape.Q.value=q;
    const p=c.createStereoPanner();p.pan.value=pan;source.buffer=this.noise;source.loop=true;
    source.connect(shape).connect(level).connect(p).connect(this.dry);
    source.start(0,12*this.random());
    return {source,level,shape,p};
  }
  gate(){
    if(!this.ctx)return;
    const level=this.enabled&&!this.muted&&this.running?this.volume:0;
    smooth(this.master.gain,level,this.ctx.currentTime,.018);
  }
  mute(yes){this.muted=Boolean(yes);this.gate()}
  // Point events use inverse-distance HRTF. A passing call travels through the stereo field.
  at(pan,start,duration,moving=false){
    const p=this.ctx.createPanner();p.panningModel='HRTF';p.distanceModel='inverse';p.refDistance=1.5;
    const x=clamp(pan,-1,1)*2.3;
    p.positionX.setValueAtTime(x,start);p.positionY.value=moving?.9:0;p.positionZ.value=-1.48;
    if(moving)p.positionX.linearRampToValueAtTime(-x*.66,start+duration);
    p.connect(this.voice);return p;
  }
  // Each voice owns its envelope and is released as soon as the tail ends.
  note(hz,amplitude,attack,duration,pan=0,delay=0,opt={}){
    if(this.active.size>=70)return;
    const c=this.ctx,t=c.currentTime+.005+delay,end=t+duration;
    const env=gain(c,0),p=this.at(pan,t,duration,opt.pass);
    const src=opt.noise?c.createBufferSource():c.createOscillator();
    let filter;
    if(opt.noise){
      src.buffer=this.noise;filter=c.createBiquadFilter();filter.type='bandpass';
      filter.frequency.value=hz;filter.Q.value=opt.noise;src.connect(filter).connect(env);
    }else{
      src.type=opt.type||'sine';
      if(opt.curve)src.frequency.setValueCurveAtTime(Float32Array.from(opt.curve,f=>f*hz),t,duration);
      else src.frequency.setValueAtTime(hz,t);
      src.connect(env);
    }
    env.gain.setValueAtTime(0,t);
    env.gain.linearRampToValueAtTime(amplitude,t+attack);
    if(opt.hold)env.gain.linearRampToValueAtTime(amplitude*.78,t+opt.hold);
    env.gain.exponentialRampToValueAtTime(.00001,end);
    env.connect(p);this.active.add(src);
    src.onended=()=>{this.active.delete(src);src.disconnect();filter?.disconnect();env.disconnect();p.disconnect()};
    if(opt.noise)src.start(t,this.random()*(12-duration));else src.start(t);
    src.stop(end+.01);
  }
  cue(name,pan=0){
    if(!this.enabled||this.muted)return;
    switch(name){
      case 'ferry':{
        const swell=[.938,.988,1,.998,1,.997,.98,.945];
        for(const [hz,l] of [[92.5,.133],[138,.082],[185.3,.036],[274.1,.019],[371,.012]]){
          this.note(hz,l,.22,3.5,pan,.08,{curve:swell,hold:1.97,type:'triangle'});
        }
        this.note(427,.34,.17,2.9,pan,0,{noise:.78,hold:1.9});break;
      }
      case 'bell':
        for(const d of [0,.116]){
          this.note(1540,.45,.0018,.055,pan,d,{noise:1.7});
          for(const [hz,amp,tail] of [[980,.068,2.8],[1423,.045,2.3],[2256,.032,1.6],[2876,.018,.94],[4058,.013,.51]])
            this.note(hz*(1+d*.048),amp,.0025,tail,pan,d);
        }
        break;
      case 'blind':
        this.note(1230,.52,.036,.79,pan,0,{noise:.53,hold:.45});
        for(let i=0;i<8;i++)this.note(720+this.random()*45,.34,.003,.086,pan,.07*i,{noise:1.55});
        this.note(109,.067,.004,.25,pan,.56,{curve:[1,.85,.72]});
        this.note(420,.57,.003,.22,pan,.56,{noise:1.9});break;
      case 'bird':{
        const base=920+this.random()*270;
        for(const [delay,ratio,duration] of [[0,1,.55],[.31,1.08,.29]]){
          const curve=[.87,1.05,1.17,1.12,1.09,1.105,1.01,.91,.79,.70];
          this.note(base*ratio,.031,.04,duration,pan,delay,{curve,pass:true,hold:.14});
          this.note(base*ratio*2.01,.017,.047,duration,pan,delay,{curve,pass:true});
          this.note(base*ratio*3.05,.082,.02,duration,pan,delay,{noise:1.92,pass:true});
        }
        break;
      }
      case 'finish':
        [50,57,64,69,74].forEach((m,i)=>this.pluck(m,.053,.16*i,(i-2)*.22));break;
    }
  }
  pluck(midi,level,delay,pan){
    const f=frequency(midi);
    this.note(f,level,.015,4.2,pan,delay);
    this.note(f*2.003,level*.37,.009,2.45,pan,delay);
    this.note(f*3.98,level*.13,.006,.87,pan,delay);
    this.note(f*3,level*.84,.003,.13,pan,delay,{noise:1.14});
  }
  score(time,high){
    const bar=Math.floor(time/6)%8,beat=Math.floor(time%6);
    if(!beat){
      chords[bar].forEach((m,i)=>{
        this.note(frequency(m),i<2?.041:.018,1.55,8.2,(i%3-1)*.42,i*.051,{hold:3.9});
      });
    }
    const slot=[1,3,4].indexOf(beat),pitch=melody[bar][slot];
    if(pitch)this.pluck(pitch,high?.042:.027,.011,(bar%2?-.4:.4));
  }
  update({time=0,phase='title',speed=0,rain=.5,wind=0,volume=.7,running=true,rate=1}){
    if(this.running!==running||this.volume!==volume){
      this.running=running;this.volume=clamp(volume);this.gate();
    }
    if(!this.ctx||this.muted||!this.enabled||!running)return;
    const t=this.ctx.currentTime;
    if(t-this.lastUpdate<.05&&this.phase===phase&&time>=this.lastTime)return;
    this.lastUpdate=t;
    const high=phase==='flight',street=phase==='ride'||phase==='return',breeze=Math.abs(wind);
    const gust=.73+.16*Math.sin(time*1.17)+.11*Math.sin(time*1.17*Math.SQRT2);
    const set=(stem,value)=>smooth(stem.level.gain,value,t,.17);
    set(this.rainL,.27*rain*gust);set(this.rainR,.24*rain*(1.57-gust));
    set(this.hum,street?.18:.065);
    set(this.air,(.052+.19*breeze+(high?.19:.01))*gust);
    smooth(this.air.p.pan,wind*.5,t,.23);
    smooth(this.air.shape.frequency,(167+267*breeze+(high?185:0))*gust,t,.23);
    set(this.tyre,street?.32*Math.sqrt(clamp(speed/6)):0);
    smooth(this.tyre.shape.frequency,350+speed*193,t,.098);
    smooth(this.tyre.source.playbackRate,(.38+.17*speed)*Math.sqrt(rate),t,.083);
    if(time<this.lastTime||this.phase!==phase){
      this.nextDrop=time;this.nextClick=time;this.nextBird=time+(high?.24:2.1);
    }
    if(rain>.035&&time>=this.nextDrop){
      this.nextDrop=time+(.088+.35*this.random())/rain;
      const f=610+this.random()*1880,p=this.random()*2-1;
      this.note(f,.14*rain,.002,.097,p,0,{noise:2.5});
      this.note(f,.009*rain,.002,.12,p,.002,{curve:[1,.82,.74]});
    }
    if(street&&speed>.16&&time>=this.nextClick){
      this.nextClick=time+.47/speed;
      this.note(1570,.11,.0016,.049,.22,0,{noise:1.8});
    }
    if((high||phase==='watch')&&time>=this.nextBird){
      this.nextBird=time+(high?1.83:4.8)+this.random()*2.61;
      this.cue('bird',this.random()>.5?-.82:.82);
    }
    if(time>=0&&phase!=='title'&&Math.floor(time)!==Math.floor(this.lastTime))this.score(time,high);
    this.lastTime=time;this.phase=phase;
  }
  dispose(){
    this.enabled=false;
    if(this.ctx){
      this.master.disconnect();
      for(const voice of this.active)voice.stop();
      return this.ctx.close();
    }
  }
}
