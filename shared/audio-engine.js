import {Vector3} from 'three';
const spectra={
  '瓷':[[620,1,2.15],[1010,.38,1.5],[1643,.29,1.04],[2415,.33,.73],[3622,.08,.52],[4810,.08,.28]],
  '铜':[[291,1,2.6],[432,.74,2.8],[761,.38,1.5],[1221,.25,.87],[1743,.25,.76]],
  '木':[[413,1,.16],[895,.75,.11],[1511,.48,.05],[2452,.2,.03]],
  '竹':[[756,1,.49],[1518,.28,.27],[2435,.19,.21],[3021,.2,.13]]
};
const beds={'风':[360,.75,.5],'雨':[2410,.38,.32],'溪流':[940,1.2,.46]};
export const timbres=[...Object.keys(spectra),...Object.keys(beds)];
const fade=(p,v,c,t=.035)=>{p.cancelScheduledValues(c.currentTime);p.setTargetAtTime(v,c.currentTime,t)};
export class Soundscape{
  constructor(){this.enabled=false;this.volume=.65;this.voices=new Set();this.beds=new Map();this.sent=0;this.filters=new Set();this.occlusion=0;this.onCaption=null}
  caption(text){if(text)this.onCaption?.(text)}
  async enable(on){
    if(!on){this.enabled=false;if(this.ctx)fade(this.master.gain,0,this.ctx);return}
    if(!this.ctx){
      const c=this.ctx=new AudioContext(),g=()=>c.createGain();
      this.master=g();this.master.gain.value=0;
      const limit=c.createDynamicsCompressor();limit.threshold.value=-10;limit.ratio.value=8;limit.attack.value=.004;
      this.master.connect(limit).connect(c.destination);
      this.hit=g();this.bed=g();this.test=g();this.hit.connect(this.master);this.bed.connect(this.master);this.test.connect(this.master);
      const ir=c.createBuffer(2,Math.floor(c.sampleRate*1.48),c.sampleRate);
      this.pink=c.createBuffer(1,3*c.sampleRate,c.sampleRate);
      let s=8761;const noise=()=>2*(s=s*48271%2147483647)/2147483647-1;
      for(let ch=0;ch<2;ch++){const a=ir.getChannelData(ch);for(let i=0;i<a.length;i++)a[i]=noise()*Math.exp(-6*i/a.length)}
      const tail=c.createConvolver(),wet=g();tail.buffer=ir;wet.gain.value=.14;
      this.hit.connect(tail).connect(wet).connect(this.master);
      const a=this.pink.getChannelData(0);let p=0,q=0,r=0;
      for(let i=0;i<a.length;i++){const w=noise();p=.99765*p+w*.099046;q=.963*q+w*.2965164;r=.57*r+w*1.0526913;a[i]=.15*(p+q+r+.1848*w)}
    }
    await this.ctx.resume();this.enabled=true;this.gain(this.volume);
  }
  gain(v){this.volume=v;if(this.enabled)fade(this.master.gain,v*.42,this.ctx)}
  listen(camera){
    if(!this.enabled)return;
    const c=this.ctx,l=c.listener;
    const p=camera.position,f=camera.getWorldDirection(new Vector3()),u=new Vector3(0,1,0).applyQuaternion(camera.quaternion);
    if(!l.forwardX){l.setPosition(...p.toArray());l.setOrientation(...f.toArray(),...u.toArray());return}
    for(const [name,v] of [['position',p],['forward',f],['up',u]])for(const k of 'xyz')fade(l[name+k.toUpperCase()],v[k],c,.04)
  }
  set occlusion(v){
    this._occlusion=v;
    for(const f of this.filters)fade(f.frequency,16500*(1-v)+850*v,this.ctx)
  }
  get occlusion(){return this._occlusion}
  spatial(position,out){
    const c=this.ctx,p=new PannerNode(c,{panningModel:'HRTF',distanceModel:'inverse',refDistance:.85,rolloffFactor:.72,positionX:position[0],positionY:position[1],positionZ:position[2]});
    const filter=c.createBiquadFilter();filter.frequency.value=16500*(1-this.occlusion)+850*this.occlusion;
    this.filters.add(filter);
    p.connect(filter).connect(out);
    p.release=()=>{this.filters.delete(filter);p.disconnect();filter.disconnect()};
    return p
  }
  tone(name,energy,at,out=this.test){
    if(!this.enabled||this.voices.size>48)return;
    const c=this.ctx,t=c.currentTime,p=this.spatial(at,out);
    let count=spectra[name].length;
    for(const [hz,gain,decay] of spectra[name]){
      const osc=c.createOscillator(),env=c.createGain();
      osc.frequency.value=hz;env.gain.setValueAtTime(.00001,t);env.gain.linearRampToValueAtTime(.35*gain*energy,t+.0025);env.gain.exponentialRampToValueAtTime(.00001,t+decay);
      osc.connect(env).connect(p);this.voices.add(osc);
      osc.onended=()=>{this.voices.delete(osc);osc.disconnect();env.disconnect();if(!--count)p.release()};
      osc.start(t);osc.stop(t+decay+.01)
    }
  }
  strike(e){
    if(!this.enabled||this.voices.size>44)return false;
    const v=Math.min(1,Math.sqrt(e.speed/.26));this.tone('木',v*.23,e.point,this.hit);this.tone('瓷',v,e.point,this.hit);this.sent++;
    this.caption('瓷木和鸣 · '+e.speed.toFixed(2)+' m/s');return true
  }
  audition(name){
    if(!beds[name]){this.tone(name,.7,[.16,.19,0]);this.caption('试听 · '+name+'声');return false}
    const c=this.ctx;
    if(this.beds.has(name)){
      const {env,source}=this.beds.get(name);fade(env.gain,0,c,.07);source.stop(c.currentTime+.55);this.beds.delete(name);
      this.caption('环境声床 · '+name+'声渐止');return false
    }
    const [freq,q,amp]=beds[name],source=c.createBufferSource(),filter=c.createBiquadFilter(),env=c.createGain();
    source.buffer=this.pink;source.loop=true;filter.type='bandpass';filter.frequency.value=freq;filter.Q.value=q;
    env.gain.value=0;fade(env.gain,amp,c,.2);
    const p=this.spatial(name==='风'?[-.93,.7,0]:name==='雨'?[0,1,.2]:[.93,0,.3],this.bed);
    source.connect(filter).connect(env).connect(p);source.start(0,freq%197/100);
    source.onended=()=>{source.disconnect();filter.disconnect();env.disconnect();p.release()};this.beds.set(name,{env,source});
    this.caption('环境声床 · '+name+'声开启');return true
  }
  silence(){if(!this.ctx)return;for(const o of this.voices)o.stop();this.voices.clear()}
  dispose(){this.enabled=false;this.silence();for(const {source} of this.beds.values())source.stop();this.beds.clear();this.filters.clear();this.master?.disconnect();return this.ctx?.close()}
}
