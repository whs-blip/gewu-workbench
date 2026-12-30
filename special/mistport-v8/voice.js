import {clips} from './lines.js';
const $=id=>document.getElementById(id);

// A single foreground voice. Late load events must never speak over the next guest.
export function createVoice(audio,guard=null){
  const buffers=new Map(),synth=window.speechSynthesis;
  const replay=$('speak'),toggle=$('muteVoice'),note=$('voiceState');
  let current,playing,muted=false,playCount=0,suppressedCount=0,lastStatus='待机';
  synth?.getVoices();
  function label(status){
    lastStatus=status||'待机';
    note.textContent=status;
    replay.setAttribute('aria-label',playing?'停止朗读':'重听台词');
    replay.title=playing?'停止朗读':'重听台词';
    $('studySpeak').textContent=playing?'停止朗读':'重听台词';
    replay.classList.toggle('speaking',!!playing);
  }
  function stop(){
    const item=playing;
    if(!item)return;
    playing=null;
    clearTimeout(item.timer);
    item.p.voice={done:true};
    item.source?.stop();
    if(item.utterance)synth.cancel();
    audio.duck?.(false);
    label('重听');
  }
  function finish(item,message='重听'){
    if(playing!==item)return;
    clearTimeout(item.timer);playing=null;
    item.p.voice={done:true};
    audio.duck?.(false);label(message);
  }
  // Drive jaw opening from both phoneme timing and energy in a 50 ms window.
  function playBuffer(item,buffer,offset,marks,status){
    if(item!==playing)return;
    const ctx=audio.context,source=item.source=ctx.createBufferSource();
    source.buffer=buffer;
    source.connect(ctx.destination);
    source.onended=()=>finish(item,status==='配音播放中'?'重听':'重听 · 备用语音');
    // Preserve this excerpt even if the browser detaches sample data on start.
    const rate=buffer.sampleRate,duration=marks.at(-1)/1000;
    const samples=buffer.getChannelData(0).slice(offset*rate,(offset+duration)*rate);
    const start=ctx.currentTime+.025;
    item.p.voice={marks,now:()=>Math.max(0,ctx.currentTime-start),level(t){
      const index=Math.floor((t+.008)*rate),r=Math.floor(rate*.025);
      let energy=0;
      for(let i=Math.max(0,index-r);i<Math.min(samples.length,index+r);i+=6)
        energy+=samples[i]*samples[i];
      return Math.min(1,Math.sqrt(energy*3/r)*13);
    }};
    item.p.lineId++;
    audio.duck(true);
    source.start(start,offset,duration);
    label(status);
  }
  // Some browsers emit "end" immediately even when no Mandarin voice is installed.
  async function backup(item){
    if(item!==playing||item.backup)return;
    item.backup=true;
    clearTimeout(item.timer);
    if(item.utterance){
      const u=item.utterance;
      u.onstart=u.onend=u.onerror=u.onboundary=null;
      item.utterance=null;synth.cancel();
    }
    item.p.voice={waiting:true};
    audio.duck?.(false);
    label('准备备用语音');
    try{
      if(audio.context){
        const {radio}=await import('./radio.js');
        if(item!==playing)return;
        const clip=await radio(audio.context,item.text,item.i);
        if(clip){playBuffer(item,clip.buffer,0,clip.marks,'备用语音播放中');return}
      }
    }catch{}
    finish(item,'语音不可用，点重听再试');
  }
  function system(item){
    const {p,i,text}=item;
    const fail=()=>backup(item);
    if(!synth||!window.SpeechSynthesisUtterance){fail();return}
    const voices=synth.getVoices();
    const choices=voices.filter(v=>/^zh([-_](CN|Hans|SG))?($|[-_])/i.test(v.lang));
    if(voices.length&&!choices.length){fail();return}
    const female=[1,2,5,6].includes(i);
    const match=female?/tingting|mei-jia|xiaoxiao|xiaoyi|ting-ting|female|晓|婷婷|小艺/i:/yunxi|yunjian|yunyang|li-mu|liliang|云|男声|\bmale\b/i;
    const list=choices.filter(v=>match.test(v.name));
    const u=item.utterance=new window.SpeechSynthesisUtterance(text);
    const voice=list.length?list[i%list.length]:choices[0];
    if(voice)u.voice=voice;
    u.lang=voice?.lang||'zh-CN';
    u.rate=[.9,.97,.93,.87,1.06,.91,1][i];u.pitch=[.78,.98,1.12,.87,.95,1.03,1.06][i];
    let started;
    u.onstart=()=>{
      if(item!==playing)return;
      clearTimeout(item.timer);
      started=performance.now();
      const pace=1.09*u.rate;
      const clock=p.voice={at:performance.now(),pace,offset:0,now(){return this.offset+(performance.now()-this.at)*.001*this.pace}};
      u.onboundary=e=>{
        if(item===playing&&e.charIndex>=0){clock.index=e.charIndex;clock.at=performance.now()}
      };
      audio.duck(true);label('系统朗读中');
      item.timer=setTimeout(fail,5000+text.length*480);
    };
    u.onend=()=>{
      const minTime=Math.min(1400,(text.match(/[\u4e00-\u9fff]/g)||[]).length*49);
      if(started===undefined||performance.now()-started<minTime)fail();
      else finish(item,'重听 · 系统朗读');
    };
    u.onerror=fail;
    item.timer=setTimeout(fail,5500);
    try{synth.speak(u)}catch{fail()}
  }
  async function recorded(item,clip){
    const [name,offset,marks]=clip,ctx=audio.context;
    if(!buffers.has(name)){
      const decoded=fetch('./'+name+'.mp3').then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b));
      if(buffers.size===2)buffers.delete(buffers.keys().next().value);
      buffers.set(name,decoded);
    }
    try{
      const buffer=await buffers.get(name);
      playBuffer(item,buffer,offset,marks,'配音播放中');
    }catch{
      buffers.delete(name);
      if(playing===item)system(item);
    }
  }
  function play({force=false}={}){
    if(!current)return;
    const key=current.i+':'+current.text;
    if(guard&&!guard.claimVoice(key,performance.now(),{force})){
      suppressedCount++;
      label('已防重播');
      return;
    }
    stop();
    const {p,text}=current;
    p.lineId=(p.lineId||0)+1;p.voice=null;
    if(muted||!audio.enabled||document.hidden){label('人声已关');return}
    playCount++;
    const item=playing={...current};
    p.voice={waiting:true};
    label('准备语音');
    const clip=clips[current.i+' '+text]||(Object.hasOwn(clips,text)&&clips[text]);
    if(clip&&audio.context)recorded(item,clip);
    else system(item);
  }
  function setMuted(value){
    muted=value;
    toggle.setAttribute('aria-pressed',String(muted));
    toggle.textContent=muted?'开人声':'静音';
    if(muted){stop();label('人声已关')}
  }
  function replayLine(){
    if(playing){stop();return}
    if(!current)return;
    if(!audio.enabled)$('sound').click();
    setMuted(false);current.p.listening=false;play({force:true});
  }
  replay.onclick=replayLine;
  $('studySpeak').onclick=replayLine;
  toggle.onclick=()=>{if(muted)replayLine();else setMuted(true)};
  document.addEventListener?.('visibilitychange',()=>{if(document.hidden)stop()});
  function clear(){stop();current=null;label('')}
  return {stop,clear,
    stats(){return {speaking:!!playing,muted,playCount,suppressedCount,status:lastStatus}},
    say(p,i,line){
    if(p.object)return;
    const text=line.replace(/（进度仅本次有效）/g,'').replace(/^她把唱针.*\n/,'').replace(/」南音笑.*\n「/,'').replace(/^「|」$/g,'');
    current={p,i,text};p.spokenText=text;p.lineLength=Array.from(text).length;
    play({force:false});
  }};
}
