import {random} from './kit.js'
export function airflow(K,scene,lamps){
 const {T,V,painted,group,mesh,bar,tube}=K
 const g=group(scene,'窗光 · 气流粒子'),shaft=group(g,'斜入天光'),amber=group(g,'提灯光晕'),debug=group(g,'通风线路')
 const p=painted(128,128),ctx=p.ctx,r=random(1855)
 const gradient=ctx.createRadialGradient(64,64,1,64,64,64)
 for(const [a,c] of [[0,'#fff'],[.16,'#fff8'],[.53,'#ffeedb30'],[1,'#fff0']])gradient.addColorStop(a,c)
 ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128)
 const flare=new T.SpriteMaterial({map:p.map,blending:T.AdditiveBlending,color:0xff9838,depthWrite:false,toneMapped:false,transparent:true})
 for(const l of lamps){
  const s=new T.Sprite(flare)
  s.position.copy(l.position);s.position.z+=.045;s.scale.setScalar(1.28);amber.add(s)
 }
 const haze=new T.MeshBasicMaterial({map:p.map,transparent:true,opacity:.4,color:0x7e693e,depthWrite:false})
 const soot=[],cloud=new T.InstancedMesh(new T.PlaneGeometry(),haze,54),particle=new T.Object3D()
 cloud.frustumCulled=false;cloud.name="暗沟 · 悬浮微尘";g.add(cloud)
 const arrow=new T.MeshBasicMaterial({color:0x8fe2fa,toneMapped:false,depthTest:false,depthWrite:false,transparent:true,opacity:.86})
 const orange=arrow.clone();orange.color.setHex(0xff775a)
 const beam=painted(128,256),c=beam.ctx
 for(let x=0;x<128;x++){
  let t=1-Math.pow((x-64)/65,2)
  const w=c.createLinearGradient(0,0,0,256)
  w.addColorStop(0,'rgba(208,236,255,'+t*(.52+r()*.48)+')');w.addColorStop(1,'rgba(224,243,255,0)')
  c.fillStyle=w;c.fillRect(x,0,1,256)
 }
 const m=new T.MeshBasicMaterial({map:beam.map,blending:T.AdditiveBlending,side:T.DoubleSide,depthWrite:false,transparent:true,toneMapped:false})
 m.forceSinglePass=true
 for(let j=0;j<4;j++){
  const x=-4.59+j*3.06
  for(let t=0;t<4;t++){
   const z=-4.865+t*.045,h=t*.13
   const geo=new T.PlaneGeometry(1,1),a=geo.attributes.position
   a.setXYZ(0,x-.86,2.91+h,z);a.setXYZ(1,x+.88,2.91+h,z)
   a.setXYZ(2,x-1.82,.073,z+6.52);a.setXYZ(3,x+.44,.073,z+6.52)
   mesh(shaft,geo,m)
  }
  for(let n=0;n<3;n++){
   const u=x-.48+n*.48
   tube(debug,arrow,[[u,2.5,-5.78],[u,2.47,-4.55],[u-.08,2,-2.4],[u-.14,1.7,.42],[u+.27,1.82,2.37]],.013,34,5)
   const d=mesh(debug,new T.ConeGeometry(.076,.30,8),arrow,u+.27,1.82,2.37);d.rotation.x=Math.PI/2
  }
 }
 K.bake(shaft)
 for(let i=0;i<6;i++){
  const x=-5+2*i
  for(let j=0;j<9;j++){
   const size=.69+.42*r()
   soot.push({x:x+(r()-.5)*1.13,size,t:r()})
  }
  tube(debug,orange,[[x,-1,-4.2],[x,-1,3.8],[x,-1,5.68]],.022,10,6)
  mesh(debug,new T.ConeGeometry(.09,.39,8),orange,x,-1,5.7).rotation.x=Math.PI/2
 }
 K.bake(debug)
 const pts=new T.BufferGeometry(),n=1260,pos=new T.BufferAttribute(new Float32Array(n*3),3)
 const record=Array.from({length:n},(_,i)=>[i%4,r(),r(),r()])
 pts.setAttribute('position',pos)
 const mote=new T.PointsMaterial({size:.026,color:0xe5fbff,transparent:true,opacity:.76,depthWrite:false,blending:T.AdditiveBlending})
 const air=new T.Points(pts,mote);air.frustumCulled=false;g.add(air)
 function update(v,mode,eye){
  const xray=mode==='xray',time=v.tick/120
  debug.visible=xray;amber.visible=!xray;shaft.visible=!xray
  m.opacity=.021+.078*v.air
  haze.opacity=.275*(1-v.air)
  flare.opacity=.61+.07*Math.sin(time*10)
  cloud.visible=!xray&&v.air<.995
  particle.quaternion.copy(eye.quaternion)
  for(const [i,e] of soot.entries()){
   const age=(e.t+time*.22)%1
   particle.scale.setScalar(e.size);particle.position.set(e.x+Math.sin(time*1.4+e.t*4)*.11,-.83+age*.40,5.07+.25*age)
   particle.updateMatrix();cloud.setMatrixAt(i,particle.matrix)
  }
  cloud.instanceMatrix.needsUpdate=true
  mote.opacity=xray?.82:v.air*.73;air.visible=mote.opacity>0
  for(let i=0;i<n;i++){
   const [j,t,b,d]=record[i],f=(t+time*(.125+b*.11))%1
   pos.setXYZ(i,-4.59+j*3.06+(b-.5)*1.63+.22*Math.sin(t+f*8),2.45-.56*f+(d-.5)*1.28+.15*Math.cos(t*2+f*9),-4.95+f*8.9)
  }
  pos.needsUpdate=true
 }
 return {update}
}
