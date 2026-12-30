import {create} from './engine.mjs'
import {step,initial,input,replay,clamp,settings,balance,fit,bend,rad,scan,linkage,torque,widths,demo} from './physics.mjs'
import {die} from './die.mjs'
import {Sound} from './sound.mjs'
import {pages} from './atlas.mjs'
import {$,all,drag,gauge,grade} from './studio.mjs'
const q=new URLSearchParams(location.search),start=q.get('stage')==='lab'?'lab':'world',path=['gpu','tsl'].includes(q.get('path'))?q.get('path'):'gl'
const sceneMode=q.get('mode'),body=document.body,dialog=$('#folio'),canvas=$('#view'),audio=new Sound(),actions=['push','hold','release','weight','k','slot','t','r','paired','double','home']
const click=(s,f)=>$(s).onclick=f, txt=(id,t)=>{let el=$(id);if(el.textContent!==t)el.textContent=t},flag=(e,b)=>e.setAttribute('aria-pressed',!!b)
let o={stage:start,mode:['dissolve','xray'].includes(sceneMode)?sceneMode:'game',...settings,still:q.has('still')||matchMedia('(prefers-reduced-motion: reduce)').matches,flash:1}
let prefs={音量:4,震动:4,闪光:5,字号:5,静态:+o.still}
let eng,s=initial(start),origin=start,historyLog=[],cursor=0,leaf=0,visitId=0,fold=false,clean=q.get('clean')==='1',playing=!q.has('pause')&&!o.still,cc=q.has('captions'),rate=1
let last=0,dt=0,raf,dirty=true,busy=false,syncs=[],fps=null,frames=0,measure=0,toastTimer,tab='wave',soundsMade=0,holdNote='',holdTo=-1
let version='R1'
const fields={cx:['左右',-75,75,1,' mm'],cy:['高低',-6,112,1,' mm'],cz:['前后',-55,55,1,' mm'],radius:['半径',0,85,.1,' mm'],edge:['边宽',.1,4,.01,' mm'],glow:['金边亮度',0,4,.01,''],grain:['边缘起伏',0,2,.01,''],freq:['细纹密度',.1,4,.01,'']}
function toast(t){clearTimeout(toastTimer);txt('#toast',t);toastTimer=setTimeout(()=>txt('#toast',''),2300)}
function sync(){dirty=true;refresh()}
function command(key,value){
 if(!actions.includes(key))return
 if(s[key]===value&&!['push','hold','release','home'].includes(key))return
 historyLog.length=cursor
 let previous=historyLog.at(-1)
 if(previous?.key===key&&previous.tick===s.tick&&['weight','hold','t','k','r'].includes(key))previous.value=value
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
function volume(){audio.gain(!playing?0:prefs.音量/10);audio.move(playing?s.w:0)}
function next(emit=true){
 step(s)
 while(cursor<historyLog.length&&historyLog[cursor].tick<=s.tick){let {key,value}=historyLog[cursor++];input(s,key,value)}
 if(emit&&s.sound===s.tick){
 if(s.tick-sLast>8){if(audio.ctx){audio.play(1);soundsMade++}sLast=s.tick}
 holdNote=s.fallen?'[木壳轻碰桌面] 咚，倒下了':'[木壳滚动] 嗒，摇过中心';holdTo=s.tick+68
 if(prefs.震动&&navigator.userActivation?.hasBeenActive&&navigator.vibrate)navigator.vibrate(prefs.震动*(s.fallen?6:2))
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
 if(dirty){audio.move(playing?s.w:0);eng.draw(s,o);frames++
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
const scanned=scan()
function kick(v=25){if(!o.still)play(true);command('push',v)}
function go(j){if(j===1)folio(0);else if(j===2)showStage('lab');else if(s.fallen)command('home',1);else kick()}
function exportSVG(mini=false){
 const svg=die(s.k,s.t,mini)
 download(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}),mini?'C-04_comb.svg':'C-04_1to1.svg')
 toast('已带切缝补偿，请先核对 100 mm 校尺')
}
function reset(stage){origin=stage;s=initial(stage);cursor=0;historyLog=[];holdTo=-1;sLast=-1000;audio.stopOneShots();sLast=s.tick-120;dt=0;last=0;volume();dirty=true}
async function hear(){
 if(audio.ctx)await audio.close()
 else{await audio.enable();volume()}
 sync()
}
function refresh(){
 if(!eng)return
 const lab=o.stage==='lab',b=balance(s.weight,s.paired),f=fit(s.k,s.slot,s.t),h=bend(s.double,s.r),theta=s.theta/rad
 for(let fn of syncs)fn()
 for(let a of all('[data-visit]'))flag(a,+a.dataset.visit===(dialog.open?1:0))
 for(let el of all('[data-stamp]')){let k=el.dataset.stamp;el.querySelector('small').textContent=s[k].toFixed(2);el.classList.toggle('warn',b.unstable||!f.ok)}
 $('#compass').style.setProperty('--a',(-theta).toFixed(2)+'deg')
 txt('#angle',theta.toFixed(1)+'°');$('#angle').style.color=b.unstable?'#ff7657':'#bfe8cb'
 txt('#hint',s.fallen?'已倾倒　点此扶正':b.unstable?'机芯升高　轻推会倒':s.held?'松开手，看它回正':Math.abs(theta)>.75?'等它慢慢停稳':'按住轻推　拨它一把')
 txt('#caption',cc?(s.tick<holdTo?holdNote:s.fallen?'[木壳侧卧]':Math.abs(s.w)>.04?'[木壳滚动] 沙沙……':'[工坊静息]'):'')
 for(let id of ['#sound','#mute'])txt(id,audio.ctx?'关声':'开声')
 if(!lab)return
 let counts=eng.counts
 txt('#play',playing?'Ⅱ':'▶');txt('#rate',rate+'×')
 flag($('#cc'),cc);flag($('#still'),o.still)
 flag($('#paired'),s.paired)
 txt('#paired',s.paired?'零克时联动上移机芯 · 开':'只减配重 · 机芯固定')
 txt('#setupNote',b.lift?'反例把机芯另抬高 45.52 mm。关掉联动，单独取饼仍能站稳。':'只取钢饼，重心到 25.97 mm。上移机芯另作失稳对照。')
 txt('#status',(b.unstable?'重心过高　危险':'重心在圆心下方')+'　'+b.z.toFixed(2)+' mm')
 $('#status').className=b.unstable?'red':'jade'
 txt('#compare','总重 '+b.mass.toFixed(1)+' g　弧端 '+b.limit.toFixed(1)+'°　拨推限位 ±25°')
 txt('#clear','一圈最近 '+scanned.best.toFixed(2)+' mm　当前 '+linkage(s.phase).clearance.toFixed(2)+' mm')
 for(let el of all('[data-slot]'))flag(el,+el.dataset.slot===s.slot)
 txt('#compareFit','不补偿　板内榫舌和槽差 '+f.free.toFixed(2)+' mm')
 $('#compareFit').className=f.free>.1?'red':'jade'
 txt('#keep','试梳 '+s.slot.toFixed(2)+' → 切后 '+f.finished.toFixed(2)+' mm ／ '+(f.ok?'合手':f.loose?'太松':'太紧')+'　估算 '+f.force.toFixed(1)+' N。整板刀路 '+f.nominal.toFixed(2)+' mm')
 $('#keep').className=f.ok?'jade':'red'
 txt('#sphere',s.double?'改回单曲柱面':'强拧双曲球面')
 txt('#strain',(h.ok?'顺弯':'劈裂风险')+'　27 道　R 下限 '+h.min.toFixed(1)+' mm　弯曲 '+h.strain.toFixed(2)+'%'+(s.double?'　额外拉压 '+h.membrane.toFixed(2)+'%':''))
 $('#strain').className=h.ok?'jade':'red'
 txt('#watch',(fps&&playing?fps.toFixed(1)+' FPS · '+(1000/fps).toFixed(1)+' ms':'定帧')+'　绘制 '+counts.calls+'　面数 '+counts.triangles)
 txt('#Console',eng.actual+'　'+eng.src+'　t '+s.tick+'　'+(s.fallen?'倾倒接触':b.unstable?'上移机芯反例':'原装机芯')+'　'+(f.ok?'试梳合手':'请换档试插'))
 txt('#Profiler','质量 '+b.mass.toFixed(2)+' g　重心 '+b.z.toFixed(3)+' mm　倾角 '+theta.toFixed(2)+'°　恢复力矩 '+(torque(s.theta,b)/1e6).toFixed(3)+' N·mm　全程最小净距 '+scanned.best.toFixed(3)+' mm　角度 '+scanned.at+'°　几何 '+counts.geo+'　纹理 '+counts.tex+'　声源 '+audio.active.size+'　'+eng.actual)
 let ctx=$('#gizmo').getContext('2d'),m=eng.cam.matrixWorldInverse.elements
 ctx.clearRect(0,0,192,192);ctx.font='23px Georgia';ctx.textAlign='center';ctx.lineWidth=3
 for(let i=0;i<3;i++){let x=m[i*4],y=-m[i*4+1];ctx.strokeStyle=ctx.fillStyle=['#eb8967','#9febd2','#90c3ff'][i]
 ctx.beginPath();ctx.moveTo(96,96);ctx.lineTo(96+55*x,96+55*y);ctx.stroke();ctx.fillText('XYZ'[i],96+76*x,104+76*y)}
}
function download(blob,name){let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
function pack(type){
 return {caseId:'C-04',revision:version,type,origin,options:o,view:eng.getView(),tick:type==='preset'?0:s.tick,events:type==='preset'?['weight','paired','k','slot','t','r','double'].map(key=>({tick:0,key,value:s[key]})):historyLog}
}
function loadData(d){
 if(d.caseId!=='C-04'||d.revision!=='R1'||!['world','lab'].includes(d.origin)||!['world','lab'].includes(d.options?.stage)||!['game','xray','dissolve'].includes(d.options?.mode)||!Array.isArray(d.events)||!Number.isInteger(d.tick)||d.tick<0||d.tick>432000)throw Error('配方格式不符')
 if(!d.events.every(e=>Number.isInteger(e.tick)&&e.tick>=0&&e.tick<=432000&&actions.includes(e.key)&&(['paired','double'].includes(e.key)?typeof e.value==='boolean':Number.isFinite(e.value))))throw Error('输入格式不符')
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
 ctx.fillStyle='#ecd8b2';ctx.font='32px serif';ctx.shadowColor='#10202a';ctx.shadowBlur=6;ctx.fillText('重为轻根，静为躁君　《道德经·二十六章》',125,2065)
 let meta={mode,stage:o.stage,tick:frozen.tick,phase:frozen.phase,path:eng.actual,asset:eng.src,pose,counts,matrix:eng.cam.matrixWorld.toArray(),projection:eng.cam.projectionMatrix.toArray()}
 let blob=await new Promise(resolve=>out.toBlob(resolve,'image/png'));return {meta,blob}
 }finally{busy=false;last=0;size()}
}
async function snapshot(){if(!busy)download((await photo()).blob,'试榫_'+o.stage+'_'+s.tick+'.png')}

function setup(){
 function reg(id,f){click('#'+id,f)}
 for(let el of all('[data-visit]'))el.onclick=()=>go(+el.dataset.visit)
 for(let el of all('[data-stamp]'))el.onclick=()=>{showStage('lab');setTab('tab','power');fold=false;apply()}
 for(let el of all('[data-leaf]'))el.onclick=()=>folio(+el.dataset.leaf)
 for(let el of all('[data-mode]'))el.onclick=()=>selectMode(el.dataset.mode)

 for(let attr of ['tab','foot'])for(let el of all('[data-'+attr+']'))el.onclick=()=>setTab(attr,el.dataset[attr])
 for(let el of all('[data-pose]'))el.onclick=()=>{eng.setView(...[[0,0,1,0],[.05,-.23,1.47,-69],[-.07,-.01,1.51,83],[.03,.8,1,0]][+el.dataset.pose]);dirty=true}
 for(let id of ['atlas','guide','book'])reg(id,()=>folio(0))
 for(let id of ['close','resume'])reg(id,()=>dialog.close())
 dialog.onclose=()=>{volume();last=0;sync()}
 reg('compass',()=>kick());reg('prev',()=>folio(leaf-1));reg('next',()=>folio(leaf+1))
 reg('desk',()=>showStage('world'));reg('inspect',()=>{fold=!fold;apply()})
 reg('hint',()=>go(0))
 for(let k of ['machine','export'])reg(k,()=>exportSVG())
 for(let k of ['trial','coupon'])reg(k,()=>exportSVG(true))
 reg('baseline',()=>{command('weight',42);command('home',1)})
 reg('zero',()=>{command('weight',0);command('home',1)})
 for(let [k,d]of [['left',25],['right',-25]])reg(k,()=>kick(d))
 reg('paired',()=>command('paired',!s.paired))
 reg('home',()=>command('home',1))
 reg('sphere',()=>command('double',!s.double))
 reg('nominal',()=>{for(let k of ['k','t','slot','r','double'])command(k,initial()[k])})
 for(let a of widths){let el=document.createElement('button');el.dataset.slot=a;el.textContent=a.toFixed(2);el.onclick=()=>command('slot',a);$('#teeth').appendChild(el)}
 for(let [k,name,min,max,step,unit,digits] of [['weight','底部配重',0,60,.5,' g',1],['k','双侧切缝损耗',0,.24,.01,' mm',2],['t','板材实厚',2.85,3.15,.01,' mm',2],['r','活页半径',24,50,.5,' mm',1]])syncs.push(gauge($(k==='weight'?'#weight':'#adjust'),name,min,max,step,unit,()=>s[k],v=>command(k,v),digits))
 reg('resetCut',()=>{Object.assign(o,settings);sync()})
 for(let k of Object.keys(prefs)){
 let soft=k==='静态'
 syncs.push(gauge($('#settings'),soft?'Still':k,0,soft?1:10,1,'',()=>prefs[k],n=>{
 prefs[k]=n;volume();o.flash=prefs.闪光/5;document.documentElement.style.setProperty('--s',.85+prefs.字号*.03)
 if(soft)setStill(!!n);sync()
 },0,soft?['关','开']:null))}

 for(let [k,[name,a,b,d,u]] of Object.entries(fields))syncs.push(gauge($('#knobs'),name,a,b,d,u,()=>o[k],n=>{o[k]=n;sync()},d===1?0:2))
 syncs.push(gauge($('#scrub'),'回看',0,7200,1,' 步',()=>Math.min(s.tick,7200),n=>{play(false);seek(n)},0))
 for(let id of ['sound','mute'])reg(id,hear)
 reg('cc',()=>{cc=!cc;sync()});reg('still',()=>setStill(!o.still));reg('snap',snapshot)
 reg('full',()=>document.fullscreenElement?document.exitFullscreen():body.requestFullscreen?.())
 reg('hide',()=>{clean=true;apply()})
 for(let k of ['preset','replay'])reg(k,()=>download(new Blob([JSON.stringify(pack(k),null,2)],{type:'application/json'}),'试榫_'+k+'.json'))
 reg('read',()=>$('#file').click())
 $('#file').onchange=async e=>{try{let f=e.target.files[0];if(f)loadData(JSON.parse(await f.text()))}catch{toast('这份配方读不进去')}e.target.value=''}
 reg('demo',async()=>{loadData(await(await fetch('examples/replay.json')).json());cc=true;play(true)})
 $('#path').value=path;$('#path').onchange=e=>{let u=new URL(location.href);u.searchParams.set('path',e.target.value);location.assign(u)}
 reg('play',()=>play(!playing));reg('step',()=>{play(false);next(false);sync()})
 reg('rate',()=>{rate=rate===1?2:rate===2?4:rate===4?.5:1;sync()})
 let at=null
 canvas.onpointerdown=e=>{
 let r=canvas.getBoundingClientRect()
 let hit=eng.pick((e.clientX-r.x)/r.width,(e.clientY-r.y)/r.height)
 canvas.setPointerCapture(e.pointerId);at={id:e.pointerId,x:e.clientX,y:e.clientY,v:eng.getView(),push:hit,theta:s.theta/rad,span:Math.max(84,Math.min(r.width*.21,r.height*.27))}
 if(hit){if(s.fallen){command('home',1);at.theta=0}command('hold',at.theta);canvas.style.cursor='grabbing'}
 }
 canvas.onlostpointercapture=()=>{if(at?.push){command('release',1);if(!o.still)play(true)}at=null;canvas.style.cursor='grab'}
 canvas.onpointermove=e=>{
 if(!at||at.id!==e.pointerId)return
 if(at.push){command('hold',clamp(at.theta+(at.x-e.clientX)*25/at.span,-25,25));return}
 let [a,b,z,k]=at.v
 eng.setView(a+(at.x-e.clientX)*.004,clamp(b+(e.clientY-at.y)*.004,-.27,1.12),z,k)
 dirty=true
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
 if(k==='b')kick(-25)
 if(k===' '&&e.target===body){e.preventDefault();play(!playing)}
 })
}
async function run(){
 const progress=v=>{txt('#pct',v+'%');$('#load b').style.width=v+'%'}
 await document.fonts.load('18px brush')
 eng=await create(canvas,path,q.get('asset')==='procedural',progress)
 fold=small();setup();setTab('tab','wave');setTab('foot','Timeline')
 for(let k of ['weight','slot','t','r','k'])if(q.has(k)&&Number.isFinite(+q.get(k)))command(k,+q.get(k))
 if(q.has('fixed'))command('paired',false)
 if(q.has('push'))command('push',+q.get('push')||25)
 if(q.has('tick'))seek(Number(q.get('tick'))||0)
 apply();eng.draw(s,o)
 window.fu={eng,showStage,selectMode,folio,seek,command,go,next,hear,photo,pack,loadData,die,exportSVG,state:()=>structuredClone(s),options:()=>({...o}),status:()=>({leaf,playing,clean,cc,notes:audio.notes,soundsMade}),pause(){play(false)},draw(){eng.draw(s,o);refresh()},async dispose(){cancelAnimationFrame(raf);return {...eng.dispose(),...await audio.close()}}}
 progress(100);await new Promise(r=>requestAnimationFrame(r));$('#load').classList.add('off');window.ready=true;raf=requestAnimationFrame(film)
}
run().catch(e=>{console.error(e);txt('#load','请从本机服务打开。'+e.message)})
