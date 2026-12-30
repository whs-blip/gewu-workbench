import {rise,sat,mix} from './block.mjs'
/*
 * Les passages. One transport, no retrigger at the portal.
 * Two sets of reflections, with separate paths for location sounds and
 * sounds travelling with the listener. All times are audio clock seconds.
 */
export async function sound(context){
 const c=context||new AudioContext({latencyHint:'interactive'}),offline=!!context
 const trios=['cave','jardin','metro'], scores=['ambre','veille']
 const names=['sea','foam','steps','bronze','sky','silk','stone','glasses',...trios,...scores]
 if(!offline) c.resume().catch(()=>{})
 const clips={}
 try{
  await Promise.all(names.map(async n=>{
    let path=(scores.includes(n)?'../':trios.includes(n)?'../sept/':'./audio/')+n+'.mp3'
    const data=window.offlineAssets?.[n+'.mp3']||new URL(path,import.meta.url)
    const r=await fetch(data)
    if(!r.ok)throw Error(n)
    clips[n]=await c.decodeAudioData(await r.arrayBuffer())
  }))
 }catch(e){if(!offline)await c.close();throw e}
 const graph=[],voices=new Set(),beds=[],sources=[]
 const own=n=>(graph.push(n),n)
 const gain=(level,to)=>{let a=own(c.createGain());a.gain.value=level;if(to)a.connect(to);return a}
 const lp=(freq,to)=>{let f=own(c.createBiquadFilter());f.type='lowpass';f.frequency.value=freq;f.Q.value=-3.1;if(to)f.connect(to);return f}
 const analyser=own(c.createAnalyser());analyser.connect(c.destination)
 const muteGain=gain(.79,analyser), safe=own(c.createDynamicsCompressor())
 safe.threshold.value=-8;safe.knee.value=6;safe.ratio.value=7;safe.attack.value=.002;safe.release.value=.175;safe.connect(muteGain)
 const master=gain(1.17,safe)
 // Measured in metres, scaled for unequal paths to each ear.
 // The stochastic part of an IR is never routed to the speakers as a sound.
 let seed=13279
 function room(seconds,paths,hf,diffuse){
   const cv=own(c.createConvolver()),ir=c.createBuffer(2,Math.floor(c.sampleRate*seconds),c.sampleRate)
   for(let ear of [0,1]){
     const a=ir.getChannelData(ear);let v=0
     for(let i=0;i<a.length;i++){
       const t=i/c.sampleRate
       seed=(Math.imul(1664525,seed)+1013904223)>>>0
       v=.69*v+.31*(seed/2147483648-1)
       a[i]=diffuse*v*rise(t,seconds*.014,seconds*.038)*Math.exp(-6.89*t/seconds)
     }
     for(let [l,r,f] of paths)a[Math.round((ear?r:l)/343*c.sampleRate)]+=f
   }
   cv.normalize=false;cv.buffer=ir;cv.connect(lp(hf,master))
   return cv
 }
 const vault=room(2.79,[[5.8,7.4,.37],[11.8,9.3,.31],[19.1,22.8,-.24],[31,26,.19],[45,49,.14]],4860,.058)
 const veranda=room(.66,[[3.1,1.9,.34],[8.7,7.1,-.26],[14.3,17.7,.16]],7320,.074)
 const places=[]
 for(let i=0;i<7;i++){
   let dry=gain(1,master),wet=gain([.24,.41,.21,.16,.16,.099,.12][i],i===6?veranda:vault)
   let out=gain(0);out.connect(dry);out.connect(wet)
   let centre=own(c.createStereoPanner());centre.connect(out)
   let inlet=lp(16000,centre)
   places.push({i,inlet,centre,out,wet,dry})
 }
 function bed(i,file,x,z,amount,hz,offset=0,rate=1,width=.68){
   const pan=own(c.createStereoPanner())
   let f=lp(hz,pan),g=gain(0,f);pan.connect(places[i].inlet)
   beds.push({i,file,pan,g,f,x,z,amount,hz,offset,rate,width})
 }
 bed(1,'cave',-1.824,5.198,.428,5720,.0)
 bed(1,'stone',.45,7.75,.872,12500,2.118,.981,.28)
 bed(6,'sea',0,18,1.06,12100,4.16,1,.21)
 bed(6,'foam',-5,12,.576,9150,.12,.978,.78)
 bed(6,'foam',8,15,.451,8310,6.246,.911,.83)
 bed(0,'veille',-1.67,-1.9,.399,8420,2)
 bed(0,'stone',-4,-3,.707,3500,11.23,.93)
 bed(2,'jardin',-.67,7.3,.78,13500)
 bed(3,'stone',-2,7,1,8940,6,.888)
 bed(3,'veille',2.1,7,.22,5300,11,.969)
 bed(4,'ambre',.27,6,.71,15300,3.14)
 bed(5,'metro',-3,6,.68,11000)
 const feet=gain(1,master),sole=lp(6700,feet),shoeRoom=gain(.39,vault),shoeStone=gain(.01,veranda)
 feet.connect(shoeRoom);feet.connect(shoeStone)
 let lastCoat=-2,prev,closed=false,glint=0,lastStep=0,counter=0,passN=0,glassCount=0,midnight=0
 let epoch=0
 function hit(name,time,offset,len,level,pitch,pan,out){
   if(closed)return
   const b=c.createBufferSource(),g=c.createGain(),d=c.createStereoPanner()
   len=Math.min(len,(clips[name].duration-offset-.004)/pitch)
   if(len<.012)return
   b.buffer=clips[name];b.playbackRate.value=pitch
   d.pan.value=pan;g.gain.setValueAtTime(0,time)
   g.gain.linearRampToValueAtTime(level,time+.007)
   g.gain.setValueAtTime(level,time+len*(name==="bronze"?.1:.7))
   g.gain.linearRampToValueAtTime(0,time+len)
   b.connect(g);g.connect(d);d.connect(out)
   const v={b,g,d,release(){b.disconnect();g.disconnect();d.disconnect();voices.delete(v)}}
   voices.add(v);b.onended=v.release;b.start(time,offset);b.stop(time+len+.01)
 }
 function stop(){
    for(let v of voices){try{v.b.stop()}catch{}v.release()}
    for(let s of sources.splice(0)){try{s.stop()}catch{}s.disconnect()}
 }
 function align(offset=0){
   if(closed)return
   stop()
   epoch=c.currentTime;lastCoat=epoch-2
   prev=undefined;counter=passN=glassCount=midnight=0
   lastStep=epoch-.5;glint=epoch+.56
   for(let bed of beds){
      let a=c.createBufferSource()
      a.buffer=clips[bed.file];a.loop=true;a.playbackRate.value=bed.rate
      a.connect(bed.g);a.start(epoch,(offset+bed.offset)%a.buffer.duration);sources.push(a)
   }
 }
 align()
 const steps=[.14,1.06,2.04,3.09,4.06,5.02,5.99,6.99,8,9.05,10.06,11.02]
 function walk(t,force=1){
   if(t-lastStep<.125)return
   const j=counter++%12,k=[1,4,8,3,6,9,2,10,7,5,11,0][j],i=prev?.i??1
   const p=[1,.957,.92,.94,.898,.91,1.09][i]*(1+.029*Math.sin(k*11.53+counter))
   hit('steps',t,steps[k]-.045,.55,force*(.70+.09*Math.sin(k*5.41)),p,j%2?.145:-.145,sole)
   if(t-lastCoat>1.63){
      hit('silk',t+.068,j%2?.475:6.102,.553,.29,p*.92,j%2?-.21:.21,feet)
      lastCoat=t
   }
   lastStep=t
 }
 function cue(k,t=c.currentTime){
   if(closed)return
   if(k==='ice'){
     const a=(passN++%2)===0
     hit('silk',t,a?.245:5.887,1.54,a?1.32:1.54,a?.887:1.046,a?.38:-.33,feet)
   }else if(k==='rail')hit('silk',t,5.94,1.13,1.08,.881,.28,feet)
   else if(k==='bolt')hit('glasses',t,6.897,.74,.31,.552,.08,feet)
   else if(k==='step')walk(t,1.21)
 }
 const set=(a,v,t,fall=.055)=>{
    if(!prev)a.setValueAtTime(v,t)
    else if(offline)a.linearRampToValueAtTime(v,t)
    else a.setTargetAtTime(v,t,fall)
 }
 function tick(s,t=c.currentTime){
   if(closed)return
   const {i,x,z,yaw,through:door}=s,dx=door.x-x,dz=door.z-z
   const dist=Math.hypot(dx,dz),link=door.room!==i?rise(door.age,0,.47):0
   const strength=.5*link/(1+1.12*(dist/door.scale)**2)
   const side=(a,b)=>(Math.cos(yaw)*a-Math.sin(yaw)*b)/Math.max(.64,Math.hypot(a,b))
   const az=side(dx,dz)
   const direct=rise(dist,.07,.93)
   const localGain=Math.sqrt(1-strength)
   for(let room of places){
     const local=i===room.i,other=door.room===room.i
     const deg=local?1:other?Math.min(1,2*strength):0
     set(room.out.gain,local?localGain:other?Math.sqrt(strength)*mix(.87,1,deg):0,t,.055)
     set(room.centre.pan,local?0:az*.76*direct,t)
     set(room.inlet.frequency,local?16100:380*(14000/380)**(Math.sqrt(deg)),t,.053)
   }
   for(let b of beds){
      let a=b.x-x,d=b.z-z,r=Math.hypot(a,d)
      let isLocal=b.i===i,face=(Math.sin(yaw)*a+Math.cos(yaw)*d)/Math.max(r,.42)
      let close=isLocal?rise(dist,.12,1.41):0
      let emphasis=b.file==='cave'?mix(.845,1.27-.52*rise(r,.9,3.9),close):1
      set(b.pan.pan,side(a,d)*close*b.width,t,.047)
      set(b.g.gain,b.amount*emphasis,t)
      set(b.f.frequency,b.hz*mix(1,.73+.27*face,close),t)
   }
   let open= i===6?1-strength:door.room===6?strength:0
   set(shoeRoom.gain,[.37,.63,.36,.31,.216,.27,.45][i]*(1-open),t)
   set(shoeStone.gain,open*.42,t)
   set(sole.frequency,4950+open*3350,t)
   if(prev&&t-prev.time>.001&&t-lastCoat>2.73&&Math.abs(Math.sin(s.yaw-prev.yaw))/(t-prev.time)>.93&&s.walk<.1){
     hit('silk',t,.152,1.26,.72,.84,Math.sign(Math.sin(s.yaw-prev.yaw))*.31,feet)
     lastCoat=t
   }
   const pace=Math.floor(s.phase/Math.PI+.24)
   if(prev&&pace!==prev.pace&&s.walk>.22)walk(t,.72+.34*s.walk)
   if((i===1||door.room===1)&&t>=glint){
      const j=glassCount++%4
      hit('glasses',t,[.18,6.886,2.68,4.666][j],1.12,[.229,.351,.61,.265][j],.871+.045*j,i===1?side(-2.11-x,6.36-z)*.63:0,places[1].inlet)
      glint=t+[12.99,8.7,6.51,11.673][j]
   }
   if(i===6){
      if(!prev||prev.i!==6||prev.clock>s.t+.01)midnight=0
      if(s.t>=86&&midnight===0){
          hit('bronze',t,0,6.67,.219,1.057,-.185,places[6].inlet)
          midnight=1
      }
      if(s.t>=86.54&&midnight===1){
          hit('sky',t,4.602,4.86,.529,.995,-.364,places[6].inlet)
          midnight=2
      }
      if(s.t>=87.614&&midnight===2){
          hit('sky',t,4.597,5.631,.462,.755,.437,places[6].inlet)
          midnight=3
      }
   }
   prev={i,pace,clock:s.t,yaw:s.yaw,time:t}
 }
 const mute=m=>muteGain.gain.setTargetAtTime(m?0:.79,c.currentTime,.034)
 async function dispose(){
    if(closed)return
    closed=true;stop();for(let n of graph)n.disconnect();graph.length=0
    if(!offline)await c.close()
 }
 return {c,tick,cue,align,mute,dispose,analyser,live:()=>sources.length+graph.length+voices.size}
}

