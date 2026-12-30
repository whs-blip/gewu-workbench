import {causes,reference} from './ledger.js'
import {measure,dialState} from './simulation.js'
import {random} from './kit.js'
const pi=Math.PI,tau=pi*2
const hues=[0x73c3e7,0xef432b,0xffefcf]
const yearCenter=3.38,axisY=7.31
const pt=(r,a,z)=>[r*Math.cos(a),r*Math.sin(a),z]

// 刻盘只提供角度、同心参考圈和黄铜月份铭牌；所有统计扇片均为另行生成的闭合立体网格。
function dialPrint(K,rows,plate){
 const {ctx:c,map}=K.painted(2048,2048)
 const modern=plate===2,n=modern?24:12,offset=plate===1?12:0
 c.translate(1024,1024);c.scale(320,-320)
 function arc(r,a,b,width,color){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(0,0,r,a,b);c.stroke()
 }
 function line(x1,y1,x2,y2,w,color){
  c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke()
 }
 function text(s,x,y,height,col,font='serif',bold=500){
  c.save();c.translate(x,y);c.scale(1/320,-1/320)
  c.textAlign='center';c.textBaseline='middle';c.font=bold+' '+Math.round(320*height)+'px '+font
  c.fillStyle=col;c.fillText(s,0,0);c.restore()
 }
 const stain=c.createRadialGradient(-.24,.62,.07,0,0,3.2)
 stain.addColorStop(0,'#27363e');stain.addColorStop(.56,'#182731');stain.addColorStop(.92,'#101921');stain.addColorStop(1,'#27333a')
 c.fillStyle=stain;c.beginPath();c.arc(0,0,3.2,0,tau);c.fill()
 let rand=random(201)
 for(let i=0;i<17000;i++){c.fillStyle=i%2?'#c7d6b715':'#0f121630';c.fillRect(rand()*6.4-3.2,rand()*6.4-3.2,.004+rand()*.013,.004)}
 for(const [r,w,col] of [[3.14,.009,'#f3c683'],[2.966,.01,'#c79353'],[2.61,.014,'#daa661'],[2.56,.004,'#edd4a2'],[.25,.014,'#cc9f67']])arc(r,0,tau,w,col)
 for(let i=1;i<=10;i++){
  const r=measure(rows,i*100,0)
  arc(r,0,tau,i%5?.005:.01,i%5?'#9bc7cd66':'#c4dcdd99')
 }
 for(let j=0;j<360;j++){
  const a=j*pi/180
  c.save();c.rotate(a)
  line(j%10===0?2.972:j%5===0?3.016:3.069,0,3.118,0,j%5===0?.011:.006,'#f4cd92')
  c.restore()
 }
 const step=tau/n
 for(let i=0;i<n;i++){
  const a=(modern?pi*.5:pi)-(i+.5)*step,edge=a+step/2
  c.save();c.rotate(edge)
  line(0,0,2.58,0,i?.007:.021,i?'#abcad47c':'#fff4d1')
  line(2.615,0,2.96,0,.013,'#e0ac70')
  for(let j=0;j<3;j++)line(2.68+j*.083,-.024,2.68+j*.083,.024,.008,'#e5b779')
  c.restore()
  const [x,y]=pt(2.79,a,0),month=rows[i+offset].date
  text(modern?month.slice(2).replace('-','·'):month.slice(5),x,y,modern?.165:.239,'#ffe1ac','Georgia,serif',600)
 }
 const title=modern?'1854 — 1856':plate?'1855 — 1856':'1854 — 1855'
 const tx=modern?1.28:plate?-.61:-1.23,ty=modern?.80:plate?-1.39:1.05
 text(title,tx,ty,.18,'#f1dcaa')
 text(modern?'XXIV   /   MONTHS':plate?'II    /    APR — MAR':'I    /    APR — MAR',tx,ty-.22,.096,'#99b6bb','monospace')
 line(tx-.55,ty+.19,tx+.55,ty+.19,.007,'#dfb77f')
 return map
}
function glass(T,N,name,col,j){
 const m=N?new T.MeshPhysicalNodeMaterial():new T.MeshPhysicalMaterial()
 m.name=name;m.userData.plate=true;m.color.setHex(col);m.ior=1.49;m.roughness=j===2?.32:.18
 m.metalness=.12;m.clearcoat=.75;m.clearcoatRoughness=.12;m.transparent=true;m.depthWrite=false
 // 环境折射使用解析棚光。层间透射通过后向前合成保留，避免重绘整个病房。
 if(N){
  const {vec3,positionWorld,normalWorld,cameraPosition,refract,float}=N
  const inc=positionWorld.sub(cameraPosition).normalize()
  const dir=refract(inc,normalWorld,float(1/1.49))
  const spec=dir.x.add(dir.y.mul(.53)).sub(.12).abs()
  const band=N.smoothstep(.024,.128,spec).oneMinus().mul(.25)
  const edge=inc.dot(normalWorld).abs().oneMinus().pow(2.1)
  m.emissiveNode=vec3(...m.color.toArray()).mul(edge.mul(.91).add(.215)).add(vec3(.67,.94,1).mul(band))
 }else{
  m.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    vec3 inc=-normalize(vViewPosition);
    vec3 dir=inverseTransformDirection(refract(inc,normal,1./1.49),viewMatrix);
    float band=1.-smoothstep(.024,.128,abs(dir.x+.53*dir.y-.12));
    float edge=pow(max(0.,1.-abs(dot(inc,normal))),2.1);
    totalEmissiveRadiance+=diffuse*(edge*.91+.215)+vec3(.67,.94,1.)*.25*band;`)
  }
 }
 return m
}
// 一个母件，前后壳、弧边倒角和两条径向切面；角宽在双盘和单盘间连续收窄。
function sector(T){
 const steps=48,profile=[[.002,-.037],[.98,-.037],[1,-.022],[1,.022],[.98,.037],[.002,.037]]
 const positions=[],index=[],params=[]
 function vertex(r,t,z){positions.push(r,0,z);params.push([r,t]);return params.length-1}
 for(let j=0;j<profile.length;j++){
  const p=profile[j],q=profile[(j+1)%profile.length]
  for(let i=0;i<=steps;i++){
   const a=vertex(p[0],i/steps-.5,p[1]);vertex(q[0],i/steps-.5,q[1])
   if(i)index.push(a-2,a,a-1,a,a+1,a-1)
  }
 }
 for(const s of [-1,1]){
  const a=params.length
  for(const [r,z] of profile)vertex(r,.5*s,z)
  for(let j=1;j<profile.length-1;j++)
   if(s<0)index.push(a,a+j,a+j+1);else index.push(a,a+j+1,a+j)
 }
 const g=new T.BufferGeometry()
 const pos=new T.Float32BufferAttribute(positions,3);g.setAttribute('position',pos);g.setIndex(index)
 const width=w=>{
  params.forEach(([r,t],i)=>{pos.setX(i,r*Math.cos(w*t));pos.setY(i,r*Math.sin(w*t))})
  pos.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere()
 }
 width(pi/6)
 return {g,width}
}
function crown(K,g){
 const {gold,pale,dark,black,ink,bar,disk,mesh,T,bake}=K
 const bezel=(m,r,w,z,n=152)=>mesh(g,new T.TorusGeometry(r,w,8,n),m,0,0,z)
 for(const [m,r,w,z] of [[dark,3.216,.11,-.062],[gold,3.237,.049,.038],[pale,3.146,.023,.047],[black,3.18,.032,.046],[pale,3.319,.016,-.04],[gold,.216,.023,.261]])bezel(m,r,w,z)
 for(let j=0;j<48;j++){
  const a=j*tau/48,[x,y]=pt(3.19,a)
  bar(g,j%4?gold:pale,[x,y,.039],[x,y,.089],j%4?.017:.034,8)
 }
 for(const [r,z,h,m] of [[.26,.237,.048,dark],[.193,.275,.084,gold],[.153,.335,.055,ink],[.087,.374,.056,pale],[.045,.416,.064,black]]){
  const bolt=disk(g,m,0,0,z,r,h);bolt.rotation.x=pi/2
 }
 bake(g)
}
function frame(K,root){
 const {bar,disk,ring,group,gold,pale,black,dark,slab,bake}=K
 const g=group(root,'黄铜极轴 · 测绘支架')
 for(const s of [-1,1]){
  const x=6.079*s,z=-.40
  for(const [y,r,h,m] of [[.19,.208,.34,dark],[.43,.184,.16,gold],[.69,.117,.45,black],[3.7,.087,6.04,gold],[6.97,.13,.48,dark],[7.25,.155,.11,gold],[7.38,.111,.15,pale]]){
   disk(g,m,x,y,z,r,h)
  }
  for(const y of [.14,.24,.33,.52,.89,1.15,3.79,3.91,6.48,6.6,6.72,7.29])ring(g,pale,x,y,z,y<.4?.206:.126,.017,32)
  for(const dz of [-.104,.104])bar(g,gold,[x,6.17,z+dz],[s*4.04,7.285,z+dz],.048)
  for(let j=0;j<9;j++)bar(g,pale,[s*(3.6+j*.21),7.215,z],[s*(3.6+j*.21),7.426,z],.021)
  slab(g,black,x,.041,z,.40,.079,.58,.061)
 }
 bar(g,black,[-6.19,7.30,-.4],[6.19,7.30,-.4],.115)
 for(const z of [-.50,-.295])bar(g,gold,[-6.18,7.35,z],[6.18,7.35,z],.038)
 bake(g)
}
function lines(T,g,name,col,opacity,capacity){
 const geom=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(capacity*6),3)
 geom.setAttribute('position',pos)
 const material=new T.LineBasicMaterial({color:col,transparent:true,opacity,depthWrite:false,toneMapped:false})
 const obj=new T.LineSegments(geom,material);obj.name=name;g.add(obj);obj.frustumCulled=false
 let n=0
 function path(r,a,b,z,x,y,steps,dash=false){
  for(let j=0;j<steps;j++){
   if(dash&&j%2)continue
   for(let l=0;l<2;l++){
    const w=a+(j+l)/steps*(b-a)
    pos.setXYZ(n++,x+r*Math.cos(w),y+r*Math.sin(w),z)
   }
  }
 }
 return {obj,reset(){n=0},path,segment(a,b){pos.setXYZ(n++,...a);pos.setXYZ(n++,...b)},
  finish(){if(n>pos.count)throw Error(name+' 顶点溢出');geom.setDrawRange(0,n);pos.needsUpdate=true}}
}
export function instrument(K,N,root,L){
 const {T,group,mesh,gold,bar,painted}=K
 const main=group(root,'双期光学玫瑰仪'),layers=group(main,'三层光学亚克力')
 frame(K,root)
 const glassPanels=[],faces=[],moving=[]
 for(let i=0;i<3;i++){
  const pivot=group(main,['第一期 · 1854','第二期 · 1855','连续时序 · 24月'][i])
  const axis=group(pivot,'精车铜圈');crown(K,axis)
  const dial=mesh(pivot,new T.CircleGeometry(3.196,192),new T.MeshStandardMaterial({name:'极坐标丝印',map:dialPrint(K,L.rows,i),roughness:.69,metalness:.16}),0,0,-.055)
  faces.push(dial)
  const pin=bar(pivot,gold,[0,0,-.772],[0,0,.238],.096)
  moving.push(pivot)
 }
 const radial=sector(T),anchor=new T.Object3D()
 for(let j=0;j<3;j++){
  const material=glass(T,N,causes[j],hues[j],j)
  const batch=new T.InstancedMesh(radial.g,material,24)
  batch.name=causes[j]+' · 24 扇片';batch.renderOrder=[3,5,4][j];batch.frustumCulled=false;layers.add(batch)
  glassPanels.push({batch,material})
 }
 const linesGroup=group(main,'黄铜包边 · 极坐标比较')
 const trims=lines(T,linesGroup,'扇缘黄铜丝',0xffdc88,.85,4400)
 const compare=lines(T,linesGroup,'错误半径包络',0xff5536,1,4100)
 const iso=lines(T,linesGroup,'等面积刻度',0x9ae3ff,.70,5200)
 const measured=lines(T,linesGroup,'等面积轮廓',0xe3f7ff,.99,1800)
 const hair=lines(T,linesGroup,'径线',0xc6d5db,.51,140)
 const select=lines(T,linesGroup,'选中月份',0xffdd8d,1,260)
 for(const l of [trims,compare,measured,iso,hair,select])l.obj.renderOrder=8
 compare.obj.renderOrder=11
 const h=painted(128,128),grad=h.ctx.createRadialGradient(64,64,1,64,64,64)
 grad.addColorStop(0,'#fff');grad.addColorStop(.12,'#ffde9fca');grad.addColorStop(.42,'#fda34442');grad.addColorStop(1,'#ffb24500')
 h.ctx.fillStyle=grad;h.ctx.fillRect(0,0,128,128)
 const caustic=new T.Sprite(new T.SpriteMaterial({map:h.map,color:0xffdf92,blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false}))
 caustic.scale.setScalar(.61);caustic.renderOrder=9;main.add(caustic)
 const list=Array(24)
 let prior='',lastWidth
 function update(v,k,mode){
  const m=v.layout,debug=mode==='xray',section=mode==='dissolve'
  caustic.material.opacity=(.7+Math.sin(v.tick/19)*.19)*k.acrylicClarity
  const id=[m,v.encoding,k.acrylicClarity,mode,v.index,...v.lift].join()
  if(id===prior)return
  prior=id
  for(const l of [trims,compare,iso,hair,select,measured])l.reset()
  for(let i=0;i<3;i++){
   const p=moving[i],s=i===2?1.105:1
   p.visible=i===2?m>=.50:m<.50
   p.position.set(i===2?0:(i?-1:1)*yearCenter*(1-m),axisY+.19*m,.31-(i===1?.26:0)*Math.sin(pi*m))
   p.scale.setScalar(i===2?s*Math.min(1,2*m-.999):Math.max(.001,1-2*m))
   faces[i].visible=!debug
   faces[i].material.color.setScalar(.675)
  }
  for(const [j,{material,batch}] of glassPanels.entries()){
   const opacity=[.84,.91,.825][j]
   material.opacity=Math.min(.985,opacity+.20*(1-k.acrylicClarity))
   material.roughness=.09+(1.5-k.acrylicClarity)*.23+(j===2?.18:0)
   if(batch.material!==material&&batch.material.userData.plate)batch.material.opacity=material.opacity
  }
  trims.obj.visible=!debug;compare.obj.visible=debug
  iso.obj.visible=hair.obj.visible=measured.obj.visible=debug||section
  for(let i=0;i<24;i++){
   const p=list[i]=dialState(i,m)
   const {angle:a,width:w,cx:x,scale:s}=p
   const y=p.cy+.06*v.lift[i],z=p.z+.04*v.lift[i]
   if(lastWidth!==w){radial.width(w*.996);lastWidth=w}
   const o=L.rows[i],b=a-w/2,d=a+w/2
   const map=(r,ang,t)=>[x+Math.cos(ang)*r,y+Math.sin(ang)*r,z+t]
   let max=0
   for(let j=0;j<3;j++){
    const {batch}=glassPanels[j]
    const value=o[causes[j]+'.rate'],r=s*measure(L.rows,value,v.encoding)
    max=Math.max(max,r)
    const layer=[0,.19,.097][j]
    anchor.position.set(x,y,z+layer);anchor.rotation.z=a
    anchor.scale.set(r||1e-9,r||1e-9,1);anchor.updateMatrix()
    batch.setMatrixAt(i,anchor.matrix)
    if(r>0){
     trims.path(r,b,d,z+layer+.042,x,y,40)
     trims.segment(map(.028,a-w*.499,layer+.039),map(r,b,layer+.039))
     trims.segment(map(.028,a+w*.499,layer+.039),map(r,d,layer+.039))
    }
   }
   if(debug||section){
    const rr=o['Disease.rate']
    measured.path(s*measure(L.rows,rr,0),b,d,z+.24,x,y,36)
    for(const dr of [-.009,0,.009])compare.path(s*measure(L.rows,rr,1)+dr,b,d,z+.27,x,y,42,true)
    hair.segment(map(.15,d,.24),map(3.15*s,d,.24))
   }
   if(i===v.index){
    const rim=Math.max(max,.24)
    caustic.position.set(...map(rim,a,.29))
    select.path(3.052*s,b,d,z+.256,x,y,40)
    for(const t of [b,d])select.segment(map(2.925*s,t,.257),map(3.11*s,t,.257))
    select.path(rim+.012,b,d,z+.28,x,y,48)
   }
  }
  for(const i of m===1?[0]:[0,12]){
   const {cx,cy,z,scale}=list[i]
   for(let j=1;j<=10;j++)iso.path(scale*measure(L.rows,j*100,0),0,tau,z+.231,cx,cy,172)
  }
  for(const {batch}of glassPanels)batch.instanceMatrix.needsUpdate=true
  for(const l of [trims,compare,iso,hair,select,measured])l.finish()
 }
 function hit(ray){
  let nearest=Infinity,index=null
  for(const [i,p]of list.entries()){
   if(!p)continue
   const t=(p.z+.1-ray.origin.z)/ray.direction.z
   if(!(t>0&&t<nearest))continue
   const q=ray.at(t,new T.Vector3())
   const a=Math.atan2(q.y-p.cy,q.x-p.cx)-p.angle
   if(Math.hypot(q.x-p.cx,q.y-p.cy)<p.scale*3.17&&Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<=p.width/2){index=i;nearest=t}
  }
  return index
 }
 return {main,update,hit,glassPanels}
}
