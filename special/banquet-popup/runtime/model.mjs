// Dimensions in mm. World axes: x across the opening, y up, z toward the reader.
export const pi=Math.PI, rad=pi/180, clamp=x=>Math.max(0,Math.min(x,1))
export function ease(x){x=clamp(x);return x*x*(3-2*x)}
export const paper={w:150,d:210,r:72,cz:21,a:24,b:22,ridge:34,beta:38,travel:36,slot:0.68,pin:3.2}
export const pages=['空桌与入座','半席与上菜','满席开席']
export const sweep=[180,270,360]
export const cast=[[-26,-50,51,64],[26,-50,49,61],[75,-33,48,57],[-100,7,46,51],[-76,-32,51,55],[102,10,48,52]]
export const service=[4,0,3,1,2,5,6,7]
export const size=[37,35,32,32,39,33,32,31,28]
// Two congruent rigid triangles. Dot(P,Q) and both norms are invariant.
export function fold(deg){
 const {a,b,ridge:r,beta}=paper,t=deg*rad/2,d=a*Math.cos(t),l=d*d+b*b,k=b*r*Math.cos(beta*rad),s=Math.sqrt(r*r*l-k*k)
 const x=a*Math.sin(t),h=(d*k+b*s)/l,z=(b*k-d*s)/l
 return {O:[0,0,0],L:[-x,d,b],R:[x,d,b],Q:[0,h,z],k}
}
export const lift=fold(180).Q[1]
export function model(deg,n,p,fault=false){
 const t=deg*rad/2,S=Math.sin(t),C=Math.cos(t),gate=ease((deg-42)/117),v=p*gate,h=lift,flaw=fault?1-gate:0
 const map=(x,y,z)=>[x*S,y+Math.abs(x)*C,z]
 const deck=(x,z,y=0)=>map(x,h+y,z+paper.cz)
 const arc=sweep[n]-(n===2?90*(1-ease(v/.7)):0)
 function dial(x,z,y=0){
   let a=n===2?(v-1)*pi/2:0
   return deck(x*Math.cos(a)-z*Math.sin(a),x*Math.sin(a)+z*Math.cos(a),y)
 }
 function card(x,z,w,H,u,j,f=1,lean=0){
   let a=gate*f*(pi*.49+lean)
   return map(x+u*w,H*j*Math.sin(a),z+H*j*Math.cos(a))
 }
 function actor(i,u,j){
   let [x,z,w,H]=cast[i],f=n?1:ease((v-[0,.12,.31,.53,.24,.61][i])/.39)
   const stagger=[0,.12,.31,.53,.24,.61][i]
   const rise=n?1:clamp((v-stagger)/.39),nod=n===2?ease((v-.4)/.6):0
   let bend=-.048+.086*Math.sin(1.5*pi*rise)*Math.sin(pi*rise)-((i===0||i===4)?.095*nod:0)
   let q=card(x,z,w,H,u,j,f,bend)
   q[2]+=gate*f*(2.5*j*(1-4*u*u)+Math.sign(x)*u*6.4)
   return q
 }
 function dish(i,u,j){
   const k=service[i],r=size[k],a=([0,3,1,2,4,5,6,7][i]-1)*2*pi/7+pi*.12
   let x=i?44.5*Math.cos(a):0,z=i?44.5*Math.sin(a):0
   if(n===1){x=[0,-44,43][i]??0;z=[14,18,19][i]??0; z-=36*(1-ease((v-.18*i)/.63))}
   if(n===2 && i<3){
     const f=ease(v/.84)
     return deck(x*f+[0,-44,43][i]*(1-f)+u*r,z*f+[14,18,19][i]*(1-f)+j*r,i===0?3:1)
   }
   return dial(x+u*r,z+j*r,i===0?3:1)
 }
 function strip(u,j){return map(34+u*114+v*36+flaw*10,flaw*6*Math.sin(pi*u),68+j*17)}
 return {map,deck,dial,actor,card,strip,dish,arc,h,v,gate,S,C,flaw}
}
// Geometric envelope of the demonstrator without page stock, measured before the rigid whole-book tilt.
export function bounds(n,p,fault=false){
 const m=model(0,n,p,fault),pts=[],add=q=>pts.push(q)
 for(const s of [-1,1])for(const t of [-1,1]){
   add(m.map(150*s,0,105*t))
   for(let sign of [-1,1])add(m.card(111*sign,-61,74,100,s/2,(t+1)/2))
   add(m.card(0,-87,47,94,s/2,.67+.15*(t+1)/2))
   add(m.card(63*s,-89,10.5,75,t/2,.98))
   add(m.card(0,-92,222,94,s/2,(t+1)/2))
   for(let i=0;i<6;i++) add(m.actor(i,s/2,(t+1)/2))
   for(let i=0;i<([0,3,8][n]);i++) add(m.dish(i,s/2,t/2))
   add(m.strip((s+1)/2,t/2))
   add(m.map(127+s*18,0,68+18*t))
   for(let i=0;i<=360;i++) add(m.deck(72*Math.sin(i*rad),72*Math.cos(i*rad)))
   add(m.map(s*71,0,21+t*10))
   for(let [x,z] of cast)add(m.map(x*.84+11*s,0,z+18+t*8))
   add(m.map(-113+s*16.5,0,-15.5+t*16.5))
   add(m.map(s*36+14*t,m.h,46))
   add(m.map(s*36+14*t,0,46))
   add(m.deck(s*53,-5.5+t*4.5,9))
   add(m.deck(s*72.35,0,-9))
 }
 for(const q of Object.values(fold(0)).slice(0,4))add([q[0],q[1],q[2]+1])
 return {count:pts.length,box:[0,1,2].map(i=>[Math.min(...pts.map(q=>q[i])),Math.max(...pts.map(q=>q[i]))]),pass:pts.every(([x,y,z])=>Math.abs(x)<1e-8&&y>=0&&y<=150+1e-8&&Math.abs(z)<=105+1e-8)}
}
export const serving=(n,v,i)=>n===1?ease((v-i*.18)/.63):i<3?1:ease((v-[0,0,0,.42,.64,.54,.32,.47][i])/.36)
export function stock(g=250,layers=2,cal=[.21,.31,.46][[180,250,350].indexOf(g)]){
 const gap=paper.slot-cal*layers
 return {cal,gap,total:2*1.5+3*(5+layers)*cal,risk:gap<.04?'卡滞':gap<.12?'偏紧':'顺滑'}
}
export function beam(angle,load){
 let t=.31,w=54,L=78,E=2400,h=w/2*Math.sin(angle*rad/2)
 let I=w*t**3/12+w*t*h*h/12
 return {I,drop:Math.min(32,load*L**3/(3*E*I)),h}
}
