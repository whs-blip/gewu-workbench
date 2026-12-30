import {curve,defaults,rise,pulse,sat,mix,nearest,levels,rooms} from './block.mjs'
const {sin,cos,PI,hypot}=Math
export const beats=[0,10.7,23,35.48,48,61.48,73.88,90]
export const travel=[0,1.88,2.49,1.75,1.85,1.79,1.94]
export const names=['雨夜总台','地下爵士吧','冬日花房','阁楼画室','百叶套房','夜行船舱','午夜露台']
export const detail=[
 ['玻璃上的雨','夜班登记簿还摊在十二月。二十三点五十八分，有人将一把钥匙留在绿石台上。'],
 ['最后一枚硬币','杯沿的水还没干。点唱机里的萨克斯，隔着拱顶多吹了半拍。'],
 ['玻璃温室','镜子收下了枝叶的背面。每一滴雨落下，巴黎都在玻璃上多亮一扇窗。'],
 ['尚未干透','画架上的旅馆和楼下那一栋，只有一处不同。门已经开了。'],
 ['录音的另一面','没有人按下停止键。药房的绿十字从百叶窗外滑过，唱片又转了一圈。'],
 ['沿河向南','没有车票。桥墩一根根从舷窗前退去，床头的书刚翻到下一页。'],
 ['二〇〇〇','钟声在水面走得比光慢。第一朵礼花散尽，旧年才真的结束。']
]
// Distances in metres, horizontal lens angles in degrees. Smooth C1 Hermite rails.
const att=[
 null,
 [[-.405,4.117,-.561,.019,1.317,101],[-.045,4.69,.519,-.066,1.278,84]],
 [[.435,4.219,.325,.166,1.296,100],[.321,4.593,-.463,.114,1.426,96]],
 [[-.33,3.731,-.423,.239,1.167,99],[.284,4.797,.448,-.042,1.436,84]],
 [[-.07,4.27,-.21,-.037,1.44,95],[-.759,5.012,-.426,-.467,1.412,67]],
 [[-.42,4.81,-.54,.125,1.45,86],[.149,5.09,.182,-.186,1.39,93]],
 [[-.22,4.33,-.059,-.069,1.36,91],[.057,6.601,.028,.098,1.564,74]]
]
const landing=[0,0,.09,-.13,.092,-.112,.013]
const approach=[0,.083,-.147,-.032,-.212,.129,-.071]
const doorAt=[0,1.95,1.44,1.78,2.911,1.5,1.29]
const first=[
 [0,-2.796,-7.061,-.067,.069,1.262,91],
 [1.26,-2.51,-5.465,.14,.106,1.43,86],
 [2.77,-2.214,-3.827,.019,-.062,1.53,76],
 [3.99,-2.097,-2.949,-.346,-.168,1.546,72],
 [5.06,-1.908,-2.656,.019,-.481,1.441,59],
 [5.767,-1.766,-2.707,.335,-.174,1.52,66],
 [6.83,-1.154,-2.769,.564,.197,1.507,84],
 [7.84,-.313,-2.128,.199,.116,1.36,93],
 [9.16,-.038,-.366,.013,.121,1.415,80],
 [10.04,0,.011,.277,-.058,1.465,80],
 [10.7,0,.011,.105,.047,1.454,82]]
const rails=[first]
const arrives=[0,.105,-.126,.157,-.164,.1,-.072,.08]
for(let i=1;i<=6;i++){
 let a=beats[i],e=beats[i+1],b=a+travel[i],opening=b+doorAt[i],len=e-b
 let x=approach[i],q=landing[i],look=arrives[i],h=[0,-.168,-.019,-.184,-.103,-.052,.049][i]
 let arr=[[a,0,.011,look,.047,1.454,82],
 [b-.741,0,-.139,-look*.87,i===2||i===4?.253:-.173,1.438,87],
 [b+.172,.018,-.156,-.045,.043,1.427,85],
 [b+.903,x*.51,.427,-x*.42,-.06,1.439,81],
 [opening+.071,x,1.467,-x*.763,h,1.375,80],
 [opening+1.11,q,2.541,-q*.49,.034,1.45,96]]
 if(i!==6){
   const near=opening+(i===4?2.719:2.496),far=e-3.746
   arr.push([near,...att[i][0]],[far,...att[i][1]],
    [e-2.227,-q*.987,3.134,i===1?.036:i===4?.117:-att[i][0][2]*.69,i===5?.145:.012,1.432,88],
    [e-1.178,q*.352,1.322,.014,.043,1.426,90],
    [e-.411,0,.011,arrives[i+1]*.504,-.013,1.454,82],
    [e,0,.011,arrives[i+1],.047,1.454,82])
 }else arr.push([80.53,...att[i][0]],[82.476,.105,5.657,.112,-.077,1.343,86],
    [84.963,-.118,6.392,-.063,.038,1.458,80],
    [87.174,...att[i][1]],[90,.187,6.732,-.003,.087,1.59,72])
 if(i===4)arr.splice(3,2,[50.596,-.135,.558,.536,-.049,1.413,89],[51.258,-.209,1.368,1.465,-.038,1.419,93],[51.615,-.164,1.469,1.53,-.037,1.419,89],[52.767,.045,1.493,-.014,-.137,1.39,82])
 rails.push(arr)
}
const tracks=rails.map(k=>Array.from({length:6},(_,i)=>k.map(v=>[v[0],v[i+1]])))
const coord=(time)=>{
 const t=sat(time/90)*90
 let k=beats.findLastIndex(v=>v<=t);k=Math.min(6,k)
 return tracks[k].map(ks=>curve(t,ks))
}
const steps=[0]
for(let k=1;k<=90*120;k++){
 let a=coord(k/120),b=coord((k-1)/120)
 steps.push(steps.at(-1)+hypot(a[0]-b[0],a[1]-b[1]))
}
export function sample(time){
 let t=Math.min(90,Math.max(0,time)),s=defaults(t),k=Math.min(6,beats.findLastIndex(v=>v<=t))
 let [x,z,yaw,pitch,eye,fov]=coord(t),a=beats[k],b=a+travel[k],e=beats[k+1],open=b+doorAt[k]
 s.i=k;s.x=x;s.z=z;s.yaw=yaw;s.leaf=k;s.key=+(t>=5.09);s.take=pulse(t,4.44,5.1,5.16,5.77)
 s.back=1-pulse(t,6.352,7.738,9.374,10.425)
 if(k){
  s.y=mix(levels[k-1],levels[k],rise(t,a,b));s.i=nearest(s.y)
  s.gate=rise(t,b-.071,b+.726)-(k===6?0:rise(t,e-.756,e-.039))
  s.d[k]=rise(t,open-.171,open+.987)-(k===6?0:rise(t,e-1.533,e-.269))
  s.rot=pulse(t,open-.637,open-.19,open+.018,open+.525)
  s.reach=pulse(t,open-.842,open-.32,open+.134,open+.585)
  s.ending=rise(t,81.91,85)
 }
 let q=t*120,n=Math.floor(q)
 s.step=mix(steps[n],steps[Math.min(n+1,10800)],q-n);s.phase=s.step*PI/.656
 s.speed=(steps[Math.min(10800,n+5)]-steps[Math.max(0,n-5)])*12
 s.walk=rise(s.speed,.02,1.05)
 pitch-=.219*s.reach
 s.pitch=pitch
 return {s,cam:lens(s,pitch,eye,fov)}
}
export function lens(s,pitch=0,eye=1.49,fov=84){
 let {x,z,y,t,walk,phase,yaw}=s,r=.012*walk*sin(phase)
 return {x:x+r*cos(yaw),z:z-r*sin(yaw),y:y+eye+.006*cos(t*1.61)-.009*walk*cos(phase*2),heading:yaw+.0025*sin(t*1.3),tilt:pitch+.003*sin(t*1.473),fov}
}
export {rails}


// The four-stop option travels over the two omitted landings, with a
// longer lift ride and more time inside each room. The full route is unchanged.
export const shortBeats=[0,10.7,25.6,41.6,60]
export function four(t){
 if(t<10.7)return sample(t)
 let j=t<25.6?1:t<41.6?2:3,k=[0,3,4,6][j],p=[0,0,3,4][j]
 let dt=t-shortBeats[j],duration=shortBeats[j+1]-shortBeats[j],q=beats[k]+dt/duration*(beats[k+1]-beats[k])
 let {s,cam}=sample(q),y=mix(levels[p],levels[k],rise(q,beats[k],beats[k]+travel[k]))
 let d=([0,.105,-.164,.10][j]-rails[k][0][3])*(1-rise(dt,0,.882))
 cam.y+=y-s.y;cam.heading+=d;s.yaw+=d;s.i=nearest(y);s.y=y;s.t=t<41.6?t*73.88/41.6:q
 s.liftLen=duration*travel[k]/(beats[k+1]-beats[k])
 s.alt=true;s.cutTime=t;s.remaining=s.liftLen-dt
 return {s,cam}
}
