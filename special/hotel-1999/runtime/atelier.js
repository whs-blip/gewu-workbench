import * as T from './three.js'
const PI=Math.PI,V=T.Vector3
export const gold=0xe0ac56,wood=0x723821,ebony=0x30191a,iron=0x25272a,linen=0xfce4b6
let seed=32
export const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
export function kit(p){
 seed=4975
 const scene=new T.Scene(),batches=new Map(),sources=[],pick=[],hidden=[],outs=[],glows=[]
 const group=(parent=scene,x=0,y=0,z=0,ry=0)=>{const g=new T.Group();parent.add(g);g.position.set(x,y,z);g.rotation.y=ry;return g}
 function light(g,x,y,z,color,power=1,range=3){
   g.updateWorldMatrix(true,false)
   sources.push([new V(x,y,z).applyMatrix4(g.matrixWorld),rgb(color),power,range])
 }
 const rgb=c=>[(c>>16&255)/255,(c>>8&255)/255,(c&255)/255]
 function put(g,geo,x,y,z,c,rx=0,ry=0,rz=0){
   geo.rotateX(rx);geo.rotateY(ry);geo.rotateZ(rz);geo.translate(x,y,z)
   if(!batches.has(g))batches.set(g,[])
   batches.get(g).push([geo,c]);return geo
 }
 const box=(g,x,y,z,w,h,d,c,r=0,rx=0,ry=0,rz=0)=>{
    let sz=v=>Math.max(1,Math.ceil(v/.32))
    return put(g,r?new T.RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d,sz(w),sz(h),sz(d)),x,y,z,c,rx,ry,rz)
 }
 const rod=(g,a,b,r,c,r2=r,n=8)=>{
  let x=new V(...a),y=new V(...b),v=y.clone().sub(x),m=x.lerp(y,.5),geo=new T.CylinderGeometry(r2,r,v.length(),n)
  geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),v.normalize()))
  return put(g,geo,m.x,m.y,m.z,c)
 }
 const sphere=(g,x,y,z,a,b,d,c,n=12)=>put(g,new T.SphereGeometry(1,n,Math.max(5,n/2)).scale(a,b,d),x,y,z,c)
 const ring=(g,x,y,z,r,t,c,rx=0,ry=0,arc=PI*2,rz=0)=>put(g,new T.TorusGeometry(r,t,5,Math.ceil(arc*5),arc),x,y,z,c,rx,ry,rz)
 const tube=(g,points,r,c,n=16)=>put(g,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(a=>new V(...a))),n,r,5,false),0,0,0,c)
 function flush(){
 scene.updateMatrixWorld(true)
 for(let [group,objects] of batches){
   let parts=[],mat=group.matrixWorld,pnt=new V(),nm=new V(),rot=new T.Matrix3().getNormalMatrix(mat)
   const near=sources.filter(([v])=>Math.abs(v.y-mat.elements[13])<5.6)
   for(let [geo,c] of objects){
     const [color,emit=0,spec=0]=Array.isArray(c)?c:[c,0,c===gold?.69:c===iron?.45:.1],base=rgb(color)
     let {position:a,normal:n,uv:q}=geo.attributes,al=new Float32Array(a.count*3),f=new Float32Array(a.count)
     for(let i=0;i<a.count;i++){
       pnt.fromBufferAttribute(a,i).applyMatrix4(mat);nm.fromBufferAttribute(n,i).applyMatrix3(rot)
       const {x,y,z}=pnt,ax=Math.abs(nm.x),ay=Math.abs(nm.y),az=Math.abs(nm.z)
       q.setXY(i,(ax>az?z:x)*.55,(ay>.61?(ax>az?x:z):y)*.55)
       let R=.195,G=.252,B=.338
       if(emit<1)for(const [v,col,power,r] of near){
        const X=v.x-x,U=v.y-y,Z=v.z-z,s=X*X+U*U+Z*Z
        if(s>r*r||Math.abs(U)>3.52)continue
        let k=.84*power*(.14+.86*Math.max(0,(X*nm.x+U*nm.y+Z*nm.z)/Math.sqrt(.001+s)))*(1-Math.sqrt(s)/r)**1.24/(.54+.27*s)
        R+=k*col[0];G+=k*col[1];B+=k*col[2]
       }
       let ao=.64+.36*Math.min(1,Math.abs(y-4.4*Math.round(y/4.4))/.45+.66*ay)
       let bright=(v)=>emit+ao*Math.min(1.38,v*.86)*Math.max(0,1-emit)
       al[i*3]=bright(R)*base[0];al[i*3+1]=bright(G)*base[1];al[i*3+2]=bright(B)*base[2];f[i]=spec
     }
     geo.setAttribute('tint',new T.BufferAttribute(al,3));geo.setAttribute('spec',new T.BufferAttribute(f,1))
     if(!geo.index)geo.setIndex(Array.from({length:a.count},(_,i)=>i))
     parts.push(geo)
   }
   const merged=T.mergeGeometries(parts,false),obj=new T.Mesh(merged,p.oil)
   group.add(obj);for(const g of parts)g.dispose()
 }
 batches.clear()
 }
 function map(w,h,paint){
    let c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h)
    let m=new T.CanvasTexture(c);m.colorSpace=T.SRGBColorSpace;m.anisotropy=4;return m
 }
 function panel(g,x,y,z,w,h,img,ry=0,rx=0,alpha=1,transparent=false){
   let m=new T.MeshBasicMaterial({map:img,side:T.DoubleSide,transparent:transparent||alpha<1,opacity:alpha,depthWrite:!(transparent||alpha<1)})
   let plane=new T.Mesh(new T.PlaneGeometry(w,h),m)
   plane.position.set(x,y,z);plane.rotation.set(rx,ry,0,'YXZ');g.add(plane);return plane
 }
 function text(g,x,y,z,w,h,str,bg='#291714',fg='#ffdb91',ry=0,face='Georgia',outline=true){
   let img=map(768,Math.max(96,Math.round(768*h/w)),(a,X,Y)=>{
      a.fillStyle=bg;a.fillRect(0,0,X,Y);a.fillStyle=a.strokeStyle=fg
      if(outline){a.lineWidth=4;a.strokeRect(7,7,X-14,Y-14);a.lineWidth=1;a.strokeRect(15,15,X-30,Y-30)}
      a.font='bold '+(Y*.59)+'px '+face;a.textAlign='center';a.textBaseline='middle';a.fillText(str,X/2,Y*.54,X*.89)
   });return panel(g,x,y,z,w,h,img,ry)
 }
 function target(g,id,x,y,z,w,h,d){
   let o=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({visible:false}));o.position.set(x,y,z);g.add(o);pick.push(o);o.name=id
 }
 const fade=map(128,128,a=>{
   let r=a.createRadialGradient(64,64,0,64,64,64)
   for(let [i,o] of [[0,1],[.18,.62],[.46,.2],[.74,.048],[1,0]])r.addColorStop(i,'rgba(255,255,255,'+o+')')
   a.fillStyle=r;a.fillRect(0,0,128,128)
 })
 function glow(g,x,y,z,r,c=0xff9942,p=.48){
   let m=new T.SpriteMaterial({map:fade,color:c,blending:T.AdditiveBlending,opacity:p,transparent:true,depthWrite:false})
   let o=new T.Sprite(m);g.add(o);o.position.set(x,y,z);o.scale.set(r,r,1);glows.push(o);return o
 }
 function shadow(g,x,y,z,w,h,p=.86){
   const o=panel(g,x,y+.006,z,w,h,fade,0,-PI/2,p,true);o.material.color.setHex(0x090308);return o
 }
 function lamp(g,x,y,z,s=1,c=0xffb657){
   let a=group(g,x,y,z);a.scale.setScalar(s)
   rod(a,[0,0,0],[0,.045,0],.147,gold,.115,24);rod(a,[0,.04,0],[0,.52,0],.021,gold)
   sphere(a,0,.19,0,.065,.12,.065,wood)
   for(let H of [.087,.27,.37,.43,.62])sphere(a,0,H,0,.043,.029,.043,gold)
   rod(a,[0,.4,0],[0,.645,0],.248,[c,1.06],.136,24)
   for(let k=0;k<24;k++){let u=Math.cos(k*PI/12),v=Math.sin(k*PI/12);rod(a,[.249*u,.402,.249*v],[.137*u,.645,.137*v],.004,[0xffe28b,.87])}
   for(let [H,R] of [[.4,.25],[.645,.136]])ring(a,0,H,0,R,.012,gold,PI/2)
   sphere(a,0,.38,0,.079,.065,.079,[0xffffb7,1.3])
   glow(a,0,.46,.16,1.64,c,.54);light(a,0,.38,0,0xffaa52,1.65,3.6*s)
   shadow(a,0,0,0,.64,.64)
 }
 function plant(g,x,y,z,s=1,flowers=false){
  let a=group(g,x,y,z);a.scale.setScalar(s)
  shadow(a,0,0,0,1.27,1.16);rod(a,[0,0,0],[0,.53,0],.182,0x984833,.271,18);ring(a,0,.52,0,.268,.032,gold,PI/2)
  for(let k=0;k<25;k++){
   let b=rand()*6.28,u=Math.cos(b),v=Math.sin(b),r=.28+rand()*.39,h=.7+rand()*.8
   tube(a,[[0,.51,0],[r*u*.53,h,r*v*.53],[r*u,h-.16,r*v]],.009,0x78904c,6)
   let o=sphere(a,0,0,0,.065,.31,.019,[0x668545,0x2e7556,0x839e56][k%3],8)
   o.rotateZ(-.6);o.rotateY(-b);o.translate(r*u*.82,h-.03,r*v*.82)
   if(flowers)for(let j=0;j<5;j++)sphere(a,r*u+.054*Math.cos(j*1.26),h+.042*Math.sin(j*1.26),r*v,.048,.049,.033,[k%3===0?0xffb124:0xd52d29,.41],8)
  }
 }
 return {scene,group,box,rod,ring,sphere,tube,light,glow,shadow,map,panel,text,target,lamp,plant,flush,hidden,outs,pick,glows,put}
}
