// 年化病亡率越高，基频越低。等比例的数值步进在对数音高轴上等距。
export function pitch(rate,maxRate){
 if(!(maxRate>0&&rate>=0&&rate<=maxRate))throw RangeError('死亡率超出映射域')
 return 110*2**((1-rate/maxRate)*31/12)
}

export function music(ledger){
 const key='Disease.rate'
 const highest=Math.max(...ledger.rows.map(row=>row[key]))
 const voices=new Set()
 let ctx,bus,on=false,running=true,level=.48,disposed=false
 function update(volume,playing){
  if(running&&!playing)seek()
  running=playing
  const next=Math.min(1,Math.max(0,volume/100))
  if(next===level)return
  level=next
  if(bus)bus.gain.setTargetAtTime(level,ctx.currentTime,.015)
 }
 function seek(){
  for(const voice of voices){
   for(const source of voice.sources){source.onended=null;source.stop();source.disconnect()}
   voice.out.disconnect()
  }
  voices.clear()
 }
 async function enable(value){
  if(disposed)return false
  if(!value){
   on=false
   seek()
   if(ctx?.state==='running')await ctx.suspend()
   return false
  }
  if(!ctx){
   ctx=new AudioContext()
   bus=ctx.createGain()
   bus.gain.value=level
   bus.connect(ctx.destination)
  }
  await ctx.resume()
  on=!disposed&&ctx?.state==='running'
  return on
 }
 function note(index){
  if(!on||!running||!level||!ledger.rows[index]||ledger.view().tampered)return
  const rate=ledger.rows[index][key],pressure=rate/highest
  const hz=pitch(rate,highest),at=ctx.currentTime
  const out=ctx.createStereoPanner()
  out.pan.value=(index/23-.5)*.65
  out.connect(bus)
  const sources=new Set(),voice={out,sources}
  voices.add(voice)
  // 铜磬的非整数分音及接近基频的双峰。高频分量在低沉音区更快消退。
  function mode(multiple,weight,length){
   if(hz*multiple>=ctx.sampleRate*.48)return
   const s=ctx.createOscillator(),env=ctx.createGain()
   sources.add(s)
   s.frequency.setValueAtTime(hz*multiple,at)
   env.gain.setValueAtTime(0,at)
   env.gain.linearRampToValueAtTime(weight,at+.008)
   env.gain.exponentialRampToValueAtTime(.000025,at+length)
   s.connect(env);env.connect(out)
   s.onended=()=>{
    s.disconnect();env.disconnect();sources.delete(s)
    if(!sources.size){out.disconnect();voices.delete(voice)}
   }
   s.start(at);s.stop(at+length+.01)
  }
  mode(1,.15,1.6+pressure*.7)
  mode(1.003+.018*pressure,.055,1.35)
  mode(2.023,.039+.012*pressure,1.15)
  mode(2.707,.03,.96)
  mode(4.139,.047-.038*pressure,.85-.4*pressure)
  mode(6.497,.032-.027*pressure,.55-.3*pressure)
  mode(9.71,.013,.09)
 }
 async function dispose(){
  on=false;disposed=true;seek()
  bus?.disconnect()
  if(ctx&&ctx.state!=='closed')await ctx.close()
  ctx=bus=null
 }
 return {enable,note,update,seek,dispose,count:()=>voices.size+(ctx?1:0)}
}
