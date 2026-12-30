import * as T from './three.js'
import {material} from './light.js'
import {companions} from './companions.js'
import {paths} from './paths.js'

const {sin,cos,PI,abs,max,min,sqrt}=Math, tau=2*PI
export const clamp=(x,a,b)=>max(a,min(b,x))
export function rng(seed){
  return (lo=0,hi=1)=>lo+(hi-lo)*((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}

class Batch {
  p=[]; n=[]; uv=[]; i=[]
  add(x,y,z,u,v,a=0,b=0,c=0) {
    this.p.push(x,y,z); this.uv.push(u,v); this.n.push(a,b,c)
  }
  quad(i,j=i+2){this.i.push(i,i+1,j,j,i+1,j+1)}
  get count(){return this.p.length/3}
  finish(mat) {
    const g=new T.BufferGeometry()
    for (const [key,array,size] of [['position',this.p,3],['normal',this.n,3],['uv',this.uv,2]])
      g.setAttribute(key,new T.Float32BufferAttribute(array,size))
    g.setIndex(this.i)
    return new T.Mesh(g,mat)
  }
}

export function buildForest(id,profile,textures,light){
  const {seed,alpine,tropic,garden,stone,walk,wide,track,height,water,bank,clear,h,r,count,clump,lean,cover}=profile
  const [sx,,sz]=profile.sunlight
  const R=rng(seed), group=new T.Group()
  const ground=new Batch(),rock=new Batch(),culm=new Batch(),plants=new Batch(),litter=new Batch()
  const wood=new Batch(),timber=new Batch(),river=new Batch(),stems=[],rings=[]
  // Project bamboo onto the ground along the sun vector. Red encodes occluder height, green contact shadows.
  const field=document.createElement('canvas'), N=2048, scale=N/112
  field.width=field.height=N
  const ctx=field.getContext('2d')
  ctx.fillStyle='#000';ctx.fillRect(0,0,N,N);ctx.translate(N/2,N/2);ctx.scale(scale,-scale)
  ctx.globalCompositeOperation='lighten'
  function shade(x,z,r) {
    const g=ctx.createRadialGradient(x,z,0,x,z,r)
    g.addColorStop(0,'#00ff00');g.addColorStop(.35,'#008800');g.addColorStop(1,'#000000')
    ctx.fillStyle=g;ctx.fillRect(x-r,z-r,2*r,2*r)
  }
  const nx=158,nz=254
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const x=(i-nx/2)*.49,z=(j-nz/2)*.49
    let y=height(x,z),d=abs(x-track(z))
    ground.add(x,y,z,d/wide,R(.92,1.08),height(x-.22,z)-height(x+.22,z),.44,height(x,z-.22)-height(x,z+.22))
    if(i<nx&&j<nz)ground.quad(j*(nx+1)+i,j*(nx+1)+i+nx+1)
  }

  // Curved sprays bend from a fixed root. The upper two quadrants hold bamboo, the lower two ferns and grass.
  function spray(x,y,z,angle,span,rise,sag,w,type,tint,fold=0){
    const dx=cos(angle),dz=sin(angle),start=plants.count
    const steps=type===2?5:3, flip=R()<.5?-1:1
    const sway=R(-.14,.14)
    for(let k=0;k<=steps;k++){
      const t=k/steps,l=span*t,h=rise*t+sag*t*(1-t), side=w*(.5+fold*t)
      for(const a of [-1,1]) {
        const ww=side*a+sway*span*t*t
        plants.add(x+dx*l+dz*ww,y+h+ww*fold,z+dz*l-dx*ww,(type%2+(1+flip*a*.992)/2)*.5,(1-(type>>1)+.004+t*.992)*.5,t,tint,type)
      }
      if(k)plants.quad(start+(k-1)*2)
    }
  }
  function bamboo(x,z,r,h,ax,az) {
    const y=height(x,z)-.13,near=abs(x)<14&&abs(z)<44
    const nodes=R(.32,.51)*min(1.45,.47+h/24), tint=R(.48,1.29), turn=R(0,tau)
    const dx=R(-.003,.003),dz=R(-.003,.003)
    const px=t=>x+(ax+dx*t)*t,pz=t=>z+(az+dz*t)*t
    const start=culm.count, sides=near?11:6, seg=near?9:4
    const phase=R(0,10)
    // Align the raised collars and the observation point with the shader's sheath scars.
    let levels
    const minRadius=id===19?.068:min(.055,profile.r*.92)
    if(near&&abs(x-track(z))<wide+1.35&&r>=minRadius){
      const center=(Math.round(1.53/nodes+phase-.5)+.5-phase)*nodes
      rings.push({x:px(center),y:y+center,z:pz(center),r:r*(1-.74*(center/h)**1.5)*1.065})
      levels=Array.from({length:seg+1},(_,i)=>h*i/seg)
      for(let i=-1;i<=1;i++){
        const t=center+nodes*i
        if(t>.08&&t<h-.08)levels.push(t-.048*nodes,t,t+.053*nodes)
      }
      levels.sort((a,b)=>a-b)
    }
    const rows=levels?levels.length-1:seg
    for(let k=0;k<=rows;k++){
      const t=levels?levels[k]:h*k/seg, v=t/nodes+phase
      const ridge=levels?max(0,1-abs(v%1-.5)*21):0
      const rad=r*(1-.74*(t/h)**1.5)*(1+.065*ridge)
      for(let j=0;j<=sides;j++){
        const a=tau*j/sides+turn,b=cos(a),c=sin(a)
        culm.add(px(t)+rad*b,y+t,pz(t)+rad*c,j/sides+phase,v,b,tint,c)
        if(k<rows&&j<sides)culm.quad(start+k*(sides+1)+j,start+(k+1)*(sides+1)+j)
      }
    }
    stems.push({x:px(1.52),z:pz(1.52),r:r+Math.hypot(ax,az)*.5})
    if(!near && abs(x)>24)return
    shade(x,z,r*5.5)
    const xx=px(h)-sx*(h+y),zz=pz(h)-sz*(h+y)
    const grad=ctx.createLinearGradient(x-sx*y,z-sz*y,xx,zz)
    grad.addColorStop(0,'rgb('+Math.round((y+8)*8)+',0,0)');grad.addColorStop(1,'rgb('+Math.round((h+y+8)*8)+',0,0)')
    ctx.strokeStyle=grad;ctx.lineWidth=r*1.36;ctx.beginPath()
    for(let i=0;i<=5;i++){const t=h*i*.2;ctx.lineTo(px(t)-sx*(t+y),pz(t)-sz*(t+y))}ctx.stroke()
    const size=min(1.23,.35+h*.055)
    for(let i=0;i<(near?7:3);i++){
      const t=h*R(id===19?.67:.46,.946)
      spray(px(t),y+t,pz(t),i*2.4+turn,R(1.5,3.45)*size,R(-1.5,1.9)*size,R(1.2,3.5)*size,R(1.9,3.8)*size,1,R(.51,1.24),R(-.34,.34))
    }
    if(near&&R()<(id===3||id===19?.14:.51)) {
      const low=R(min(h*.34,1.7),min(6,h*.59))
      for(let i=0;i<3;i++){
        const t=low+nodes*i
        spray(px(t),y+t,pz(t),turn+i*2.45,R(.68,1.86)*size,R(-.34,1.24),R(.41,1.25),R(.9,1.88)*size,0,R(.56,1.19),R(-.32,.32))
      }
    }
  }
  // Fixed foreground trees frame the starting sight line.
  if(id===0)for(const [x,z,r,a] of [[-1.76,-2.16,.153,-.063],[2.17,-2.68,.146,.025],[-2.59,-2.83,.1,.032],[1.61,-4.41,.118,.082],[-1.98,-5.87,.122,.035],[2.66,-3.57,.092,-.048]])
    bamboo(x,z,r,17,a,.014)

  for(let n=0;n<count;n++){
    const x=R(-32,32),z=R(-54,54)
    const num=clump===2?(R()<.31?2:1):R()<.58?clump:1
    const growth=R(.71,1.27)
    for(let k=0;k<num;k++){
      const a=k*2.4,len=sqrt(k)*max(.13,2.25*r)
      const u=x+cos(a)*len,v=z+sin(a)*len
      if(clear(u,v)||abs(u-track(v))<wide+R(.03,.43))continue
      if(abs(u)<4&&abs(v)<6&&stems.some(s=>(s.x-u)**2+(s.z-v)**2<.105))continue
      const ax=lean*(R(-.65,.65)+(k?.64*cos(a):0))
      bamboo(u,v,r*R(.68,1.27),h*growth*R(.87,1.14),ax,R(-lean,lean))
    }
  }
  if(id===19)for(let z=-45;z<45;z+=.164){
    for(const side of [-1,1]){
      const x=track(z)+side*(wide+.26)
      if(!clear(x,z))bamboo(x,z,R(.034,.071),R(5.6,7.8),side*.03,.017)
    }
  }
  function boulder(x,y,z,w,h,l,slab){
    const sides=slab?10:8,start=rock.count,a=R(.1,.4)
    let radii=Array.from({length:sides},()=>R(.81,1.15))
    const layers=slab?[[1,-.65],[1,.5],[.88,.82],[.04,.86]]:[[1,-.45],[.97,.24],[.63,.76],[.045,.99]]
    layers.forEach(([r,dy],i)=>{
      for(let j=0;j<=sides;j++){
        let angle=j*tau/sides+a,rx=cos(angle)*r*radii[j%sides],rz=sin(angle)*r*radii[j%sides]
        if(slab){rx=Math.sign(rx)*sqrt(abs(rx))*r;rz=Math.sign(rz)*sqrt(abs(rz))*r}
        rock.add(x+rx*w,y+dy*h+R(-.04,.04)*h,z+rz*l,slab?1:0,dy,rx,dy*1.66,rz)
        if(i<3&&j<sides)rock.quad(start+i*(sides+1)+j,start+(i+1)*(sides+1)+j)
      }
    })
    shade(x,z,w*1.61)
  }
  for(let i=0;i<(garden?96:alpine?790:420);i++){
    let z=R(-48,48),x=track(z)+R(-15,15),w=R(.08,.91)**1.7*(alpine?1.48:1)
    if(clear(x,z)||abs(x-track(z))<wide+w*.64)continue
    boulder(x,height(x,z),z,w,w*R(.49,1.17),w*R(.7,1.21),false)
  }
  if(id===1)for(let z=-46;z<47;z+=R(.76,1.45)){
    const x=track(z)+wide+2.08
    const y=height(track(z),z)
    for(let j=0;j<3;j++)boulder(x+j*.36,y+j*1.31,z,1.6,R(1.42,2.8),R(1.7,3.6),false)
  }
  if(water){
    // A continuous level surface with the shoreline cut out by the terrain itself.
    for(let i=0;i<=232;i++){
      const z=i*.5-58,x=bank(z)
      for(const u of [-1,water+1])river.add(x+u,-.16,z,u,z,0,1,0)
      if(i)river.quad((i-1)*2)
      if(id===7&&i%5===0){
        const u=x+R(.18,1.55),w=R(.44,1.08)
        boulder(u,-.29,z,w,w*R(.7,1.75),w*.79,false)
      }
    }
  }
  if(id===4)for(let i=-66;i<=66;i++){
    const z=i*.72,x=track(z),y=height(x,z)
    const start=timber.count
    for(const dz of [-.36,.36]){
      for(const side of [-1,1])timber.add(track(z+dz)+side*1.26,y+.099,z+dz,side*1.26,z+dz,0,8,0)
    }
    timber.quad(start)
    for(const dy of [.099,-.09]){
      for(const side of [-1,1])timber.add(track(z+.36)+side*1.26,y+dy,z+.36,side*1.26,dy,0,0,8)
    }
    timber.quad(start+4)
    shade(x-1.27,z,.34);shade(x+1.27,z,.34)
  }
  for(let z=-47;z<47;z+=R(.5,.89)){
    let x=track(z)+R(-.17,.17)
    if(stone&&id!==4)boulder(x,height(x,z)-.024,z,R(.58,1.07),.136,R(.35,.58),true)
    for(let dir of [-1,1]){
      let u=x+dir*(wide+R(0,.61)),w=R(.14,.57)
      if(!clear(u,z)&&R()<(garden?.063:alpine?.53:.23))boulder(u,height(u,z)-.05,z,w,w*R(.47,1.04),w*1.26,false)
    }
  }
  for(let i=0;i<2940*cover;i++){
    let z=R(-48,48), x=track(z)+(R()<.5?-1:1)*(wide*R(.79,1.08)+R()**2*13)
    if(clear(x,z))continue
    let y=height(x,z)-.035,size=R(.28,1.33)*(tropic?1.23:garden?.67:1)
    if(abs(x-track(z))<wide+.38)size*=.64
    if(i%6===0){
      for(let j=0;j<6;j++)spray(x,y,z,j*2.4,R(.46,.91)*size,R(.18,.78)*size,size*1.3,size*.47,2,R(.68,1.42))
    }else if(i%4===0){
      for(let j=0;j<4;j++)spray(x,y,z,j*2.4,R(.24,.8)*size,R(.36,1.46)*size,.67,size,0,R(.51,1.1),R(-.22,.22))
    }else{
      const s=R(.16,.52)*size
      for(let j=0;j<3;j++)spray(x,y,z,j*2.09,.29*s,s,.24*s,s*1.68,3,R(.62,1.4))
    }
  }
  for(let i=0;i<(garden?3100:7800);i++){
    let z=R(-42,42), x=track(z)+R(-3,3)
    if((walk||stone)&&clear(x,z)||abs(x-track(z))<wide*.61&&R()<.88)continue
    let w=R(.035,.138),a=R(0,tau),dx=w*cos(a),dz=w*sin(a),s=litter.count,tint=R(.45,1.25)
    for(const [u,v] of [[-1,0],[0,.14],[0,-.14],[1,0]]){
      const X=x+dx*u+dz*v,Z=z+dz*u-dx*v
      litter.add(X,height(X,Z)+.014+(1-abs(u))*.01,Z,tint,v)
    }
    litter.quad(s)
  }
  const bambooCount=stems.length
  if(id>=0){
    paths(id,profile,rng(seed+1),timber,shade,stems)
    const treeStart=stems.length
    companions(id,profile,rng(seed+2),wood,plants,shade,stems)
    // Epiphytic ferns and hanging roots grow from the sheltered sides of real trunks.
    if(id===11)for(const {x,z,r} of stems.slice(treeStart)){
      const side=Math.sign(track(z)-x),y=height(x,z)+R(2.2,3.8)
      const root=x+side*r*.68,turn=R(0,tau)
      for(let j=0;j<9;j++){
        const a=turn+j*2.4
        spray(root,y,z,a,R(.46,.93),R(-.48,.44),R(1.26,2.36),R(.26,.54),2,R(.77,1.32))
      }
      for(let j=0;j<4;j++){
        const drop=R(.57,1.93),s=R(-.36,.36),width=R(.009,.023)
        for(let k=0;k<=12;k++){
          const t=k/12,radius=width*(1-.91*t)
          const u=root+side*(.26*(1-Math.exp(-t*8))+.052*sin(t*11+j))
          const v=z+s*sin(2*t)+.04*cos(t*15+j)
          for(let m=0;m<=4;m++){
            const a=m*PI*.5
            if(k&&m<4)wood.quad(wood.count-5,wood.count)
            wood.add(u+radius*cos(a),y-t*drop,v+radius*sin(a),m*width,t*drop,cos(a),0,sin(a))
          }
        }
      }
    }
  }
  // Project the tree trunks and the built features into the same shadow field.
  for(const {x,z,r} of stems.slice(bambooCount)){
    const y=height(x,z),h=(r>.32&&!clear(x,z))?12:id===18?4.8:id===5||id===19?3.2:1.1
    const grad=ctx.createLinearGradient(x-sx*y,z-sz*y,x-sx*(y+h),z-sz*(y+h))
    for(const v of [0,1])grad.addColorStop(v,'rgb('+Math.round((y+v*h+8)*8)+',0,0)')
    ctx.strokeStyle=grad;ctx.lineWidth=r*1.85;ctx.beginPath();ctx.moveTo(x-sx*y,z-sz*y)
    ctx.lineTo(x-sx*(h+y),z-sz*(h+y));ctx.stroke()
  }
  const shadow=new T.CanvasTexture(field)
  const uniforms={...textures,shadows:{value:shadow},...light,biome:{value:id}}
  for(const key of ['canes','soil','stoneColor','sunlight'])uniforms[key]={value:profile[key]}
  uniforms.waterTone={value:id===20?[.49,.31,.16]:id===12?[.28,.27,.14]:[.12,.32,.31]}
  for(const [batch,key] of [[ground,'GROUND'],[culm,'BAMBOO'],[rock,'STONE'],[litter,'LITTER'],[wood,'BARK'],[timber,'TIMBER'],[river,'WATER'],[plants,'LEAF']]){
    if(batch.count)group.add(batch.finish(material(key,uniforms)))
  }
  group.add(new T.Mesh(new T.SphereGeometry(108,30,22),material('SKY',uniforms)))
  const surface=group.children.find(m=>m.material.vertexShader.startsWith('#define WATER'))
  return {group,stems,nodes:rings,surface,uniforms,dispose(){for(const m of group.children){m.geometry.dispose();m.material.dispose()}shadow.dispose()}}
}
