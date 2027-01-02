import * as T from './three.webgpu.js'
import {seed,timeScale,localStep,clamp,smooth} from './field.mjs'
import {waterMaterial,beadMaterial,snowMaterial} from './light.mjs'
const {sin,cos,PI}=Math, V=T.Vector3
const breakers=[[-1,-1.45,6.02,5.26,6.78],[1,-6.3,12.35,2.93,4.6],[-1,-16.77,10.56,3.54,6.93],[1,-19.7,7.9,4.23,9],[-1,-27,6.8,4.4,8.9],[1,-34,9,6,10]]
// A plunging lip swept along a ragged crest. u is longitudinal, v goes from trough to tip.
// Remap the sculpted crest to the first-person lens. The clock still runs on each vertex.
function breaker(b,u,v){
 if(b.mesh){
  const i=Math.round((u+1)*127.5)+256*Math.round(v*236)
  const a=b.mesh.attributes.position
  const depth=-a.getZ(i)
  return [a.getX(i)*1.34,Math.max(-.23,a.getY(i)*1.4-.131*depth+.223),8-depth*1.12]
 }
 const [side,mid,reach,high,span]=b
 const z=mid+span*u, envelope=Math.pow(Math.max(0,1-u*u),2.1)
 const ridges=sin(z*3.1+v*6)*.09+sin(z*7.1-v*3.3)*.038+sin(z*15+v*4)*.021+sin(z*28.5-v*4)*.009
 const amp=high*envelope*(1+.072*sin(z*2.75)+.044*sin(z*4.7)+ridges*.26)
 const phi=v*2.28
 const lip=smooth(.57,1,v)
 const tear=(sin(z*24.6)+sin(z*8.53+1.6)+sin(z*3.27+2.1))*.085*lip
 const x=reach-.48+u*1.35-2.85*(1-v)**4+1.08*sin(v*PI)-lip*(1.97+tear)+ridges+.183*lip*sin(z*4.3+v*3)-.19*smooth(.972,1,v)*sin(z*16.51)
 const y=amp*(1-cos(phi*1.17))* .566 +amp*(.22*sin(v*PI)) -amp*.228*smooth(.748,1,v)
 return [side*x,y+tear+v*ridges*1.38-.17+lip*(.068*sin(z*17+v*6)+.056*cos(z*29-v*9)),z+lip*(.11*sin(z*.86)+.25)+.12*ridges]
}
function sheet(scene,mat,b){
 const cols=b?.mesh?255:b?337:190,rows=b?.mesh?236:b?55:230
 const g=new T.PlaneGeometry(1,1,cols,rows),p=g.attributes.position,uv=g.attributes.uv
 const flow=new T.BufferAttribute(new Float32Array(p.count),1)
 const foam=new T.BufferAttribute(new Float32Array(p.count),1)
 g.setAttribute('flow',flow)
 if(b)g.setAttribute('froth',foam)
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
  const k=i+j*(cols+1),u=i/cols*2-1,v=j/rows
  if(b){
   const pt=breaker(b,u,v)
   p.setXYZ(k,...pt)
   uv.setXY(k,u*b[4]*1.23,v*6.6+sin(u*16)*.15+sin(u*54)*.074)
   foam.setX(k,clamp(.19+smooth(.45,.86,v)*.81+sin(u*65+v*3)*.12+sin(u*92)*.086+sin(v*14+u*46)*.08))
  }else{
   const x=u*(17+Math.abs(u)**5*50),z=15-v*55-140*v**12
   p.setXYZ(k,x,0,z);uv.setXY(k,x*.124,z*.25)
  }
 }
 const base=p.array.slice()
 const mesh=new T.Mesh(g,mat)
 mesh.frustumCulled=false;scene.add(mesh)
 let fresh=true
 const norm=g.attributes.normal
 return (dt,f)=>{
  if(!fresh&&!f.lit&&f.radius<0)return
  if(!fresh&&b&&f.radius<0&&Math.abs(b[1]-f.c.z)>f.range+b[4]+2)return
  const q=p.array
  let changed=false
  for(let i=0,k=0;i<p.count;i++,k+=3){
   const d=localStep(dt,timeScale(q[k],q[k+1],q[k+2],f),f.rate)
   if(!fresh&&!d)continue
   changed=true
   const t=flow.array[i]+=d,x=base[k],z=base[k+2]
   if(b){
    const h=base[k+1],fall=clamp(4.905*t*t/Math.max(.1,h+.34))
    q[k]=x-b[0]*Math.min(1.2,t)*.64*clamp(h*.28)
    q[k+1]=h-(h+.34)*fall+.082*sin(6*t+2*z)*fall
   }else{
    q[k+1]=.117*sin(z*1.72+1.16*x-2.1*t)+.065*sin(z*3.75-x*1.75+t*3.5)+.043*sin(x*5.8+z*4.81-t*4.1)+.032*sin(z*9.63-x*5.3-t*4.9)
    q[k+1]+=.23*sin(z*.68+x*.82-1.4*t)*smooth(1.6,7,Math.abs(x))
   }
  }
  if(changed){
   // Centred tangents on the structured grid avoid expanding and averaging six faces per sample.
   const stride=(cols+1)*3,out=norm.array
   for(let i=0,k=0;i<p.count;i++,k+=3){
    const col=i%(cols+1),l=col?k-3:k,r=col<cols?k+3:k
    const a=k>=stride?k-stride:k,c=k<q.length-stride?k+stride:k
    const x=q[r]-q[l],y=q[r+1]-q[l+1],z=q[r+2]-q[l+2]
    const u=q[c]-q[a],v=q[c+1]-q[a+1],w=q[c+2]-q[a+2]
    const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u
    const h=-1/Math.sqrt(nx*nx+ny*ny+nz*nz+1e-16)
    out[k]=nx*h;out[k+1]=ny*h;out[k+2]=nz*h
   }
   norm.needsUpdate=p.needsUpdate=flow.needsUpdate=true
  }
  fresh=false
 }
}
function snowAtlas(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=512
 const g=canvas.getContext('2d')
 function halo(x,y,r,alpha){
  const a=g.createRadialGradient(x,y,0,x,y,r)
  for(const [t,v] of [[0,1],[.17,.9],[.39,.44],[.84,.04],[1,0]])a.addColorStop(t,'rgba(255,255,255,'+alpha*v+')')
  g.fillStyle=a;g.fillRect(x-r,y-r,r*2,r*2)
 }
 halo(128,128,126,.95);halo(128,384,123,.42)
 g.save();g.translate(384,128);g.rotate(.64);g.scale(.116,1);halo(0,0,125,1);g.restore()
 g.translate(384,384);halo(0,0,124,.24)
 g.lineCap='round';g.shadowColor='#abedff';g.shadowBlur=2
 for(let i=0;i<6;i++){
  g.rotate(PI/3)
  for(const pass of [0,1]){
   g.strokeStyle=pass?'#f7ffff':'#84c3e9';g.lineWidth=pass?2.15:4
   g.beginPath();g.moveTo(0,0);g.lineTo(0,-117)
   for(let side of [-1,1]){
    g.moveTo(0,-22);g.lineTo(18*side,-29);g.lineTo(0,-52)
    for(const y of [51,71,90]){
     const w=(116-y)*.45
     g.moveTo(0,-y);g.lineTo(side*w,-y-w)
     g.moveTo(side*w*.57,-y-w*.57);g.lineTo(side*w*.57,-y-w*.94)
    }
    g.moveTo(0,-96);g.lineTo(side*6,-105);g.lineTo(0,-117)
   }
   g.stroke()
  }
 }
 const t=new T.CanvasTexture(canvas);t.needsUpdate=true
 return t
}
function storm(scene,cam){
 const rand=seed(137),cloud=[],drops=[]
 const add=(x,y,z,r,kind,alpha,speed)=>cloud.push({x,y,z,r,kind,alpha,speed,a:rand()*6,t:0})
 for(let i=0;i<6100;i++){
  const k=rand(),r=rand()**3
  add(rand()*36-18,rand()*12-.7,12-rand()*55,.009+.046*r,k<.58?1:k<.92?0:3,.46+.53*rand(),.75+rand())
 }
 for(let i=0;i<520;i++)add((rand()-.5)*18,1+rand()*5,5-rand()*35,.13+rand()*.33,2,.14+rand()*.28,.76)
 for(const b of breakers){
  for(let i=0;i<1570;i++){
   const u=rand()*1.66-.83,v=.67+rand()*.33
   let [x,y,z]=breaker(b,u,v)
   const size=rand()**2
   const dispersion=rand()**3
   x-=b[0]*(size*.58+dispersion*1.1)
   y+=size*.6+dispersion*(rand()*1.64-.58)
   z+=rand()*.3
   if(i<178)drops.push({x,y,z,r:.006+rand()**3*.033,vx:-b[0]*(.3+rand()),vy:rand()*1.1,t:0})
   else add(x,y,z,.008+rand()**3*.058,i%6===0?2:0,.42+rand()*.58,-b[0]*(.3+rand()))
  }
 }
 const endOfFoam=cloud.length
 for(const [x,y,z,r] of [[-.69,2.86,6.79,.03],[.96,3.20,6.54,.036],[-1.48,2.37,5.59,.083],[.16,3.107,6.84,.019],[-.37,2.45,6.58,.026],[-1.35,3.35,5.8,.045],[.47,2.28,6.72,.037]]){
  add(x,y,z,r,3,.93,.53)
 }
 const endOfSnow=cloud.length
 for(const [x,y,z] of [[-1.31,2.24,5.9],[.7,2.88,6.68],[-1.9,3.36,4.57],[-.68,2.9,5.52]]){
  for(let j=0;j<21;j++)drops.push({x:x+rand()*.58,y:y+rand()*.44,z:z+rand()*.41,r:.002+.023*rand()**4,vx:-.18,vy:0,t:0})
 }
 // Jets peel off the lip in groups. Each droplet samples the field independently.
 const streaks=seed(696)
 for(const b of breakers){
  for(let i=0;i<82;i++){
   const u=streaks()*1.43-.715,[x,y,z]=breaker(b,u,.787+streaks()*.14)
   const len=.36+streaks()*1.06,offset=streaks()-.56
   for(let j=0;j<15;j++){
    const t=(j+streaks())/15
    const noise=()=>t*(streaks()-.5)*.27
    const h=y+len*(t*1.70-.93*t*t)+noise()
    add(x-b[0]*len*t+noise(),h,z+t*offset+noise(),(.047+.058*streaks())*(1-.52*t),j%5===0?1:0,.5+streaks()*.49,-b[0]*(.69+streaks()*.51))
   }
  }
 }
 const beads=new T.InstancedMesh(new T.SphereGeometry(1,12,9),beadMaterial(),drops.length)
 beads.frustumCulled=false;scene.add(beads)
 const g=new T.BufferGeometry(),N=cloud.length
 const p=new T.BufferAttribute(new Float32Array(N*12),3)
 const tex=new T.BufferAttribute(new Float32Array(N*8),2),alpha=new T.BufferAttribute(new Float32Array(N*4),1)
 const idx=[]
 cloud.forEach((o,i)=>{
  const k=i*4,x=(o.kind%2)*.5,y=o.kind<2?.5:0
  idx.push(k,k+1,k+2,k,k+2,k+3)
  for(let j=0;j<4;j++){
   tex.setXY(k+j,x+(j===1||j===2?.499:.001),y+(j>1?.499:.001))
   alpha.setX(k+j,o.alpha)
  }
 })
 g.setIndex(idx);g.setAttribute('position',p);g.setAttribute('uv',tex);g.setAttribute('alpha',alpha)
 const mesh=new T.Mesh(g,snowMaterial(snowAtlas()))
 mesh.frustumCulled=false;mesh.renderOrder=4;scene.add(mesh)
 const obj=new T.Object3D(),east=new V(),up=new V()
 let fresh=true
 const boundary=6620
 return (dt,f)=>{
  const m=cam.matrixWorld.elements
  east.set(m[0],m[1],m[2]);up.set(m[4],m[5],m[6])
  let moving=0,splash=0
  for(let i=0;i<cloud.length;i++){
   const o=cloud[i],{x,y,z,r,kind,speed}=o
   const s=timeScale(x,y,z,f),d=localStep(dt,s,f.rate)
   if(d){
    o.t+=d
    if(i<boundary||(i>=endOfFoam&&i<endOfSnow)){
     o.x+=d*speed*(1.23+.83*cos(y*2+o.t))
     o.y-=d*speed*(1.31+.32*sin(o.t*2+x))
     o.z+=d*sin(x+o.t)
     if(o.y<-.6){o.y=11;o.x-=6}
     if(o.x>19)o.x-=36
     if(s>.05&&Math.abs(z-cam.position.z)<16)moving+=s
    }else{
     o.x+=d*speed;o.y+=d*(.32-9.81*o.t)
     if(y<-.23)o.y=-20
     else splash+=s
    }
   }
   const ang=kind===1?.10:kind===3?o.a+o.t:0
   const c=cos(ang)*r,b=sin(ang)*r
   for(let j=0;j<4;j++){
    const a=j===1||j===2?1:-1,h=j>=2?1:-1,u=c*a-b*h,v=b*a+c*h
    p.setXYZ(4*i+j,o.x+east.x*u+up.x*v,o.y+east.y*u+up.y*v,o.z+east.z*u+up.z*v)
   }
  }
  p.needsUpdate=true
  let changed=false
  for(let i=0;i<drops.length;i++){
   const o=drops[i],s=timeScale(o.x,o.y,o.z,f),d=localStep(dt,s,f.rate)
   if(!fresh&&!d)continue
   changed=true
   o.t+=d;o.x+=o.vx*d;o.vy-=9.81*d;o.y+=d*o.vy
   if(o.y<-.22)o.y=-20
   obj.position.set(o.x,o.y,o.z);obj.scale.set(o.r,o.r*(1.25+Math.min(o.t,.6)),o.r);obj.updateMatrix();beads.setMatrixAt(i,obj.matrix)
  }
  if(changed)beads.instanceMatrix.needsUpdate=true
  fresh=false
  return {moving,splash}
 }
}
export function makeRiver(scene,cam,mesh){
 breakers[0].mesh=mesh
 const mat=waterMaterial(true)
 const surfaces=[sheet(scene,waterMaterial(false)),...breakers.map(b=>sheet(scene,mat,b))]
 const snow=storm(scene,cam)
 return (dt,f)=>{for(const step of surfaces)step(dt,f);return snow(dt,f)}
}
