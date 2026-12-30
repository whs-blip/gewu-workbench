import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
// Metres in the design. Exchange the hall at 1:100 alongside the full-size object.
export function hall(){
 const a={}
 let id='back'
 function beam(mat,x,y,z,w,h,d,ry=0){
 const detail=mat==='stone'||mat==='floor'?.32:1.2
 const seg=n=>Math.max(1,Math.ceil(n/detail))
 const g=new T.BoxGeometry(w,h,d,seg(w),seg(h),seg(d)),uv=g.attributes.uv,n=g.attributes.normal
 const scale=mat==='floor'?2:mat==='stone'?2.4:1.45
 for(let i=0;i<uv.count;i++){
 let vert=h>w&&h>d,du=uv.getX(i)*(Math.abs(n.getX(i))>.5?d:w)/scale,dv=uv.getY(i)*(Math.abs(n.getY(i))>.5?d:h)/scale
 if(mat==='stone')uv.setXY(i,du,dv)
 else if(vert)uv.setXY(i,dv+x+z,du+z)
 else uv.setXY(i,du+y,dv+x*.5)}
 g.rotateY(ry).translate(x,y,z);(a[id+'_'+mat]??=[]).push(g)
 }
 // outer shell, courtyard partition, skylight bands
 beam('stone',0,2.85,-7.85,16,5.7,.3)
 for(let s of [-1,1]){
 beam('stone',s*7.85,2.6,-2.5,.30,5.2,10.7)
 beam('heart',s*7.85,5.95,-2.5,.30,.5,10.7)
 for(let i=0;i<7;i++)beam('walnut',s*7.74,3,-7.3+i*1.6,.18,6,.18)
 for(let x of [3.32,6.78]){
 beam('stone',s*x,2.35,-3.61,.49,4.7,.75)
 beam('brass',s*x,.095,-3.204,.5,.19,.062)}
 for(let i=0;i<24;i++){
 let x=3.71+.119*i
 beam('walnut',s*x,2.18,-5.3,.066,4.36,.19)
 }
 beam('heart',s*5.06,.2,-5.30,2.97,.40,.43)
 beam('stone',s*5.07,4.86,-5.4,3.2,.97,.44)
 for(let j=0;j<4;j++)beam('heart',s*4.1,5.33,-3.85-j,7.8,.32,.2)
 for(let i=0;i<19;i++)beam('walnut',s*(3.75+i*.209),4.89,-1.68,.082,.23,6.1)
 }
 beam('stone',0,2.3,-3.51,6.2,4.6,.42)
 beam('heart',0,4.62,-3.51,6.35,.16,.53)
 beam('heart',0,2.04,-3.21,5.02,2.64,.18)
 beam('brass',0,2.04,-3.11,4.69,2.34,.05)
 beam('walnut',0,.355,-3.03,5.27,.69,.57)
 for(let j=0;j<47;j++)beam('walnut',-2.54+j*.1105,.347,-2.722,.051,.63,.072)
 for(let s of [-1,1])for(let j=0;j<6;j++)beam('walnut',s*(2.57+j*.083),2.2,-3.213,.04,4.4,.17)
 id='slab'
 beam('floor',0,-.113,0,16,.226,16)
 beam('heart',0,-.29,0,16,.13,16)
 id='stands'
 for(let s of [-1,1]){
 let x=s*2.22,y=s<0?.86:1.12,w=s<0?1.79:1.48,d=1.02,z=-.64
 beam('heart',x,.083,z,w-.2,.166,d-.16)
 beam('walnut',x,y*.5,z,w-.12,y-.16,d-.08)
 beam('brass',x,y-.097,z,w-.095,.024,d-.045)
 beam('walnut',x,y-.043,z,w,.086,d)
 beam('brass',x,.15,z,w-.106,.018,d-.06)
 for(let i=0;i<35;i++)beam('heart',x+(i-17)*(w-.23)/34,y*.5,z+.478,.022,y-.32,.023)
 beam('heart',x,y/2,z+.505,.55,.292,.045)
 beam('brass',x,y/2,z+.531,.502,.252,.01)
 }
 id='shell'
 beam('stone',0,1.85,7.86,16,3.7,.28)
 beam('heart',0,3.78,5.39,16,.22,5.22)
 for(let s of [-1,1]){
 beam('stone',s*7.85,2.5,5.38,.30,5,5.24)
 beam('walnut',s*4.93,1.81,3.22,6.14,3.62,.27)
 for(let j=0;j<35;j++)beam('heart',s*(2.03+j*.17),1.8,3.43,.058,3.6,.2)
 beam('heart',s*1.63,1.78,3.14,.44,3.56,.57)
 beam('walnut',s*1.44,1.3,3.45,.197,2.60,.23)
 for(let z of [3.59,4.46,5.35,6.25,7.17]){
 beam('walnut',s*1.69,1.38,z,.22,2.76,.20)
 beam('brass',s*1.69,.21,z,.236,.42,.215)}
 beam('heart',s*1.9,1.4,5.62,.16,2.80,4.32)
 }
 beam('heart',0,2.91,3.21,3.8,1.14,.5)
 beam('walnut',0,2.44,3.44,3.84,.23,.3)
 beam('brass',0,2.346,3.601,3.79,.012,.019)
 for(let i=0;i<27;i++)beam('walnut',-1.67+i*.128,2.71,5.36,.078,.26,4.19)
 id='roof'
 for(let i=0;i<13;i++)beam('heart',0,5.62,-3.95+i*.62,15.8,.46,.19)
 beam('stone',0,6.1,-2.52,16,.2,10.96)
 let out={}
 for(let [k,v]of Object.entries(a))out[k]=mergeGeometries(v).scale(10,10,10).translate(165,0,0)
 return out
}
