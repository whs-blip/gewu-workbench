const score=p=>p.state==='spill'?0:Math.max(1,100-8*p.events.filter(e=>e.k==='wall').length-3*p.events.filter(e=>e.k==='edge').length)
await Actor.prepare()
const $=id=>document.getElementById(id)
await document.fonts.ready
function mount(){
const s={goal:3,drag:2.7,brake:12,release:null,shown:false,kind:'soup',late:125,grace:90,blind:true,mute:true,done:[false,false,false]}
const life=scope(),snd=new Sound(),listen=(id,fn,name='click')=>life.on($(id),name,fn)
function done(i){s.done[i]=true;document.querySelectorAll('nav b')[i].classList.add('done')}
function canvas(id,width=410){
let el=$(id),d=devicePixelRatio||1,H=width*el.clientHeight/el.clientWidth
if(el.width!==Math.round(d*el.clientWidth)||el.height!==Math.round(d*el.clientHeight)){el.width=Math.round(d*el.clientWidth);el.height=Math.round(d*el.clientHeight)}
let c=el.getContext('2d');c.setTransform(el.width/width,0,0,el.height/H,0,0);c.clearRect(0,0,width,H);return [c,width,H]}
function labA(){
const [c,W,H]=canvas('track',450),a=coast(s.drag),b=coast(s.drag,s.brake),z=s.release??1.71
const X=x=>18+414*x/4.55,base=H*.56,x0=X(z),target=X(s.goal)
$('dVal').textContent=s.drag.toFixed(1)+' s⁻¹';$('bVal').textContent=s.brake.toFixed(1)+' m/s²'
const Y1=.28*H,Y2=.465*H
let stop=a.at(-1).x+z
rect(c,2,5,W-4,H-10,5,'#fff6d870','#bb8f57')
for(let j=0;j<2;j++){
let y=j?Y2:Y1
line(c,[[16,y],[W-14,y]],'#b78d51',1.1)
text(c,j?'急停':'松手',19,y-16,16,j?red:jade)
for(let i=0;i<14;i++){let x=x0-16*i;if(x<16)break;oval(c,x,y,2.9,2.9,'#91633887')}
if(s.shown){
let data=j?b:a
for(let i=0;i<=180;i+=8)oval(c,X(z+data[i].x),y,3.4,3.4,j?red:jade)
let end=X(z+data.at(-1).x)
oval(c,end,y,7,7,j?red:jade,'#fff6be',2)
text(c,(data.at(-1).x).toFixed(2)+' m',end+(j?23:6),y-16,15,j?red:jade,end>371?'right':'left','Georgia',600)
}}
for(let i=0;i<=44;i++){let x=X(.1*i);line(c,[[x,base],[x,base-(i%5===0?9:4)]],'#865c32',1)}
line(c,[[target,30],[target,base]],red,1.5)
text(c,'上菜处',target,19,16,red,'center')
c.save();c.translate(x0,Y1)
if(s.kind==='soup'){c.scale(Math.min(s.shown?52:96,H*.38),Math.min(s.shown?52:96,H*.38));Actor.bowl(c)}
else{oval(c,0,-6,11,11,ramp(c,0,-14,0,6,'#7fbc95','#125341'));oval(c,-4,-10,2.5,2.5,'#fff2cb')}
c.restore();line(c,[[x0,Y1+4],[x0,base]],jade,1)
text(c,(s.release===null?'点选松手位置':'在 '+z.toFixed(2)+' m 松手'),x0,base+14,15,jade,'center')
const floor=H*.907
line(c,[[18,floor],[W-18,floor]],'#9c7142',1)
if(s.shown){
for(let [d,col] of [[a,jade],[b,red]])line(c,d.slice(0,144).map(({y},i)=>[18+i*414/143,floor-y*(H*.203/32)]),col,2.15)
text(c,'汤面倾角',W-19,H*.737,16,ink,'right')
text(c,'0 — 1.2 秒',W-19,H*.824,14,ink,'right')}
else text(c,'点好位置，揭开滑行距离和汤面倾角。',W/2,H*.806,17,ink,'center')
$('distance').textContent=s.shown?'松手后'+(stop>s.goal?'滑过':'还差')+Math.abs(stop-s.goal).toFixed(2)+' 米，急停滑 '+b.at(-1).x.toFixed(2)+' 米。':'先猜一猜，在哪里松手刚好到桌前？'
$('reveal').textContent=s.shown?'再猜一次':s.release===null?'先在尺上点选松手位置':'揭开两条轨迹'
$('reveal').classList.toggle('chosen',s.release!==null)
s.stop=s.shown?stop:null}
function pick(x){s.release=clamp(x,.63,2.76);s.shown=false;labA()}
listen('track',e=>{let box=$('track').getBoundingClientRect();pick(((e.clientX-box.left)*450/box.width-18)*4.55/414)},'pointerdown')
listen('track',e=>{if(['ArrowLeft','ArrowRight','Enter'].includes(e.key))pick((s.release??1.71)+(e.key==='ArrowLeft'?-.05:e.key==='ArrowRight'?.05:0))},'keydown')
listen('reveal',()=>{if(s.release!==null){s.shown=!s.shown;if(s.shown)done(0);else s.release=null;labA()}else $('track').focus()})
for(let k of ['ball','soup'])listen(k,()=>{s.kind=k;for(let i of ['ball','soup'])$(i).classList.toggle('active',k===i);labA()})
function labB(){
let [c,W,H]=canvas('axis'),X=t=>75+t*1.28,Y=.246*H,begin=X(0),end=X(s.grace),key=X(s.late)
s.accept=timely(0,s.late/1000,s.grace)
const color=s.accept?jade:red
$('gVal').textContent=s.grace+' ms';$('kVal').textContent=Number(s.late.toFixed(1))+' ms'
$('result').textContent=s.accept?'接住了，还剩 '+Number((s.grace-s.late).toFixed(1))+' 毫秒余量。':'没赶上，按键晚了 '+Number((s.late-s.grace).toFixed(1))+' 毫秒。'
$('result').style.color=color
rect(c,2,5,W-4,H-10,5,'#fff6d870','#bb8f57')
rect(c,begin,Y-16,end-begin,32,1,'#41967750')
line(c,[[21,Y],[W-25,Y]],ink,1.45)
for(let i=0;i<=240;i+=10)line(c,[[X(i),Y-4],[X(i),Y+(i%50===0?9:4)]],ink,1)
line(c,[[begin,Y-23],[begin,Y+20]],red,2)
text(c,'越界',begin-13,Y-22,17,red,'right')
text(c,'0 ms',begin-12,Y+22,15,ink,'right')
text(c,'宽容窗 '+s.grace+' ms',Math.max(148,(begin+end)/2),Y-32,16,jade,'center')
line(c,[[key,Y-19],[key,Y+27]],color,2.4)
oval(c,key,Y,6.2,6.2,color,'#fcdf9d',2)
text(c,'按键 '+Number(s.late.toFixed(1))+ ' ms',clamp(key,121,W-82),Y+38,17,color,'center')
line(c,[[14,H*.5],[W-14,H*.5]],'#bc9761',.9)
let z=H*.788
text(c,'自由回摆',23,H*.591,17);text(c,'只看汤面 · 1 秒',W-20,H*.591,15,ink,'right')
line(c,[[25,z],[W-26,z]],'#aa7855',1)
let x=17,v=0,pts=[]
for(let i=0;i<=120;i++){
pts.push([25+3*i,z-x*H*.137/17]);[x,v]=dynamics(x,v,0)}
line(c,pts,jade,2.86)
oval(c,...pts[0],4.5,4.5,red);text(c,'17°',43,H*.685,14,red)
}
for(let k of ['grace','late','drag','brake'])listen(k,()=>{s[k]=+$(k).value;if(['late','grace'].includes(k)){labB();done(1)}else labA()},'input')
listen('boundary',()=>{$('late').value=s.late=s.grace;labB();done(1)})
for(let [id,n] of [['ten',10],['eleven',11]])listen(id,()=>{
 $('grace').value=s.grace=90
 s.late=n*DT*1000;$('late').value=s.late;labB();done(1)
})
let p=make(1),run=false,answer=false,pre=0,t=0,last=0,acc=0
function reset(){p=make(1);answer=false;run=true;acc=0;pre=0;$('try').textContent='现在接碗';$('clue').textContent='看准再按，手腕会先动。'}
function end(msg){run=false;$('try').textContent='再端一次';$('clue').textContent=msg;if(s.blind&&s.mute)done(2)}
listen('blind',()=>{$('blind').setAttribute('aria-checked',s.blind=!s.blind)})
listen('mute',()=>{$('mute').setAttribute('aria-checked',s.mute=!s.mute);snd.start(s.mute?0:5)})
listen('try',()=>{if(!run)reset();else if(p.tick<132)end('还早，等肩膀开始侧压再接。');else answer=true})
function animate(now){
let dt=last?Math.min(.05,(now-last)/1000):0;last=now;t+=dt
if(run){acc+=dt*(p.tick<115?.80:.143)
while(acc>=DT&&run){acc-=DT
let n=p.events.length;step(p,0,p.tick<120||answer?1:-1)
if(!s.mute)p.events.slice(n).forEach(e=>snd.play(e.k))
if(p.state==='spill')end('汤洒了。下回看手腕，别等汤花落地。')
if(answer&&p.tick>=161)end('接住了！肩膀先压，汤面随后回稳。')}}
const [c,W,H]=canvas('mini',360)
Actor.render(c,p,t,W,H)
if(!s.blind){rect(c,13,15,132,36,6,'#411805da');text(c,'稳当 '+score(p)+' 分',79,32,18,'#fff0b9','center')}
life.frame(animate)}
function resize(){labA();labB()}
life.on(window,'resize',resize);resize();life.frame(animate)
return {getState:()=>({...s,stage:p.state,tick:p.tick}),dispose(){life.close();return snd.close()},stats:life.count}}
window.__TRAY_LAB__=mount();window.ready=true
