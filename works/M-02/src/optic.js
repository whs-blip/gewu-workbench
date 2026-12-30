import {home,panels,W,D,BX,BZ,clamp,filament,surface,initial,advance} from './motion.js'
export function optic(K,root,scene,book,plates,first){
 const {T,V,mat,mesh,disk,slab,ring,bar,group,bake,painted,pale,gold,black,dark}=K
 const g=group(root,'显微校勘 · 悬臂透镜'),base=group(g,'台座'),lens=group(g,'焦面')
 const X=-1.06,Z=-4.04
 for(const [r,h,y,m]of [[.413,.14,.10,black],[.382,.056,.182,pale],[.31,.103,.26,gold],[.17,.13,.36,dark],[.088,1.76,1.25,gold],[.048,.19,2.20,pale]]){
  disk(base,m,X,y,Z,r,h)
 }
 for(let i=0;i<6;i++)ring(base,pale,X,.445+.05*i,Z,.111,.014)
 bake(base,true)
 const R=.807
 disk(lens,gold,0,0,0,R,.127,112)
 for(let a of [-1,1])ring(lens,pale,0,a*.065,0,R-.015,.024,140)
 ring(lens,black,0,.069,0,R-.068,.024)
 ring(lens,gold,0,.088,0,R-.086,.012)
 for(let i=0;i<108;i++){
  let a=2*Math.PI*i/108
  const r=i%9===0?R-.063:R-.043
  bar(lens,dark,[r*Math.cos(a),.087,r*Math.sin(a)],[(R-.025)*Math.cos(a),.087,(R-.025)*Math.sin(a)],.006,6)
 }
 for(const x of [-1,1]){
  disk(lens,pale,.147*x,.024,-.905,.062,.129)
  slab(lens,gold,.152*x,0,-.842,.097,.129,.294)
 }
 slab(lens,dark,0,.016,-.946,.445,.102,.131)
 disk(lens,pale,0,.049,-.937,.095,.142)
 bake(lens,true)
 const {ctx,map}=painted(768,768)
 const glass=mesh(lens,new T.CircleGeometry(R-.085,132),new T.MeshBasicMaterial({map,name:'凸透镜',toneMapped:false}),0,.088)
 glass.rotation.x=-Math.PI/2;glass.userData.keepInk=true
 const shaft=group(g,'连轴')
 for(const [y,r,m]of [[-.07,.025,pale],[.07,.025,pale],[0,.04,dark]])bar(shaft,m,[0,0,y],[0,1,y],r,20)
 for(let i=0;i<=10;i++)disk(shaft,gold,0,i/10,0,.098,i===0||i===10?.04:.0025,16).scale.x=.61
 bake(shaft)
 const shaft2=shaft.clone()
 g.add(shaft2)
 const boss=group(g,'肘节')
 for(const [y,r,m]of [[0,.133,gold],[.078,.097,dark],[.123,.064,pale]])disk(boss,m,0,y,0,r,.094)
 bake(boss)
 const sleeve=boss.clone();g.add(sleeve)
 const direction=V(0,1,0)
 function link(obj,a,b){
  obj.position.copy(a);obj.scale.y=a.distanceTo(b)
  obj.quaternion.setFromUnitVectors(direction,b.clone().sub(a).normalize())
 }
 const maps={...book.maps,...plates.maps},fx=group(scene,'逐句引证 · 光纤阵列')
 const targets={...book.targets,...plates.targets}
 const marker=new T.PointLight(0xffd197,1.24,2.1,2);scene.add(marker)
 const warnLight=new T.PointLight(0xff1105,0,2.4,2);scene.add(warnLight)
 const glow=painted(128,128),grad=glow.ctx.createRadialGradient(64,64,0,64,64,64)
 for(const [r,c]of [[0,'#fff'],[.10,'#ffffffe0'],[.29,'#ffffff49'],[1,'#ffffff00']])grad.addColorStop(r,c)
 glow.ctx.fillStyle=grad;glow.ctx.fillRect(0,0,128,128)
 function ribbon(opacity,width){
  const count=65,geo=new T.BufferGeometry(),idx=[]
  for(let j=0;j<9;j++)for(let i=0;i<count-1;i++){
   const a=2*(j*count+i);idx.push(a,a+1,a+3,a,a+3,a+2)
  }
  const xyz=new T.BufferAttribute(new Float32Array(count*9*6),3),rgb=new T.BufferAttribute(new Float32Array(count*9*6),3)
  geo.setIndex(idx);geo.setAttribute('position',xyz);geo.setAttribute('color',rgb)
  const strip=mesh(fx,geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,blending:T.AdditiveBlending,
   depthWrite:false,depthTest:false,opacity,toneMapped:false}))
  strip.frustumCulled=false;strip.renderOrder=15;strip.material.forceSinglePass=true
  return {geo,xyz,rgb,width}
 }
 const strips=[ribbon(.95,.014),ribbon(.23,.039),ribbon(.056,.117)]
 const spark=new T.BufferGeometry(),pbuf=new T.BufferAttribute(new Float32Array(27*3),3),col=new T.BufferAttribute(new Float32Array(27*3),3)
 spark.setAttribute('position',pbuf);spark.setAttribute('color',col)
 spark.setAttribute('uv',new T.BufferAttribute(new Float32Array(pbuf.count*2).fill(.5),2))
 const stars=new T.Points(spark,new T.PointsMaterial({size:.52,vertexColors:true,map:glow.map,transparent:true,depthTest:false,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}))
 stars.frustumCulled=false;stars.renderOrder=16;fx.add(stars)
 const copper=new T.Color(0xff961c),blue=new T.Color(0x4cdeff),red=new T.Color(0xff2914)
 function paths(v,selected,mode,t,cam,k){
  const front=cam.position,all=mode==='xray'
  let n=0,m=0
  v.rows.forEach((row,i)=>{
   if(!all&&i!==selected)return
   const source=v.sources.find(x=>x.id===row.sourceId)
   const color=!source?red:i===selected?copper:blue
   const b=plates.anchor(i,v)
   const a=source?surface(source.page,source.u,source.v,.036):surface('minus',.1,.49,.012)
   const phase=(t/248+i*.27)%1
   const pt=frac=>filament(a,b,frac,t)
   for(const p of [a,b,pt(phase)]){
    pbuf.setXYZ(m,...p);col.setXYZ(m++,color.r*2,color.g*2,color.b*2)
   }
   for(let j=0;j<65;j++){
    const f=j/64,p=V(...pt(f)),next=V(...pt(f+.003))
    const normal=next.sub(p).cross(front.clone().sub(p)).normalize()
    const intensity=k.filamentGlow*(i===selected?1:.54)*(1+2.1*Math.exp(-((f-phase)**2)*380))*(!source&&j%5===0?.08:1)
    for(const {xyz,rgb,width}of strips){
     const weight=width*(i===selected?1:.61)
     for(let l=0;l<2;l++){
      const ind=2*(n*65+j)+l
      xyz.setXYZ(ind,...p.clone().addScaledVector(normal,l?weight:-weight).toArray())
      rgb.setXYZ(ind,color.r*intensity,color.g*intensity,color.b*intensity)
     }
    }
   }
   n++
  })
  for(const {geo,xyz,rgb}of strips){geo.setDrawRange(0,n*64*6);xyz.needsUpdate=rgb.needsUpdate=true}
  spark.setDrawRange(0,m);pbuf.needsUpdate=col.needsUpdate=true
 }
 let last='',s=initial(home(first)),goal=[...s.p],which=first.page
 function aim(key,u,v,jump=false){
  if(!key)return
  which=key;goal=home({page:key,u,v})
  if(jump)s=initial(goal)
 }
 function zoom(k,key,warn){
  const [x,y,z]=s.p,zoom=k.magnifierZoom
  const signature=[x.toFixed(3),z.toFixed(3),zoom,key,maps[key].version,warn,k.fiberTranslucency,k.backlightLux].join()
  if(last===signature)return
  last=signature
  const paper=key==='left'||key==='right'
  const p=panels[key]
  const u=paper?.5+(x-BX-(key==='left'?-1:1)*(W/2+.015))/W:.5+(x-p.x)/p.w
  const v=paper?.5+(z-BZ)/D:.5+(z-p.z)/(p.h*Math.cos(p.tilt))
  const w=paper?W:p.w,h=paper?D:p.h,d=1.444/zoom
  ctx.fillStyle=paper?'#eee6d3':'#162526';ctx.fillRect(0,0,768,768)
  function sample(source,dx=0){
   ctx.drawImage(source,(.5-(u-dx)*w/d)*768,(.5-v*h/d)*768,w/d*768,h/d*768)
  }
  if(paper){
   sample(maps.left.image,key==='left'?0:-1)
   sample(maps.right.image,key==='left'?1:0)
   ctx.globalAlpha=Math.min(.64,k.fiberTranslucency*.32*k.backlightLux/720)
   ctx.globalCompositeOperation='overlay';sample(book.grain.image)
   ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'
  }else sample(maps[key].image)
  const a=ctx.createRadialGradient(352,284,84,384,384,386)
  a.addColorStop(0,'#eafaff05');a.addColorStop(.77,'#cae2ff1c');a.addColorStop(.93,'#6b8e9e46');a.addColorStop(1,warn?'#fa3214cc':'#12242ee6')
  ctx.fillStyle=a;ctx.fillRect(0,0,768,768)
  ctx.lineWidth=8;ctx.strokeStyle='#ffffff80';ctx.beginPath();ctx.arc(384,384,347,3.61,4.68);ctx.stroke()
  for(let i=0;i<24;i++){const a=i*Math.PI/12;ctx.beginPath();ctx.moveTo(384+345*Math.cos(a),384+345*Math.sin(a));ctx.lineTo(384+366*Math.cos(a),384+366*Math.sin(a));ctx.lineWidth=2;ctx.strokeStyle='#4036199e';ctx.stroke()}
  map.needsUpdate=true
 }
 function update(t,k,v,idx,mode,cam){
  const [x,y,z,angle]=s.p
  lens.position.set(x,y,z);lens.rotation.x=angle;lens.updateMatrixWorld(true)
  const A=V(X,2.127,Z),B=lens.localToWorld(V(0,.057,-.934))
  const middle=V(A.x*.51+B.x*.49-1.18,Math.max(2.176,B.y+.33),A.z*.61+B.z*.39)
  link(shaft,A,middle);link(shaft2,middle,B);boss.position.copy(middle);sleeve.position.copy(A)
  const warn=v.rows[idx]&&!v.rows[idx].sourceId
  zoom(k,which,warn)
  marker.position.set(x,y-.13,z);marker.intensity=warn?1.6:.17*k.backlightLux/690
  marker.color.setHex(warn?0xfd2809:0xffeec2)
  warnLight.position.set(-.48,.74,-.46);warnLight.intensity=warn?2.1+Math.sin(t/27)*.43:0
  book.update(s.p,k,mode)
  paths(v,idx,mode,t,cam,k)
 }
 return {aim,step:n=>advance(s,goal,n),targets,update,lens,state:()=>({p:s.p.slice(),v:s.v.slice(),which,goal:goal.slice()}),
  reset:(obj)=>{s=initial(obj.p);s.v=obj.v.slice();which=obj.which;goal=obj.goal.slice()}}
}
