import {clamp,hz,Y,shot,travel} from './plan.mjs'
export async function sound(context,lab=false){
 const c=context||new AudioContext(),offline=!!context,rate=c.sampleRate
 const nodes=[],loops=[]
 const own=n=>(nodes.push(n),n)
 const gain=(v,to)=>{let a=own(c.createGain());a.gain.value=v;if(to)a.connect(to);return a}
 const limiter=own(c.createDynamicsCompressor());limiter.threshold.value=-10;limiter.ratio.value=5;limiter.connect(c.destination)
 const analyser=own(c.createAnalyser());analyser.fftSize=1024;analyser.connect(limiter)
 const master=gain(.74,analyser),cave=own(c.createConvolver());cave.connect(master)
 let seed=1999,noise=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/2147483648-1)
 function buffer(duration,fn){
   let b=c.createBuffer(2,Math.floor(rate*duration),rate)
   for(let j=0;j<2;j++){
    let samples=b.getChannelData(j)
    for(let i=0;i<samples.length;i++)samples[i]=fn(i/rate,j,i)
   }
   return b
 }
 cave.buffer=buffer(1.13,t=>noise()*Math.exp(-6*t))
 const song=await c.decodeAudioData(await (await fetch(new URL('./ambre.mp3',import.meta.url))).arrayBuffer())
 let wind=0,low=0,pink=0
 const rain=buffer(8.5,t=>{pink=.84*pink+.16*noise();return .37*pink+noise()*.081+Math.sin(t*44900)*.004})
 const glass=buffer(7.6,t=>{let u=t%.139;return noise()*.043+Math.sin(t*(t%1<.34?6520:9340))*Math.exp(-u*86)*.041+noise()*.092*Math.max(0,Math.sin(t*4))**12})
 const sea=buffer(10,t=>{wind=.98*wind+.02*noise();low=.926*low+.074*noise();return (.373+.213*Math.sin(t*1.257))*(wind*3.2+.61*low+.125*noise())})
 const motor=buffer(4,t=>Math.sin(294*t)*.106+Math.sin(587*t)*.046+Math.sin(t*890)*.017+noise()*.022)
 function source(buf,to){
    let a=own(c.createBufferSource());a.buffer=buf;a.loop=true;a.connect(to);a.start();loops.push(a);return a
 }
 const channels=[rain,glass,song,sea].map(buf=>{
   const pan=own(c.createStereoPanner()),lp=own(c.createBiquadFilter()),dry=gain(.25,master),wet=gain(.2,cave),fader=gain(0,lp)
   lp.type='lowpass';lp.Q.value=-2;lp.connect(pan);pan.connect(dry);pan.connect(wet)
   source(buf,fader);return {pan,lp,dry,wet,fader}
 })
 const lift=gain(0,master);source(motor,lift)
 const curves={
  bell:[2.14,[885,1341,2090,3714],.14,.01],
  key:[.36,[760,1560,2650,3301],.062,.22],
  rail:[.78,[133,417,738,1588],.063,.41],
  step:[.26,[68,123],.05,.18],
  midnight:[4.8,[196,294,392,494,779,1183],.175,.01],
  sky:[2.6,[51,72,107],.147,.27]
 }
 const clips=Object.fromEntries(Object.entries(curves).map(([name,[len,partials,level,breath]])=>[name,buffer(len,(t,j)=>{
   let e=Math.min(1,t*710)*Math.exp(-5.4*t/len)
   let v=partials.reduce((a,f,i)=>a+Math.sin(t*6.283*(f+j*.52))*Math.exp(-i*t*1.4/len)/(1+i*.6),0)
   if(name==='rail')e*=.2+Math.pow(Math.abs(Math.cos(19*t)),12)
   if(name==='sky'){low=low*.951+noise()*.049;return e*(level*v+breath*low*2)}
   return e*(level*v+breath*noise()*Math.exp(-t*32))
 })]))
 const voices=new Set()
 function cue(name,time=c.currentTime){
   if(!clips[name])return
   let a=c.createBufferSource();voices.add(a);a.buffer=clips[name];a.connect(master);a.connect(cave);a.onended=()=>{a.disconnect();voices.delete(a)};a.start(time)
 }
 let prev
 const set=(a,x,t)=>offline?a.linearRampToValueAtTime(x,t):a.setTargetAtTime(x,t,.055)
 function tick(s,t=c.currentTime,angle=null){
   const {x,z,y,yaw,g,d}=s
   channels.forEach(({pan,lp,dry,wet,fader},i)=>{
     const dx=[-3.3,-1.2,1,0][i]-x,dz=[3,9,9.29,13][i]-z
     const dist=Math.hypot(dx,dz),dy=Math.abs(Y[i]-y)
     let op=lab?angle/90:clamp(d[i]*1.2)
     let vol=[.86,.88,.68,1.1][i]*Math.exp(-.97*dy)/(.98+.047*dist)
     if(lab)vol=i===2?.78:0
     set(lp.frequency,hz(op*90),t)
     set(pan.pan,lab?0:clamp((dz*Math.sin(yaw)-dx*Math.cos(yaw))/(dist+.35),-.81,.81),t)
     set(dry.gain,.41+.55*op,t);set(wet.gain,.56-.37*op,t);set(fader.gain,vol,t)
   })
   set(lift.gain,lab?0:(1-g)*clamp(1.43-z)*.78,t)
   if(prev&&!lab){
      if(prev.g<.02&&g>=.02||prev.g>.98&&g<=.98)cue('rail',t)
      if(prev.t<56&&s.t>=56)cue('midnight',t)
      for(let when of [56.43,57.29])if(prev.t<when&&s.t>=when)cue('sky',t)
      if(prev.t<7.35&&s.t>=7.35)cue('bell',t)
      if(d.some((v,i)=>prev.d[i]<.1&&v>=.1||prev.d[i]>.89&&v<=.89))cue('key',t)
   }
   prev={t:s.t,g,d:[...d]}
 }
 const mute=m=>master.gain.setTargetAtTime(m?0:.74,c.currentTime,.02)
 async function dispose(){
   for(let a of [...voices,...loops]){try{a.stop()}catch{}a.disconnect()}
   for(let n of nodes)n.disconnect()
   voices.clear();nodes.length=loops.length=0;if(!offline)await c.close()
 }
 return {c,cue,tick,mute,dispose,analyser,live:()=>nodes.length+voices.size}
}
export async function mixdown(duration=20){
 const c=new OfflineAudioContext(2,48000*duration,48000),engine=await sound(c)
 for(let i=0;i<duration*60;i++)engine.tick(shot(i/duration),i/60)
 let b=await c.startRendering(),L=b.getChannelData(0),R=b.getChannelData(1),data=new Int16Array(b.length*2)
 for(let i=0;i<b.length;i++){let a=clamp(i/1600)*clamp((b.length-i)/16400)*32760;data[i*2]=a*clamp(L[i],-1,1);data[i*2+1]=a*clamp(R[i],-1,1)}
 return data.buffer
}
