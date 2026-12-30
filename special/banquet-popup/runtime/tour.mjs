import {ease,clamp} from './model.mjs'
export const duration=12
const cameras=[
 [0,0,-7,49,1.21,0,-4],[.42,0,-7,49,1.21,0,-4],[1.92,0,5,34,1.03,24,-6],
 [3.84,0,10,31,1.24,25,-6],[4,1,-21,38,1.27,28,0],
 [6.1,1,-12,34,1.52,30,7],[7,1,-10,32,1.57,32,7],
 [7.2,2,6,49,1.36,22,7],[9.68,2,12,42,1.22,26,4],
 [11.45,2,4,35,1.055,25,-4],[12,2,4,35,1.055,25,-4]]
export function frame(t){
 t=Math.max(0,Math.min(12,t))
 let s=cameras.findLastIndex(k=>k[0]<=t),a=cameras[s],b=cameras[Math.min(s+1,cameras.length-1)],n=a[1]
 let f=a[1]===b[1]&&a!==b?ease((t-a[0])/(b[0]-a[0])):0
 let [yaw,tilt,zoom,lookY,lookZ]=a.slice(2).map((v,i)=>v+(b[i+2]-v)*f)
 let p=ease((t-[1.84,4.25,7.41][n])/[1.85,2.23,2.58][n]),deg=n?180:180*ease((t-.32)/1.5)
 return {n,p,deg,yaw,tilt,zoom,lookY,lookZ,clock:t,pulse:Math.sin(p*6.28)*.48,mode:0}
}
export const noises=[[.31,'leaf'],[1.8,'rub'],[2.4,'tap'],[2.98,'tap'],[3.55,'tap'],[3.92,'leaf'],[4.29,'rub'],[5.18,'cup'],[5.62,'cup'],[6.1,'cup'],[7.06,'leaf'],[7.49,'roll'],[9.81,'cup'],[10.04,'tap']]
