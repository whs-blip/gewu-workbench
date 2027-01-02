import {DEG,clamp,smooth,mix,timeScale,localStep,lock} from './field.mjs'
export const views=[
 [[0,2.72,8],[0,1.93,0]],
 [[3.43,3.51,-4.77],[0,2.81,-11.76]],
 [[2.18,2.94,-12.97],[0,2.46,-19.46]],
 [[.52,2.45,-18.96],[-.5,1.76,-24.45]],
 [[1.14,2.96,-16.07],[-.23,2.07,-25]]
]
export const source=[1.024,2.014,-24.45]
const points=[[-1.06,1.57,2.54],[0,1.03,-9],[0,0,-19.62],source]
export const acts=['系缆渡船','断桅搭桥','踏冰渡江','孤舟点灯','万里江醒']
export const commands=['登船','过桥','踏冰','点灯']
export const travelTime=[12,9,8,9]
export function voyage(){
 return {stage:0,reel:0,theta:56,height:4.32,fire:0,ready:false,travel:0,warning:0,elapsed:0,hit:0,radius:-1}
}
export function target(g){
 if(g.stage===2)return [0,g.height-.28,-19.62]
 if(g.stage===1)return [0,1.03+.47*Math.sin(g.theta*DEG),-9-.47*Math.cos(g.theta*DEG)]
 return points[Math.min(3,g.stage)]
}
export function advance(g){
 if(g.ready&&!g.travel&&g.stage<3){g.travel=.00001;return true}
 return false
}
export function tick(g,dt,f){
 const h=clamp(dt,0,.05)
 g.elapsed+=h
 g.warning=Math.max(0,g.warning-h)
 if(g.travel){
  g.travel+=h/travelTime[g.stage]
  if(g.travel>=1){g.stage++;g.travel=0;g.ready=false;g.hit=0}
  return
 }
 if(g.stage===4){g.radius+=h*4.1;return}
 g.hit=timeScale(...target(g),f)
 const d=localStep(dt,g.hit,f.rate)
 if(g.ready||g.warning>0)return
 if(g.stage===0){
  if(f.angle<=16)g.reel=clamp(g.reel+d/9.2)
  g.ready=g.reel===1
 }else if(g.stage===3){
  g.fire=clamp(g.fire+d/8)
  if(g.fire===1){g.stage=4;g.radius=0}
 }else{
  const mast=g.stage===1
  if(mast)g.theta-=d*(3.75+3.45*Math.cos(g.theta*DEG))
  else g.height-=d*(.36+.037*(4.32-g.height))
  const status=lock(mast?g.theta:g.height-1.03,g.hit>.001,mast?4.6:.27)
  if(status==='locked')g.ready=true
  if(status==='retry'){
   g.warning=1.6
   if(mast)g.theta=56
   else g.height=4.32
  }
 }
}
export function progress(g){
 if(g.ready)return 1
 return clamp([g.reel,1-g.theta/56,(4.32-g.height)/3.29,g.fire,g.radius/48][g.stage])
}
export function directions(g,f){
 if(g.travel)return ['登上乌篷船，驶向断口','沿断桅过江','踏过浮冰，靠近孤舟'][g.stage]
 if(g.stage===4)return g.radius<40?'金色波前正在穿过寒江':'江面已苏醒，按 R 再出发'
 if(g.ready)return ['缆绳收紧了，登船吧','断桅已凝住，沿桅过桥','冰面已对齐，踏冰而行'][g.stage]
 if(g.warning)return '错过了，正在复位。下次提前移开光束'
 if(!f.lit)return '风灯已熄，右键或点灯钮重新点亮'
 if(g.stage===0)return f.angle>16?'把光束收至 16° 以内，照亮绞盘':g.hit>.1?'保持照射，把乌篷船拉回栈桥':'照亮绞盘，让乌篷船靠岸'
 if(g.stage===3)return g.hit>.1?'保持照射，点燃江心的主灯':'照亮蓑翁身旁的主灯'
 const mast=g.stage===1, ok=mast?Math.abs(g.theta)<=4.6:Math.abs(g.height-1.03)<=.27
 if(ok)return '现在移开光束，或按右键熄灯'
 return mast?'照桅根，接近水平时熄灯定住断桅':'追照浮冰，落至金环时熄灯'
}
export function cameraPath(g){
 if(g.stage===4){
  const t=smooth(0,37,g.radius)
  return views[3].map((a,i)=>a.map((v,k)=>mix(v,views[4][i][k],t)))
 }
 const from=views[g.stage]
 if(!g.travel)return from
 const t=smooth(0,1,g.travel)
 const via=[
  [[-.22,2.26,-.34],[0,1.82,-6.95]],
  [[.01,2.83,-10.33],[0,1.84,-15.08]],
  [[0,3.01,-16.64],[0,1.55,-21.77]]
 ][g.stage]
 return from.map((a,i)=>a.map((v,k)=>{
  const mid=via[i][k],b=views[g.stage+1][i][k]
  return v*(1-t)**2+2*t*(1-t)*(2*mid-(v+b)*.5)+b*t*t
 }))
}
