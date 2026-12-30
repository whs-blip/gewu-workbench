// Points measured in each source drawing. The physical tray center, its lip and
// planted foot are separate anchors. No frame interpolation or image warping.
function buildPoses(){
 const atlas=(name,records,cols=3)=>{
  const a=img[name]
  records.forEach(([x,y,r,heel,plant],i)=>{
    const u=cols===4?[0,471,877,1280][i%4]:512*(i%cols),v=i<cols?0:cols===4?444:512
    const w=cols===4?[471,406,403,494][i%4]:512,h=i<cols?(cols===4?444:512):a.height-v
    playerFrames.push({a:cut(a,u,v,w,h),x:x-u,y:y-v,r,heel:heel-v,plant:plant.map(q=>q-x)})
  })
 }
 atlas('pivot',[[269,215,45,505,[300]],[793,215,43,506,[781]],[1312,220,42,489,[1137,1335]],[334,725,42,1008,[81,353]],[851,699,41,1014,[763]],[1381,697,42,1013,[1070]]])
 atlas('left',[[170,189,42,491,[192]],[631,188,41,490,[684]],[1114,200,41,465,[1182,1493]],[132,687,40,1007,[175]],[625,677,40,1006,[839]],[1117,674,39,980,[]]])
 atlas('front',[[269,181,38,438,[222]],[682,180,38,436,[646]],[1092,179,38,436,[1058]],[1502,177,38,431,[1477]],[272,624,38,877,[318]],[683,624,38,875,[703]],[1093,624,38,875,[1101]],[1504,623,38,875,[1490]]],4)
 atlas('catch',[[352,222,40,502,[412]],[852,209,42,500,[744]],[1320,224,44,500,[1256]],[292,687,41,1014,[161,426]],[779,737,43,1011,[635,894]],[1308,698,41,1013,[1180,1343]]])
 for(let [i,cell] of playerFrames.entries()){
   cell.scale=i===17?.55:i<6?.514:i<12?.544:i<24?.554:i<30?.552:i<36?.549:i<44?.626:i===48?.534:.55
 }
}
const frontCycle=[36,1,37,20,38,2,39,21,40,3,41,18,42,4,43,19]
const footX=[[-45,45],[-33],[-2],[40],[10],[-44,46],[107],[3],[95],[-136,71],[-77,70],[-22],[-22],[-58,55],[-45],[-27,26],[-39,33],[-54,40], [19],[-11],[-12],[19],[42],[-89]]
function runPose(){
 const a=motionData,d=p.distance/1.1,cycle=Math.floor((d%1)*16),phase=(cycle>>1)%8
 const side=a.side,since=t-a.turn,wr=t-a.lastwarn,catchTime=t-a.save
 const limp=a.flip<0
 if(p.state==='done')return ended<.13?5:ended<.49?16:17
 if(p.state==='spill')return ended<.22?46:ended<.75?11:15
 if(p.pending!==null||wr<.28&&wr<catchTime){
   return wr<.043?44:wr<.125?45:46
 }
 if(catchTime<.52){
   return catchTime<.061?46:catchTime<.17?48:catchTime<.31?47:catchTime<.43?49:(side?(limp?31:26):12)
 }
 if(speed(p)<.23)return 0
 if(side){
  if(since<.32)return (limp?[30,30,31,31,32,33]:[24,25,26,27,28,29])[Math.min(5,Math.floor(since/.0534))]
  if(a.hazard>0)return limp?32:9
  return (limp?[33,34,35,32,33,34,35,32]:[22,28,7,29,6,22,23,8])[phase]
 }
 if(t-a.leftSide<.17)return limp?30:25
 return frontCycle[cycle]
}
function approaching(){
 if(p.level!==3||p.vx<.35)return 0
 // Visual anticipation at a projected stool contact, with no input injected.
 for(let n=1;n<=18;n+=2){
   if(overlaps(p.x+p.vx*n*DT,p.y+p.vy*n*DT,stool(t+n*DT)))return 1-n/20
 }
 return 0
}
function rigStep(){
 const a=motionData
 if(a.wasSide&&!a.side)a.leftSide=t
 a.wasSide=a.side;a.hazard=approaching()
 const danger=t-a.lastwarn,settle=t-a.save
 const contact=danger<.26||settle<.45||p.pending!==null||p.state==='spill'
 const dir=a.flip
 if(contact&&a.impactSign==null)a.impactSign=a.side||t-a.leftSide<.18?dir:0
 if(!contact)a.impactSign=null
 let dx=a.side?dir*65*smooth((t-a.turn+.05)/.31):0
 let dy=a.hazard*20+(a.side?6:0)
 if(contact){
  dx=a.impactSign*(settle<.45?32*(1-smooth(settle/.29)):56-26*smooth(danger/.15))
  dy=settle<.45?11-19*sin(Math.PI*smooth(settle/.38)):15+10*smooth(danger/.18)
 }
 if(p.state==='spill'){
  dx=a.impactSign*30*(1-smooth(ended/.56))
  dy=14+11*sin(PI*smooth(ended/.56))
 }
 if(p.state==='done'){dx=0;dy=ended<.48?9:4}
 // Critically damped wrist in camera space; contact impulses stay in the physical bowl model.
 const w=32
 a.dvx+=DT*(w*w*(dx-a.dx)-2*w*a.dvx)
 a.dx+=DT*a.dvx
 a.dvy+=DT*(w*w*(dy-a.dy)-2*w*a.dvy)
 a.dy+=DT*a.dvy
 const id=runPose(),u=posePlace(id),fluid=a.fluid
 a.id=id
 if(p.state==='spill'&&a.pour===null)launch(u)
 if(p.state==='spill'&&ended>=a.pour.land&&!a.landed){a.landed=true;av('land')}
 if(p.state==='done'&&ended>=.49&&!a.served){a.served=true;av('serve')}
 advanceSurface(fluid)
}
function posePlace(i){
 const a=motionData,cell=playerFrames[i],s=cell.scale
 const flip=a.impactSign===-1&&[44,45,46,11].includes(i)?-1:1
 const x=X(p.x),y=Y(p.y)+10,sp=clamp(speed(p)/V,0,1)
 const phase=freeze?0:p.distance/1.10*TAU
 let bob=sp*(2*cos(phase*2-.34)+.5)+(1-sp)*sin(t*4.3)*1.19
 if(i===16)bob+=7*sin(PI*smooth((ended-.13)/.36))
 if(freeze)bob=0
 const bx=x+a.dx+sin(phase)*2.2*sp+a.lean*36,by=y-157+a.dy+bob+a.arm
 return {x,y,bx,by,s,cell,flip}
}
function drawWaiter(clock){
 const a=motionData,i=a.id,u=posePlace(i),{bx,by,s,flip,cell}=u
 heroContact(i,u)
 if(a.pour)pour(true)
 c.save();c.translate(bx,by);c.scale(s*flip,s)
 c.drawImage(cell.a,-cell.x,-cell.y);c.restore()
 if(cell.r&&i!==15){
  surface(bx,by,cell.r*s,clock)
  steam(bx,by-9,53,.2,clock)
 }
 if(a.pour)pour(false)
 if(t-a.lastwarn<.19&&t-a.save>.24){
   const f=smooth((t-a.lastwarn)/.04)*(1-smooth((t-a.lastwarn-.095)/.1))
   for(let k=0;k<3;k++){
     const q=-1.03+k*.48,x=bx+flip*(32+(26-7*f)*cos(q)),y=by-53+(43-12*f)*sin(q)
     painter(x,y,(k===1?15:10)*f,2.7,q*flip,'#542214')
     painter(x,y-1,(k===1?14:9)*f,2.1,q*flip,'#ffe7a8')
   }
 }
 displayBowl(clock);return i
}
function av(k){
 const a=motionData
 if(renderingTrial)return
 if(manual)a.cues.push({k,x:p.x,t:t})
 sound.play(k,p.x)
}
function edgeRun(which){
 begin(3,true)
 compare=which
 // Same first 460 fixed steps. A new positive edge after 9 or 10 released ticks.
 sequence=[[278,0,1],[98,0,0],[84,1,0],[which===3?10:9,0,0],[155,1,0],[260,0,0]]
 focus=true
}
