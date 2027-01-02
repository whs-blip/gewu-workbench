import {clamp,focus,localStep,energy,impact,timeScale,seed,wake,DEG} from '../../special/still-lantern/runtime/field.mjs'
const $=id=>document.getElementById(id),pi=Math.PI
const ink='#142e31',teal='#087f76',orange='#d65225',soft='#9eb6b5',grey='#486863'
document.body.classList.toggle('plate',new URLSearchParams(location.search).has('plate'))
const rand=seed(37),surface={}
const lamp={x:.15,y:.62,z:0},beam={c:lamp,d:{x:1,y:0,z:0},lit:true,radius:-1},aim={x:.74,y:.38}
const snow=Array.from({length:400},()=>({x:rand(),y:rand(),size:1.32+rand()*1.53}))
let drag=false,origin=false,trial=2.7,diff=true,selected=2
const cells=[.14,.205,.285,.34,.42,.5,.58,.645,.73,.8,.88]
const base=Array.from({length:77},(_,i)=>[.13+(i%7)*.147+.02*rand(),cells[Math.floor(i/7)]+.03*rand()])
function drift(state,t){
 const result=state.map(a=>[...a])
 for(let j=0;j<25;j++)for(const p of result){
  const [vx,vz]=wake((p[1]-.5)*3.3,p[0]*4.72,t+j*.01)
  p[0]+=vz*.01/4.72;p[1]+=vx*.01/3.3
 }
 return result
}
const versions=[base]
for(let i=0;i<2;i++)versions.push(drift(versions[i],i*.25))
const pen=(g,p,q,color,w=1,dash=[])=>{
 g.beginPath();g.setLineDash(dash);g.strokeStyle=color;g.lineWidth=w;g.moveTo(...p);g.lineTo(...q);g.stroke();g.setLineDash([])
}
const circle=(g,x,y,r,color)=>{g.beginPath();g.arc(x,y,r,0,2*pi);g.fillStyle=color;g.fill()}
const text=(g,x,y,v,color=ink,size=12,align='left')=>{
 g.font='500 '+size+'px "Noto Sans CJK SC",sans-serif';g.textAlign=align;g.textBaseline='middle';g.fillStyle=color;g.fillText(v,x,y)
}
function blank({g,w,h},grid=true){
 g.clearRect(0,0,w,h)
 if(grid)for(let i=6;i<w;i+=18)for(let j=6;j<h;j+=18)circle(g,i,j,.68,'#cbd9d6')
}
let map
function recompute(){
 const {w,h}=surface.field,alpha=Math.atan2((aim.y-lamp.y)*h,(aim.x-lamp.x)*w)
 Object.assign(beam,focus(+$('spread').value))
 beam.c={x:lamp.x*w,y:lamp.y*h,z:0};beam.d.x=Math.cos(alpha);beam.d.y=Math.sin(alpha);beam.range*=w/31
 map=document.createElement('canvas')
 map.width=Math.ceil(w/3);map.height=Math.ceil(h/3)
 const ctx=map.getContext('2d'),data=ctx.createImageData(map.width,map.height)
 for(let i=0;i<map.width;i++)for(let j=0;j<map.height;j++){
  const t=timeScale(3*i,3*j,0,beam)
  data.data.set([252,215-40*t,124-50*t,151*Math.pow(t,.57)],4*(j*map.width+i))
 }
 ctx.putImageData(data,0,0);balance()
}
function particles(dt){
 const {w,h,g}=surface.field
 blank(surface.field);g.drawImage(map,0,0,w,h)
 let count=0
 for(const p of snow){
  let x=p.x*w,y=p.y*h
  const s=timeScale(x,y,0,beam),d=localStep(dt,s,beam.rate)
  if(s>0)count++
  p.x=(p.x+d*(.071+.058*Math.sin(p.y*8)))%1
  p.y=(p.y+d*(.16+.094*Math.cos(p.x*14)))%1
  if(s>.02)pen(g,[x-4*s,y-9*s],[x,y],'#e168278c',1.2)
  circle(g,x,y,p.size*(.76+.32*s),s>.01?'rgb(202,'+Math.round(119-66*s)+',29)':'#708d91')
 }
 const {x,y}=beam.c
 g.save();g.translate(x,y);g.rotate(Math.atan2(beam.d.y,beam.d.x))
 if(beam.lit){
  for(const sign of [-1,1]){
   const a=sign*beam.angle*DEG
   pen(g,[0,0],[beam.range*Math.cos(a),beam.range*Math.sin(a)],'#c7512eaa',1,[4,4])
  }
  pen(g,[0,0],[beam.range*.79,0],'#ad471985',1,[2,6])
 }
 g.fillStyle=ink;g.fillRect(-35,-6,33,12);g.fillRect(-12,-10,15,20)
 circle(g,0,0,7,'white');circle(g,0,0,5,beam.lit?orange:soft);g.restore()
 $('counter').textContent=count+' / 400　局部解冻'
}
function balance(){
 const {w,h,g}=surface.balance;blank(surface.balance,false)
 const k=beam.angle,a=energy(k),rate=focus(k).rate
 $('speed').textContent=rate.toFixed(2)+'×'
 $('value').textContent=k+'°　·　'+a.intensity.toFixed(2)+' cd'
 const y=h*.52,cx=w*.5,arm=w*.22,r=Math.min(h*.15,w*.062)
 const weights=[a.intensity,a.omega],colors=[orange,teal]
 pen(g,[cx-arm,y],[cx+arm,y],ink,2)
 for(let j=0;j<2;j++){
  const x=cx+arm*(2*j-1),color=colors[j],top=y+r
  const rad=r*(j?.35+Math.sqrt(a.omega)*.62:.35+Math.sqrt(a.intensity)*.09)
  g.fillStyle=j?'#d7eae7':'#fce1cc'
  g.beginPath();g.arc(x,y-r*.34,rad,0,pi*2);g.fill();g.strokeStyle=color;g.lineWidth=1.5;g.stroke()
  circle(g,x,y-r*.34,3.7,color)
  pen(g,[x-r*1.36,top],[x+r*1.36,top],ink,2)
  for(let s of [-1,1])pen(g,[x+s*r*1.36,top],[x,y],grey,1)
  text(g,x,h*.096,j?'有效立体角 Ω':'轴向光强 I',grey,12,'center')
  text(g,x,h*.89,weights[j].toFixed(3)+(j?' sr':' cd'),color,w<410?13:16,'center')
 }
 g.beginPath();g.moveTo(cx,y);g.lineTo(cx-15,y+r+9);g.lineTo(cx+15,y+r+9);g.closePath();g.fillStyle=ink;g.fill()
 circle(g,cx,y,5,ink);circle(g,cx,y,2.3,'white')
 text(g,cx,h*.28,'I × Ω = 1 lm',ink,w<410?11:14,'center')
}
function timeline(){
 const {w,h,g}=surface.impact;blank(surface.impact,false)
 const start=w*.174,span=w*.295,end=start+2.5*span,contact=.91*span+start
 const t=clamp(trial/2)
 for(const j of [0,1]){
  const y=(.262+j*.461)*h,color=j?teal:orange
  const {path,h:step}=impact(.25,j)
  const r=Math.min(8,h*.057)
  text(g,0,y,step.toFixed(2)+' s',color,w<380?11:13)
  pen(g,[start,y],[end,y],'#b8c9c6',1,[3,3])
  g.fillStyle='#ced9d6';g.fillRect(contact+r,y-r*2.68,.17*span,5.36*r)
  for(let x=contact+r+1;x<contact+r+.16*span;x+=5)pen(g,[x,y-r*2.4],[x+5,y+r*2.4],'#a6b9b7')
  const k=Math.min(path.length-2,Math.floor(t*(path.length-1))),f=t*(path.length-1)-k
  const x=start+span*(path[k]*(1-f)+path[k+1]*f)
  for(let i=0;i<path.length;i++){
   circle(g,start+span*path[i],y,2.95,i<=k?color:soft)
   if(i&&i<=k)pen(g,[start+span*path[i-1],y],[start+span*path[i],y],color,1.35)
  }
  pen(g,[start+span*path[k],y],[x,y],color,1.5)
  if(!j&&t>.39){
   for(let i=0;i<12;i++){
    const a=i*pi/6,l=(i%3===0?3.05:1.92)*r
    pen(g,[contact+r*1.7+Math.cos(a)*r,y+Math.sin(a)*r],[contact+r*1.7+Math.cos(a)*l,y+Math.sin(a)*l],orange,1.4)
   }
  }
  circle(g,x,y,r+1,'white');circle(g,x,y,r,color)
  if(j&&t>.42)text(g,start+span*1.5,y,'←　速度反向',teal,12)
 }
 pen(g,[0,h*.493],[w,h*.493],'#d6e1df')
}
function history(){
 const {g,w,h}=surface.history;blank(surface.history,false)
 const gap=7,W=(w-2*gap)/3
 for(let i=0;i<3;i++){
  const x=i*(gap+W),H=h-31
  g.save();g.translate(x,0)
  g.fillStyle=selected===i?'#e0f1ec':'#ebefee';g.fillRect(0,0,W,h)
  g.strokeStyle=selected===i?teal:'#d7e3df';g.lineWidth=selected===i?1.5:1;g.strokeRect(1,1,W-2,h-2)
  text(g,10,16,'V'+(i+1)+'   '+(.25*i).toFixed(2)+' s',selected===i?teal:grey,11)
  g.beginPath();g.rect(2,26,W-4,H);g.clip()
  circle(g,.094*W,27+H*.5,W*.044,ink)
  for(let j=0;j<versions[i].length;j++){
   const [u,v]=versions[i][j],px=u*W,py=v*H+26
   if(i>0&&diff){
    const [x0,y0]=versions[i-1][j]
    pen(g,[x0*W,y0*H+26],[px,py],'#0d93878a',1.35)
   }
   circle(g,px,py,1.95,i===selected?teal:'#587272')
  }
  g.restore()
 }
 document.querySelectorAll('#choices button').forEach((el,i)=>el.setAttribute('aria-pressed',i===selected))
 $('stamp').textContent='当前 V'+(selected+1)+'　'+(selected*.25).toFixed(2)+' s'
 $('step').textContent=selected===2?'回到 V1':'推进一步 →'
}
function resetSize(){
 for(const id of ['field','balance','impact','history']){
  const c=$(id),g=c.getContext('2d',{willReadFrequently:true}),{width:w,height:h}=c.getBoundingClientRect()
  c.width=Math.round(w*devicePixelRatio);c.height=Math.round(h*devicePixelRatio)
  g.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);surface[id]={g,w,h}
 }
 recompute();history();timeline();particles(0)
}
function move(e){
 if(!drag)return
 const {w,h}=surface.field,p=origin?lamp:aim
 p.x=clamp(e.offsetX/w,.01,.99);p.y=clamp(e.offsetY/h,.01,.99)
 recompute()
}
$('field').onpointerdown=e=>{
 drag=true;origin=Math.hypot(e.offsetX-beam.c.x,e.offsetY-beam.c.y)<34
 $('field').setPointerCapture(e.pointerId);move(e)
}
$('field').onpointerup=$('field').onpointercancel=()=>drag=false
$('field').onpointermove=move
$('freeze').onclick=()=>{beam.lit=!beam.lit;$('freeze').textContent=beam.lit?'熄灯':'点灯';recompute()}
$('spread').oninput=recompute
$('repeat').onclick=()=>{trial=0}
$('diff').onclick=()=>{diff=!diff;$('diff').setAttribute('aria-pressed',diff);$('diff').textContent=diff?'隐藏差分':'显示差分';history()}
function restore(i){selected=i;history()}
$('history').onclick=e=>restore(clamp(Math.floor(e.offsetX*3/surface.history.w),0,2))
document.querySelectorAll('#choices button').forEach((b,i)=>b.onclick=()=>restore(i))
$('step').onclick=()=>{
 if(selected===2)return restore(0)
 const next=drift(versions[selected],selected*.25)
 const err=Math.max(...next.map(([x,y],i)=>Math.hypot(x-versions[selected+1][i][0],y-versions[selected+1][i][1])))
 versions[selected+1]=next;restore(selected+1)
 $('stamp').textContent='复算误差 '+err.toFixed(5)
}
let prev=0
function frame(t){
 if(t-prev<30){requestAnimationFrame(frame);return}
 const dt=clamp((t-prev)/1000,0,.05);prev=t
 particles(dt)
 if(trial<2.1){trial+=dt;timeline()}
 requestAnimationFrame(frame)
}
resetSize();addEventListener('resize',resetSize);requestAnimationFrame(frame)
