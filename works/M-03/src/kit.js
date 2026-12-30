import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
export function random(seed){
 return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
export function kit(T){
 const V=(...a)=>new T.Vector3(...a)
 function group(parent,name,x=0,y=0,z=0){
  const g=new T.Group();g.name=name;g.position.set(x,y,z);parent.add(g);return g
 }
 function mat(name,color,metalness=0,roughness=.66,more={}){
  return new T.MeshStandardMaterial({name,color,metalness,roughness,...more})
 }
 const gold=mat('brass',0xc79549,.86,.26),pale=mat('gold',0xf8cd7c,.78,.25),dark=mat('bronze',0x62462e,.78,.34)
 const black=mat('bakelite',0x231e1c,.16,.26),ink=mat('cloth',0x263433,.04,.64)
 const glass=mat('glass',0xbcedee,.37,.16,{transparent:true,opacity:.165,depthWrite:false,side:T.DoubleSide})
 glass.forceSinglePass=true
 const rim=mat('glass cut',0x9ec8c9,.55,.16,{emissive:0x60918d,emissiveIntensity:.52})
 function mesh(g,geo,m,x=0,y=0,z=0){
  const o=new T.Mesh(geo,m);o.name=m.name;o.receiveShadow=!m.transparent;o.position.set(x,y,z);g.add(o);return o
 }
 function slab(g,m,x,y,z,w,h,d,r=.025){
  r=Math.min(w*.45,d*.45,r)
  const a=w*.5,b=d*.5,s=new T.Shape()
  s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r);s.lineTo(a,b-r)
  s.quadraticCurveTo(a,b,a-r,b);s.lineTo(-a+r,b);s.quadraticCurveTo(-a,b,-a,b-r);s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b)
  const bevel=Math.min(.009,r*.34,h*.28)
  const geo=new T.ExtrudeGeometry(s,{depth:h-2*bevel,bevelEnabled:true,bevelSegments:2,curveSegments:4,bevelSize:bevel,bevelThickness:bevel})
  geo.translate(0,0,-h*.5+bevel);geo.rotateX(-Math.PI/2)
  return mesh(g,geo,m,x,y,z)
 }
 function disk(g,m,x,y,z,r,h,n=48){
  return mesh(g,new T.CylinderGeometry(r,r,h,n),m,x,y,z)
 }
 function ring(g,m,x,y,z,r,t,n=96){
  const o=mesh(g,new T.TorusGeometry(r,t,8,n),m,x,y,z);o.rotation.x=-Math.PI/2;return o
 }
 function tube(g,m,pts,t,n=22,s=7){
  const geo=new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>V(...a))),n,t,s)
  return mesh(g,geo,m)
 }
 function bar(g,m,a,b,r,n=12){
  const A=V(...a),B=V(...b)
  const o=disk(g,m,...A.clone().lerp(B,.5).toArray(),r,A.distanceTo(B),n)
  o.quaternion.setFromUnitVectors(V(0,1,0),B.sub(A).normalize());return o
 }
 function bake(g,shadow=false){
  const bands=new Map()
  for(const obj of [...g.children]){
   if(!obj.isMesh||obj.userData.unique)continue
   obj.updateMatrix()
   const orig=obj.geometry,geom=orig.index?orig.toNonIndexed():orig
   geom.applyMatrix4(obj.matrix)
   if(!bands.has(obj.material))bands.set(obj.material,[])
   bands.get(obj.material).push(geom);g.remove(obj);if(orig!==geom)orig.dispose()
  }
  for(const [m,arr]of bands){
   const o=mesh(g,mergeGeometries(arr),m);o.castShadow=shadow&&!m.transparent
   arr.forEach(v=>v.dispose())
  }
  return g
 }
 function painted(w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h
  const t=new T.CanvasTexture(c);t.anisotropy=4;t.colorSpace=T.SRGBColorSpace
  return {ctx:c.getContext('2d'),map:t}
 }
 function face(g,map,w,d,y,name){
  const o=mesh(g,new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({name,map,toneMapped:false}),0,y,0)
  o.rotation.x=-Math.PI/2;o.userData.unique=true;return o
 }
 function shade(g,x,z,y,w,h,opacity){
  const {ctx:c,map}=painted(256,256)
  const gradient=c.createRadialGradient(128,128,0,128,128,128)
  gradient.addColorStop(0,'#120904');gradient.addColorStop(.55,'#150a0490');gradient.addColorStop(1,'#10060300')
  c.fillStyle=gradient;c.fillRect(0,0,256,256)
  const o=face(g,map,w,h,y,'接触影');o.position.set(x,y,z);o.material.transparent=true;o.material.depthWrite=false;o.material.opacity=opacity
  return o
 }
 return {T,V,mat,mesh,group,slab,bar,disk,ring,tube,bake,painted,face,shade,gold,pale,dark,black,ink,glass,rim}
}
