// R2 · surfaces and small-scale optics. Distances in model mm.
import * as T from 'three'
import {HDRLoader} from './runtime/addons/loaders/HDRLoader.js'
export async function radiance(renderer,G,scene){
 const raw=await new HDRLoader().loadAsync('./assets/interior.hdr')
 raw.mapping=T.EquirectangularReflectionMapping
 if(G){scene.environment=raw;return ()=>raw.dispose()}
 const pm=new T.PMREMGenerator(renderer)
 const target=pm.fromEquirectangular(raw)
 pm.dispose();raw.dispose();scene.environment=target.texture
 return ()=>target.dispose()
}
export function workshop(a,t,textureSet){
 function map(w,h,f,srgb=true){
   const tex=a.sheet(w,h,f);textureSet.add(tex)
   if(!srgb)tex.colorSpace=T.NoColorSpace
   tex.wrapS=tex.wrapT=T.RepeatWrapping
   return tex
 }
 let seed=50229
 const r=()=>((seed=seed*16807%2147483647)/2147483647)
 function burnish(c,w,h){
  c.fillStyle='#939393';c.fillRect(0,0,w,h)
  for(let i=0;i<2500;i++){
   const v=~~(r()*100+86)
   c.fillStyle='rgba('+v+','+v+','+v+','+(.27+.66*r())+')'
   c.fillRect(r()*w-w*.18,r()*h,r()*w*.8,.4+r()*1.25)
  }
  for(let j=0;j<990;j++){
   const x=r()*w,y=r()*h,rad=2+r()**6*39
   const g=c.createRadialGradient(x,y,0,x,y,rad)
   g.addColorStop(0,r()>.5?'#fff5':'#0004');g.addColorStop(1,'#7770')
   c.fillStyle=g;c.fillRect(x-rad,y-rad,2*rad,2*rad)
  }
 }
 t.brush=map(1024,1024,burnish,false)
 if(t.rough)t.satin=map(2048,2048,(g,w,h)=>{
  g.drawImage(t.rough.image,0,0,w,h)
  g.globalAlpha=.37;g.drawImage(t.patina.image,0,0,w,h)
 },false)
 t.brocade=map(1500,750,(g,w,h)=>{
  g.drawImage(t.atelier.image,0,628,1254,626,0,0,w,h)
  g.globalCompositeOperation='multiply'
  for(let x=0;x<w;x+=2){g.fillStyle='rgba(23,22,37,'+r()*.23+')';g.fillRect(x,0,1,h)}
  for(let y=0;y<h;y+=2){g.fillStyle='rgba(44,25,13,'+r()*.17+')';g.fillRect(0,y,w,1)}
 })
 t.fibre=map(1024,1024,(g,w,h)=>{
  g.fillStyle='#fff4de';g.fillRect(0,0,w,h)
  g.globalAlpha=.72;g.drawImage(t.paper.image,0,0,w,h);g.globalAlpha=1
  for(let i=0;i<37000;i++){
   const u=w*r(),v=h*r(),l=1+28*r()**3,k=r()*6.283,dx=l*Math.cos(k),dy=l*Math.sin(k)
   g.beginPath();g.moveTo(u,v);g.quadraticCurveTo(u+dx*.5-1.85*r(),v+dy*.5+r()*3,u+dx,v+dy)
   g.lineWidth=r()*1.3+.35;g.strokeStyle=r()>.36?'#84543223':'#fffefcbe';g.stroke()
  }
  for(let i=0;i<w;i+=5){g.fillStyle='#7850190d';g.fillRect(i,0,1,h)}
 })
 // Lantern paper: broad falloff toward the lid and foot, fine fibres at the surface.
 t.lightpaper=map(1536,1024,(g,w,h)=>{
  g.drawImage(t.fibre.image,0,0,w,h)
  let v=g.createLinearGradient(0,0,0,h)
  v.addColorStop(0,'#5d3510');v.addColorStop(.18,'#daaa78');v.addColorStop(.5,'#fff5cb')
  v.addColorStop(.85,'#f8dba6');v.addColorStop(1,'#7c4927')
  g.globalCompositeOperation='multiply';g.fillStyle=v;g.fillRect(0,0,w,h)
  for(let i=0;i<8;i++){
   let x=i*w/8;const f=g.createLinearGradient(x,0,x+w/8,0)
   f.addColorStop(0,'#ffffff00');f.addColorStop(.5,'#88451847');f.addColorStop(1,'#ffffff00')
   g.fillStyle=f;g.fillRect(x,0,w/8,h)
  }
 })
 t.silkFan=map(1024,1024,(g,w,h)=>{
  g.beginPath();g.arc(w/2,h/2,w*.499,0,2*Math.PI);g.clip()
  const img=t.fan.image
  g.drawImage(img,86,108,1127,1083,0,0,w,h)
 })
 // The puppets are two independent opaque cut-outs, lit through paper. White regions pass the light.
 const screen=map(1300,778,()=>{})
 let last=-1
 function play(step){
   const offset=Math.round(step*30)
   if(last===offset)return
   last=offset
   const g=screen.image.getContext('2d'),w=1300,h=778
   g.save();g.fillStyle='#f8e2ac';g.fillRect(0,0,w,h)
   g.globalCompositeOperation='multiply';g.drawImage(t.fibre.image,0,0,w,h)
   const f=g.createRadialGradient(630,362,16,650,392,791)
   f.addColorStop(0,'#fffff3');f.addColorStop(.49,'#f9d597');f.addColorStop(.84,'#c27d4e');f.addColorStop(1,'#5a270e')
   g.fillStyle=f;g.fillRect(0,0,w,h)
   g.lineWidth=5;g.strokeStyle='#73340f91'
   for(const [x,y,b] of [[280,305,209],[496,255,442],[892,290,987],[780,278,852]]){
     g.beginPath();g.moveTo(x+(x<600?offset:-offset*.39),y);g.lineTo(b,790);g.stroke()
   }
   g.filter='blur(.65px)'
   g.drawImage(t.atelier.image,0,0,627,625,36+offset,65,633,634)
   g.drawImage(t.atelier.image,627,0,627,625,641-offset*.39,81,614,617)
   g.restore();screen.needsUpdate=true
 }
 play(0)
 const garden=map(2200,850,(g,w,h)=>{
  g.filter='blur(2.7px) saturate(45%)';g.drawImage(t.garden.image,-15,-15,w+30,h+30)
  g.filter='none';let v=g.createLinearGradient(0,0,0,h)
  v.addColorStop(0,'#fde2b984');v.addColorStop(.31,'#f6b2795d');v.addColorStop(.55,'#648fa521');v.addColorStop(1,'#3449451a')
  g.fillStyle=v;g.fillRect(0,0,w,h)
 })
 const wall=map(1024,540,(g,w,h)=>{g.scale(.5,.5);w*=2;h*=2;
   g.drawImage(t.plaster.image,0,0,w,h)
   g.globalCompositeOperation='multiply'
   let light=g.createRadialGradient(w*.43,h*.48,25,w*.48,h*.5,936)
   light.addColorStop(0,'#ebc099');light.addColorStop(.44,'#9a7259');light.addColorStop(1,'#26242a')
   g.fillStyle=light;g.fillRect(0,0,w,h)
   g.save();g.translate(-130,160);g.transform(1,-.23,.32,1,0,0);g.filter='blur(17px)';g.fillStyle='#24191672'
   for(let i=0;i<12;i++)g.fillRect(198*i,0,57,1450)
   for(let j=0;j<5;j++)g.fillRect(-350,j*334,2640,40)
   g.restore()
   g.filter='blur(10px)'
   for(let i=0;i<40;i++){
    let x=520+r()*330,y=100+r()*740,k=3*r()
    g.save();g.translate(x,y);g.rotate(k);g.fillStyle='#16111248'
    g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(0,66,23,110);g.quadraticCurveTo(23,48,0,0);g.fill();g.restore()
   }
 })
 return {screen,play,garden,wall}
}
// Small water surface. Vertices carry the normal of a decaying wave packet and a ray test
// against the paper cylinder, so the slats move with the eye as the camera orbits.
export function waterSurface(){
 const geo=new T.RingGeometry(.015,59.65,128,54);geo.rotateX(-Math.PI/2)
 const pos=geo.attributes.position,normal=geo.attributes.normal,attr=new T.BufferAttribute(new Float32Array(pos.count*3),3)
 geo.setAttribute('color',attr)
 const mat=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.10,metalness:.46})
 let key=''
 function update(eye,bowl,lamp,power,age){
  const f=age<2.2?age:3,k=[eye.x,eye.y,eye.z,bowl.x,lamp.x,power,f].join('/')
  if(k===key)return;key=k
  for(let i=0;i<pos.count;i++){
   let x=pos.getX(i),z=pos.getZ(i),r=Math.hypot(x,z),s=r-34*f
   let amp=f<2.2?Math.exp(-.005*s*s-.9*f)*Math.min(1,f*9):0
   let slope=.27*Math.cos(s*.61)*amp
   let nx=-slope*x/r,nz=-slope*z/r,ny=1/Math.hypot(nx,nz,1)
   nx*=ny;nz*=ny;normal.setXYZ(i,nx,ny,nz)
   pos.setY(i,Math.sin(s*.61)*amp*.47)
   let xx=bowl.x+x,zz=bowl.z+z,vx=eye.x-xx,vy=eye.y-bowl.y-22,vz=eye.z-zz
   let dot=2*(vx*nx+vy*ny+vz*nz)
   const dx=dot*nx-vx,dy=dot*ny-vy,dz=dot*nz-vz,u=xx-lamp.x,v=zz-lamp.z
   let A=dx*dx+dz*dz,B=u*dx+v*dz,det=B*B-A*(u*u+v*v-54*54),reflection=0
   if(det>0&&B<0){
    const h=22+dy*(-B-Math.sqrt(det))/A-lamp.y
    if(h>26&&h<212)reflection=power*(.07+.20*Math.max(0,Math.cos((h-37)*.47))) * Math.min(1,Math.sqrt(det/A)*.05)
   }
   const rim=.23+.77*(1-Math.pow(r/60,2.3)),glint=amp*Math.max(0,Math.cos(s*.61))*.15
   // Ray hitting the rear lattice. The same spacing as the room geometry is used.
   const tw=(-477-zz)/dz,wx=xx+tw*dx,wy=22+tw*dy
   const glass=tw>0&&lamp.z<-95&&wy>37&&wy<380&&Math.abs(wx)<480
   const mullion=Math.min(Math.abs(wx-160*Math.round(wx/160))*.48,Math.abs(wx-53.3333*Math.round(wx/53.3333)))
   const sheen=glass?Math.max(0,Math.min(1,(mullion-1.5)/5))*Math.min(1,Math.abs(wy-250)/8)*(.035+.13*Math.pow(r/60,3)):0
   attr.setXYZ(i,.091*rim+reflection+glint+sheen*.62,.259*rim+.58*reflection+glint+sheen*.96,.235*rim+.2*reflection+glint+sheen*1.35)
  }
  pos.needsUpdate=normal.needsUpdate=attr.needsUpdate=true
 }
 return {geo,mat,update}
}
