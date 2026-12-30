export function scales(T,scene){
 const V=(...a)=>new T.Vector3(...a),pi=Math.PI
 const group=new T.Group();scene.add(group);group.name='尺度 · 视锥与力矩'
 function layer(name,color,alpha,n){
  const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(n*3),3)
  geo.setAttribute('position',pos)
  const material=new T.LineBasicMaterial({color,transparent:true,depthWrite:false,depthTest:false,opacity:alpha,toneMapped:false})
  const o=new T.LineSegments(geo,material);group.add(o);o.name=name;o.frustumCulled=false;o.renderOrder=21
  let i=0
  return {o,reset(){i=0},line(a,b){pos.setXYZ(i++,...a);pos.setXYZ(i++,...b)},arc(fn,count,dash=0){
   for(let j=0;j<count;j++)if(!dash||j%dash!==0)this.line(fn(j/count),fn((j+1)/count))
  },end(){if(i>n)throw Error('标尺超限');geo.setDrawRange(0,i);pos.needsUpdate=true}}
 }
 const lines=layer('幕面与眼点',0x72eaff,.95,520),rings=layer('人际边界',0x65e3ff,.74,3000)
 const glow=layer('角度刻度',0xffc66b,.98,960),shoulder=layer('肩轴轨迹',0x51fcd8,1,1600)
 const floor=layer('投影底线',0xe9ffee,.79,100),ripple=layer('涟漪',0x90f5ff,.46,1400)
 const layers=[lines,rings,glow,shoulder,floor,ripple]
 const cone=new T.BufferGeometry(),sides=new T.BufferAttribute(new Float32Array(36),3)
 cone.setAttribute('position',sides)
 const coneMesh=new T.Mesh(cone,new T.MeshBasicMaterial({color:0x55dbff,side:T.DoubleSide,transparent:true,
   opacity:.088,depthTest:false,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending}))
 coneMesh.material.forceSinglePass=true;coneMesh.renderOrder=18;coneMesh.frustumCulled=false;group.add(coneMesh)
 const corners=[[-2.2,.95,-4.68],[2.2,.95,-4.68],[2.2,3.05,-4.68],[-2.2,3.05,-4.68]]
 function update(v,k,rig,xray,drag){
  group.visible=xray||drag
  if(!group.visible)return
  for(const l of layers)l.reset()
  const z=k.viewDistance-4.68,y=k.eyeHeight,e=[0,y,z],p=[0,.02,z]
  coneMesh.visible=xray;lines.o.visible=xray;shoulder.o.visible=xray;glow.o.visible=xray
  for(let i=0;i<4;i++){
   const a=corners[i],b=corners[(i+1)%4]
   lines.line(a,b);lines.line(e,a)
   for(const [j,u]of [e,a,b].entries())sides.setXYZ(i*3+j,...u)
  }
  sides.needsUpdate=true
  lines.line(e,[0,y,-4.68]);lines.line(e,[0,2,-4.68]);lines.line(e,[0,3.05,-4.68])
  floor.line(e,p);floor.line(p,[0,.02,-4.68])
  for(const s of [-1,1]){
   floor.line(p,[s*2.2,.02,-4.68]);floor.line([s*2.2,.02,-4.68],[s*2.2,3.05,-4.68])
  }
  const theta=Math.atan(2.2/k.viewDistance)
  glow.arc(t=>[2*Math.sin((2*t-1)*theta),.026,z-2*Math.cos((2*t-1)*theta)],72)
  for(const [angle,r]of [[v.top,1.9],[v.center,2.57]]){
   const b=angle*pi/180
   glow.arc(t=>[0,y+r*Math.sin(t*b),z-r*Math.cos(t*b)],48)
  }
  for(const [j,r] of [.45,1.2,3.6,4.55].entries()){
   const f=radius=>t=>[radius*Math.sin(2*pi*t),.02,z+radius*Math.cos(2*pi*t)]
   rings.arc(f(r),232,j===3?2:0)
   ripple.arc(f(r+.24*(v.tick%150)/150),160)
   for(let t=0;t<1;t+=1/72)rings.line(f(r)(t),f(r+.055)(t))
  }
  const loc=rig.point(rig.shoulder)
  const fn=(r,a)=>[loc.x+.05,loc.y-r*Math.cos(a),loc.z-r*Math.sin(a)]
  const a=k.armElevation*pi/180
  shoulder.o.material.color.setHex({green:0x44ffd7,red:0xff5742,amber:0xffbe5c}[v.risk])
  shoulder.arc(t=>fn(.72,t*pi*2/3),90,2)
  for(const r of [.63,.64,.65])shoulder.arc(t=>fn(r,t*a),80)
  for(let i=0;i<=24;i++)shoulder.line(fn(.69,i*pi/36),fn(i%3?.73:.8,i*pi/36))
  shoulder.line(loc.toArray(),fn(.88,0));shoulder.line(loc.toArray(),fn(.88,a))
  for(const l of layers)l.end()
 }
 return {update}
}
