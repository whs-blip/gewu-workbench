import {create} from './engine.mjs'
import {solve,step,initial,replay,clamp,DEG} from './physics.mjs'
import {Sound} from './sound.mjs'
import {fresh,inspect,brush,breakBridge,W,V,X,Y} from './wing.mjs'
import {$,all,gauge,scan,grade,book,drag} from './studio.mjs'
const params=new URLSearchParams(location.search),start=params.get('stage')==='lab'?'lab':'world',qa=params.has('pause')
const canvas=$('#view'),body=document.body,dlg=$('#folio'),audio=new Sound()
const fields={explode:['轴向拆开',0,100,1,' %'],l1:['曲柄长度 l₁',10,36,.1,' mm'],l2:['连杆长度 l₂',18,50,.1,' mm'],cx:['左右',-66,66,.5,' mm'],cy:['高低',0,112,.5,' mm'],cz:['前后',-52,52,.5,' mm'],radius:['开口半径',0,112,.5,' mm'],edge:['金边宽度',.1,4,.1,' mm'],glow:['金边亮度',0,4,.1,''],grain:['断面起伏',0,3,.1,' mm'],freq:['细纹疏密',.1,4,.1,'']}
let s=initial(),o={stage:start,mix:+(start==='lab'),mode:['game','dissolve','xray'].includes(params.get('mode'))?params.get('mode'):'game',explode:start==='lab'?32:0,trace:false,bronze:false,cx:1,cy:43,cz:17,radius:33,edge:1.1,glow:1.9,grain:.39,freq:1,still:params.has('still')||matchMedia('(prefers-reduced-motion: reduce)').matches,cutAt:0}
let settings={音量:5,震动:0,闪光:5,字号:5,静态:o.still?1:0}
let clean=params.get('clean')==='1',captions=params.has('captions'),path=['gl','gpu','tsl'].includes(params.get('path'))?params.get('path'):'gl'
let eng,log=[],index=0,playing=!qa&&!o.still,speed=1,dt=0,raf,last=0,updated=true,frozen=false,transition,mask=fresh(),safe=2.6,board,leaf=0,foot='Timeline',tab='rig',stats={},syncs=[],ftime=0,frames=0,fps=null,timer,capUntil=0,alert=false
const click=(sel,fn)=>$(sel).onclick=fn,flag=(sel,on)=>$(sel).setAttribute('aria-pressed',!!on)
function toast(t){$('#toast').textContent=t;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',2300)}
function dirty(){updated=true}
function sync(){syncs.forEach(f=>f());refresh();dirty()}
function command(key,value){
 if(s[key]===value)return
 log.splice(index);log.push({tick:s.tick,key,value});index=log.length;s[key]=value;dirty()
}
function next(live=true){
 while(index<log.length&&log[index].tick<=s.tick){let e=log[index++];s[e.key]=e.value}
 step(s)
 if(live&&s.hit){if(audio.ctx)audio.play(1);capUntil=s.tick+106}
 dirty()
}
function seek(t){
 t=Math.round(clamp(t,0,432000));audio.stopOneShots();s=replay(t,log);index=log.findIndex(e=>e.tick>=s.tick);if(index<0)index=log.length;dt=0;capUntil=0;sync()
}
function updateURI(){
 let url=new URL(location.href);url.searchParams.set('stage',o.stage);url.searchParams.set('mode',o.mode)
 if(clean)url.searchParams.set('clean','1');else url.searchParams.delete('clean')
 history.replaceState(null,'',url)
}
function resize(){
 if(!eng||frozen)return
 let rect=$('#stage').getBoundingClientRect(),d=Math.min(window.devicePixelRatio||1,1.6,Math.sqrt(2500000/(rect.width*rect.height)))
 let w=Math.round(rect.width*d),h=Math.round(rect.height*d)
 if(w<1||h<1)return
 eng.size(w,h);const c=$('#grade');c.width=w;c.height=h;grade(c,o.mode==='xray',o.stage==='lab');dirty()
}
function selectMode(k){
 o.mode=k;all('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===k));updateURI();dirty()
}
function showStage(stage,instant=false){
 if(o.shadow)setShadow(false)
 const lab=stage==='lab'
 o.stage=stage;body.classList.toggle('bench',lab);body.classList.toggle('fold',innerWidth<=820||innerWidth<=innerHeight)
 body.classList.toggle('clean',clean)
 o.bronze=false;if(!lab){o.trace=false;selectMode('game')}
 if(lab&&!instant&&o.explode===0)o.explode=34
 if(instant||o.still){canvas.style.opacity='1';o.mix=+lab;transition=null}else transition={from:o.mix,to:+lab,time:performance.now()}
 eng?.setView(0,0,1);resize();updateURI();sync()
}
function pick(id,attr){
 for(let b of all('['+attr+']')){
 let k=b.getAttribute(attr);b.setAttribute('aria-pressed',k===id);$('#'+k).hidden=k!==id}
}
function inspectTab(k){tab=k;pick(k,'data-tab');if(k==='cut')selectMode('dissolve');if(k==='board'){o.bronze=false;selectMode('game');sync()}$('#inspector').scrollTop=0;dirty()}
function folio(n=0){
 leaf=(n+3)%3;book(leaf)
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0
}
function finish(){
 if(o.shadow)setShadow(false)
 if(o.stage==='lab'&&tab==='board')inspectTab('rig')
 o.bronze=!o.bronze;sync()
}
function setShadow(n){
 if(n)o.bronze=false
 o.shadow=n;$('#shadow').textContent=n?'看全景':'单看翼影';flag('#shadow',n)
 $('#hint').textContent=n?'只投前翼，拨时看云纹上墙':'移掌靠近，看翅影随息起伏'
 eng.setView(0,0,1);sync()
}
function toggle(){dlg.open?dlg.close():folio(0)}
function showClean(){clean=!clean;body.classList.toggle('clean',clean);resize();updateURI()}
function still(v){settings.静态=+v;o.still=!!v;playing=!o.still;if(v){canvas.style.opacity='1';o.mix=+(o.stage==='lab');transition=null}body.classList.toggle('still',!!v);sync()}
async function hear(){
 if(audio.ctx)await audio.close()
 else try{await audio.enable();audio.play(1);capUntil=s.tick+100}catch{toast('本机未能开启声音')}
 for(let id of ['#sound','#listen'])$(id).textContent=audio.ctx?'静音':'开声'
 dirty()
}
function measure(repair=false){
 board=inspect(mask,safe);scan(mask,board)
 let b=board,was=alert;alert=b.alarm
 let judge=$('#judge');judge.textContent='连成 '+b.count+' 块　孤岛 '+Math.max(0,b.count-1)+' 块　最窄 '+b.min.toFixed(2)+' mm。'+(b.weak?'细筋已标红。':b.alarm?'木筋断开了。':'木筋牵得住。')
 judge.className=alert?'red':'jade'
 $('#cloud').textContent=alert?'云筋断开':'云筋稳固';$('#cloud').className=alert?'red':''
 if(eng){o.cutAt=s.tick;eng.cutWing(mask,b,repair);dirty()}
 if(alert&&!was&&settings.震动)navigator.vibrate?.(settings.震动*8)
}
function restore(){mask=fresh();measure(true)}
function erase(){breakBridge(mask);measure()}
function refresh(){
 let k=solve(s.l1,s.l2),a=$('#angle')
 a.className=k.zone;a.textContent=k.stop?'传动卡住':'传动 '+Math.round(k.gamma)+'°'
 $('#verdict').className=k.zone;$('#verdict').textContent=k.stop?'走不过死点，已拦住。缩短曲柄或加长连杆。':(k.zone==='yellow'?'转到这里有些涩。':'转得顺，双翼跟得上。')+'最小传动角 '+k.gamma.toFixed(2)+'°，余量 '+k.margin.toFixed(1)+' mm。'
 $('#play').textContent=playing?'Ⅱ':'▶'
 $('#finish').textContent=o.bronze?'看木作':'看铜色'
 if(o.stage==='world'&&o.bronze)$('#hint').textContent='拖动转身，看喙口和双足'
 else if($('#hint').textContent.startsWith('拖动转身'))$('#hint').textContent='移掌靠近，看翅影随息起伏'
 $('#trace').textContent=o.trace?'收起脊线':'叠脊线';$('#ancient').textContent=o.bronze?'换回木作':'看错金银'
 for(let k of ['trace','still'])flag('#'+k,o[k])
 let h=Math.floor(s.clock),m=Math.round(s.clock*60)%60
 $('#sun output').textContent=(s.clock<15?'未时':s.clock<17?'申时':'酉时')+'　'+h+':'+String(m).padStart(2,'0')
 $('#rail').setAttribute('aria-valuenow',s.clock);$('#rail i').style.left=(s.clock-14.5)*40+'%'
 $('#caption').textContent=captions?(capUntil>s.tick?'〔木轴轻响，双翼抬起〕':o.stage==='world'?'〔风吹竹叶，沙沙作响〕':'〔木件静候〕'):''
 if(!eng)return
 if(o.stage==='lab'&&!clean){
 let ctx=$('#axes').getContext('2d'),v=eng.cam.matrixWorldInverse.elements
 ctx.clearRect(0,0,192,192);ctx.lineWidth=3;ctx.font='24px Georgia';ctx.textAlign='center'
 for(let i of [0,1,2]){let x=v[4*i],y=-v[4*i+1]
 ctx.strokeStyle=ctx.fillStyle=['#da8656','#99ccaa','#87b8c8'][i]
 ctx.beginPath();ctx.moveTo(96,96);ctx.lineTo(96+x*58,96+y*58);ctx.stroke()
 ctx.fillText('XYZ'[i],96+76*x,104+76*y)}
 }
 let n=eng.counts
 $('#watch').textContent=(fps===null?'采样中':fps.toFixed(1)+' FPS　'+(1000/fps).toFixed(1)+' ms')+'　绘制 '+n.calls+'　面数 '+n.triangles
 $('#Console').textContent=eng.src+'　'+eng.actual+'　t = '+s.tick+'　'+(alert?'云桥有断处':'翼板已连通')+'　'+(captions?'字幕开':'字幕关')+'　'+(o.still?'静态':'联动')
 $('#Profiler').textContent='F '+k.F+'　裕度 '+k.margin.toFixed(2)+' mm　γ_min '+(k.gamma?.toFixed(3)??'—')+'°　双翼 '+(k.sweep?.toFixed(3)??'—')+'°　点首 '+(k.nod?.toFixed(2)??'—')+'°　几何 '+n.geo+'　纹理 '+n.tex+'　声源 '+audio.active.size+'　ζ 0.78　'+eng.actual
}
function frame(t){
 raf=requestAnimationFrame(frame)
 if(frozen||dlg.open||document.hidden){last=t;return}
 let elapsed=last?Math.min(t-last,250):0;last=t
 if(transition){let f=clamp((t-transition.time)/780,0,1);o.mix=transition.from+(transition.to-transition.from)*f*f*(3-2*f);canvas.style.opacity=String(1-.87*Math.pow(Math.sin(f*Math.PI),8));if(f===1)transition=null;dirty()}
 if(playing){dt+=elapsed*.12*speed;while(dt>=1){next();dt--}}
 if(updated){
 eng.draw(s,o);frames++
 if(!ftime)ftime=t
 if(t-ftime>=700){fps=frames*1000/(t-ftime);frames=0;ftime=t}
 refresh();for(let q of syncs)q()
 updated=false
 }
}
function download(blob,name){
 let u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),3000)
}
function save(type){
 let d={type,version:1,options:{...o},tick:s.tick,view:eng.getView(),input:{l1:s.l1,l2:s.l2,near:s.near,clock:s.clock},safe,wing:Array.from(mask.entries()).filter(([i,v])=>!v&&template[i]).map(([i])=>i)}
 if(type==='replay')d.events=log
 download(new Blob([JSON.stringify(d,null,2)],{type:'application/json'}),'lingfu-'+type+'.json')
}
function loadData(d){
 if(d.version!==1||!['replay','preset'].includes(d.type)||!d.options)throw Error()
 let stage=d.options.stage==='lab'?'lab':'world',r=d.type==='replay'
 if(r&&(!Array.isArray(d.events)||d.events.length>1e5))throw Error()
 const valid=e=>['l1','l2','near','clock'].includes(e.key)&&Number.isFinite(e.value)&&Number.isInteger(e.tick)&&e.tick>=0&&e.tick<=432000
 const limit=(k,v)=>{let a=fields[k]??(k==='near'?['',0,1]:['',14.5,17]);return clamp(v,a[1],a[2])}
 let nextLog=r?d.events.map(e=>{if(!valid(e))throw Error();return {tick:e.tick,key:e.key,value:limit(e.key,e.value)}}).sort((a,b)=>a.tick-b.tick):[]
 if(!r)for(let [key,value] of Object.entries(d.input||{}))if(valid({key,value,tick:0}))nextLog.push({tick:0,key,value:limit(key,value)})
 playing=false;showStage(stage,true)
 for(let k of Object.keys(fields))if(k in o&&Number.isFinite(d.options[k]))o[k]=limit(k,d.options[k])
 if(stage==="world")setShadow(!!d.options.shadow);o.bronze=!!d.options.bronze;o.trace=!!d.options.trace
 if(['game','xray','dissolve'].includes(d.options.mode))selectMode(d.options.mode)
 if(d.view?.length===3&&d.view.every(Number.isFinite))eng.setView(d.view[0],clamp(d.view[1],-.8,.95),clamp(d.view[2],.55,2.2))
 log=nextLog;seek(Number.isFinite(d.tick)?d.tick:1)
 while(index<log.length&&log[index].tick===s.tick){let e=log[index++];s[e.key]=e.value}
 safe=d.safe===2?2:2.6;$('#safe').textContent=safe===2?'常用线　2.0 mm':'儿童线　2.6 mm'
 mask=fresh();if(Array.isArray(d.wing))for(let i of d.wing)if(Number.isInteger(i)&&i>=0&&i<mask.length)mask[i]=0
 measure(!d.wing?.length);o.cutAt=clamp(Number(d.options.cutAt)||0,0,s.tick)
 sync()
}
const template=fresh()
async function photo(mode=o.mode){
 frozen=true;let original=o.mode
 try{
 o.mode=mode;eng.size(3840,2160)
 let pose=eng.draw(s,o),counts=eng.counts
 let out=document.createElement('canvas');out.width=3840;out.height=2160
 let ctx=out.getContext('2d');ctx.filter='saturate(78%)';ctx.drawImage(canvas,0,0);ctx.filter='none'
 let overlay=document.createElement('canvas');overlay.width=3840;overlay.height=2160;grade(overlay,o.mode==='xray',o.stage==='lab');ctx.drawImage(overlay,0,0);ctx.fillStyle="#e6d6b4";ctx.shadowColor="#100a02";ctx.shadowBlur=8;ctx.font="32px serif";ctx.fillText("天下之至柔，驰骋天下之至坚　《道德经·四十三章》",130,2065)
 let blob=await new Promise(resolve=>out.toBlob(resolve,'image/png'));return {blob,meta:{mode,stage:o.stage,tick:s.tick,pose,counts,matrix:eng.cam.matrixWorld.toArray(),projection:eng.cam.projectionMatrix.toArray(),phase:s.phase,clock:s.clock,path:eng.actual,asset:eng.src}}
 }finally{o.mode=original;frozen=false;resize();last=0}
}
async function snapshot(){if(frozen)return;toast('正在留影');try{let p=await photo();download(p.blob,'C-02_'+o.mode+'_'+s.tick+'.png');toast('留影已成')}catch(e){toast('留影未成，请降低浏览器负载');console.error(e)}}
function setup(){
 for(let [k,[name,min,max,step,unit]] of Object.entries(fields)){
 const phys=k in s,group=['explode','l1','l2'].includes(k)?'#move':'#sphere'
 syncs.push(gauge($(group),name,min,max,step,unit,()=>phys?s[k]:o[k],v=>{
 if(phys)command(k,v);else o[k]=v
 if(group==='#sphere')selectMode('dissolve')
 refresh();dirty()},step===1?0:1))
 }
 $('#tree').textContent='左翼　左颊　左芯　右芯　右颊　右翼'
 for(let k of Object.keys(settings)){
 let soft=k==='静态'
 syncs.push(gauge($('#settings'),soft?'Still':k,0,soft?1:10,1,'',()=>settings[k],v=>{
 settings[k]=v
 if(k==='音量'){audio.gain(v/10);if(v&&!audio.ctx)hear()}
 if(k==='震动'&&v)navigator.vibrate?.(v*8)
 if(k==='闪光'){o.glow=v*.38;body.style.setProperty('--f',v/5);$('#door i').style.animationPlayState=v?'running':'paused'}
 if(k==='字号')body.style.setProperty('--s',.83+v*.034)
 if(soft)still(v)
 dirty()},0,soft?['关','开']:null))
 }
 let tSync=gauge($('#time'),'回看',0,7200,1,' 帧',()=>s.tick%7201,t=>{playing=false;seek(t)},0);syncs.push(tSync)
 for(let id of ['#open','#scroll','#bone'])click(id,()=>folio(0))
 click('#finish',finish);click('#shadow',()=>setShadow(!o.shadow))
 click('#enter',()=>{if(o.shadow)setShadow(false);command('near',1);$('#hint').textContent='拖动时辰，看斜阳移过书页';eng.setView(.08,.06,1.11);dirty()})
 click('#angle',()=>{showStage('lab');inspectTab('rig');body.classList.remove('fold');resize()})
 click('#cloud',()=>{showStage('lab');inspectTab('board');body.classList.remove('fold');resize()})
 click('#unfold',()=>showStage('lab'));click('#desk',()=>showStage('world'))
 click('#listen',hear);click('#sound',hear);click('#hide',showClean);click('#return',showClean)
 click('#next',()=>folio(leaf+1));click('#back',()=>folio(leaf-1));click('#close',()=>dlg.close())
 click('#apply',()=>{dlg.close();if(leaf===0){o.trace=true;dirty()}else{showStage('lab');inspectTab(leaf===1?'rig':'board');body.classList.remove('fold');resize()}})
 click('#snap',snapshot);click('#still',()=>still(!o.still));click('#panel',()=>{body.classList.toggle('fold');resize()})
 click('#play',()=>{if(o.still)still(false);else playing=!playing;sync()})
 click('#one',()=>{playing=false;next(false);sync()})
 click('#speed',()=>{speed=speed===1?2:speed===2?.5:1;$('#speed').textContent=speed+'×'})
 click('#trace',()=>{o.trace=!o.trace;sync()});click('#ancient',finish)
 click('#base',()=>{command('l1',14);command('l2',42);sync()})
 click('#mend',restore);click('#tear',erase)
 click('#safe',()=>{safe=safe===2?2.6:2;$('#safe').textContent=safe===2?'常用线　2.0 mm':'儿童线　2.6 mm';measure(mask.every((v,i)=>v===template[i]))})
 click('#preset',()=>save('preset'));click('#replay',()=>save('replay'));click('#read',()=>$('#file').click())
 $('#file').onchange=async e=>{try{let f=e.target.files[0];if(f.size>8e6)throw Error();loadData(JSON.parse(await f.text()))}catch{toast('请读入本案配方或回放')}e.target.value=''}
 click('#demo',async()=>{loadData(await (await fetch('examples/replay.json')).json());seek(0);playing=true;sync()})
 $('#path').value=path;$('#path').onchange=e=>{let u=new URL(location.href);u.searchParams.set('path',e.target.value);location.assign(u)}
 for(let b of all('[data-leaf]'))b.onclick=()=>folio(+b.dataset.leaf)
 for(let b of all('[data-mode]'))b.onclick=()=>selectMode(b.dataset.mode)
 for(let b of all('[data-foot]'))b.onclick=()=>{foot=b.dataset.foot;pick(foot,'data-foot');refresh()}
 for(let b of all('[data-tab]'))b.onclick=()=>inspectTab(b.dataset.tab)
 for(let b of all('[data-pose]'))b.onclick=()=>{eng.setView(...[[0,0,1],[.94,.12,.94],[.11,.91,.9]][+b.dataset.pose]);dirty()}
 let anchor
 drag($('#scan'),(u,v)=>{
 const [x,y]=[X+u*W/4,Y+(1-v)*V/4]
 let [a,b]=anchor||[x,y];let n=Math.max(1,Math.ceil(Math.hypot(x-a,y-b)))
 for(let i=1;i<=n;i++)brush(mask,a+(x-a)*i/n,b+(y-b)*i/n,2.55)
 anchor=[x,y];measure()},()=>anchor=null)
 function setTime(n){command('clock',Math.round(clamp(n,14.5,17)*60)/60);command('near',Math.max(.24,1-Math.abs(15.5-s.clock)/2));sync()}
 drag($('#rail'),x=>setTime(14.5+x*2.5))
 $('#rail').onkeydown=e=>{if(e.key.startsWith('Arrow'))setTime(s.clock+(['ArrowLeft','ArrowDown'].includes(e.key)?-1:1)/60)}
 let at=null
 canvas.onpointerdown=e=>{at=[e.clientX,e.clientY,...eng.getView()];canvas.setPointerCapture(e.pointerId);command('near',1);dirty()}
 canvas.onpointerup=canvas.onlostpointercapture=()=>{at=null}
 canvas.onpointermove=e=>{
 let b=canvas.getBoundingClientRect()
 if(at){eng.setView(at[2]+(at[0]-e.clientX)*.007,clamp(at[3]+(e.clientY-at[1])*.005,-.33,1.01),at[4]);dirty()}
 else if(!o.still&&o.stage==='world'){let n=Math.hypot((e.clientX-b.left)/b.width-(b.width>b.height?.59:.5),(e.clientY-b.top)/b.height-.5);command('near',Math.round(clamp(1.16-n*2.7,0,1)*50)/50)}
 }
 canvas.onpointerleave=()=>{if(!at&&o.stage==='world')command('near',0)}
 canvas.onwheel=e=>{e.preventDefault();let [a,b,z]=eng.getView();eng.setView(a,b,clamp(z*Math.exp(-e.deltaY*.0007),.65,2.35));dirty()}
 window.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return
 const k=e.key.toLowerCase()
 if(k==='tab'){e.preventDefault();toggle();return}
 if(dlg.open){if(k==='q'||k==='e')folio(leaf+(k==='e'?1:-1));return}
 if(k==='h')showClean()
 if(k==='b')finish()
 if(k==='v'&&o.stage==='world')setShadow(!o.shadow)
 if(k==='l')showStage(o.stage==='lab'?'world':'lab')
 if(k==='c'){captions=!captions;toast(captions?'声音字幕已开':'声音字幕已收');refresh();dirty()}
 if(k==='p'&&e.shiftKey)snapshot()
 if(k==='escape'&&clean)showClean()
 if(k==='x')selectMode(o.mode==='xray'?'game':'xray')
 if(k==='d')selectMode(o.mode==='dissolve'?'game':'dissolve')
 if(k===' '&&e.target===body){e.preventDefault();playing=!playing;sync()}
 })
 let compact=innerWidth<=820||innerWidth<=innerHeight
 window.addEventListener('resize',()=>{let z=innerWidth<=820||innerWidth<=innerHeight;if(z!==compact){body.classList.toggle('fold',z);compact=z}resize()})
 new ResizeObserver(resize).observe($('#stage'))
}
async function run(){
 const progress=n=>{$('#pct').textContent=n+'%';$('#load b').style.width=n+'%'}
 await document.fonts.load('18px brush')
 eng=await create(canvas,path,params.get('asset')==='procedural',progress)
 setup();pick(foot,'data-foot');pick(tab,'data-tab');restore()
 let k=o.mode;showStage(start,true);selectMode(k);body.classList.toggle('still',o.still)
 if(params.has('tick'))seek(Number(params.get('tick'))||0)
 if(params.get('material')==='bronze')finish()
 if(params.get('shadow')==='1'&&start==='world')setShadow(true);eng.draw(s,o);progress(100)
 window.fu={eng,photo,showStage,selectMode,folio,seek,next,snapshot,restore,erase,hear,command,loadData,inspectTab,
 state:()=>({...s}),options:()=>({...o}),status:()=>({leaf,log,playing,clean,safe,board:{count:board.count,min:board.min,weak:board.weak},audio:audio.notes}),pause(){playing=false},draw(){eng.draw(s,o);refresh()},async dispose(){cancelAnimationFrame(raf);return {...eng.dispose(),...await audio.close()}}}
 await new Promise(r=>requestAnimationFrame(r));$('#load').classList.add('off');window.ready=true;last=0;raf=requestAnimationFrame(frame)
}
run().catch(e=>{console.error(e);$('#load div').textContent='木台没能展开，请用本机服务打开。 '+e.message})
