export const cutoff=angle=>380*(14000/380)**Math.min(1,Math.max(0,angle/90))
import {levels} from './block.mjs'
import {travel} from './reel.mjs'
import {rise,sat,mix} from './block.mjs'
/*
 * Les passages. One transport, no retrigger at the portal.
 * Two sets of reflections, with separate paths for location sounds and
 * sounds travelling with the listener. All times are audio clock seconds.
 */
export async function sound(context){
 const c=context||new AudioContext({latencyHint:'interactive'}),offline=!!context
 const trios=['cave','jardin','metro'], scores=['ambre','veille']
 const names=['lock','rain','cage','brush','winch','glasshouse','hinge','train','sea','foam','steps','bronze','sky','silk','stone','glasses',...trios,...scores]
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
 bed(0,'rain',-5.82,-4,.94,14280,.81,.99,.73)
 bed(0,'veille',-1.67,-1.9,.43,9140,4.85)
 bed(0,'stone',-3,-3,.39,4100,1.1,.964)
 bed(1,'cave',-1.824,5.198,.524,9190,11.25)
 bed(1,'stone',.45,7.75,.836,12500,2.118,.981,.28)
 bed(2,'jardin',-.67,7.3,.571,13500,.87)
 bed(2,'glasshouse',2.94,6.48,.992,13200,2.6,1.03,.79)
 bed(3,'stone',-2,7,.837,9010,6,.888)
 bed(3,'glasshouse',-2.11,7.3,.622,10210,4.35,.87,.535)
 bed(3,'veille',2.1,7,.425,7160,10.1,.969)
 bed(4,'ambre',-1.13,5.82,1.473,15300,3.14)
 bed(4,'rain',-4.82,9.5,.38,7650,9.15,.912)
 bed(5,'metro',-3,6,.591,12400,2.862)
 bed(5,'train',-2,9,.374,9190,9.8,.969,.63)
 bed(6,'sea',0,18,1.06,12100,4.16,1,.21)
 bed(6,'foam',-5,12,.576,9150,.12,.978,.78)
 bed(6,'foam',8,15,.451,8310,6.246,.911,.83)
 // The small sound in the lift survives a change of storey.
 const air=gain(0,lp(3100,master)),wind=gain(.085,vault)
 air.connect(wind)
 let lastGear=-10,doorN=0,brush=0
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
   lastGear=-10;doorN=0;brush=epoch
   let halo=c.createBufferSource()
   halo.buffer=clips.veille;halo.loop=true;halo.connect(air);halo.start(epoch,offset%halo.buffer.duration);sources.push(halo)
   for(let bed of beds){
      let a=c.createBufferSource()
      a.buffer=clips[bed.file];a.loop=true;a.playbackRate.value=bed.rate
      a.connect(bed.g);a.start(epoch,(offset*bed.rate+bed.offset)%a.buffer.duration);sources.push(a)
   }
 }
 align()
 const steps=[.14,1.06,2.04,3.09,4.06,5.02,5.99,6.99,8,9.05,10.06,11.02]
 function walk(t,force=1){
   if(t-lastStep<.125)return
   const j=counter++%12,k=[1,4,8,3,6,9,2,10,7,5,11,0][j],i=prev?.i??1
   const p=[1,.957,.92,.94,.898,.91,1.09][i]*(1+.029*Math.sin(k*11.53+counter))
   hit('steps',t,steps[k]-.045,.55,force*(.586+.09*Math.sin(k*5.41)),p,j%2?.145:-.145,sole)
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
   const {i,x,z,yaw,y}=s
   const side=(a,b)=>(Math.cos(yaw)*a-Math.sin(yaw)*b)/Math.max(.64,Math.hypot(a,b))
   const cabin=1-rise(Math.abs(z),.54,2.2)
   set(air.gain,.041+cabin*.192,t,.29)
   for(let room of places){
     const k=room.i, dist=Math.abs(y-levels[k])
     const clear=k===0?1-s.back:Math.max(sat(s.d[k]*1.20),rise(z,2.24,2.87))
     const entrance=k===0?1-s.back:s.gate
     const ratio=rise(dist,0,3.994)
     const raw=k===0?mix(.32,1,Math.max(1-s.back,rise(-z,.65,1.49))):mix(.286,.98,clear)*(.57+.43*entrance)
     const trans=k===0?Math.max(clear,rise(-z,.54,1.53)):clear
     set(room.out.gain,raw*(1-ratio),t,.128)
     set(room.centre.pan,(1-trans)*side(-x,(k?2.18:-2)-z)*.521,t)
     set(room.inlet.frequency,cutoff(90*trans),t,.06)
     set(room.dry.gain,.829+.171*trans,t)
     set(room.wet.gain,[.198,.32,.235,.179,.139,.107,.159][k]+.19*(1-trans),t)
   }
   for(let b of beds){
      let a=b.x-x,d=b.z-z,r=Math.hypot(a,d)
      let face=(Math.sin(yaw)*a+Math.cos(yaw)*d)/Math.max(r,.42)
      let close=b.i?rise(z,.64,3.44):rise(-z,.52,2.18)
      let proximity=1+.281*(1-rise(r,.73,4.71))
      set(b.pan.pan,side(a,d)*close*b.width,t,.045)
      set(b.g.gain,b.amount*proximity,t)
      set(b.f.frequency,b.hz*mix(1,.788+.212*face,close),t)
   }
   let open=i===6?rise(z,4.132,6.827):0
   set(shoeRoom.gain,[.529,.68,.481,.32,.218,.27,.45][i]*(1-open),t)
   set(shoeStone.gain,open*.42,t)
   set(sole.frequency,[7280,4890,6300,5740,3790,4290,6400][i]+open*2370,t)
   const leaf=s.d[i]||0,gate=s.gate,rear=s.back,key=s.key,rot=s.rot
   if(prev){
      let click=prev.gate<=.048&&gate>.048||prev.rear>=.96&&rear<.96
      let shut=prev.gate>.929&&gate<=.929||prev.rear<=.05&&rear>.05
      if(click||shut){
         const v=doorN++%6,rate=[1.01,.949,.894,1.053,.977,.98][v]
         hit('cage',t,click?.446:2.896,click?1.274:.991,click?.896:.719,rate,click?-.315:.304,feet)
      }
      let moving=Math.abs(y-prev.y)>.000035
      if(moving&&!prev.moving&&t-lastGear>1.69){
         lastGear=t
         let len=s.liftLen||travel[s.leaf]||1.95
         hit('winch',t,.04,Math.min(len+.39,3.12),.566,Math.max(.786,2.193/len),.091,feet)
         if(len>3)hit('winch',t+len-2.236,.845,2.533,.427,.72,-.12,feet)
      }
      if(key&&!prev.key)hit('lock',t,2.183,1.376,1.032,1.031,-.179,feet)
      if(prev.rot<.158&&rot>=.158)hit('lock',t,4.205,.986,.73,.886+i*.042,.211,feet)
      if(prev.i===i&&prev.leaf<.077&&leaf>=.077)hit('hinge',t,.284,1.561,1.142,1.073-.051*i,side(1-x,2-z)*.541,feet)
      if(prev.i===i&&prev.leaf>.148&&leaf<=.148)hit('hinge',t,4.864,.864,.337,.829+.041*i,-.026,feet)
   }
   if(i===3&&z>3.311&&t>brush){
      brush=t+5.717
      hit('brush',t,.201,5.55,.953,.937,.446,places[3].inlet)
   }
   if(prev&&t-prev.time>.001&&t-lastCoat>2.73&&Math.abs(Math.sin(s.yaw-prev.yaw))/(t-prev.time)>.93&&s.walk<.1){
     hit('silk',t,.152,1.26,.72,.84,Math.sign(Math.sin(s.yaw-prev.yaw))*.31,feet)
     lastCoat=t
   }
   const pace=Math.floor(s.phase/Math.PI+.24)
   if(prev&&pace!==prev.pace&&s.walk>.22)walk(t,.72+.34*s.walk)
   if(i===1&&z>2.685&&t>=glint){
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
   prev={i,pace,clock:s.t,yaw:s.yaw,time:t,key,rot,gate,rear,leaf,y,moving:prev&&Math.abs(y-prev.y)>.000035}
 }
 const mute=m=>muteGain.gain.setTargetAtTime(m?0:.79,c.currentTime,.034)
 async function dispose(){
    if(closed)return
    closed=true;stop();for(let n of graph)n.disconnect();graph.length=0
    if(!offline)await c.close()
 }
 return {c,tick,cue,align,mute,dispose,analyser,live:()=>sources.length+graph.length+voices.size}
}

