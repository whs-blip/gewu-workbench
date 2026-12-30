export const floors=[0,2,3,5], rooms=['RÉCEPTION','ATELIER  ·  204','NOUVELLE VAGUE  ·  308','RIVIERA  ·  501']
export const Y=[0,4.4,8.8,13.2],clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),ease=v=>clamp(v)**2*(3-2*clamp(v)),ramp=(t,a,b)=>ease((t-a)/(b-a)),hz=(a,end=90)=>380*(14000/380)**clamp(a/end)
export const nextMode=b=>(b+1)%3
export const travel=[[13,16],[27.6,30.4],[43.5,46.5]]
export const thresholds=[0,19.2,34.2,49.2]
export const slab=[[-3.06,0,3.84,2.3],[2.32,0,2.36,2.3],[-.75,3.33,8.5,4.36]]
// seconds, x, eye above sill, z, azimuth from +Z, elevation, vertical aperture
export const keys=[
[0,-2.98,1.49,6.54,3.773,.01,46],[2,-2.148,1.414,6.345,3.404,.032,48],[4,-1.51,1.39,5.76,3.205,.038,49],
[6,-1.965,1.372,3.94,3.51,-.11,43],[7.9,-1.742,1.339,3.669,3.548,-.182,44],[9.9,-.368,1.516,3.128,3.02,.049,52],[11.9,.005,1.53,.28,1.421,.011,59],[13,0,1.57,0,0,0,61],
[16,0,1.57,0,0,0,61],[18.9,.08,1.56,4.04,0,-.03,56],[20,-.06,1.52,4.49,-.06,-.07,56],[21.8,.03,1.5,6.26,-.12,.05,63],[23.7,-.05,1.33,8.23,-.48,.02,51],[24.5,-.12,1.49,8.36,-.2,.19,57],[26.5,0,1.6,3.1,.01,.01,60],[27.6,0,1.57,0,0,0,61],
[30.4,0,1.57,0,0,0,61],[33.7,0,1.43,3.95,.03,.006,56],[35.3,.04,1.47,4.61,-.02,-.08,52],[37,.08,1.43,6.75,.11,.01,60],[39,.25,1.15,8.45,.53,-.25,52],[40.2,.37,1.08,8.57,.57,-.35,46],[41.25,0,1.43,6.8,.12,-.01,60],[43.5,0,1.57,0,0,0,61],
[46.5,0,1.57,0,0,0,61],[49,.1,1.55,4,0,0,59],[50.6,0,1.55,4.66,0,.01,58],[52.6,.04,1.41,7.35,.012,.034,59],[54.4,-.08,1.6,10.1,-.01,.025,53],[56.9,0,1.68,12.64,0,.075,44],[60,0,1.8,13.38,0,.116,39]]
function slope(i,j){
 if(!i||i>=keys.length-1)return 0
 let [a,b,c]=keys.slice(i-1,i+2),u=(b[j]-a[j])/(b[0]-a[0]),v=(c[j]-b[j])/(c[0]-b[0])
 return u*v<=0?0:2*u*v/(u+v)
}
export function shot(t){
 t=clamp(t,0,60)
 const i=keys.findLastIndex(k=>k[0]<=t&&k[0]<60),a=keys[i],b=keys[i+1],l=b[0]-a[0],u=(t-a[0])/l
 let [x,h,z,yaw,pitch,fov]=a.map((v,j)=>v+(b[j]-v)*ease(u)+l*u*(1-u)*((1-u)*slope(i,j)-u*slope(i+1,j))).slice(1)
 pitch+=Math.sin(t*1.39)*.0032
 yaw+=Math.sin(t*.81)*.0026
 let y=0,g=ramp(t,9,10.5)
 for(let [s,e] of travel){y+=4.4*ramp(t,s,e);g+=ramp(t,e,e+.88)-ramp(t,s-.49,s)}
 return {x,h,z,yaw,pitch,fov,y,g:clamp(g),t,d:thresholds.map((s,j)=>j?ramp(t,s,s+1.58):ramp(t,0,1)),i:Math.round(y/4.4)}
}
export const plates=[
[-1.4,1.235,6.58,3.222,.093,50,4],
[-.1,1.46,5.61,-.14,.033,64,22],
[.36,1.209,8.47,.474,-.124,58,39.6],
[0,1.46,7.19,0,.03,57,58.6]]
export function plate(i){let [x,h,z,yaw,pitch,fov,t]=plates[i];return {...shot(t),x,h,z,yaw,pitch,fov}}
export function clock(t){let a=Math.floor(clamp(t/56)*120);return a===120?'00:00:00':('23:'+(58+Math.floor(a/60))+':'+String(a%60).padStart(2,'0'))}
export const barriers=[
[[-4.94,-1.36,-.7,2.8],[1.78,3.4,1.2,3.6]],
[[-3.8,-1.63,7.7,11.7],[-1.53,-.49,9,10.34],[1.15,3.4,8.2,11.9]],
[[-3.9,-1.09,7.85,11.67],[.46,1.64,8.68,9.82],[1.9,3.4,9.2,11.72]],
[[-3.9,-2.04,7.8,10],[1.97,3.44,7.75,10]]]
export function can(s,x,z){
 let i=s.i
 if(z<1.29&&(Math.abs(x)>.89||z<-.86||z>.86&&s.g<.84))return false
 if(i===0){if(z>6.84||x< -4.7||x>3.24)return false}
 else {
 if(z<5.29&&Math.abs(x)>1.21||z>5.7&&(x< -3.65||x>3.2))return false
 if(Math.abs(z-5.5)<.23&&(Math.abs(x)>.69||s.d[i]<.74))return false
 if(z>11.58&&(i!==3||Math.abs(x)>3.04||z>13.65||z<12.25&&Math.abs(x)>.74))return false
 }
 return !barriers[i].some(([a,b,c,d])=>x>a&&x<b&&z>c&&z<d)
}
