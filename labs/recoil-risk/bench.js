import * as T from 'three'
import {loadParts,environment} from '../../special/tide-station/src/assets.js'
import {surface,face,daylight,light,velvet,drawText as type,shade,grain} from '../../special/tide-station/src/studio.js'
import {response,forecast,ladder,randomSource,startup} from './sim.js'
const amber='#ffc571',paper='#eee0c2',cyan='#7dffdf',verm='#ff7658',dim='#8ba8a6',fine='#637e76'
const $=x=>document.getElementById(x)
function rule(c,x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
function plate(c,x,y,w,h,label,accent=false,sz=39){
 const g=c.createLinearGradient(0,y,0,y+h)
 for(let [v,a,b] of [[0,'#a5703f','#0b120f'],[.058,'#f4dc9c','#93784e'],[.14,'#deaf68','#374745'],[.72,'#ca974f','#203433'],[.91,'#b48a4a','#192c2b'],[1,'#704323','#0b161d']])g.addColorStop(v,accent?a:b)
 c.save();c.lineWidth=2;c.strokeStyle=accent?'#ffdfa2':'#8f794c';c.fillStyle=g;c.beginPath();c.roundRect(x,y,w,h,9);c.fill();c.stroke()
 type(c,label,x+w/2,y+h*.49,sz,accent?'#1c1b14':paper,'center')
 c.restore()
}
function paintedMetal(c,w,h){
 c.fillStyle='#142a2c';c.fillRect(0,0,w,h)
 shade(c,w*.26,0,w*.75,h,.29,'63,116,103')
 shade(c,w*.62,h,w*.62,h*.94,.5,'5,14,18')
 grain(c,w,h,12)
 c.strokeStyle='#977e50';c.lineWidth=2;c.strokeRect(6,6,w-12,h-12)
}
export function chart(c,a,z,lower=false){
 const w=1360,h=540
 paintedMetal(c,w,h)
 const scores=forecast(a),seq=lower?scores.values:response(z),max=Math.max(...seq)
 const mark=seq.indexOf(max),limit=lower?Math.max(200,Math.ceil(max/400)*400):Math.max(1.5,Math.ceil(max*2)/2)
 const col=lower?amber:cyan,ref=lower?a.pending:1
 type(c,lower?'贰   存分与再搏':'壹   准星回弹',54,67,50,paper)
 type(c,lower? (mark?'再搏 '+mark+' 击':'此刻就存')+'   ·   期望 '+max+' 分' : '120 Hz   ·   过冲 '+Math.max(0,100*(max-1)).toFixed(1)+'%',1300,68,38,col,'right')
 const x0=171,y0=410,width=1033,height=236
 const X=i=>x0+i/(seq.length-1)*width,Y=v=>y0-v/limit*height
 const g=c.createRadialGradient(659,276,0,658,276,711)
 g.addColorStop(0,'#103232');g.addColorStop(1,'#061316')
 c.fillStyle=g;c.beginPath();c.roundRect(44,126,1270,374,37);c.fill()
 c.lineWidth=6;c.strokeStyle='#050e10';c.stroke();c.strokeStyle='#75674b';c.lineWidth=2;c.stroke()
 c.strokeStyle='#99caba28';c.beginPath();c.moveTo(60,157);c.quadraticCurveTo(91,139,145,140);c.lineTo(1265,140);c.stroke()
 for(let i=0;i<=32;i++)rule(c,x0+i*width/32,y0-height,i%4?1:2,height,i%4?'#87b7ad24':'#7ccbb24c')
 for(let i=0;i<=12;i++)rule(c,x0,y0-i*height/12,width,i%3?1:2,i%3?'#87b7ad24':'#7ccbb24c')
 for(let i=0;i<=4;i++){
    let v=i*limit/4
    type(c,lower?v:+v.toFixed(2),149,Y(v),30,'#a5bdb5','right','monospace',500)
    type(c,lower?'+'+i*4:(i*.3).toFixed(1),x0+width*i/4,y0+42,32,'#bed0be','center','monospace',500)
 }
 type(c,lower?'分':'位移',99,456,30,dim,'center')
 type(c,lower?'击':'秒',1274,456,29,dim,'center')
 c.save();c.setLineDash([14,9]);c.strokeStyle=verm;c.lineWidth=3;c.beginPath();c.moveTo(x0,Y(ref));c.lineTo(x0+width,Y(ref));c.stroke();c.restore()
 let f=c.createLinearGradient(0,y0-height,0,y0)
 f.addColorStop(0,col+'24');f.addColorStop(1,col+'00')
 c.beginPath()
 for(let i=0;i<seq.length;i++)c.lineTo(X(i),Y(seq[i]))
 c.lineJoin='round';c.lineWidth=6;c.strokeStyle=col;c.shadowColor=col;c.shadowBlur=18;c.stroke();c.shadowBlur=0
 c.lineTo(x0+width,y0);c.lineTo(x0,y0);c.closePath();c.fillStyle=f;c.fill()
 if(lower)for(let i=0;i<seq.length;i++){
   c.fillStyle='#071d1e';c.beginPath();c.arc(X(i),Y(seq[i]),7,0,7);c.fill();c.strokeStyle=col;c.lineWidth=3;c.stroke()
 }
 let m=X(mark),n=Y(max);shade(c,m,n,48,48,.73,lower?'255,150,30':'39,255,214')
 c.fillStyle='#ffffdc';c.beginPath();c.arc(m,n,9,0,7);c.fill()
 c.strokeStyle=col;c.lineWidth=2;c.beginPath();c.arc(m,n,17,0,7);c.stroke()
 type(c,lower?'此刻存 '+a.pending+' 分':'回中线',x0+width-8,Y(ref)+(Y(ref)<205?34:-29),30,verm,'right')
 for(let i=0;i<87;i++)rule(c,68,144+i*3.92,1219,1,'#14231e4a')
}
export async function buildBench(){
 const el=document.createElement('canvas');el.id='machine';el.setAttribute('aria-label','壹号闸实验槽与双示波器')
 const renderer=new T.WebGLRenderer({canvas:el,alpha:false,antialias:true,preserveDrawingBuffer:true})
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05
 const kit=await loadParts(false,()=>{}),env=environment(renderer,T)
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-8,8,4.5,-4.5,.1,50)
 scene.environment=env.texture;scene.environmentIntensity=.59
 scene.background=new T.Color(0x071212);cam.position.z=19
 const {create}=kit,targets=[],input=[]
 function insert(x,y,s,name='stud',z=.155){
   const obj=create(name,scene,x/200-8,4.5-y/200,z)
   obj.scale.setScalar(s);return obj
 }
 const canvasFace=(w,h,x,y,z,f,l=true,alpha=false)=>{
    const {c,map}=surface(w,h,f),mesh=face(scene,w/200,h/200,x/200-8,4.5-y/200,z,map,l,alpha)
    return {c,map,mesh}
 }
 const cabinet=(x,y,w,h,z=0)=>{
   const obj=insert(x,y,1,'cabinet',z);obj.scale.set(w/1412,h/620,1)
   return obj
 }
 canvasFace(3400,1900,1600,900,-.48,(c,w,h)=>{
   velvet(c,w,h);shade(c,1700,990,2390,1411,.73,'0,8,8')
   c.lineWidth=2;c.strokeStyle='#ac8545';c.strokeRect(158,97,3084,1706)
   c.lineWidth=1;c.strokeRect(170,109,3060,1682)
 },false)
 const header=canvasFace(3000,158,1600,136,.01,(c,w,h)=>{
   rule(c,11,23,111,111,'#a44429');c.lineWidth=3;c.strokeStyle='#f0c283';c.strokeRect(19,31,95,95)
   for(let i=0;i<4;i++)type(c,'格物工坊'[i],i%2?89:45,i<2?55:98,41,'#ffe7b5','center')
   type(c,'倍率与回弹临界台',173,74,77,paper)
   type(c,'子 夜 水 闸    /    壹 号 闸 实 验 槽',898,84,37,amber)
   type(c,'开局对照',1690,81,40,paper)
   for(let [x,w,t,id] of [[1900,205,'0 秒撞闸','bad'],[2125,205,'6 秒缓冲','safe'],[2350,209,'双轨对比','pair'],[2590,390,'进入子夜水闸   ↗','go']]){
     plate(c,x,30,w,99,t,id==='go',38)
     targets.push([x+100,89,w,99,id])
   }
 },true,true)
 cabinet(850,412,1490,340)
 const control=canvasFace(1410,284,850,412,.144,null)
 const knobs=[0,1].map(i=>insert(302+i*705,419,1.17,'dial',.163))
 const lock=insert(850,921,1.07,'canal',.051)
 const gate=insert(850,934,1,'door',.217)
 const ins=insert(850,665,.89,'clasp',.964)
 const heart=insert(850,967,1.72,'heart',1.37)
 const rotors=[insert(850,965,1.57,'gyro',1.27),insert(850,965,1.21,'gyro',1.32)]
 const lens=canvasFace(410,410,850,970,1.906,(c,w,h)=>{
   shade(c,205,205,136,136,.228,'255,129,12');shade(c,205,205,81,81,.345,'255,194,97')
   for(let i=0;i<4;i++){
     c.save();c.translate(205,205);c.rotate(i*Math.PI/2)
     rule(c,-3,76,6,32,'#fefde0');c.restore()
   }
 },true,true)
 const pool=canvasFace(1390,259,850,1176,1.006,(c,w,h)=>{
   let r=randomSource(693),gr=c.createLinearGradient(0,0,0,h)
   gr.addColorStop(0,'#06616a00');gr.addColorStop(.24,'#0e7b7d75');gr.addColorStop(.98,'#04282bc8')
   c.fillStyle=gr;c.fillRect(0,0,w,h)
   for(let i=0;i<2460;i++){
      let x=r()*w,y=r()*h
      let f=Math.sin(4*x+5*y)*.01+.18
      c.fillStyle='rgba('+(Math.abs(x-696)<96*r()?'255,198,75':'80,238,224')+','+f*r()*2.32+')';c.fillRect(x,y,r()*45+3,1+r()*3)
   }
   for(let i=0;i<14;i++){
     c.strokeStyle='rgba(87,234,212,'+r()*.45+')';c.lineWidth=2.5
     c.beginPath();c.ellipse(690,109,78+i*22,7+i*5,0,0,7);c.stroke()
   }
 },true,true)
 const readout=canvasFace(1260,102,850,1283,1.305,null)
 const compare=canvasFace(1290,460,850,956,2.01,null)
 cabinet(850,1450,1486,166,-.036)
 const buttons=canvasFace(1410,123,850,1450,.147,(c,w,h)=>{
   paintedMetal(c,w,h)
   for(let [x,w,t,id] of [[44,508,'空格    稳控金核','shot'],[574,510,'B    存分入库','save'],[1106,258,'复  位','reset']]){
     plate(c,x,17,w,89,t,id==='shot',43);targets.push([x+145,1403,w,94,id])
   }
 })
 const scopes=[555,1216].map((y,i)=>{
    cabinet(2369,y,1453,630)
    return canvasFace(1360,540,2369,y,.143,null)
 })
 const checklist=canvasFace(2980,153,1600,1665,.195,null,true,true)
 scene.traverse(o=>{if(o.isMesh&&!o.material.transparent&&!o.material.isMeshBasicMaterial){o.castShadow=true;o.receiveShadow=true}})
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 daylight(scene,[-5.3,6.4,7.2],0xffda9e,2.05,9.45)
 light(scene,-3.75,-1.65,1.67,0x12e9fd,4,4.4)
 light(scene,-4,.06,2.39,0xff9d28,2.92,4.5)
 light(scene,-6.73,1.56,2.44,0xffda90,2,3.1)
 light(scene,2.26,2.82,2.88,0x8ffbde,3,7)
 function redraw(a,z,done){
  scopes.forEach(({c,map},i)=>{chart(c,a,z,i===1);map.needsUpdate=true})
  const c=control.c
  paintedMetal(c,1410,284)
  for(let i=0;i<2;i++){
    let x=i*705+158,p=i?(a.slope-.55)/1.25:(z-.15)/1.2,col=i?amber:z<.42?verm:z>1.05?amber:cyan
    knobs[i].rotation.z=(.5-p)*4.59
    shade(c,x+9,155,121,121,.75)
    for(let j=0;j<=40;j++){
      let f=2.3*(j/20-1),r=j%4?108:121
      c.strokeStyle=i?amber:j<9?verm:j>29?amber:cyan;c.lineWidth=j%4?2:5
      c.beginPath();c.moveTo(x+94*Math.sin(f),148-94*Math.cos(f));c.lineTo(x+r*Math.sin(f),148-r*Math.cos(f));c.stroke()
    }
    type(c,i?'倍率阶梯陡度':'准星回弹阻尼 ζ',x+151,60,41,paper)
    type(c,i?a.slope.toFixed(2):z.toFixed(2),x+152,143,68,col,'left','monospace')
    type(c,i?'阶梯':z<.42?'过冲':z>1.05?'发沉':z>=.6&&z<=.85?'利落回中':'过渡',x+350,145,37,col)
    type(c,i?ladder(a.slope).join('  '):'乱颤   ·   回中   ·   发沉',x+149,230,32,i?amber:dim)
  }
  rule(c,704,28,2,222,'#b89152');control.map.needsUpdate=true
  let r=readout.c
  paintedMetal(r,1260,102)
  type(r,'×'+a.multiplier,71,52,62,amber,'left','monospace')
  type(r,'待入账  '+String(a.pending).padStart(4,'0'),315,52,47,cyan)
  type(r,'已入库  '+String(a.banked).padStart(4,'0'),823,52,47,paper)
  readout.map.needsUpdate=true
  let q=checklist.c;q.clearRect(0,0,2980,153);rule(q,1,0,2978,3,'#8b7246')
  type(q,'一道闸，第一次存分',22,80,46,amber)
  for(let i=0;i<3;i++){
    let x=516+i*449
    type(q,done[i]?'✓':'○',x,77,54,done[i]?cyan:amber)
    type(q,['对比两种开局','试调两个旋钮','到 ×2 按 B'][i],x+72,79,39,done[i]?cyan:paper)
  }
  type(q,'普通命中估算。首击失守率 9%，每击递增 1.6 个百分点。',2968,80,34,'#9eb4a9','right')
  checklist.map.needsUpdate=true
 }
 let drag
 function interact(e){
   let b=el.getBoundingClientRect(),x=(e.clientX-b.left)*3200/b.width,y=(e.clientY-b.top)*1800/b.height
   if(e.type==='pointerdown'){
     const button=targets.find(([l,t,w,h])=>x>=l&&x<=l+w&&y>=t&&y<=t+h)
     if(button)return $(button[4]).click()
     if(Math.hypot(x-850,y-965)<174)return $('shot').click()
     if(y<243||y>575||x<103||x>1596)return
     let input=$(x>852?'slope':'zeta');drag={x,y,input,start:+input.value};el.setPointerCapture(e.pointerId)
   }
   if(!drag)return
   let u=drag.input;u.value=drag.start+((x-drag.x)-(y-drag.y))*(u.max-u.min)/390
   u.dispatchEvent(new Event('input'))
 }
 el.onpointerdown=el.onpointermove=interact;el.onlostpointercapture=el.onpointerup=()=>drag=null
 function resize(){
   let sc=Math.min(devicePixelRatio,2)*Math.min(innerWidth/16,innerHeight/9)
   renderer.setSize(16*sc,9*sc,false)
 }
 window.addEventListener('resize',resize);resize()
 document.body.append(el);document.body.classList.add('bench')
 function draw(t,x,replay){
   lens.mesh.position.y=-.35+x*.83
   rotors.forEach((o,i)=>o.rotation.set(i?.39:-.58,i?-.7:.34,(i?-1:1)*t*.72+.3))
   heart.position.y=rotors[0].position.y=rotors[1].position.y=-.321+.035*Math.sin(t*3)
   gate.position.y=-.014+.29*Math.cos(t*.48)
   pool.mesh.position.y=-1.377+.019*Math.sin(3*t)
   compare.mesh.visible=!!replay
   if(replay){
     let c=compare.c;paintedMetal(c,1290,460)
     type(c,'第 3 秒就位   /   开局对照',58,65,47,paper)
     type(c,replay.time.toFixed(1)+' 秒',1212,65,48,amber,'right')
     let list=replay.mode===2?[0,6]:[replay.mode]
     list.forEach((b,i)=>{
       let y=133+i*146,st=startup(b,replay.time),col=st.breached?verm:cyan
       type(c,b+' 秒  '+(st.breached?'撞闸，冲走 100 分':st.arrival===1?'及时稳控，留下 100 分':st.ready?'已就位':'准备中'),61,y+25,43,col)
       rule(c,69,y+86,1100,3,dim);rule(c,1169,y+53,13,69,amber);rule(c,72+st.arrival*1062,y+69,35,35,col)
     })
     compare.map.needsUpdate=true
   }
   renderer.render(scene,cam)
 }
 return {draw,redraw,source:kit.source}
}
