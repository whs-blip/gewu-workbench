// Feathers share a small atlas. Units in local coordinates are metres before the species scale.
const W=144,H=224,tiles=8
let atlas
function plumage(T) {
  if(atlas)return atlas
  const a=new Uint8Array(W*H*tiles*4)
  const {sin,cos,abs,exp,floor,min,max}=Math
  const byte=v=>max(0,min(255,Math.round(255*v)))
  let seed=755
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)-.5
  a.fill(255,0,W*H*4)
  for(let i=W*H;i<a.length/4;i++){
    const x=(i%W+.5)/W*2-1, t=(floor(i/W)%H+.5)/H, tile=floor(i/(W*H))
    if(tile===6){
      const down=sin(x*317+8*sin(t*8+x*17)+1.5*cos(x*61))
      const b=.76+.075*down+.156*random()+.064*cos(x*57+sin(t*7)*2)+.072*sin(t*24+x*6)
      a[4*i]=a[4*i+1]=a[4*i+2]=byte(b)
      a[4*i+3]=255
      continue
    }
    // A bent rachis and diverging barbs. Break the fringe along a few whole barbs.
    const u=abs(x+.021*sin(8*t)), v=t-(.119+.039*t)*u-.046*u*u+.003*sin(x*8+4*t)
    const course=sin(v*38+.36*sin(v*64)+.5*x), fine=v*546+2.1*sin(v*72)+.7*sin(u*13)
    const barb=sin(fine)+.45*cos(fine*1.27)+.27*sin(fine*.56)
    let b=.7+.179*t+.07*(1-u)+.077*barb+.048*course+.148*random(), r=1,g=1,l=1
    const fringe=.939+.046*barb+.026*random()-.089*max(0,cos(v*107))**8
    const alpha=min(.5+(fringe-u)*8,.5+(.976+.017*barb-t)*52)
    if(tile===2) b*=1-.82*max(0,cos(49*v+2*sin(8*t)+.116*barb))**6
    if(tile===7){
      // Narrow dark chevrons on the outer silver pheasant rectrices.
      const vein=max(0,cos(83*(t-.081*u)+.16*barb))
      b*=1-.92*vein**5*min(1,u*7)
      l=1.04
    }
    if(tile===3) b*=.995-.82*max(0,.5+.5*sin(41*v+sin(t*16)+.27*barb))**2
    if(tile===4 && v>.685)b*=.058
    if(tile===5) {
      const d=Math.hypot(x*1.32,(t-.82)*10.5)+.028*barb
      if(d<1.17)[r,g,l]=d<.36?[.021,.024,.139]:d<.61?[.022,.39,.82]:d<.91?[.91,.51,.113]:[.07,.62,.42]
      else [r,g,l]=[.027,.27,.14]
    }else{
      b*=1-.23*u*u*u
      if(u<.1)b+=(.15+.1*t)*exp(-1350*u*u)
    }
    a[4*i]=byte(r*b);a[4*i+1]=byte(g*b);a[4*i+2]=byte(l*b);a[4*i+3]=byte(alpha)
  }
  atlas=new T.DataTexture(a,W,H*tiles)
  atlas.magFilter=T.LinearFilter
  atlas.minFilter=T.LinearMipmapLinearFilter
  atlas.generateMipmaps=true
  atlas.anisotropy=2
  atlas.needsUpdate=true
  return atlas
}

export function bird(T,type){
  const silver=type==='silver', amherst=type==='amherst', pheasant=type==='pheasant'
  const peacock=type==='peacock', macaw=type==='macaw', parakeet=type==='parakeet'
  const magpie=type==='magpie', kook=type==='kookaburra', iiwi=type==='iiwi'
  const game=silver||amherst||pheasant||peacock, parrot=macaw||parakeet
  const ink=0x212431, milk=0xfff7e7, ivory=0xf0d5a9, white=0xf4f1ea, red=0xe23d24
  // scale, breast, back, neck, head, wings, flight tips, tail, feet, bare bill, tail length
  const [scale,belly,back,throat,cap,wing,tip,train,foot,bill,length]={
    silver:[1.13,0x211f31,white,0x232539,ink,white,white,white,0xc84d39,ivory,.775],
    amherst:[1.04,milk,0x03614e,0x084939,0x0b533e,0x187a53,0x254782,white,0x7797a5,0xaacae0,.862],
    pheasant:[1.08,0xc36b27,0xcc8f4b,0x074642,0x134637,0xb48c57,0x714633,0xc99251,0xb59472,ivory,.505],
    peacock:[1.49,0x13326b,0x159268,0x145dcc,0x1367b4,0x82593e,0xc68338,white,0xb39577,0xd6c6ad,1.02],
    macaw:[1.17,0xe74425,0xbb241f,0xe8391f,0xef4627,0xed3823,0x184793,0xc72a24,0x514546,ivory,.49],
    parakeet:[.74,0xaccc55,0x568742,0x89c952,0x7eca58,0x60a736,0x266451,0x129e93,0x8f7b78,red,.486],
    magpie:[.8,milk,ink,ink,ink,white,0x103c86,0x123b43,0x29242f,ink,.434],
    kookaburra:[.88,0xffedcd,0x764226,0xfbe9cc,0xeed8b6,0x724125,0x392b29,0xba562d,0x78645a,0x30272a,.267],
    iiwi:[.55,0xe13a21,0xc92a1c,red,red,ink,0x15151a,ink,0xd5492f,0xff6536,.208]
  }[type]
  const {sin,cos,PI,max,min,abs}=Math,tau=2*PI
  const root=new T.Group(), batches=new Map()
  root.scale.setScalar(scale)
  function part(parent,x=0,y=0,z=0){
    const obj=new T.Group()
    parent.add(obj); obj.position.set(x,y,z)
    batches.set(obj,{p:[],c:[],uv:[],i:[],open:[]})
    return obj
  }
  const palette=new Map()
  let seed=487
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)-.5
  function surface(parent,rows,cols,point,paint,tile=0,gain=1){
    const {p,c,uv,i,open}=batches.get(parent)
    for(let j=0;j<=rows;j++)for(let k=0;k<=cols;k++){
      const t=j/rows,s=k/cols,n=p.length/3
      const [x,y,z,ox,oy,oz]=point(t,s,j,k)
      p.push(x,y,z)
      if(ox!=null)open.push(ox,oy,oz)
      const col=typeof paint==='function'?paint(t,s,j,k):paint
      if(!palette.has(col))palette.set(col,new T.Color(col).toArray())
      const [r,g,b]=palette.get(col)
      c.push(r*gain,g*gain,b*gain)
      uv.push(.02+s*.96,(tile+.025+t*.95)/tiles)
      if(j&&k)i.push(n-cols-2,n-1,n,n-cols-2,n,n-cols-1)
    }
  }
  // Variable elliptical sections along the trunk or the neck.
  function loft(group,up,rows,paint,segments=20,coat=0){
    const last=rows.length-1
    function shell(t,s,off=0){
      const d=min(last-.00001,max(0,t*last)),j=Math.floor(d),f=d-j
      const A=rows[max(0,j-1)],B=rows[j],C=rows[j+1],D=rows[min(last,j+2)]
      const at=k=>B[k]+f*(C[k]-B[k]+.5*(1-f)*((2*B[k]-A[k]-C[k])*(1-f)+(2*C[k]-B[k]-D[k])*f))
      const x=(at(2)+off)*sin(s*tau),v=at(1)+(at(3)+off)*cos(s*tau),a=at(0)
      return up?[x,a,v]:[x,v,a]
    }
    const shade=(t,s)=>typeof paint==='function'?paint(t,s,Math.round(t*last)):paint
    surface(group,last*2,segments,(t,s)=>shell(t,s),shade,coat?6:0)
    if(!coat)return
    // Overlapping contour feathers follow the same surface as the underlying skin.
    const bands=coat===1?10:6, around=coat===1?28:19, depth=coat===1?.0058:coat===2?.0046:.0026
    for(let k=0;k<bands;k++)for(let j=0;j<around;j++){
      const mid=(j+.5*(k%2)+.42*rand())/around, start=(k+.32+.49*rand())/bands
      const extent=(1.94+.7*rand())/bands, width=(.77+.18*rand())/around, twist=rand()*.033
      const base=shade(min(.97,start+.04),mid)
      if(coat===3&&start>.29&&abs(cos(mid*tau))<.68)continue
      surface(group,4,3,(t,s)=>{
        const u=2*s-1,w=Math.sqrt(max(.001,1-(t*2-1)**2))
        const offset=depth*(.11+.72*(1-t)+.23*w*(1-u*u))
        return shell(start+(1-t)*extent,mid+width*w*u+t*twist,offset)
      },base,silver&&coat===1&&base===back&&abs(cos(mid*tau))<.53?2:1,.96+.132*rand())
    }
  }
  function oval(group,x,y,z,w,h,d,paint,n=12){
    surface(group,n/2,n,(t,s)=>{
      const a=PI*(t-.5), b=s*tau
      return [x+w*sin(b)*cos(a),y+h*cos(b)*cos(a),z+d*sin(a)]
    },paint)
  }
  function rod(group,A,B,r1,r2,paint,n=8){
    const a=new T.Vector3(...A), b=new T.Vector3(...B), dir=b.clone().sub(a).normalize()
    const u=new T.Vector3(1,0,0).cross(dir).normalize(),v=dir.clone().cross(u)
    surface(group,1,n,(t,s)=>{
      const r=t?r2:r1
      return (t?b:a).clone().addScaledVector(u,sin(s*tau)*r).addScaledVector(v,cos(s*tau)*r).toArray()
    },paint)
  }
  function feather(group,fn,paint,tile=1){
    const bias=rand()*.21, gain=.9+.2*rand()
    surface(group,12,4,(t,s)=>{
      t+=bias*t*(1-t)
      const cross=s*2-1,w=Math.pow(max(.0001,1-abs(2*t-1)**2.3),.54)
      return fn(t,cross*w,w*(1-cross*cross))
    },paint,tile,gain)
  }
  const hip=game?.21:.164,neckH=peacock?.32:game?.145:parrot?.1:.075
  const headSize=peacock?.83:game?.95:kook?1.52:parrot?1.45:1.24
  const body=part(root,0,hip,0), neck=part(body,0,.027,.125), head=part(neck,0,neckH,.057)
  const tail=part(body,0,.056,-.155), wings=[],legs=[]
  head.scale.setScalar(headSize)
  loft(body,false,[[-.229,.049,.001,.002],[-.195,.035,.047,.044],[-.15,.018,.078,.077],
    [-.089,.006,.099,.1],[-.022,0,.108,.109],[.043,0,.109,.111],[.097,.01,.098,.105],
    [.146,.029,.079,.086],[.176,.04,.055,.059],[.193,.049,.013,.015],[.196,.052,.001,.001]],
    (t,s)=>cos(s*tau)>.05?back:t>.71&&!silver?throat:belly,32,1)
  const top=neckH, nr=peacock?.032:game?.044:.057
  loft(neck,true,[[-.056,-.005,.074,.071],[0,.007,.077,.076],[top*.24,.019,.062,.066],
    [top*.42,.029,nr*1.14,nr*1.22],[top*.51,.033,nr*1.04,nr*1.15],[top*.59,.036,nr,nr*1.1],
    [top*.68,.04,nr*.97,nr*1.06],[top*.83,.046,nr*.94,nr],[top,.055,nr*.79,nr*.88]],
    (t,s,j)=>pheasant&&(j===3||j===4)?milk:parakeet&&j===4?(cos(s*tau)>-.4?ink:0xff889b):
      silver&&cos(s*tau)<-.31?white:throat,22,2)
  if(amherst){
    for(let j=0;j<3;j++)for(let i=-6;i<=6;i++){
      const a=i*.35+.1*(j%2)
      feather(neck,(t,u,v)=>{
        const r=.044+j*.011+t*.018+v*.004
        return [r*sin(a)+.024*u*cos(a),.134-j*.026-t*.064,-.005+.048-r*cos(a)-t*.025+u*.024*sin(a)]
      },milk,4)
    }
  }
  // Paired rectrices; the long central pair arches above the rest.
  const pairs=peacock?5:silver?8:6
  for(let row=0;row<(peacock?4:1);row++)for(let j=pairs-1;j>=0;j--)for(const sign of [-1,1]){
    const f=j/pairs, ratio=1-f*(silver||amherst?.5:peacock?.12:.24)-row*.175
    const col=macaw&&j>2?0x1749b3:parakeet&&j>1?0x669c47:train
    feather(tail,(t,u,v)=>{
      const r=t*ratio,W=peacock?.033:.026
      const x=sign*((.006+.038*f)*(1-t)+(.012+f*(peacock?.162:.074))*t)
      const lift=game?(peacock?.026:.065)*sin(PI*r)-.198*r*r:-.106*r-.049*r*r
      const y=.031+v*.005+lift+.005*row-.045*f*(1-r*.55)
      const px=x+u*W,py=y-u*sign*(.01+f*.017),pz=-length*r
      if(!silver)return [px,py,pz]
      const bend=r*r*(.9+.1*sign)
      return [px,py+.036*r,pz,px+sign*.038*bend,py+.036*r+.059*bend,pz]
    },col,peacock?5:silver?(j>0?7:1):amherst||pheasant||kook?3:1)
  }
  for(const sign of [-1,1]){
    const w=part(body,sign*.073,.057,.067)
    w.scale.x=sign
    wings.push(w)
    for(let layer=0;layer<3;layer++)for(let j=0;j<13;j++){
      const f=j/12, q=1-layer*.292+.044*rand(), a=f*1.53, span=(.30+.119*cos(a))*q
      const shade=layer===0?tip:macaw&&layer===1?(j%5?0xffbb29:0xf28c24):kook&&layer===1?0x3493bc:
        magpie&&layer===1?0x0a292b:wing
      const tile=silver?2:(pheasant||amherst||peacock)&&layer>0?4:1
      feather(w,(t,u,v)=>{
        const r=t*q
        const x=.016+.026*sin(PI*f)+.007*layer+.005*v+.012*sin(PI*t)-.028*r*r
        const y=.041-f*(.078+.058*t)-.016*r+u*.02-.008*sin(PI*t)
        const z=.047-(.319-.127*f)*r-.039*f-.023*layer
        const dx=.02+t*span*cos(a)+u*.041*sin(a), dz=.042-t*span*sin(a)-.025*f+u*.041*cos(a)
        return [x,y,z,dx,.036*sin(PI*t)+.007*layer+.006*v-.029*t*t,dz]
      },shade,tile)
    }
  }
  // Fitted skull, facial skin, iris, pupil, pin reflection and the layered crest.
  loft(head,false,[[-.066,-.008,.001,.001],[-.051,0,.034,.034],[-.028,.004,.046,.045],
    [-.004,.005,.049,.049],[.019,.004,.046,.044],[.038,.001,.036,.033],
    [.05,-.005,.024,.023],[.056,-.009,.004,.006]],cap,28,3)
  const mask=silver||pheasant?0xc52b23:macaw?0xe8dfcd:amherst?0xc1ddee:kook?0x37231e:null
  for(const side of [-1,1]){
    if(mask){
      oval(head,side*.041,.004,.011,.013,silver?.035:macaw?.027:.019,.038,mask,16)
      if(silver){
        oval(head,side*.04,-.018,.002,.009,.025,.022,0xc7231d)
        for(let j=0;j<11;j++)oval(head,side*.05,.013+.008*sin(j*1.97),-.016+j*.005,.002,.003,.003,0xec5236,6)
      }
      if(kook)oval(head,side*.037,.024,.001,.008,.008,.035,milk)
    }
    if(macaw)for(let j=0;j<3;j++)for(let k=0;k<6;k++){
      const z=-.01+k*.007
      oval(head,side*(.053-.0006*j),-.004-j*.005+.005*cos(k*.88),z,.0015,.001,.0037,0x85372c,6)
    }
    if(peacock){
      oval(head,side*.044,.025,.009,.006,.008,.028,milk)
      oval(head,side*.046,-.004,.011,.007,.008,.022,milk)
    }
    const x=side*(mask?.053:.047)
    oval(head,x,.011,.016,.006,.011,.0104,ink)
    oval(head,x*1.036,.011,.016,.005,.0083,.0082,magpie||iiwi||kook?0x533520:0xffbb47)
    oval(head,x*1.081,.011,.017,.004,.006,.006,0x070811)
    oval(head,x*1.149,.014,.019,.0017,.0019,.0019,white,8)
  }
  if(silver||amherst||pheasant)for(let j=-5;j<=5;j++){
    feather(head,(t,u,v)=>[j*(.003+.002*t)+u*.01,.041+.026*sin(PI*t)+v*.004-.068*t*t-.001*j*j,-.012-(.103-abs(j)*.005)*t],amherst?0xe2150e:cap)
  }
  if(peacock)for(let i=-5;i<=5;i++){
    const end=[.011*i,.151-.0013*i*i,-.059]
    rod(head,[.003*i,.036,-.009],end,.0016,.0012,ink)
    oval(head,...end,.009,.016,.006,i%2?0x0da69c:0x0566d5)
  }
  if(parrot){
    loft(head,false,[[.032,0,.026,.022],[.05,-.002,.028,.025],[.067,-.01,.024,.022],[.078,-.025,.016,.018],[.083,-.043,.008,.014],[.083,-.055,.001,.001]],t=>macaw&&t>.57?ink:bill)
    oval(head,0,-.028,.052,.021,.019,.019,ink)
  }else{
    const L=iiwi?.111:kook?.089:magpie?.078:.048
    for(const lower of [0,1]){
      const rows=[]
      for(let i=0;i<=10;i++){
        const t=i/10, h=(1-t**1.5)*(iiwi?.005:kook?.015:.012)+.0005
        rows.push([.034+L*t,-.012-(iiwi?.067:.014)*t*t+h*(lower?-.62:.74),h*1.4,h*.68])
      }
      loft(head,false,rows,lower&&kook?ivory:bill,12)
    }
  }
  for(const sign of [-1,1]){
    const thigh=part(root),shin=part(root), toes=part(root)
    legs.push({thigh,shin,toes,sign})
    rod(thigh,[0,0,0],[0,-1,0],.029,.011,belly,10)
    rod(shin,[0,0,0],[0,-1,0],.009,.006,foot,10)
    oval(toes,0,.009,0,.008,.007,.011,foot,8)
    for(const side of [-1,0,1,2]){
      const end=side===2?[0,.004,-.04]:[side*.037,.004,side?.049:.071]
      rod(toes,[0,.011,0],end,.005,.003,foot)
      rod(toes,end,[end[0]*1.2,.001,end[2]*1.17],.003,.0004,0x403129)
    }
  }
  const material=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,map:plumage(T),specular:0x20212c,shininess:13,alphaTest:.38,alphaToCoverage:true})
  for(const [group,{p,c,uv,i,open}] of batches){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(c,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setIndex(i);geo.computeVertexNormals()
    if(open.length){
      const spread=geo.clone()
      spread.setAttribute('position',new T.Float32BufferAttribute(open,3))
      spread.computeVertexNormals()
      geo.morphAttributes.position=[spread.attributes.position]
      geo.morphAttributes.normal=[spread.attributes.normal]
    }
    group.add(new T.Mesh(geo,material))
  }
  batches.clear()
  function segment(obj,x,y,z,dy,dz){
    obj.position.set(x,y,z)
    obj.rotation.x=Math.atan2(-dz,-dy)
    obj.scale.y=Math.hypot(dy,dz)
  }
  let phase=0,prev=0
  function animate(t,speed=0,flying=0,calm=1,feed=0,rest=0){
    const walk=min(1,abs(speed)*9)*(1-flying)
    phase+=min(.1,max(0,t-prev))*min(3.7,abs(speed)/(.28*scale));prev=t
    const dip=silver?feed:calm*(game?1:iiwi?.43:.62)*(1-walk)*(1-flying)*max(0,cos((t%9-4)*.58))**15
    const peck=dip*(.88+.12*cos(t*13))
    const flap=calm*(1-rest)*(1-walk)*max(0,cos((t%12-7)*.5))**65
    const spread=flying+(1-flying)*flap*.74
    const sway=sin(phase*tau)*walk
    const y=hip+walk*.009*cos(phase*tau*2)+sin(t*3.7)*.002+flying*.038
    body.position.set(.009*sway,y,0)
    body.rotation.x=.407*peck-.08*flying-(parrot?.39:game?0:.14)*(1-flying)
    neck.rotation.x=-.18*(1-calm)+(peacock?1.12:1.46)*peck+.063*sway+.33*flying+(parrot?.34:game?0:.13)*(1-flying)
    head.rotation.x=-.92*peck-.05*sway-.23*flying+.074*sin(3.9*t)
    head.rotation.y=(.63*Math.tanh(2.5*sin(t*1.1))+.17*sin(t*3.2))*(1-peck)*(1-.85*flying)
    head.rotation.z=.106*sin(t*2.97)
    if(silver){
      neck.rotation.x-=.25*rest+.13*(1-calm)
      head.rotation.y+=(1.48-head.rotation.y)*rest
      head.rotation.x+=.42*rest
    }
    tail.rotation.y=.07*sin(t*1.9)+.055*sway
    tail.rotation.x=.028*sin(t*2.5)-.19*peck+.19*flying+(parrot?.39:game?0:.115)*(1-flying)
    if(silver)tail.children[0].morphTargetInfluences[0]=.29+.19*sin(t*1.9-.8)+.23*walk*(1+sin(phase*tau-.65))
    for(const w of wings){
      w.rotation.z=w.scale.x*spread*(.2+.98*sin(t*(game?23:32)))
      w.children[0].morphTargetInfluences[0]=spread
    }
    for(const {thigh,shin,toes,sign} of legs){
      const a=(phase+(sign>0?.5:0))%1, lift=max(0,-sin(tau*a))
      const x=sign*.044, toeY=.052*lift*walk+.129*flying, toeZ=.074*cos(a*tau)*walk-.118*flying
      const jointY=.102+toeY*.49,jointZ=-.061+toeZ*.47
      toes.position.set(x,toeY,toeZ)
      segment(thigh,x,y,.014,jointY-y,jointZ-.014)
      segment(shin,x,jointY,jointZ,toeY+.011-jointY,toeZ-jointZ)
    }
    return peck
  }
  animate(0)
  return {root,animate}
}
