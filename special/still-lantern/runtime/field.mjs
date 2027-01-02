// Scalar kernel shared by JavaScript and TSL. a is cos(angle), r is distance.
export const clamp=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x))
export const mix=(a,b,t)=>a+(b-a)*t
export const DEG=Math.PI/180, CAP=.05, STOP=.18
export function smooth(a,b,x){
  const t=clamp((x-a)/(b-a))
  return t*t*(3-2*t)
}
const scalar={smooth,mul:(a,b)=>a*b,inv:a=>1-a,sat:clamp}
export function kernel(a,r,k,ops=scalar){
  const angular=ops.smooth(k.outer,k.inner,a)
  // Reversed smoothstep edges are undefined in shaders.
  const reach=ops.inv(ops.smooth(ops.mul(k.range,.25),k.range,r))
  return ops.sat(ops.mul(angular,reach))
}
export function focus(angle){
  angle=clamp(angle,8,48)
  const t=(angle-8)/40
  return {angle,outer:Math.cos(DEG*angle),inner:Math.cos(DEG*angle*.61),
    rate:mix(1.5,.7,t),range:mix(34,14,t)}
}
export function timeScale(x,y,z,f){
  const u=x-f.c.x,v=y-f.c.y,w=z-f.c.z
  const r=Math.sqrt(u*u+v*v+w*w)
  let s=0
  if(f.lit && r<f.range && r>1e-6){
    const a=(u*f.d.x+v*f.d.y+w*f.d.z)/r
    if(a>f.outer) s=kernel(a,r,f)
  }
  if(f.radius<0)return s
  const q=Math.hypot(x-f.source.x,y-f.source.y,z-f.source.z)
  return Math.max(s,1-smooth(f.radius-1.4,f.radius,q))
}
export function localStep(dt,s,rate){ return clamp(dt*s*rate,0,CAP) }
export function seed(n){
  return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)
}
export function lock(value,active,window){
  if(!active && Math.abs(value)<=window) return 'locked'
  return value < -window ? 'retry':'moving'
}
export function energy(angle){
  // Integral of a smooth Hermite penumbra is half the transition width.
  const {outer,inner}=focus(angle)
  const omega=2*Math.PI*(1-(inner+outer)/2)
  return {omega,intensity:1/omega}
}
export function impact(dt,guard){
  const h=guard?Math.min(dt,CAP):dt
  let x=0,v=5,hit=false
  const path=[0]
  for(let i=0;i<Math.round(.5/h);i++){
    x+=v*h
    if(x>=.91 && x<=1.19){ x=.91;v*=-.6;hit=true }
    path.push(x)
  }
  return {path,h,hit}
}
// Interleaved opposite-signed vortex cores in the wake of a pile.
export function wake(x,z,t){
  let vx=0,vz=1.08
  for(let i=-1;i<9;i++){
    const sign=(i%2===0?1:-1),u=x-sign*.37,w=z-i*1.32-(t%2.64)
    const a=sign*.48/(u*u+w*w+.038)
    vx-=a*w; vz+=a*u
  }
  return [vx,vz]
}
