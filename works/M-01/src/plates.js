import {tokens,cubic,controls,solar,poisson} from './design.js'
export function surface(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h
 return c.getContext('2d')
}
const tau=2*Math.PI
const cn='"Noto Serif CJK SC","Source Han Serif SC","Songti SC","WenQuanYi Zen Hei",serif'
const mono='"SFMono-Regular",ui-monospace,Menlo,Consolas,monospace'

export function table(c,k,xray){
 const d=c.canvas.width,u=d/1200
 c.resetTransform();c.clearRect(0,0,d,d);c.scale(u,u)
 const s=tokens(k),light=k.themePreset===1&&!xray,blue=k.themePreset===2&&!xray
 const t=xray?'#9cc5ea':light?'#8f6a34':blue?'#d8b97c':'#deb574'
 c.save();c.beginPath();c.arc(600,600,600,0,tau);c.clip()
 // 石台底色 + 径向石纹包浆（Patina）
 const bg=c.createRadialGradient(540,520,30,600,600,610)
 if(xray){bg.addColorStop(0,'#132f48');bg.addColorStop(1,'#0b1d2d')}
 else if(light){bg.addColorStop(0,'#eae4d6');bg.addColorStop(.72,'#ddd5c4');bg.addColorStop(1,'#cfc5b2')}
 else if(blue){bg.addColorStop(0,'#1c304f');bg.addColorStop(.72,'#14233b');bg.addColorStop(1,'#0e192b')}
 else{bg.addColorStop(0,'#27272c');bg.addColorStop(.68,'#1e1e23');bg.addColorStop(1,'#15161a')}
 c.fillStyle=bg;c.fillRect(0,0,1200,1200)
 // 细微矿物颗粒与磨损包浆
 let rand=75
 for(let j=0;j<72000;j++){
  rand=(Math.imul(16807,rand)>>>0)
  const px=rand%1200,py=(rand>>>13)%1200
  c.fillStyle=light?(j%2?'#5b4b3818':'#ffffff30'):(j%2?'#03030740':'#d8ccb01c')
  c.fillRect(px,py,.9,.9)
 }
 // 建筑测绘细网格与同心标尺圈
 const ring=(x,y,r,col,weight)=>{c.beginPath();c.arc(x,y,r,0,tau);c.strokeStyle=col;c.lineWidth=weight;c.stroke()}
 for(let i=0;i<13;i++){
  c.beginPath();c.lineWidth=.75;c.strokeStyle=t+(light?'30':'2a')
  c.moveTo(i*100,0);c.lineTo(i*100,1200);c.moveTo(0,i*100);c.lineTo(1200,i*100);c.stroke()
 }
 // 主轴十字铜线
 c.beginPath();c.lineWidth=1.1;c.strokeStyle=t+(light?'55':'4a')
 c.moveTo(600,90);c.lineTo(600,1110);c.moveTo(90,600);c.lineTo(1110,600);c.stroke()
 // 真 Bridson 泊松圆盘点阵
 const pts=poisson(1200,1200,k.poissonRadius).filter(([x,y])=>Math.hypot(x-600,y-600)<499)
 for(const [x,y] of pts){
  if(xray)ring(x,y,k.poissonRadius*.5,'#9dd7ff86',.8)
  c.fillStyle=xray?'#b5e6ff':t+(light?'9a':'8c');c.beginPath();c.arc(x,y,xray?2.1:1.4,0,tau);c.fill()
 }
 for(let [r,w,a] of [[597,3.5,'fe'],[591,1.1,'ee'],[564,1,'bd'],[516,1.1,'ce'],[510,1,'66'],[340,1,'4a'],[212,1,'4a']])ring(600,600,r,t+a,w)
 // 360° 铜嵌刻度盘
 c.translate(600,600);c.textAlign='center';c.font='600 15px '+mono
 for(let i=0;i<360;i++){
  c.fillStyle=i%30===0?s.accent:t
  c.fillRect(-.7,-590,i%10===0?2.1:1,i%10===0?24:i%5===0?16:8)
  if(i%10===0)c.fillText(String(i).padStart(3,'0'),0,-538)
  c.rotate(tau/360)
 }
 c.restore();return pts
}

export function plate(c,k,xray){
 const s=tokens(k),u=c.canvas.width/900,h=1020
 const light=k.themePreset===1&&!xray,blue=k.themePreset===2&&!xray
 const ink=xray?'#c4e4ff':light?'#231b17':blue?'#e6f2ff':'#f6eddd'
 const muted=xray?'#84b9df':light?'#6a5d4f':blue?'#92b2d8':'#bfb39e'
 const accent=xray?'#7bf5e1':s.accent
 const gold=xray?'#f5cb85':s.gold
 const faint=xray?'rgba(155,212,255,0.08)':light?'rgba(60,46,34,0.08)':'rgba(245,235,218,0.065)'
 c.resetTransform();c.clearRect(0,0,c.canvas.width,c.canvas.height);c.scale(u,u)
 const line=(x,y,X,Y,col=muted,w=1,dash=[])=>{c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.lineWidth=w;c.setLineDash(dash);c.strokeStyle=col;c.stroke();c.setLineDash([])}
 const rect=(x,y,w,H,color)=>{c.fillStyle=color;c.fillRect(x,y,w,H)}
 const text=(x,y,v,sz,color=ink,f=mono,weight='400',align='left')=>{c.fillStyle=color;c.textAlign=align;c.font=weight+' '+sz+'px '+f;c.fillText(v,x,y);c.textAlign='left'}

 // 主题响应底板：玄黑暗玻 / 宋瓷宣纸灯箱 / 瑞士蓝图 / X 光遥测
 const g=c.createLinearGradient(0,0,820,1080)
 if(xray){g.addColorStop(0,'#133452ee');g.addColorStop(.5,'#0e2234e4');g.addColorStop(1,'#091624e8')}
 else if(light){g.addColorStop(0,'#faf6edee');g.addColorStop(.55,'#f1eadce8');g.addColorStop(1,'#e6ddcce6')}
 else if(blue){g.addColorStop(0,'#142747ee');g.addColorStop(.55,'#0f1e38e6');g.addColorStop(1,'#0a1528e8')}
 else{g.addColorStop(0,'#222328ee');g.addColorStop(.52,'#17181de6');g.addColorStop(1,'#101116e8')}
 rect(0,0,900,h,g)

 // 纸张/磨砂玻璃细微包浆纹理（确定性种子）
 let seed=901
 for(let i=0;i<3600;i++){
  seed=Math.imul(16807,seed)>>>0
  const gx=seed%900,gy=(seed>>>11)%1020
  c.fillStyle=light?(i%2?'rgba(95,74,52,0.032)':'rgba(255,255,255,0.08)'):(i%2?'rgba(255,244,224,0.024)':'rgba(0,0,0,0.05)')
  c.fillRect(gx,gy,2.2,1.2)
 }

 // 建筑测绘底格与四隅黄铜角标
 for(let i=0;i<=20;i++)line(i*45,0,i*45,h,faint,1)
 for(let j=0;j<=22;j++)line(0,j*45,900,j*45,faint,1)
 for(const [x,y,dx,dy] of [[2,2,1,1],[898,2,-1,1],[2,h-2,1,-1],[898,h-2,-1,-1]]){
  line(x,y,x+dx*40,y,gold,3.2);line(x,y,x,y+dy*40,gold,3.2)
 }

 // 顶部版头：令牌朱砂印 + 题名
 rect(50,46,16,16,accent)
 text(80,62,'M — 01   /   09',21,muted,mono,'500')
 text(850,62,'SECTION  01 : 02',21,muted,mono,'500','right')
 text(48,148,'飞檐与字骨',64,ink,cn,'600')
 text(850,140,'EAVE  ×  GLYPH',27,gold,mono,'500','right')
 line(50,180,850,180,muted,1.3)

 // ===== 01 翼角 · 三次贝塞尔曲率梳 =====
 text(50,226,'01  翼角起翘',26,ink,cn,'600')
 text(850,224,'κ / CUBIC BÉZIER   t = '+k.curveTension.toFixed(2),20,muted,mono,'500','right')
 const X=x=>46+806*x,Y=y=>242+392*y
 const ctrl=controls(k).map(([x,y])=>[X(x),Y(y)])
 const [a,b,d,e]=ctrl
 line(48,a[1],852,a[1],muted,1,[6,7])
 // 抬升高度辅助虚线与右端标注
 line(e[0],a[1],e[0],e[1],gold,1.2,[4,5])
 // 曲率梳：外包络 + 法向梳齿
 const combPts=[]
 for(let j=0;j<=48;j++){
  const {x,y,dx,dy,curvature:v}=cubic(k,j/48),m=Math.hypot(dx*806,dy*392)||1,q=v*44
  const px=X(x),py=Y(y),qx=px-q*dy*392/m,qy=py+q*dx*806/m
  combPts.push([qx,qy])
  line(px,py,qx,qy,j%4===0?gold:muted,j%4===0?1.6:1)
 }
 c.beginPath();combPts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=gold+'88';c.lineWidth=1.4;c.stroke()
 // 控制柄切线
 line(...a,...b,accent,2.2,[6,4]);line(...d,...e,accent,2.2,[6,4])
 // 翼角主轮廓（双轨呼应屋檐厚度）
 c.beginPath();c.moveTo(a[0],a[1]+10);c.bezierCurveTo(b[0],b[1]+10,d[0],d[1]+9,e[0]-10,e[1]+15);c.strokeStyle=muted+'55';c.lineWidth=2;c.stroke()
 c.beginPath();c.moveTo(...a);c.bezierCurveTo(...b,...d,...e);c.strokeStyle=ink;c.lineWidth=5.5;c.stroke()
 // 端点方框 □ 与控制柄圆点 ●
 for(const [j,[x,y]] of ctrl.entries()){
  if(j===0||j===3){
   rect(x-9,y-9,18,18,ink);rect(x-5,y-5,10,10,light?'#f4efe6':'#14171d')
  }else{
   c.fillStyle=accent;c.beginPath();c.arc(x,y,8.5,0,tau);c.fill()
   c.strokeStyle=ink;c.lineWidth=1.5;c.stroke()
  }
  text(x+(j===3?-16:-13),y+(j===3?-20:36),'P'+j,19,j===0||j===3?ink:accent,mono,'600')
 }
 const k75=cubic(k,.75).curvature
 text(50,276,'κ(0.75) = '+k75.toFixed(3),19,gold,mono,'500','left')

 // ===== 02 宋体字骨解剖 · 同源曲线顿笔挑钩（81 : 108） =====
 line(50,596,850,596,muted,1.2)
 text(50,642,'02  宋体字骨 · 横竖比与同源顿笔',26,ink,cn,'600')
 text(850,640,'STROKE RATIO',20,muted,mono,'500','right')

 const ratio=k.strokeRatio,w=108*ratio
 const stemX=214,stemW=108,stemTop=674,stemBot=894
 // 1. 宋体竖画主干（带经典斜切入笔与顿角收笔，宽 108）
 c.save()
 c.fillStyle=light?'#261e1a':(xray?'#b7dcff':'#efe6d6')
 c.beginPath()
 c.moveTo(stemX-10,stemTop+12)
 c.lineTo(stemX+stemW*.68,stemTop-4)
 c.lineTo(stemX+stemW+16,stemTop+26)
 c.lineTo(stemX+stemW,stemTop+38)
 c.lineTo(stemX+stemW,stemBot-18)
 c.lineTo(stemX+stemW+10,stemBot)
 c.lineTo(stemX-10,stemBot)
 c.lineTo(stemX,stemBot-16)
 c.lineTo(stemX,stemTop+24)
 c.closePath()
 c.fill()

 // 2. 宋体横画（宽 w = 108 * strokeRatio）+ 右端经典宋刻三角顿笔山峰（上沿曲线严格同源采样 cubic(k, t)！）
 const barY=792-w*.5,barL=92,barMid=382,crestSpan=144
 const liftScale=54+78*k.curveTension
 c.fillStyle=accent
 c.beginPath()
 c.moveTo(barL,barY+w)
 c.lineTo(barL+4,barY)
 c.lineTo(barMid,barY)
 // 用与 01 翼角完全一致的三次贝塞尔方程绘制宋体横画右端起翘顿笔上脊！
 for(let i=1;i<=24;i++){
  const p=cubic(k,i/24)
  const u0=(p.x-.04)/.922,v0=Math.max(0,.71-p.y)
  c.lineTo(barMid+u0*crestSpan,barY-v0*liftScale*1.65)
 }
 // 经典宋刻明朝体锐利斜切收锋（自山峰顶点利落斜落至底基线）
 const peak=cubic(k,1)
 const pxEnd=barMid+((peak.x-.04)/.922)*crestSpan
 const pyEnd=barY-Math.max(0,.71-peak.y)*liftScale*1.65
 c.lineTo(pxEnd+46,barY+w*.86)
 c.quadraticCurveTo(pxEnd+36,barY+w,pxEnd+12,barY+w)
 c.lineTo(barL,barY+w)
 c.closePath()
 c.fill()

 // 叠绘横画顿笔上的微缩贝塞尔同源控制线与锚点 □ / ●（一眼看懂“飞檐＝字骨”！）
 const cpMini=controls(k).map(([cx,cy])=>[barMid+((cx-.04)/.922)*crestSpan,barY-Math.max(0,.71-cy)*liftScale*1.65])
 line(...cpMini[0],...cpMini[1],gold,1.8,[4,4])
 line(...cpMini[2],...cpMini[3],gold,1.8,[4,4])
 for(let j=0;j<4;j++){
  const [mx,my]=cpMini[j]
  if(j===0||j===3){rect(mx-5,my-5,10,10,ink);rect(mx-2.5,my-2.5,5,5,light?'#f4efe6':'#14171d')}
  else{c.fillStyle=gold;c.beginPath();c.arc(mx,my,4.5,0,tau);c.fill()}
 }
 c.restore()

 // 3. 精密工程尺寸标尺：左测横画厚、下测竖画宽 108
 line(54,barY,78,barY,gold,1.8);line(54,barY+w,78,barY+w,gold,1.8);line(66,barY,66,barY+w,gold,1.8)
 text(66,barY-14,w.toFixed(0),19,gold,mono,'600','center')
 line(stemX,stemBot+14,stemX+stemW,stemBot+14,gold,1.8)
 line(stemX,stemBot+7,stemX,stemBot+21,gold,1.8);line(stemX+stemW,stemBot+7,stemX+stemW,stemBot+21,gold,1.8)
 text(stemX+stemW/2,stemBot+39,'竖 108',18,muted,cn,'500','center')

 // 4. 右侧精密读数区：横竖比 + WCAG 2.2 实时对比度徽章
 text(850,730,'横 '+w.toFixed(1)+'  /  竖 108',26,muted,mono,'500','right')
 text(850,818,ratio.toFixed(2),78,ink,mono,'600','right')
 const pass=s.ratio>=4.5
 const badgeCol=pass?(xray?'#68ffe1':light?'#1f6f54':'#6dd5a6'):'#ff6f61'
 const bx=622,by=848,bw=228,bh=42
 c.strokeStyle=badgeCol;c.lineWidth=1.8;c.strokeRect(bx,by,bw,bh)
 c.fillStyle=badgeCol+(light?'1c':'18');c.fillRect(bx,by,bw,bh)
 text(bx+bw/2,by+28,(pass?'✓ WCAG ':'⚠ WCAG ')+s.ratio.toFixed(2)+' : 1',19,badgeCol,mono,'600','center')

 // ===== 底部汴京天文与令牌指纹栏 =====
 line(50,942,850,942,muted,1.2)
 const sun=solar(k.solarDeclination)
 text(50,986,'汴京 34.8° N  ·  α '+sun.angle.toFixed(2)+'°',22,ink,mono,'500')
 text(850,986,'H 2.40 m → '+sun.shadow.toFixed(3)+' m  ·  #'+s.tokenHash,21,gold,mono,'500','right')
}
