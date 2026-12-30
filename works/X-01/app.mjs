import {initial,input,replay,step,settings,adapt,clamp,geometry,stops,gates,digest,print,demo} from './physics.mjs'
import {$,all,grade,gauge} from './studio.mjs'
import {Sound} from './sound.mjs'
import {leaves} from './folio.mjs'
const q=new URLSearchParams(location.search),start=q.get('stage')==='lab'?'lab':'world',path=['gpu','tsl'].includes(q.get('path'))?q.get('path'):'gl'
const body=document.body,dialog=$('#folio'),canvas=$('#view'),audio=new Sound(),actions=['move','look','zoom','phase','go','touch','ignite','offline','db','lux','open','reset','returnTest','stay']
const click=(s,f)=>$(s).onclick=f,txt=(id,t)=>{let e=$(id);if(e.textContent!==t)e.textContent=t},flag=(e,b)=>e.setAttribute('aria-pressed',!!b)
let o={stage:start,mode:['xray','dissolve'].includes(q.get('mode'))?q.get('mode'):'game',...settings,still:q.has('still')||matchMedia('(prefers-reduced-motion: reduce)').matches,flash:1}
let prefs={音量:4,震动:4,闪光:5,字号:5,静态:+o.still}
let s=initial(),historyLog=[],cursor=0,leaf=0,fold=false,clean=q.get('clean')==='1',playing=!q.has('pause'),cc=q.has('captions'),rate=1
let last=0,dt=0,raf,dirty=true,busy=false,syncs=[],fps=null,frames=0,measure=0,toastTimer,soundsMade=0
let eng,booklet,wall=performance.now(),tab='stress',mask=0,loading=true,gateRun=false,until=0
const perf={entryMs:null,submittedMs:null,visibleMs:null},marks=[false,false,false,false,false],flags=['同帧送达','站位与视角','亮光与嘈杂','断网自治','无人归位']
const fields={cx:['左右',-8,8,.1,' m'],cy:['高低',-2,6,.1,' m'],cz:['前后',-8,8,.1,' m'],radius:['半径',0,12,.01,' m'],edge:['边宽',.01,.4,.005,' m'],glow:['金边亮度',0,4,.01,''],grain:['边沿起伏',0,.3,.001,' m'],freq:['细纹密度',.1,18,.1,'']}
const small=()=>innerWidth<850||innerWidth<=innerHeight
function toast(t){clearTimeout(toastTimer);txt('#toast',t);toastTimer=setTimeout(()=>txt('#toast',''),2300)}
function sync(){dirty=true;refresh()}
function volume(){audio.gain(playing&&!dialog.open?prefs.音量/10:0);audio.move(playing&&s.trip&&!o.still?.28:0)}
function play(v){playing=v;wall=performance.now();last=0;volume();sync()}
function setStill(v){o.still=v;prefs.静态=+v;if(v&&s.trip)command('go',10+s.site);volume();apply()}
function soundEvent(){
 if(audio.ctx){audio.play(1);soundsMade++}
 if(prefs.震动&&navigator.vibrate&&navigator.userActivation?.hasBeenActive)navigator.vibrate(prefs.震动*4)
 until=s.tick+124
}
function command(key,value=1){
 if(!actions.includes(key))return
 wall=performance.now()
 historyLog.length=cursor
 let prev=historyLog.at(-1)
 if(prev?.key===key&&prev.tick===s.tick&&['move','look','zoom'].includes(key))prev.value=value
 else historyLog.push({tick:s.tick,key,value})
 cursor=historyLog.length
 let count=s.notes;input(s,key,value)
 if(s.notes>count)soundEvent()
 if(!s.quiet)booklet?.mark(key==='go'?'移步 · '+stops[value%10][0]:key)
 if(key==='db'||key==='lux')mask|=s.db>=75?2:0,mask|=s.lux>=2000?1:0
 if(key==='returnTest'){gateRun=true;play(true)}
 if(['phase','touch','ignite'].includes(key)&&!loading&&!playing)play(true)
 if(key==='go'||key==='move'){
 gradeNow()
 if(loading&&key==='go'&&o.stage==='world'&&Number.isInteger(value))$('#first').src=['assets/entrance.webp','assets/threshold.webp','assets/painting.webp','assets/previews/bird.webp','assets/entrance.webp','assets/entrance.webp'][value%10]
}
 sync()
}
function seek(n){
 n=clamp(Math.round(n),0,432000)
 audio.stopOneShots();until=-1;s=replay(n,historyLog)
 cursor=historyLog.findIndex(e=>e.tick>n);if(cursor<0)cursor=historyLog.length
 dt=0;last=0;wall=performance.now();volume();sync()
}
function next(emit=true){
 let old=s.notes,back=s.idle===7199
 step(s)
 while(cursor<historyLog.length&&historyLog[cursor].tick<=s.tick){let e=historyLog[cursor++];input(s,e.key,e.value)}
 if(emit&&s.notes>old)soundEvent()
 if(back&&s.idle===0&&!s.fire){marks[4]=true;gateRun=false
 if(emit)welcome()}
 dirty=true
}
function welcome(){
 keys.clear();clean=false;rate=1;until=0;dt=0;last=0;wall=performance.now()
 if(dialog.open)dialog.close()
 o.stage='world';o.mode='game';fold=small();audio.stopOneShots();volume();apply()
}
function film(t){
 raf=requestAnimationFrame(film)
 if(busy||document.hidden){last=t;return}
 if(!q.has('pause')&&!gateRun&&performance.now()-wall>=60000&&!s.move.some(Boolean)){
 command('reset');marks[4]=true;welcome();play(true)
 }
 if(dialog.open){last=t;return}
 if(playing){
 dt+=last?Math.min(1500,Math.max(0,t-last))*.12*rate:0
 while(dt>=1){dt--;next()}
 }else if(!q.has('pause')&&performance.now()-wall>=60000){command('reset');marks[4]=true;welcome();play(true)}
 last=t
 if(dirty&&eng){
 audio.move(s.trip&&!o.still?.32:0)
 eng.draw(s,o);frames++
 if(!measure)measure=t
 if(t-measure>950){fps=1000*frames/(t-measure);frames=0;measure=t}
 refresh();dirty=false}
}
function gradeNow(){
 let c=$('#grade')
 grade(c,o.mode==='xray',o.stage==='lab'||s.site!==0)
}
function size(){
 if(busy)return
 let b=$('#stage').getBoundingClientRect(),a=Math.min(devicePixelRatio,1.6,Math.sqrt(2048000/(b.width*b.height))),w=Math.max(1,Math.round(b.width*a)),h=Math.max(1,Math.round(b.height*a))
 eng?.size(w,h);let g=$('#grade');g.width=w;g.height=h;gradeNow();dirty=true
}
function apply(){
 $('#restoreUI').hidden=!clean||!matchMedia('(pointer:coarse)').matches;body.classList.toggle('bench',o.stage==='lab');body.classList.toggle('fold',fold);body.classList.toggle('clean',clean);body.classList.toggle('still',o.still)
 let u=new URL(location.href);u.searchParams.set('stage',o.stage);u.searchParams.set('mode',o.mode)
 if(clean)u.searchParams.set('clean','1');else u.searchParams.delete('clean')
 history.replaceState({},'',u)
 for(let a of all('[data-mode]'))flag(a,a.dataset.mode===o.mode)
 size();sync()
}
function showStage(stage){
 if(s.move.some(Boolean))command('move',[0,0])
 keys.clear();o.stage=stage;o.mode='game';fold=small();eng?.setView(0,0,1,0)
 if(!o.still&&canvas.animate)canvas.animate([{opacity:.38},{opacity:1}],{duration:380})
 apply()
}
function selectMode(key){o.mode=key;apply()}
function go(j,instant=false){
 if(o.stage!=='world')showStage('world')
 keys.clear();command('zoom',1);command('go',j+(instant||o.still?10:0))
 if(!loading&&!playing)play(true)
}
function folio(n=0){
 leaf=(n+3)%3
 all('[data-leaf]').forEach((a,j)=>{flag(a,j===leaf);all('.leaf')[j].hidden=j!==leaf})
 if(!dialog.open){if(s.move.some(Boolean))command('move',[0,0]);keys.clear();dialog.showModal()}
 dialog.scrollTop=0;audio.gain(0)
}
function setTab(attr,key){
 all('[data-'+attr+']').forEach(el=>{let j=el.dataset[attr];flag(el,j===key);$('#'+j).hidden=key!==j})
 if(attr==='tab'){tab=key;if(key==='section')selectMode('dissolve');$('#inspector').scrollTop=0}
 sync()
}
async function hear(){if(audio.ctx)await audio.close();else{await audio.enable();volume()}sync()}
function nearest(){
 if(s.quiet)return 4
 if(s.z>3.23)return 0
 if(Math.hypot(s.x+2.22,s.z+.64)<1.69)return 1
 if(Math.hypot(s.x-2.22,s.z+.64)<1.44)return 3
 if(Math.abs(s.z-1.55)<.71&&Math.abs(s.x)<.86)return 2
 return 5
}
function interact(){
 switch(nearest()){case 1:command('ignite');break;case 3:if(!s.near)go(3);else command('touch');break;case 0:go(2);break;case 4:folio();break;case 2:go(1);break;default:go(2)}
}
function refresh(){
 const t=adapt(s.lux,s.db,cc),lab=o.stage==='lab',n=nearest()
 for(let f of syncs)f()
 body.classList.toggle('day',t.day);body.classList.toggle('loud',t.noisy)
 body.style.setProperty('--ink',t.fg);body.style.setProperty('--paper',t.bg)
 flag($('#cc'),t.cc);flag($('#still'),o.still);flag($('#noMotion'),o.still)
 for(let id of ['#sound','#mute'])txt(id,audio.ctx?'关声':'开声')
 $('#door').hidden=s.site!==0||s.open||s.z<4
 let hint=['[ WASD / 点地贴 ]　穿廊入厅',s.fire?'[ E ]　再拨一次灯火':'[ E ]　点亮水殿火种 · 虚构机关',s.fire?'[ 静立 4.60 m ]　看三处同频':'[ 静立 4.60 m ]　去左边点灯','[ 靠近 ]　轻唤灵凫点首','免打扰通道　沿青线静行','[ 点地贴 ]　移步看展'][n]
 txt('#hint',s.trip?'穿廊移步　'+stops[s.site][0]:hint)
 if(booklet?.active())$('#touch').hidden=true;else $('#touch').hidden=false
 for(let [i,b]of all('#states button').entries())flag(b,s.fire&&s.tick-s.since>=i*9||i===2&&s.local>0)
 txt('#caption',t.cc?(t.noisy?'[ 环境嘈杂 ]　请看金色光圈':s.trip?'[ 木门轻响 ]　正在移步':s.quiet?'[ 静行 ]':s.local?'[ 木翼轻叩 ]　灵凫点首':s.tick<until?'[ 灯铃轻响 ]　火种传往全馆':s.fire?'[ 微光应和 ]　三处同频':'[ 馆内安静 ]'):'')
 let tests=gates(s,cc);marks[0]||=s.fire&&tests[0];marks[1]||=tests[1]&&n===2;marks[2]||=mask===3&&tests[2];marks[3]||=tests[3]
 if(!lab)return
 let counts=eng?.counts||{calls:0,triangles:0}
 txt('#watch',(fps&&playing?fps.toFixed(1)+' FPS · '+(1000/fps).toFixed(1)+' ms':'定帧')+'　绘制 '+counts.calls+'　面数 '+counts.triangles)
 txt('#play',playing?'Ⅱ':'▶');txt('#rate',rate+'×')
 txt('#status','戏  '+s.a[0][0].toFixed(2)+'    ·    卷  '+s.a[1][0].toFixed(2)+'    ·    器  '+s.a[2][0].toFixed(2))
 for(let a of all('[data-lux]'))flag(a,+a.dataset.lux===s.lux)
 txt('#contrast',(t.day?'日光粗墨':'常光暖金')+'　正文对比度 '+t.contrast.toFixed(2)+' : 1')
 flag($('#noise'),t.noisy);flag($('#off'),s.offline)
 txt('#autonomy',(s.offline?'已切本地 · 台词、画卷与木偶自治':'全馆同源 · 只读信号')+'　M'+s.m)
 txt('#idle','静置 '+(s.idle/120).toFixed(1)+' 秒　满一分钟回门口')
 txt('#verdict',marks.map((v,i)=>(v?'✓ ':'○ ')+' GATE-0'+(i+1)+'　'+flags[i]).join('\n'))
 txt('#Console',(eng?.actual||'启馆')+'　'+(eng?.src||'')+'　M02 · '+s.tick+'　'+(s.fire?'火种已亮':'候场')+'　'+(t.cc?'字幕开':'字幕关'))
 txt('#Profiler','ζ 0.68 → 0.62 / 0.78 / 0.78　灯 4000 Hz × '+t.scale+'　接收步 '+s.receive.join('/')+'　同源强度 '+s.drive.toFixed(3)+'　噪声 '+s.db+' dB(A)　照度 '+s.lux+' lx　内存对象 '+(counts.geo||0)+' / '+(counts.tex||0))
 if(!eng)return
 let ctx=$('#gizmo').getContext('2d'),m=eng.cam.matrixWorldInverse.elements
 ctx.clearRect(0,0,192,192);ctx.font='23px Georgia';ctx.textAlign='center';ctx.lineWidth=3
 for(let i=0;i<3;i++){let x=m[i*4],y=-m[i*4+1];ctx.fillStyle=ctx.strokeStyle=['#eb8967','#badaac','#a9caff'][i]
 ctx.beginPath();ctx.moveTo(96,96);ctx.lineTo(96+55*x,96-55*y);ctx.stroke();ctx.fillText('XYZ'[i],96+76*x,104-76*y)}
}
function download(blob,name){let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
function pack(type){
 let events=type==='replay'?structuredClone(historyLog):[{tick:0,key:'go',value:10+(s.site<0?0:s.site)},...['lux','db','offline','phase'].map(key=>({tick:0,key,value:key==='phase'?s.p:s[key]}))]
 return {caseId:'X-01',revision:'R1',type,origin:start,options:{...o},view:eng?.getView()||[0,0,1,0],tick:type==='preset'?0:s.tick,events}
}
function reset(){s=initial();historyLog=[];cursor=0;audio.stopOneShots();until=-1;dt=last=0;sync()}
function loadData(d){
 if(d.caseId!=='X-01'||d.revision!=='R1'||!['world','lab'].includes(d.origin)||!['world','lab'].includes(d.options?.stage)||!['game','xray','dissolve'].includes(d.options?.mode)||!Array.isArray(d.events)||!Number.isInteger(d.tick)||d.tick<0||d.tick>432000)throw Error('配方格式不符')
 if(!['preset','replay'].includes(d.type)||!d.events.every(e=>Number.isInteger(e.tick)&&e.tick>=0&&e.tick<=432000&&actions.includes(e.key)&&(
 ['move','look'].includes(e.key)?Array.isArray(e.value)&&e.value.length===2&&e.value.every(Number.isFinite):
 e.key==='go'?Number.isInteger(e.value)&&e.value>=0&&e.value<16&&e.value%10<=5:e.key==='offline'?typeof e.value==='boolean':Number.isFinite(e.value))))throw Error('记录损坏')
 play(false);reset(d.origin);showStage(d.options.stage)
 for(let [k,[,a,b]] of Object.entries(fields))if(Number.isFinite(d.options[k]))o[k]=clamp(d.options[k],a,b)
 if(typeof d.options.still==='boolean'){o.still=d.options.still;prefs.静态=+o.still}
 if(Number.isFinite(d.options.flash)){o.flash=clamp(d.options.flash,0,2);prefs.闪光=Math.round(o.flash*5)}
 if(d.view?.length===4&&d.view.every(Number.isFinite))eng?.setView(...d.view)
 historyLog=d.events.map(e=>({...e})).sort((a,b)=>a.tick-b.tick)
 seek(d.tick);selectMode(d.options.mode)
}
async function photo(mode=o.mode){
 if(!eng||busy)throw Error('正在留影')
 busy=true
 try{
 let frozen=structuredClone(s),opt={...o,mode}
 eng.size(3840,2160)
 let pose=eng.draw(frozen,opt),counts=eng.counts
 let out=document.createElement('canvas');out.width=3840;out.height=2160
 let ctx=out.getContext('2d');ctx.filter='saturate(84%)';ctx.drawImage(canvas,0,0);ctx.filter='none'
 let overlay=document.createElement('canvas');overlay.width=3840;overlay.height=2160;grade(overlay,mode==='xray',o.stage==='lab'||s.site!==0);ctx.drawImage(overlay,0,0)
 let params={caseId:'X-01',tick:frozen.tick,options:opt,pose,phase:frozen.p,emberLit:frozen.fire,lux:frozen.lux,db:frozen.db,offline:frozen.offline},fingerprint=await digest(JSON.stringify(params))
 ctx.fillStyle='#ecd8b2';ctx.font='32px serif';ctx.shadowColor='#10202a';ctx.shadowBlur=6;ctx.fillText(print,125,2065)
 ctx.font='26px monospace';ctx.textAlign='right';ctx.fillText('格物美术馆   /   X-01    '+mode.toUpperCase()+'   ·   '+frozen.tick+'   /   '+fingerprint.slice(0,16),3710,2065)
 ctx.font='19px serif';ctx.fillText('AI 辅助生成　·　展陈模拟',3710,2108)
 let meta={mode,stage:o.stage,tick:frozen.tick,phase:frozen.p,fingerprint,params,path:eng.actual,asset:eng.src,pose,counts,matrix:eng.cam.matrixWorld.toArray(),projection:eng.cam.projectionMatrix.toArray()}
 let blob=await new Promise(resolve=>out.toBlob(resolve,'image/png'));return {meta,blob}
 }finally{busy=false;last=0;size()}
}
async function snapshot(){if(!eng)return toast('正在准备展厅');if(!busy)download((await photo()).blob,'格物_'+o.stage+'_'+s.tick+'.png')}

function setup(){
 function reg(id,f){click('#'+id,f)}
 for(let el of all('[data-leaf]'))el.onclick=()=>folio(+el.dataset.leaf)
 for(let el of all('[data-mode]'))el.onclick=()=>selectMode(el.dataset.mode)

 for(let attr of ['tab','foot'])for(let el of all('[data-'+attr+']'))el.onclick=()=>setTab(attr,el.dataset[attr])
 for(let el of all('[data-pose]'))el.onclick=()=>{eng?.setView(0,0,1,+el.dataset.pose);dirty=true}
 for(let el of all('#states button'))el.onclick=()=>go(+el.dataset.go)
 for(let id of ['atlas','guide','book','open'])reg(id,()=>folio(0))
 for(let id of ['close','resume'])reg(id,()=>dialog.close())
 dialog.onclose=()=>{wall=performance.now();volume();last=0;sync()}
 reg('prev',()=>folio(leaf-1));reg('next',()=>folio(leaf+1))
 reg('desk',()=>showStage('world'));reg('inspect',()=>{fold=!fold;apply()})
 reg('hint',interact);reg('enter',()=>go(2));reg('lab',()=>showStage('lab'));reg('bench',()=>showStage('lab'))
 reg('fire',()=>command('ignite'));reg('syncOff',()=>command('phase',0));reg('reset',()=>{command('reset');eng?.setView(0,0,1,0);selectMode('game')})
 for(let a of all('[data-lux]'))a.onclick=()=>command('lux',+a.dataset.lux)
 reg('noise',()=>command('db',s.db>=75?40:75))
 reg('off',()=>command('offline',!s.offline))
 reg('skip',()=>command('returnTest'))
 reg('clearGate',()=>{marks.fill(false);mask=0;sync()})
 reg('post',snapshot);reg('sub',()=>{cc=!cc;sync()});reg('noMotion',()=>setStill(!o.still))
 reg('hideWorld',()=>{clean=true;apply()});reg('restoreUI',()=>{clean=false;apply()})
 syncs.push(gauge($('#dial'),'同源状态',0,1,.01,'',()=>s.p,n=>command('phase',n),2))
 reg('resetCut',()=>{Object.assign(o,settings);sync()})
 for(let k of Object.keys(prefs)){
 let soft=k==='静态'
 syncs.push(gauge($('#settings'),soft?'Still':k,0,soft?1:10,1,'',()=>prefs[k],n=>{
 prefs[k]=n;volume();o.flash=prefs.闪光/5;document.documentElement.style.setProperty('--s',.85+prefs.字号*.03)
 if(soft)setStill(!!n);sync()
 },0,soft?['关','开']:null))}

 for(let [k,[name,a,b,d,u]] of Object.entries(fields))syncs.push(gauge($('#knobs'),name,a,b,d,u,()=>o[k],n=>{o[k]=n;sync()},d<.01?3:2))
 syncs.push(gauge($('#scrub'),'回看',0,7200,1,' 步',()=>Math.min(s.tick,7200),n=>{play(false);seek(n)},0))
 for(let id of ['sound','mute'])reg(id,hear)
 reg('cc',()=>{cc=!cc;sync()});reg('still',()=>setStill(!o.still));reg('snap',snapshot)
 reg('full',()=>document.fullscreenElement?document.exitFullscreen():body.requestFullscreen?.())
 reg('hide',()=>{clean=true;apply()})
 for(let k of ['preset','replay'])reg(k,()=>download(new Blob([JSON.stringify(pack(k),null,2)],{type:'application/json'}),'格物_'+k+'.json'))
 reg('read',()=>$('#file').click())
 $('#file').onchange=async e=>{try{let f=e.target.files[0];if(f)loadData(JSON.parse(await f.text()))}catch{toast('这份配方读不进去')}e.target.value=''}
 reg('demo',async()=>{loadData({caseId:'X-01',revision:'R1',type:'replay',origin:'lab',options:{...settings,flash:1,still:false,stage:'lab',mode:'game'},view:[0,0,1,0],tick:0,events:demo});cc=true;play(true)})
 $('#path').value=path;$('#path').onchange=e=>{let u=new URL(location.href);u.searchParams.set('path',e.target.value);location.assign(u)}
 reg('play',()=>play(!playing));reg('step',()=>{play(false);next(false);sync()})
 reg('rate',()=>{rate=rate===1?2:rate===2?4:rate===4?.5:1;sync()})
 let at=null
 canvas.onpointerdown=e=>{
 const r=canvas.getBoundingClientRect()
 let j=eng?.pick((e.clientX-r.x)/r.width,(e.clientY-r.y)/r.height)
 at={x:e.clientX,y:e.clientY,j,v:eng?.getView(),yaw:s.yaw,pitch:s.pitch,moved:false}
 canvas.setPointerCapture(e.pointerId)
 }
 canvas.onpointermove=e=>{
 if(!at)return
 let x=e.clientX-at.x,y=e.clientY-at.y
 if(Math.abs(x)+Math.abs(y)<4&&!at.moved)return
 at.moved=true
 if(o.stage==='world')command('look',[at.yaw-x*.0034,at.pitch+y*.0032])
 else if(at.v){eng?.setView(at.v[0]-x*.006,at.v[1]+y*.004,at.v[2],at.v[3]);dirty=true}
 }
 canvas.onpointerup=()=>{
 if(at&&!at.moved&&o.stage==='world'){
 let j=at.j,n=nearest()
 if(j===3&&n===3&&s.near||j===1&&n===1)interact()
 else if(j!=null)go(j)
 else if(!n)go(2)
 else if(n===1)interact()
 }
 at=null}
 canvas.onlostpointercapture=()=>{at=null}
 canvas.onwheel=e=>{
 e.preventDefault()
 if(o.stage==='lab'&&eng){let [a,b,z,k]=eng.getView();eng.setView(a,b,clamp(z*Math.exp(-e.deltaY*.0009),.55,2.8),k);dirty=true}
 else command('zoom',s.camZoom*Math.exp(-e.deltaY*.0009))}
 canvas.ondblclick=()=>{if(o.stage==='lab')eng?.setView(0,0,1,0);else command('zoom',1);dirty=true}
 let prior=small()
 addEventListener('resize',()=>{if(prior!==small()){prior=small();fold=prior;apply()}size()})
 new ResizeObserver(size).observe($('#stage'))
 const vector=()=>[Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft')),Number(keys.has('w')||keys.has('arrowup'))-Number(keys.has('s')||keys.has('arrowdown'))]
 addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||e.repeat||e.target.tagName==='TEXTAREA'||e.defaultPrevented)return
 let k=e.key.toLowerCase()
 if(k==='tab'){e.preventDefault();dialog.open?dialog.close():folio();return}
 if(dialog.open){if(['q','e'].includes(k))folio(leaf+(k==='q'?-1:1));return}
 if(k==='h'||k==='escape'&&clean){clean=!clean;apply()}
 if(k==='l')showStage(o.stage==='lab'?'world':'lab')
 if(k==='c'){cc=!cc;toast(cc?'已开声音字幕':'已收声音字幕');sync()}
 if(k==='p'&&e.shiftKey)snapshot()
 if(k==='x'||k==='d'&&o.stage==='lab'){let m=k==='x'?'xray':'dissolve';selectMode(o.mode===m?'game':m)}
 if(k==='e')o.stage==='world'?interact():command('ignite')
 if(k===' '&&e.target===body){e.preventDefault();play(!playing)}
 if(o.stage==='world'&&['a','d','w','s','arrowleft','arrowright','arrowup','arrowdown'].includes(k)){
 e.preventDefault()
 if(o.still){go(k==='a'||k==='arrowleft'?1:k==='d'||k==='arrowright'?3:k==='s'||k==='arrowdown'?0:2,true);return}
 keys.add(k);if(!playing)play(true);command('move',vector());gradeNow()}
 })
 addEventListener('keyup',e=>{if(keys.delete(e.key.toLowerCase()))command('move',vector())})
 addEventListener('blur',()=>{if(keys.size){keys.clear();command('move',[0,0])}})
 for(let type of ['pointerdown','keydown','wheel'])addEventListener(type,()=>{
 wall=performance.now()
 if(!dialog.open&&s.idle>0&&!loading&&!s.quiet)command('stay')
 },{capture:true,passive:true})
}
const keys=new Set()
async function run(){
 const progress=v=>{txt('#pct',v+'%');$('#load b').style.width=v+'%'}
 const mod=import('./engine.mjs'),audioFiles=audio.preload();progress(8)
 await document.fonts.load('18px brush')
 progress(30)
 booklet=await leaves({go,download,close:()=>dialog.close(),begin:()=>{reset();showStage('world');rate=1;play(true)},toast})
 fold=small();setup();setTab('tab','stress');setTab('foot','Timeline')
 if(q.has('site')&&stops[+q.get('site')])command('go',10+Number(q.get('site')))
 for(let [k,def] of [['phase',0],['lux',360],['db',40]])if(q.has(k))command(k,Number(q.get(k))||def)
 if(q.has('offline'))command('offline',true)
 if(q.has('pause'))playing=false
 if(q.has('tick'))seek(+q.get('tick')||0)
 apply();progress(48)
 await $('#first').decode().catch(()=>{})
 if(o.stage==='world'&&s.site===0){
 progress(100);$('#load').classList.add('off')
 await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
 perf.entryMs=performance.now();window.enterable=true
 }
 eng=await (await mod).create(canvas,path,q.get('asset')==='procedural',v=>{if(!perf.entryMs)progress(48+Math.round(v*.5))})
 await audioFiles
 apply();eng.draw(s,o);perf.submittedMs=performance.now()
 progress(100);$('#load').classList.add('off')
 await new Promise(ok=>requestAnimationFrame(ok))
 $('#first').hidden=true;perf.visibleMs=performance.now();window.enterable=true;loading=false;wall=performance.now()
 window.fu={eng,showStage,selectMode,folio,seek,command,go,next,hear,photo,pack,loadData,perf,booklet,state:()=>structuredClone(s),options:()=>({...o}),status:()=>({leaf,clean,playing,cc:adapt(s.lux,s.db,cc).cc,notes:audio.notes,soundsMade,gates:marks.slice()}),pause(){play(false)},draw(){eng.draw(s,o);refresh()},async dispose(){cancelAnimationFrame(raf);booklet.clear();return {...eng.dispose(),...await audio.close()}}}
 window.ready=true;raf=requestAnimationFrame(film)
}
run().catch(e=>{console.error(e.stack);$('#load').classList.remove('off');txt('#load','请从本机服务打开。'+e.message)})

