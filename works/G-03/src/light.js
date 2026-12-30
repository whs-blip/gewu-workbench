import {generator} from './structure.js'
export async function softbox(T,r,scene){
 // Linear floating point lat-long radiance, convolved by Three PMREM
 const w=512,h=256,b=new Float32Array(w*h*4)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  let u=i/w,v=j/h
  const panel=(cx,cy,sw,sh)=>Math.exp(-(((u-cx)/sw)**12+((v-cy)/sh)**12))
  const w1=panel(.25,.627,.095,.125)*4.3,w2=panel(.49,.62,.035,.127)*6,w3=panel(.805,.695,.093,.069)*7.5
  const sky=.047+.137*v*v
  b.set([sky+w1*.86+w2*.65+w3,sky+w1*.67+w2*.89+w3*.69,sky+w1*.51+w2+w3*.47,1],(j*w+i)*4)
 }
 const env=new T.DataTexture(b,w,h,T.RGBAFormat,T.FloatType)
 env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true
 const p=new T.PMREMGenerator(r),target=p.fromEquirectangular(env)
 scene.environment=target.texture;scene.environmentIntensity=.213
 env.dispose()
 return ()=>{scene.environment=null;target.dispose();p.dispose()}
}
function spriteTexture(T,beam=false){
 const c=document.createElement('canvas');c.width=c.height=512
 const x=c.getContext('2d')
 if(beam){
  let rand=generator(893)
  const g=x.createLinearGradient(0,0,512,0)
  for(const [a,b]of [[0,0],[.23,.23],[.68,.73],[.83,1],[1,0]])g.addColorStop(a,'rgba(157,212,255,'+b+')')
  for(let i=0;i<160;i++){let y=rand()*512;x.globalAlpha=rand()*.09*Math.sin(y*Math.PI/512);x.fillStyle=g;x.fillRect(0,y,512,rand()*39)}
 }else{
  const g=x.createRadialGradient(256,256,0,256,256,255)
  for(let [s,v]of [[0,1],[.075,.68],[.21,.33],[.43,.119],[.78,.025],[1,0]])g.addColorStop(s,'rgba(255,255,255,'+v+')')
  x.fillStyle=g;x.fillRect(0,0,512,512)
 }
 const t=new T.CanvasTexture(c);return t
}
export function lighting(T,scene){
 const group=new T.Group();scene.add(group)
 const v=(...args)=>new T.Vector3(...args)
 const add=o=>{group.add(o);return o}
 const sun=add(new T.DirectionalLight(0xc0eaff,3.78))
 sun.castShadow=true
 sun.shadow.mapSize.setScalar(2048)
 Object.assign(sun.shadow.camera,{near:.2,far:38,left:-9.3,right:9.3,top:9.3,bottom:-9.3})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.normalBias=.007;sun.shadow.bias=-.00012;sun.shadow.radius=2
 sun.target.position.set(0,1,0);add(sun.target)
 add(new T.HemisphereLight(0xffdeb2,0xd17854,.24))
 add(new T.DirectionalLight(0xffdea9,.62)).position.set(-5,5,10)
 add(new T.DirectionalLight(0xa2b5d6,.45)).position.set(-1,8,-7)
 const glow=spriteTexture(T),fog=spriteTexture(T,true)
 const glows=[],rays=[]
 function halo(x,y,z,d,color,op){
  const s=add(new T.Sprite(new T.SpriteMaterial({map:glow,color,opacity:op,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false})))
  s.position.set(x,y,z);s.scale.set(d,d,1);s.renderOrder=4
  return s
 }
 function point(x,y,z,i,radius,d=0,c=0xff9b47){
  const l=add(new T.PointLight(c,i,radius,1.75));l.position.set(x,y,z)
  const h=d?halo(x,y,z+.172,d,c,.56):null;glows.push([l,i,h]);return l
 }
 point(-2.04,1.51,3.015,2.37,3.8,2.04)
 point(1.69,.839,3.419,1.71,3.05,1.91,0xff631e)
 for(const a of [-1,1]){
  point(3.08*a,2.287,3.012,3.6,5,2.2)
  point(3.092*a,5.294,3.8,4.73,5.1,2.7)
 }
 point(.25,-.35,5.94,1.27,3.75,0,0xffbd6e)
 point(-.45,1.7,3.6,.864,3.04,0,0xffd6ab)
 const shrine=point(0,4.88,1.54,4.52,5,1.8,0xffb140)
 const spill=point(0,4.31,3.65,4.29,5,0,0xffac4e)
 const rand=generator(183)
 for(let i=0;i<5;i++){
  const high=i>=3
  const plane=add(new T.Mesh(new T.PlaneGeometry(6.68,1.44),new T.MeshBasicMaterial({map:fog,blending:T.AdditiveBlending,opacity:.35,depthWrite:false,transparent:true,side:T.DoubleSide,toneMapped:false})))
  plane.renderOrder=2
  rays.push([plane,(high?5.622:2.296)+rand()*.519,1.75+rand()*1.45,rand()*.47+.49])
 }
 const n=673,rest=new Float32Array(n*3)
 for(let i=0;i<rest.length;i+=3){
  rest[i]=rand()*5.15-.02;rest[i+1]=rand()*2.38+.22+(i%2?3.48:0);rest[i+2]=rand()*4.31-.89
 }
 const cloud=new T.BufferGeometry(),attr=new T.BufferAttribute(rest.slice(),3)
 cloud.setAttribute('position',attr)
 const dust=add(new T.Points(cloud,new T.PointsMaterial({size:.016,color:0xffead0,transparent:true,opacity:.55,depthWrite:false,blending:T.AdditiveBlending})))
 dust.frustumCulled=false;dust.renderOrder=3
 const pool=add(new T.Mesh(new T.PlaneGeometry(22,18),new T.MeshBasicMaterial({map:glow,transparent:true,opacity:.96,depthWrite:false,color:0x000000})))
 pool.position.set(0,-1.87,0);pool.rotation.x=-Math.PI/2
 const shadows=[]
 for(const upper of [false,true]){
  const c=document.createElement('canvas');c.width=1536;c.height=1316
  const x=c.getContext('2d')
  x.translate(768,658);x.scale(1536/12.6,1316/10.8)
  function patch(a,b,w,d,amount){
   x.save();x.translate(a,b);x.scale(w,d)
   const g=x.createRadialGradient(0,0,0,0,0,1)
   for(const [t,o] of [[0,1],[.4,.86],[.68,.4],[1,0]])g.addColorStop(t,'rgba(19,4,2,'+amount*o+')')
   x.fillStyle=g;x.fillRect(-1,-1,2,2);x.restore()
  }
  for(const side of [-1,1]){
   for(const a of [3.986,5.88])for(const b of [4.33,.17,-4.45])patch(a*side,b,.86,.83,.95)
   for(const b of [1.058,-1.415])patch(3.072*side,b,1.19,.92,.883)
   patch(5.4*side,0,1.54,6,.71)
  }
  if(upper)patch(0,1.72,4.1,3.77,.79)
  else{
   for(const point of [[-.65,3.12,2.66,1.31],[2.68,3.05,1.01,.94],[1.69,3.43,.6,.57],[.13,2.068,.59,.44],[5.08,3.3,1.32,1.18],[-2.52,4.21,.71,.65],[3.19,4.08,.72,.56],[-4.84,1.05,1.49,2.4]])patch(...point,.94)
   for(const a of [-2.16,.858,2.25,3.11])for(const b of [2.69,3.54])patch(a,b,.36,.32,1)
  }
  patch(0,-3.78,11,6.15,.88)
  const plane=add(new T.Mesh(new T.PlaneGeometry(12.6,10.8),new T.MeshBasicMaterial({transparent:true,map:new T.CanvasTexture(c),depthWrite:false})))
  plane.rotation.x=-Math.PI/2;plane.position.y=(upper?3.48:0)+.003
  shadows.push(plane)
 }
 const flash=halo(0,5.889,3.37,2.41,0xff4315,0)
 function update(vw,k,mode){
  const t=vw.time,a=k.sunAngle*Math.PI/180,X=mode==='xray',d=mode==='dissolve'
  shadows.forEach(m=>m.visible=!X&&!d)
  sun.position.set(16*Math.cos(a),1+16*Math.sin(a),-1.56)
  for(const [i,[light,p,s]] of glows.entries()){
   let gain=k.lanternGlow*(1+.026*Math.sin(t*6.3+i)+.015*Math.sin(t*11.9))
   if(light===shrine)gain*=vw.open
   if(light===spill)gain*=.24+vw.open
   light.intensity=p*gain
   if(s){s.visible=!X&&!d;s.material.opacity=gain*.78}
  }
  flash.visible=!X&&vw.gesture==='refuse'&&vw.age<1.5
  flash.material.opacity=flash.visible?Math.sin(vw.age*Math.PI*2)**2*(1-vw.age/1.5):0
  for(let [o,y,z,p]of rays){
   o.rotation.z=a;o.position.set(5.898-3.3*Math.cos(a),y-3.3*Math.sin(a),z+.2)
   o.visible=!X&&!d&&!!k.dustDensity
   o.material.opacity=k.dustDensity*p
  }
  dust.visible=!X&&!d&&k.dustDensity>0
  for(let i=0;i<rest.length;i+=3)attr.setXYZ(i/3,rest[i]+Math.sin(i+t*.42)*.127,rest[i+1]+Math.cos(t*.23+i)*.147,rest[i+2])
  attr.needsUpdate=true;dust.material.opacity=k.dustDensity*.48
 }
 return {update,sun}
}
