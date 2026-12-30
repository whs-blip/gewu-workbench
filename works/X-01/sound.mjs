export class Sound{
 constructor(){this.ctx=null;this.active=new Set();this.sources=0;this.notes=0;this.level=.5}
 async preload(){this.buffers=await Promise.all(['roll','tap'].map(async f=>(await fetch('assets/'+f+'.wav')).arrayBuffer()))}
 async enable(){
 if(this.ctx)return
 const c=this.ctx=new AudioContext()
 try{
 await c.resume();this.bus=c.createGain();this.bus.connect(c.destination);this.bus.gain.value=this.level
 if(!this.buffers)await this.preload()
 this.clips=await Promise.all(this.buffers.map(b=>c.decodeAudioData(b.slice(0))));if(this.ctx===c)this.play(0)
 }catch(e){await this.close();throw e}
 }
 play(i){
 if(!this.ctx||!this.clips)return
 let c=this.ctx,a=c.createBufferSource();a.buffer=this.clips[i];a.loop=!i;if(!i){this.rolling=c.createGain();this.rolling.gain.value=0;this.rolling.connect(this.bus);this.loop=a;a.connect(this.rolling)}else a.connect(this.bus)
 this.active.add(a);a.onended=()=>{a.disconnect();this.active.delete(a)};a.start()
 this.sources++;if(i)this.notes++
 }
 stopOneShots(){for(let a of this.active)if(!a.loop){a.stop();a.disconnect();this.active.delete(a)}}
 move(v){if(this.rolling){this.rolling.gain.setTargetAtTime(Math.min(1,Math.abs(v)*.6),this.ctx.currentTime,.035);this.loop.playbackRate.value=Math.min(2,.6+Math.abs(v)*.55)}}
 gain(v){this.level=v;if(this.bus)this.bus.gain.value=v}
 async close(){
 let c=this.ctx
 for(let a of this.active){a.onended=null;a.stop();a.disconnect()}
 this.rolling?.disconnect();this.rolling=null;this.loop=null;this.active.clear();this.bus?.disconnect();this.bus=null;this.clips=null;this.ctx=null
 if(c&&c.state!=='closed')await c.close()
 return {audio:this.active.size,contexts:Number(!!c&&c.state!=='closed')}
 }
}
