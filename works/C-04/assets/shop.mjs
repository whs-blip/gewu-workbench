import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {angleLimit,half,R,widths,balance} from '../physics.mjs'
const pi=Math.PI
function rectangle(s,x,y,w,h,r){
 s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.absarc(x+w-r,y+r,r,-pi/2,0);s.lineTo(x+w,y+h-r);s.absarc(x+w-r,y+h-r,r,0,pi/2);s.lineTo(x+r,y+h);s.absarc(x+r,y+h-r,r,pi/2,pi);s.lineTo(x,y+r);s.absarc(x+r,y+r,r,pi,1.5*pi);s.closePath();return s}
export function shop(){
 let a={},group='sole'
 function put(m,g){(a[group+'_'+m]??=[]).push(g.index?g.toNonIndexed():g)}
 function plate(m,x,y,z,w,h,d,r=.45){put(m,new RoundedBoxGeometry(w,h,d,2,r).translate(x,y,z))}
 function disk(m,x,y,z,r,h,side=false){let g=new T.CylinderGeometry(r,r,h,56);if(side)g.rotateX(pi/2);put(m,g.translate(x,y,z))}
 function cut(m,s,z,d){put(m,new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:false,curveSegments:32}).translate(0,0,z-d/2))}
 const sag=x=>R-Math.sqrt(R*R-x*x)
 // Hollow rocker. Two outer cheeks and the load-bearing skin below the weight.
 for(let z of [-20.5,20.5]){
  let s=new T.Shape();s.moveTo(-half,16.4);s.lineTo(-half,sag(half))
  s.absarc(0,R,R,-pi/2-angleLimit,-pi/2+angleLimit)
  s.lineTo(half,16.4);s.lineTo(31.3,18.2);s.lineTo(-31.3,18.2);s.closePath()
  cut('heart',s,z,7)
  let sign=Math.sign(z)
  for(let f of [1.2,1.85]){
   let pts=Array.from({length:65},(_,i)=>{let x=half*(i/32-1)*.969;return new T.Vector3(x,sag(x)+f,sign*24.04)})
   put(f>1.5?'brass':'edge',new T.TubeGeometry(new T.CatmullRomCurve3(pts),84,.16,6))}
  for(let x of [-22,-9,9,22]){
   disk('brass',x,12.4,z+sign*3.58,1.6,.58,true);disk('edge',x,12.4,z+sign*3.9,.48,.1,true)}
  plate('brass',0,16.57,z,67.8,.47,7.09,.2)
 }
 for(let f of [-1,1]){
  let s=new T.Shape();s.moveTo(f*16.5,16.5);s.lineTo(f*16.5,sag(16.5))
  for(let i=1;i<=40;i++){let x=16.5+(half-16.5)*i/40;s.lineTo(f*x,sag(x))}
  s.lineTo(f*half,16.4);s.lineTo(f*31.3,18.2);s.lineTo(f*16.5,18.2);s.closePath();cut('walnut',s,0,34)
 }
 let runner=new T.Shape();runner.moveTo(-16.5,3.4)
 for(let i=0;i<=48;i++)runner.lineTo(-16.5+i*33/48,sag(-16.5+i*33/48))
 runner.lineTo(16.5,3.4);runner.closePath();cut('walnut',runner,0,34)
 plate('edge',0,17.88,0,61.5,1.1,39,0.5)
 for(let j of [-1,1]){
 plate('heart',0,19.91,j*9,31,3.67,7,1.2)
 disk('brass',0,18.74,j*9,6,.72)
 }
 group='counter'
 disk('nickel',0,0,0,16,balance().discH)
 for(let j of [-1,1])disk('silver',0,j*3.23,0,15.75,.24)
 for(let j=0;j<4;j++)disk('dark',0,-2.1+j*1.4,0,16.025,.11)
 group='payload'
 plate('dark',0,15.2,0,43,2.8,33,.94)
 plate('silver',0,19.9,-3,35,6.4,24,.85)
 for(let j of [-1,1])plate('ochre',16*j,19.9,-3,4.67,6.46,24.16,.7)
 plate('pcb',0,24.96,0,46,1.42,29,.43)
 for(let i=0;i<14;i++){
 let x=-19.5+i*3
 disk('gold',x,25.87,12.9,.94,.35);disk('dark',x,26.07,12.9,.5,.23)
 plate(i%3?'silver':'jade',x,26,9.2,1.4,.8,3,.12)}
 plate('dark',-11.4,34.7,-1,22.8,17.7,12.2,1.15)
 for(let y of [27.3,41.76])plate('blue',-11.4,y,-1,23.29,1.46,12.8,.48)
 disk('brass',-12,38,6,5.47,2,true)
 for(let x of [14,21,-22]){disk('silver',x,32,-9,1.47,14);disk('brass',x,38.8,-9,2.3,1.27)}
 plate('blue',12.4,32.8,-4,14.7,14.16,10.4,.9)
 disk('gold',14,38,3.9,4.35,7.9,true)
 for(let j=0;j<3;j++)put(j===0?'copper':j===1?'jade':'gold',new T.TubeGeometry(new T.CatmullRomCurve3([[-20+j,27,6],[-24,31+j,10],[-24,25+j,14],[0,24+j,15],[21,27,13-j],[16,33,7]].map(x=>new T.Vector3(...x))),56,.45,7))
 // The numbered test comb and kerf hinge are stored in separate racks.
 group='kitcomb'
 let c=new T.Shape()
 c.moveTo(-47,14);c.absarc(-47,11,3,pi/2,pi);c.lineTo(-50,-11);c.absarc(-47,-11,3,pi,pi*1.5)
 for(let i=0;i<6;i++){
 let x=-37.5+15*i,r=widths[i]/2
 c.lineTo(x-r-2.2,-14);c.absarc(x-r-2.2,-11.8,2.2,-pi/2,0)
 c.lineTo(x-r,-1);c.absarc(x,-1,r,pi,0,true);c.lineTo(x+r,-11.8)
 c.absarc(x+r+2.2,-11.8,2.2,pi,pi*1.5)
 }
 c.lineTo(47,-14);c.absarc(47,-11,3,-pi/2,0);c.lineTo(50,11);c.absarc(47,11,3,0,pi/2);c.closePath()
 cut('lime',c,0,3)
 group='kithinge'
 let flap=rectangle(new T.Shape(),-42,-21,84,42,2.4)
 for(let i=0;i<27;i++)flap.holes.push(rectangle(new T.Path(),(i-13)*2.8-.28,i%2?-19.65:-14.35,.56,34,.265))
 cut('lime',flap,0,3)
 let result={}
 for(let [k,p]of Object.entries(a)){
 let g=mergeGeometries(p);let uv=[],v=g.attributes.position
 for(let i=0;i<v.count;i++)uv.push((v.getX(i)+v.getZ(i)*.26)/88,(v.getY(i)+v.getZ(i)*.67)/73)
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 if(k.startsWith('kit'))g.translate(k.startsWith('kitcomb')?147:255,36,0)
 result[k]=mergeVertices(g,.00001)}
 return result
}
