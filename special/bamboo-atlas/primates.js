// Lengths below are centimetres in the local rig. All six species share a
// four-limb gait, but their coat, mantle, face, build and tail differ.
const coats = {
  // size, trunk width, tail length, back, belly, limbs, crown, cheeks, skin, muzzle
  macaque: [1.13,1.10,  9,0x8e775c,0xdeceb3,0x95826d,0xb09475,0xc1ac8f,0xb6514e,0xd58376],
  longtail:[ .96, .87, 60,0x846a48,0xccc0a3,0x746856,0x70523b,0xb9aa91,0xa87161,0xb98a76],
  bale:    [ .98, .94, 51,0x79684c,0xe0d7bc,0x645744,0x61533c,0xe1dbca,0x292324,0x49403a],
  golden:  [1.02, .94, 69,0xb86828,0xab8c64,0x292321,0x261e19,0xf0a54d,0x352d29,0x64534d],
  colobus: [1.23, .97, 73,0x222026,0x211f22,0x19191f,0x17171d,0xf5efe0,0x292326,0x493f41],
  lemur:   [ .72,1.02, 57,0x916b4e,0xe0ad69,0x896444,0x795336,0xe5a656,0x332924,0x433330]
}

// A lock contains dense underfur and individually tapered tips. A solid
// white row at its root is also used by untextured eyes, skin and paws.
function fibres(T,rand){
  const w=128,h=256,pixels=new Uint8Array(w*h*8)
  // Extend colour below the edge of each fibre to prevent dark mip fringes.
  for(let i=0;i<pixels.length;i+=4)pixels[i]=pixels[i+1]=pixels[i+2]=218
  for(let strand=0;strand<13;strand++){
    const x0=6+(w-12)*(strand+rand())/13
    const curve=rand()*18-9,phase=rand()*6.28
    const end=strand%4===0 ? .83+rand()*.16 : .5+rand()*.39
    const tint=.49+rand()*.51,thickness=2.63+rand()*2.67
    for(let y=0;y<end*h;y++){
      const t=y/h,life=t/end
      const x=x0+curve*t*t+1.65*Math.sin(t*7+phase)
      const r=thickness*(1-life*.78)
      for(let i=Math.max(0,Math.floor(x-r));i<=Math.min(w-1,x+r);i++){
        const k=4*(y*w+i)
        const a=255*Math.min(1,r-Math.abs(i-x)+.5,(1-life)*8)
        if(a<=pixels[k+3])continue
        const value=255*Math.min(1,tint*(.79+.29*life)+.06*Math.sin(13*t+phase))
        pixels[k]=pixels[k+1]=value
        pixels[k+2]=value*.97
        pixels[k+3]=a
      }
    }
  }
  pixels.fill(255,0,w*12)
  // Directional grain covers the gaps between locks, even over bent joints.
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const k=4*((y+h)*w+x)
    const u=x+1.35*Math.sin(x*.28+y*.042)+.43*Math.sin(y*.23+x*.28)
    const tone=207+28*Math.sin(2.47*u)+11*Math.sin(1.25*u+.18*y)+rand()*9
    pixels[k]=pixels[k+1]=pixels[k+2]=tone
    pixels[k+3]=255
  }
  const map=new T.DataTexture(pixels,w,2*h)
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}

export function primate(T,type){
  const [scale,width,tailLen,back,belly,limb,cap,ruff,skin,snout]=coats[type]
  const lemur=type==='lemur', cape=type==='colobus', macaque=type==='macaque'
  const oldWorld=macaque || type==='longtail', golden=type==='golden'
  const {sin,cos,PI,abs,max,min,hypot,sqrt}=Math, tau=2*PI
  const V=(...p)=>new T.Vector3(...p), C=c=>new T.Color(c)
  let seed=190871
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  const root=new T.Group()
  const surface=new T.MeshLambertMaterial({vertexColors:true,map:fibres(T,rand),alphaTest:.19,alphaToCoverage:true})
  function bone(parent,x=0,y=0,z=0){
    const grp=new T.Group()
    grp.position.set(x,y,z)
    parent.add(grp)
    return grp
  }
  const rig=bone(root), body=bone(rig), head=bone(body,0,40.4,20)
  rig.scale.setScalar(scale*.01)
  if(lemur)head.scale.setScalar(1.03)

  // Skin and curved locks share one draw per joint.
  let pos=[],normal=[],rgb=[],idx=[],uv=[]
  function add(p,n,c,v=1,u=.5,t=0){
    uv.push(u,t)
    pos.push(p.x,p.y,p.z)
    normal.push(n.x,n.y,n.z)
    rgb.push(c.r*v,c.g*v,c.b*v)
  }
  function finish(parent){
    const g=new T.BufferGeometry()
    for(const [key,data] of [['position',pos],['normal',normal],['color',rgb]])
      g.setAttribute(key,new T.Float32BufferAttribute(data,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(idx)
    const mesh=new T.Mesh(g,surface)
    parent.add(mesh)
    pos=[];normal=[];rgb=[];idx=[];uv=[]
    return mesh
  }
  const tuftLength=cape?4.5:lemur?2.45:macaque?3.6:3.15
  // Each station is [z, centre y, radius x, radius y, optional centre x].
  function loft(rings,tint,coat=0,length=0,flow=[0,-.6,-1],sides=18){
    const start=pos.length/3,last=rings.length-1,rows=last*3
    const flat=typeof tint!=='function' && C(tint)
    function station(t){
      const j=min(last-1,Math.floor(t)),f=t-j
      const a=rings[max(0,j-1)],b=rings[j],c=rings[j+1],d=rings[min(last,j+2)]
      return b.map((v,i)=>max((i===2||i===3) ? .004 : -100,v+.5*f*(c[i]-a[i]+f*(2*a[i]-5*v+4*c[i]-d[i]+f*(3*(v-c[i])+d[i]-a[i])))))
    }
    const point=([z,y,w,h,x=0],a)=>V(x+sin(a)*w,y+cos(a)*h,z)
    for(let i=0;i<=rows;i++){
      const r=station(i/3),a=station(max(0,(i-.1)/3)),b=station(min(last,(i+.1)/3))
      for(let j=0;j<sides;j++){
        const u=j*tau/sides, p=point(r,u)
        const n=point(b,u).sub(point(a,u)).cross(V(cos(u)*r[2],-sin(u)*r[3],0)).normalize()
        const c=flat||tint(i/rows,cos(u),p)
        add(p,n,c,coat ? .84+.11*cos(u)+rand()*.1 : 1,abs(2*j/sides-1),coat ? .55+.44*i/rows : 0)
        if(i===rows)continue
        const k=start+i*sides+j,h=start+i*sides+(j+1)%sides
        idx.push(k,k+sides,h,h,k+sides,h+sides)
      }
    }
    for(let j=0;j<coat*.34;j++){
      const u=rand()*rows,v=rand()*sides,i=Math.floor(u),k=Math.floor(v)
      const a=start+i*sides+k,b=start+i*sides+(k+1)%sides
      function at(arr){
        const pair=q=>V().fromArray(arr,(a+q)*3).lerp(V().fromArray(arr,(b+q)*3),v-k)
        return pair(0).lerp(pair(sides),u-i)
      }
      const p=at(pos),n=at(normal).normalize(),cc=at(rgb)
      if((length>10 && n.y>.6) || (tint===cap && p.z>4.8 && abs(p.x)<4.9 && p.y<3.6))continue
      if(tint===ruff && length===tuftLength && abs(p.x)<3.95 && p.y>.16)continue
      const color=new T.Color(cc.x,cc.y,cc.z).multiplyScalar(.92+rand()*.21)
      const wave=sin(.6*p.z+.49*p.x+.4*p.y)
      const taper=flow[2]===1 ? min(1,.22+3*(1-u/rows)) : 1
      const l=length*taper*(.85+.4*rand()+.08*wave)
      const line=V(...flow).add(V(rand()-.5+.6*wave,rand()-.5,rand()-.5).multiplyScalar(.31))
      if(length<10)line.addScaledVector(n,-.93*line.dot(n))
      line.normalize()
      const across=line.clone().cross(n).normalize()
      const w=min(.65,l*(.113+.042*rand()))
      // A fine guard hair projects beyond each lock. Its light tip stays
      // visible at oblique angles when the underlying coat is minified.
      const strand=pos.length/3
      const base=p.clone().addScaledVector(across,w*(rand()-.5))
      const tip=base.clone().addScaledVector(line,l*(.75+.46*rand()))
        .addScaledVector(n,l*(length>10 ? .08 : .34+.21*rand()))
        .addScaledVector(across,.21*wave)
      const fine=across.clone().multiplyScalar(min(.074,l*.025))
      const glint=rand()>.31 ? 1.57 : .65
      add(base.clone().sub(fine),n,color,.76)
      add(base.add(fine),n,color,.81)
      add(tip,n,color,glint)
      idx.push(strand,strand+1,strand+2)
      const mirror=rand()<.5
      for(const t of [0,.49,1]){
        // The pile rises out of the undercoat and settles in the growth direction.
        const lift=length>10 ? .062*t : .48*t-.18*t*t
        const centre=p.clone().addScaledVector(line,l*t).addScaledVector(n,l*(lift-.018))
        const normal=n.clone().addScaledVector(line,.31*t-.09).normalize()
        for(const sign of [-1,1]){
          const point=centre.clone().addScaledVector(across,sign*w*(1-.71*t))
          add(point,normal,color,.91+.32*t,Number(mirror===(sign<0)),.008+.46*t)
        }
        if(t){
          const m=pos.length/3-4
          idx.push(m,m+1,m+2,m+2,m+1,m+3)
        }
      }
    }
  }
  function patch(x,y,z,w,h,d,col,count=0,length=0,flow){
    loft([[-1,.02],[-.7,.72],[0,1],[.7,.72],[1,.02]].map(([a,b])=>[z+a*d,y,b*w,b*h,x]),
      col,count,length,flow,count?14:10)
  }

  const saddle=C(back),bib=C(belly),shoulders=C(0xd5c0a2)
  const flank=(f,up)=>{
    const c=saddle.clone().lerp(bib,min(1,max(0,(-up-.08)*1.42)))
    if(lemur)c.lerp(bib,.34*f*f).multiplyScalar(1-.29*max(0,up))
    if(macaque)c.lerp(shoulders,max(0,f-.57)*1.18).multiplyScalar(1-.23*max(0,up))
    return c
  }
  loft([[-22.8,34,.1,.1],[-20.6,33,6.9,7.7],[-14,32.7,9.65,10.8],[-6,32.4,9.2,11.1],
    [3,32.1,9.55,11.9],[11,32.1,9.25,11.1],[16.5,33,7.7,9.4],[20.4,34.9,6,7.8],[23.3,36,.1,.1]]
    .map(([z,y,w,h])=>[z,y,w*width,h*width]),flank,6500,macaque?3.6:2.55,[0,-.58,-1],28)
  if(cape)for(const s of [-1,1]){
    loft([[-22,34,.2,.3,s*4],[-18,35.5,2,4.3,s*9.4],[-11,36,2.4,4.2,s*10.2],
      [2,36.4,2.1,4.1,s*9.2],[12,37.1,1.7,3.7,s*8],[16,37,.1,.2,s*6]],
      ruff,2400,14,[s*.95,-2.9,-.98],14)
  }
  finish(body)

  const reach=oldWorld?10.3:lemur?10.15:9.43
  const cheek=lemur?4.9:5.52
  loft([[-8.6,.65,.2,.15],[-6,0,6,6],[-2,.1,7.45,7.3],[1,.2,7.05,7.15],[3.2,.2,6.25,6.4],
    [5.4,.1,5.25,5.25],[6.55,0,.15,.12]],cap,2650,oldWorld?2.1:1.6,[0,-.24,-1],26)
  // Hairless facial disk, tapered muzzle and lower jaw.
  loft([[3,-.5,1,1],[4.4,-.4,5.7,5.7],[5.9,-.64,5.2,5.1],[6.9,-.8,4.45,4.4],
    [7.42,-1.4,3.49,3.8],[7.62,-1.9,.2,.2]],skin,0,0,null,26)
  const chin=oldWorld?snout:skin
  loft([[5,-3.1,3.25,3.2],[7,-3.45,3.54,3.43],[reach-.72,-3.6,2.84,2.39],
     [reach,-3.48,1.8,1.4],[reach+.16,-3.55,.15,.2]],snout)
  patch(0,-5.4,reach-1.38,2.58,1.3,1.28,chin)
  patch(0,-4.42,reach-.49,2.49,.18,.81,0x321f1f)
  patch(0,-.35,7.09,1.12,2.32,1.1,skin)
  patch(0,-1.96,reach-.64,1.68,.97,1.15,lemur?0x2c2020:oldWorld?skin:0x413737)
  if(cape||type==='bale')patch(0,-6,5,4.1,1.9,2.1,ruff,570,3.1,[0,-1,.4])
  const eyes=bone(head,0,.82,0)
  for(const s of [-1,1]){
    patch(s*6.87,-.34,-.9,1.15,lemur?1.43:2.17,1.38,skin)
    patch(s*7.24,-.45,-.05,.65,1.36,.64,oldWorld?0x8b554a:0x241c1b)
    patch(s*cheek,-.68,3.02,tuftLength*.64,4.7,2.78,ruff,1140,tuftLength,[s*.57,-1.14,-.42])
    if(lemur)patch(s*4.57,-2.6,4.59,1.28,2.77,1.92,ruff,435,1.95,[s,-.87,-.3])
    if(type==='bale'||type==='longtail')patch(s*3.23,-2.71,6.1,1.75,.71,1.1,ruff,290,1.43,[s,-.3,0])
    patch(s*.86,-2.12,reach+.33,.478,.308,.21,0x221a19)
    const x=s*(lemur?2.49:2.34)
    patch(x,.85,6.42,lemur?2.31:1.89,lemur?2.36:1.45,.94,oldWorld?0x733e32:0x241916)
    patch(x,2.26,6.71,2.31,.59,.88,macaque?0x955443:oldWorld?skin:cap,140,.75,[s,.19,0])
    if(golden||cape||lemur)patch(x,3.49,5.46,2.63,.96,1.14,ruff,280,1.32,[s,.39,-.58])
  }
  finish(head)
  for(const s of [-1,1]){
    const x=s*(lemur?2.49:2.34),w=lemur?1.42:1.11
    patch(x,0,7.09,w*1.16,w*.91,w*.56,0x241613)
    patch(x,0,7.27+w*.26,w*.84,w*.79,.41,lemur?0xbd7c31:0xab6128)
    patch(x,0,7.42+w*.35,w*.49,w*.55,.4,0x0c0907)
    patch(x-.25,.31,7.75+w*.35,.146,.146,.09,0xfff5ce)
  }
  finish(eyes)

  // The tail hangs in a loose arc and has a separate tip oscillation.
  const tail=bone(body,0,36,-20)
  const tailColor=cape?0x232026:golden?0x342923:back
  const segments=12
  const arc=Array.from({length:segments+1},(_,i)=>{
    const t=i/segments, tuft=cape?2.03*max(0,sin(PI*(t-.48)*1.92)):0
    const r=i===segments ? .08 :(lemur?2.88:2.15)*(1-.49*t)+tuft
    return [-tailLen*t*(.82+.06*t),tailLen*(.054*sin(t*PI*2)-.295*t*t+.062*sin(PI*t)),r,r,t*t*tailLen*.21]
  })
  loft(arc.reverse(),(f,up)=>lemur?C(back).multiplyScalar(.62+.43*f-.13*up):C(cape&&f<.5?ruff:tailColor),
    macaque?240:1640,cape?3.35:lemur?2.47:1.8,[0,-.1,-1],13)
  const tailMesh=finish(tail),tailPos=tailMesh.geometry.attributes.position
  const rest=tailPos.array.slice()

  const legs=[]
  for(const front of [true,false])for(const s of [-1,1]){
    const x=s*(front?7.32:7.78)*width
    const top=bone(rig,x),lower=bone(rig,x),foot=bone(rig,x)
    const a=front?15.8:18.2,b=front?16.64:17.73
    const thick=front?4.66:5.74
    const hand=oldWorld?0x6a4f41:0x2a2322
    function segment(parent,size,len,col){
      loft([[-size*.68,0,.06,.06],[-size*.18,0,size*.88,size*.9],[len*.22,.15,size,size*1.16],
        [len*.61,.45,size*.79,size*.91],[len*.96,0,size*.62,size*.72],[len+size*.32,0,.1,.1]],col,
        1020,size*.53,[0,.1,1],14)
      finish(parent)
    }
    segment(top,thick*width,a,(f)=>C(back).lerp(C(limb),min(1,2.3*f)))
    segment(lower,(front?3.16:3.64)*width,b,limb)
    const palm=front?6.1:8.1
    loft([[-2.5,2.1,.02,.02],[0,2.35,2.13,2.26],[2,1.55,2.34,1.43],[palm*.74,1.21,2.11,1.08],
      [palm*.88,1.07,.15,.31]],hand,0,0,null,10)
    for(let d=-2;d<=2;d++){
      const dz=palm*.84-.44*d*d
      patch(d*1.03,.68,dz,.54,.61,2.2-.11*d*d,hand)
    }
    finish(foot)
    legs.push({front,s,top,lower,foot,a,b})
  }

  const forward=V(0,0,1),vec=V()
  let angle=0,previous=0
  function animate(t,speed=0,flight=0,calm=1,feed=0,rest=0,hand=1){
    const dt=min(.1,max(0,t-previous))
    previous=t
    const walk=min(1,abs(speed)/.21)
    angle=(angle+abs(speed)*dt/(.386*scale*max(.3,walk)))%1
    body.position.y=.38*sin(2.4*t)+walk*.75*cos(angle*tau*2)
    body.rotation.z=.027*sin(angle*tau)*walk
    const browse=lemur?feed:calm*(1-walk)*max(0,sin(.94*t))**6
    head.rotation.set(-.21-.14*(1-calm)+.11*sin(t*1.8)+(lemur?.64:.36)*browse,
      .55*Math.tanh(2.6*sin(.91*t))+.087*sin(4*t),.069*sin(1.43*t)+(lemur?.13*browse:0),'YXZ')
    eyes.scale.y=max(.036,1-1.42*max(0,cos(1.54*t+1.4+.41*sin(t)))**96)
    if(lemur){
      body.position.y-=(1-walk)*(6.5*rest+4*(1-calm))
      head.rotation.y+=(hand*.45-head.rotation.y)*browse
      head.rotation.x+=.52*rest
      eyes.scale.y*=1-.87*rest
    }
    tail.rotation.y=.23*sin(1.83*t)+walk*.105*cos(angle*tau)
    tail.rotation.x=.082*sin(1.23*t)+(lemur?.21*walk+.13*(1-calm):0)
    const sway=sin(2.4*t-.9)*.105/tailLen
    for(let i=0;i<rest.length;i+=3)tailPos.array[i]=rest[i]+sway*rest[i+2]**2
    tailPos.needsUpdate=true

    // Inverse kinematics holds the hands and feet on the ground throughout
    // stance. Elbows bend back and knees fold forward.
    for(const {front,s,top,lower,foot,a,b} of legs){
      const phase=(angle+(s>0?.5:0)+(front?.4:0))%1
      const swing=min(phase/.45,1),stance=max(0,(phase-.45)/.55)
      const travel=walk*10.6*(sin((swing-.5)*PI)-2*stance)
      // One forepaw reaches to the shoot while the other three feet stay planted.
      const reach=lemur&&front&&s===hand?browse:0
      const lift=walk*5.87*sin(PI*swing)**1.35+reach*24.7
      const sy=(front?31.7:33.8)+body.position.y+body.rotation.z*top.position.x
      const sz=front?13:-13.8,fy=lift+(front?3.1:3.6),fz=(front?15.4:-16.2)+travel+reach*12.1
      const dy=fy-sy,dz=fz-sz,d=hypot(dy,dz)
      const along=(a*a-b*b+d*d)/(2*d),bend=(front?-1:1)*sqrt(max(0,a*a-along*along))
      const ky=sy+(dy*along+dz*bend)/d,kz=sz+(dz*along-dy*bend)/d
      top.position.setY(sy).setZ(sz)
      lower.position.setY(ky).setZ(kz)
      foot.position.setY(lift).setZ(fz)
      foot.rotation.x=.19*walk*sin(swing*tau)-.53*reach
      top.quaternion.setFromUnitVectors(forward,vec.set(0,ky-sy,kz-sz).normalize())
      lower.quaternion.setFromUnitVectors(forward,vec.set(0,fy-ky,fz-kz).normalize())
    }
    return browse
  }
  animate(0,0)
  return {root,animate}
}
