import {solar,tokens} from './design.js'
import {height,offsets} from './kinetic.js'
import {model} from './model.js'
import {finish} from './cut.js'
import {table,plate,surface} from './plates.js'
const tau=Math.PI*2

// 纯离线程序化 HDR 经纬摄影棚柔光箱 IBL（零外链，赋予琉璃瓦、丹漆木构与金铜风铃细腻环境反射）。
function makeStudioIBL(T){
 const w=256,h=128,data=new Uint16Array(w*h*4)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=x/w,v=y/h,i=(y*w+x)*4
  // 极克制的博物馆暗底天穹 + 底部微暖地台反弹
  const rgb=[.09+.06*(1-v),.085+.045*(1-v),.08+.04*v]
  // 四盏经纬柔光箱：暖金主灯、月白冷轮廓灯、正顶漫射棚、低角地台反弹暖带
  const boxes=[
   [.22,.68,.08,.18,4.6,3.7,2.4],
   [.74,.62,.06,.22,2.4,3.1,4.2],
   [.48,.86,.26,.06,2.2,2.0,1.75],
   [.50,.18,.38,.09,1.35,0.92,0.52]
  ]
  for(const [a,b,c,d,p,q,r] of boxes){
   const l=Math.exp(-Math.pow((u-a)/c,4)-Math.pow((v-b)/d,4))
   rgb[0]+=l*p;rgb[1]+=l*q;rgb[2]+=l*r
  }
  for(let j=0;j<4;j++)data[i+j]=T.DataUtils.toHalfFloat(rgb[j]??1)
 }
 const tex=new T.DataTexture(data,w,h,T.RGBAFormat,T.HalfFloatType)
 tex.mapping=T.EquirectangularReflectionMapping;tex.needsUpdate=true;return tex
}

// 柔边多层体积太阳光柱贴图（替代僵硬平行细线，呈现博物馆聚光丁达尔光束）。
function makeGodRayTexture(T,textures){
 const c=surface(512,256)
 const g=c.createLinearGradient(0,0,512,0)
 g.addColorStop(0,'rgba(255,222,158,0.0)')
 g.addColorStop(.16,'rgba(255,222,160,0.22)')
 g.addColorStop(.52,'rgba(255,212,138,0.13)')
 g.addColorStop(.86,'rgba(255,198,118,0.04)')
 g.addColorStop(1,'rgba(255,190,105,0.0)')
 c.fillStyle=g;c.fillRect(0,0,512,256)
 // 纵向高斯羽化 + 细微明暗光丝
 const v=c.createLinearGradient(0,0,0,256)
 v.addColorStop(0,'rgba(0,0,0,1)');v.addColorStop(.24,'rgba(0,0,0,0)');v.addColorStop(.76,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,1)')
 c.globalCompositeOperation='destination-out';c.fillStyle=v;c.fillRect(0,0,512,256)
 c.globalCompositeOperation='lighter'
 for(const [y,h,a] of [[68,26,.09],[114,34,.14],[164,22,.08]]){
  const s=c.createLinearGradient(0,0,512,0)
  s.addColorStop(0,'rgba(255,232,178,0)');s.addColorStop(.32,`rgba(255,228,170,${a})`);s.addColorStop(1,'rgba(255,210,140,0)')
  c.fillStyle=s;c.fillRect(0,y,512,h)
 }
 const tex=new T.CanvasTexture(c.canvas);tex.colorSpace=T.SRGBColorSpace;textures.push(tex);return tex
}

export async function stage(host,backend,k,manual,preview,procedural=false){
 const isGL=backend==='webgl',T=isGL?await import('three'):await import('three/webgpu')
 const opt={antialias:true,alpha:true,powerPreference:'high-performance',forceWebGL:backend==='nodes'}
 const shared=preview?null:await import('../../../shared/renderer.js')
 const provided=shared?.createRenderer?await shared.createRenderer({...opt,backend,THREE:T}):null
 const r=provided?.renderer||provided||(isGL?new T.WebGLRenderer(opt):new T.WebGPURenderer(opt))
 if(!isGL)await r.init()
 if(backend==='webgpu'&&!r.backend?.isWebGPUBackend)throw Error('当前适配器未运行 WebGPU，请选择 WebGL2')
 if(isGL&&!(r.getContext() instanceof WebGL2RenderingContext))throw Error('需要 WebGL 2')
 r.info.autoReset=false;r.setClearColor(0,0);r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.08
 r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap
 host.append(r.domElement)
 const root=new T.Scene(),camera=new T.PerspectiveCamera(26,1,.05,100),V=(...p)=>new T.Vector3(...p)
 const add=(o,parent=root)=>{parent.add(o);return o}
 const pbr=(color,metalness=.1,roughness=.45)=>new T.MeshStandardMaterial({color,metalness,roughness})
 const flat=(color,opacity=1)=>new T.MeshBasicMaterial({color,opacity,transparent:opacity<1,depthWrite:opacity>=1,toneMapped:false})
 const mesh=(geo,mat,x,y,z,parent)=>{const o=add(new T.Mesh(geo,mat),parent);o.position.set(x,y,z);return o}

 // 博物馆级四点布光 + 离线 HDR 柔光箱环境贴图 + 檐下暖反弹光
 const sun=add(new T.DirectionalLight(0xffe1b8,3.45))
 sun.castShadow=true;sun.shadow.mapSize.setScalar(manual&&host.clientWidth<650?512:2048)
 Object.assign(sun.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:.4,far:30})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.normalBias=.003;sun.shadow.bias=-.00008;sun.shadow.radius=2.2
 const hemi=add(new T.HemisphereLight(0xfff4e2,0x8a6d56,.92))
 const rim=add(new T.DirectionalLight(0xbadbff,2.15));rim.position.set(2.8,4.6,-5.4)
 const bounce=add(new T.DirectionalLight(0xffcf96,1.18));bounce.position.set(-1.6,.55,4.2)

 const {groups,textures,procedural:isProc}=await model(T,procedural),coat=await finish(T,groups,!isGL)
 const envTex=makeStudioIBL(T);textures.push(envTex);root.environment=envTex;root.environmentIntensity=.72

 const monument=add(new T.Group());monument.position.set(-1.13,0,.19)
 for(const g of groups)monument.add(g)

 // 精密测绘石台底座（随三套主题自适应石材与铜环质感）
 const stone=pbr(0x26252c,.28,.42),gold=pbr(0xd8a85a,.80,.24),black=pbr(0x101116,.30,.46)
 const deck=add(new T.Group())
 for(const [radius,y,th,m] of [[3.80,-.074,.14,stone],[3.78,-.155,.024,gold],[3.75,-.24,.15,black],[3.68,-.325,.026,gold],[3.62,-.35,.03,stone]]){
  mesh(new T.CylinderGeometry(radius,radius,th,196),m,0,y,0,deck)
 }
 function tex(c){const t=new T.CanvasTexture(c.canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;textures.push(t);return t}
 const small=manual&&host.clientWidth<650
 const floor=surface(small?768:3072,small?768:3072),glass=surface(small?450:1800,small?510:2040)
 const floorMap=tex(floor),boardMap=tex(glass)
 const mat=new T.MeshStandardMaterial({map:floorMap,roughness:.62,metalness:.22})
 const disk=mesh(new T.CircleGeometry(3.794,196),mat,0,0,0,deck)
 disk.rotation.x=-Math.PI/2;disk.receiveShadow=true

 // 右侧悬浮字骨测绘灯箱板（拉丝黄铜外框）
 const board=add(new T.Group());board.position.set(3.19,2.92,.68)
 const paper=mesh(new T.PlaneGeometry(3.26,3.695),new T.MeshBasicMaterial({map:boardMap,transparent:true,depthWrite:false,toneMapped:false,side:T.DoubleSide}),0,0,0,board)
 paper.renderOrder=6
 for(const sign of [-1,1]){
  mesh(new T.BoxGeometry(.014,3.712,.026),gold,sign*1.635,0,0,board)
  mesh(new T.BoxGeometry(3.284,.014,.026),gold,0,sign*1.852,0,board)
 }
 const c=surface(256,256),s=c.createRadialGradient(128,128,20,128,128,128)
 s.addColorStop(0,'#000000e6');s.addColorStop(1,'#00000000');c.fillStyle=s;c.fillRect(0,0,256,256)
 const shadeMat=new T.MeshBasicMaterial({map:tex(c),transparent:true,depthWrite:false,opacity:.92})
 const shade=mesh(new T.PlaneGeometry(10.2,9.2),shadeMat,0,-.45,0);shade.rotation.x=-Math.PI/2
 const contact=mesh(new T.PlaneGeometry(2.94,2.96),shadeMat,-1.13,.006,.19);contact.rotation.x=-Math.PI/2

 // X-Ray 力学与日轨分析层
 const analysis=add(new T.Group()),slate=flat('#4a78ae',.076);slate.wireframe=true;slate.side=T.FrontSide
 const ink=flat('#d6eaff',.41);ink.wireframe=true;ink.depthTest=false
 const yellow=flat('#ffb450'),ice=flat('#68ffe1')
 const forces=add(new T.Group(),analysis);forces.position.copy(monument.position)
 function line(pts,color,parent=analysis,w=1,opacity=1){
  const lm=new T.LineBasicMaterial({color,linewidth:w,transparent:opacity<1,opacity,toneMapped:false})
  return add(new T.Line(new T.BufferGeometry().setFromPoints(pts),lm),parent)
 }
 function beam(a,b,width,m,parent){
  const h=a.distanceTo(b),o=mesh(new T.CylinderGeometry(width,width,h,10),m,0,0,0,parent)
  o.position.lerpVectors(a,b,.5);o.quaternion.setFromUnitVectors(V(0,1,0),b.clone().sub(a).normalize());return o
 }
 const steps=[.22,1.25,1.73,2.17,2.52,2.89,3.29,3.68,4.23]
 const hub=[]
 for(let j=0;j<steps.length;j++){
  let n=add(new T.Group(),forces);hub.push(n)
  const rad=.145+steps[j]*.084
  const a=mesh(new T.TorusGeometry(rad,.013,6,64),j%2?yellow:ice,0,0,0,n);a.rotation.x=Math.PI/2
  mesh(new T.SphereGeometry(.058,12,10),ice,0,0,0,n)
  if(j!==0)mesh(new T.ConeGeometry(.063,.144,9),yellow,0,-.142,0,n).rotation.z=Math.PI
 }
 for(const m of [ice,yellow]){m.depthTest=false;m.transparent=true}
 const paths=[]
 for(let j=1;j<9;j++)for(const side of [-1,0,1]){
  const p=beam(V(),V(0,1,0),side?.009:.018,side?ice:yellow,forces)
  p.renderOrder=3;paths.push({j,side,p})
 }
 const solarArc=add(new T.Group(),analysis);solarArc.position.set(-1.13,2.4,.19)
 const arcPoints=Array.from({length:91},(_,i)=>V(-3.17*Math.cos(i*tau/360),3.17*Math.sin(i*tau/360),0))
 line(arcPoints,0x93cafa,solarArc)
 for(let i=0;i<=90;i+=2)line([arcPoints[i],arcPoints[i].clone().multiplyScalar(i%10?.983:.94)],0xdae6f7,solarArc)
 line([V(-3.14,0,0),V(),V(0,3.2,0)],0x6786ab,solarArc)
 const needle=beam(V(),V(-3.26,0,0),.012,yellow,solarArc)
 for(const group of [solarArc,forces])group.traverse(o=>{if(o.material){o.material.depthTest=false;o.material.transparent=true;o.renderOrder=3}})

 // 实时汴京太阳体积光柱 + 台面影深光斑标尺 + 确定性悬浮金尘（预分配零分配）
 const latitude=add(new T.Group());latitude.position.copy(solarArc.position)
 const lmat=flat(0xffcc78,.42)
 const lightpath=beam(V(),V(0,1,0),.008,lmat,latitude)
 const groundBeam=beam(V(),V(0,1,0),.009,flat(0xffb85c,.38),latitude)
 const shadowRing=mesh(new T.RingGeometry(.11,.155,48),flat(0xffca72,.78),0,0,0,root)
 shadowRing.rotation.x=-Math.PI/2;shadowRing.position.y=.016
 const shadowDot=mesh(new T.CircleGeometry(.045,24),flat(0xffe5ae,.88),0,0,0,root)
 shadowDot.rotation.x=-Math.PI/2;shadowDot.position.y=.018
 const dash=beam(V(),V(0,1,0),.012,yellow,analysis)
 mesh(new T.SphereGeometry(.044,12,8),flat(0xffc96d),0,0,0,latitude)

 const cast=add(new T.Group())
 const texRay=makeGodRayTexture(T,textures)
 const rayMat=new T.MeshBasicMaterial({map:texRay,transparent:true,opacity:.36,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,toneMapped:false})
 const shaftA=mesh(new T.PlaneGeometry(8.6,2.15),rayMat,0,0,0,cast)
 const shaftB=mesh(new T.PlaneGeometry(8.6,1.65),rayMat,0,0,0,cast);shaftB.rotation.x=Math.PI/2.6
 // 96 枚确定性微漂金尘微粒（沿太阳光柱慢浮）
 const dustCount=96,dustBase=new Float32Array(dustCount*3),dustPos=new Float32Array(dustCount*3)
 let dSeed=417
 for(let i=0;i<dustCount;i++){
  const r0=()=>{dSeed=Math.imul(16807,dSeed)>>>0;return dSeed/2147483647}
  dustBase[i*3]=(r0()-.5)*6.2;dustBase[i*3+1]=(r0()-.5)*2.0;dustBase[i*3+2]=(r0()-.5)*2.2
 }
 const dustGeo=new T.BufferGeometry()
 dustGeo.setAttribute('position',new T.BufferAttribute(dustPos,3))
 const dustMat=new T.PointsMaterial({color:0xffe2a8,size:.042,transparent:true,opacity:.48,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false})
 const dust=add(new T.Points(dustGeo,dustMat),cast)

 function span(o,a,b){
  o.scale.y=Math.max(.001,a.distanceTo(b));o.position.lerpVectors(a,b,.5)
  o.quaternion.setFromUnitVectors(V(0,1,0),b.clone().sub(a).normalize())
 }

 let key='',boardKey='',prevCurve=-1,pts=[]
 function apply(mode,plane=false){
  const x=mode==='xray',d=mode==='dissolve',k0=tokens(k),os=offsets(k.explodeFactor)
  const lightTheme=k.themePreset===1&&!x,blueTheme=k.themePreset===2&&!x
  host.style.setProperty('--ground',k0.bg);host.style.setProperty('--accent',k0.accent);host.style.setProperty('--type',k0.ink)
  host.dataset.theme=k.themePreset

  // 三套主题协同切换底座与棚内环境光强度
  stone.color.setHex(lightTheme?0xcbc2b2:blueTheme?0x1b2d4a:0x26252c)
  black.color.setHex(lightTheme?0x9e927f:blueTheme?0x0f1a2e:0x101116)
  gold.color.setHex(lightTheme?0xaa7f3d:0xd8a85a)
  shadeMat.opacity=lightTheme?.36:.92
  root.environmentIntensity=x?.22:lightTheme?.92:blueTheme?.78:.74
  hemi.intensity=lightTheme?1.22:.92
  sun.intensity=lightTheme?3.15:3.55
  rayMat.opacity=lightTheme?.16:.38
  dustMat.opacity=lightTheme?.18:.46

  const keyA=[k0.tokenHash,x].join()
  if(key!==keyA){key=keyA;pts=table(floor,k,x);floorMap.needsUpdate=true}
  if(boardKey!==keyA+k.solarDeclination){
   boardKey=keyA+k.solarDeclination;plate(glass,k,x);boardMap.needsUpdate=true
  }
  analysis.visible=x;cast.visible=!x;latitude.visible=!x
  r.shadowMap.enabled=!x
  const a=solar(k.solarDeclination),angle=a.angle*tau/360
  sun.position.set(-12*Math.cos(angle),12*Math.sin(angle),0)
  const dir=sun.position.clone().normalize()
  span(lightpath,V(),dir.clone().multiplyScalar(5.8))
  const groundPt=V(latitude.position.x+a.shadow,.018,.19)
  span(groundBeam,V(),V(a.shadow,-2.382,0))
  const inDeck=Math.hypot(groundPt.x,groundPt.z)<=3.72
  shadowRing.visible=!x&&inDeck;shadowDot.visible=!x&&inDeck
  shadowRing.position.set(groundPt.x,.016,groundPt.z)
  shadowDot.position.set(groundPt.x,.018,groundPt.z)
  cast.position.copy(latitude.position).addScaledVector(dir,2.45)
  cast.rotation.set(0,0,-angle)
  span(dash,latitude.position,V(latitude.position.x+a.shadow,.021,.19))
  needle.rotation.z=Math.PI/2-angle;needle.position.copy(dir).multiplyScalar(1.63)
  coat.update(k,d?plane?2:1:0)

  // 物理校准丹漆与强调色联动（杜绝旧版 g*=17, b*=21 HDR 过曝畸变，保留木纹包浆与清漆层次）
  const lGain=.76+.62*(k.accentLightness-.30)/.55
  for(const [id,m] of coat.mats){
   if(id==='zhu'||id==='ox'){
    if(k.themePreset===2){
     m.color.setRGB(.72*lGain,.88*lGain,1.12*lGain)
    }else if(k.themePreset===1){
     m.color.setRGB(1.06*lGain,.96*lGain,.92*lGain)
    }else{
     m.color.setRGB(1.08*lGain,.94*lGain,.88*lGain)
    }
   }
  }
  groups.forEach((g,i)=>{
   g.position.y=os[i];hub[i].position.y=steps[i]+os[i]
   for(const part of g.children){
    part.material=x?part.userData.real.name==='cedar'?ink:slate:part.userData.real
   }
  })
  function anchor(j,side){return V(side*[0,0,1.14,1.14,1.14,1.14,1.33,1.33,1.6][j],hub[j].position.y,side?.07:0)}
  for(let {j,side,p} of paths)span(p,anchor(j-1,side),anchor(j,side))
  if(prevCurve!==k.curveTension){
   const lookup=new Map()
   for(const part of groups[8].children){
    const g=part.geometry,attr=g.attributes.position
    const rest=(g.userData.y??=attr.array.slice())
    for(let i=0;i<attr.count;i++){
     const u=attr.getX(i);if(u<=0)continue
     if(!lookup.has(u))lookup.set(u,height(k,u)-height({curveTension:.65},u))
     attr.setY(i,Math.max(3.982,rest[i*3+1]+lookup.get(u)*(.85+.095*attr.getZ(i))))
    }
    attr.needsUpdate=true;g.computeBoundingSphere()
   }
   prevCurve=k.curveTension
  }
  return {sun:a,token:k0,count:pts.length}
 }
 let aim=V(.14,2.25,0),yaw=.36,pitch=.291,dist=19.65
 function pose(y=.36,p=.291,z=19.65,at=[.14,2.25,0]){yaw=y;pitch=p;dist=z;aim.set(...at)}
 function updateCamera(tick){
  const ratio=camera.aspect,adjust=Math.max(1,1.59/ratio)*(1+Math.max(0,k.explodeFactor-24)*.0025)
  camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(dist*adjust).add(aim)
  const up=Math.max(0,k.explodeFactor-22)*.012;camera.position.y+=up
  camera.lookAt(aim.clone().add(V(0,up,0)))
  board.quaternion.copy(camera.quaternion);board.rotateY(-.118)
  board.position.y=2.92+.018*Math.sin(tick/120*.74)
  // 确定性更新微漂金尘位置（纯 tick 函数，保证回放与截帧 100% 确定）
  const t=tick/120
  for(let i=0;i<dustCount;i++){
   const bx=dustBase[i*3],by=dustBase[i*3+1],bz=dustBase[i*3+2]
   dustPos[i*3]=bx+Math.sin(t*.42+i*.7)*.18
   dustPos[i*3+1]=by+Math.cos(t*.31+i*1.1)*.14
   dustPos[i*3+2]=bz+Math.sin(t*.27+i*.5)*.12
  }
  dustGeo.attributes.position.needsUpdate=true
 }
 function draw(tick){
  updateCamera(tick)
  r.info.reset();r.render(root,camera)
  let t=r.info.render
  return {draw:t.drawCalls??t.calls,triangles:t.triangles,tick,xyz:camera.position.toArray(),target:aim.toArray(),yaw,pitch}
 }
 function resize(){
  const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight)
  camera.aspect=w/h;camera.updateProjectionMatrix()
  r.setPixelRatio(manual?1:Math.min(devicePixelRatio,1.75));r.setSize(w,h,false)
 }
 // 任意分辨率（默认 4K 3840×2160）观展留影，try/finally 无损复原当前视口
 function renderStill(tick,width,height,drawBackdrop){
  const prevW=Math.max(1,host.clientWidth),prevH=Math.max(1,host.clientHeight)
  const prevPR=r.getPixelRatio()
  const out=document.createElement('canvas');out.width=width;out.height=height
  const ctx=out.getContext('2d')
  try{
   camera.aspect=width/height;camera.updateProjectionMatrix()
   r.setPixelRatio(1);r.setSize(width,height,false)
   updateCamera(tick);r.info.reset();r.render(root,camera)
   drawBackdrop?.(ctx,width,height);ctx.drawImage(r.domElement,0,0,width,height)
   return out
  }finally{
   camera.aspect=prevW/prevH;camera.updateProjectionMatrix()
   r.setPixelRatio(prevPR);r.setSize(prevW,prevH,false)
   updateCamera(tick);r.info.reset();r.render(root,camera)
  }
 }
 resize()
 async function dispose(){
  const before={...r.info.memory};const pool=new Set([...textures,...coat.mats.values(),slate,ink,rayMat,dustMat,shadeMat])
  root.traverse(o=>{if(o.geometry)pool.add(o.geometry);if(o.material)pool.add(o.material)})
  let released=0
  for(const o of pool){o.addEventListener('dispose',()=>released++,{once:true});o.dispose()}
  root.environment=null;sun.shadow.dispose();root.clear()
  if(r.backend?.device)await r.backend.device.queue.onSubmittedWorkDone()
  await r.dispose();if(isGL)r.forceContextLoss()
  r.domElement.remove()
  return {before,after:{...r.info.memory},objects:pool.size,disposed:released,remaining:pool.size-released,nodes:root.children.length}
 }
 return {apply,pose,draw,resize,renderStill,dispose,groups,canvas:r.domElement,renderer:r,source:(isProc?'procedural · ':'')+(provided?'shared':'r187'),pan:(dx,dy)=>{yaw-=dx*.006;pitch=Math.max(-1.3,Math.min(1.51,pitch+dy*.006))},zoom:d=>dist=Math.max(4,Math.min(33,dist*Math.exp(d*.001)))}
}
