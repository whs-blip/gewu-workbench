import {H} from '../../../shared/clock.js'
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export const W=2.747,D=5.37,BX=-2.63,BZ=-.10
export function pageXYZ(side,u,v){
 const s=side==='left'?-1:1,a=s<0?1-u:u
 const hump=.163*(1-Math.exp(-a*17))*(1-a*.81)
 const wave=.016*Math.sin(v*9+a*3)*(.4+a)+.10*Math.pow(a,8)*Math.pow(Math.max(0,2*v-1),5)
 return [BX+s*(.015+W*a),.223+hump+wave,BZ+D*(v-.5)+.033*Math.sin(a*4)]
}
export const panels={
 label:{x:3.23,y:1.137,z:-1.378,w:4.55,h:3.27,tilt:.56},
 minus:{x:1.97,y:.474,z:1.112,w:2.213,h:1.43,tilt:.402},
 plus:{x:4.473,y:.474,z:1.112,w:2.213,h:1.43,tilt:.402},
 card:{x:2.47,y:.078,z:3.208,w:2.94,h:1.89,tilt:0},
 custom:{x:2.97,y:.17,z:-4.04,w:3.96,h:.804,tilt:.12}
}
export function surface(which,u,v,offset=0){
 if(which==='left'||which==='right'){
  const p=pageXYZ(which,u,v);p[1]+=offset;return p
 }
 const {x,y,z,w,h,tilt}=panels[which],dv=(v-.5)*h
 return [x+(u-.5)*w,y+Math.cos(tilt)*offset-Math.sin(tilt)*dv,z+Math.cos(tilt)*dv+Math.sin(tilt)*offset]
}
export function advance(s,goal,n=1){
 for(let i=0;i<n;i++){
  for(let j=0;j<4;j++){
   const w=j===3?14:17
   s.v[j]+=((goal[j]-s.p[j])*w*w-2*w*s.v[j])*H
   s.p[j]+=s.v[j]*H
  }
  s.tick++
 }
 return s
}
export const initial=p=>({p:[...p],v:[0,0,0,0],tick:0})
export function filament(a,b,t,clock){
 const f=1-t,r=f*f*f,q=3*f*f*t,v=3*f*t*t,w=t*t*t
 const h=1.32+.16*Math.abs(a[0]-b[0])+.045*Math.sin(clock*H*1.8)
 return [
  (r+q)*a[0]+(v+w)*b[0]+(q-v)*.40,
  r*a[1]+q*(a[1]+h)+v*(b[1]+h*.76)+w*b[1],
  (r+q)*a[2]+(v+w)*b[2]-.40*q+.17*v]
}
export function home(src){
 const p=surface(src.page,src.u,src.v,.376)
 return [...p,panels[src.page]?.tilt||0]
}
