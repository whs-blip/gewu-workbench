import {sample,lens,four,beats as start,travel} from './reel.mjs'
import {shot,path,defaults,levels,mix,sat,glide,rise,pulse,framing,nearest,baseX,baseZ,reachZ} from './block.mjs'
const TAU=Math.PI*2,lim=(v,a,b)=>Math.max(a,Math.min(b,v)),angle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))
const still=s=>{for(let k of ['take','push','reach','rot','tip','hold','lean','press','look','walk','speed'])s[k]=0}
export const desc=['雨夜总台','地下爵士吧','冬日花房','阁楼画室','百叶套房','夜车船舱','午夜露台']
export const captions=['她在雨里等了两分钟，才推门进来。','有人投了一枚硬币。曲子还在，座位已经空了。','玻璃在下雨，镜子里也在下雨。','屋顶漏下来一小块月光。她想把它画完。','门一开，鼓刷擦过了唱片里的夜晚。','没有车票。窗外的桥一直向后走。','她把钥匙握暖了。海还在那儿。']
export const arrival=[-3.55,3.97,4.55,4.34,4.16,4.25,6.845]
// Clearance for the coat and the leather case, around the new furniture.
export const props=[
 [[-4.72,-4.01,-5.28,-4.88],[1.363,2.28,-5.91,-4.86],[1.746,2.26,-2.3,-1.78]],
 [[-2.56,-1.04,4.64,5.76],[-4.22,-1.34,5.33,8.14],[.707,2.753,3.796,5.328],[2.02,3.786,4.858,6.02],[.629,2.487,6.76,8]],
 [[-3.888,-.421,6.096,7.677],[-.575,.678,5.764,7.062],[2.249,3.479,4.48,5.897],[.792,1.91,5.937,7.025]],
 [[-3.87,-1.062,4.794,8.175],[.475,2.186,6.15,7.712],[2.012,3.493,5.086,6.428]],
 [[-1.902,-.114,5.079,6.876],[-1.04,3.066,6.189,7.882]],
 [[-2.815,-.837,5.938,7.615],[1.042,3.031,5.932,7.479],[-.628,.918,6.076,7.62],[1.009,3.216,4.609,5.716]],
 [[-1.806,-.99,5.951,6.857],[.99,1.806,5.951,6.857]]
]
const obstructed=(i,x,z)=>props[i].some(([a,b,c,d])=>x>=a&&x<=b&&z>=c&&z<=d)
const near=(s,p)=>Math.hypot(p.x-s.x,p.z-s.z)
const connects=(s,p,q)=>{
 // Slab intersection catches short corner contacts between sample points.
 for(let [x0,x1,z0,z1] of props[s.i]){
    let lo=0,hi=1
    for(let [v,t,a,b] of [[p.x,q.x,x0,x1],[p.z,q.z,z0,z1]]){
      let d=t-v
      if(Math.abs(d)<1e-8){if(v<a||v>b)hi=-1;continue}
      let u=(a-v)/d,w=(b-v)/d
      lo=Math.max(lo,Math.min(u,w));hi=Math.min(hi,Math.max(u,w))
    }
    if(lo<=hi)return false
 }
 let n=Math.ceil(near(p,q)/.035)
 for(let i=1;i<=n;i++)if(!walkable(s.i,mix(p.x,q.x,i/n),mix(p.z,q.z,i/n),s))return false
 return true
}
// A visibility graph of clearance corners. Prune unnecessary waypoints.
export function route(s,x,z){
 let to={x,z}
 if(!walkable(s.i,x,z,s))return []
 if(connects(s,s,to))return [to]
 let v=[s,to]
 for(let [a,b,c,d] of props[s.i]){
    for(let x of [a-.07,b+.07])for(let z of [c-.07,d+.07])if(walkable(s.i,x,z,s))v.push({x,z})
 }
 for(let [x,z] of (s.i?[[0,3.58],[0,4.11],[0,1.512]]:[[-4.926,-2.673],[-1.048,-2.717],[.02,-2.716]]))if(walkable(s.i,x,z,s))v.push({x,z})
 let dist=v.map(()=>Infinity),prev=[],visited=new Set()
 dist[0]=0
 while(visited.size<v.length){
   let k=-1
   for(let j=0;j<v.length;j++)if(!visited.has(j)&&(k<0||dist[j]<dist[k]))k=j
   if(!isFinite(dist[k]))return []
   if(k===1){
     let path=[]
     while(k){path.unshift(v[k]);k=prev[k]}
     return path
   }
   visited.add(k)
   for(let j=0;j<v.length;j++){
     let d=dist[k]+near(v[k],v[j])
     if(!visited.has(j)&&d<dist[j]&&connects(s,v[k],v[j])){dist[j]=d;prev[j]=k}
   }
 }
 return []
}


export function walkable(i,x,z,s) {
 if (Math.abs(z)<1.075) return Math.abs(x)<.686 && ((s.back<.76||z>-.745)&&(s.gate>.22||z<.735))
 if(obstructed(i,x,z))return false
 if(!i)return z<0&&z>-7.42&&x>-5.656&&x<2.57&&(z<-2.402||x> -1.314||x<-4.64)&&(z<-1.462||Math.abs(x)<.699)
 if(z<0||z>(i===6?7.392:6.248))return false
 if(z<=2.007)return Math.abs(x)<.863||(i===4&&z>1.158&&z<1.881&&Math.abs(x)<4.189)
 if(z<=2.564)return Math.abs(x)<.624&&s.d[i]>.663
 if(z<3.33&&s.d[i]>.147)return Math.abs(x)<.66
 return Math.abs(x)<(i===6&&z>5.95?.974:3.09)
}
export class Journey {
 constructor(base=sample(0).s,camera=lens(base)){
   this.s={...base,d:[...base.d],free:true};this.cam={...camera}
   this.heading=camera.heading;this.tilt=camera.tilt;this.distance=1.909
   this.jobs=[];this.now=0;this.elapsed=0;this.target=0;this.v=0;this.last=base.i;this.foot=base.step;this.flare=0
   this.s.yaw=angle(0,base.yaw)
   this.s.pick7=base.key?1:0
   this.s.reach=0;this.s.rot=0
   if(base.i===6&&base.z>5.138)this.flare=82.255-base.t||-.0001
   this.manual=false
   this.s.free=true;this.oldBase=base.y
   if(Math.abs(base.y-levels[base.i])>.0001){
      let i=base.leaf;this.target=i
      this.add('抵达平层',base.alt?base.remaining:start[i]+travel[i]-base.t,(s,u,dt)=>{let a=base.alt?four(base.cutTime+dt).s:sample(base.t+dt).s;s.i=a.i;s.y=a.y;s.back=1;s.gate=a.gate},true)
      this.slide(1)
   }else if(base.gate>.001&&base.gate<1)this.slide(1)
   if(base.i&&base.d[base.i]>.001&&base.d[base.i]<1){
     let i=base.i,k=base.d[i]
     this.add('轻推房门',.71,(s,u)=>{s.d[i]=mix(k,1,rise(u));s.reach=base.reach*(1-rise(u));s.push=s.d[i]},true)
   }
 }
 add(name,len,update,lock=false){
   this.jobs.push({name,len:Math.max(.001,len),update,lock})
 }
 slide(to,back=false){
   let k
   this.add(to&& !back||!to&&back?'铁门开启':'铁门合拢',.73,(s,u)=>{
     const n=back?'back':'gate'
     k??=s[n];s[n]=mix(k,to,rise(u))
   },true)
 }
 navigate(x,z,final){
   let pt=this.s,path=route(pt,x,z)
   for(let j=0;j<path.length;j++){
     let m=path[j],n=path[j+1],direction=Math.atan2(m.x-pt.x,m.z-pt.z)
     this.go(m.x,m.z,n?Math.atan2(n.x-m.x,n.z-m.z):final??direction)
     pt=m
   }
   return !!path.length
 }
 go(x,z,final=0,pace=1.255){
   const job={};this.add('步行',.001,(s,u,dt,j)=>{
     if(!job.pos){
       const l=Math.hypot(x-s.x,z-s.z)
       job.pos={x:s.x,z:s.z,yaw:s.yaw,brg:l>.05?Math.atan2(x-s.x,z-s.z):final,l}
       j.len=.426+l/pace
     }
     let {pos:a}=job,k=glide(dt,.11,j.len-.082,.145),turn=rise(dt,0,Math.min(.459,j.len*.64))
     s.yaw=a.yaw+angle(a.yaw,a.brg)*turn
     s.yaw+=angle(s.yaw,final)*rise(dt,j.len-.384,j.len)
     s.x=mix(a.x,x,k);s.z=mix(a.z,z,k);s.look=.098*Math.sin(k*TAU)
   })
 }
 collect(){
   let s=this.s
   if(s.key)return
   if(s.z>-1.32&&s.back>.13)this.slide(0,true)
   if(s.z>-2.42)this.go(s.x< -4.49?s.x:Math.max(-1.11,s.x),-2.598,-1.266)
   if(this.jobs.length)this.go(-1.93,-2.548,.012);else this.navigate(-1.93,-2.548,.012)
   this.add('拿起钥匙',1.971,(o,u,dt)=>{
     let a=sample(4.21+dt).s
     for(let k of ['take','lean','key','hold','rot','tip','look'])o[k]=a[k]
     o.pick7=rise(dt,.81,1.445)
     o.hold*=1-rise(dt,2.076,2.641)
   },true)
 }
 unlock(i,enter=true){
   this.add('转动钥匙',2.072,(o,u,dt)=>{
     o.leaf=i;o.rot=pulse(dt,.263,.71,.918,1.425)
     o.reach=pulse(dt,.058,.58,1.034,1.485)
     o.d[i]=rise(dt,.729,1.887)
   },true)
   if(enter)this.go([0,-.47,.244,-.488,.18,-.336,-.125][i],arrival[i],[0,-.282,.211,-.318,-.479,.392,.094][i],1.155)
 }
 board(i){
   if(i===0){
     if(!this.s.key)this.collect()
     if(this.s.z<-1.195||!this.s.key){
       if(this.s.key&&this.s.x< -4.49&&this.s.z>-2.55)this.go(this.s.x,-2.582,1.24)
       const z=Math.min(-2.538,!this.s.key?-2.657:this.s.z)
       if(this.s.key&&!this.jobs.length)this.navigate(baseX,z,0);else this.go(baseX,z,0)
     }
     if(this.s.back>.03)this.slide(0,true)
     this.go(baseX,baseZ,0);this.slide(1,true)
   }else{
     if(this.s.z>1.886||Math.abs(this.s.x)>.614){
       if(this.s.z>3.32)this.navigate(baseX,3.408,0)
       this.go(baseX,1.562,0)
     }
     if(this.s.d[i]>.003)this.add('掩门',.929,(o,u)=>{o.d[i]=1-rise(u)})
     if(this.s.gate<.9)this.slide(1)
     this.go(baseX,baseZ,0);this.slide(0)
   }
 }
 ride(i,auto=false){
   if(this.jobs.length)return false
   const j=this.s.i
   this.target=i
   if(i===j){
     if(!j){if(!this.s.key)this.collect();else if(this.s.z>-1.086){this.slide(0,true);this.go(-.186,-3.138,-.893)}else this.board(0)}
     else if(this.s.z>=2.425)this.board(j)
     else{if(this.s.gate<.8)this.slide(1);if(Math.abs(this.s.x)>.66)this.go(0,1.531,0);this.go(baseX,reachZ);if(this.s.d[j]<.845)this.unlock(i,true);else this.go(0,arrival[i])}
     return true
   }
   this.board(j)
   this.add('按下楼钮',.968,(o,u)=>{o.press=pulse(u,0,.43,.63,1)},true)
   const interval=1.191+Math.abs(levels[i]-levels[j])*.179
   this.add('乘梯',interval,(o,u)=>{
     o.leaf=i;o.liftLen=interval
     o.y=mix(levels[j],levels[i],rise(u))
     o.i=nearest(o.y);o.look=.292*Math.sin(u*Math.PI);o.tip=-.166*Math.sin(u*Math.PI)
   },true)
   if(i){
     this.slide(1)
     this.go(baseX,reachZ,0)
     if(auto)this.unlock(i,true)
   }else{this.slide(0,true);this.go(-.121,-2.746,-2.672);this.go(-1.328,-4.409,.15)}
   return true
 }
 prompt(){
   const {s}=this
   if(this.jobs.length)return this.jobs[0].name
   if(!s.key)return '走到前台取钥匙'
   if(!s.i)return s.z<-.79?'走进电梯':'前往爵士吧'
   if(s.z<.925)return '走到门前'
   if(s.z<2.46&&s.d[s.i]<.9)return '转动钥匙，推开门'
   if(s.z<2.46)return '走进房间'
   return '走回电梯'
 }
 action(){
   if(this.jobs.length)return false
   let {s}=this
   if(!s.i&&s.key&&s.z>=-.79)return this.ride(1)
   return this.ride(s.i)
 }
 steer(dx,dz,dt){
   const s=this.s,mag=Math.hypot(dx,dz)
   if(mag&&this.jobs.length&&!this.jobs[0].lock){this.jobs.length=0;this.elapsed=0}
   if(this.jobs.length){
     let j=this.jobs[0]
     this.elapsed+=dt
     j.update(s,sat(this.elapsed/j.len),this.elapsed,j)
     if(this.elapsed>=j.len){this.elapsed=0;this.jobs.shift()}
     this.v=0;return
   }
   let soften=1-Math.exp(-dt*12)
   for(let k of ['take','push','reach','rot','tip','hold','lean','press'])s[k]*=1-soften
   this.v=mix(this.v,mag>0?1.327:0,soften)
   if(mag>0){
     let dir=Math.atan2(dx,dz)+this.heading
     s.yaw+=angle(s.yaw,dir)*(1-Math.exp(-dt*9))
     this.dir=dir
   }
   if(this.v>.008&&this.dir!=null){
     let x=s.x+Math.sin(this.dir)*this.v*dt,z=s.z+Math.cos(this.dir)*this.v*dt
     if(walkable(s.i,x,s.z,s))s.x=x
     if(walkable(s.i,s.x,z,s))s.z=z
   }
   s.look=mix(s.look,.274*lim(angle(s.yaw,this.heading),-1,1),soften)
 }
 update(dt,x=0,z=0){
   const s=this.s
   this.now+=dt
   const old={x:s.x,z:s.z,t:s.t}
   this.steer(x,z,dt)
   const meters=Math.hypot(s.x-old.x,s.z-old.z)
   s.step+=meters;s.phase=s.step*Math.PI/.656;s.speed=meters/Math.max(dt,.0001)
   s.walk=mix(s.walk,rise(s.speed,.011,.764),1-Math.exp(-dt*16))
   if(s.i===6&&s.z>5.138){if(!this.flare)this.flare=this.now;s.t=82.255+this.now-this.flare}
   else {this.flare=0;s.t=old.t+dt}
   if(s.i===6&&s.z<=5.138&&s.t>81.9)s.t=78.24
   this.follow(dt)
   return s
 }
 follow(dt){
   let s=this.s,j=this.jobs[0]?.name,q=1-Math.exp(-dt*5.73)
   if(this.jobs.length&&!this.manual){
     let trg=j==='按下楼钮'?.982*s.press:j==='乘梯'?.102*s.look:j==='拿起钥匙'?.105:j==='转动钥匙'?.109:0
     let target=j==='步行'?s.yaw:trg
     let at=angle(this.heading,target)
     if(j==='步行'&&Math.abs(at)>2.43&&Math.abs(angle(this.heading,0))<.88&&s.i)at=angle(this.heading,0)
     this.heading+=lim(at*q,-1.984*dt,1.984*dt)
     let tilt=j==='拿起钥匙'?-.627*s.take-.193:j==='转动钥匙'?-.071-.365*s.reach:j==='按下楼钮'?-.084:j==='乘梯'?.124:s.i===6&&s.z>4?.078:-.016
     this.tilt=mix(this.tilt,tilt,q)
   }
   if(!this.jobs.length)this.manual=false
   s.yaw=this.heading
   this.eye??=this.cam.y-this.oldBase;const height=this.eye=mix(this.eye,1.484-.149*s.take-.067*s.reach,q)
   const newFov=mix(this.cam.fov,88-20*s.take-12*s.reach,q)
   this.cam=lens(s,this.tilt,lim(height,1.114,1.635),newFov)
   this.oldBase=s.y
 }
}
