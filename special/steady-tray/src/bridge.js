// The same simulation, renderer and source cels draw the teaching plates and the game.
let lens=null,studying='',lastPage='',frozenX=false,owner=false,renderingTrial=false,controller=null,raf=0
let cfg={showHuman:true,showAuto:true,hits:[[],[],[]],blind:true,circle:false,direct:false,offset:5,vibe:0,gray:false,
 get captions(){return caption},get still(){return freeze},get volume(){return sound.volume}}
try{let h=JSON.parse(localStorage.getItem('gw.tray.r23'));if(h?.length===3&&h.every(Array.isArray))cfg.hits=h}catch{}
function traceHit(ev){
 if(!owner||automatic||manual||renderingTrial||!['wall','spill'].includes(ev.k)||p.events.find(a=>a.k===ev.k)!==ev)return
 const v=cfg.hits[p.level-1];v.push({...ev,shift:p.shift});if(v.length>160)v.shift()
 try{localStorage.setItem('gw.tray.r23',JSON.stringify(cfg.hits))}catch{}
 if(cfg.vibe)navigator.vibrate?.(cfg.vibe*6)
}
function switchPage(page){
 reset();if(!studying)lastPage=screen
 studying=page
 if(!page)screen=lastPage||screen
 sound.pause(!!page||screen==='pause'||frozenX)
 draw()
}
function alignTo(d){
 if(boxes(p).some(b=>overlaps(p.x+d,p.y,b))||abs(p.x+d)>4.22)p.x+=p.shift-d
 p.shift=d
}
function toggleX(){
 if(screen!=='play'||studying)return
 view=!view;clearArt=false;frozenX=false;cfg.gray=false;alignTo(0);sound.pause(false)
}
function turnPage(id){
 if(id==='lab'){location.href='../../labs/tray-inertia/index.html';return true}
 if(id==='info'){location.href='explainer.html';return true}
 if(id==='book'||id==='levels'||id==='compare'){switchPage(id);return true}
 if(id==='back'){switchPage(studying==='compare'?'book':'');return true}
 if(id.startsWith('level')){begin(+id.slice(-1));return true}
 if(id==='studyX'){toggleX();return true}
 if(id==='gray'){cfg.gray=!cfg.gray;return true}
 if(id==='shift'){alignTo(p.shift?0:.2);return true}
 if(id==='hold'){reset();frozenX=!frozenX;sound.pause(frozenX);return true}
 if(id==='auto'||id==='human'){let s=id==='auto'?'showAuto':'showHuman';cfg[s]=!cfg[s];return true}
 if(id==='still'){freeze=!freeze;return true}
 if(id==='captions'){caption=!caption;return true}
 if(['circle','blind','direct'].includes(id)){cfg[id]=!cfg[id];if(id==='direct')cfg.circle=true;return true}
 if(id.includes(':')){
  let [k,v]=id.split(':');if(k==='volume'){sound.start(+v);sound.pause(true)}
  if(k==='offset'||k==='vibe'){cfg[k]=+v;if(k==='vibe'&&cfg.vibe)navigator.vibrate?.(cfg.vibe*6)}
  return true
 }
 if(id==='home'){studying='';frozenX=false;view=false;cfg.gray=false}
 return false
}
function lectureArea(w,h,fn,at){
 const z=at?.z||min(W/w,H/h),x=at?.x??(W-w*z)/2,y=at?.y??(H-h*z)/2
 c.save();c.translate(x,y);c.scale(z,z)
 const obj={box(a,b,d,e,key,label){return link(key,label,x+a*z,y+b*z,d*z,e*z)}}
 fn(obj);c.restore()
}
function previewTrial(preset){
 const old={p,ended,t,view,clearArt,motionData,renderingTrial,lens,W,H,freeze,focus}
 try{
  renderingTrial=true;p=make(preset.n);ended=0;t=0;freeze=false;clearArt=true;view=!!preset.hit;focus=false
  resetMotion()
  const run=(x,y)=>{
   t+=DT
   if(['done','spill'].includes(p.state)){ended+=DT;rigStep();return}
   let n=p.events.length;step(p,x,y);inputMotion();p.events.slice(n).forEach(actionBeat);rigStep()
  }
  if(preset.touch!=null){
   for(let j=0;j<900&&p.state!=='done'&&p.state!=='spill';j++)run(...Teaching.follow(p,0,10.99,preset.touch))
  }else for(let [count,x,y] of preset.series)for(let j=0;j<count;j++)run(x,y)
  for(let k=0;k<(preset.hold||0);k++)run(0,0)
  W=preset.w;H=preset.h
  const z=preset.z||1.44
  lens={x:X(p.x)-W/(2*z),y:Y(p.y)-(preset.pan??115)-H/(2*z),k:z}
  c.save();c.beginPath();c.rect(0,0,W,H);c.clip();renderHall();c.restore()
  return {state:p,z,fx:(X(0)-lens.x)*z,fy:(Y(10.99)-lens.y)*z}
 }finally{({p,ended,t,view,clearArt,motionData,renderingTrial,lens,W,H,freeze,focus}=old)}
}
function gamePaper(){
 const cam=camera()
 c.save();c.scale(cam.k,cam.k);c.translate(-cam.x,-cam.y)
 c.fillStyle='#f1e4c7';c.fillRect(cam.x,cam.y,W/cam.k,H/cam.k)
 c.strokeStyle='#bca7887a';c.lineWidth=1
 for(let i=-12;i<=12;i++)for(let j=0;j<22;j++)c.strokeRect(X(i*.5),Y(j*.5),PX*.5,PY*.5)
 for(let b of boxes(p)){
  c.fillStyle=b.mobile?'#b35333':'#887662';c.fillRect(X(b.x-b.w/2),Y(b.y-b.h/2),b.w*PX,b.h*PY)
 }
 c.fillStyle='#166254';c.fillRect(X(p.x)-29,Y(p.y)-94,58,94)
 c.fillStyle='#913e1b';c.fillRect(X(p.x)-RX*PX,Y(p.y)-66,2*RX*PX,32)
 c.drawImage(img.served,X(p.x)-31,Y(p.y)-93,62,48)
 surface(X(p.x),Y(p.y)-78,25,t);crossSection();c.restore()
 return motionData.id
}
function statesStrip(context,state,x,y,w){
 const k=w/4
 for(let j=0;j<4;j++){
   const r=playerFrames[[0,36,48,46][j]],cx=x+k*(j+.5)
   const g=context;g.save();g.translate(cx,y);g.beginPath();g.arc(0,0,k*.339,0,TAU)
   g.fillStyle=pose(state)===j?'#ffd386':'#e0c8a3';g.fill();g.lineWidth=pose(state)===j?3:1.4;g.strokeStyle=pose(state)===j?'#a33219':'#8e6542';g.stroke();g.clip()
   let scale=k*1.14/r.a.height;g.scale(scale,scale);g.drawImage(r.a,-r.x,65-r.y);g.restore()
   g.fillStyle=pose(state)===j?'#a33219':'#4a2819';g.font=k*.184+'px Man';g.textAlign='center';g.textBaseline='middle';g.fillText(['预备','稳行','救回','洒汤'][j],cx,y+k*.51)
 }
}
function pageArt(key){
 buttons=[];c.fillStyle='#35180f';c.fillRect(0,0,W,H)
 lectureArea(1600,900,h=>Teaching.page(key,h))
}
function lessonHUD(){
 const z=min(1,W*.46/411,H*.68/485),x=W-413*z-20,y=H<1000?105:H-510*z-45
 lectureArea(411,485,h=>Teaching.inset(h),{x,y,z})
}
function touchAim(){
 let k=camera().k
 if(cfg.circle)Teaching.touch(hand.x,hand.y,min(k*PX*.79,112),cfg.direct?0:cfg.offset*.27,k*PX)
}
function stabilise(){return screen==='pause'||!!studying||frozenX}
function startInput(){
 controller=new AbortController()
 controls()
}
function register(node,key,fn){node.addEventListener(key,fn,{signal:controller.signal})}
function shutdown(){
 controller?.abort();cancelAnimationFrame(raf);raf=0;reset();bounds='';hit.replaceChildren();sound.pause(true);return sound.close()
}
function resumeMount(){
 sound.volume=0;startInput();action('home');raf=requestAnimationFrame(loop);return window.__TRAY__
}
