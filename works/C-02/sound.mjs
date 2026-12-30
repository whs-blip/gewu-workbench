export class Sound{
 constructor(){this.ctx=null;this.active=new Set();this.sources=0;this.notes=0;this.level=.5}
 async enable(){
 if(this.ctx)return
 const c=this.ctx=new AudioContext()
 try{
 await c.resume();this.bus=c.createGain();this.bus.connect(c.destination);this.bus.gain.value=this.level
 const load=async f=>c.decodeAudioData(await (await fetch('assets/'+f+'.wav')).arrayBuffer())
 this.clips=await Promise.all([load('wind'),load('joint')]);if(this.ctx===c)this.play(0)
 }catch(e){await this.close();throw e}
 }
 play(i){
 if(!this.ctx||!this.clips)return
 let a=this.ctx.createBufferSource();a.buffer=this.clips[i];a.loop=!i;a.connect(this.bus)
 this.active.add(a);a.onended=()=>{a.disconnect();this.active.delete(a)};a.start()
 this.sources++;if(i)this.notes++
 }
 stopOneShots(){for(let a of this.active)if(!a.loop){a.stop();a.disconnect();this.active.delete(a)}}
 gain(v){this.level=v;if(this.bus)this.bus.gain.value=v}
 async close(){
 let c=this.ctx
 for(let a of this.active){a.onended=null;a.stop();a.disconnect()}
 this.active.clear();this.bus?.disconnect();this.bus=null;this.clips=null;this.ctx=null
 if(c&&c.state!=='closed')await c.close()
 return {audio:this.active.size,contexts:Number(!!c&&c.state!=='closed')}
 }
}
