// All samples are generated in the local audio context, on the first user gesture.
export function soundscape(){
 let ctx,master,air,level=.4,running=true,enabled=false,disposed=false,lastFocus=-Infinity
 const voices=new Map(),samples=new Map()
 const tau=2*Math.PI
 function build(){
  let seed=102022
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648)-1
  function mono(duration,fn){
   const b=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*duration),ctx.sampleRate)
   const x=b.getChannelData(0)
   for(let i=0;i<x.length;i++)x[i]=fn(i/ctx.sampleRate)
   return b
  }
  function ring(name,hz,seconds,modes){
   samples.set(name,mono(seconds,t=>{
    let s=.15*noise()*Math.exp(-780*t)
    for(let i=0;i<modes.length;i++)
     s+=Math.sin(tau*hz*modes[i]*t)*Math.exp(-(7+1.46*i)*t/seconds)*.36/(1+i*.69)
    return s*Math.min(1,t*1250)
   }))
  }
  ring('chime',724,1.86,[1,1.013,1.517,2.624,3.735,5.28])
  ring('pivot',183,.32,[1,1.51,2.79,5.04,8.17])
  ring('latch',353,.165,[1,1.84,2.23,4.99])
  ring('felt',492,.21,[1,1.51,1.94])
  let edge=0,body=0
  samples.set('page',mono(.59,t=>{
   edge+=.55*(noise()-edge);body+=.24*(edge-body)
   const wave=Math.sin(Math.PI*t/.59)**2
   const crackle=.52+.31*Math.sin(26*t+.77*Math.sin(89*t))+.16*Math.sin(143*t)
   return (edge-body)*wave*crackle
  }))
  master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination)
  // Independent low-passed room tones with a gentle fade at both loop boundaries.
  const b=ctx.createBuffer(2,ctx.sampleRate*6,ctx.sampleRate)
  for(let c=0;c<2;c++){
   const x=b.getChannelData(c)
   let lo=0,hi=0
   for(let i=0;i<x.length;i++){
    const t=i/ctx.sampleRate
    hi+=.041*(noise()-hi);lo+=.009*(hi-lo)
    x[i]=(.068*(hi-lo)+.004*Math.sin(tau*91*t))*(1+.18*Math.sin(tau*t/3+c))*Math.min(1,t*7,(6-t)*7)
   }
  }
  air=ctx.createBufferSource();air.buffer=b;air.loop=true;air.connect(master);air.start()
 }
 function release(src){
  const pair=voices.get(src)
  if(!pair)return
  src.onended=null;src.disconnect();pair.gain.disconnect();pair.pan.disconnect()
  voices.delete(src)
 }
 function strike(key,pan,volume,rate=1,delay=0){
  if(voices.size>=14)return
  const src=ctx.createBufferSource(),gain=ctx.createGain(),p=ctx.createStereoPanner()
  src.buffer=samples.get(key);src.playbackRate.value=rate
  gain.gain.value=volume;p.pan.value=pan
  src.connect(gain);gain.connect(p);p.connect(master)
  voices.set(src,{gain,pan:p})
  src.onended=()=>release(src)
  src.start(ctx.currentTime+delay)
 }
 function play(name){
  if(!enabled||!running||!level||disposed||ctx.state!=='running')return
  switch(name){
   case 'focus':
    if(ctx.currentTime-lastFocus<.14)return
    lastFocus=ctx.currentTime;strike('felt',-.19,.054,1.92);break
   case 'task':strike('page',-.41,.30);break
   case 'vote':strike('page',.32,.155,2.74);strike('felt',.26,.105,1.33);break
   case 'cancel':strike('page',.1,.22,1.52);break
   case 'alert':strike('felt',.30,.22,.76);strike('felt',.26,.175,.6,.114);break
   case 'approve':strike('latch',.41,.165,1.14);strike('chime',.14,.189,1,.032);break
   case 'undo':case 'redo':
    strike('pivot',.56,.27,name==='undo'?1.16:.81)
    strike('latch',.51,.24,name==='undo'?.84:1.29,.081);break
  }
 }
 function seek(){
  lastFocus=-Infinity
  for(const [src,node]of voices){
   node.gain.gain.setTargetAtTime(0,ctx.currentTime,.003)
   src.stop(ctx.currentTime+.016)
  }
 }
 function sync(){
  if(!master||disposed)return
  const hear=enabled&&running&&level>0
  if(!hear)seek()
  master.gain.setTargetAtTime(hear?level:0,ctx.currentTime,hear?.036:.009)
 }
 async function enable(on){
  if(disposed)return false
  enabled=!!on
  if(enabled){
   const AC=globalThis.AudioContext||globalThis.webkitAudioContext
   if(!AC){enabled=false;return false}
   if(!ctx){ctx=new AC();build()}
   try{await ctx.resume()}catch{enabled=false}
  }
  sync()
  return enabled&&!disposed&&ctx.state==='running'
 }
 function update(volume,playing){
  const next=Math.min(1,Math.max(0,volume/100))
  if(level===next&&running===!!playing)return
  level=next;running=!!playing;sync()
 }
 async function dispose(){
  if(disposed)return
  disposed=true;enabled=false
  if(!ctx)return
  for(const src of voices.keys()){src.stop();release(src)}
  air.stop();air.disconnect();master.disconnect();samples.clear()
  if(ctx.state!=='closed')await ctx.close()
  air=master=ctx=null
 }
 return {enable,play,update,seek,dispose,count:()=>voices.size*3+(air?2:0)}
}
