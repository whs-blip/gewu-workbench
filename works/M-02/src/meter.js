// Frame statistics stay separate from the 120 Hz simulation clock.
export function meter(st,T,signal){
 const get=id=>document.getElementById(id)
 const gizmo=get('gizmo'),stats=get('stats'),graph=get('graph'),scope=get('scope')
 const axes=[new T.Vector3(1,0,0),new T.Vector3(0,1,0),new T.Vector3(0,0,1)]
 const colors=['#ff9782','#a4dc85','#8ebfff'],tmp=new T.Vector3()
 const ctx=gizmo.getContext('2d'),samples=[],pins=[]
 const timing=document.createElement('span'),geometry=document.createElement('span')
 timing.style.display=geometry.style.display='block'
 stats.replaceChildren(timing,geometry)
 function compass(){
  const q=st.eye.quaternion.clone().invert()
  ctx.clearRect(0,0,192,192);pins.length=0
  ctx.lineWidth=4;ctx.textAlign='center';ctx.textBaseline='middle'
  for(let i=0;i<3;i++){
   const {x,y,z}=tmp.copy(axes[i]).applyQuaternion(q)
   const dx=62*x,dy=-62*y
   ctx.strokeStyle=colors[i];ctx.beginPath()
   ctx.moveTo(96-.45*dx,85-.45*dy);ctx.lineTo(96+dx,85+dy);ctx.stroke()
   pins.push({i,x:96+dx,y:85+dy,z})
  }
  ctx.font='bold 21px system-ui'
  pins.sort((a,b)=>a.z-b.z)
  for(const p of pins){
   ctx.fillStyle=colors[p.i];ctx.beginPath();ctx.arc(p.x,p.y,17,0,Math.PI*2);ctx.fill()
   ctx.fillStyle='#151519';ctx.fillText('XYZ'[p.i],p.x,p.y)
  }
  ctx.fillStyle='#e3ddd3';ctx.font='20px system-ui';ctx.fillText('Persp',96,176)
 }
 gizmo.title='点击轴端对齐视角，点击 Persp 回到全景'
 gizmo.style.cursor='pointer'
 gizmo.addEventListener('click',e=>{
  const r=gizmo.getBoundingClientRect(),x=(e.clientX-r.left)*192/r.width,y=(e.clientY-r.top)*192/r.height
  if(y>157){st.camera('wide');return}
  const p=pins.slice().reverse().find(b=>Math.hypot(b.x-x,b.y-y)<=26)
  if(!p)return
  // Enter the same free-camera path used by OrbitControls to stop an in-flight preset.
  const {eye,orbit}=st
  orbit.dispatchEvent({type:'start'})
  const d=eye.position.distanceTo(orbit.target)
  eye.position.copy(orbit.target).addScaledVector(axes[p.i],d)
  orbit.update();eye.updateMatrixWorld();compass()
 },{signal})
 function draw(canvas,rows,series,n){
  const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height
  c.clearRect(0,0,w,h);c.lineWidth=1;c.strokeStyle='#bbcce32b';c.beginPath()
  for(let i=1;i<=3;i++){c.moveTo(0,h*i/4);c.lineTo(w,h*i/4)}
  c.stroke()
  for(const [key,color,ceiling] of series){
   c.strokeStyle=color;c.lineWidth=2.5;c.beginPath()
   rows.forEach((r,i)=>{
    const x=w*(n-rows.length+i)/(n-1),y=h-4-(h-8)*Math.min(1,r[key]/ceiling)
    if(i)c.lineTo(x,y);else c.moveTo(x,y)
   })
   c.stroke()
  }
 }
 const fmt=n=>n==null?'—':n.toFixed(1)
 return (frame,ms,v)=>{
  const [vx,vy,vz]=st.lens.state().v
  const speed=Math.hypot(vx,vy,vz)
  samples.push({ms:Number.isFinite(ms)&&ms>0?ms:0,speed,rate:v.rate})
  if(samples.length>120)samples.shift()
  const recent=samples.slice(-60),valid=recent.filter(a=>a.ms>0)
  const mean=valid.length?valid.reduce((sum,a)=>sum+a.ms,0)/valid.length:null
  timing.textContent=fmt(mean?1000/mean:null)+' FPS　'+fmt(mean)+' ms'
  geometry.textContent='绘制 '+frame.calls+'　面 '+frame.tri
  compass()
  const lim=Math.max(33.33,...recent.map(a=>a.ms))
  draw(graph,recent,[['ms','#89d4f2',lim]],60)
  if(!scope.parentElement.hidden){
   const peak=Math.max(1,...samples.map(a=>a.speed)),interval=Math.max(33.33,...samples.map(a=>a.ms))
   draw(scope,samples,[['ms','#979eab',interval],['speed','#75dcf5',peak],['rate','#ffbe69',1]],120)
   scope.title='溯源 '+fmt(v.rate*100)+'%　光学头 '+fmt(speed)+' m/s　帧间隔 '+fmt(ms)+' ms'
  }
 }
}
