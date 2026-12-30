// Local units are mm, g, s and radians. Height is the Three.js Y coordinate.
export const HZ=120,R=52,rad=Math.PI/180,G=9806.65,half=34.66,angleLimit=Math.asin(half/R),clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
export const settings={cx:1,cy:31,cz:21,radius:36,edge:1.12,glow:1.3,grain:.26,freq:1.2}
export const widths=[2.75,2.8,2.85,2.9,2.95,3],thickness=3
// Equivalent net areas at successive heights, in mm². The design take-off
// excludes coupons, stock waste and the machining allowance.
const upper=[[5400,34],[6800,48],[4400,63],[2400,95]]
const lower=[[700,5],[1100,8],[2100,11],[1600,14],[500,15.8]]
export const materialLayers=[
 ...upper.map(([area,h])=>['硬椴木',area,3,.44,h,21]),
 ...lower.map(([area,h])=>['黑胡桃',area,5.5,.64,h,18])]
export const units=[['舵机',13.4,34,10],['控制板',8,25,14],['电池',24,20,13],['托架与铆件',34.4,16.42,21]]
export function balance(weight=42,paired=true){
 weight=clamp(weight,0,60)
 const lift=paired&&weight===0?45.52:0
 let layers=materialLayers.map(([n,a,t,r,y,k])=>[n,a*t*r/1000,y,k])
 for(let [n,m,y,k] of units)layers.push([n,m,y+lift,k])
 const radius=16,discH=weight*1000/(7.85*Math.PI*radius**2)
 if(weight>0)layers.push(['碳钢饼',7.85*Math.PI*radius**2*discH/1000,8.5,Math.sqrt(radius**2/4+discH**2/12)])
 let mass=0,moment=0,J=0
 for(let [,m,y,k] of layers){mass+=m;moment+=m*y;J+=m*(k*k+y*y)}
 const z=moment/mass,delta=R-z
 return {mass,z,moment,delta,unstable:delta<=0,lift,discH,inertia:J-mass*z*z,arm:half,limit:angleLimit/rad,layers}
}
export function linkage(phase){
 const a=phase*rad,A=[-12,38],D=[14,38],B=[A[0]+7.5*Math.cos(a),A[1]+7.5*Math.sin(a)]
 let x=D[0]-B[0],y=D[1]-B[1],d=Math.hypot(x,y),u=(23**2-16**2+d*d)/(2*d),v=Math.sqrt(23**2-u*u)
 const C=[B[0]+(u*x-v*y)/d,B[1]+(u*y+v*x)/d]
 const points=[A,B,C,D],gaps=points.map(([x,y])=>Math.min(x+27,33-x,y-24.5,60-y)-2.4)
 return {points,clearance:Math.min(...gaps)}
}
export function scan(){
 let best=Infinity,at=0,phase=0
 for(let i=0;i<=3600;i++){let q=linkage(i/10);if(q.clearance<best){best=q.clearance;at=i/10}phase++}
 return {best,at,samples:phase,bound:best-7.5*rad*.05}
}
export function fit(k=.15,slot=2.85,t=3){
 let gap=slot+k-t,free=3+k-(3-k)
 // Four spring contacts in two friction shoes, equivalent rectangular beams.
 const E=10000,b=3,h=4,L=12,mu=.25,I=b*h**3/12,stiffness=3*E*I/L**3
 let force=4*mu*stiffness*Math.max(0,(.15-gap)/2)
 return {k,slot,gap,free,finished:slot+k,force,stiffness,ok:force>=18&&force<=24,loose:force<18,nominal:t-k}
}
export function bend(double=false,r=34){
 const count=27,pitch=2.8,flex=7.14,rotation=pitch/r
 const strain=100*1.5*rotation/flex,limit=2.4
 const min=Math.max(pitch/.10,150*pitch/(flex*limit))
 const membrane=double?100*(1-Math.sin(20/r)/(20/r)):0
 return {count,pitch,min,r,strain,membrane,K:double?1/(r*r):0,ok:!double&&r>=min&&strain<limit,turn:count*rotation/rad}
}
export const accounts=[
 [['椴木板',14],['胡桃木底料',12],['钢饼',6],['铆钉与衬套',4.5],['舵机',12],['控制板',17],['保护电池',14],['木蜡与耗材',7]],
 [['批采材料',68],['机时',18],['损耗',6],['装配人工',22],['安规摊销',8],['包装与检验',7]]
]
export const total=rows=>rows.reduce((n,[,v])=>n+Math.round(v*100),0)/100
export const rules=[
 ['先认板，再开机','禁切含氯 PVC 和人造革。来历不明的料先放下。确认排烟与联锁，开机全程看守。'],
 ['油布别团着过夜','亚麻籽木蜡油废棉布可能自热起火。立即完全浸入盛水的带盖金属容器，按当地要求处置。'],
 ['摸一圈，再交手','外露凸角按本案 R ≥ 2.0 mm 留圆。切后还要磨边查刺。GB 6675.1—2025 已替代 2014 版，圆角一项不能代表合规。'],
 ['只用受保护的电池','按适用范围核对 GB 31241—2022 合规资料，选带保护板的锂电池组。电池不进激光机。']
]
export const policy={stock:'basswood',exhaust:true,oil:'water-metal-lid',outer:2.2,battery:'protected',spec:'GB 31241—2022'}
export function gates(p=policy){return [p.stock==='basswood'&&p.exhaust===true,p.oil==='water-metal-lid',p.outer>=2,p.battery==='protected'&&p.spec===policy.spec]}
export const initial=()=>({tick:0,weight:42,paired:true,k:.15,slot:2.85,t:3,double:false,r:34,theta:0,w:0,held:false,fallen:false,sound:-1,count:0,phase:0})
export function input(s,k,v){
 switch(k){
  case 'weight':s.weight=clamp(+v,0,60);break
  case 'paired':case 'double':s[k]=!!v;break
  case 'k':s.k=clamp(+v,0,.24);return
  case 'slot':s.slot=widths.reduce((a,b)=>Math.abs(b-v)<Math.abs(a-v)?b:a);return
  case 'r':s.r=clamp(+v,24,50);return
  case 't':s.t=clamp(+v,2.85,3.15);return
  case 'hold':case 'push':s.theta=rad*clamp(+v,-25,25);s.held=k==='hold';s.fallen=false;s.w=0;return
  case 'release':s.held=false;return
  case 'home':break
  default:return
 }
 if(s.fallen||k==='home'){s.theta=s.w=0;s.held=s.fallen=false}
}
// Cylindrical contact up to the lip, then a pivot at the end of the arc.
export function contact(theta){
 const mag=Math.abs(theta),sign=Math.sign(theta),a=Math.min(mag,angleLimit)
 const x=-sign*R*Math.sin(a),y=R*(1-Math.cos(a)),roll=-sign*R*a
 return {x,y,dx:roll-x*Math.cos(theta)+y*Math.sin(theta),dy:-x*Math.sin(theta)-y*Math.cos(theta)}
}
export function torque(theta,b){
 if(Math.abs(theta)<=angleLimit)return -b.mass*G*b.delta*Math.sin(theta)
 let {x,y}=contact(theta)
 return b.mass*G*(x*Math.cos(theta)+(b.z-y)*Math.sin(theta))
}
export function step(s){
 s.tick++;s.phase=(s.tick*.5)%360
 if(s.held||s.fallen||!s.theta&&!s.w)return s
 const b=balance(s.weight,s.paired),a=s.theta,c=contact(a)
 let j=b.inertia+b.mass*(c.x*c.x+(b.z-c.y)**2)
 const damp=2*(b.unstable?.16:.173)*Math.sqrt(j*b.mass*G*Math.abs(b.delta))
 const dJ=Math.abs(a)<angleLimit?2*b.mass*R*b.delta*Math.sin(a):0
 s.w+=(torque(a,b)-damp*s.w-.5*dJ*s.w*s.w)/(j*HZ)
 s.theta+=s.w/HZ
 let limit=(s.theta>0?67.34015:57.29623)*rad
 if(Math.abs(s.theta)>=limit){
  s.theta=Math.sign(s.theta)*limit;s.w=0;s.fallen=true;s.sound=s.tick;s.count++
 }else if(a*s.theta<0&&Math.abs(s.w)>.115){s.sound=s.tick;s.count++}
 if(!b.unstable&&Math.abs(s.theta)<.0005&&Math.abs(s.w)<.005)s.theta=s.w=0
 return s
}
export function replay(n,events=[]){
 let s=initial(),j=0
 for(;;){while(j<events.length&&events[j].tick<=s.tick){let {key,value}=events[j++];input(s,key,value)}
 if(s.tick>=n)break
 step(s)}
 return s
}
export const demo=[{tick:18,key:'push',value:25},{tick:430,key:'weight',value:0},{tick:450,key:'push',value:-21},{tick:750,key:'weight',value:42},{tick:780,key:'push',value:19},{tick:920,key:'double',value:true},{tick:1170,key:'double',value:false}]
