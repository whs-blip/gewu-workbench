import {clamp,solve,linkage} from './physics.mjs'
import {W,V,X,Y,loops,fresh} from './wing.mjs'
export const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s))
export function gauge(parent,name,min,max,step,unit,get,change,digits=1,labels=null){
 let g=document.createElement('div');g.className='gauge';g.tabIndex=0;g.role='slider'
 g.setAttribute('aria-label',name);g.setAttribute('aria-valuemin',min);g.setAttribute('aria-valuemax',max)
 g.innerHTML='<label>'+name+'<output></output></label><i></i>';parent.appendChild(g)
 function sync(){let a=clamp(+get(),min,max)
 g.style.setProperty('--val',100*(a-min)/(max-min)+'%');g.setAttribute('aria-valuenow',a);g.querySelector('output').textContent=labels?.[a]??(a.toFixed(digits)+unit)}
 function set(a){change(+clamp(min+Math.round((a-min)/step)*step,min,max).toFixed(5));sync()}
 drag(g,(x)=>set(min+x*(max-min)))
 g.onkeydown=e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','End','Home'].includes(e.key)){
 e.preventDefault();e.stopPropagation();set(e.key==='End'?max:e.key==='Home'?min:get()+step*(['ArrowUp','ArrowRight'].includes(e.key)?1:-1))}}
 sync();return sync
}
export function drag(g,on,up=()=>{}){
 let id
 function run(e){const b=g.getBoundingClientRect();on(clamp((e.clientX-b.left)/b.width,0,1),clamp((e.clientY-b.top)/b.height,0,1),e)}
 g.onpointerdown=e=>{id=e.pointerId;g.setPointerCapture(id);run(e)}
 g.onpointermove=e=>{if(id===e.pointerId)run(e)}
 g.onlostpointercapture=()=>{id=null;up()}
}
export function scan(m,b){
 let c=$('#scan').getContext('2d'),img=c.createImageData(W,V)
 for(let i=0;i<m.length;i++){
 let x=i%W,y=(i/W)|0,v=m[i]?b.danger[i]?[240,64,33]:[182+18*Math.sin(.7*y+x*.028),120,61]:x%20&&y%20?[18,19,16]:[44,42,30]
 img.data.set([...v,255],(x+(V-y-1)*W)*4)
 }c.putImageData(img,0,0)
}
export function grade(c,xray=false,lab=false){
 let g=c.getContext('2d'),w=c.width,h=c.height,port=w/h<1.04
 g.clearRect(0,0,w,h)
 const wash=(gradient,stops)=>{for(let [k,col] of stops)gradient.addColorStop(k,col);g.fillStyle=gradient;g.fillRect(0,0,w,h)}
 const x=lab||port?.5:.595
 wash(g.createRadialGradient(x*w,h*.45,h*.17,x*w,h*.45,Math.max(.68*w,.74*h)),[[0,'#1b0c0000'],[.47,'#100d0524'],[.78,'#0809087b'],[1,'#040505d6']])
 if(!lab&&!port)wash(g.createLinearGradient(0,0,w,0),[[0,'#080905ef'],[.17,'#100f0bd1'],[.27,'#100d0a96'],[.44,'#100b0700'],[.95,'#0a090619'],[1,'#0a09068a']])
 wash(g.createLinearGradient(0,0,0,h),[[0,'#070705a3'],[.2,'#17100a00'],[.7,'#1c100400'],[.91,'#0b080664'],[1,'#030303dc']])
 if(!lab&&!xray)wash(g.createLinearGradient(0,0,w*.35,h),[[0,'#ffcd7029'],[.38,'#ffdb8221'],[.76,'#ffe3a000']])
 if(port)wash(g.createLinearGradient(0,0,0,h),[[0,'#090c09ab'],[.23,'#15160944'],[.43,'#0c0d0b00'],[.65,'#0c0c0900'],[.82,'#0909067f'],[1,'#110804ce']])
}
export function book(n){
 const c=$('#draft').getContext('2d'),a=$('#original')
 all('[data-leaf]').forEach((b,i)=>b.setAttribute('aria-pressed',i===n));a.hidden=n!==0;$('#pair').hidden=n!==0;$('#draft').hidden=n===0
 c.clearRect(0,0,720,440);c.save()
 c.strokeStyle='#724a2e';c.fillStyle='#67391c';c.lineWidth=3;c.font='30px brush,serif';c.textAlign='center'
 const path=(p,col='#5f482e',w=3,fill=null)=>{let d=new Path2D(p);c.lineWidth=w;c.strokeStyle=col;if(fill){c.fillStyle=fill;c.fill(d)}c.stroke(d)}
 const txt=(s,x,y)=>{c.fillStyle='#6c4024';c.fillText(s,x,y)}
 if(!n){
 path('M236 216 Q206 306 274 344 Q394 381 473 306 L499 260 L559 220 L577 185 Q538 182 464 227 Q431 180 407 163 L405 128 L430 110 L431 97 H297 V112 L319 126 V164 L298 190 Q303 123 284 119 Q268 107 239 118 Q203 124 178 103 L126 77 L113 93 L175 141 Q196 161 248 150 Q271 151 236 216 Z M312 98 Q306 44 322 31 Q354 16 400 30 Q414 37 413 98 M308 353 L301 402 L272 418 H318 L327 353 M340 356 V406 L327 418 H365 L353 355')
 path('M118 84 Q181 132 200 132 C237 132 284 93 280 149 S235 203 235 266 A130 87 0 1 0 495 266 A130 87 0 1 0 235 266 M320 302 L568 200','#276657',5)
 path('M106 20 H80 V418 H106 M316 305 H570 M487 305 Q483 278 475 239','#a34427',2)
 txt('112',44,215);txt('22°',542,279);txt('0.85',485,87)
 }else if(n===1){
 for(let i=5;i>=0;i--){
 c.save();c.translate(32+84*i,354-27*i);c.scale(2.8,-2.8);c.translate(25,-15)
 if(!i||i===5){
 let p=new Path2D();for(let l of loops(fresh())){l.forEach(([x,y],j)=>j?p.lineTo(x,y):p.moveTo(x,y));p.closePath()}
 c.fillStyle='#b37b3b';c.fill(p,'evenodd');c.strokeStyle='#603f23';c.lineWidth=.45;c.stroke(p)
 }else{
 path('M-30 44 Q-24 71 16 62 Q51 56 34 37 Q24 16 -14 23 Q-33 27 -30 44 Z','#573622',.65,i===2||i===3?'#5d4836':'#b68a58')
 for(let x of [-14,31]){c.beginPath();c.arc(x,33,2.4,0,2*Math.PI);c.fillStyle='#e1c58a';c.fill()}
 }
 c.restore();txt('〇一二三四五六'[i+1],124+i*87,405-i*25)
 }
 }else{
 c.save();c.translate(284,510);c.scale(8.1,-8.1);let p=new Path2D()
 for(let l of loops(fresh())){l.forEach(([x,y],j)=>j?p.lineTo(x,y):p.moveTo(x,y));p.closePath()}
 c.fillStyle='#966130';c.fill(p,'evenodd');c.lineWidth=.3;c.stroke(p)
 c.beginPath();c.arc(-10.5,43.5,4,0,Math.PI*2);c.strokeStyle='#a62d16';c.lineWidth=.5;c.stroke()
 c.restore();path('M184 186 L125 281 V350 H188','#982b1c',2);txt('顺纹留桥',259,362);txt('R ≥ 2 mm',535,336)
 }
 c.restore()
 $('#note').textContent=['青铜铸其势，薄木接其骨。\n看喙口、曲颈与蹼足。','曲柄转一寸，双翼吐纳如生。\n外翼留空，内板藏杆。','沿木纹留一条桥。\n先看断不断，再看细不细。'][n]
 $('#source').textContent=['台北故宫博物院藏 · 宋《错金银凫尊》　中銅001540N000000000。左为馆藏侧照，点右侧木作可叠图。原器长、宽、高为 34.5、15.0、29.3 厘米，木作缩至 132、58、112 毫米。','从外向内依次是翼、颊、芯。左右各三层。掀开木片可以看见七个转动副。两个小铰点带动头颈，点首约 13.8°。','圈出的是连接木筋。每一小格宽 0.25 毫米。擦断后，没牵住外框的部分会落下。外缘按半径 2 毫米以上收圆。'][n]
}
