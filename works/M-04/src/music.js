export function music(){
 let ctx,master,dry,send,verb,cloud,low,on=false,closed=false
 const voices=[]
 async function enable(value){
  if(closed)return false
  if(!value){on=false;if(ctx?.state==='running')await ctx.suspend();return false}
  if(!ctx){
   ctx=new AudioContext()
   const sr=ctx.sampleRate
   const buffer=(length,decay)=>{
    const b=ctx.createBuffer(2,Math.floor(sr*length),sr)
    let seed=5921
    for(let n=0;n<2;n++){
     const ch=b.getChannelData(n)
     for(let j=0;j<ch.length;j++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      ch[j]=(seed/2147483648-1)*(1-j/ch.length)**decay
     }
    }
    return b
   }
   master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination)
   dry=ctx.createGain();dry.connect(master)
   send=ctx.createGain();verb=ctx.createConvolver();verb.buffer=impulse=buffer(2.41,2.85)
   dry.connect(send);send.connect(verb);verb.connect(master)
   for(const [f,w] of [[.5,.041],[1,.029],[1.499,.018],[2.007,.011],[3,.0035]]){
    const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=166*f;g.gain.value=w
    o.connect(g);g.connect(dry);o.start();voices.push({o,f,g})
   }
   cloud=ctx.createBufferSource();cloud.buffer=buffer(4,0);cloud.loop=true
   low=ctx.createBiquadFilter();low.type='lowpass';low.frequency.value=310
   const wind=ctx.createGain();wind.gain.value=.083;cloud.connect(low);low.connect(wind);wind.connect(dry);cloud.start()
  }
  await ctx.resume();on=ctx.state==='running';return on
 }
 function update(k,v,play){
  if(!ctx||!on)return
  const t=ctx.currentTime
  master.gain.setTargetAtTime(play?k.volume/100:0,t,.013)
  send.gain.setTargetAtTime(v.reverb,t,.12)
  low.frequency.setTargetAtTime(204+191*v.light,t,.04)
  for(const {o,f}of voices)o.frequency.setTargetAtTime(v.pitch*f*(1+.0016*Math.sin(2*Math.PI*v.phase/1440)),t,.038)
 }
 function seek(){if(ctx){master.gain.cancelScheduledValues(ctx.currentTime);master.gain.setValueAtTime(0,ctx.currentTime);verb.disconnect();send.disconnect();verb=ctx.createConvolver();verb.buffer=impulse;send.connect(verb);verb.connect(master)}}
 let impulse
 async function dispose(){
  closed=true
  if(ctx){
   cloud.stop();cloud.disconnect();low.disconnect()
   for(const {o,g}of voices){o.stop();o.disconnect();g.disconnect()}
   voices.length=0
   for(const n of [send,verb,dry,master])n.disconnect()
   await ctx.close();ctx=null;impulse=null
  }
 }
 return {enable,update,dispose,seek,count:()=>voices.length+(ctx?1:0)}
}
