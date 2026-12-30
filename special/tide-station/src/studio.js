import * as T from 'three'
import {randomSource} from '../../../labs/recoil-risk/sim.js'
export function surface(w,h,paint){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
 const c=canvas.getContext('2d')
 paint?.(c,w,h)
 let map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 return {map,c}
}
export function face(parent,w,h,x,y,z,tex,unlit=false,alpha=false){
 const mat=unlit?new T.MeshBasicMaterial({map:tex,toneMapped:false}):new T.MeshStandardMaterial({map:tex,roughness:.8})
 mat.transparent=alpha;mat.depthWrite=!alpha
 const obj=new T.Mesh(new T.PlaneGeometry(w,h),mat)
 obj.position.set(x,y,z);parent.add(obj);obj.receiveShadow=true;return obj
}
export function light(parent,x,y,z,color,power,dist=10){
 const p=new T.PointLight(color,power,dist,2)
 p.position.set(x,y,z);parent.add(p);return p
}
export function daylight(scene,pos,warm=0xffe4bd,energy=1.85,span=10){
 const l=new T.DirectionalLight(warm,energy)
 l.position.set(...pos);scene.add(l,l.target);l.castShadow=true
 l.shadow.mapSize.set(2048,2048)
 Object.assign(l.shadow.camera,{left:-span,right:span,bottom:-span,top:span,near:.04,far:span*7})
 l.shadow.camera.updateProjectionMatrix()
 l.shadow.normalBias=.0012*span;l.shadow.bias=-.0001;l.shadow.radius=3
 return l
}
export function shade(c,x,y,w,h,a=.8,color='6,5,3'){
 c.save();c.translate(x,y);c.scale(w,h)
 let g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'rgba('+color+','+a+')');g.addColorStop(1,'rgba('+color+',0)')
 c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
}
export function drawText(c,str,x,y,sz,col,align='left',font='serif',b=600){
 c.textAlign=align;c.font=b+' '+sz+'px '+font;c.fillStyle=col;c.textBaseline='middle';c.fillText(str,x,y)
}
export function grain(c,w,h,s=14){
 const rand=randomSource(11209)
 let a=c.getImageData(0,0,w,h)
 for(let i=0;i<a.data.length;i+=4){
   let n=(rand()+rand()-1)*s
   for(let k=0;k<3;k++)a.data[i+k]+=n
 }
 c.putImageData(a,0,0)
}
export function velvet(c,w,h){
 c.fillStyle='#12282b';c.fillRect(0,0,w,h)
 const rand=randomSource(29122)
 for(let i=0;i<380;i++){
   shade(c,rand()*w,rand()*h,30+rand()*w*.14,30+rand()*h*.16,.13,i%2?'40,98,95':'1,4,10')
 }
 c.fillStyle='#00000024'
 for(let i=0;i<h;i+=5)c.fillRect(0,i,w,1)
 grain(c,w,h,16)
}
export function studio(renderer,kit,env,rig,glove){
 const scene=new T.Scene()
 scene.environment=env;scene.environmentIntensity=.76;scene.background=new T.Color(0x03070b)
 scene.add(rig);glove.visible=false
 const cam=new T.PerspectiveCamera(27,16/9,.015,18)
 cam.position.set(-.953,.631,.578);cam.lookAt(0,-.102,-.315)
 const {map}=surface(3072,3072,(c,w,h)=>{
   velvet(c,w,h)
   c.translate(w*.5,h*.5);c.scale(.551,.551)
   c.lineWidth=1
   for(let i=-16;i<=16;i++){
     c.fillStyle=i%4?'#75cab423':'#99e1d335';c.fillRect(i*96,-w/2,1,w);c.fillRect(-w/2,i*96,w,1)
   }
   c.strokeStyle='#b0dcbe68'
   for(let j of [0,8,12,44,66,78,92,126,161,177,184,193]){
     c.beginPath();c.arc(185,65,328+j,0,Math.PI*2);c.stroke()
   }
   for(let i=0;i<240;i++){
     let a=i*Math.PI/120
     c.save();c.translate(185,65);c.rotate(a);c.fillStyle='#bdcfa770'
     c.fillRect(0,-516,i%6?1:3,i%6?15:36);c.restore()
   }
   for(let i=0;i<5;i++)shade(c,20+i*17,0,276+i*19,850,.34)
   for(const z of [497,-398])shade(c,0,z,364,157,.87)
   c.strokeStyle='#dacb8c68';c.lineWidth=2
   c.strokeRect(-550,-738,1100,1460);c.strokeRect(-539,-727,1078,1438)
   c.strokeRect(-468,262,152,258)
   c.save();c.translate(-468,508);c.rotate(-Math.PI/2);c.scale(.77,.77)
   drawText(c,'觀 瀾',10,72,81,'#d5c199')
   drawText(c,'聲 波 穩 控 儀',10,143,34,'#d5c199')
   drawText(c,'G L   –   0 1   /   Ⅲ',10,184,20,'#d5c199')
   c.restore()
   let g=c.createRadialGradient(0,0,292,0,0,1120)
   g.addColorStop(0,'rgba(4,10,15,0)');g.addColorStop(.68,'rgba(3,6,10,.6)');g.addColorStop(1,'rgba(3,6,10,.91)')
   c.fillStyle=g;c.fillRect(-4000,-4000,8000,8000)
 })
 const desk=face(scene,5.3,5.3,0,-.303,-.287,map)
 desk.rotation.x=-Math.PI/2
 scene.background=new T.Color(0x081215)
 const plate=new T.Group();plate.position.set(-.337,-.294,-.511);plate.rotation.y=-.652;scene.add(plate)
 let back=kit.create('cabinet',plate)
 back.rotation.x=-Math.PI/2;back.scale.set(.034,.029,.043)
 let ink=surface(1152,389,(c,w,h)=>{
   let g=c.createLinearGradient(0,0,1000,360)
   g.addColorStop(0,'#85582d');g.addColorStop(.44,'#d6b576');g.addColorStop(.57,'#edcc8c');g.addColorStop(1,'#88603a')
   c.fillStyle=g;c.fillRect(0,0,w,h)
   c.strokeStyle='#463523';c.lineWidth=6;c.strokeRect(12,12,w-24,h-24);c.lineWidth=2;c.strokeRect(22,22,w-44,h-44)
   drawText(c,'觀 瀾  ·  聲 波 穩 控 儀',576,140,89,'#202a28','center')
   c.fillStyle='#41351a';c.fillRect(110,211,932,3)
   drawText(c,'格 物 工 坊    /    G L – 0 1    /    壹 號 閘',576,284,45,'#372b1e','center')
   grain(c,w,h,23)
 })
 let sign=face(plate,.22,.074,0,.0064,0,ink.map);sign.rotation.x=-Math.PI/2;sign.material.roughness=.56;sign.material.metalness=.31
 for(let x of [-.101,.101]){let q=kit.create('stud',plate,x,.007,0);q.rotation.x=-Math.PI/2;q.scale.setScalar(.067)}
 const support=kit.create('cradle',scene,0,-.304,-.65)
 support.scale.y=1.55
 let r=randomSource(86)
 for(let [x,z,s] of [[.1,.128,.4],[.17,.166,.56],[.216,.09,.45],[-.227,-.709,.63],[-.276,-.681,.39]]){
   let a=kit.create('stud',scene,x,-.301+s*.025,z);a.rotation.x=-Math.PI/2;a.rotation.z=r()*3;a.scale.setScalar(s*.68)
 }
 const extra=kit.create('resonator0',scene,.312,-.279,-.483)
 extra.rotation.x=-Math.PI/2
 scene.traverse(o=>{if(o.isMesh&&!o.material.transparent){o.castShadow=o!==desk;o.receiveShadow=true}})
 daylight(scene,[-.79,1.64,-.32],0xffdfad,2.08,1.1)
 light(scene,.25,.226,-.27,0x8decff,.486,1.68)
 light(scene,-.407,.154,.19,0xffce8d,.21,1.34)
 light(scene,.01,.051,-.86,0x50e1f8,.109,1)
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 return aspect=>{
   cam.aspect=aspect;cam.updateProjectionMatrix()
   rig.visible=true;rig.position.set(0,0,0);rig.scale.setScalar(1);rig.rotation.set(0,0,0)
   renderer.setRenderTarget(null);renderer.info.reset();renderer.render(scene,cam)
   const {calls,triangles,drawCalls}=renderer.info.render
   return {drawCalls:calls||drawCalls,triangles,rainCount:0,mirrorPasses:0,activeOpticsPasses:0}
 }
}
