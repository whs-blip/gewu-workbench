import {BRAND_NAME} from '../../../portal/brand.js';
import {parseHash} from '../../../shared/preset.js';
import defs from '../KNOBS.json' with {type:'json'};
import {spring,initial,step,act,input,traceLight,impulse,runSpeed} from './mechanics.js';
import {validate,defaults} from './timeline.js';
import {BRIDGE,MIRRORS,TARGET,EMBERS,ALTAR} from './layout.js';
import {probes} from './probes.js';

const $=id=>document.getElementById(id),all=s=>Array.from(document.querySelectorAll(s));
const put=(id,t)=>$(id).textContent=t, num=id=>+$(id).value;
const fix=(x,n=1)=>Number(x).toFixed(n),bound=(x,l,h)=>Math.max(l,Math.min(h,x));
const PI=Math.PI,d=180/PI;
const jade='#82dfc3',amber='#ffbd76',cream='#f8e8cb',dark='#1c1713',edge='#685348';
put('brand',BRAND_NAME);put('impulse',impulse+' m/s');
if(location.hash.startsWith('#p=')){
  try{validate(parseHash(location.hash),defs);$('studio').href='./live.html'+location.hash}
  catch{$('studio').textContent='以默认配方进入 ↗'}
}
for(const b of all('[data-shot]'))b.onclick=()=>{
 for(const c of all('[data-shot]'))c.setAttribute('aria-pressed',c===b);
 $('plate').src='./assets/previews/'+b.dataset.shot+'.webp';$('plate').alt='石苑 · '+b.textContent
};
function stroke(g,color,points,w=2){
 g.strokeStyle=color;g.lineWidth=w;g.beginPath();
 for(const p of points)g.lineTo(...p);g.stroke()
}
function dot(g,x,y,r,color){
 g.beginPath();g.arc(x,y,r,0,2*PI);g.fillStyle=color;g.fill()
}
function ink(g,str,x,y,c=cream,size=22){
 g.font=size+'px monospace';g.fillStyle=c;g.textAlign='left';g.fillText(str,x,y)
}
function coord(canvas,e){
 const r=canvas.getBoundingClientRect();
 return [(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height]
}
function life(){
 const c=$('life'),g=c.getContext('2d'),cols=24,rows=10,cell=35;
 let a,age,at=4*cols+11,timer;
 function draw(){
   g.clearRect(0,0,c.width,c.height);
   a.forEach((v,i)=>{
      g.fillStyle=v?amber:'#38312b';g.fillRect((i%cols)*cell+1,Math.floor(i/cols)*cell+1,33,33)
   });
   if(document.activeElement===c){
     g.strokeStyle=jade;g.lineWidth=3;g.strokeRect((at%cols)*cell+2,Math.floor(at/cols)*cell+2,31,31)
   }
   put('population','第 '+age+' 代　'+a.reduce((s,x)=>s+x,0)+' 活格')
 }
 function next(){
   const b=a.map((v,i)=>{
     let n=0;
     for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++){
       if(!x&&!y||i%cols+x<0||i%cols+x>=cols)continue;
       n+=a[i+y*cols+x]??0
     }
     return +(n===3||v&&n===2)
   });
   a=b;age++;draw()
 }
 function stop(){clearInterval(timer);timer=null;put('goLife','连播')}
 function reset(empty=false){
   stop();age=0;a=new Uint8Array(cols*rows);
   if(!empty)for(const x of [10,11,12])a[4*cols+x]=1;
   draw()
 }
 c.onpointerdown=e=>{const [x,y]=coord(c,e);at=bound(Math.floor(x/cell)+cols*Math.floor(y/cell),0,a.length-1);a[at]^=1;draw()};
 c.onkeydown=e=>{
   const op={ArrowUp:-cols,ArrowDown:cols,ArrowLeft:-1,ArrowRight:1,' ':0};
   if(!Object.hasOwn(op,e.key))return;
   e.preventDefault();
   if(!op[e.key])a[at]^=1;else at=bound(at+op[e.key],0,a.length-1);
   draw()
 };
 c.onfocus=c.onblur=draw;
 $('goLife').onclick=()=>{if(timer)return stop();put('goLife','暂停');timer=setInterval(next,340)};
 $('stepLife').onclick=()=>{stop();next()};$('clearLife').onclick=()=>reset(true);$('resetLife').onclick=()=>reset();
 window.addEventListener('pagehide',stop);reset()
}
function grace(){
 const c=$('graceView'),g=c.getContext('2d');
 let raf=0;
 function draw(s,points,trigger,jumped,duration){
   const x=u=>80+(u+4.9)*180,y=v=>237-v*180,lip=x(BRIDGE[0].x+BRIDGE[0].w/2);
   g.clearRect(0,0,c.width,c.height);
   for(let j=0;j<3;j++){
     const b=BRIDGE[j],l=x(b.x-b.w/2),t=y(b.h);
     g.fillStyle='#7e4f36';g.fillRect(l,t,b.w*180,200);
     g.fillStyle='#ca8861';g.fillRect(l,t,b.w*180,7)
   }
   g.fillStyle=jade;g.fillRect(lip,y(BRIDGE[0].h),Math.max(0,s.coyoteLeft)*180*runSpeed/1000,8);
   stroke(g,edge,[[lip,24],[lip,223]],2);ink(g,'离崖',lip-60,44);
   stroke(g,jumped?jade:amber,points.map(p=>[x(p.x),y(p.y)]),4);
   if(trigger){
      dot(g,x(trigger.x),y(trigger.y),7,cream);
      ink(g,jumped?'已起跳':'未起跳',x(trigger.x)+9,y(trigger.y)-14,jumped?jade:amber)
   }
   dot(g,x(s.x),y(s.y),12,cream);
   ink(g,'第 '+s.tick+' 步',24,342);
   ink(g,'下键 '+fix(duration)+' ms',590,342,jumped?jade:amber);
 }
 function sample(slow=false){
   cancelAnimationFrame(raf);
   const k=defaults(defs);k.coyoteMs=num('limit');
   const s=initial(k),frame=num('pressTick'),path=[];
   input(s,k,'move',[1,0]);
   let duration,trigger,jumped;
   while(s.tick<frame+83){
      if(s.tick===frame){
        duration=s.elapsedMs;trigger={x:s.x,y:s.y};act(s,k);jumped=s.vy>0;
      }
      path.push({tick:s.tick,x:s.x,y:s.y,coyoteLeft:s.coyoteLeft});
      if(trigger&&(s.grounded||s.y<-.85))break;
      step(s,k)
   }
   put('delay',fix(duration)+' ms');put('limitText',k.coyoteMs+' ms');put('graceState',jumped?'起跳成功':'已过窗口');
   const start=performance.now();
   function show(now){
     const i=slow?bound(Math.floor((now-start)*.045),0,path.length-1):path.length-1;
     draw(path[i],path.slice(0,i+1),i>=frame?trigger:null,jumped,duration);
     if(i<path.length-1)raf=requestAnimationFrame(show)
   }
   show(start)
 }
 $('pressTick').oninput=$('limit').oninput=()=>sample();
 $('slow').onclick=()=>sample(true);
 $('early').onclick=()=>{$('pressTick').value=56;sample()};
 $('late').onclick=()=>{$('pressTick').value=65;sample()};
 sample()
}
function lantern(){
 const c=$('phase'),g=c.getContext('2d');
 let q,track,raf,start,index,drag=false;
 function draw(){
   g.clearRect(0,0,c.width,c.height);
   const x=218+291*Math.sin(q.theta),y=57+291*Math.cos(q.theta);
   stroke(g,edge,[[218,39],[218,390]]);
   stroke(g,cream,[[218,57],[x,y]],5);
   dot(g,x,y,25,amber);dot(g,x,y,11,'#ffefd4');dot(g,218,57,9,cream);
   ink(g,'θ  '+fix(q.theta*d,2)+'°',22,433);
   const a=240/36,b=160/(.64*2*PI*num('fn'));
   const toXY=u=>[719+u.theta*a*d,221-u.omega*b];
   for(let i=0;i<=4;i++){
     const u=480+120*i,w=61+i*80;
     stroke(g,i===2?'#a58671':edge,[[480,w],[960,w]]);
     stroke(g,i===2?'#a58671':edge,[[u,61],[u,381]])
   }
   ink(g,'角速度  rad/s',480,40);
   ink(g,'摆角 −36° … +36°',620,433);
   stroke(g,jade,track.map(toXY),4);dot(g,...toXY(q),7,amber);
   put('bobState','ω '+fix(q.omega,2)+' rad/s')
 }
 function go(tilt=22/d){
  cancelAnimationFrame(raf);
  const z=num('zeta'),fn=num('fn');
  put('fnText',fix(fn,2)+' Hz');put('zetaText',fix(z,2));
  q={theta:tilt,omega:0};index=0;track=[q];draw();
  if(drag)return;
  start=performance.now();
  function advance(t){
   const end=Math.min(600,Math.round(.120*(t-start)));
   while(index<end){q=spring(q.theta,q.omega,0,fn,z);track.push(q);index++}
   draw();if(index<600)raf=requestAnimationFrame(advance)
  }
  raf=requestAnimationFrame(advance)
 }
 function set(e){
  const [x,y]=coord(c,e);go(bound(Math.atan2(x-218,y-57),-36/d,36/d))
 }
 c.onpointerdown=e=>{
  if(coord(c,e)[0]>460)return;
  drag=true;c.setPointerCapture(e.pointerId);set(e)
 };
 c.onpointermove=e=>{if(drag)set(e)};
 c.onlostpointercapture=()=>{if(drag){drag=false;go(q.theta)}};
 $('fn').oninput=$('zeta').oninput=$('release').onclick=()=>go();
 for(const b of all('[data-z]'))b.onclick=()=>{$('zeta').value=b.dataset.z;go()};
 go()
}
function optics(){
 const g=$('optics').getContext('2d');
 function draw(){
   const k=defaults(defs);k.mirrorAngle=num('angle');
   const p=traceLight(k),xy=a=>[510+a[0]*65,260+a[2]*59];
   g.clearRect(0,0,1000,440);
   for(let i=-7;i<=7;i++)stroke(g,edge,[[510+65*i,0],[510+65*i,440]],1);
   for(let i=-4;i<=4;i++)stroke(g,edge,[[0,260+59*i],[1000,260+59*i]],1);
   for(const r of p.segments)stroke(g,amber,[xy(r.a),xy(r.b)],5);
   for(const [j,m]of MIRRORS.entries()){
     const [x,y]=xy(m),[u,,v]=p.normals[j];
     stroke(g,cream,[[x+v*40,y-u*40],[x-v*40,y+u*40]],9);
     stroke(g,jade,[[x,y],[x+u*66,y+v*66]],3);
     dot(g,x,y,8,cream);ink(g,'0'+(j+1),x+19,y+35)
   }
   const [x,y]=xy(TARGET);
   dot(g,x,y,23,p.focused?jade:amber);dot(g,x,y,12,dark);ink(g,'接收盘',x+23,y+23);
   const a=p.angles[0];ink(g,'入射 '+fix(a.incidence*d,2)+'°　反射 '+fix(a.reflection*d,2)+'°',28,42);
   put('angleText',fix(k.mirrorAngle)+'°');put('lightState',p.focused?'合焦':'错焦')
 }
 $('angle').oninput=draw;
 $('aligned').onclick=()=>{$('angle').value=0;draw()};
 $('skew').onclick=()=>{$('angle').value=5;draw()};draw()
}
function price(){
 const e=EMBERS[0],distance=Math.hypot(e[0]-ALTAR[0],e[2]-ALTAR[2]);
 const k=defaults(defs),s=initial(k);
 input(s,k,'law',3);
 const buttons=['近景','基准','俯瞰'].map((name,i)=>{
   input(s,k,'camera',i);
   const b=document.createElement('button');b.textContent=name+' '+fix(s.multiplier)+'×';
   b.onclick=()=>{
     for(const el of buttons)el.setAttribute('aria-pressed',b===el);
     input(s,k,'law',3);input(s,k,'camera',i);
     s.x=e[0];s.z=e[2];step(s,k);
     put('risk',fix(distance,2)+' m　'+s.carried+' 分')
   };
   $('prices').append(b);return b
 });
 buttons[1].click()
}
function audit(){
 const plan=[
  ['离崖与预输入','比较窗内和窗外下键，再测落地前的预输入。',r=>fix(r.earlyMs)+' ms 起跳，'+fix(r.lateMs)+' ms 拒绝，落地缓冲已消费。'],
  ['上下行时间','同高度起跳和落地，下落必须更快。',r=>'上升 '+fix(r.upMs)+' ms，下落 '+fix(r.downMs)+' ms。'],
  ['三镜合焦','第一镜偏航 5°，石门应保持关闭。',r=>'最大角差 '+r.maxError.toExponential(3)+' rad，门升程 '+r.gate+' → '+r.offsetGate+'。'],
  ['视野截断','守卫前方有柱时，柱后目标不可见。',r=>fix(r.angle)+'° 共 '+r.rays+' 条射线，'+r.clipped+' 条截断，穿墙误判 '+r.leaks+'。'],
  ['阻尼响应','施加单位阶跃，检查两种阻尼下的超调量。',r=>'欠阻尼 '+fix(100*r.under,2)+'%，过阻尼 '+fix(100*r.over,2)+'%。'],
  ['判拍与回放','直接设定拍内相位，测试 ±120 ms 和 ±150 ms。',r=>r.offsets.map((x,i)=>x+' ms '+(r.hits[i]?'中':'失')).join('　')+'。回拨与重载一致。']
 ];
 const entries=plan.map(([title,desc],i)=>{
   const box=document.createElement('div'),label=document.createElement('b'),hint=document.createElement('span'),output=document.createElement('dd');
   label.textContent='P'+(i+1)+'　'+title;hint.textContent=desc;output.textContent='等待运行';
   box.append(label,hint,output);$('results').append(box);return output
 });
 $('run').onclick=()=>{
   for(const item of entries){item.textContent='验算中';delete item.dataset.failed}
   $('run').disabled=true;
   requestAnimationFrame(()=>{try{
     const data=probes();
     for(const [i,item]of entries.entries())item.textContent='通过　'+plan[i][2](data['P'+(i+1)])
   }catch(e){
     for(const item of entries){item.textContent='整组未通过　'+e.message;item.dataset.failed=''}
   }finally{$('run').disabled=false}})
 }
}
life();grace();lantern();optics();price();audit()

