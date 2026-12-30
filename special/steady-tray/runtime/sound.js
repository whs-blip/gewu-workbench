const words={lift:'瓷碗轻碰',foot:'木底鞋 · 嗒',wall:'笃，碰到桌边',warn:'哗，汤快溢了',save:'呼，接住了',spill:'哗啦，汤洒了',bell:'叮，上菜了',kitchen:'后厨 · 水在沸'}
export class Sound {
 constructor(){this.volume=0;this.sub='';this.until=0}
 start(v){
 if(!this.ctx && v>0){
 let a=this.ctx=new AudioContext(),bus=this.bus=a.createGain();bus.gain.value=0;bus.connect(a.destination)
 let r=16349,buf=this.buffer=a.createBuffer(1,a.sampleRate*2,a.sampleRate)
 for(let out=buf.getChannelData(0),i=0;i<out.length;i++){r=r*16807%2147483647;out[i]=2*r/2147483647-1}
 let boil=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain()
 boil.buffer=buf;boil.loop=true;f.type='bandpass';f.frequency.value=640;f.Q.value=1.6;g.gain.value=.112
 boil.connect(f).connect(g).connect(bus);boil.start()
 this.play('kitchen')}
 this.volume=v
 if(this.ctx){if(v>0)this.ctx.resume();this.bus.gain.setTargetAtTime(v/10,this.ctx.currentTime,.016)}}
 pause(yes){if(!this.ctx)return;this.bus.gain.setTargetAtTime(yes?0:this.volume/10,this.ctx.currentTime,.012)}
 play(k){
 if(!words[k])return
 if(k!=='foot'||performance.now()>this.until){this.sub=words[k];this.until=performance.now()+(k==='foot'?218:900)}
 let a=this.ctx;if(!a||!this.volume)return
 const note=(hz,dur,vol,noise=false,end=hz)=>{
 let t=a.currentTime,src=noise?a.createBufferSource():a.createOscillator(),g=a.createGain()
 if(noise){src.buffer=this.buffer;let f=a.createBiquadFilter();f.type='bandpass';f.frequency.value=hz;f.frequency.exponentialRampToValueAtTime(end,t+dur);src.connect(f).connect(g)}
 else{src.frequency.value=hz;src.frequency.exponentialRampToValueAtTime(end,t+dur);src.connect(g)}
 g.gain.value=.0001;g.gain.exponentialRampToValueAtTime(vol,t+.009);g.gain.exponentialRampToValueAtTime(.0001,t+dur);g.connect(this.bus);src.start();src.stop(t+dur+.02);src.onended=()=>{src.disconnect();g.disconnect()}}
 if(k==='wall'||k==='foot'){note(k==='wall'?251:124,.144,.39,false,74);note(863,.16,.27,true,247)}
 if(k==='bell'||k==='lift'){let f=k==='bell'?986:1580;for(let j of [1,2.77,4.19])note(f*j,(k==='bell'?1.49:.35)/j,.27/j)}
 if(k==='warn'||k==='spill'){note(344,k==='warn'?.34:.81,.68,true,2680);note(460,.199,.139,false,201)}
 if(k==='save')note(1250,.519,.341,true,377)}
 close(){let q=this.ctx;this.ctx=null;return q?.close()}
}
