import {meter} from './meter.js'
const $=id=>document.getElementById(id)
export function panels(api){
 const {T,st,signal,audio,view,model,k,defs,clock,demo,manual,canvas,log,focus,knob,resize,seek,playRecord,step,setMode,mode,togglePlane}=api
 const meterDraw=meter(st,T,signal)
 const on=(el,type,fn)=>el.addEventListener(type,fn,{signal})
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
  if(Object.keys(defs).some(key=>!Number.isFinite(obj?.[key])))throw Error('缺少 16 项数值参数')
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
  function hit(e){
   const b=canvas.getBoundingClientRect()
   return st.hit(2*(e.clientX-b.left)/b.width-1,1-2*(e.clientY-b.top)/b.height,model.view())
  }
  on(canvas,'pointermove',e=>{
   if(e.buttons)return
   const h=hit(e);canvas.style.cursor=h?'pointer':'grab'
   if(h?.where)focus(h.idx,h.where)
  })
  let start
  on(canvas,'pointerdown',e=>{start=[e.clientX,e.clientY]})
  on(canvas,'click',e=>{
   if(!start||Math.hypot(start[0]-e.clientX,start[1]-e.clientY)>6)return
   const h=hit(e)
   if(h?.lever){
    if(!model.send({type:e.shiftKey||!model.view().canUndo?'redo':'undo'}))log('warn','尚无可用的历史版本')
   }else if(h?.where)focus(h.idx,h.where.page==='label'?null:h.where)
   else if(e.detail===2)pure()
  })
 }
 let last=''
 function refresh(v,frame,ms,horizon,label){
  meterDraw(frame,ms,v)
  $('play').classList.toggle('active',clock.running);$('pause').classList.toggle('active',!clock.running)
  $('counter').textContent='T '+v.tick+' · '+(v.tick/120).toFixed(2)+' s'
  $('seek').max=Math.max(1,horizon);$('seek').value=v.tick
  const sign=[v.hash,v.phase,v.blocked,v.contrast,v.chaos,v.rate,st.selected,v.rows.length,v.sources.length].join()
  if(sign===last)return
  last=sign
  const cards=[['溯源命中',(v.rate*100).toFixed(1)+'%'],['无据拦截',v.blocked+' 句'],['WCAG 2.2',v.contrast.toFixed(2)+'∶1'],['界面态',v.chaosName]]
  $('deck').innerHTML=cards.slice(0,3).map(([a,b])=>'<div>'+a+'<strong>'+b+'</strong></div>').join('')
  $('telemetry').innerHTML=cards.map(([a,b],i)=>'<div><small>0'+(i+1)+'　/　'+a+'</small><strong>'+b+'</strong></div>').join('')
  for(const b of $('flow').children)b.classList.toggle('active',b.textContent===v.phase)
  $('warning').hidden=!!v.rows[st.selected]?.sourceId
  $('status').textContent='●　'+label+'　 /　Draco · PMREM　 /　'+v.sources.length+' 条文献　 /　'+v.phase+' · '+v.hash.slice(0,12)
 }
 return {init,sync,refresh}
}
