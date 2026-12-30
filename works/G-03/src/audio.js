// A single room. All excitation buffers and resonant responses are generated on first gesture.
export function createAudio(){
 let ctx,master,room,bus,filter,wind,ready=false,wanted=false,dead=false
 let running=true,level=.48,last=null,listening=false,updated=-1,seed=703
 const nodes=new Set(),voices=new Map(),samples={},zones={}
 const add=n=>(nodes.add(n),n)
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1)
 const tracks=(n,v,t=.045)=>{
  n.cancelScheduledValues(ctx.currentTime)
  n.setTargetAtTime(v,ctx.currentTime,t)
 }
 function gain(g,out){
  const n=add(ctx.createGain());n.gain.value=g;n.connect(out);return n
 }
 function channel(name,x,y,z){
  const pan=add(ctx.createStereoPanner());pan.connect(bus)
  const air=add(ctx.createBiquadFilter());air.type='lowpass';air.connect(pan)
  const input=gain(.7,air)
  return zones[name]={input,x,y,z,air,pan,d:0}
 }
 function buffer(seconds,f){
  const b=ctx.createBuffer(1,Math.ceil(seconds*ctx.sampleRate),ctx.sampleRate)
  const a=b.getChannelData(0)
  for(let i=0;i<a.length;i++)a[i]=f(i/b.sampleRate,i)
  return b
 }
 function metal(duration,base,ratios){
  const modes=ratios.map((r,i)=>[2*Math.PI*r*base,(5+1.96*i)/duration,.23/(1+i*.48)])
  return buffer(duration,t=>{
   let y=.39*random()*Math.exp(-610*t)
   for(const [w,d,s] of modes)y+=s*Math.exp(-t*d)*Math.sin(t*w)
   return y*Math.min(1,t*1800)
  })
 }
 function setup(){
  master=gain(0,ctx.destination)
  const limiter=add(ctx.createDynamicsCompressor())
  limiter.threshold.value=-6;limiter.knee.value=4;limiter.ratio.value=14
  limiter.attack.value=.002;limiter.release.value=.12;limiter.connect(gain(.74,master))
  bus=gain(1,limiter)
  room=add(ctx.createConvolver())
  const impulse=ctx.createBuffer(2,Math.floor(ctx.sampleRate*1.22),ctx.sampleRate)
  for(const ch of [0,1]){
   const a=impulse.getChannelData(ch);let r=0
   for(let i=Math.round(.016*ctx.sampleRate);i<a.length;i++){
    r=.74*r+.26*random();a[i]=r*Math.exp(-6.6*i/ctx.sampleRate)
   }
   for(const d of [9.2,12.6,16.4,21])a[Math.floor(ctx.sampleRate*(d+ch*.39)/343)]+=.59
  }
  room.buffer=impulse;bus.connect(room);room.connect(gain(.25,limiter))
  channel('window',5.9,2,-1.56);channel('coal',1.69,.41,3.43)
  channel('desk',-.4,1,3.2);channel('lock',0,4.7,3.1);channel('gear',0,-.60,5.186)
  filter=add(ctx.createBiquadFilter());filter.type='bandpass';filter.frequency.value=153;filter.Q.value=.94
  filter.connect(gain(.65,zones.window.input))
  wind=add(ctx.createBufferSource());wind.buffer=buffer(12,random);wind.loop=true
  wind.connect(filter);wind.start()
  samples.click=metal(.93,786,[1,1.58,2.49,3.14,4.23])
  samples.cog=metal(.22,216,[1,1.21,2.3,3.91])
  samples.bolt=metal(1.05,88,[1,1.74,2.52,3.6,5.1,8.03])
  let low=0,prev=0
  samples.leaf=buffer(.54,t=>{
   const x=random();low+=.38*(x-low)
   const y=(low-prev)*.72;prev=.7*prev+.3*low
   return y*Math.sin(Math.PI*t/.54)**2*(.5+.42*Math.cos(48*t+.55*Math.sin(61*t)))
  })
  samples.ember=buffer(.07,t=>.23*random()*Math.min(1,t*5000)*Math.exp(-102*t))
  ready=true
 }
 function cut(){
  if(!ready)return
  for(const [src,a] of voices){
   tracks(a.gain,0,.006);src.stop(ctx.currentTime+.035)
  }
 }
 function play(which,where,energy=1,speed=1){
  if(voices.size>20)return
  const p=zones[where],src=add(ctx.createBufferSource()),a=gain(energy,p.input)
  src.buffer=samples[which];src.playbackRate.value=speed
  voices.set(src,a);src.connect(a)
  src.onended=()=>{
    src.disconnect();a.disconnect();voices.delete(src);nodes.delete(a);nodes.delete(src)
  }
  src.start(ctx.currentTime+p.d/343)
 }
 function sync(){
  if(!ready||dead)return
  const hear=wanted&&running&&level>0&&!document.hidden
  if(listening&&!hear)cut()
  if(!listening&&hear)last=null
  listening=hear;tracks(master.gain,hear?level:0,hear ? .058 : .015)
 }
 function hide(){
  if(!ctx||dead)return
  sync()
  if(document.hidden)ctx.suspend().catch(()=>{})
  else if(wanted)ctx.resume().catch(()=>{})
 }
 async function enable(on){
  if(dead)return false
  wanted=!!on
  if(wanted){
   const AC=globalThis.AudioContext||globalThis.webkitAudioContext
   if(!AC)return false
   if(!ctx){ctx=new AC();document.addEventListener('visibilitychange',hide)}
   const pending=ctx.resume()
   if(!ready)setup()
   await pending
   if(dead)return false
  }
  sync();return wanted
 }
 function read(s){
  return {tick:s.tick,refused:s.refusalCount,proof:s.unlockTick,
   seen:Object.values(s.clues).filter(Boolean).length,
   clue:s.last?.rule?.startsWith('现场查验')?s.last.tick:null}
 }
 function seek(s){cut();last=s?read(s):null;updated=-1}
 function update(k,s,playing,cam){
  if(dead)return
  const now=read(s),prior=last
  if(running!==!!playing||level!==k.volume/100){running=!!playing;level=k.volume/100;sync()}
  const resumed=last===null
  last=now
  if(!listening||!ready)return
  const t=now.tick/120
  if(updated<0||ctx.currentTime-updated>=.05){
   updated=ctx.currentTime
   tracks(filter.frequency,128+23*Math.sin(.76*t)+32*Math.sin(1.0748*t)+13*Math.cos(1.23*t))
   if(cam){
    const {position, matrixWorld:{elements:m}}=cam
    for(const z of Object.values(zones)){
     z.d=Math.hypot(z.x-position.x,z.y-position.y,z.z-position.z)
     tracks(z.pan.pan,Math.tanh(((z.x-position.x)*m[0]+(z.y-position.y)*m[1]+(z.z-position.z)*m[2])/4))
     tracks(z.input.gain,.97/(1+.03*z.d))
     tracks(z.air.frequency,16600*Math.exp(-z.d/54))
    }
   }
  }
  if(resumed||!prior)return
  if(now.tick<prior.tick||now.seen<prior.seen||now.refused<prior.refused){cut();return}
  if(now.seen>prior.seen||now.clue!==null&&now.clue!==prior.clue)play('leaf','desk',1.22)
  if(now.refused>prior.refused)play('click','lock',.84,1+Math.sin(now.refused)*.024)
  const bin=Math.floor(now.tick/21)
  if(Math.floor(prior.tick/21)<bin){
   const f=(Math.imul(bin+91,2654435761)>>>0)/4294967296
   if(f<.24)play('ember','coal',.23+f*.36,.74+f*3)
  }
  if(now.proof!=null){
   const a=prior.proof===now.proof?prior.tick-now.proof:-1,b=now.tick-now.proof
   if(a<0&&b>=0)play('bolt','lock',.48,1.26)
   for(let i=0;i<3;i++){
    const at=Math.round(120*(.18+.14*i))
    if(a<at&&b>=at)play('cog','lock',.55,.97+i*.22)
    if(a<at+58&&b>=at+58)play('bolt','lock',.48,1.54-i*.21)
   }
   for(let i=113;i<284;i+=16)if(a<i&&b>=i)play('cog','gear',.17,.51+.13*Math.sin(i))
   if(a<298&&b>=298)play('bolt','lock',.87,.86)
  }
 }
 async function dispose(){
  if(dead)return
  dead=true;document.removeEventListener('visibilitychange',hide)
  if(!ctx)return
  if(master&&ctx.state==='running'){
   tracks(master.gain,0,.006)
   await new Promise(resolve=>setTimeout(resolve,35))
  }
  for(const n of nodes){
   if(n.stop){n.onended=null;n.stop()}
   n.disconnect()
  }
  nodes.clear();voices.clear()
  for(const o of [samples,zones])for(const k in o)delete o[k]
  if(ctx.state!=='closed')await ctx.close()
  ctx=master=room=bus=wind=filter=null;ready=false
 }
 return {enable,update,seek,dispose,count:()=>nodes.size}
}
