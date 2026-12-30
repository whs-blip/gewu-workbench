import {create} from './engine.mjs'
import {step,initial,input,replay,clamp,settings,names,level,breath,supply,demo} from './physics.mjs'
import {Sound} from './sound.mjs'
import {pages} from './atlas.mjs'
import {$,all,drag,gauge,grade} from './studio.mjs'
const q=new URLSearchParams(location.search),start=q.get('stage')==='lab'?'lab':'world',path=['gpu','tsl'].includes(q.get('path'))?q.get('path'):'gl'
const sceneMode=q.get('mode'),body=document.body,dialog=$('#folio'),canvas=$('#view'),audio=new Sound(),actions=['distance','clock','noise','single','perlin','cap','start','bump','rush']
const click=(s,f)=>$(s).onclick=f, txt=(id,t)=>{let el=$(id);if(el.textContent!==t)el.textContent=t},flag=(e,b)=>e.setAttribute('aria-pressed',!!b)
let o={stage:start,mode:['dissolve','xray'].includes(sceneMode)?sceneMode:'game',...settings,still:q.has('still')||matchMedia('(prefers-reduced-motion: reduce)').matches,flash:1}
let prefs={音量:4,震动:4,闪光:5,字号:5,静态:+o.still}
let eng,s=initial(start),origin=start,historyLog=[],cursor=0,leaf=0,visitId=0,fold=false,clean=q.get('clean')==='1',playing=!q.has('pause')&&!o.still,cc=q.has('captions'),rate=1
let last=0,dt=0,raf,dirty=true,busy=false,syncs=[],fps=null,frames=0,measure=0,toastTimer,tab='wave',soundsMade=0,holdNote='',holdTo=-1
let version='R1'
const fields={cx:['左右',-110,120,1,' mm'],cy:['高低',-6,55,1,' mm'],cz:['前后',-55,55,1,' mm'],radius:['半径',0,85,.1,' mm'],edge:['边宽',.1,4,.01,' mm'],glow:['金边亮度',0,4,.01,''],grain:['边缘起伏',0,2,.01,''],freq:['细纹密度',.1,4,.01,'']}
function toast(t){clearTimeout(toastTimer);txt('#toast',t);toastTimer=setTimeout(()=>txt('#toast',''),2300)}
function sync(){dirty=true;refresh()}
function command(key,value){
 if(!actions.includes(key))return
 if(s[key]===value&&!['rush','bump','start'].includes(key))return
 historyLog.length=cursor
 let previous=historyLog.at(-1)
 if(previous?.key===key&&previous.tick===s.tick&&['distance','clock'].includes(key))previous.value=value
 else historyLog.push({tick:s.tick,key,value})
 cursor=historyLog.length;input(s,key,value);sync()
}
function seek(n){
 n=clamp(Math.round(n),0,432000)
 audio.stopOneShots();holdTo=-1
 s=replay(n,historyLog,origin)
 cursor=historyLog.findIndex(e=>e.tick>n);if(cursor<0)cursor=historyLog.length
 sLast=s.tick-120;dt=0;last=0;volume();sync()
}
function volume(){audio.gain(s.quiet||s.mode===3||!playing?0:prefs.音量/10)}
function next(emit=true){
 let prev=s.mode,quiet=s.quiet
 step(s)
 while(cursor<historyLog.length&&historyLog[cursor].tick<=s.tick){let {key,value}=historyLog[cursor++];input(s,key,value)}
 if(quiet!==s.quiet||prev!==s.mode){volume();if(s.quiet||s.mode===3){audio.stopOneShots();holdTo=-1}}
 if(emit&&s.sound===s.tick){
 if(s.tick-sLast>11){if(audio.ctx){audio.play(1);soundsMade++}sLast=s.tick}
 holdNote=s.db>55?'〔单线来回跳，木轴咔咔作响〕':'〔木轴轻响，灵凫点头〕';holdTo=s.tick+114
 }
 if(emit&&s.beat===s.tick){
 holdNote='[掌心微振] 咚…… 咚…… 无声应和';holdTo=s.tick+224
 if(prefs.震动&&navigator.userActivation?.hasBeenActive&&navigator.vibrate)navigator.vibrate([prefs.震动*5,85,prefs.震动*3])
 }
 dirty=true
}
let sLast=-1000
function film(t){
 raf=requestAnimationFrame(film)
 if(busy||dialog.open||document.hidden){last=t;return}
 if(playing&&!o.still){
 dt+=last?Math.min(t-last,500)*.12*rate:0
 while(dt>=1){next();dt--}
 }
 last=t
 if(dirty){eng.draw(s,o);frames++
 if(!measure)measure=t
 if(t-measure>820){fps=1000*frames/(t-measure);frames=0;measure=t}
 refresh();dirty=false}
}
function size(){
 if(!eng||busy)return
 let b=$('#stage').getBoundingClientRect(),a=Math.min(devicePixelRatio,1.65,Math.sqrt(2320000/(b.width*b.height))),w=Math.max(1,Math.round(b.width*a)),h=Math.max(1,Math.round(b.height*a))
 eng.size(w,h);let g=$('#grade');g.width=w;g.height=h;grade(g,o.mode==='xray',o.stage==='lab');dirty=true
}
const small=()=>innerWidth<850||innerWidth<=innerHeight
function apply(){
 body.classList.toggle('bench',o.stage==='lab');body.classList.toggle('fold',fold)
 body.classList.toggle('clean',clean);body.classList.toggle('still',o.still)
 let u=new URL(location.href);u.searchParams.set('stage',o.stage);u.searchParams.set('mode',o.mode)
 if(clean)u.searchParams.set('clean','1');else u.searchParams.delete('clean')
 history.replaceState({},'',u)
 for(let a of all('[data-mode]'))flag(a,a.dataset.mode===o.mode)
 size();sync()
}
function showStage(stage){o.stage=stage;o.mode='game';fold=small();eng.setView(0,0,1,0)
 if(!o.still&&canvas.animate)canvas.animate([{opacity:.18},{opacity:1}],{duration:540})
 apply()}
function selectMode(key){o.mode=key;apply()}
function folio(n=0){
 leaf=(n+3)%3;$('#plate').innerHTML=pages(leaf)
 all('[data-leaf]').forEach((a,j)=>flag(a,j===leaf))
 if(!dialog.open)dialog.showModal();dialog.scrollTop=0;audio.gain(0)
}
function setTab(attr,key){
 all('[data-'+attr+']').forEach(el=>{let j=el.dataset[attr];flag(el,j===key);$('#'+j).hidden=key!==j})
 if(attr==='tab'){tab=key;if(key==='section')selectMode('dissolve');$('#inspector').scrollTop=0}
 sync()
}
function setStill(v){o.still=v;prefs.静态=+v;playing=!v;volume();apply()}
function play(v){playing=v;if(v&&o.still)setStill(false);volume();sync()}
function period(hour){command('clock',hour);visitId=hour>=21||hour===12?2:hour>14?1:0;sync()}
function go(j){
 if(!o.still)play(true)
 if(s.locked||s.mode===3||s.failed){reset(start);s.distance=initial(start).distance}
 if(s.single)command('single',false)
 if(j===0){period(7.5);command('distance',35)}
 if(j===1){period(17.7);command('distance',33)}
 if(j===2){period(s.clock===12?23:12);command('distance',33);cc=true}
 if(j===3){command('rush',1);cc=true}
 visitId=j;sync()
}
function reset(stage){origin=stage;s=initial(stage);cursor=0;historyLog=[];holdTo=-1;sLast=-1000;audio.stopOneShots();sLast=s.tick-120;dt=0;last=0;volume();dirty=true}
async function hear(){
 if(audio.ctx)await audio.close()
 else{await audio.enable();volume();if(s.quiet)toast('此刻静音，只留掌心微振')}
 sync()
}
function refresh(){
 if(!eng)return
 const lab=o.stage==='lab',age=(s.tick-s.entered)/120
 for(let f of syncs)f()
 for(let a of all('[data-state]'))flag(a,+a.dataset.state===s.mode)
 for(let a of all('[data-visit]'))flag(a,+a.dataset.visit===visitId)
 for(let a of all('[data-hour]'))flag(a,+a.dataset.hour===s.clock)
 $('#compass').style.setProperty('--pulse',o.still?1:.72+s.light*.47)
 txt('#period',s.clock<10?'晨雾':s.clock<15?'午阳':s.clock<20?'暮色':'静夜')
 for(let [k,v,p] of [['#hours',s.clock,(s.clock-6)/17],['#rail',s.distance,(s.distance-15)/80]]){
 $(k).setAttribute('aria-valuenow',v);$(k+' i').style.left=(p*100)+'%'}
 txt('#away',s.distance.toFixed(0)+' cm')
 txt('#method',s.perlin?'云动 · 换息法':'潮汐 · 换息法')
 txt('#bump',s.shake.length?'再晃一下　'+s.shake.length+'/4':'轻晃一下')
 txt('#hint',s.failed?'电压跌落，等它醒来':s.mode===3?'收翼歇息　'+Math.ceil((s.protect-s.tick)/120)+' 秒':s.locked?'先退远，再靠近':s.mode===0?'移掌靠近，看它点头':s.quiet?'灯与木轴歇下，掌心轻叩':s.mode===1?'坐稳片刻，等它呼吸':'一明一暗，静静相伴')
 txt('#caption',cc?(s.mode===3?'〔收翼自护，木轴静止〕':s.tick<holdTo?holdNote:s.quiet?'〔静音，等待掌心回应〕':audio.ctx?'〔窗外竹叶沙沙〕':'〔静听〕'):'')
 for(let id of ['#sound','#mute'])txt(id,audio.ctx?'关声':'开声')
 if(!lab)return
 let counts=eng.counts
 txt('#play',playing?'Ⅱ':'▶');txt('#rate',rate+'×')
 flag($('#oneLine'),s.single);flag($('#twoLine'),!s.single);flag($('#cc'),cc);flag($('#still'),o.still)
 txt('#noise',s.noise?'布面轻抖 · 开':'布面轻抖 · 关')
 txt('#status','M'+s.mode+' '+names[s.mode]+'　'+s.cm.toFixed(1)+' cm　'+s.db.toFixed(1)+' dB(A) 估算')
 $('#status').className=s.db>55?'red':'jade'
 txt('#compare','近一秒翻转　红 '+s.flips[0].length+' 次 ／ 青 '+s.flips[1].length+' 次')
 txt('#cap',s.cap?'移除 470 μF 蓄水池':'装回 470 μF 蓄水池')
 txt('#volts',(s.failed?'Brownout · 掉电重启 ':s.cap?'蓄水池在位 ':'电容已移走 ')+s.v5.toFixed(2)+' V ／ '+s.v3.toFixed(2)+' V　累计 '+s.resets+' 次重启（仿真）')
 $('#volts').className=s.failed?'red':'jade'
 txt('#watch',(fps&&playing?fps.toFixed(1)+' FPS · '+(1000/fps).toFixed(1)+' ms':'定帧')+'　绘制 '+counts.calls+'　面数 '+counts.triangles)
 txt('#Console',eng.actual+'　'+eng.src+'　t '+s.tick+'　距离 '+s.cm.toFixed(1)+' cm　M'+s.mode+' '+names[s.mode]+'　'+(s.failed?'供电跌落，重启':s.quiet?'静音替补':'木轴就绪'))
 txt('#Profiler','3.3V / 5V 仿真 '+s.v3.toFixed(3)+' / '+s.v5.toFixed(3)+' V　角度 '+s.angle.toFixed(2)+'°　灯 '+(s.light*100).toFixed(1)+'%　舵机脉冲 '+(s.drive?'开':'断')+'　噪声估算 '+s.db.toFixed(1)+' dB(A)　微振 '+s.beats+' 次　几何 '+counts.geo+'　纹理 '+counts.tex+'　声源 '+audio.active.size+'　'+eng.actual)
 let ctx=$('#gizmo').getContext('2d'),m=eng.cam.matrixWorldInverse.elements
 ctx.clearRect(0,0,192,192);ctx.font='23px Georgia';ctx.textAlign='center';ctx.lineWidth=3
 for(let i=0;i<3;i++){let x=m[i*4],y=-m[i*4+1];ctx.strokeStyle=ctx.fillStyle=['#eb8967','#9febd2','#90c3ff'][i]
 ctx.beginPath();ctx.moveTo(96,96);ctx.lineTo(96+55*x,96+55*y);ctx.stroke();ctx.fillText('XYZ'[i],96+76*x,104+76*y)}
}
function download(blob,name){let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
function pack(type){
 return {caseId:'C-03',revision:version,type,origin,options:o,view:eng.getView(),tick:type==='preset'?0:s.tick,events:type==='preset'?['clock','distance','noise','single','perlin','cap'].map(key=>({tick:0,key,value:s[key]})):historyLog}
}
function loadData(d){
 if(d.caseId!=='C-03'||d.revision!=='R1'||!['world','lab'].includes(d.origin)||!['world','lab'].includes(d.options?.stage)||!['game','xray','dissolve'].includes(d.options?.mode)||!Array.isArray(d.events)||!Number.isInteger(d.tick)||d.tick<0||d.tick>432000)throw Error('配方格式不符')
 if(!d.events.every(e=>Number.isInteger(e.tick)&&e.tick>=0&&e.tick<=432000&&actions.includes(e.key)&&(['clock','distance','rush','bump','start'].includes(e.key)?Number.isFinite(e.value):typeof e.value==='boolean')))throw Error('输入格式不符')
 play(false);reset(d.origin);showStage(d.options.stage)
 for(let [k,[,a,b]] of Object.entries(fields))if(Number.isFinite(d.options[k]))o[k]=clamp(d.options[k],a,b)
 if(typeof d.options.still==='boolean'){o.still=d.options.still;prefs.静态=+o.still}
 if(Number.isFinite(d.options.flash)){o.flash=clamp(d.options.flash,0,2);prefs.闪光=Math.round(o.flash*5)}
 if(d.view?.length===4&&d.view.every(Number.isFinite))eng.setView(...d.view)
 historyLog=d.events.map(e=>({...e})).sort((a,b)=>a.tick-b.tick)
 seek(d.tick);selectMode(d.options.mode)
}
async function photo(mode=o.mode){
 if(busy)throw Error('正在留影')
 busy=true
 try{
 let frozen=structuredClone(s),opt={...o,mode}
 eng.size(3840,2160)
 let pose=eng.draw(frozen,opt),counts=eng.counts
 let out=document.createElement('canvas');out.width=3840;out.height=2160
 let ctx=out.getContext('2d');ctx.filter='saturate(84%)';ctx.drawImage(canvas,0,0);ctx.filter='none'
 let overlay=document.createElement('canvas');overlay.width=3840;overlay.height=2160;grade(overlay,mode==='xray',o.stage==='lab');ctx.drawImage(overlay,0,0)
 ctx.fillStyle='#ecd8b2';ctx.font='32px serif';ctx.shadowColor='#10202a';ctx.shadowBlur=6;ctx.fillText('致虚极，守静笃　《道德经·十六章》',125,2065)
 let meta={mode,stage:o.stage,tick:frozen.tick,phase:frozen.mode,clock:frozen.clock,path:eng.actual,asset:eng.src,pose,counts,matrix:eng.cam.matrixWorld.toArray(),projection:eng.cam.projectionMatrix.toArray()}
 let blob=await new Promise(resolve=>out.toBlob(resolve,'image/png'));return {meta,blob}
 }finally{busy=false;last=0;size()}
}
async function snapshot(){if(!busy)download((await photo()).blob,'候息_'+o.stage+'_'+s.tick+'.png')}

function setup(){
 function reg(id,f){click('#'+id,f)}
 for(let el of all('[data-visit]'))el.onclick=()=>go(+el.dataset.visit)
 for(let el of all('[data-state]'))el.onclick=()=>folio(2)
 for(let el of all('[data-hour]'))el.onclick=()=>{period(+el.dataset.hour);if(s.clock>=21||s.clock===12)cc=true}
 for(let el of all('[data-leaf]'))el.onclick=()=>folio(+el.dataset.leaf)
 for(let el of all('[data-mode]'))el.onclick=()=>selectMode(el.dataset.mode)
 for(let el of all('[data-cm]'))el.onclick=()=>command('distance',+el.dataset.cm)
 for(let attr of ['tab','foot'])for(let el of all('[data-'+attr+']'))el.onclick=()=>setTab(attr,el.dataset[attr])
 for(let el of all('[data-pose]'))el.onclick=()=>{eng.setView(...[[0,0,1,0],[.05,.14,1.98,-59],[-.07,-.11,1.95,57],[.063,.44,1.05,0]][+el.dataset.pose]);dirty=true}
 for(let id of ['atlas','guide','book'])reg(id,()=>folio(0))
 for(let id of ['close','resume'])reg(id,()=>dialog.close())
 dialog.onclose=()=>{volume();last=0;sync()}
 reg('compass',()=>folio(2));reg('prev',()=>folio(leaf-1));reg('next',()=>folio(leaf+1))
 reg('period',()=>period(s.clock<10?12:s.clock<15?17.7:s.clock<20?23:7.5))
 reg('lab',()=>showStage('lab'));reg('desk',()=>showStage('world'))
 reg('inspect',()=>{fold=!fold;apply()})
 reg('approach',()=>command('distance',34));reg('leave',()=>command('distance',78))
 reg('bump',()=>command('bump',1));reg('bumpL',()=>command('bump',1))
 reg('method',()=>{command('perlin',!s.perlin);toast(s.perlin?'云动 · 顺着风起伏':'潮汐 · 三道慢波相叠')})
 reg('oneLine',()=>command('single',true));reg('twoLine',()=>command('single',false))
 reg('noise',()=>command('noise',!s.noise));reg('cap',()=>{if(s.quiet)command('clock',7.5);command('cap',!s.cap)})
 reg('surge',()=>{if(s.quiet)command('clock',7.5);command('start',1)})
 reg('boot',()=>{selectMode('xray');eng.setView(-.03,.03,1.87,56);toast('红色的 2、8、9 留给开机')})
 reg('resetCut',()=>{Object.assign(o,settings);sync()})
 for(let k of Object.keys(prefs)){
 let soft=k==='静态'
 syncs.push(gauge($('#settings'),soft?'Still':k,0,soft?1:10,1,'',()=>prefs[k],n=>{
 prefs[k]=n;volume();o.flash=prefs.闪光/5;document.documentElement.style.setProperty('--s',.85+prefs.字号*.03)
 if(soft)setStill(!!n);sync()
 },0,soft?['关','开']:null))}
 syncs.push(gauge($('#gDistance'),'手掌位置',15,95,1,' cm',()=>s.distance,n=>command('distance',n),0))
 for(let [k,[name,a,b,d,u]] of Object.entries(fields))syncs.push(gauge($('#knobs'),name,a,b,d,u,()=>o[k],n=>{o[k]=n;sync()},d===1?0:2))
 syncs.push(gauge($('#scrub'),'回看',0,7200,1,' 步',()=>Math.min(s.tick,7200),n=>{play(false);seek(n)},0))
 for(let id of ['sound','mute'])reg(id,hear)
 reg('cc',()=>{cc=!cc;sync()});reg('still',()=>setStill(!o.still));reg('snap',snapshot)
 reg('full',()=>document.fullscreenElement?document.exitFullscreen():body.requestFullscreen?.())
 reg('hide',()=>{clean=true;apply()})
 for(let k of ['preset','replay'])reg(k,()=>download(new Blob([JSON.stringify(pack(k),null,2)],{type:'application/json'}),'候息_'+k+'.json'))
 reg('read',()=>$('#file').click())
 $('#file').onchange=async e=>{try{let f=e.target.files[0];if(f)loadData(JSON.parse(await f.text()))}catch{toast('这份配方读不进去')}e.target.value=''}
 reg('demo',async()=>{loadData(await(await fetch('examples/replay.json')).json());cc=true;play(true)})
 $('#path').value=path;$('#path').onchange=e=>{let u=new URL(location.href);u.searchParams.set('path',e.target.value);location.assign(u)}
 reg('play',()=>play(!playing));reg('step',()=>{play(false);next(false);sync()})
 reg('rate',()=>{rate=rate===1?2:rate===2?4:rate===4?.5:1;sync()})
 let pos=null
 function palm(d){
 let now=performance.now()
 if(pos&&now-pos.time<390&&Math.abs(d-pos.d)>=23){command('bump',1);pos={time:now,d}}
 if(!pos||now-pos.time>=390)pos={time:now,d}
 command('distance',Math.round(d))
 }
 drag($('#rail'),x=>palm(15+x*80),()=>pos=null);drag($('#hours'),x=>period(Math.round((6+17*x)*10)/10))
 for(let k of ['hours','rail'])$('#'+k).onkeydown=e=>{if(e.key.startsWith('Arrow')){e.preventDefault()
 let n=e.key==='ArrowRight'||e.key==='ArrowUp'?1:-1
 if(k==='hours')period(s.clock+n*.5);else palm(s.distance+n)}}
 let at=null
 const local=e=>{let b=canvas.getBoundingClientRect();return [(e.clientX-b.x)/b.width,(e.clientY-b.y)/b.height]}
 canvas.onpointerdown=e=>{
 let [x,y]=local(e),z=o.stage==='lab'?eng.pick(x,y):null
 canvas.setPointerCapture(e.pointerId);at={x:e.clientX,y:e.clientY,v:eng.getView(),palm:z!==null,sw:e.clientX,ts:performance.now()}
 if(z!==null)palm(z)
 }
 canvas.onlostpointercapture=()=>{at=pos=null}
 canvas.onpointermove=e=>{
 let [x,y]=local(e)
 if(at){
 if(at.palm){let z=eng.pick(x,y);if(z!==null)palm(z);return}
 let [a,b,z,k]=at.v
 eng.setView(a+(at.x-e.clientX)*.004,clamp(b+(e.clientY-at.y)*.004,-.185,1.03),z,k)
 if(o.stage==='world'&&Math.abs(e.clientX-at.sw)>innerWidth*.12){let t=performance.now()
 if(t-at.ts<450)command('bump',1);at.sw=e.clientX;at.ts=t}
 dirty=true
 }else if(o.stage==='world'&&!o.still&&e.pointerType==='mouse'&&visitId===0&&s.tick>40)palm(clamp(Math.hypot(x-(innerWidth>innerHeight?.56:.5),y-.49)*146+18,18,86))
 }
 canvas.onwheel=e=>{e.preventDefault();let [a,b,z,k]=eng.getView();eng.setView(a,b,clamp(z*Math.exp(-e.deltaY*.00091),.76,2.7),k);dirty=true}
 canvas.ondblclick=()=>{eng.setView(0,0,1,0);dirty=true}
 let prior=small()
 addEventListener('resize',()=>{if(prior!==small()){prior=small();fold=prior;apply()}size()})
 new ResizeObserver(size).observe($('#stage'))
 addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return
 let k=e.key.toLowerCase()
 if(k==='tab'){e.preventDefault();dialog.open?dialog.close():folio();return}
 if(dialog.open){if(['q','e'].includes(k))folio(leaf+(k==='q'?-1:1));return}
 if(k==='h'||k==='escape'&&clean){clean=!clean;apply()}
 if(k==='l')showStage(o.stage==='lab'?'world':'lab')
 if(k==='c'){cc=!cc;toast(cc?'已开声音字幕':'已收声音字幕');sync()}
 if(k==='p'&&e.shiftKey)snapshot()
 if(k==='x'||k==='d'){let m=k==='x'?'xray':'dissolve';selectMode(o.mode===m?'game':m)}
 if(k==='b')command('bump',1)
 if(k===' '&&e.target===body){e.preventDefault();play(!playing)}
 })
}
async function run(){
 const progress=v=>{txt('#pct',v+'%');$('#load b').style.width=v+'%'}
 await document.fonts.load('18px brush')
 eng=await create(canvas,path,q.get('asset')==='procedural',progress)
 fold=small();setup();setTab('tab','wave');setTab('foot','Timeline')
 if(q.has('hour'))period(+q.get('hour')||7.5)
 if(q.has('cm'))command('distance',+q.get('cm')||50)
 if(q.has('single'))command('single',true)
 if(q.has('tick'))seek(Number(q.get('tick'))||0)
 apply();eng.draw(s,o)
 window.fu={eng,showStage,selectMode,folio,seek,command,go,next,hear,photo,pack,loadData,state:()=>structuredClone(s),options:()=>({...o}),status:()=>({leaf,playing,clean,cc,notes:audio.notes,soundsMade}),pause(){play(false)},draw(){eng.draw(s,o);refresh()},async dispose(){cancelAnimationFrame(raf);return {...eng.dispose(),...await audio.close()}}}
 progress(100);await new Promise(r=>requestAnimationFrame(r));$('#load').classList.add('off');window.ready=true;raf=requestAnimationFrame(film)
}
run().catch(e=>{console.error(e);txt('#load','请从本机服务打开。'+e.message)})
