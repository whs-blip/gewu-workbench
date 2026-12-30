// Mandarin syllables derived from https://github.com/hanziguru/pinyin-audio
// HanziGuru, educational and non-commercial use only. Edited, normalized and repacked.
// Pronunciation data adapted from sherpa-onnx Kokoro v1.1-zh, see speech.LICENSE.txt.
let bank
async function load(){
 const [{bank:meta,pairs},bytes]=await Promise.all([fetch('./radio.json').then(r=>r.json()),fetch('./radio.mp3').then(r=>r.arrayBuffer())])
 const Decoder=window.OfflineAudioContext||window.webkitOfflineAudioContext
 const audio=await new Decoder(1,1,16000).decodeAudioData(bytes)
 const lookup=new Map()
 for(const entry of Object.values(meta)) for(const ch of entry[2])lookup.set(ch,entry)
 return {lookup,data:audio.getChannelData(0),meta,pairs}
}
export async function radio(ctx,text,roleIndex){
 try{
  const {lookup,data,meta,pairs}=await(bank??=load())
  const chars=Array.from(text.replace(/[0-9]/g,n=>'零一二三四五六七八九'[n]))
  const pieces=[],marks=[],rate=[.87,1,.99,.85,.94,1.045,1.025][roleIndex]||1
  let n=0
  for(let i=0;i<chars.length;i++){
   const ch=chars[i],pair=ch+(chars[i+1]||'')
   const variant=pairs[pair]?.[0]||pairs[(chars[i-1]||'')+ch]?.[1]
   const entry=meta[variant]||lookup.get(ch==='嗯'?'恩':ch)
   marks.push(n/16)
   if(!entry){n+=/[。！？]/.test(ch)?4290:1840;continue}
   const [start,len]=entry
   const tail=i===chars.length-1||/[，。…？！]/.test(chars[i+1])
   const short=/[了呢着的得个吧呀吗啊]/.test(ch)&&!tail
   const speed=rate*(tail?.972:1)*(short?1.045:1)*(1+.012*Math.sin(i*2.78))
   const size=Math.round(len/speed*(short?.84:1))
   pieces.push({start,n,size,speed,short})
   n+=size-120
  }
  if(!pieces.length)return null
  n+=120
  const buffer=ctx.createBuffer(1,n,16000),out=buffer.getChannelData(0)
  for(const p of pieces)for(let i=0;i<p.size;i++){
   const t=i*p.speed,j=Math.floor(t),f=t-j
   const sample=(1-f)*data[p.start+j]+f*data[p.start+j+1]
   out[p.n+i]+=sample*(p.short?.79:1)*Math.min(1,(p.size-i)/160)
  }
  marks.push(n/16)
  return {buffer,marks}
 }catch{bank=null;return null}
}
