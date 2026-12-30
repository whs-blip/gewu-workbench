import {createStage} from '../../special/cat-express/src/stage.js'
import {quant,gate,STOP,HALF,clipX,clamp,axis,along} from '../../special/cat-express/src/score.js'
import {Mixer} from '../../special/cat-express/src/audio.js'
import {picture,vertical} from '../../special/cat-express/src/design.js'
const $=s=>document.querySelector(s),b=(id,f)=>$('#'+id).onclick=f
const snd=new Mixer(),state={dof:true,ref:true,hz:12,align:1,flip:false,ver:'',answers:{},auto:true,x:800},hits=new Set()
const progress=i=>{hits.add(i);$('#marks').innerHTML=[1,2,3,4].map(k=>'<span class="'+(hits.has(k)?'done':'')+'">●</span>').join('　')}
const [st,frame,wide,train,cat,night,twig]=await Promise.all([createStage($('#one'),1024),...['frame','wide','train','cat','night','tree'].map(picture)])
const offline=new URL(location).searchParams.has('plate')
let origin=0,prev=-1,raf,exited=false,version='',reveal=false,watch=false
const one=()=>st.draw(21,{lab:true,dof:state.dof,noRef:!state.ref})
for(let [k,title] of [['dof','移轴浅景深'],['ref','巨物参照']])b(k,e=>{
 state[k]=!state[k];e.target.classList.toggle('on',state[k]);e.target.textContent=title+'　'+(state[k]?'开':'关')
 $('#scale').textContent=!state.ref?'键帽与回形针已移开':state.dof?'焦点落在列车长身上':'近处杯沿也清晰了';progress(1);one()})
const eyes={left:$('#left canvas'),right:$('#right canvas')}
function trainFrame(canvas,t,rate,flip){
 const g=canvas.getContext('2d'),q=quant(t,rate)%2.5/2.5,[dx,dy]=along(q,flip)
 g.drawImage(night,0,-94,850,478);g.drawImage(twig,661,61,211,219)
 g.fillStyle='#e6af59';g.fillRect(0,265,850,7);g.fillRect(0,279,850,4)
 g.save();g.translate(114+dx*626,280+dy*78);if(flip)g.scale(-1,1)
 g.rotate(-Math.cos(q*Math.PI)*.058);g.drawImage(train,-173,-224,346,226);g.drawImage(cat,-77,-221+Math.sin(q*19)*4,130,131);g.restore()
}
function blind(){reveal=false;state.hz=offline||Math.random()<.5?12:60
 $('#guess').textContent='点画面盲选，再看帧率';$('#left span').textContent='甲';$('#right span').textContent='乙'}
blind()
for(let name of ['left','right'])b(name,()=>{
 reveal=true;let right=state.hz===12?60:12
 $('#left span').textContent=state.hz+' fps';$('#right span').textContent=right+' fps'
 $('#guess').textContent=((name==='left'?state.hz:right)===12?'看准了。':'你选了连续运动。')+'12 格保留手作停顿。';progress(2)})
b('again',blind)
function align(f){
 if(f===0)origin=performance.now()*.001
 state.align=f;state.flip=!axis([1,0],[2*f-1,0]);$('#align').value=100*f
 $('#error').textContent=state.flip?'第 1 帧逆冲 ←':f<1?'同向 · 仍有错位':'同向 →'
 $('#error').classList.toggle('bad',state.flip);$('#flip').classList.toggle('on',state.flip);progress(2)}
b('flip',()=>align(state.flip?1:0));$('#align').oninput=e=>align(+e.target.value/100)
const closeup=await createStage($('#end'),offline?1024:640);closeup.draw(58.5)
let start=0
function run(ver){
 state.ver=version=ver;snd.init(55);snd.play(55,ver);watch=true;prev=-1
 start=performance.now()+(snd.startAt-snd.ctx.currentTime)*1000
 $('#ms').textContent='正在放映 '+ver+'，听完请按键'
 $('#decide').disabled=false
 for(let k of ['A','B'])$('#'+k).classList.toggle('on',k===ver)
}
b('A',()=>run('A'));b('B',()=>run('B'))
b('decide',()=>{
 if(!version)return
 const diff=Math.round((performance.now()-start)-(STOP-55)*1000)
 state.answers[version]=diff
 $('#decide').disabled=true;$('#ms').textContent=Object.entries(state.answers).map(([k,v])=>k+' '+(v>0?'+':'')+v+' ms').join('　')+' · '+(version==='A'?'声先停 1 秒':'声留 1.5 秒')
 if('A' in state.answers&&'B' in state.answers)progress(3)})
const cropScene=document.createElement('canvas');cropScene.width=960;cropScene.height=540
let down=false
const view=$('#view'),left=$('#leftScene')
function track(x,auto=false){
 state.auto=auto;state.x=clipX(x)
 $('#auto').classList.toggle('on',auto);$('#middle').classList.toggle('on',!auto&&x===800)
 progress(4)}
b('middle',()=>track(800));b('auto',()=>track(800,true))
function move(e){let r=view.getBoundingClientRect();track(1600*(e.clientX-r.left)/r.width)}
view.onpointerdown=e=>{view.setPointerCapture(e.pointerId);down=true;move(e)}
view.onpointermove=e=>{if(down)move(e)};view.onpointerup=view.onpointercancel=()=>down=false
function crop(t){
 let g=left.getContext('2d'),x=1070+129*Math.sin(t*.6)
 g.drawImage(night,0,0,960,540);g.drawImage(twig,106,99,280,340)
 g.drawImage(train,x*.6-165,164,330,216);g.drawImage(cat,x*.6-78,155,130,131)
 cropScene.getContext('2d').drawImage(left,0,0)
 g.drawImage(frame,0,0,960,540)
 if(state.auto)state.x=x+49
 let ok=Math.abs(x-state.x)+93<=HALF
 $('#box').style.left=state.x/16+'%';$('#safe').textContent=ok?'双耳留在框里':'橘猫被切掉了';$('#safe').classList.toggle('bad',!ok)
 vertical($('#tall'),state.auto?cropScene:left,state.x,state.auto?frame:null)
}
function tick(now){
 const t=offline?1.16:now*.001
 trainFrame(eyes.left,t-origin,state.hz,false)
 trainFrame(eyes.right,t-origin,state.hz===12?60:12,state.flip)
 if(state.align>0&&state.align<1)eyes.right.style.transform='translateX('+((1-state.align)*-12)+'%)';else eyes.right.style.transform=''
 crop(t)
 if(watch){
 let n=snd.clock()
 if(n>=STOP&&prev>=STOP)watch=false
 else if(n-prev>=1/24){closeup.draw(Math.min(n,STOP));prev=n}}
 if(!offline&&!exited)raf=requestAnimationFrame(tick)}
one();tick(performance.now())
function destroy(){if(exited)return;exited=true;cancelAnimationFrame(raf);st.dispose();closeup.dispose();snd.destroy()}
window.addEventListener('pagehide',e=>{if(!e.persisted)destroy()})
window.__LAB__={state,align,track,destroy,get hits(){return [...hits]}}
await document.fonts.ready;window.ready=true
