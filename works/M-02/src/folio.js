import {W,D,BX,BZ,pageXYZ} from './motion.js'
import {random} from './kit.js'
function fibres(K){
 const {map,ctx:c}=K.painted(1024,1024),r=random(419)
 c.fillStyle='#999';c.fillRect(0,0,1024,1024)
 for(let i=0;i<41000;i++){
  const x=r()*1024,y=r()*1024,a=r()*6.28,s=2+Math.pow(r(),3)*49
  c.beginPath();c.moveTo(x,y)
  c.quadraticCurveTo(x+Math.cos(a)*s*.48+2,y+Math.sin(a)*s*.52-1,x+Math.cos(a)*s,y+Math.sin(a)*s)
  c.lineWidth=.2+1.65*r();c.strokeStyle=r()>.6?'#fff7':'#26160e52';c.stroke()
 }
 c.save();c.translate(517,535);c.strokeStyle='#fffa';c.lineWidth=2
 for(let i=0;i<12;i++){
  c.rotate(Math.PI/6);c.beginPath();c.ellipse(0,85,35,95,0,0,Math.PI*2);c.stroke()
 }
 c.restore()
 map.colorSpace=K.T.NoColorSpace;return map
}
function sheet(T,page){
 const w=127,h=109,g=new T.PlaneGeometry(W,D,w,h),a=g.attributes.position
 for(let j=0;j<=h;j++)for(let i=0;i<=w;i++)a.setXYZ(j*(w+1)+i,...pageXYZ(page,i/w,j/h))
 g.computeVertexNormals()
 return g
}
function paper(K,N,map,thread,un){
 const {T}=K
 const fields={paperSpot:un.spot,paperPower:un.power,paperLight:un.light,paperFibres:un.grain}
 let m
 if(N){
  m=new T.MeshStandardNodeMaterial()
  const {positionWorld:p,texture,uv,smoothstep,float,vec3}=N
  const focus=float(1).sub(smoothstep(.28,1.03,p.xz.distance(fields.paperSpot.xz)))
  const f=texture(thread,uv()).r,a=texture(map,uv()).rgb
  const glow=fields.paperLight.mul(fields.paperPower).mul(f.mul(.29).add(.12).add(focus.mul(f.mul(.92).add(.17))))
  m.emissiveNode=a.mul(glow).mul(vec3(.94,.98,1.12))
 }else{
  m=new T.MeshStandardMaterial()
  m.onBeforeCompile=s=>{
   Object.assign(s.uniforms,fields)
   s.vertexShader='varying vec3 pWorld;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\npWorld=(modelMatrix*vec4(transformed,1.)).xyz;')
   s.fragmentShader='varying vec3 pWorld;uniform vec3 paperSpot;uniform float paperPower,paperLight;uniform sampler2D paperFibres;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    float f=texture2D(paperFibres,vMapUv).r;
    float spot=1.-smoothstep(.28,1.03,distance(pWorld.xz,paperSpot.xz));
    totalEmissiveRadiance+=texture2D(map,vMapUv).rgb*paperLight*paperPower*vec3(.94,.98,1.12)*(.12+.29*f+spot*(.92*f+.17));`)
  }
 }
 m.color.setRGB(.67,.64,.60);m.map=map;m.name='folio';m.roughness=.92
 return m
}
export async function book(K,N,root){
 const {T,group,slab,bar,mesh,mat,tube,bake,pale,dark,gold,ink}=K
 const g=group(root,'卷四　大木作制度一 · 材'),edges=group(g,'绢面书衣与层叠书口')
 const maps={},targets={},grain=fibres(K),u=v=>N?N.uniform(v):{value:v}
 const un={spot:u(new T.Vector3()),power:u(.9),light:u(.93),grain:{value:grain}}
 const load=new T.TextureLoader()
 await Promise.all(['left','right'].map(async which=>{
  const map=await load.loadAsync('./assets/folio-'+which+'.webp')
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;maps[which]=map
  const m=paper(K,N,map,grain,un)
  const o=mesh(g,sheet(T,which),m)
  o.name=which==='left'?'左叶':'右叶';o.userData.surface=which;targets[which]=o
 }))
 const silk=mat('经折绫',0x294340,.04,.67),thread=mat('蚕丝',0xf3d6a3,.1,.45)
 const papers=[0xb79868,0xd6bb92,0xe2d1ac,0xead3a8].map(c=>mat('书口',c))
 const r=random(4981)
 slab(edges,silk,BX,.052,BZ,5.90,.097,5.638,.061)
 for(const side of [-1,1]){
  const x=BX+side*1.404
  slab(edges,papers[0],x,.144,BZ,2.782,.112,D+.015)
  for(let i=0;i<16;i++){
   const which=side<0?'left':'right',gx=side<0?0:1
   const pts=[],uv=[],indices=[]
   for(const [edge,ct] of [[0,35],[1,44],[2,35]]){
    let p=pts.length/3
    for(let b=0;b<=ct;b++){
     const k=b/ct
     const [x,y,z]=pageXYZ(which,edge===1?gx:edge===0?k:1-k,edge===1?k:edge===0?1:0)
     const d=.099+(y-.099)*(i+1)/16,off=r()*.009+.002
     const X=x+(edge===1?side*off:0),Z=z+(edge===0?-off:edge===2?off:0)
     pts.push(X,d-.019,Z,X,d,Z,X-(edge===1?side*.12:0),d-.004,Z+(edge===0?.11:edge===2?-.11:0))
     uv.push(k,0,k,.5,k,1)
     if(b){const a=p+b*3
      for(let h=a;h<a+2;h++)indices.push(h-3,h,h-2,h-2,h,h+1)
     }
    }
   }
   const geom=new T.BufferGeometry()
   geom.setAttribute('position',new T.Float32BufferAttribute(pts,3));geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   geom.setIndex(indices);geom.computeVertexNormals()
   const m=papers[i%4];m.side=T.DoubleSide;mesh(edges,geom,m)
  }
  for(const sign of [-1,1]){
   const z=BZ+sign*2.757
   bar(edges,gold,[BX+side*2.55,.096,z],[BX+side*2.895,.096,z],.016)
   bar(edges,gold,[BX+side*2.895,.096,z],[BX+side*2.895,.096,z-sign*.24],.016)
  }
 }
 for(let i=0;i<=5;i++){
  const z=BZ-2.45+.98*i
  tube(edges,thread,[[BX-.077,.29,z],[BX,.251,z-.02],[BX+.077,.29,z]],.012,16)
  if(i<5)bar(edges,thread,[BX,.242,z],[BX,.242,z+.98],.009)
 }
 const ribbon=mat('笺带',0x862119,.08,.5)
 slab(edges,ribbon,BX+.15,.12,2.77,.153,.017,.50,.01)
 const stone=mat('青石',0x425854,.14,.34)
 for(const side of [-1,1]){
  const x=BX+side*2.766,z=side===1?1.39:-1.56
  slab(edges,stone,x,.416,z,.208,.139,1.71,.074)
  for(const b of [-1,1])slab(edges,pale,x,.417,z+b*.642,.22,.146,.033,.012)
  slab(edges,dark,x,.489,z,.089,.01,.371,.016)
  for(let i=-2;i<=2;i++)bar(edges,pale,[x-.027,.498,z+i*.066],[x+.027,.498,z+i*.066],.009)
 }
 bake(edges)
 const shade=K.shade(g,BX,BZ,.007,8.3,8,.69)
 function update(p,k,mode){
  un.spot.value.set(...p);un.power.value=k.fiberTranslucency;un.light.value=k.backlightLux/690
  shade.visible=mode==='game'||mode==='scene'
 }
 return {maps,targets,grain,update}
}
