import * as T from './three.webgpu.js'
import {smooth,mix,clamp,wake,kernel,timeScale,localStep} from './field.mjs'
const V=T.Vector3,TAU=2*Math.PI
// Invert the full field, including range attenuation. A right circular cone
// would miss the rounded end of every nonzero isosurface.
export function isoPoint(f,level,s){
 let lo=0,hi=f.range
 for(let k=0;k<16;k++){
  const r=(lo+hi)/2
  if(kernel(1,r,f)>level)lo=r
  else hi=r
 }
 const z=lo*s
 let a=f.outer,b=1
 for(let k=0;k<16;k++){
  const m=(a+b)/2
  if(kernel(m,z,f)<level)a=m
  else b=m
 }
 return [Math.sqrt(1-a*a)*z,a*z]
}
function shell(scene,level,color){
 const g=new T.BufferGeometry(),rows=29,cols=64,links=[]
 const pos=new T.BufferAttribute(new Float32Array((rows+1)*cols*3),3)
 for(let i=0;i<=rows;i++)for(let j=0;j<cols;j++){
  const a=i*cols+j
  if(i%3===0||i===1||i===rows)links.push(a,i*cols+(j+1)%cols)
  if(i<rows&&j%8===0)links.push(a,a+cols)
 }
 g.setAttribute('position',pos);g.setIndex(links)
 const mesh=new T.LineSegments(g,new T.LineBasicMaterial({color,transparent:true,depthTest:false,depthWrite:false,opacity:.6}))
 mesh.renderOrder=8;mesh.frustumCulled=false;scene.add(mesh)
 const axis=new V(0,0,1)
 let prev=0
 return (f,on)=>{
  mesh.visible=on&&f.lit
  if(!mesh.visible)return
  mesh.position.copy(f.c);mesh.quaternion.setFromUnitVectors(axis,f.d)
  if(prev===f.angle)return
  for(let i=0;i<=rows;i++){
   const [r,z]=isoPoint(f,level,Math.pow(i/rows,1.68))
   for(let j=0;j<cols;j++)pos.setXYZ(i*cols+j,r*Math.cos(j*TAU/cols),r*Math.sin(j*TAU/cols),z)
  }
  pos.needsUpdate=true;prev=f.angle
 }
}
export function makeXray(scene){
 const shells=[shell(scene,.25,0x7feafd),shell(scene,.75,0xffd27f)]
 const g=new T.BufferGeometry(),count=28,steps=108
 const pos=new T.BufferAttribute(new Float32Array(count*steps*6),3),col=new T.BufferAttribute(new Float32Array(pos.count*3),3)
 g.setAttribute('position',pos);g.setAttribute('color',col)
 const lines=new T.LineSegments(g,new T.LineBasicMaterial({vertexColors:true,depthTest:false,depthWrite:false,transparent:true,opacity:.84,blending:T.AdditiveBlending}))
 lines.renderOrder=5;lines.frustumCulled=false;scene.add(lines)
 const clocks=new Float64Array(4)
 const origins=[[-2.65,-3.45],[1.95,-13.35],[-2.52,-22],[1.54,-27.3]]
 return (dt,f,stage,on)=>{
  for(const shell of shells)shell(f,on)
  const id=Math.min(3,stage),[ox,oz]=origins[id]
  let amount=0
  for(let j=0;j<9;j++)amount=Math.max(amount,timeScale(ox,.02,oz+j,f))
  clocks[id]+=localStep(dt,amount,f.rate)
  lines.material.depthTest=!on;lines.visible=on||amount>.02
  if(!lines.visible)return
  const t=clocks[id]
  for(let i=0;i<count;i++){
   let x=(i%14-6.5)*.206,z=i<14?0:3.48
   for(let j=0;j<steps;j++){
    const k=2*(steps*i+j),[vx,vz]=wake(x,z,t),scale=.067/Math.hypot(vx,vz)
    const a=timeScale(ox+x,-.055,oz+z,f)
    pos.setXYZ(k,ox+x,on?-.055:.075,oz+z)
    x+=vx*scale;z+=vz*scale
    pos.setXYZ(k+1,ox+x,on?-.055:.075,oz+z)
    const v=(on?.32:.008)+a*(.29+.64*Math.pow(.5+.5*Math.cos(j*.33-t*5),9))
    const r=on?.13+a*.8:.8,g=on?.94:.62,b=on?1:.24
    for(let n=k;n<=k+1;n++)col.setXYZ(n,r*v,g*v,b*v)
   }
  }
  pos.needsUpdate=col.needsUpdate=true
 }
}
