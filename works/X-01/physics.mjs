export const HZ=120,rad=Math.PI/180,clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
export const motifId='M02',title='博古灵凫·临水微倾'
export const baseZeta=.68,Z=Object.freeze([+(baseZeta-.06).toFixed(2),+(baseZeta+.10).toFixed(2),+(baseZeta+.10).toFixed(2)])
export const settings={cx:0,cy:-.2,cz:2.8,radius:5.24,edge:.085,glow:1.65,grain:.046,freq:6.1}
export const stops=[
 ['门廊',0,5.68,0,-.018],['戏台',-2.22,.66,0,-.339],['长卷',0,1.55,0,.084],
 ['器案',2.106,-.213,.26,-.386],['免打扰通道',3.97,1.62,-.43,-.08],['留影处',.65,2.84,-.147,-.019]]
export const print='致知在格物　《礼记·大学》'
export const eye=1.65,screen={width:4.6,z:-3.05,top:3.17,center:2.04},ledHz=4000
export const deg=n=>n/rad
export const geometry=()=>{let dist=stops[2][2]-screen.z
 return {eye,dist,angle:deg(2*Math.atan(screen.width*.5/dist)),up:deg(Math.atan((screen.top-eye)/dist)),ratio:29.3/34.5,woodRatio:112/132,
 gamma:deg(Math.acos((42**2+36**2-(45-14)**2)/(2*42*36))),wing:deg(Math.acos((45**2+36**2-(42+14)**2)/(2*45*36))-Math.acos((45**2+36**2-(42-14)**2)/(2*45*36)))}}
export function contrast(a,b){
 const L=s=>[.2126,.7152,.0722].reduce((n,x,i)=>{let c=parseInt(s.slice(1+i*2,3+i*2),16)/255;return n+x*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4)},0)
 let A=L(a),B=L(b);return (Math.max(A,B)+.05)/(Math.min(A,B)+.05)
}
export function adapt(lux,db,cc=false){
 const day=lux>=2000,noisy=db>=75,bg=day?'#fbefd1':'#171a19',fg=day?'#201e17':'#f1dbac'
 return {day,noisy,cc:cc||noisy,bg,fg,contrast:contrast(bg,fg),scale:day?1.9:1}
}
export class TransmediaEventBus{
 constructor(){this.listeners=new Set()}
 on(fn){this.listeners.add(fn);return ()=>this.listeners.delete(fn)}
 publish(s){
 const f=Object.freeze({motifId,phase:s.p,emberLit:s.fire,idleSec:s.idle/HZ})
 for(const fn of this.listeners)fn(f,s)
 return f
 }}
export const bus=new TransmediaEventBus()
// Three consumers use the same immutable event, with no timers between them.
for(let i=0;i<3;i++)bus.on((f,s)=>{s.receive[i]=s.tick;s.target[i]=i===2&&s.local>0?1:f.phase})
export function initial(){
 return {tick:0,p:0,drive:0,fire:false,idle:0,target:[0,0,0],receive:[0,0,0],a:[[0,0],[0,0],[0,0]],root:[0,0],seq:0,since:-1,sound:-1,notes:0,
 x:0,z:5.68,yaw:0,pitch:-.018,site:0,door:0,open:false,move:[0,0],trip:null,quiet:false,camZoom:1,local:0,near:false,m:0,guard:0,bursts:[],lux:360,db:40,offline:false}
}
export function spring(pair,dest,z,hz){
 let w=2*Math.PI*hz,k=z*w,b=w*Math.sqrt(1-z*z),c=Math.cos(b/HZ),u=Math.sin(b/HZ)/b,e=Math.exp(-k/HZ),x=pair[0]-dest,v=pair[1]
 pair[0]=dest+e*((c+k*u)*x+u*v);pair[1]=e*((c-k*u)*v-w*w*u*x)
 if(Math.abs(pair[0]-dest)+Math.abs(pair[1])<1e-8){pair[0]=dest;pair[1]=0}
}
function note(s){s.sound=s.tick;s.notes++}
function pulse(s){s.seq++;s.since=s.tick;note(s)
 if(s.offline){s.bursts=s.bursts.filter(t=>s.tick-t<1200);s.bursts.push(s.tick)
 if(s.bursts.length>=4){s.guard=1440;s.m=3;s.bursts=[]}}
}
export function signal(s,v){
 s.p=clamp(+v,0,1);s.fire=s.p>0
 if(s.fire)pulse(s)
 return bus.publish(s)
}
export function home(s){
 let {tick,notes}=s
 Object.assign(s,initial(),{tick,notes})
 bus.publish(s)
}
export function input(s,key,v=1){
 s.idle=0
 switch(key){
 case 'phase':return signal(s,v)
 case 'ignite':return signal(s,1)
 case 'touch':if(!s.quiet){s.local=288;pulse(s);return bus.publish(s)}break
 case 'lux':s.lux=clamp(v,0,6500);break
 case 'db':s.db=clamp(v,30,95);break
 case 'offline':s.offline=!!v;break
 case 'reset':home(s);break
 case 'go':{
 let j=+v%10,snap=v>=10,[,x,z,yaw,pitch]=stops[j]
 s.open=j!==0||!snap
 s.move=[0,0];s.site=j;s.quiet=j===4
 let path=[]
 if(!snap&&s.z>3.34&&j!==0)path.push([0,2.5,0,-.016])
 if(!snap&&s.z<.45&&j!==3)path.push([s.x,.66,s.yaw,-.14])
 if(!snap&&j===0&&s.z<3.3)path.push([0,2,0,-.02])
 if(!snap&&[3,4].includes(j))path.push([x,.83,yaw,-.21])
 if(snap){s.trip=null;Object.assign(s,{x,z,yaw,pitch,door:+s.open})}
 else{s.trip={path:[...path,[x,z,yaw,pitch]],start:null,n:0};note(s)}
 break}
 case 'move':s.move=v.slice();s.trip=null;s.site=-1;if(v.some(Boolean))s.open=true;break
 case 'look':s.yaw=v[0];s.pitch=clamp(v[1],-1.34,1.14);s.trip=null;break
 case 'zoom':s.camZoom=clamp(v,.8,2.25);break
 case 'open':s.open=true;break
 case 'returnTest':s.idle=7080;break
 }
}
function smooth(a){a=clamp(a,0,1);return a*a*(3-2*a)}
const delta=(x,y)=>Math.atan2(Math.sin(y-x),Math.cos(y-x))
function travel(s){
 s.door=clamp(s.door+(s.open?1:-1)/99,0,1)
 if(s.trip){
 const t=s.trip
 if(!t.start){t.start=[s.x,s.z,s.yaw,s.pitch];t.n=0;t.len=clamp(Math.round(Math.hypot(t.start[0]-t.path[0][0],t.start[1]-t.path[0][1])*36),66,166)}
 t.n++;const a=t.start,b=t.path[0],r=smooth(t.n/t.len)
 s.x=a[0]+(b[0]-a[0])*r;s.z=a[1]+(b[1]-a[1])*r;s.yaw=a[2]+delta(a[2],b[2])*r;s.pitch=a[3]+(b[3]-a[3])*r
 if(t.n>=t.len){t.path.shift();t.start=null;if(!t.path.length){s.trip=null;s.open=s.site!==0;s.yaw=b[2]}}
 }else{
 let [u,v]=s.move
 if(u||v){
 s.idle=0
 let c=Math.cos(s.yaw),d=Math.sin(s.yaw),speed=1.76/HZ/Math.max(1,Math.hypot(u,v))
 let x=s.x+(u*c+v*d)*speed,z=s.z+(u*d-v*c)*speed
 const ok=(a,b)=>Math.abs(a)<6.36&&b<7.38&&b> -2.38&&(b<2.79||Math.abs(a)<1.10)&&!(b<.063&&b> -1.35&&Math.abs(a+2.22)<1.1)&&!(b<-.233&&b> -1.36&&Math.abs(a-2.22)<.93)
 if(ok(x,s.z))s.x=x
 if(ok(s.x,z))s.z=z
 s.quiet=s.x>3.37&&s.x<4.69
 }}
 let d=Math.hypot(s.x-2.22,s.z+.64)
 if(!s.quiet&&d<=.45&&!s.near){s.local=288;note(s)}
 s.near=!s.quiet&&d<=.45
}
export function step(s){
 s.tick++;if(++s.idle>=7200){home(s);return s}
 travel(s)
 if(s.local>0)s.local--
 if(s.guard&&--s.guard===0){s.local=0;s.p=0;s.fire=false;s.m=0;s.since=-1}
 const since=s.since<0?1e8:s.tick-s.since
 s.m=s.guard?3:s.local>0||s.fire&&since<285?1:s.fire||s.near?2:0
 bus.publish(s)
 spring(s.root,s.p,baseZeta,1.78);s.drive=s.root[0]
 for(let i=0;i<3;i++){
 let d=s.target[i]
 if(i===2&&s.guard)d=0
 else if(i===2&&s.local<=0&&since>288)d*=.5+.5*Math.cos((since-288)*Math.PI/(HZ*2.8))
 if(i===0&&since<84&&s.fire)d+=.46*Math.sin(since/84*Math.PI*2)
 spring(s.a[i],d,Z[i],i===0?2:i===1?1.25:1.8)
 }
 return s
}
export const demo=[{tick:8,key:'ignite',value:1},{tick:264,key:'phase',value:.48},{tick:367,key:'touch',value:1},{tick:648,key:'lux',value:6500},{tick:852,key:'db',value:75},{tick:1020,key:'offline',value:true},{tick:1300,key:'returnTest',value:1}]
export function replay(tick,events=[]){
 let s=initial(),j=0
 for(;;){while(j<events.length&&events[j].tick<=s.tick){let e=events[j++];input(s,e.key,e.value)}
 if(s.tick>=tick)break
 step(s)}
 return s
}
export function gates(s,cc=false){
 let t=adapt(s.lux,s.db,cc),g=geometry()
 return [s.receive.every(x=>x===s.tick)&&Z[1]===Z[2],g.angle<=60&&g.up<=20,t.contrast>=9.2&&(!t.noisy||t.cc),s.offline&&s.m>=0&&s.m<=3,s.idle===0&&!s.fire&&s.site===0]
}
export const windowIndex=ms=>ms<0||ms>=30000?-1:ms<5000?0:ms<15000?1:2
export const digest=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof data==='string'?new TextEncoder().encode(data):data)),n=>n.toString(16).padStart(2,'0')).join('')

