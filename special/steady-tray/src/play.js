const canvas=document.querySelector('canvas'),c=canvas.getContext('2d',{alpha:false}),hit=document.querySelector('#keys')
const {sin,cos,PI,max,min,abs}=Math,TAU=PI*2
const q=new URLSearchParams(location.search),manual=q.has('manual'),sound=new Sound(),img={},keys=new Set()
let p=make(),screen='title',t=0,acc=0,last=0,hand=null,automatic=false,sequence=[],ended=0,caption=false,view=false,clearArt=false,freeze=false,hover='',scale=1,W=0,H=0,buttons=[],bounds='',focus=false,progress=0
const PX=115.4,PY=S*PX,X=x=>724+PX*x,Y=y=>234+PY*y
const canvas2=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h})
const layers=[],frameList=[],playerFrames=[]
function cut(src,sx,sy,w,h,clip){
 const a=canvas2(w,h),g=a.getContext('2d')
 if(clip){
  g.beginPath();for(const [x,y] of clip)g.lineTo(x-sx,y-sy)
  g.closePath();g.clip()
 }
 g.drawImage(src,-sx,-sy)
 return a
}
function split(){
 const tt=img.tables
 // Between adjacent tables, trace the gaps under the feet and above the hair.
 const up=[[[0,377],[230,377],[321,357],[438,357],[491,377],[683,377]],[[683,378],[970,378],[1050,353],[1208,353],[1254,377],[1374,377]]]
 const down=[[[0,769],[217,776],[348,776],[472,767],[550,773],[683,773]],[[683,770],[755,770],[805,766],[826,760],[955,763],[1121,771],[1184,772],[1374,771]]]
 for(let i=0;i<6;i++){
  const b=i%2,l=b?683:0,r=b?1374:683,j=i>>1
  const top=j===0?[[l,0],[r,0]]:j===1?up[b]:down[b],bot=j===0?up[b]:j===1?down[b]:[[l,1145],[r,1145]]
  const box=[[19,0,623,381],[696,0,655,381],[12,355,657,424],[698,350,662,429],[9,758,663,387],[697,758,674,387]][i]
  frameList.push(cut(tt,...box,top.concat([...bot].reverse())))
 }
 // Registration: the bowl center, its projected radius, and the lowest planted point.
 const coords=[
 [251,242,50,540],[696,240,51,559],[1146,243,51,558],[266,814,51,1136],[698,818,50,1134],[1150,822,51,1136],
 [396,171,45,453],[938,173,45,463],[1520,174,45,464],[401,690,49,926],[849,683,48,928],[1434,687,51,938]]
 for(let n=0;n<12;n++){
  let front=n<6,i=n%6,w=front?458:557,h=front?573:471,u=i%3*w,v=Math.floor(i/3)*h
  let [x,y,r,heel]=coords[n]
  playerFrames.push({a:cut(front?img.walk:img.turn,u,v,w,h),x:x-u,y:y-v,r,heel:heel-v})
 }
 img.stool=cut(img.props,67,74,515,612)
 img.twig=cut(img.props,620,5,625,760)
 img.wood=cut(img.props,5,829,638,272)
 img.note=cut(img.props,675,792,565,337)
}
function oval(ctx,x,y,rx,ry,fill,angle=0){
 ctx.fillStyle=fill;ctx.beginPath();ctx.ellipse(x,y,rx,ry,angle,0,TAU);ctx.fill()
}
function soft(ctx,x,y,w,h,col,spin=0){
 ctx.save();ctx.translate(x,y);ctx.rotate(spin);ctx.scale(w,h)
 let g=ctx.createRadialGradient(0,0,0,0,0,1)
 g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00')
 ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()
}
function halo(ctx,x,y,w,h,col){
 ctx.save();ctx.globalCompositeOperation='screen';soft(ctx,x,y,w,h,col);ctx.restore()
}
function shadow(ctx,x,y,w,h){
 soft(ctx,x+w*.11,y+6,w*.75,h*1.18,'#1d0e0bd5',.09)
 soft(ctx,x,y+2,w*.56,h*.66,'#1b0a07e0')
}
function makeLayer(n){
 const base=canvas2(1448*1.5,1086*1.5),g=base.getContext('2d')
 g.scale(1.5,1.5)
 g.imageSmoothingQuality='high'
 g.drawImage(n===3?img.elbow:img.floor,0,0,1448,1086)
 const tables=room(n).rects.filter(b=>!b.end).sort((a,b)=>a.y-b.y||a.x-b.x)
 const tt=[]
 tables.forEach((b,i)=>{
  const A=frameList[i],x=X(b.x),y=Y(b.y),w=PX*b.w*1.03,h=A.height*w/A.width,foot=y+PY*b.h*.43
  tt.push({a:A,x,y,w,h,foot})
  shadow(g,x,y+8,w,84)
  for(let f of [-.46,-.31,.31,.46])soft(g,x+w*f,foot-6,30,13,'#190802ec')
 })
 const under=canvas2(base.width,base.height)
 under.getContext('2d').drawImage(base,0,0)
 const repaint=key=>{
 g.drawImage(under,0,0,1448,1086)
 const drawTable=({a,x,y,w,h,foot},i)=>{
  const pose=Number(key[i])
  if(pose){const change=altGuests[pose][i];h=h*change.height/a.height;a=change}
  g.save()
  g.shadowColor='#23110762';g.shadowOffsetY=9;g.shadowOffsetX=5;g.shadowBlur=11
  g.drawImage(a,x-w/2,foot-h,w,h)
  g.restore()
 }
 tt.forEach(drawTable)
 const side=g.createLinearGradient(0,0,1448,0)
 ;[[0,'#1a0b0e30'],[.13,'#311a1346'],[.28,'#5e281425'],[.43,'#81271400'],[.56,'#51181200'],[.78,'#28112137'],[1,'#29131657']].forEach(v=>side.addColorStop(...v))
 g.fillStyle=side;g.fillRect(0,0,1448,1086)
 // Cast window light over tables and floor in the same direction.
 g.save();g.globalCompositeOperation='screen'
 for(let i=0;i<3;i++){
  let a=246+i*245
  const shine=g.createLinearGradient(125,a,671,a+269)
  shine.addColorStop(0,'#fece7226');shine.addColorStop(.45,'#ffc56718');shine.addColorStop(1,'#e89a4a00')
  g.fillStyle=shine
  for(let h of [0,17,61,82]){
   g.beginPath();g.moveTo(133,a+h);g.lineTo(707,a+h+291);g.lineTo(707,a+h+(h%2?327:301));g.lineTo(133,a+h+(h%2?36:10));g.fill()
  }
 }
 g.restore()
 halo(g,685,554,325,519,'#ee95271a')
 }
 layers[n]={base,tt,repaint,last:''}
}
function steam(x,y,size,m,clock){
 const tm=clock*.64+m
 c.save();c.globalCompositeOperation='screen'
 for(let j=0;j<4;j++){
  const f=(tm+j*.25)%1,k=1-f
  const dx=size*(.1*sin(7*f+tm+j)+.13*(j-1.5)+f*f*.33),dy=size*f
  c.globalAlpha=.21*sin(f*PI)
  soft(c,x+dx,y-dy,size*(.13+.16*f),size*.37,'#fff0c5c8',sin(f*5)*.34)
 }
 for(let i=0;i<2;i++){
  const dx=x+size*(i-.5)*.14,s=sin(tm*4+1.9*i)
  let g=c.createLinearGradient(dx,y,dx,y-size)
  g.addColorStop(0,'#ffe4bb00');g.addColorStop(.28,'#fff4d5b2');g.addColorStop(1,'#fff6cd00')
  c.globalAlpha=.37;c.strokeStyle=g;c.lineWidth=size*.024;c.lineCap='round'
  c.beginPath();c.moveTo(dx,y);c.bezierCurveTo(dx+s*size*.42,y-size*.34,dx-s*size*.49,y-size*.54,dx+(s+.72)*size*.26,y-size*1.04);c.stroke()
 }
 c.restore()
}
function worldLight(t){
 halo(c,924,147,154,134,'#ff781648')
 halo(c,245,72,98,105,'#ff872e46');halo(c,1306,42,85,95,'#ff632c44')
 halo(c,1334,278,102,143,'#ff872841')
 steam(973,116,130,1,t);steam(346,60,82,2,t)
 for(let i=0;i<46;i++){
  const f=(.13711*i+t*.034)%1
  let x=(i*176.331)%1086+144+14*sin(4*f+i),y=983-f*836
  const k=sin(f*PI)*(.58+.4*cos(i+t*1.4))
  c.save();c.globalAlpha=k*.72;oval(c,x,y,i%4===0?1.95:1,i%4===0?1.33:1,'#ffffca',-.4);c.restore()
 }
 const points=[[-8,91],[51,96],[69,75],[60,85],null,[65,70]]
 layers[p.level].tt.forEach(({x,foot},i)=>{
  if(points[i])steam(x+points[i][0],foot-points[i][1],53+(i%2)*17,i,t)
 })
}
function placeStool(b){
 const x=X(b.x),y=Y(b.y)
 shadow(c,x,y+4,80,36)
 c.drawImage(img.stool,x-39,y-66,78,93)
}
function painter(x,y,w,h,angle,clr){
 c.save();c.translate(x,y);c.rotate(angle);c.fillStyle=clr
 c.beginPath();c.moveTo(-w,0);c.quadraticCurveTo(w*.63,-h*1.64,w,0);c.quadraticCurveTo(w*.47,1.56*h,-w,0);c.fill()
 c.restore()
}
const stageNames=['大厅','窄道','急转角'],stamps=['壹','贰','叁']
const ink='#461d13',scarlet='#ad321b',ivory='#ffedc2'
function lettering(s,x,y,size,fill=ink,align='center',shine=false){
 c.save();c.font=size+'px Man, STKaiti, KaiTi, serif';c.textBaseline='middle';c.textAlign=align
 if(shine){c.shadowBlur=4*scale;c.shadowColor='#260c04';c.shadowOffsetY=2*scale}
 c.fillStyle=fill;c.fillText(s,x,y);c.restore()
}
function link(id,title,x,y,w,h){buttons.push({id,title,x,y,w,h});return hover===id}
function plank(id,s,x,y,w,h,size){
 c.save()
 let hot=link(id,s,x-w/2,y-h/2,w,h)
 c.translate(x,y-(hot?2:0))
 c.shadowBlur=5*scale;c.shadowOffsetY=3*scale;c.shadowColor='#160604ae'
 c.drawImage(img.wood,-w*.53,-h*.55,w*1.06,h*1.1)
 c.shadowColor='transparent'
 lettering(s,0,2,size,hot?scarlet:ink)
 c.restore()
}
function tape(x,y,w,h){
 c.save();c.shadowBlur=10*scale;c.shadowOffsetY=3*scale;c.shadowColor='#14050386'
 c.drawImage(img.note,x-w*.54,y-h*.56,w*1.08,h*1.12)
 c.restore()
}
function subtitle(s,y,k=27){
 const w=s.length*k*.95+84
 c.save();const g=c.createLinearGradient(W/2-w*.62,y,W/2+w*.62,y)
 ;[[0,'#16090500'],[.12,'#210e08cb'],[.89,'#210e08cb'],[1,'#210e0800']].forEach(v=>g.addColorStop(...v))
 c.fillStyle=g;c.fillRect(W/2-w*.62,y-k*.88,w*1.24,k*1.78)
 lettering(s,W/2,y+1,k,ivory,'center',true)
 c.restore()
}
function styleText(key,s,x,y,size,w){
 let yes=link(key,s,x-w/2,y-23,w,46)
 lettering(s,x,y+1,size,yes?'#ffb761':ivory,'center',true)
}
function mobileTitle(){
 const k=min(W/941*1.009,H/1672),w=k*941,h=k*1672,x=(W-w)/2,y=(H-h)*.13
 const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#301c13');g.addColorStop(.5,'#482519');g.addColorStop(1,'#1c0d08')
 c.fillStyle=g;c.fillRect(0,0,W,H)
 c.drawImage(img.portrait,x,y,w,h)
 let end=y+h
 const shade=c.createLinearGradient(0,y+h*.76,0,end)
 shade.addColorStop(0,'#1d0e0900');shade.addColorStop(1,'#1d0e09eb')
 c.fillStyle=shade;c.fillRect(x,y+h*.76,w,h*.24)
 if(y>1){
  let g2=c.createLinearGradient(0,y,0,y+30);g2.addColorStop(0,'#301c13');g2.addColorStop(1,'#301c1300')
  c.fillStyle=g2;c.fillRect(x,y,w,30)
 }
 steam(W/2,y+.433*h,w*.18,.23,t)
 styleText('lab','惯性微台',106,65,27,170)
 styleText('book','手记',W/2,65,27,102)
 const cy=H-min(203,max(117,H*.141))
 const z=min(1.11,W/570,H/970)
 soft(c,W/2,cy+34,295,144,'#1b0906b7')
 plank('go','端起第一碗',W/2,cy,251*z,82*z,34*z)
 styleText('music',sound.volume?'关声':'开声',W-74,65,27,136)
 styleText('watch','看他跑一趟',W/2-80,cy+84,26,174)
 styleText('menu','挑一关',W/2+93,cy+84,26,133)
 lettering('·',W/2+21,cy+84,29,ivory)
}
function opening(){
 if(W/H<.94)return mobileTitle()
 const standard=W/H<1.8
 const z=standard?W/1672:H/941
 const h=z*941,w=z*1672,v=standard?(H-h)/2:0,u=(W-w)*.5
 c.save()
 const zoom=max(W/1672,H/941)
 c.drawImage(img.A,(W-zoom*1672)*.5,(H-zoom*941)*.5,1672*zoom,941*zoom)
 c.fillStyle='#1a0d0bf3';c.fillRect(0,0,W,H)
 c.drawImage(img.A,u,v,w,h)
 c.translate(u,v);c.scale(z,z)
 for(let j=0;j<29;j++){
  const f=(j*31.7+t*.054)%1
  const x=388+((j*110.43)%1251),y=888-f*808
  c.globalAlpha=.85*sin(PI*f);oval(c,x,y,1+j%3,1+(j%3)*.66,'#ffeac0')
 }
 c.globalAlpha=1;steam(816,360,137,0,t)
 c.restore()
 {
  const mx=u+209*z,my=v+761*z
  soft(c,mx,my+75*z,339*z,136*z,'#1e0a03d6')
  plank('go','端起第一碗',mx,my,284*z,92*z,41*z)
  styleText('watch','看他跑一趟',u+129*z,my+99*z,30*z,181*z)
  lettering('·',u+229*z,my+100*z,32*z,ivory)
  styleText('menu','挑一关',u+309*z,my+99*z,30*z,132*z)
  styleText('music',sound.volume?'关声':'开声',u+w-95*z,v+55*z,25*z,100*z)
  styleText('lab','惯性微台',u+w-397*z,v+55*z,26*z,141*z)
  styleText('book','手记 Tab',u+w-233*z,v+55*z,25*z,136*z)
  lettering('格物工坊   ·   小满饭庄',u+w-42*z,v+h-35*z,25*z,'#ffedc8','right',true)
 }
}
function crossSection(){
 c.save();c.lineWidth=1.75
 function box(x,y,w,h,color){
  c.fillStyle=color+'24';c.strokeStyle=color;c.beginPath();c.rect(X(x-w/2),Y(y-h/2),w*PX,h*PY);c.fill();c.stroke()
 }
 for(const b of boxes(p))box(b.x,b.y,b.w,b.h,b.mobile?'#ff674d':'#ffe7a9')
 const [gx,gy]=p.layout.goal
 c.strokeStyle='#b5ffd9';c.beginPath();c.ellipse(X(gx),Y(gy),PX*.65,PY*.65,0,0,TAU);c.stroke()
 if(p.shift)box(p.x,p.y,2*RX,2*RY,'#7cffda')
 box(p.x+p.shift,p.y,2*RX,2*RY,p.shift?'#ff604a':'#7cffda')
 c.restore()
}
function camera(){
 if(lens)return lens
 const front=W/H,zoom=focus?1.56:1
 const visW=min(1448,1086*front,max(745,front*774))/zoom
 const w=visW,h=w/front,px=X(p.x),py=Y(p.y)
 const aim=p.level===3?clamp((p.y-5.63)/1.38,0,1):0
 const aside=clamp(.5*w-200,0,202)
 let xx=clamp(px+aim*clamp(932-px,0,aside),w/2,1448-w/2)
 let yy=clamp(py-.182*h,h/2,1086-h/2)
 if(h<505)yy=clamp(py-118,h/2,1086-h/2)
 return {x:xx-w/2,y:yy-h/2,k:W/w}
}
function renderHall(){
 const {k,x,y}=camera(),T=freeze?0:t,layer=layers[p.level],base=layer.base
 const stamp=tableKey()
 if(layer.last!==stamp){layer.repaint(stamp);layer.last=stamp}
 c.save();c.scale(k,k);c.translate(-x,-y)
 c.drawImage(base,0,0,1448,1086)
 worldLight(T)
 const ch=p.level===3?stool(p.tick*DT):null
 const stoolNear=ch&&ch.y>p.y-.38&&p.x<ch.x&&p.x>ch.x-2
 if(ch&&!stoolNear&&ch.y<p.y+.08)placeStool(ch)
 const l3=p.level===3
 let goalX=l3?1286:743,goalY=l3?692:1026
 halo(c,goalX,goalY,73,47,'#fff3b1'+Math.round(87+sin(T*4)*41).toString(16))
 if(p.state!=='done'){
  const u=(T*.48)%1
  c.save();c.globalAlpha=.62*sin(u*PI)
  painter(goalX+18,goalY-8,9,2,0,'#ffffd0')
  painter(goalX+18,goalY-8,11,1.5,PI*.5,'#ffffd0');c.restore()
 }
 const frame=drawWaiter(T)
 if(ch&&(stoolNear||ch.y>=p.y+.08))placeStool(ch)
 if(view)crossSection()
 c.restore()
 if(!renderingTrial&&x<30&&!view&&W>900){
  c.save();c.globalAlpha=.79
  c.drawImage(img.twig,-42,-61,212,266);c.restore()
 }
 if(view&&!clearArt&&!renderingTrial&&W>880){
  const label='汤面 '+p.angle.toFixed(1)+'°　过道 '+(p.layout.gap*2).toFixed(2)+' 米　托盘 '+(RX*2).toFixed(2)+' 米'
  subtitle(label,H-41,23)
 }
 return frame
}
function hud(){
 if(clearArt&&screen==='play')return
 const narrow=W<850
 let a=stamps[p.level-1],b=stageNames[p.level-1]
 const wx=narrow?159:177
 tape(wx/2+21,54,wx,66)
 lettering(a,wx*.374,55,30,scarlet)
 lettering(b,wx*.77,55,28,ink)
 link('levels','三关平面',18,17,wx+4,79)
 plank('pause','歇脚',W-80,52,118,55,26)
 styleText('studyX',view?'收起 X':'剖面 X',W-212,52,23,112)
 if(!narrow)styleText('book','手记 Tab',W-352,52,23,127)
 if(!cfg.blind&&!view)subtitle('稳当 '+(p.state==='spill'?0:max(1,100-8*p.events.filter(e=>e.k==='wall').length-3*p.events.filter(e=>e.k==='edge').length))+' 分',52,23)
 if(screen==='pause')return
 if(view){lessonHUD();return}
 if(caption&&!view&&p.state!=='ready'&&performance.now()<sound.until){subtitle(sound.sub,H-46,25)}
 if(p.state==='ready'&&!automatic&&!view){
  subtitle(narrow?'向下拖，停在招手的客人跟前':'按住 ↓ 或向下拖动，提前松手，给船娘上汤',H-55,narrow?24:28)
 }else if(p.state==='done'||p.state==='spill'){
  if(ended>(p.state==='done'?.86:1.07)||freeze){
   const ok=p.state==='done',lastOne=p.level===3
   const x=W/2,cy=H*.207
   tape(x,cy,min(424,W*.86),145)
   lettering(ok?(lastOne?'转过来啦！':'好嘞，上汤！'):'哎呀，洒了！',x+7,cy-17,40,ok?'#1d5142':scarlet)
   lettering(ok?'稳稳当当，一滴没少':(p.events.some(e=>e.k==='wall')?'碰了边，离桌角远半步':'急停汤往前，松手早半步'),x+9,cy+28,22)
   plank('next',ok?(lastOne?'回饭庄':'下一关'):'再来一碗',x,cy+112,193,65,29)
  }
 }else if(automatic&&!view&&(!caption||performance.now()>=sound.until)){
  subtitle(compare===3?'补救晚一步　·　越界后 91.7 毫秒':compare===4?'稳稳接住　·　越界后 83.3 毫秒':compare===1?'试一试　·　凳子还没退就转':compare===2?'试一试　·　等凳子退开再转':'看阿满跑一趟　·　按方向键或拖动接管',H-47,22)
 }
 if(hand&&hand.follow){touchAim();return}
 if(hand){
  c.save()
  c.globalAlpha=.66;c.strokeStyle='#ffebbb';c.lineWidth=2.5
  c.beginPath();c.arc(hand.ox,hand.oy,50,0,TAU);c.stroke()
  let [u,v]=input(),l=max(1,norm(u,v))
  oval(c,hand.ox+u/l*46,hand.oy+v/l*46,16,16,ivory)
  c.restore()
 }
}
function pauseSheet(){
 c.fillStyle='#1c0e0a95';c.fillRect(0,0,W,H)
 let cx=W/2,cy=H/2
 const ww=min(820,W*.96),k=ww/820
 tape(cx,cy,ww,621*k)
 lettering('小满饭庄',cx+41,cy-170*k,48*k)
 ;['大厅','窄道','急转角'].forEach((str,i)=>plank('to'+(i+1),str,cx+(i-1)*178*k+37,cy-94*k,170*k,67*k,31*k))
 for(let [id,title,dx] of [['fast','抢转',-190],['wait','晚转',-64],['miss','失手',64],['catch','救回',190]]){
  const xx=cx+31+dx*k;lettering(title,xx,cy-14*k,28*k,id==='fast'||id==='miss'?scarlet:'#24564a')
  link(id,title,xx-58*k,cy-40*k,116*k,68*k);lettering(({fast:'J',wait:'K',miss:'U',catch:'I'})[id],xx,cy+17*k,19*k)
 }
 lettering('方向键走 · 松手滑行 · 反向急停容易洒',cx+37,cy+57*k,21*k)
 lettering('拖动走　R 重来　X 碰撞　C 字幕　B 配乐',cx+37,cy+89*k,21*k)
 for(let [j,id,title] of [[0,'levels','三关平面'],[1,'book','试玩手记'],[2,'lab','惯性微台']]){
   let x=cx+30+(j-1)*157*k
   lettering(title,x,cy+203*k,21*k,scarlet)
   link(id,title,x-75*k,cy+183*k,150*k,43*k)
 }
 if(progress){
  for(let [i,id,name] of [[0,'home','首页'],[1,'music',sound.volume?'关声':'开声'],[2,'retry','重来'],[3,'resume','接着走']]){
   let x=cx+36+(i-1.5)*132*k
   lettering(name,x,cy+148*k,29*k,i===3?scarlet:ink)
   link(id,name,x-65*k,cy+119*k,130*k,55*k)
  }
 }else{
  lettering('回首页',cx+133*k,cy+148*k,30*k,scarlet)
  lettering(sound.volume?'关声':'开声',cx-77*k,cy+148*k,30*k,ink)
  link('music','声场',cx-153*k,cy+119*k,150*k,55*k)
  link('home','回首页',cx+34*k,cy+119*k,200*k,56*k)
 }
}
function syncButtons(){
 let now=JSON.stringify(buttons)
 if(now===bounds)return
 bounds=now
 const old=[...hit.children]
 buttons.forEach(({title,id,x,y,w,h},i)=>{
  let el=old[i]
  if(!el){el=document.createElement('button');hit.append(el)}
  el.setAttribute('aria-label',title);el.dataset.id=id
  el.style.cssText='left:'+x/W*100+'%;top:'+y/H*100+'%;width:'+w/W*100+'%;height:'+h/H*100+'%'
 })
 old.slice(buttons.length).forEach(b=>b.remove())
}
function draw(){
 c.setTransform(scale,0,0,scale,0,0);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='medium'
 buttons=[]
 let frame=-1
 if(studying){pageArt(studying);syncButtons();return frame}
 if(screen==='title'||(screen==='pause'&&!progress))opening()
 else if(p.state==='done'&&p.level===3&&ended>=.47&&!view)closing()
 else{frame=cfg.gray&&view?gamePaper():renderHall();hud()}
 if(screen==='pause'){buttons=[];pauseSheet()}
 syncButtons()
 return frame
}
function resize(){
 const factor=clamp(devicePixelRatio||1,1,2)
 canvas.width=Math.round(innerWidth*factor);canvas.height=Math.round(innerHeight*factor)
 const ratio=canvas.width/canvas.height
 W=ratio>1.23?max(1190,ratio*832):max(595,ratio*960);H=W/ratio;scale=canvas.width/W
}
function reset(){keys.clear();hand=null;acc=0;last=0;hover=''}
function begin(n=1,aut=false){
 studying='';owner=false;frozenX=false;cfg.gray=false
 reset();screen='play';progress=n;p=make(n);ended=0;t=0;automatic=aut;clearArt=false;compare=0;resetMotion()
 sequence=solution(n).map(a=>[...a]);sound.clear();sound.pause(false)
}
function action(id){
 if(turnPage(id)){draw();return}
 switch(id){
 case 'miss':edgeRun(3);break
 case 'catch':edgeRun(4);break
 case 'fast':stageRun(1);break
 case 'wait':stageRun(2);break
 case 'go': begin();break
 case 'watch':begin(1,true);break
 case 'menu':case 'pause':case 'resume':
  reset();screen=screen==='pause'?(progress?'play':'title'):'pause';sound.pause(screen==='pause');break
 case 'home':reset();progress=0;screen='title';sound.pause(false);clearArt=false;break
 case 'next':if(p.state==='spill')begin(p.level);else if(p.level<3)begin(p.level+1,automatic);else action('home');break
 case 'retry':begin(p.level);break
 case 'music':sound.start(sound.volume?0:5);sound.pause(screen==='pause');break
 default:if(id.startsWith('to'))begin(+id[2]);break
 }
 draw()
}
function input(){
 const x=+keys.has('r')-keys.has('l'),y=+keys.has('d')-keys.has('u')
 if(x||y)return [x,y]
 if(hand){
  if(hand.follow){
   const cam=camera()
   return Teaching.follow(p,(hand.x/cam.k+cam.x-724)/PX,(hand.y/cam.k+cam.y-234)/PY,cfg.direct?0:cfg.offset*.27)
  }
  const dx=hand.x-hand.ox,dy=hand.y-hand.oy
  return norm(dx,dy)<3.5?[0,0]:[dx/50,dy/50]
 }
 return [0,0]
}
function forward(n,axes){
 if(screen!=='play'||studying||frozenX)return
 for(let i=0;i<n;i++){
  t+=DT
  if(p.state==='spill'||p.state==='done'){ended+=DT;rigStep();continue}
  let v=axes
  if(!v&&automatic&&sequence.length){
   const a=sequence[0];v=a.slice(1)
   if(--a[0]===0)sequence.shift()
  }
  let ne=p.events.length
  step(p,...(v||input()))
  inputMotion();for(let j=ne;j<p.events.length;j++){actionBeat(p.events[j]);traceHit(p.events[j]);av(p.events[j].k)};rigStep()
 }
}
function loop(now){
 const dt=last?clamp((now-last)/1000,0,.05):0;last=now
 if(!document.hidden&&!manual&&!stabilise()){
  if(screen==='play'){
   acc+=dt
   let n=Math.floor(acc/DT);acc-=n*DT;forward(n)
  }else if(screen==='title')t+=dt
  if(screen!=='pause')draw()
 }
 raf=requestAnimationFrame(loop)
}
const dirKeys={ArrowDown:'d',KeyS:'d',ArrowUp:'u',KeyW:'u',KeyA:'l',KeyD:'r',ArrowLeft:'l',ArrowRight:'r'}
function controls(){
 register(hit,'click',e=>{if(e.target.dataset.id){e.target.blur();action(e.target.dataset.id)}})
 register(hit,'pointerover',e=>hover=e.target.dataset.id||'')
 register(hit,'pointerout',()=>hover='')
 register(window,'keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey)return
  const k=e.code
  if(e.target.tagName==='BUTTON'&&(k==='Space'||k==='Enter'))return
  if(k==='Tab'){e.preventDefault();if(!e.repeat)switchPage(studying?'':'book');return}
  if(studying){if(k==='Escape')action('back');return}
  if(dirKeys[k]){
   e.preventDefault()
   if(screen==='title')begin()
   if(screen==='play'){automatic=false;owner=true;compare=0;keys.add(dirKeys[k])}
   return
  }
  if(e.repeat)return
  if(['Digit1','Digit2','Digit3'].includes(k))begin(+k.at(-1))
  if(k==='Escape'){if(view)toggleX();else action(screen==='title'?'menu':'pause')}
  if(k==='KeyR'&&progress)begin(p.level)
  if(k==='KeyM')action('music')
  if(k==='KeyU')edgeRun(3)
  if(k==='KeyI')edgeRun(4)
  if(k==='KeyB'){sound.toggleScore();sound.sub=sound.song?'配乐已开':'配乐已关';sound.until=performance.now()+1000}
  if(k==='KeyJ')stageRun(1)
  if(k==='KeyK')stageRun(2)
  if(k==='KeyC')caption=!caption
  if(k==='KeyX'&&screen==='play')toggleX()
  if(k==='KeyH'&&screen==='play'){clearArt=!clearArt;if(clearArt&&view){toggleX();clearArt=true}}
  if(k==='KeyV')focus=!focus
  if(k==='Space'||k==='Enter'){
   e.preventDefault()
   if(screen==='title')begin()
   else if(screen==='pause')action('resume')
   else if(p.state==='done'||p.state==='spill')action('next')
   else action('pause')
  }
  draw()
 })
 register(window,'keyup',e=>keys.delete(dirKeys[e.code]))
 register(window,'resize',()=>{resize();draw()})
 register(window,'blur',reset)
 register(document,'visibilitychange',()=>{
  reset();sound.pause(document.hidden||screen==='pause')
  if(document.hidden&&screen==='play'&&p.state==='walk')action('pause')
 })
 register(canvas,'pointerdown',e=>{
  if(e.button||!e.isPrimary||studying||frozenX)return
  if(screen==='pause'){action('resume');return}
  if(screen==='title'){begin();return}
  if(p.state==='spill'||p.state==='done'){action('next');return}
  automatic=false;owner=true;compare=0
  canvas.setPointerCapture(e.pointerId)
  let x=e.clientX*W/innerWidth,y=e.clientY*H/innerHeight
  hand={ox:x,oy:y,x,y,id:e.pointerId,follow:cfg.circle||(e.pointerType==='touch'&&x>W*.30)}
 })
 register(canvas,'pointermove',e=>{
  if(!hand||e.pointerId!==hand.id)return
  hand.x=e.clientX*W/innerWidth;hand.y=e.clientY*H/innerHeight
 })
 for(let ev of ['pointerup','pointercancel','lostpointercapture'])register(canvas,ev,e=>{if(hand?.id===e.pointerId)hand=null})
}
async function init(){
 await Promise.all([document.fonts.load('32px Man'),...Object.entries(encoded).map(async([k,v])=>{
  const a=img[k]=new Image();a.src=v;await a.decode()
 })])
 split();moreCels();buildPoses();resetMotion();for(let i=1;i<=3;i++)makeLayer(i)
 resize();startInput()
 if(q.has('level'))begin(clamp(parseInt(q.get('level'))||1,1,3),q.has('watch'))
 if(q.has('xray')){if(!progress)begin(1);toggleX()}
 if(q.has('book'))switchPage('book')
 if(q.has('levels'))switchPage('levels')
 if(['four-states','levels-topdown','touch-compare','xray-hitbox'].includes(q.get('plate')))studying=q.get('plate')
 document.getElementById('boot').remove()
 draw();raf=requestAnimationFrame(loop)
 window.__TRAY_R2__={begin,action,draw,forward,telemetry(){return {level:p.level,screen,state:p.state,tick:p.tick,angle:p.angle,x:p.x,y:p.y,events:p.events.map(e=>({...e})),automatic,frame:draw(),width:canvas.width,height:canvas.height,active:input(),guests:motionData.moods.slice(),endingTime:ended}}}
}
window.ready=false
window.__TRAY__={get p(){return p},get mode(){return studying||screen},get settings(){return {...cfg,xray:view,paused:stabilise()}},get input(){return input()},action,draw,advance:forward,setLevel:begin,
  dispose:shutdown,remount:async()=>{await shutdown();return resumeMount()},
  telemetry:()=>({backend:'Canvas2D',frames:+!!raf,disposed:controller?.signal.aborted,buttons:hit.children.length,buffer:[canvas.width,canvas.height],audio:sound.ctx?.state||'closed'}),
  restart:()=>begin(p.level),showPlate:k=>switchPage(k)}
init().then(()=>window.ready=true).catch(e=>{console.error(e);document.getElementById('boot').textContent='画面加载失败，请用浏览器打开完整文件'})
