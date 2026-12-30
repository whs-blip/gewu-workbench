import {acts,anchors,windows,tracks,sheet,explicit} from './score.js'
const $=s=>document.getElementById(s)
export function contrast(a,b){
 const luminance=s=>s.match(/[\d.]+/g).slice(0,3).map(x=>+x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((v,c,i)=>v+c*[.2126,.7152,.0722][i],0)
 const x=luminance(a),y=luminance(b)
 return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)
}
export function lab({st,signal,model,k,knob,on,click,save,error,clock,resize,mode,setMode,view}){
 const cues=()=>sheet(k,model.view(),st.assets)
 const valid=()=>{
  const o=cues().disclosure.implicit.AIGC
  return ['Label','ContentProducer','ProduceID','ReservedCode1','ContentPropagator','PropagateID','ReservedCode2'].every(key=>typeof o[key]==='string')&&o.Label==='1'&&!!o.ProduceID&&!!o.ContentProducer&&$('stamp').textContent===explicit
 }
 const tests=[]
 const blank=document.createElement('dialog')
 let timer,started,phase=0,ratio=0
 const editor=$('editor')
 editor.innerHTML=`
  <section><div class="cap"><b>四轨乐谱</b><span id="progress"></span></div>
  <nav class="cues">${acts.map((a,i)=>'<button id="cue'+i+'">0'+(i+1)+' '+a+'</button>').join('')}</nav>
  <div id="rows">${tracks.map((a,i)=>'<div><label>'+a+'</label><div class="strip">'+windows.filter(w=>w.track===a).map(w=>'<i title="'+w.from+' → '+w.to+' '+w.begin+'–'+w.end+'%" style="left:'+w.begin+'%;width:'+(w.end-w.begin)+'%"></i>').join('')+'<em></em></div></div>').join('')}</div>
  <input type="range" id="scrub" min="0" max="100" step=".1" aria-label="四轨乐谱进度">
  <nav><button id="kiosk">进入无人展映</button><button id="cuefile">导出展映谱</button><button id="blind">5 秒盲测</button></nav></section>
  <section><div class="cap"><b>具身工效</b><span id="load"></span></div><div id="bio"></div>
   <div id="formula"></div>
   <nav><button id="swap">替换 GLB</button><button id="defaultRig">恢复人偶</button><span id="rigName">树脂人台</span></nav>
   <input type="file" accept=".glb" id="glb" hidden></section>
  <details id="gate"><summary>作品一页准出单　·　GB 45438—2025</summary>
   <div id="result" aria-live="polite"></div>
   <span id="sample">清水美术馆　Aa　厅内导览文字样本</span>
   <div id="wcag"></div><div id="gb"></div>
   <label><input type="checkbox" id="explicitOk"> 已确认展映画面显式提示可读</label>
   <label><input type="checkbox" id="implicitOk"> 已核对发布主体、编号及输出文件元数据</label>
   <label><input type="checkbox" id="siteOk"> 已在现场复核观看位置与听感</label>
   <p>本页只作课堂准出记录，不代替发布审查。离线样例的制作主体与传播主体须由最终发布方复核。</p>
   <nav><button id="ticket">导出准出记录</button><button id="print">打印本页</button></nav></details>`
 const gate=$('gate')
 const report=()=>{
  const v=model.view(),correct=tests.filter(b=>b.correct).length
  const ratio=contrast(getComputedStyle($('sample')).color,getComputedStyle($('sample')).backgroundColor)
  const flags=Object.fromEntries(['explicitOk','implicitOk','siteOk'].map(id=>[id,$(id).checked]))
  const checks={...flags,fields:valid(),contrast:ratio>=4.5,angles:!v.near,load:v.risk==='green',trial:tests.length>0}
  return {chapter:'M-04',wcag:ratio,checks,angles:[v.horizontal,v.center,v.top],ce:v.ce,trials:[...tests],correct,
   comprehension:tests.length?correct/tests.length:null,result:Object.values(checks).every(Boolean)?'课堂核验完成':'待复核',cue:cues()}
 }
 function list(){
  const r=report()
  $('wcag').textContent='WCAG 2.2 · 文本样本 '+r.wcag.toFixed(2)+':1　'+(r.checks.contrast?'通过':'未通过')
  $('gb').textContent='显式提示与展映谱隐式字段 '+(r.checks.fields?'已写入':'异常')+'　'+r.cue.disclosure.implicit.AIGC.ProduceID
  $('result').textContent=r.result+'　/　'+(tests.length?'盲测 '+r.correct+' / '+tests.length+' · '+(100*r.comprehension).toFixed(1)+'%':'暂无盲测样本')
 }
 function finish(){
  clearTimeout(timer);phase=0;document.body.classList.remove('testing')
  if(blank.open)blank.close();gate.open=true;list();resize()
 }
 function test(){
  if(phase)return
  phase=1
  const answer=model.view().act
  document.body.classList.add('testing');setMode('game');resize()
  const playing=clock.running
  clock.play(false)
  const unpause=()=>{if(playing)clock.play(true)}
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
   if(!phase)return
   started=performance.now()
   timer=setTimeout(()=>{
    const elapsed=performance.now()-started
    if(!phase)return
    phase=2
    blank.innerHTML='<b>刚才宽幕上的主题是什么？</b><p>记录一次回答。取消不计样本。</p><nav>'+[2,0,3,1].map(i=>'<button data-a="'+i+'">'+acts[i]+'</button>').join('')+'<button id="cancelTest">取消</button></nav>'
    blank.onclick=e=>{
     if(e.target.tagName!=='BUTTON')return
     if(e.target.hasAttribute('data-a')){
      const selected=+e.target.dataset.a
      tests.push({answer,selected,elapsedMs:elapsed,correct:selected===answer})
     }
     unpause();finish()
    }
    blank.oncancel=()=>{unpause();finish()}
    blank.showModal()
   },5000)
  }))
  blank.abortTest=()=>{unpause();finish()}
 }
 function init(){
  blank.id='question';document.body.append(blank)
  on(document,'visibilitychange',()=>{if(document.hidden&&phase)blank.abortTest()})
  on(window,'keydown',e=>{if(phase){e.stopImmediatePropagation();if(e.code==='Escape'){e.preventDefault();blank.abortTest()}}},{capture:true})
  for(const [i,p]of anchors.entries())click('cue'+i,()=>{knob('scrollProgress',p);st.camera('wide',true)})
  on($('scrub'),'input',e=>{knob('scrollProgress',+e.target.value);st.camera('wide',true)})
  on($('rows'),'wheel',e=>{e.preventDefault();knob('scrollProgress',model.view().progress+Math.sign(e.deltaY)*2.5)},{passive:false})
  click('kiosk',()=>{knob('kioskMode',1-k.kioskMode);if(k.kioskMode){setMode('game');clock.play(true)}resize()})
  click('blind',test)
  click('cuefile',()=>save('showreel-cue-sheet.json',cues()))
  click('ticket',()=>save('clearance.json',report()))
  click('print',()=>{list();window.print()})
  on(gate,'toggle',list);on(gate,'change',list)
  click('near',()=>{knob('viewDistance',1.8);knob('eyeHeight',1.6)})
  click('stress',()=>{knob('armElevation',85);knob('sessionSeconds',180)})
  click('reset',()=>{for(const [key,x]of Object.entries({viewDistance:4.2,eyeHeight:1.6,armElevation:25,sessionSeconds:45}))knob(key,x)})
  click('swap',()=>$('glb').click())
  async function install(file){
   $('swap').disabled=$('defaultRig').disabled=true
   try{
    const desc=await st.replace(file?await file.arrayBuffer():null,k)
    if(!signal.aborted){$('rigName').textContent=desc;list()}
   }catch(e){if(!signal.aborted)error(e)}
   finally{if(!signal.aborted)$('swap').disabled=$('defaultRig').disabled=false}
  }
  on($('glb'),'change',e=>{if(e.target.files[0])install(e.target.files[0]);e.target.value=''})
  click('defaultRig',()=>install(null))
  list()
 }
 function update(v){
  $('scrub').value=v.progress
  $('progress').textContent='0'+(v.act+1)+' '+acts[v.act]+'　'+v.progress.toFixed(1)+' %'
  for(let i=0;i<4;i++)$('cue'+i).classList.toggle('active',i===v.act)
  $('rows').style.setProperty('--x',v.progress+'%')
  $('kiosk').textContent=k.kioskMode?'返回交互':'进入无人展映'
  $('load').className=v.risk
  $('load').textContent=({green:'舒适',amber:'预警',red:'过载'})[v.risk]+' · '+v.zone+'区'
  const sign=n=>(n>=0?'+':'')+n.toFixed(2)+'°'
  $('bio').innerHTML='水平 '+v.horizontal.toFixed(2)+'°　幕心 '+sign(v.center)+'　幕顶 <span class="'+(v.near?'red':'')+'">'+sign(v.top)+'</span><br>平均力矩 '+v.torque.toFixed(2)+' N·m　负荷 '+(100*v.relative).toFixed(2)+'%<br>静态 '+v.staticTorque.toFixed(2)+' N·m　建议单次 ≤ '+Math.floor(v.limit)+' s'
  $('formula').textContent=(v.extrapolated?'低负荷教学延拓':'CHI 2014 耐力式')+' · 往复抬臂，40% 教学预算'
  if(gate.open)list()
 }
 return {init,update,valid,dispose(){clearTimeout(timer);blank.remove()}}
}
