import {context,reply} from './talk.js';
import {createVoice} from './voice.js';
const $=id=>document.getElementById(id);
export function conversation(audio,guard=null){
  const voice=createVoice(audio,guard);
  let cloud=false,request;
  const field=$('ask'),form=$('freeTalk'),line=$('line'),mode=$('mode'),settings=$('modelPanel'),study=$('study');
  const memories=new Map();
  let active,worker,pending,ready=false,limit;
  function offline(label){
    clearTimeout(limit);
    worker?.terminate();
    worker=null;ready=false;
    mode.textContent=cloud?'云端 AI':'本地对话';
    $('cloudNote').hidden=!cloud;
    $('loadModel').textContent='启用本机大模型';
    $('modelStatus').textContent=label;
    if(pending){const a=pending;pending=null;a.finish(a.fallback,'模型未响应 · 本地回复')}
  }
  offline('当前使用离线本地对话（零外网请求）。');
  function fail(){
    if(!worker)return;
    offline('未能运行大模型，已恢复本地对话。请检查网络和设备可用内存。');
    mode.textContent='本地 · 重试';
  }
  mode.onclick=()=>settings.showModal();
  function select(on){
    cloud=on;offline(on?'当前使用云端 AI。':'当前使用本地对话。');settings.close();
  }
  $('useLocal').onclick=()=>select(false);
  $('useCloud').onclick=()=>select(true);
  $('modelBack').onclick=()=>settings.close();
  $('loadModel').onclick=()=>{
    if(worker){offline('当前使用本地对话。');return}
    cloud=false;$('cloudNote').hidden=true;
    $('loadModel').textContent='取消加载';
    $('modelStatus').textContent='正在连接模型库，可先返回游戏…';
    mode.textContent='加载中';
    try{
      const current=worker=new Worker('./local-model.js',{type:'module'});
      current.onerror=()=>{if(current===worker)fail()};
      limit=setTimeout(fail,240000);
      current.onmessage=({data})=>{
        if(current!==worker)return;
        if(data.type==='progress'){
          mode.textContent=data.percent+'%';
          $('modelStatus').textContent=data.percent<100?'已下载 '+data.percent+'% · 可返回游戏继续聊天':'正在初始化模型…';
        }else if(data.type==='ready'){
          clearTimeout(limit);ready=true;mode.textContent='本机 AI';
          $('modelStatus').textContent='模型已就绪，后续消息由本机生成。';
          $('loadModel').textContent='关闭大模型';
        }else if(data.type==='error')fail();
        else if(pending&&pending.id===data.id){
          clearTimeout(limit);
          const a=pending;pending=null;
          const text=data.text?.trim().replace(/^.{1,6}[：:]\s*/,'').slice(0,100);
          if(text)a.finish(text,'本机 AI');
          else a.finish(a.fallback,'本地回复');
        }
      };
      current.postMessage({type:'load'});
    }catch{offline('此浏览器无法启动本机模型，仍可使用本地对话。')}
  };
  function closeStudy(){
    if(active)active.p.study=null;
    study.close();
  }
  $('closeView').onclick=()=>{
    if(!active)return;
    active.p.study={yaw:0,pitch:0};
    $('studyName').textContent=active.p.name;
    study.showModal();
  };
  $('studyBack').onclick=closeStudy;
  study.oncancel=e=>{e.preventDefault();closeStudy()};
  let drag;
  study.onpointerdown=e=>{
    if(e.target!==study)return;
    study.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,...active.p.study};
  };
  function turn(yaw,pitch){
    const p=active.p;
    p.study.yaw=Math.max(-1.13,Math.min(p.style==='courier'?.14:1.13,yaw));
    p.study.pitch=Math.max(-.22,Math.min(p.style==='courier'?.085:.22,pitch));
  }
  study.onpointermove=e=>{
    if(study.hasPointerCapture(e.pointerId)&&drag)
      turn(drag.yaw+(drag.x-e.clientX)*.0043,drag.pitch+(e.clientY-drag.y)*.0023);
  };
  study.onkeydown=e=>{
    const {yaw,pitch}=active.p.study;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight')turn(yaw+(e.key==='ArrowLeft'?-.09:.09),pitch);
    if(e.key==='ArrowUp'||e.key==='ArrowDown')turn(yaw,pitch+(e.key==='ArrowUp'?.03:-.03));
    if(e.code==='KeyF'&&!e.repeat){e.preventDefault();closeStudy()}
  };
  function reset(){
    request?.abort();request=null;
    voice.clear();
    mode.disabled=$('speak').disabled=$('studySpeak').disabled=false;
    if(active){
      active.p.listening=false;
      if(study.open)closeStudy();
      if(settings.open)settings.close();
      active=null;
    }
    if(pending){clearTimeout(limit);pending=null}
    $('echo').textContent='';field.value='';field.disabled=$('send').disabled=false;
  }
  function open(p,i,s){
    reset();
    if(p.object)return;
    if(!memories.has(i))memories.set(i,{turns:[],history:[]});
    field.placeholder='和'+p.name+'聊聊…';
    active={p,i,s,m:memories.get(i)};
  }
  field.oninput=()=>{
    if(active){
      active.p.listening=!!field.value.trim();
      if(active.p.listening)voice.stop();
    }
  };
  let serial=0;
  form.onsubmit=async e=>{
    e.preventDefault();
    const q=field.value.trim().slice(0,128);
    if(!active||!q||pending||request)return;
    voice.clear();
    const session=active,{p,i,s,m}=session;
    const next={...m},fallback=reply(i,p,s,q,next);
    $('echo').textContent='你　'+q;
    field.value='';
    function finish(a,source){
      if(active!==session)return;
      mode.disabled=$('speak').disabled=$('studySpeak').disabled=field.disabled=$('send').disabled=false;
      $('echo').textContent=source+'　/　你说　'+q;
      line.textContent=a;
      Object.assign(m,next);m.turns=[...m.turns.slice(-3),{q,a}];
      p.listening=false;voice.say(p,i,a);
      if(innerWidth>900)field.focus({preventScroll:true});
    }
    if(!cloud&&!ready)return finish(fallback,'本地回复');
    mode.disabled=$('speak').disabled=$('studySpeak').disabled=true;
    p.listening=true;
    field.disabled=$('send').disabled=true;
    line.textContent='…';
    if(cloud){
      const ctrl=request=new AbortController();
      const timer=setTimeout(()=>ctrl.abort(),42000);
      line.textContent=p.name+'正在想…';
      try{
        const response=await fetch('/api/dialogue',{method:'POST',signal:ctrl.signal,
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({id:i,q,history:m.history,quest:s.quest,signal:s.signal})});
        if(!response.ok)throw Error('cloud offline');
        const {answer}=await response.json();
        if(active!==session||request!==ctrl)return;
        if(!answer?.trim())throw Error('empty answer');
        next.history=[...m.history.slice(-2),{q,a:answer}];
        finish(answer,'云端 AI');
      }catch{
        if(active===session&&request===ctrl)finish(fallback,'云端未响应 · 本地回复');
      }finally{clearTimeout(timer);if(request===ctrl)request=null}
      return;
    }
    pending={id:++serial,fallback,finish};
    limit=setTimeout(fail,35000);
    worker.postMessage({type:'generate',id:serial,messages:context(i,p,s,q,next,fallback)});
  };
  function memorySummary(){
    const out=[];
    for(const [id,m] of memories.entries()){
      out.push({id,name:m.name||'',like:m.like||'',topic:m.topic||'',turns:m.turns?.length||0});
    }
    return out;
  }
  return {open,reset,stopVoice:voice.stop,voiceStats:voice.stats,memorySummary,say:voice.say,forget:()=>{memories.clear();guard?.resetMemories?.()}};
}
