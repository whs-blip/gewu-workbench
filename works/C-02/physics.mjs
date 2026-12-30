export const DEG=180/Math.PI, O=[31,33],D=[-14,33],H=[-29,45],arm=7.83
export const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)), rad=a=>a/DEG
const acos=x=>Math.acos(clamp(x,-1,1)),angle=(u,v,w)=>acos((u*u+v*v-w*w)/(2*u*v))
const polar=([x,y],r,t)=>[x+r*Math.cos(t),y+r*Math.sin(t)]
function closure([x,y],[u,v],a,b,s=1){
 const l=Math.hypot(u-x,v-y)
 if(l<Math.abs(a-b)-1e-8||l>a+b+1e-8)return null
 return Math.atan2(v-y,u-x)+s*angle(l,a,b)
}
function head(a){let E=polar(D,arm,a), b=closure(H,E,20,20)
 return {E,b,K:b===null?null:polar(H,20,b)}}
export function solve(l1=14,l2=42,l3=36,l4=45){
 const [s,p,q,l]=[l1,l2,l3,l4].sort((a,b)=>a-b),margin=p+q-s-l
 const lo=angle(l4,l3,Math.abs(l2-l1)),hi=angle(l4,l3,l2+l1)
 const stop=l1>33||l2<23||l4-l1<Math.abs(l2-l3)||l4+l1>l2+l3
 const g=Math.min(angle(l2,l3,l4-l1),Math.PI-angle(l2,l3,l4+l1))*DEG
 return {F:3*(6-1)-2*7,margin,lo,hi,stop,gamma:stop?null:g,sweep:stop?null:(hi-lo)*DEG,nod:stop?null:(head(hi).b-head(lo).b)*DEG,zone:stop?'red':l1>17.5||g<40?'yellow':'jade'}
}
export function linkage(t,l1=14,l2=42){
 const A=polar(O,l1,t),a=closure(D,A,36,l2)
 if(a===null)return null
 return {O,D,H,A,a,B:polar(D,36,a),...head(a)}
}
export const initial=()=>({tick:0,phase:2.2,x:0,v:0,l1:14,l2:42,near:0,clock:15.5,hit:0,events:0})
export function step(s,events=[]){
 for(let e of events)if(['l1','l2','near','clock'].includes(e.key))s[e.key]=e.value
 let old=s.phase
 if(!solve(s.l1,s.l2).stop){
  s.v+= (100*(s.near-s.x)-2*.78*10*s.v)/120
  s.x+=s.v/120
  s.phase+=(.74+1.85*s.x)/120
 }
 s.tick++
 s.hit=Math.floor(s.phase/Math.PI)!==Math.floor(old/Math.PI)?1:0
 s.events+=s.hit
 return s
}
export function replay(t,log){
 let s=initial(),i=0
 while(s.tick<t){let a=i;while(i<log.length&&log[i].tick<=s.tick)i++
 step(s,log.slice(a,i))}
 s.hit=0;return s
}
export const ratio=112/132,err=Math.abs(ratio/(29.3/34.5)-1)*100
