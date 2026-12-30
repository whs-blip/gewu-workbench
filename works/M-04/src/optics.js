// 透过屋面净口的平行光体。将等距光片合为一批，密度与动态浮尘按同一时钟更新。
export function optics(T,scene){
 const g=new T.Group();g.name='高侧采光 · 5200 K';scene.add(g)
 const glow=(name,color,map)=>{
  const m=new T.MeshBasicMaterial({name,color,map,depthWrite:false,transparent:true,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false})
  m.forceSinglePass=true;return m
 }
 function map(painter,w=512,h=512){
  const c=document.createElement('canvas');c.width=w;c.height=h;painter(c.getContext('2d'),w,h)
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t
 }
 let seed=2107
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const cloud=map((ctx,w,h)=>{
  const grad=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2)
  grad.addColorStop(0,'#fff');grad.addColorStop(.46,'#ffffffbc');grad.addColorStop(.78,'#ffffff35');grad.addColorStop(1,'#ffffff00')
  ctx.fillStyle=grad;ctx.fillRect(0,0,w,h)
 })
 function flat(name,x,y,z,w,h,m,parent=g){
  const o=new T.Mesh(new T.PlaneGeometry(w,h),m)
  o.name=name;o.rotation.x=-Math.PI/2;o.position.set(x,y,z);parent.add(o);return o
 }
 const shadow=new T.MeshBasicMaterial({transparent:true,map:cloud,color:0x020305,depthWrite:false,opacity:.99})
 const under=flat('悬空软影',.41,-1.69,.08,20,16,shadow,scene)
 const feet=flat('接触影',0,.011,0,1.27,.84,shadow)
 for(const x of [-3.8,3.8]){
  const m=shadow.clone();m.opacity=.63
  flat('长凳接触影',x+.04,.009,1.02,1.35,5.15,m)
 }
 const shaft=map((ctx,w,h)=>{
  for(let i=0;i<w;i++){
   const a=Math.min(1,i/11,(w-i)/11)*(.76+.24*rand())
   const grad=ctx.createLinearGradient(0,0,0,h)
   grad.addColorStop(0,'rgba(255,251,234,'+a+')');grad.addColorStop(.53,'rgba(236,244,255,'+.42*a+')');grad.addColorStop(1,'rgba(241,243,251,'+.23*a+')')
   ctx.fillStyle=grad;ctx.fillRect(i,0,1,h)
  }
 },512,64)
 const beam=glow('狭缝光束',0xdfeaff,shaft)
 const xyz=[],uv=[],idx=[]
 function span(u1,u2,l1,l2,b1,b2){
  const n=xyz.length/3
  xyz.push(...u1,...u2,...l1,...l2);uv.push(0,1,1,1,0,0,1,0)
  idx.push(n,n+1,n+2,n+2,n+1,n+3)
 }
 // 光体的纵向截面和横向截面。共同的落点由透光口及同一方向向量确定。
 for(let i=0;i<14;i++){
  const x=-3.88+.755*i/13
  span([x,4.51,-4.18],[x,4.51,3.88],[x+2.05,.01,-4.03],[x+2.05,.01,4.03])
 }
 for(let i=0;i<32;i++){
  const z=-4.18+8.06*i/31
  span([-3.91,4.51,z],[-3.09,4.51,z],[-1.86,.01,z+.15],[-1.04,.01,z+.15])
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx)
 const blades=new T.Mesh(geo,beam);blades.name='光幕剖切片';g.add(blades)
 const slit=map((c,w,h)=>{
  const a=c.createLinearGradient(0,0,w,0)
  for(const [i,b]of [[0,0],[.064,.05],[.085,.98],[.16,1],[.83,1],[.92,.97],[.94,.06],[1,0]])a.addColorStop(i,'rgba(255,249,233,'+b+')')
  c.fillStyle=a;c.fillRect(0,0,w,h)
 },256,16)
 const floor=glow('落光切边',0xffefd0,slit)
 flat('落光',-1.45,.009,0,.99,8.06,floor)
 const spill=glow('地面反照',0xfff6e1,cloud)
 flat('半影',-1.44,.007,-.13,3.21,10.5,spill)
 const source=glow('采光井',0xfffffa,slit)
 flat('采光口',-3.5,4.714,-.15,1.05,8.06,source)
 const dust=new T.BufferGeometry(),count=1090,p=new T.BufferAttribute(new Float32Array(count*3),3)
 dust.setAttribute('position',p);dust.setAttribute('uv',new T.BufferAttribute(new Float32Array(count*2).fill(.5),2))
 const pattern=Array.from({length:count},()=>[rand(),rand(),rand(),rand()])
 const dots=new T.PointsMaterial({size:.012,color:0xfff6de,transparent:true,opacity:.5,depthWrite:false,blending:T.AdditiveBlending})
 const points=new T.Points(dust,dots);points.name='空气散射微粒';points.frustumCulled=false;g.add(points)
 const top=new T.DirectionalLight(0xfff6ec,1)
 top.position.set(-7,15,1);top.castShadow=true;top.shadow.mapSize.set(1536,1536)
 Object.assign(top.shadow.camera,{left:-9,right:9,top:8,bottom:-8,near:.1,far:34})
 top.shadow.camera.updateProjectionMatrix();top.shadow.bias=-.0003;top.shadow.normalBias=.006
 const rim=new T.DirectionalLight(0xc9dbff,.50);rim.position.set(5.4,10,-7)
 const bounce=new T.DirectionalLight(0xe6eeff,.33);bounce.position.set(1.75,3.5,6.2)
 const hemi=new T.HemisphereLight(0xe1e8f9,0xc1a07f,.32)
 const strip=new T.PointLight(0xfff9ef,9,7,1.9);strip.position.set(-3.36,3.7,-1.45)
 const tracks=[-1.65,3.3].map(x=>{
  const o=new T.SpotLight(0xffedd7,3.1,6,.54,.67,1.2)
  o.position.set(x,4.052,-3.38);o.target.position.set(x*.96,1.7,-4.96);scene.add(o.target)
  return o
 })
 const lamps=[top,rim,bounce,hemi,strip,...tracks]
 scene.add(...lamps)
 return (v,k,mode)=>{
  const xray=mode==='xray',intensity=v.light*k.slitDaylight
  for(const o of lamps)o.visible=!xray
  under.visible=!xray;g.visible=!xray
  feet.position.z=k.viewDistance-4.59
  beam.opacity=.031*intensity;floor.opacity=.48*intensity;spill.opacity=.124*intensity
  source.opacity=.85*intensity;top.intensity=.47*intensity;strip.intensity=1.22*intensity
  dots.opacity=.265*intensity
  if(xray)return
  for(let i=0;i<count;i++){
   const [u,w,l,r]=pattern[i],phase=v.phase/5760
   const h=(l+phase*(1+Math.floor(r*3)))%1
   p.setXYZ(i,-3.89+u*.77+2.05*h+.035*Math.sin((h+w)*6.283),4.4*(1-h)+.05,-4.02+w*7.73+.15*h)
  }
  p.needsUpdate=true
 }
}
