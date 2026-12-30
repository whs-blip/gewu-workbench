import {mountMedia,layoutEvidence} from './media.js'
import {stage} from './stage.js'
import {frame,recipe,playback} from './kinetic.js'
import {cubic,tokens,solar} from './design.js'
const $=q=>document.querySelector(q),$$=q=>[...document.querySelectorAll(q)]
const q=new URLSearchParams(location.search),manual=q.has('manual'),preview=q.has('preview'),procedural=q.get('asset')==='procedural'
const backend=q.get('backend')||(navigator.gpu?'webgpu':'webgl')
const defs=await fetch('KNOBS.json').then(r=>r.json())
const branding=preview?{}:await import('../../../portal/brand.js')
const brand=branding.BRAND_NAME??branding.default?.BRAND_NAME??'格物工坊'
const names=['栌斗','华拱','泥道拱','散斗','交互斗','耍头','昂','撩檐枋','角梁飞檐']
const stagePresets={
 baseline:{},
 summer:{solarDeclination:23.44,explodeFactor:18},
 winter:{solarDeclination:-23.44,explodeFactor:18},
 exploded:{explodeFactor:82,curveTension:.78},
 porcelain:{themePreset:1,accentLightness:.48,explodeFactor:24},
 blueprint:{themePreset:2,accentLightness:.68,explodeFactor:35},
 cut:{explodeFactor:18,cx:-1.22,cy:2.52,cz:.38,radius:1.92}
}
document.title=brand+' · M-01 飞檐与字骨'
if(q.has('clean'))document.body.classList.add('clean')
const host=$('#stage'),el=$('#load')
function readHash(){try{return recipe(defs,JSON.parse(decodeURIComponent(location.hash.slice(1))||'{}'))}catch{return recipe(defs,{})}}
function save(file,obj){
 const a=document.createElement('a');a.download=file
 a.href=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}))
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
}
function log(s){
 const out=$('#log')
 out.textContent=(out.textContent+'\n'+s).split('\n').slice(-64).join('\n')
 out.scrollTop=out.scrollHeight
}
function visual(name,...args){$('#'+name)?.classList.toggle('on',!!args[0])}
export async function mount(){
 const events=new AbortController(),on=(o,name,fn)=>o?.addEventListener(name,fn,{signal:events.signal})
 const click=(id,fn)=>on($('#'+id),'click',fn)
 let base=readHash(),timeline=[],k={...base},state={tick:0,carry:0},limit=1200,play=!manual,mode='game',prev='game',plane=false
 let app,media,raf,last=performance.now(),ms=[],data,stats,disposed=false,ctx,volume,muted=true,rendered=0
 let captionsOn=false,captionTimer=null,toastTimer=null,activeStage='baseline'
 $('#backend').value=backend

 function showToast(msg){
  const t=$('#toast');if(!t||disposed)return
  t.textContent=msg;t.hidden=false
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>{if(!disposed)t.hidden=true},3200)
 }
 function emitCaption(text){
  const c=$('#soundCaption');if(!captionsOn||!text||!c||disposed)return
  c.textContent='[声] '+text;c.hidden=false
  clearTimeout(captionTimer);captionTimer=setTimeout(()=>{if(!disposed)c.hidden=true},3400)
 }
 function setCaptions(onFlag,announce=false){
  captionsOn=Boolean(onFlag)
  visual('captions',captionsOn);visual('cleanCap',captionsOn)
  const c=$('#soundCaption')
  if(!captionsOn){clearTimeout(captionTimer);if(c)c.hidden=true}
  else if(announce)emitCaption('声音字幕已开启（静音与嘈杂展厅可见）')
 }

 // 语义化多音色合成声景（木构榫卯、日晷磬音、古琴调色、对比度告警/修复和弦）+ 同步推送声音字幕
 const sound=async(kind='wood',n=0,captionText='')=>{
  if(captionText)emitCaption(captionText)
  if(muted)return
  if(!ctx){ctx=new AudioContext();volume=ctx.createGain();volume.connect(ctx.destination)}
  if(ctx.state==='suspended')await ctx.resume()
  if(disposed)return
  volume.gain.value=k.volume/100
  const t=ctx.currentTime
  const banks={
   wood:[[330,.18,.26],[496,.08,.22],[1273,.036,.14]],
   chime:[[528,.16,.72],[792,.09,.58],[1584,.04,.38]],
   string:[[392,.14,.55],[587,.09,.44],[1174,.035,.32]],
   alert:[[233,.15,.22],[220,.14,.28]],
   chord:[[440,.13,.56],[554.37,.10,.56],[659.25,.09,.62]]
  }
  const partials=banks[kind]||banks.wood
  for(const [freq,weight,decay] of partials){
   const o=ctx.createOscillator(),amp=ctx.createGain()
   o.frequency.value=freq*(1+n*.028)
   amp.gain.setValueAtTime(.00001,t);amp.gain.exponentialRampToValueAtTime(weight,t+.005);amp.gain.exponentialRampToValueAtTime(.00001,t+decay)
   o.connect(amp).connect(volume);o.start();o.stop(t+decay+.02)
  }
 }

 function getDeepLink(opts={}){
  const u=new URL(location.href)
  const st=opts.stage!==undefined?opts.stage:activeStage
  const nextMode=opts.mode??mode
  const nextClean=opts.clean??document.body.classList.contains('clean')
  const nextCaps=opts.captions??captionsOn
  if(st&&st!=='baseline')u.searchParams.set('stage',st);else u.searchParams.delete('stage')
  if(nextMode&&nextMode!=='game')u.searchParams.set('mode',nextMode);else u.searchParams.delete('mode')
  if(nextClean)u.searchParams.set('clean','1');else u.searchParams.delete('clean')
  if(nextCaps)u.searchParams.set('captions','1');else u.searchParams.delete('captions')
  u.hash='#'+encodeURIComponent(JSON.stringify(k))
  return u.href
 }
 async function copyDeepLink(){
  const link=getDeepLink()
  try{await navigator.clipboard.writeText(link);showToast('已复制教学深链接')}catch{prompt('复制教学深链接',link)}
  log('教学深链接 · '+link);return link
 }
 function captureStill(opts={}){
  const width=Math.max(320,Math.min(7680,Math.round(opts.width??3840)))
  const height=Math.max(180,Math.min(4320,Math.round(opts.height??2160)))
  const withPlaque=opts.withPlaque!==false,doDownload=opts.download!==false
  const t0=tokens(k),s0=solar(k.solarDeclination)
  const lightTheme=k.themePreset===1&&mode!=='xray',blueTheme=k.themePreset===2||mode==='xray'
  const backdrop=(c2,w,h)=>{
   const g=c2.createRadialGradient(w*.46,h*.42,0,w*.46,h*.42,Math.max(w,h)*.72)
   if(blueTheme){g.addColorStop(0,'#193554');g.addColorStop(.6,'#0d1b30');g.addColorStop(1,'#091221')}
   else if(lightTheme){g.addColorStop(0,'#fffdf7');g.addColorStop(.58,'#efe9dc');g.addColorStop(1,'#ded5c4')}
   else{g.addColorStop(0,'#27211e');g.addColorStop(.56,'#131419');g.addColorStop(1,'#0a0b0e')}
   c2.fillStyle=g;c2.fillRect(0,0,w,h)
  }
  const out=app.renderStill(state.tick,width,height,backdrop)
  if(withPlaque){
   const c2=out.getContext('2d'),pad=Math.round(width*.028),barH=Math.round(height*.12)
   const shade=c2.createLinearGradient(0,height-barH*1.5,0,height)
   shade.addColorStop(0,lightTheme?'rgba(232,224,209,0)':'rgba(10,12,16,0)')
   shade.addColorStop(1,lightTheme?'rgba(222,213,196,0.78)':'rgba(10,12,16,0.76)')
   c2.fillStyle=shade;c2.fillRect(0,height-barH*1.5,width,barH*1.5)
   c2.textBaseline='bottom'
   c2.fillStyle=lightTheme?'rgba(41,33,29,0.94)':'rgba(244,230,206,0.94)'
   c2.font=`600 ${Math.round(height*.023)}px "Noto Serif CJK SC","Songti SC",serif`
   c2.fillText('飞檐与字骨 · '+t0.theme,pad,height-pad-Math.round(height*.030))
   c2.fillStyle=lightTheme?'rgba(74,62,52,0.82)':'rgba(218,224,232,0.78)'
   c2.font=`400 ${Math.round(height*.015)}px "Noto Serif CJK SC","Songti SC",serif`
   c2.fillText('天得一以清，地得一以宁 《道德经》第三十九章 · 天下同归而殊涂 《周易》',pad,height-pad)
   const meta=`M-01 R2 · ${mode.toUpperCase()} · 汴京 34.8°N ${s0.angle.toFixed(2)}° · #${t0.tokenHash} · ${width}×${height}`
   c2.textAlign='right';c2.fillStyle=lightTheme?'rgba(95,70,40,0.85)':'rgba(213,173,107,0.84)'
   c2.font=`500 ${Math.round(height*.0135)}px "SFMono-Regular",Consolas,monospace`
   c2.fillText(meta,width-pad,height-pad);c2.textAlign='left'
  }
  const filename=`m01-${mode}-${width}x${height}-tick${state.tick}.png`
  const dataUrl=out.toDataURL('image/png')
  if(doDownload){
   const a=document.createElement('a');a.href=dataUrl;a.download=filename;a.click()
   showToast(`已导出 ${width}×${height} 观展留影`);log('4K 观展留影 · '+filename)
  }
  return {width,height,filename,dataUrl}
 }

 function controls(){
  $('#primary').replaceChildren();$('#space').replaceChildren()
  Object.entries(defs).forEach(([id,d],i)=>{
   const lab=document.createElement('label');lab.className='dial'
   lab.innerHTML='<span>'+d.label+'</span><input type="range" id="kn-'+id+'" min="'+d.min+'" max="'+d.max+'" step="'+d.step+'"><output></output>'
   const f=lab.querySelector('input')
   on(f,'input',()=>set(id,+f.value))
   on(f,'change',()=>sound('wood',i,d.label+' · '+k[id]+(d.unit?' '+d.unit:'')))
   $(i<8?'#primary':'#space').append(lab)
  })
  $('#parts').replaceChildren()
  names.forEach((n,i)=>{
   const l=document.createElement('label')
   l.innerHTML='<input type="checkbox" checked> '+(i+1)+' · '+n
   on(l.querySelector('input'),'change',e=>{app.groups[i].visible=e.target.checked;refresh();paint();sound('wood',i,(e.target.checked?'显影 ':'隐藏 ')+n)})
   $('#parts').append(l)
  })
 }
 function refresh(){
  for(const [name,d] of Object.entries(defs)){
   const bar=$('#kn-'+name);bar.value=k[name];bar.nextElementSibling.textContent=k[name]+' '+d.unit
  }
  for(let i=0;i<3;i++)visual('t'+i,i===k.themePreset)
  visual('sphere',!plane);visual('plane',plane);visual('xray',mode==='xray')
  $$('[data-mode]').filter(e=>e.tagName==='BUTTON').forEach(b=>b.classList.toggle('on',b.dataset.mode===mode))
  document.body.dataset.mode=mode
  data=app.apply(mode,plane)
  const {sun,count}=data
  $('#meters').innerHTML=[['横 / 竖',k.strokeRatio.toFixed(2)],['太阳高度',sun.angle.toFixed(2)+'°'],['水平影深',sun.shadow.toFixed(3)+' m']].map(([a,b])=>'<span>'+a+'<b>'+b+'</b></span>').join('')
  const notes=[['01　榫卯传力',app.groups.filter(g=>g.visible).length+' / '+names.length,'拆解 '+k.explodeFactor+' %　↑ Y'],
   ['02　正午日轨',sun.angle.toFixed(2)+'°','汴京 34.8° N　·　影深 '+sun.shadow.toFixed(3)+' m'],
   ['03　泊松采样',count+' pts','r ≥ '+k.poissonRadius+' px　·　12 栏'],
   ['04　挑角曲率','κ '+cubic(k,.75).curvature.toFixed(3),'t = 0.75　·　横竖比 '+k.strokeRatio.toFixed(2)]]
  $$('#labels article').forEach((el,i)=>{let [a,b,c]=notes[i];el.innerHTML='<b>'+a+'</b><strong>'+b+'</strong><small>'+c+'</small>'})
  if(volume)volume.gain.value=k.volume/100
  lastSync=-1e4
 }
 function set(key,value){
  const v=recipe(defs,{...k,[key]:value})
  if(k[key]===v[key])return
  activeStage='custom'
  timeline=timeline.filter(e=>e.tick<=state.tick);timeline.push({tick:state.tick,key,value})
  Object.assign(k,v);history.replaceState(null,'','#'+encodeURIComponent(JSON.stringify(k)))
  if(Object.keys(defs).indexOf(key)>=8)mode='dissolve'
  refresh();paint()
 }
 function show(value){
  if(mode!=='xray')prev=mode
  mode=value
  if(value==='game'&&prev==='scene')app.pose()
  refresh();paint()
 }
 function seek(t){
  play=false;state.tick=t;state.carry=0
  Object.assign(k,playback(base,timeline,t))
  refresh();paint()
 }
 function switchClean(value){
  document.body.classList.toggle('clean',value);app.resize();paint()
 }
 let lastSync=-1e4
 function graph(c,full=false){
  const g=c.getContext('2d'),w=c.width,h=c.height
  g.clearRect(0,0,w,h);g.strokeStyle='#73d1b2';g.lineWidth=1.6;g.beginPath()
  const hi=Math.max(16.7,...ms)
  ms.forEach((v,j)=>g.lineTo(j*w/59,h-v/hi*(h-10)))
  g.stroke();if(full){g.fillStyle='#ddc59a';g.font='14px monospace';g.fillText('最近 '+ms.length+' 帧  ·  峰值 '+hi.toFixed(2)+' ms   /   tick '+state.tick,10,18)}
 }
 function paint(){
  if(disposed||!app)return
  stats=app.draw(state.tick);rendered++
  visual('play',play);visual('pause',!play)
  limit=Math.max(state.tick,limit)
  $('#seek').max=limit;$('#seek').value=state.tick
  $('#tick').textContent=(state.tick/120).toFixed(3)+' s　'+state.tick+' t'
  let avg=ms.reduce((a,b)=>a+b,0)/ms.length
  $('#stats div').innerHTML=(avg?(1000/avg).toFixed(1)+' FPS　'+avg.toFixed(2)+' ms':'等待采样')+'<br>绘制 '+stats.draw+'　面 '+stats.triangles
  graph($('#stats canvas'));if(!$('#profiler').hidden)graph($('#profiler canvas'),true)
  if(!document.body.classList.contains('clean')&&(performance.now()-lastSync>66||!play)){media?.sync();lastSync=performance.now()}
  return stats
 }
 const tick=t=>{
  for(const e of timeline)if(e.tick===t){k[e.key]=e.value;refresh()}
 }
 function run(now){
  const d=now-last;last=now
  if(play&&d>0){
   ms.push(d);if(ms.length>60)ms.shift()
   frame(state,d/1000,parseFloat($('#speed').value),tick);paint()
  }
  if(!manual)raf=requestAnimationFrame(run)
 }
 function toggle(){play=!play;last=performance.now();ms=[];paint()}
 function step(){play=false;tick(++state.tick);tick(++state.tick);state.carry=0;paint()}
 function initRecipe(o){
  if(o.events){
   if(!Array.isArray(o.events)||o.events.some((e,i)=>!Number.isSafeInteger(e.tick)||e.tick<0||e.tick<(o.events[i-1]?.tick??0)||!Object.hasOwn(defs,e.key)))throw Error('时间轴格式错误')
   for(const e of o.events)recipe(defs,{[e.key]:e.value})
  }
  const a=recipe(defs,o.knobs||o)
  base=a;timeline=o.events||[];limit=Math.max(1200,o.endTick||0,...timeline.map(e=>e.tick))
  seek(0);history.replaceState(null,'','#'+encodeURIComponent(JSON.stringify(k)))
 }
 const resize=()=>{app.resize();paint()}
 const poses={resetCamera:[],join:[.65,.18,5.45,[-1.13,2.25,.24]],wing:[.38,.08,6.3,[.16,4.91,1.28]],board:[.29,.291,9.6,[3.19,2.92,.68]],front:[0,.03],side:[Math.PI/2,.2],up:[0,1.51]}
 try{
  app=await stage(host,backend,k,manual,preview,procedural)
  controls()
  const proxy=new Proxy(k,{set(_,key,value){if(!Object.hasOwn(defs,key))return false;set(key,value);return true}})
  window.KNOBS=proxy
  media=mountMedia($('#media'),{k,set,canvas:app.canvas,time:()=>state.tick/120,onEvent:(kind,msg)=>sound(kind==='poor'?'alert':'chord',0,msg)})
  const ob=new ResizeObserver(resize);ob.observe(host)
  on(window,'resize',resize)
  on(window,'hashchange',()=>initRecipe(readHash()))
  for(const [key,value]of Object.entries(poses))click(key,()=>{app.pose(...value);show('scene')})
  $$('button[data-mode]').forEach(b=>on(b,'click',()=>{show(b.dataset.mode);sound('wood',4,'切入 '+b.textContent+' 视口')}))
  $$('[data-tab]').forEach(b=>on(b,'click',()=>{
   const t=b.dataset.tab
   $$('.pane').forEach(p=>p.hidden=p.id!==t||!p.hidden)
   $$('[data-tab]').forEach(a=>a.classList.toggle('on',!$('#'+a.dataset.tab).hidden))
   resize()
  }))
  const xray=()=>show(mode==='xray'?prev:'xray')
  click('xray',()=>{xray();sound('chime',2,mode==='xray'?'开启 X-Ray 力学与泊松透视':'退出 X-Ray 透视')})
  click('pure',()=>switchClean(!document.body.classList.contains('clean')))
  click('step',step);click('pause',()=>{if(play)toggle()});click('play',()=>{if(!play)toggle()})
  click('reset',()=>{activeStage='baseline';initRecipe({});app.pose();plane=false;app.groups.forEach(g=>g.visible=true);$$('#parts input').forEach(b=>b.checked=true);show('game');sound('chime',0,'复位至定稿基准')})
  click('sound',()=>{muted=!muted;visual('sound',!muted);sound('chime',1,muted?'声景已静音':'合成声景已开启')})
  click('captions',()=>{setCaptions(!captionsOn,true);showToast(captionsOn?'声音字幕已开启（静音可见）':'声音字幕已关闭')})
  click('copyDeepLink',copyDeepLink);click('snap4k',()=>captureStill())
  click('cleanSnap',()=>captureStill());click('cleanCap',()=>setCaptions(!captionsOn,true))
  click('cleanLink',copyDeepLink);click('cleanExit',()=>switchClean(false))

  const themeLabels=['玄黑朱砂','宋瓷米白','瑞士蓝图']
  for(let i=0;i<3;i++)click('t'+i,()=>{set('themePreset',i);sound('string',i,'令牌色盘切换 · '+themeLabels[i])})
  const solarLabels={summer:['夏至 · 正午 78.64°（深挑遮阳）',23.44],equal:['春秋分 · 正午 55.20°',0],winter:['冬至 · 正午 31.76°（斜阳入殿）',-23.44]}
  for(const [n,[label,d]] of Object.entries(solarLabels))click(n,()=>{set('solarDeclination',d);sound('chime',d>0?3:d<0?-2:0,label)})
  for(let b of ['plane','sphere'])click(b,()=>{plane=b==='plane';show('dissolve');sound('wood',3,plane?'切入平面剖切':'切入球形溶解')})
  click('preset',()=>save('preset.json',{knobs:k}));click('replay',()=>save('replay.json',{knobs:base,events:timeline,endTick:limit}))
  click('open',()=>$('#file').click())
  on($('#file'),'change',async e=>{try{initRecipe(JSON.parse(await e.target.files[0].text()))}catch(err){log(err.message);$('#log').hidden=false}e.target.value=''})
  on($('#backend'),'change',async e=>{const u=new URL(location.href);u.searchParams.set('backend',e.target.value);await dispose();location.assign(u)})
  click('zero',()=>seek(0));on($('#seek'),'input',e=>seek(+e.target.value))
  on(window,'keydown',e=>{
   if(e.repeat||$('dialog[open]')||e.target.matches('select,input[type=file]'))return
   if(e.code==='KeyP'&&e.shiftKey){e.preventDefault();captureStill();return}
   if(e.code==='KeyC'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();$('#captions').click();return}
   const a={KeyH:()=>$('#pure').click(),Escape:()=>switchClean(false),KeyF:()=>$('#resetCamera').click(),KeyX:()=>$('#xray').click(),Space:toggle,Period:step}
   if(a[e.code]){e.preventDefault();a[e.code]()}
  })
  let down=false
  on(app.canvas,'pointerdown',e=>{down=true;app.canvas.setPointerCapture(e.pointerId)})
  on(app.canvas,'lostpointercapture',()=>down=false)
  on(app.canvas,'pointermove',e=>{if(down){app.pan(e.movementX,e.movementY);paint()}})
  on(app.canvas,'wheel',e=>{e.preventDefault();app.zoom(e.deltaY);paint()})

  // 教学节点深链接冷启动解析（?stage=&mode=&xray=&captions=&clean=）
  if(q.has('stage')){
   const st=q.get('stage')
   if(Object.hasOwn(stagePresets,st)){
    activeStage=st;Object.assign(k,recipe(defs,{...k,...stagePresets[st]}));base={...k}
    if(st==='cut')mode='dissolve'
   }else{log('未找到教学节点 '+st+'，已回退默认基准');showToast('未找到教学节点 '+st)}
  }
  if(q.has('mode')){
   const m=q.get('mode')
   if(['scene','game','dissolve','xray'].includes(m))mode=m
   else log('忽略未知视口模式 '+m)
  }
  if(q.get('xray')==='1'||q.get('xray')==='true')mode='xray'
  if(q.get('captions')==='1'||q.get('captions')==='true')setCaptions(true,false)

  $('#status').textContent=brand+'   /   M-01 R2   ·   '+app.source+'   ·   '+(procedural?'Procedural':'Draco / WebP')
  log('M-01 R2  '+backend+'  '+app.groups.length+' 组木构  ·  '+app.source)
  el.hidden=true;refresh();paint()
  if(!manual){last=performance.now();raf=requestAnimationFrame(run)}
  async function dispose(){
   if(disposed)return
   disposed=true;cancelAnimationFrame(raf);clearTimeout(captionTimer);clearTimeout(toastTimer)
   events.abort();ob.disconnect();media.dispose()
   if(ctx)await ctx.close()
   const result=await app.dispose()
   delete window.KNOBS
   return {...result,canvases:host.querySelectorAll('canvas:not(#stats canvas)').length,dialogs:document.querySelectorAll('dialog').length}
  }
  const inspect=()=>({...stats,width:app.canvas.width,height:app.canvas.height,backend,mode,captions:captionsOn,tokenHash:data.token.tokenHash,layout:layoutEvidence(k),knobs:{...k},positions:app.groups.map(g=>g.position.y),ticks:state.tick,rendered,source:app.source})
  return {dispose,inspect,set,seek,show,switchClean,paint,step,initRecipe,mount,setCaptions,emitCaption,getDeepLink,copyDeepLink,captureStill}
 }catch(err){el.hidden=false;el.textContent=err.message;events.abort();throw err}
}
window.startChapter=async()=>window.chapter=await mount()
await window.startChapter()
