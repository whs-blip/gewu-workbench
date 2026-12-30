import {mountCharts} from './charts.js'
import {meter} from './meter.js'
const $=id=>document.getElementById(id)
export function panels(api){
 const {T,st,signal,audio,view,model,k,defs,clock,demo,manual,canvas,log,L,knob,resize,seek,playRecord,step,setMode,mode,togglePlane}=api
 const meterDraw=meter(st,T,signal)
 const chart=mountCharts($('editor'),L,{knob,tamper:value=>model.send('tamper',value)})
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
  function hit(e){
   const b=canvas.getBoundingClientRect()
   return st.hit(2*(e.clientX-b.left)/b.width-1,1-2*(e.clientY-b.top)/b.height,model.view())
  }
  on(canvas,'pointermove',e=>{
   if(e.buttons||model.view().tour)return
   const i=hit(e);canvas.style.cursor=i==null?'grab':'pointer'
   if(i!=null)knob('monthIndex',i)
  })
  on(canvas,'click',async e=>{
   const i=hit(e)
   if(i==null){if(e.detail===2)pure();return}
   if(k.monthIndex===i)audio.note(i)
   else knob('monthIndex',i)
  })
  click('pair',()=>knob('layoutMode',0));click('single',()=>knob('layoutMode',1))
  click('tour',async()=>{
   if(model.view().tour){model.send('tour',0);audio.seek();return}
   const yes=await audio.enable(true)
   $('sound').classList.toggle('active',yes);$('sound').textContent=yes?'静音':'开声'
   clock.play(true);audio.update(k.volume,true);model.send('tour',1)
  })
 }
 let last='',saved=''
 function refresh(v,frame,ms,horizon,label){
  meterDraw(frame,ms,v);chart.update(k,v)
  $('play').classList.toggle('active',clock.running);$('pause').classList.toggle('active',!clock.running)
  $('counter').textContent='T '+v.tick+' · '+(v.tick/120).toFixed(2)+' s'
  $('seek').max=Math.max(1,horizon);$('seek').value=v.tick
  const sign=[v.hash,v.index,v.lf?.toFixed(4),v.plane,v.tour,k.layoutMode,k.encodingMode].join()
  const current=Object.values(k).join()
  if(current!==saved){sync(!!saved);saved=current}
  if(sign===last)return
  last=sign
  const lf=v.lf===null?'未定义':v.lf.toFixed(3)
  $('pair').classList.toggle('active',k.layoutMode===0)
  $('single').classList.toggle('active',k.layoutMode===1)
  $('tour').disabled=v.tamper;$('tour').textContent=v.tour?'停止巡演':'♪ 巡演 24 月'
  $('slice').textContent=v.plane?'平面溶解':'球形溶解'
  const month=v.month,rate=month['Disease.rate'],drop=L.totals.drop['Disease.rate']
  const metrics=[['月序',month.date],['病亡率',rate.toFixed(1)+'‰'],['面积 LF',lf]]
  $('deck').innerHTML=metrics.map(([n,b])=>'<div>'+n+'<strong>'+b+'</strong></div>').join('')
  const cards=[['SHA-256 · '+(v.tamper?'已拦截':'一致'),v.hash.slice(0,10)+'…','账本 / '+L.rows.length+' 月'],
   [month.date+'　年化率 ‰',rate.toFixed(1),'疾病　·　战伤 '+month['Wounds.rate']+'　其他 '+month['Other.rate']],
   ['面积谎言因子　LF',lf,'参照 1854.12　/　'+(k.encodingMode?'线性半径':'等面积')],
   ['两期病亡率均值降幅',drop.toFixed(2)+'%','东部英军　·　每期 12 个月']]
  $('telemetry').innerHTML=cards.map(([n,b,t],i)=>'<div><small>0'+(i+1)+'　/　'+n+'</small><strong>'+b+'</strong><small>'+t+'</small></div>').join('')
  $('warning').hidden=!v.tamper
  $('status').textContent='●　'+label+'　 /　Draco · PMREM　 /　'+(v.tamper?'已阻断篡改':v.hash.slice(0,12))+'　 /　'+month.date+'　·　'+(v.index>=12?'整治后 · 示意':'整治前 · 示意')
 }
 return {init,sync,refresh,dispose:()=>chart.dispose()}
}
