import {tokens, repair, poor, poisson, solar, cubic, controls, svg} from './design.js';

export const formats=['16:9','4:5','9:16'];
const dimensions=[[1440,810],[960,1200],[810,1440]];
const names=['海报','长页','三维','环幕','卡片'];
const captions=['动态海报','十二栏杂志','三维视口','三折环幕','移动卡片'];

// Logical canvas coordinates. Each row spans 12 columns. The same exclusive
// boxes drive clipping, type fitting and the layout assertions.
export function layouts(k,format='16:9'){
 const {tokenHash}=tokens(k);
 function sheet(id,w,h,rows){
  const m=Math.min(w,h)*.062,g=m*.32,col=(w-2*m-11*g)/12,rects=[];
  for(const [start,end,items] of rows){
   let n=0;
   for(const [key,span] of items){
    const x=m+n*(col+g),y=m+(h-2*m)*start;
    rects.push({id:key,x,y,w:span*(col+g)-g,h:(h-2*m)*(end-start)});
    n+=span
   }
  }
  return {id,w,h,tokenHash,rects}
 }
 const index=formats.indexOf(format);
 if(index<0)throw new RangeError('画幅无效');
 const [w,h]=dimensions[index];
 const hero=index===0?[
  [.128,.755,[['title',4],['art',8]]],
  [.807,1,[['number',2],['spec',6],['seal',4]]]
 ]:[
  [.108,index===1?.289:.26,[['title',9],['number',3]]],
  [index===1?.325:.30,.834,[['art',12]]],
  [.868,1,[['spec',8],['seal',4]]]
 ];
 return [
  sheet('poster',w,h,[[0,.075,[['head',12]]],...hero]),
  sheet('magazine',1008,1664,[[0,.05,[['head',12]]],[.074,.206,[['title',9],['number',3]]],
   [.228,.556,[['art',12]]],[.59,.703,[['measure',12]]],[.746,.886,[['essay',6],['detail',6]]],
   [.921,1,[['spec',8],['seal',4]]]]),
  {id:'model',w:1280,h:800,tokenHash,rects:[{id:'stage',x:0,y:0,w:1280,h:800}]},
  sheet('hall',1920,740,[[0,.10,[['head',12]]],[.14,.865,[['left',3],['screen',6],['right',3]]],[.897,1,[['footer',12]]]]),
  sheet('mobile',600,1030,[[0,.07,[['head',12]]],[.096,.222,[['title',9],['number',3]]],
   [.249,.642,[['art',12]]],[.678,.818,[['measure',12]]],[.856,1,[['spec',8],['seal',4]]]])
 ]
}
export function layoutEvidence(k){
 const data=[];
 for(const format of formats){
  const states=layouts(k,format);
  if(new Set(states.map(p=>p.tokenHash)).size!==1)throw Error('令牌不同步');
  for(const p of states){
   let pairs=0;
   p.rects.forEach((r,i)=>{
    if(!(r.x>=0&&r.y>=0&&r.w>0&&r.h>0&&r.x+r.w<=p.w+.00001&&r.y+r.h<=p.h+.00001))throw Error(p.id+' 版心越界 '+r.id);
    for(const q of p.rects.slice(i+1)){
     pairs++;
     if(r.x+r.w>q.x&&q.x+q.w>r.x&&r.y+r.h>q.y&&q.y+q.h>r.y)throw Error(p.id+' 版块重叠 '+r.id+' '+q.id)
    }
   });
   data.push({id:p.id,format,tokenHash:p.tokenHash,rects:p.rects.length,pairs})
  }
 }
 return data
}

function line(g,stroke,w,x,y,u,v){
 g.beginPath();g.lineWidth=w;g.strokeStyle=stroke;g.moveTo(x,y);g.lineTo(u,v);g.stroke()
}
function text(g,str,x,y,w,h,fill,weight=600,family='Arial, "Noto Sans CJK SC", sans-serif',align='left'){
 g.save();g.font=weight+' 100px '+family;g.textBaseline='alphabetic';g.textAlign=align;
 const m=g.measureText(str);
 const a=m.actualBoundingBoxAscent||86,b=m.actualBoundingBoxDescent||14;
 const f=.94*Math.min((w-1)/Math.max(1,m.width),(h-1)/(a+b));
 g.translate(x+(align==='right'?w:align==='center'?w/2:0),y+(h+(a-b)*f)/2);
 g.scale(f,f);g.fillStyle=fill;g.fillText(str,0,0);g.restore()
}
const serif='Georgia,"Source Han Serif SC","Songti SC",SimSun,serif';
const mono='ui-monospace,Menlo,Consolas,monospace';
function plot(g,w,h,t,k,time,combs){
 const x=w*.067,y=h*.067,W=w*.866,H=h*.845;
 const pts=controls(k).map(([a,b])=>[x+W*a,y+H*b]);
 const rail=(offset)=>{
  g.moveTo(pts[0][0],pts[0][1]+offset);
  g.bezierCurveTo(pts[1][0],pts[1][1]+offset,pts[2][0],pts[2][1]+offset,pts[3][0],pts[3][1]+offset)
 };
 const lw=Math.min(w,h)/220;
 g.save();
 g.strokeStyle=t.accent;g.lineWidth=lw*1.2;
 for(let j=2;j<=7;j++){g.beginPath();rail(j*lw*4);g.globalAlpha=.76-j*.08;g.stroke()}
 g.globalAlpha=1;
 g.fillStyle=t.accent;g.beginPath();rail(0);
 const d=lw*12*k.strokeRatio;
 // 宋刻明朝体经典三角顿笔收锋，与上方三次贝塞尔飞檐抬升一脉相承
 g.lineTo(pts[3][0]+d*.56,pts[3][1]+d*.42);
 g.quadraticCurveTo(pts[3][0]+d*.16,pts[3][1]+d*.95,pts[3][0]-d*.24,pts[3][1]+d);
 g.bezierCurveTo(pts[2][0],pts[2][1]+d,pts[1][0],pts[1][1]+d,pts[0][0],pts[0][1]+d);
 g.closePath();g.fill();
 const mark=(p,color,f)=>{
  const [a,b]=p;g.strokeStyle=color;g.fillStyle=t.bg;g.lineWidth=lw;
  g.beginPath();if(f)g.arc(a,b,lw*2.1,0,Math.PI*2);else g.rect(a-lw*2.7,b-lw*2.7,lw*5.4,lw*5.4);
  g.fill();g.stroke()
 };
 if(combs){
  g.globalAlpha=.76;
  for(let i=0;i<=38;i++){
   const q=cubic(k,i/38),a=W*q.dx,b=H*q.dy,L=Math.hypot(a,b)||1;
   const bend=(a*H*q.ddy-b*W*q.ddx)/(L*L*L);
   const len=Math.tanh(bend*H*.65)*H*.18;
   line(g,t.gold,lw*.58,x+W*q.x,y+H*q.y,x+W*q.x-b/L*len,y+H*q.y+a/L*len)
  }
  g.globalAlpha=1
 }
 g.setLineDash([4*lw,2*lw]);line(g,t.ink,.8*lw,...pts[0],...pts[1]);line(g,t.ink,.8*lw,...pts[2],...pts[3]);g.setLineDash([]);
 pts.forEach((p,i)=>mark(p,t.ink,i===1||i===2));
 const a=(Math.sin(time*.85)+1)*.5,p=cubic(k,a);
 g.beginPath();g.arc(x+W*p.x,y+H*p.y,4*lw,0,Math.PI*2);g.fillStyle=t.ink;g.fill();g.restore()
}
function scatter(g,xy,t,time,rad){
 g.fillStyle=t.gold;
 for(let i=0;i<xy.length;i++){
  const [x,y]=xy[i],amp=.5+.5*Math.sin(x*.009+y*.003-time*1.6);
  g.globalAlpha=.19+.52*amp;g.beginPath();g.arc(x,y,rad*(.024+amp*.028),0,Math.PI*2);g.fill()
 }
 g.globalAlpha=1
}
function paint(g,sheet,t,k,xy,time,source){
 const {w:W,h:H,id}=sheet,mag=id==='magazine',mobile=id==='mobile',hall=id==='hall';
 const a=solar(k.solarDeclination),ratio=k.strokeRatio,measure=String(+(108*ratio).toFixed(2));
 g.fillStyle=t.bg;g.fillRect(0,0,W,H);
 const m=Math.min(W,H)*.062,grid=m*.32,col=(W-2*m-grid*11)/12;
 g.globalAlpha=mag?.46:.23;
 for(let i=0;i<12;i++){
  const q=m+i*(col+grid);
  line(g,t.grid,1,q,m,q,H-m);if(mag)line(g,t.grid,1,q+col,m,q+col,H-m)
 }
 g.globalAlpha=1;
 for(const r of sheet.rects){
  let {w,h}=r;
  g.save();g.translate(r.x,r.y);g.beginPath();g.rect(0,0,w,h);g.clip();
  const draw=(...args)=>text(g,...args);
  switch(r.id){
   case 'stage':{
    if(source.width&&source.height){
     const fit=Math.min(w/source.width,h/source.height),u=fit*source.width,v=fit*source.height;
     g.drawImage(source,(w-u)*.5,(h-v)*.5,u,v)
    }
    break
   }
   case 'head':
    g.fillStyle=t.accent;g.fillRect(0,0,h*.51,h*.51);
    draw('格物工坊   /   M – 01',h*.75,0,w*.44,h*.5,t.ink,600);
    draw(hall?'03     /     环幕联映':'FORM    /    TYPE',w*.6,0,w*.4,h*.51,t.ink,600,mono,'right');
    line(g,t.ink,2,0,h*.89,w,h*.89);break;
   case 'title':
    if(h>w*.72){
     draw('飞檐',0,0,w,h*.41,t.ink,900,serif);
     draw('与字骨',0,h*.49,w,h*.39,t.ink,900,serif);
     g.fillStyle=t.accent;g.fillRect(0,h*.977,w*.49,h*.022)
    }else{
     draw('飞檐与字骨',0,0,w,h*.75,t.ink,900,serif);
     draw('宋式木构   /   形态测绘',0,h*.82,w,h*.16,t.gold,600)
    }
    break;
   case 'art':
    if(mobile){g.fillStyle=t.grid;g.globalAlpha=.25;g.fillRect(0,0,w,h);g.globalAlpha=1}
    g.save();g.translate(-r.x,-r.y);scatter(g,xy,t,time,k.poissonRadius);g.restore();
    plot(g,w,h,t,k,time,true);break;
   case 'number':
    draw('09',0,0,w,h,t.accent,900,'Arial,sans-serif','right');break;
   case 'measure':
    [[measure,'横画'],['108','竖画'],[String(+a.angle.toFixed(2))+'°','正午太阳高度']].forEach(([v,name],j)=>{
     const x=w*j/3;draw(name,x,h*.14,w*.31,h*.217,t.ink,500);
     draw(v,x,h*.43,w*.31,h*.49,t.accent,600,mono);line(g,t.accent,3,x,3,x+.31*w,3)
    });break;
   case 'essay':case 'detail':{
    const rows=r.id==='essay'?['01 ／ 飞檐的抬升','沿着挑出的木构看向檐口，','一条曲线把轮廓引向空处。','移动控制柄可改变末端切线。']:['02 ／ 笔画的收束','取竖画宽度为一百零八，','横画按比例收窄。曲率梳','标出笔锋转向最急的位置。'];
    rows.forEach((q,i)=>draw(q,0,h*i*.25,w,h*.178,i===0?t.accent:t.ink,i===0?700:400,serif));break
   }
   case 'spec':
    draw('横 '+measure+'　/　竖 108',0,h*.05,w,h*.4,t.ink,600);
    draw('t = '+k.curveTension.toFixed(2)+'    r = '+k.poissonRadius+' px',0,h*.58,w,h*.26,t.gold,500,mono);break;
   case 'seal':
    g.fillStyle=t.accent;g.fillRect(0,h*.05,w,h*.87);
    draw('斗拱   ×   宋体',w*.04,h*.15,w*.92,h*.64,t.bg,700,serif,'center');break;
   case 'left':case 'screen':case 'right':{
    const mid=r.id==='screen',side=r.id==='left'?-1:1;
    if(!mid){g.transform(1,side*.138,0,.876,0,side<0?w*.138:0);g.fillStyle=t.grid;g.globalAlpha=.38;g.fillRect(0,0,w,h);g.globalAlpha=1}
    g.strokeStyle=t.ink;g.lineWidth=1.5;g.strokeRect(1,1,w-2,h-2);
    if(mid){
     g.save();g.translate(-r.x,-r.y);scatter(g,xy,t,time,k.poissonRadius);g.restore();
     plot(g,w,h,t,k,time,true)
    }else{
     draw(side<0?'飞檐':'字骨',w*.06,h*.21,w*.88,h*.55,t.ink,800,serif,'center');
     draw(side<0?'01     /     抬升':'02     /     收束',w*.1,h*.79,w*.8,h*.076,t.accent,600,mono,'center')
    }break
   }
   case 'footer':
    draw('飞檐与字骨',0,0,w*.45,h*.71,t.ink,800,serif);
    draw('M – 01     /     '+measure+' : 108',w*.55,0,w*.45,h*.56,t.gold,600,mono,'right');break
  }
  g.restore()
 }
}

function download(file,text,mime){
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([text],{type:mime+';charset=utf-8'}));
 a.href=url;a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(url),1600)
}
const button=(id,name)=>'<button type="button" data-view="'+id+'">'+name+'</button>';
function cssVar(el,key,value){if(el.style.getPropertyValue(key)!==value)el.style.setProperty(key,value)}
function say(el,s){if(el.textContent!==s)el.textContent=s}

export function mountMedia(el,api){
 const ui=document.createElement('section'),controller=new AbortController();
 const options='<div class="md-tabs">'+names.map((n,i)=>button(String(i),n)).join('')+'</div>'+
  '<div class="md-preview"><canvas aria-label="令牌同步预览"></canvas></div>'+
  '<div class="md-switch"><span class="md-size"></span><div class="md-aspects">'+formats.map(v=>button(v,v)).join('')+'</div></div>';
 ui.className='media';
 ui.innerHTML='<div class="md-heading"><strong>一源五态</strong><code class="md-hash"></code>'+button('zoom','放大 ↗')+'</div>'+options+
  '<div class="md-contrast"><span class="md-colours" aria-hidden="true"><i></i><i></i><i></i></span><label>WCAG 2.2</label><output aria-live="polite"></output></div>'+
  '<div class="md-actions">'+button('poor','低对比反例')+button('repair','保色相修复')+'</div>'+
  '<div class="md-note"></div><div class="md-actions">'+button('json','导出令牌 JSON')+button('svg','测绘矢量 SVG')+'</div>';
 el.appendChild(ui);
 const modal=document.createElement('dialog');modal.className='media md-pop';modal.setAttribute('aria-label','五态审样');
 modal.innerHTML='<div class="md-heading"><strong></strong><code class="md-hash"></code>'+button('close','关闭　×')+'</div>'+options;
 document.body.appendChild(modal);
 const $$=(base,s)=>base.querySelector(s);
 const output=$$(ui,'output'),note=$$(ui,'.md-note');
 const miniature=$$(ui,'canvas'),large=$$(modal,'canvas');
 let active=0,format='16:9',cloud='',xy=[],repairNote='',fixed='',dead=false;
 function draw(canvas,host,page,t,k){
  const windowWidth=canvas.parentElement.clientWidth,windowHeight=canvas.parentElement.clientHeight;
  if(!windowWidth||!windowHeight)return;
  const zoom=Math.min(windowWidth/page.w,windowHeight/page.h);
  const dpr=Math.min(3,Math.max(1,window.devicePixelRatio||1));
  const w=Math.round(page.w*zoom*dpr),h=Math.round(page.h*zoom*dpr);
  if(w<=0||h<=0)return;
  if(canvas.width!==w||canvas.height!==h){
   canvas.width=w;canvas.height=h;canvas.style.width=w/dpr+'px';canvas.style.height=h/dpr+'px'
  }
  const ctx=canvas.getContext('2d');ctx.setTransform(w/page.w,0,0,h/page.h,0,0);
  paint(ctx,page,t,k,xy,api.time(),api.canvas);
  canvas.dataset.tokenHash=t.tokenHash;canvas.dataset.preview=page.id;
  say($$(host,'.md-size'),page.w+' × '+page.h+(active===1?'   ·   12 栏':active===0?'   ·   '+xy.length+' 点':''));
 }
 function sync(){
  if(dead)return;
  const k=api.k,t=tokens(k),pages=layouts(k,format),page=pages[active];
  const key=[page.w,page.h,k.poissonRadius].join('.');
  if(key!==cloud&&active!==2){xy=poisson(page.w,page.h,k.poissonRadius,734);cloud=key}
  for(const host of [ui,modal]){
   cssVar(host,'--md-accent',t.accent);cssVar(host,'--md-ink',t.ink);cssVar(host,'--md-bg',t.bg);
   say($$(host,'.md-hash'),String(t.tokenHash).slice(0,12));
   host.querySelectorAll('.md-tabs button').forEach((b,i)=>{
    b.setAttribute('aria-pressed',i===active);b.dataset.tokenHash=pages[i].tokenHash
   });
   host.querySelectorAll('.md-aspects button').forEach(b=>b.setAttribute('aria-pressed',format===b.dataset.view));
   $$(host,'.md-aspects').hidden=active!==0
  }
  const pass=t.ratio>=4.5;
  output.classList.toggle('md-low',!pass);
  say(output,(pass?'通过  ':'警告  ')+t.ratio.toFixed(3)+'∶1');
  say(note,!pass?'强调色与底色对比不足 4.50∶1':fixed===t.tokenHash?repairNote:'强调色与底色　·　普通字号阈值 4.50∶1');
  draw(miniature,ui,page,t,k);
  if(modal.open){say($$(modal,'strong'),captions[active]);draw(large,modal,page,t,k)}
 }
 function click(e){
  const key=e.target.closest('button')?.dataset.view;
  if(!key)return;
  const k=api.k;
  if(formats.includes(key))format=key;
  else if(/^[0-4]$/.test(key))active=Number(key);
  else if(key==='zoom'){if(!modal.open)modal.showModal()}
  else if(key==='close')modal.close();
  else if(key==='poor'||key==='repair'){
   const start=tokens(k),next=key==='poor'?poor(k):repair(k),end=tokens(next);
   if(key==='repair'){
    let angle=Math.abs(end.hue-start.hue)%360;
    fixed=end.tokenHash;repairNote='保色相修复　ΔH = '+Math.min(angle,360-angle).toFixed(5)+'°'
    api.onEvent?.('repair','保色相修复 · 对比度 '+end.ratio.toFixed(2)+':1（ΔH '+Math.min(angle,360-angle).toFixed(4)+'°）')
   }else{fixed='';api.onEvent?.('poor','低对比反例告警 · 对比度 '+end.ratio.toFixed(2)+':1 < 4.50:1')}
   api.set('accentLightness',next.accentLightness)
  }
  else if(key==='json'){
   download('design-tokens.json',JSON.stringify({caseId:'M-01',revision:'R2',...tokens(k),knobs:{...k},format,states:layouts(k,format)},null,2)+'\n','application/json')
  }
  else if(key==='svg')download('eave-glyph-blueprint.svg',svg(k),'image/svg+xml');
  sync()
 }
 for(let elem of [ui,modal])elem.addEventListener('click',click,{signal:controller.signal});
 miniature.addEventListener('click',()=>{if(!modal.open)modal.showModal();sync()},{signal:controller.signal});
 modal.addEventListener('keydown',e=>e.stopPropagation(),{signal:controller.signal});
 sync();
 return {sync,dispose(){dead=true;controller.abort();if(modal.open)modal.close();modal.remove();ui.remove()}}
}

