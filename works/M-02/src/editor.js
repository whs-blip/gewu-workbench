import {palette,states,tasks} from './curator.js'

const el=(tag,cls,text='')=>{
 const n=document.createElement(tag);n.className=cls;n.textContent=text;return n
}
const button=(label,action,id,cls='')=>{
 const b=el('button',cls,label);b.type='button';b.dataset.op=action
 if(id!==undefined)b.dataset.index=id
 return b
}
export function mountEditor(host,curator,{focus:onFocus=()=>{},knob}={}){
 const controller=new AbortController()
 const root=el('div','m2ed')
 const $=sel=>root.querySelector(sel)
 const on=(type,fn)=>root.addEventListener(type,fn,{signal:controller.signal})
 root.innerHTML=`
 <section>
  <div class="ed-heading"><strong>委托策展</strong><span class="ed-phase"></span></div>
  <div class="ed-jobs"></div>
  <div class="ed-status" role="status"></div>
 </section>
 <section>
  <div class="ed-heading"><strong class="ed-title"></strong><span class="ed-counter"></span></div>
  <div class="ed-body"></div>
  <div class="ed-citation"></div>
  <details class="ed-changes" open><summary>逐词对照　<small>对比已审签</small></summary><div class="ed-diff"></div></details>
  <div class="ed-bar"></div>
  <div class="ed-seal"><span class="ed-version"></span><code></code></div>
  <details class="ed-record"><summary>查看已审展签</summary><p></p></details>
 </section>
 <section>
  <details class="ed-library">
   <summary>文献库　<small></small></summary>
   <div class="ed-index"></div>
   <form>
    <label>出处与页码<input name="locator" required maxlength="130" placeholder="书名、版本与定位"></label>
    <label>核对过的原文<textarea name="quote" required maxlength="120" rows="2" placeholder="摘录一句，至多 120 字"></textarea></label>
    <small>用户供稿须自行核验。回放含原文，请勿录入个人信息。</small>
    <button type="submit">＋ 添加文献并试排</button>
   </form>
  </details>
 </section>
 <section>
  <div class="ed-heading"><strong>界面压测</strong><small class="ed-state"></small></div>
  <div class="ed-chaos"></div>
  <div class="ed-heading ed-end"><button type="button" data-op="safe"></button><span class="ed-wcag"></span></div>
 </section>`
 host.append(root)
 const phase=$('.ed-phase'),body=$('.ed-body'),alert=$('.ed-status'),note=$('.ed-citation')
 const chip=$('.ed-counter'),changes=$('.ed-changes'),bar=$('.ed-bar'),form=$('form')
 const approve=button('签发入展','approve',undefined,'ed-primary')
 const cancel=button('放弃','cancel'),undo=button('撤销','undo'),redo=button('重做','redo')
 bar.append(approve,cancel,undo,redo)
 const jobs=tasks.map((label,i)=>button('0'+(i+1)+'　'+label,'task',i))
 const modes=['空载','弱网','就绪','超长','故障'].map((label,i)=>button(label,'chaos',i))
 $('.ed-jobs').append(...jobs);$('.ed-chaos').append(...modes)
 let chosen=0,old,stream,stepSignal
 const put=(node,text)=>{if(node.textContent!==text)node.textContent=text}
 function focus(index){
  if(!Number.isInteger(index))return
  const v=curator.view(),r=v.rows[index]
  if(!r)return
  chosen=index
  for(const item of body.querySelectorAll('[data-row]'))item.classList.toggle('is-chosen',+item.dataset.row===index)
  const src=v.sources.find(x=>x.id===r.sourceId)
  note.hidden=v.chaos!==2
  if(src){
   note.replaceChildren(el('b','',src.id+'　'+(src.custom?'用户供稿 · ':'')+src.locator),el('span','',src.quote))
  }else{
   note.replaceChildren(el('b','ed-warn',r.marker+'　没有对应文献'),el('span','','此句无据，请拒绝后再签发。'))
  }
 }
 function choose(i){
  if(i===chosen&&body.querySelector('[data-row="'+i+'"].is-chosen'))return
  focus(i);onFocus(i)
 }
 function draftRow(r,i,v){
  const item=el('div','ed-row')
  item.dataset.row=i
  item.classList.toggle('is-removed',r.resolved&&!r.accepted)
  const b=button('','point',i,'ed-text')
  const badge=el('span',r.sourceId?'ed-ref':'ed-warn',r.sourceId||r.label)
  b.append(badge,document.createTextNode(r.text));item.append(b)
  if(v.preview){
   const votes=el('div','ed-votes')
   const a=button(r.status==='custom'?'核实采纳':'采纳','yes',i)
   const d=button('拒绝','no',i)
   a.disabled=!r.sourceId
   a.setAttribute('aria-pressed',String(r.accepted))
   d.setAttribute('aria-pressed',String(r.resolved&&!r.accepted))
   let hint=r.accepted?'✓ 已采纳':r.resolved?'－ 已拒绝':r.sourceId?'用户供稿 · 须核实':r.marker
   votes.append(el('small',r.resolved?'':'ed-warn',hint),a,d)
   item.append(votes)
  }
  return item
 }
 function renderRows(v){
  const previous=document.activeElement,op=previous?.dataset.op,index=previous?.dataset.index
  const y=body.scrollTop
  body.replaceChildren()
  stream=null;stepSignal=null
  body.className='ed-body ed-'+v.chaosName
  if(v.chaos===2){
   body.append(...v.rows.map((r,i)=>draftRow(r,i,v)))
   if(old?.taskIndex===v.taskIndex)body.scrollTop=y
   if(op&&index&&['yes','no','point'].includes(op)){
    body.querySelector('[data-op="'+op+'"][data-index="'+index+'"]')?.focus({preventScroll:true})
   }
  }else if(v.chaos===1){
   stream=el('p','',v.stream||'等待首字…')
   stepSignal=el('progress','')
   stepSignal.max=80;stepSignal.value=Array.from(v.stream).length
   body.append(el('b','','弱网 · 逐字接收'),stepSignal,stream,button('中断并保留已审签','cancel'))
  }else if(v.chaos===3){
   const p=el('div','ed-scroll',v.overflow)
   p.tabIndex=0;p.setAttribute('aria-label','超长文本滚动区域')
   body.append(el('b','','排版试样 · '+Array.from(v.overflow).length+' 字'),p)
  }else if(!v.chaos){
   body.append(el('b','','从一条出处开始'),el('p','','选择上方委托，或在文献库添加一条摘录。'),button('生成 80 字导览签','task',0))
  }else{
   body.append(el('b','ed-warn','⚠ 生成中断 · 回显已审签'),el('p','',v.approvedText),button('恢复就绪','chaos',2))
  }
  chosen=Math.min(chosen,v.rows.length-1)
  focus(chosen)
 }
 function updateLibrary(v){
  const index=$('.ed-index')
  index.replaceChildren()
  for(const s of v.sources){
   const item=el('div','ed-source')
   item.append(el('b','',s.id+'　'+(s.custom?'用户供稿 · ':'')+s.locator),el('span','',s.quote))
   if(s.custom){
    const b=button('引用此条','cite',s.id)
    b.disabled=v.rows.some(r=>r.sourceId===s.id)
    item.append(b)
   }
   index.append(item)
  }
  const count=v.sources.filter(s=>s.custom).length
  put($('.ed-library summary small'),(v.sources.length-count)+' 条内置　＋ 供稿 '+count+'/3')
  for(const f of form.elements)f.disabled=count>=3
  put(form.querySelector('button'),count>=3?'供稿已满':'＋ 添加文献并试排')
 }
 function render(v,e={}){
  if(e.type==='stream'&&stream){
   put(stream,v.stream);stepSignal.value=Array.from(v.stream).length;return
  }
  if(v.safe!==old?.safe){
   const {colors}=palette(v.safe)
   for(const [key,value] of Object.entries(colors))root.style.setProperty('--ed-'+key,value)
   root.classList.toggle('ed-safe',!!v.safe)
  }
  if(['task','approve','undo','redo','cancel','ready','seek','load'].includes(e.type))chosen=0
  if(['add','cite'].includes(e.type))chosen=v.rows.length-1
  if(v.rows!==old?.rows||v.chaos!==old?.chaos||v.preview!==old?.preview){
   renderRows(v)
   if(['add','cite'].includes(e.type)){body.scrollTop=body.scrollHeight;onFocus(chosen)}
  }
  if(v.sources!==old?.sources||v.rows!==old?.rows)updateLibrary(v)
  put(phase,v.phase)
  put($('.ed-title'),v.preview?'试排展签':'已审展签')
  put(chip,v.chaos===2?'溯源 '+v.rows.filter(r=>r.sourceId).length+'/'+v.rows.length+'　无据 '+v.blocked:states[v.chaos])
  const n=v.rows.filter(r=>!r.resolved).length
  put(alert,v.preview?(n?'尚有 '+n+' 句待处理，正式展签未变。':'试排完成，可签发或继续调整。'):
   v.phase==='Rolled-Back'?'已回退。正式展签见下方。':'按出处试排，签发前不改动已审内容。')
  jobs.forEach((b,i)=>b.setAttribute('aria-pressed',String(v.taskIndex===i)))
  modes.forEach((b,i)=>b.setAttribute('aria-pressed',String(v.chaos===i)))
  changes.hidden=!v.preview
  if(v.diff!==old?.diff) $('.ed-diff').replaceChildren(...v.diff.map(p=>{
   const part=el(p.kind==='add'?'ins':p.kind==='del'?'del':'span','ed-'+p.kind,p.text)
   if(p.label)part.prepend(el('small','',p.label))
   return part
  }))
  approve.disabled=!v.canApprove;undo.disabled=!v.canUndo;redo.disabled=!v.canRedo
  cancel.hidden=!v.preview
  const hash=$('.ed-seal code')
  put(hash,'SHA-256　'+v.hash.slice(0,12)+'…');hash.title=v.hash
  put($('.ed-version'),'版本 '+v.version+' / '+(v.depth-1))
  put($('.ed-state'),states[v.chaos])
  put($('.ed-record p'),v.approvedText)
  put($('.ed-wcag'),'WCAG　'+v.contrast.toFixed(2)+' ∶ 1')
  const cb=$('[data-op="safe"]')
  cb.setAttribute('aria-pressed',String(!!v.safe))
  put(cb,'色觉安全　'+(v.safe?'开':'关'))
  old=v
 }
 const send=e=>curator.send(e)
 function mode(key,value){if(knob)knob(key,value);else send({type:key==='uiChaosState'?'chaos':'safe',value})}
 on('pointerover',e=>{
  const row=e.target.closest('[data-row]')
  if(row&&!row.contains(e.relatedTarget))choose(+row.dataset.row)
 })
 on('focusin',e=>{
  const row=e.target.closest('[data-row]')
  if(row)choose(+row.dataset.row)
 })
 on('click',e=>{
  const b=e.target.closest('[data-op]');if(!b)return
  const {op,index:id}=b.dataset,index=Number(id)
  switch(op){
   case 'point':focus(index);onFocus(index);return
   case 'yes':case 'no':send({type:'vote',index,value:+(op==='yes')});return
   case 'task':send({type:op,index});onFocus(0);return
   case 'cite':send({type:op,id});return
   case 'chaos':mode('uiChaosState',index);return
   case 'safe':mode('colorblindSafe',1-curator.view().safe);return
   default:send({type:op})
  }
 })
 on('submit',e=>{
  e.preventDefault()
  const fields=Object.fromEntries(new FormData(form))
  if(send({type:'add',...fields})){
   form.reset();$('.ed-library').open=false
   put(alert,'已将用户供稿加入试排，请核对出处再采纳。')
  }else put(alert,'请填写出处与原文，供稿上限为三条。')
 })
 render(curator.view())
 const off=curator.subscribe(render)
 return {focus,dispose(){off();controller.abort();root.remove()}}
}
