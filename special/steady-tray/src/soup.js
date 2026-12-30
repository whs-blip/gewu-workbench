// Optical response only. The R1 oscillator remains the sole source of danger and grace.
function advanceSurface(q){
 const k=p.state==='spill'?Math.exp(-ended*8):1
 for(const axis of ['x','y']){
   const v='v'+axis,load=p['s'+axis]*k
   q[v]+=DT*(530*(load-q[axis])-24*q[v])
   q[axis]+=DT*q[v]
 }
}
function garnish(x,y,r,rot){
 oval(c,x,y,r,.47*r,'#45532c',rot)
 oval(c,x,y-.18*r,.89*r,.41*r,'#91af40',rot)
 oval(c,x+.08*r,y-.21*r,.6*r,.215*r,'#d9db68',rot)
}
function pearl(x,y,r,phi,fat=1.45){
 oval(c,x,y,r*fat,r,'#c97019cf',phi)
 oval(c,x,y-.18*r,r*fat*.88,r*.83,'#ffc449e8',phi)
 oval(c,x-.16*r,y-.54*r,r*fat*.57,.32*r,'#fff6d2',phi)
}
function surface(x,y,r,clock){
 const a=motionData,q=a.fluid,drain=a.pour?smooth(ended/.33):0
 const sx=.64*p.sx+.36*q.x,sy=.64*p.sy+.36*q.y
 const theta=Math.atan2(sy,sx),dx=cos(theta),dy=sin(theta),amp=clamp(norm(sx,sy)/LIMIT,0,1.48)*(1-drain)
 const depth=clamp((r-22)*.03+.41,.31,.45),h=depth*r
 c.save();c.translate(x,y)
 c.save();c.beginPath();c.ellipse(0,0,r*.954,h*.965,0,0,TAU);c.clip()
 const light=c.createLinearGradient(-dx*r,-dy*h,dx*r,dy*h)
 light.addColorStop(0,'#8b3608aa');light.addColorStop(.39,'#ce680a44');light.addColorStop(.77,'#f29a1590');light.addColorStop(1,'#ffcd54ea')
 c.fillStyle=light;c.fillRect(-r,-h,r*2,h*2)
 if(drain>0){c.fillStyle='rgba(115,64,29,'+drain*.45+')';c.fillRect(-r,-h,r*2,h*2)}
 for(let i=0;i<14;i++){
   let tt=i*2.38+.05*clock,rad=.31+.45*abs(sin(17*i)),xx=r*(cos(tt)*rad+dx*amp*.19),yy=h*(sin(tt)*rad+dy*amp*.2)
   oval(c,xx,yy,.5+(i%4)*.41,.27+i%3*.22,i%3?'#ffdf76be':'#fff7c4a6')
 }
 for(let j=0;j<3;j++){
   let ang=1.75+2.45*j+sin(.7*clock)*.3
   garnish(r*(.49*cos(ang)+dx*amp*.24),h*(.48*sin(ang)+dy*amp*.21),r*.092,ang+.12*clock)
 }
 for(let j=0;j<3;j++){
   const f=(j+clock*1.42)%3/3
   c.beginPath();c.ellipse(r*dx*amp*.17,h*dy*amp*.2,r*(.3+.69*f),h*(.25+.66*f),-.09*dx*amp,theta+PI*.62,theta+PI*1.32)
   c.lineWidth=1.17-f*.74;c.strokeStyle='rgba(255,246,200,'+(1-f)*.84+')';c.stroke()
 }
 c.restore()
 if(amp>.18){
  const b=smooth((amp-.18)/1.2),height=r*(.036+amp*.16+b*.39)
  const path=(j,outer)=>{
    const z=theta+j*1.39,profile=Math.pow(Math.max(0,1-j*j),2)
    const R=.91+(outer?.03+b*.10:-.62)*profile
    const heightAt=outer?height*profile*(1+.136*sin(j*10+clock*13)+.096*sin(j*17+clock*7)):0
    return [r*R*cos(z)+dx*.15*heightAt,h*R*sin(z)-heightAt]
  }
  let z=c.createLinearGradient(0,dy*h-height,0,h*.7+dy*h)
  z.addColorStop(0,'#fff3aae1');z.addColorStop(.22,'#ffbd42e6');z.addColorStop(.62,'#e2811bb7');z.addColorStop(1,'#f5800e00')
  c.beginPath();for(let i=-22;i<=22;i++)c.lineTo(...path(i/22,true))
  for(let i=22;i>=-22;i--)c.lineTo(...path(i/22,false))
  c.fillStyle=z;c.fill()
  c.beginPath();for(let i=-19;i<=18;i++)c.lineTo(...path(i/22,true))
  c.lineWidth=.5+amp*.91;c.strokeStyle='#fff5c0ee';c.stroke()
  if(amp>.64){
   const v=smooth((amp-.52)/.88)
   for(let j=0;j<6;j++){
    const f=(clock*3+j*.434)%1,[xx,yy]=path(.67*sin(72*j),true)
    let lift=4*f*(1-f)*v
    const w=xx+lift*dx*(3+j),u=yy-lift*(j%2?6:13)
    pearl(w,u,(.57+j%4*.43)*(.4+lift),f*PI*dx-1.5,1.28)
   }
  }
 }
 c.restore()
}
function launch(u){
 const ang=max(.01,p.angle),nx=p.sx/ang,ny=p.sy/ang,r=u.cell.r*u.s
 const g=9.81*PX*Math.sqrt(1-S*S),speed=PX*(1.48+.58*clamp(ang/LIMIT,.5,1.7))
 const up=154,drop=clamp(u.y-u.by+9,125,170)
 const land=(up+Math.sqrt(up*up+2*g*drop))/g
 const l=motionData.pour={nx,ny,ox:u.bx+r*nx*.92,oy:u.by+r*.38*ny-8,speed,up,drop,g,land,seeds:[]}
 for(let i=0;i<73;i++){
   const h=up+sin(i*49)*68+sin(i*1221)*29
   l.seeds.push({h,m:.98+sin(i*83)*.25+.12*cos(i*12.34),d:sin(17.88*i)*68+17*cos(i*4.5),delay:(i%13)*.015,
    flight:(h+Math.sqrt(h*h+2*g*drop))/g,r:1+1.52*abs(cos(i*19.89)),onion:i===8||i===24||i===54})
 }
}
function pour(ground){
 const l=motionData.pour,{nx,ny,ox,oy,speed,up,drop,g,land}=l
 const point=(u,m=1,h=up,d=0)=>[ox+u*(nx*speed*m-ny*d),oy+u*((ny*speed*m+nx*d)*S-h)+g*u*u*.5]
 const [px,py]=point(land),time=ended,hit=time-land
 if(ground&&hit>0){
  const v=smooth(hit/.24),damp=Math.exp(-hit*4)
  soft(c,px,py+3,71*v,23*v,'#502014bd')
  c.beginPath()
  for(let j=0;j<66;j++){
   let a=TAU*j/65,r=1+.11*cos(11*a)+.08*cos(5*a)+.15*sin(3*a)
   c.lineTo(px+52*r*v*cos(a),py+16*r*v*sin(a))
  }
  const stain=c.createRadialGradient(px-5,py-5,1,px,py,53)
  stain.addColorStop(0,'#f6ac37ce');stain.addColorStop(.82,'#bc541594');stain.addColorStop(1,'#72270880')
  c.fillStyle=stain;c.fill();c.lineWidth=1.1;c.strokeStyle='#ffcc75a8';c.stroke()
  for(let j=0;j<2;j++){
    let f=(hit-j*.107)/.55
    if(f<=0||f>=1)continue
    c.beginPath();c.ellipse(px,py,62*smooth(f),21*smooth(f),0,0,TAU)
    c.strokeStyle='rgba(255,235,192,'+(1-f)*.85+')';c.stroke()
  }
  painter(px-17*v,py-v*6,12*v,1.2,-.062,'#ffe394')
  for(let j=0;j<13;j++){
    let q=TAU*j/13,xx=px+(15+hit*61)*cos(q),yy=py+(6+hit*32)*sin(q)
    if(hit<.3)painter(xx,yy-3,24*damp*abs(sin(j*75)),1.8*damp,-1.55+.9*cos(q),'#ffd259')
  }
 }
 if(!ground&&time<land+.268){
  const start=max(0,time-.268),stop=min(time,land),gap=stop-start
  // An asymmetric translucent sheet breaks into narrow filaments.
  const skin=(phase,edge)=>{
    const u=start+phase*gap,[x,y]=point(u),a=Math.atan2(ny*S*speed-up+g*u,nx*speed)
    const f=.24+.76*Math.pow(max(0,sin(phase*PI)),.64)
    const wide=(.77+.18*sin(33*u+28*phase)+.31*sin(42*u))*(1-.67*u)*f*min(1,25*gap)
    const bend=2.4*sin(37*u+.44*time)+edge*12*wide
    const stick=smooth((.145-u)/.145)
    const v=posePlace(motionData.id)
    return [x-sin(a)*bend+stick*(v.bx+nx*22-ox),y+cos(a)*bend+stick*(v.by+ny*9-8-oy)]
  }
  if(gap>.001){
   const [x,y]=skin(0,0),[X,Y]=skin(1,0)
   const amber=c.createLinearGradient(x,y,X+.01,Y)
   for(let [q,col] of [[0,'#dd680ed7'],[.2,'#ffb936de'],[.46,'#ffe7a07d'],[.7,'#f1901cce'],[.9,'#ffde7399'],[1,'#ffbe32dd']])amber.addColorStop(q,col)
   c.beginPath()
   for(let j=0;j<=40;j++)c.lineTo(...skin(j/40,-1))
   for(let j=40;j>=0;j--)c.lineTo(...skin(j/40,1))
   c.fillStyle=amber;c.fill();c.lineWidth=.96;c.strokeStyle='#ffd363e5';c.stroke()
   for(let j=0;j<9;j++){
    c.beginPath()
    for(let k=0;k<=14;k++)c.lineTo(...skin((j+k/14)/9,-.69+.38*sin(k*.26+j*7)))
    c.strokeStyle=j%2?'#fff6d5ea':'#fff3b9df';c.lineWidth=j%2?1.78:.77;c.stroke()
   }
  }
 }
 for(let [i,q] of l.seeds.entries()){
  const {flight,h,m,d,delay,r,onion}=q,u=time-delay
  if(u<0||ground!==(u>=flight))continue
  let [x,y]=point(min(flight,u),m,h,d),a=Math.atan2((ny*speed*m+nx*d)*S-h+g*u,nx*speed*m-ny*d)
  if(!ground){
   if(onion)garnish(x,y,4.2,23*u+i)
   else pearl(x,y,r,a,1.18+.32*sin(i*97))
  }else{
   let f=u-flight
   if(onion){garnish(x,y,3.8,23*flight+i);continue}
   oval(c,x,y,r*1.29,r*.61,'#a14e1198')
   oval(c,x-r*.49,y-.32*r,r*.73,r*.25,'#ffdb89cb')
   const hop=70+43*sin(i*55)
   if(f<2*hop/g)pearl(x+f*d*1.36,y-hop*f+.5*g*f*f,.72*r,a-1)
  }
 }
}
