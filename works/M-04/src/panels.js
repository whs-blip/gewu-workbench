import {lab} from './lab.js'
import {acts,sheet} from './score.js'
import {meter} from './meter.js'
const $=id=>document.getElementById(id)
export function panels(api){
 const {T,st,signal,audio,view,model,k,defs,clock,demo,manual,canvas,log,knob,resize,seek,playRecord,step,setMode,mode,togglePlane}=api
 const meterDraw=meter(st,T,signal)
 const on=(el,type,fn,opts={})=>el.addEventListener(type,fn,{...opts,signal})
 const click=(id,fn)=>on($(id),'click',fn)
 function save(file,data){
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
  const a=document.createElement('a');a.href=url;a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(url),500)
 }
 function sync(write=false){
  for(const key in defs){
   $(key).value=k[key];$(key+'Val').textContent=k[key]+' '+defs[key].unit
  }
  if(write&&!manual)history.replaceState(null,'','#'+new URLSearchParams(k))
 }
 function pure(){document.body.classList.toggle('pure');resize()}
 function error(e){log('error',e.message);pane('logs',true)}
 function recipe(obj){
  if(!obj||Object.keys(obj).length!==Object.keys(defs).length)throw Error('配方须包含 16 项参数')
  for(const [key,d]of Object.entries(defs)){
   const v=obj[key],n=(v-d.min)/d.step
   if(!Number.isFinite(v)||v<d.min||v>d.max||Math.abs(n-Math.round(n))>1e-7)throw Error(d.label+' 不符合配方范围或步长')
  }
  for(const key in defs)knob(key,obj[key],false)
  sync(true)
 }
 async function read(file){
  try{
   const obj=JSON.parse(await file.text())
   if(obj.events)playRecord(obj)
   else recipe(obj.knobs)
   log('info','已载入 '+file.name)
  }catch(e){error(e)}
 }
 function pane(id,open=$(id).hidden){
  for(const b of document.querySelectorAll('[data-pane]')){
   const active=open&&id===b.dataset.pane
   b.classList.toggle('active',active);$(b.dataset.pane).hidden=!active
  }
  document.body.classList.toggle('drawer',open);resize()
 }
 function init(){
  for(const [key,d]of Object.entries(defs)){
   const label=document.createElement('label')
   label.innerHTML='<span>'+d.label+'</span><input type="range" id="'+key+'" min="'+d.min+'" max="'+d.max+'" step="'+d.step+'"><output id="'+key+'Val"></output>'
   $('ranges').append(label)
   on($(key),'input',e=>knob(key,e.target.value))
  }
  sync()
  if(location.hash)try{
   const q=new URLSearchParams(location.hash.slice(1))
   for(const key in defs)if(q.has(key))knob(key,q.get(key),false)
  }catch(e){error(e)}
  for(const obj of [...st.root.children,...st.bench.children]){
   if(!obj.name)continue
   const label=document.createElement('label'),eye=document.createElement('input')
   eye.type='checkbox';eye.checked=obj.visible;label.append(eye,obj.name);$('tree').querySelector('div').append(label)
   on(eye,'change',()=>{obj.visible=eye.checked})
  }
  $('path').value=new URLSearchParams(location.search).get('backend')||'auto'
  on($('path'),'change',()=>{const u=new URL(location.href);u.searchParams.set('backend',$('path').value);location.href=u})
  on($('quality'),'change',resize)
  for(const b of document.querySelectorAll('button[data-mode]'))on(b,'click',()=>{
   setMode(b.dataset.mode);if(b.dataset.mode==='game')st.camera('wide')
  })
  for(const b of document.querySelectorAll('[data-shot]'))on(b,'click',()=>st.camera(b.dataset.shot))
  for(const b of document.querySelectorAll('[data-pane]'))on(b,'click',()=>pane(b.dataset.pane))
  click('pause',()=>clock.play(false));click('play',()=>clock.play(true));click('step',()=>clock.single(step))
  click('pure',pure);click('rail',()=>{document.body.classList.toggle('compact');resize()})
  click('full',async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen()}catch(e){error(e)}})
  on($('rate'),'change',()=>{clock.rate=+$('rate').value})
  click('slice',()=>{$('slice').textContent=togglePlane()?'平面溶解':'球形溶解'})
  click('sound',async()=>{
   const yes=await audio.enable(!$('sound').classList.contains('active'))
   $('sound').classList.toggle('active',yes);$('sound').textContent=yes?'静音':'开声'
  })
  click('demo',()=>{playRecord(demo,true);pane('timeline',true)})
  click('preset',()=>save('preset.json',{knobs:k}));click('record',()=>save('replay.json',model.replay()))
  click('import',()=>$('pick').click());on($('pick'),'change',e=>{if(e.target.files[0])read(e.target.files[0]);e.target.value=''})
  on(window,'dragover',e=>e.preventDefault());on(window,'drop',e=>{e.preventDefault();if(e.dataTransfer.files[0])read(e.dataTransfer.files[0])})
  on($('seek'),'input',e=>seek(+e.target.value))
  on(window,'keydown',e=>{
   if(e.ctrlKey||e.metaKey||e.altKey||e.repeat||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return
   if(e.code==='KeyH'||(e.code==='Escape'&&document.body.classList.contains('pure')))pure()
   if(e.code==='KeyX')setMode(mode()==='xray'?'game':'xray')
   if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();clock.play(!clock.running)}
  })
  on(canvas,'pointerdown',e=>{
   if(!st.start(e,k))return
   e.stopImmediatePropagation();canvas.setPointerCapture(e.pointerId)
   canvas.style.cursor='grabbing'
  },{capture:true})
  on(canvas,'pointermove',e=>{
   const input=st.move(e)
   if(input){const [key,value]=input;knob(key,value)}
  })
  function stop(e){if(st.dragging){st.stop();canvas.style.cursor='grab'}}
  for(const t of ['pointerup','pointercancel','lostpointercapture'])on(canvas,t,stop)
  on(canvas,'dblclick',pure)
  chart.init()
 }
 const chart=lab({...api,save,on,click,error,pure})
 let saved='',sig=''
 const tags=Array.from({length:4},()=>{
  const span=document.createElement('span');$('labels').append(span);return span
 })
 function refresh(v,frame,ms,horizon,label){
  meterDraw(frame,ms,v)
  if(mode()==='xray'){
   const p=st.rig.point(st.rig.shoulder)
   const z=k.viewDistance-4.68
   const positions=[[0,.07,z-2.04],[.06,3.43,-4.67],[-.14,1.91,-3.14],[p.x+1.13,p.y+.56,p.z+.11]]
   positions.forEach((a,i)=>{
    const b=new T.Vector3(...a).project(st.eye)
    tags[i].hidden=b.z>1||Math.abs(b.x)>.98||Math.abs(b.y)>.96
    tags[i].style.left=(b.x+1)*50+'%';tags[i].style.top=(1-b.y)*50+'%'
    tags[i].textContent=['HFOV  '+v.horizontal.toFixed(2)+'°','TOP  +'+v.top.toFixed(2)+'°','C  '+(v.center>=0?'+':'')+v.center.toFixed(2)+'°','τ  '+v.torque.toFixed(2)+' N·m   CE '+v.ce.toFixed(1)+'%'][i]
   })
  }
  $('play').classList.toggle('active',clock.running);$('pause').classList.toggle('active',!clock.running)
  $('counter').textContent='T '+v.tick+' · '+(v.tick/120).toFixed(2)+' s'
  $('seek').max=Math.max(1,horizon);$('seek').value=v.tick
  const current=Object.values(k).join()
  if(current!==saved){sync(!!saved);saved=current;resize()}
  const sign=[current,v.plane,v.progress.toFixed(2)].join()
  if(sign===sig)return
  sig=sign
  chart.update(v)
  $('slice').textContent=v.plane?'平面溶解':'球形溶解'
  const metrics=[['视距',k.viewDistance.toFixed(2)+' m'],['幕顶仰角',v.top.toFixed(2)+'°'],['CE 消耗',v.ce.toFixed(1)+'%']]
  $('deck').innerHTML=metrics.map(([n,b],i)=>'<div>'+n+'<strong class="'+(i===2?v.risk:i&&v.near?'red':'')+'">'+b+'</strong></div>').join('')
  const cards=[['水平视角　/　HFOV',v.horizontal.toFixed(2)+'°','幕心 +'+v.center.toFixed(2)+'°　幕顶 +'+v.top.toFixed(2)+'°'],
   ['耐力消耗　/　CE',v.ce.toFixed(2)+'%',v.extrapolated?'低负荷教学延拓':'往复任务　S '+(100*v.relative).toFixed(2)+'%'],
   ['霍尔尺度　/　'+v.zone,k.viewDistance.toFixed(2)+' m','0.45　/　1.20　/　3.60 m'],
   ['GB 45438—2025',k.kioskMode?'无人展映':'交互步进','显式提示　/　隐式字段自检 '+(chart.valid()?'✓':'待核')]]
  $('telemetry').innerHTML=cards.map(([n,b,t],i)=>'<div><small>0'+(i+1)+'　/　'+n+'</small><strong>'+b+'</strong><small>'+t+'</small></div>').join('')
  $('warning').hidden=!v.near&&v.risk!=='red'
  $('warning').textContent=[v.near?'△ 仰角超过 25°':'',v.risk==='red'?'△ 高负荷 · 休息或降低手臂':''].filter(Boolean).join('　')
  $('status').textContent='●　'+label+'　 /　Draco · PMREM　 /　'+(k.kioskMode?'无人展映':'交互步进')+'　 /　0'+(v.act+1)+' '+acts[v.act]+'　 /　'+v.zone+'区 · 按住地面或右臂拖动'
 }
 return {init,sync,refresh,dispose:()=>chart.dispose()}
}
