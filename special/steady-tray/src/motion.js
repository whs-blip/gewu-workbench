/* R2.2 – Registered cels and action timing. The previous sim.js owns every rule. */
const altGuests=[[],[],[]]
function moreCels(){
 // Frame 2 and 3 share table feet with the original. Keep the tabletop registered.
 const floors=[[[19,0,623,380],[696,0,655,380],[12,317,657,456],[698,340,662,433],[9,749,663,396],[697,749,674,396]]]
 const boundaries=[
  [[0,378],[213,378],[297,364],[345,341],[450,341],[488,378],[682,378],[1020,378],[1068,349],[1191,349],[1210,378],[1374,378]],
  [[0,770],[222,771],[253,771],[362,769],[402,759],[462,756],[513,769],[680,770],[750,770],[808,752],[970,752],[1074,769],[1138,768],[1179,748],[1204,746],[1218,769],[1374,770]],
  [[0,377],[208,377],[284,354],[316,328],[354,326],[385,332],[430,341],[486,354],[520,377],[682,377],[1200,377],[1285,377],[1374,377]],
  [[0,773],[134,774],[225,771],[325,770],[403,751],[456,751],[491,772],[603,770],[708,773],[772,749],[886,753],[926,768],[1218,770],[1374,773]]
 ]
 for(let j=1;j<=2;j++)for(let i=0;i<6;i++){
  const src=j===1?img.notice:img.duck,top=i<2?[[0,0],[1374,0]]:boundaries[(j-1)*2+(i>3?1:0)]
  const bottom=i>3?[[0,1145],[1374,1145]]:boundaries[(j-1)*2+(i>1?1:0)]
  const cutout=cut(src,...floors[0][i],top.concat([...bottom].reverse()))
  altGuests[j][i]=cutout
 }
 const layout=[
 [274,203,46,493],[815,201,46,490],[1344,185,45,486],
 [280,753,42,1011],[765,733,49,1013],[1294,757,0,1013],
 [270,214,46,504],[782,214,46,456],[1294,214,46,501],
 [270,725,46,989],[867,692,44,1003],[1375,694,44,1010]]
 layout.forEach(([x,y,r,heel],j)=>{
   const i=j%6,u=(i%3)*512,v=i>=3?512:0
   playerFrames.push({a:cut(j<6?img.serve:img.steps,u,v,512,512),x:x-u,y:y-v,r,heel:heel-v})
 })
 // Use the same china served on the tray. The rim and foot have different widths.
 const bowl=img.served=canvas2(110,84),g=bowl.getContext('2d')
 g.beginPath();g.moveTo(5,27);g.bezierCurveTo(6,1,98,-3,102,26)
 g.bezierCurveTo(102,55,89,77,55,78);g.bezierCurveTo(24,77,9,58,5,27);g.clip()
 g.drawImage(img.serve,-711,-706)
}
const smooth=v=>{v=clamp(v,0,1);return v*v*(3-2*v)}
let motionData,compare=0
function resetMotion(){
 motionData={lastwarn:-10,save:-10,turn:-10,fall:-10,lean:0,v:0,arm:0,armV:0,flip:1,side:false,
  trail:[],alarm:[],lastHeel:0,lastBell:-12, lastX:0, lastY:0,stepTime:-5,wall:-5,
  where:[],moods:[0,0,0,0,0,0],prevY:START,id:0,dx:0,dy:0,dvx:0,dvy:0,hazard:0,leftSide:-5,wasSide:false,fluid:{x:0,y:0,vx:0,vy:0},pour:null,cues:[]}
}
function inputMotion(){
 const a=motionData
 let side=abs(p.vx)>.58&&abs(p.vx)>abs(p.vy)*(a.side?.78:1.12)
 if(side&&(!a.side||Math.sign(p.vx)!==a.flip)){
  a.turn=t;a.flip=Math.sign(p.vx)
 }
 a.side=side
 const v=(.016*p.vx+.0014*p.sx)
 a.v+=(114*(v-a.lean)-16*a.v)*DT
 a.lean+=a.v*DT
 a.armV+=(155*(-p.sy*.19-a.arm)-19*a.armV)*DT
 a.arm+=a.armV*DT
 if(p.angle>8&&p.angle<11.5&&p.sx*p.wx+p.sy*p.wy>40&&p.tick>54)a.stepTime=t
 const z=layers[p.level].tt
 for(let i=0;i<z.length;i++){
  let b=z[i],dy=(b.y-Y(p.y))/PY
  if(dy<(.48-.72*(i%2))&&dy>-.98&&a.where[i]==null)a.where[i]=t
 }
 a.prevY=p.y
}
function actionBeat(e){
 let a=motionData
 if(e.k==='warn')a.lastwarn=t
 if(e.k==='save')a.save=t
 if(e.k==='wall')a.wall=t
 if(e.k==='spill')a.fall=t
 if(e.k==='bell')a.lastBell=t
 if(e.k==='foot'){
  a.lastHeel=t
  a.trail.push({x:X(p.x)+(a.trail.length%2?-17:17),y:Y(p.y)+6,at:t,dx:p.vx,dy:p.vy})
  if(a.trail.length>8)a.trail.splice(0,2)
 }
 if(e.k==='warn'||e.k==='spill') {
  const crash=e.k==='spill'
  const list=layers[p.level].tt.map(({x,y},i)=>{
   const dx=(x-X(p.x))/PX,dy=(y-Y(p.y))/PY
   let score=norm(dx,dy)+.35*dy-(p.sx*dx+p.sy*dy)/max(1,p.angle)*.24
   return {i,score}
  }).sort((a,b)=>a.score-b.score)
  list.slice(0,crash?3:2).forEach(({i,score},j)=>{
    if(score>4.7)return
    const at=t+.06+j*(crash?.116:.09)
    a.alarm.push({i,at,end:at+(crash?1.29:.79),duck:crash&&j<2})
  })
 }
}
function tableKey(){
 const a=motionData
 let out=''
 layers[p.level].tt.forEach((b,i)=>{
  const elapsed=t-(a.where[i]??1000)
  let mode=elapsed>=0&&elapsed<[.51,.74,.73,.88,.78,.82][i]?1:0
  if(p.level===3&&i===3&&p.y>6.44&&p.x<2.25&&p.state==='walk')mode=1
  for(let h of a.alarm)if(h.i===i&&h.at<=t&&t<h.end)mode=max(mode,h.duck&&t<h.end-.27?2:1)
  a.moods[i]=mode;out+=mode
 })
 return out
}
function heroContact(i,u){
 let {x,y,cell,s,bx,by,flip}=u,ground=by+(cell.heel-cell.y)*s
 soft(c,x+46,y+4,i===9?192:153,36,'#2d0b0b91',.085)
 soft(c,x,y+4,i===9?159:99,20,'#2c0d079d')
 for(let d of cell.plant||footX[i])soft(c,cell.plant?bx+d*s*flip:x+d*flip,min(ground,y+18)-2,32,8,'#1b0d0ad7')
 for(let q of motionData.trail){
  let dt=t-q.at
  if(dt<0||dt>.29)continue
  const f=1-dt/.29
  soft(c,q.x+3,q.y,22,8,'#45200f'+Math.round(62*f).toString(16).padStart(2,'0'))
  if(abs(q.dx)>1.4&&p.level===3){
   c.save();c.globalAlpha=f*.52
   for(let n=0;n<5;n++)oval(c,q.x+cos(n*17)*dt*46-q.dx*dt*32,q.y-dt*28*(1+.86*sin(n*13)),1.69,.87,'#ffd587')
   c.restore()
  }
 }
}
function displayBowl(t){
 if(p.state!=='done'||ended<.49)return
 const x=p.level===3?1286:746,y=p.level===3?696:1035
 soft(c,x,y,51,16,'#4b1908cb')
 c.drawImage(img.served,x-44,y-59,88,67)
 steam(x,y-46,92,1,t)
 if(ended<1.2)halo(c,x,y-27,78,53,'#fff2ae'+Math.round(142*(1-smooth((ended-.49)/.7))).toString(16).padStart(2,'0'))
}
function closing(){
 const z=min(W/1672,H/941),u=(W-1672*z)/2,v=(H-941*z)/2
 c.save()
 c.fillStyle='#24110b';c.fillRect(0,0,W,H)
 c.translate(u,v);c.scale(z,z);c.drawImage(img.finish,0,0,1672,941)
 steam(782,612,205,0,t)
 for(let i=0;i<17;i++){
  const f=(.867*i+t*.03)%1
  c.globalAlpha=.51*sin(f*PI)
  oval(c,505+42*i+14*sin(i+t),774-f*868,(i%2+1)*1.55,1.5,'#fff6c7')
 }
 c.restore()
 if(!clearArt&&ended>1.75){
  const x=W/H<1?W/2:W-196,y=W/H<1?v+941*z+75:H-79
  plank('next','再开一席',x,y,222,73,33)
 }
}
function stageRun(task){
 compare=task
 begin(3,true)
 compare=task
 sequence=[[278,0,1],[task===1?98:184,0,0],[162,1,0],[240,0,0]]
 focus=true
}
