// 坐标单位 m，角度以竖直垂臂为 0°。人台统一采用参考肢段，眼高只改变视线。
export const screen=Object.freeze({width:4.4,height:2.1,bottom:.95,center:2,top:3.05})
export const cuts=Object.freeze([.45,1.2,3.6])
export function hall(d){
 return d<cuts[0]?'亲密':d<cuts[1]?'个人':d<=cuts[2]?'社交':'公共'
}
const rad=Math.PI/180
const gravity=9.81,mass=80,upper=.31,forearm=.26,hand=.11,bend=15*rad
// Winter (2009) 表 4.1。A 是肩肘一段的水平力矩系数，B 是肘以远一段的系数。
const A=mass*gravity*upper*(.028*.436+.016+.006)
const B=mass*gravity*(.016*.430*forearm+.006*(forearm+.506*hand))
// 参考上限按 CHI 2014 的肘端力与伸直臂自重修正。
const maxTorque=101.6*upper-A-B
export const reference=Object.freeze({mass,gravity,upper,forearm,hand,bend:15,A,B,maxTorque})
const E=s=>1236.5/(100*s-15)**.618-72.5
const join=.16
export function fatigue(degrees,seconds){
 const a=degrees*rad
 // 等角速往复的全程均值。半角形式在 0° 附近避免两个余弦相减的消差。
 const meanSin=b=>a===0?Math.sin(b):2*Math.sin(a/2)*Math.sin(a/2+b)/a
 const torque=A*meanSin(0)+B*meanSin(bend)
 const staticTorque=A*Math.sin(a)+B*Math.sin(a+bend)
 const relative=torque/maxTorque
 const rawCE=relative>.15?100*seconds/E(relative):null
 // 教学延拓只在 S < 16% 使用。消费速率从 0 线性接至 1/E(16%)。
 const extrapolated=relative<join
 const endurance=extrapolated?E(join)*join/relative:E(relative)
 const ce=100*seconds/endurance
 // 40% 与 80% 是本展项的设计预算，不是医疗阈值。
 return {staticTorque,torque,relative,endurance,extrapolated,rawCE,ce,limit:.4*endurance,
  risk:ce>=80?'red':ce>=40?'amber':'green'}
}
export function evaluate({viewDistance:d=4.2,eyeHeight:h=1.6,armElevation=28,sessionSeconds=45}={}){
 const angle=y=>Math.atan2(y,d)/rad
 const top=angle(screen.top-h)
 return {horizontal:2*angle(screen.width/2),center:angle(screen.center-h),top,near:top>25,zone:hall(d),
  ...fatigue(armElevation,sessionSeconds)}
}
