import {createStage} from './stage.js'
import {acts,KEY,HALF,clamp,clipX,ease} from './score.js'
import {Mixer,tracks,caption} from './audio.js'
import {book,picture,vertical,time} from './design.js'
const $=s=>document.querySelector(s),B=$('#box'),el=$('#screen'),Q=$('dialog'),panel=$('#panel'),control=(id,f)=>bind($('#'+id),'click',f)
let owner,stage,snd,rim,raf=0,tm=0,drag=null,st,first,dirty,motion,panelId,playing,o,t,cc,focus,cut,cx,until,hideNote,listeners=0
function bind(target,event,f){target.addEventListener(event,f,{signal:owner.signal});listeners++}
function say(line){let n=$('#note');n.textContent=line;n.hidden=false;clearTimeout(hideNote);hideNote=setTimeout(()=>n.hidden=true,2900)}
function update(){
 dirty=true
 const labels={play:playing?'Ⅱ 暂停 T':first||t===60?'▷ 看一遍 60s':'▷ 继续 T',fps:o.hz===12?'12 fps 定格':'60 fps 连续',compare:o.match?'转场 B · 依形':'转场 A · 硬切'}
 for(let k in labels)$('#'+k).textContent=labels[k]
 for(let [k,v] of Object.entries({macro:o.macro,cc,format:cut,explode:o.open,sound:panelId==='sound',tour:panelId==='tour',fps:o.hz===60}))$('#'+k).classList.toggle('on',!!v)
 $('#cut').hidden=!cut
}
function pause(){playing=false;snd.stop();until=60;update()}
function go(n,live=playing){t=clamp(n,0,60);first=false;if(live){delete o.keyrot;playing=true;snd.play(t)}else pause();update()}
function toggle(){if(playing)pause();else go(first||t>=60?0:t,true)}
function paint(){
 st=stage.draw(t,{...o,bare:cut})
 $('#tc').textContent=time(t)+' '+String(Math.floor((t%1)*o.hz)).padStart(2,'0')
 $('#scrub').value=t;$('#scrub').style.setProperty('--pos',t/60*100+'%')
 $('#sub').textContent=caption(t);$('#sub').hidden=!cc||!caption(t)
 if(cut){if(focus)cx=st.focus
 $('#mat').style.left=cx/16+'%';$('#portrait').style.right=cx>932?'auto':'6%';$('#portrait').style.left=cx>932?'6%':'auto'
 vertical($('#portrait canvas'),stage.canvas,cx,rim)
 $('#follow').textContent=focus?'自动追焦':Math.abs(cx-st.eye[0])>HALF-48?'戏眼将出框 · 归位':'跟随列车长'}
 dirty=false
}
function tick(now){
 if(playing){t=Math.min(until,snd.clock());dirty=true;if(t>=until)pause()}
 if(motion){let a=clamp((now-motion.at)/760);o.ex=motion.from+(motion.to-motion.from)*ease(a);dirty=true;if(a===1)motion=null}
 if(dirty)paint()
 raf=requestAnimationFrame(tick)
}
function panels(id){
 panelId=panelId===id?'':id;panel.hidden=!panelId
 if(panelId==='sound')panel.innerHTML='<b>拟音谱　·　点播放试听</b>'+tracks.map((n,i)=>'<div><span>0'+(i+1)+'　'+n+'</span><button data-mute="'+i+'" class="'+(snd.mute[i]?'on':'')+'">静音</button><button data-solo="'+i+'" class="'+(snd.solo===i?'on':'')+'">独奏</button></div>').join('')
 if(panelId==='tour')panel.innerHTML=acts.map(([v,b,n],i)=>'<button data-go="'+v+'">'+time(v)+'　'+n+'</button>').join('')+'<button data-go="0">从头放映</button>'
 if(panelId==='x')panel.innerHTML='<b>32°　织锦外框 ／ 茶杯 ／ 电车 ／ 纸景　</b>'+['塑料退化','逆向跳轴','框边蠕动','全部修复'].map((v,i)=>'<button data-fault="'+['plastic','reverse','crawl','fix'][i]+'">'+v+'</button>').join('')
 update()
}
function restore(){Object.assign(o,{plastic:false,crawl:false,reverse:false});panel.querySelectorAll('button').forEach(b=>b.classList.remove('on'));dirty=true}
function explode(){
 if(cut)cut=false
 if(!o.open){pause();if(t<17||t>29)go(21);first=false;o.open=true;o.macro=false;panelId='';panels('x')}
 else{o.open=false;restore();panels('')}
 motion={from:o.ex,to:o.open?1:0,at:performance.now()};update()
}
function normal(){o.open=false;motion=null;o.ex=0;restore();panels('')}
function compare(){normal();cut=false;o.match=!o.match;go(10,true);until=14.8;say(o.match?'B　沿金弧靠近，下一镜让拱顶接住它。':'A　不推近，直接切。留意眼睛要跳多远。')}
function folio(){if(Q.open)Q.close();else{pause();Q.showModal()}}
function step(dir){go((Math.round(t*o.hz)+dir)/o.hz,false)}
function point(e){let r=B.getBoundingClientRect();return [(e.clientX-r.left)*1600/r.width,(e.clientY-r.top)*900/r.height]}
function down(e){
 if(e.target.closest('button'))return
 const [x,y]=point(e),a=Math.atan2(y-KEY[1],x-KEY[0])
 let type=cut?'cut':!o.open&&Math.hypot(x-KEY[0],y-KEY[1])<123?'wind':'tap'
 drag={x,y,a,type,spin:o.keyrot??st.roll};B.setPointerCapture(e.pointerId)
 if(type==='wind'){first=false;pause()};if(type==='cut'){focus=false;cx=clipX(x);dirty=true}}
function move(e){
 const [x,y]=point(e)
 if(drag?.type==='cut'){cx=clipX(x);dirty=true;return}
 if(drag?.type==='wind'){
 const a=Math.atan2(y-KEY[1],x-KEY[0]),d=Math.atan2(Math.sin(a-drag.a),Math.cos(a-drag.a))
 drag.a=a;drag.spin+=d;o.keyrot=drag.spin;go(t+d*10/(Math.PI*2),false);return}
 B.style.cursor=!cut&&Math.hypot(x-KEY[0],y-KEY[1])<120?'grab':'default'
 if(!o.open&&!cut&&t<58.5){o.px=x/800-1;o.py=1-y/450;dirty=true}}
function up(e){
 let [x,y]=point(e)
 if(drag?.type==='tap'&&!o.open){
 for(const [k,v] of Object.entries({cup:'茶杯湖　·　青花釉边虚焦，帆船留在杯口以内。',cat:'列车长　·　四套毛毡姿态，帽沿的毛刺接住逆光。',ball:'玻璃弹珠　·　爪尖一拨，彩纹跟着滚动。',gear:'断桥　·　让齿轮相向咬合，桥面随轴抬升。',train:'夜班车　·　车轮单独换格，两盏钨丝灯照向前方。'})){
 let hit=st.regions[k];if(hit&&Math.abs(x-hit[0])<hit[2]&&Math.abs(y-hit[1])<hit[3]){say(v);break}}
 if(st.a===2&&x>880&&x<1280&&y>530&&y<774)say('断桥　·　齿轮错开半齿，等弹珠掉下才转。')}
 drag=null}
export async function mount(){
 if(owner)await destroy()
 owner=new AbortController();snd=new Mixer();o={match:true,hz:12,macro:false,open:false,ex:0,px:0,py:0};first=true;t=21;playing=cut=cc=false;focus=true;until=60;motion=null;panelId=''
 const canvas=document.createElement('canvas')
 const width=Math.max(640,Math.min(1920,Math.round(B.clientWidth*devicePixelRatio/16)*16))
 ;[stage,rim]=await Promise.all([createStage(canvas,width),picture('frame')])
 el.replaceChildren(canvas);$('#folio').innerHTML=book();panel.hidden=true;$('#note').hidden=true;$('#room').classList.remove('clean')
 const events={play:toggle,macro:()=>{o.macro=!o.macro;update()},prev:()=>step(-1),next:()=>step(1),compare,explode,fps:()=>{o.hz=o.hz===12?60:12;update()},format:()=>{normal();cut=!cut;focus=true;update()},follow:()=>{focus=true;dirty=true},pure:()=>$('#room').classList.toggle('clean'),cc:()=>{cc=!cc;update()},tour:()=>panels('tour'),sound:()=>panels('sound'),book:folio,close:folio}
 for(let k in events)control(k,()=>{if(k==='play')delete o.keyrot;events[k]()})
 bind($('#scrub'),'input',e=>{delete o.keyrot;go(+e.target.value,false)})
 bind(panel,'click',e=>{
 let d=e.target.dataset
 if(d.mute){snd.mute[d.mute]=!snd.mute[d.mute];snd.update();panelId='';panels('sound')}
 if(d.solo){snd.solo=snd.solo===+d.solo?-1:+d.solo;snd.update();panelId='';panels('sound')}
 if(d.go){normal();go(+d.go,true)}
 if(d.fault){if(d.fault==='fix')restore();else{o[d.fault]=!o[d.fault];e.target.classList.toggle('on',o[d.fault]);if(o.crawl&&!playing)go(t,true);dirty=true}}})
 bind($('#folio'),'click',e=>{let b=e.target.closest('[data-shot]');if(b){Q.close();normal();cut=false;go(+b.dataset.shot,false)}})
 bind(B,'pointerdown',down);bind(B,'pointermove',move);bind(B,'pointerup',up);bind(B,'pointercancel',()=>drag=null)
 bind(B,'pointerleave',()=>{o.px=o.py=0;dirty=true})
 bind(window,'keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey)return
 if(e.key==='Tab'){e.preventDefault();if(!e.repeat)folio();return}
 if(Q.open)return
 if(e.key==='Escape'){normal();cut=false;$('#room').classList.remove('clean');update();return}
 let id=({t:'play',' ':'play',v:'macro',x:'explode',c:'cc',h:'pure',arrowright:'next',arrowleft:'prev'})[e.key.toLowerCase()]
 if(id){e.preventDefault();if(!e.repeat||id==='prev'||id==='next')$('#'+id).click()}})
 bind(document,'visibilitychange',()=>{if(document.hidden&&playing)pause()})
 update();paint();raf=requestAnimationFrame(tick)
}
export async function destroy(){
 if(!owner)return
 owner.abort();owner=null;listeners=0;clearTimeout(hideNote);cancelAnimationFrame(raf);raf=0;drag=null;Q.close();playing=false;stage.dispose();stage=null;el.replaceChildren();await snd.destroy()
}
window.__CAT__={mount,destroy,setTime:v=>{go(v,false);paint()},get state(){return {t,cut,focus,cx,cc,playing,...o,eye:st.eye,angle:st.angle,gpu:stage?.gpu,calls:st.calls,tracks:snd.nodes.length,contexts:+!!stage,loops:+!!raf,listeners}}}
await mount();window.ready=true
