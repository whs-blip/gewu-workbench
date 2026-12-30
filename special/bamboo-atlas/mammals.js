// Long tapered fibres are blended over a solid, directionally combed undercoat.
// Cache the texels only. Each encounter can dispose its own GPU resources.
let undercoat, guard
function pelage(T) {
  if (!undercoat) {
    let seed=6127
    const rand=()=> (seed=seed*16807%2147483647)/2147483647
    const {sin,cos,min,max,abs}=Math, N=512
    undercoat=new Uint8Array(N*N*4).fill(255)
    const noise=Float32Array.from({length:N*N},rand)
    function strand(x,y) {
      const a=Math.floor(x)&511,b=Math.floor(y)&511,k=x-Math.floor(x),t=y-Math.floor(y)
      const row=j=>noise[j*N+a]*(1-k)+noise[j*N+((a+1)&511)]*k
      return row(b)*(1-t)+row((b+1)&511)*t
    }
    for(let y=20;y<N;y++)for(let x=0;x<N;x++){
      const u=x/512*Math.PI*2
      const q=x+3.1*sin(y*.043+4*u)+1.5*cos(y*.096-6*u)
      const tint=116+105*strand(q,y/10)+63*strand(q*.25,y/27)+27*rand()
      const i=(y*N+x)*4
      undercoat[i]=undercoat[i+1]=undercoat[i+2]=min(255,tint)
    }
    guard=new Uint8Array(128*128*4).fill(209)
    for(let i=3;i<guard.length;i+=4)guard[i]=0
    for(let i=0;i<45;i++){
      const base=8+112*rand(),bend=(rand()-.5)*21,phase=rand()*6.28
      const width=1.25+rand()*2.12,end=rand()*.54+.43,k=rand()*.34+.66
      for(let y=0;y<128*end;y++){
        const t=y/128, age=t/end
        const x=base+(64-base)*t*.18+bend*t*t+1.1*sin(t*6+phase)
        const r=width*(1-age*.73)
        for(let f=max(0,Math.floor(x-r));f<=min(127,x+r);f++){
          const j=(128*y+f)*4
          const a=(1-abs(f-x)/r)*min(1,(1-age)*4,age*9)*(1-.32*age)
          if(a<=0)continue
          guard[j]=guard[j+1]=guard[j+2]=min(255,255*k*(.89+.21*age))
          guard[j+3]+=a*(197-guard[j+3])
        }
      }
    }
  }
  function layer(data,n,soft){
    const map=new T.DataTexture(data,n,n)
    map.magFilter=T.LinearFilter
    map.minFilter=T.LinearMipmapLinearFilter
    map.generateMipmaps=true;map.needsUpdate=true
    const mat=new T.MeshLambertMaterial({map,vertexColors:true,transparent:soft,depthWrite:!soft})
    mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        float coatSheen=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
        outgoingLight+=coatSheen*(.026*sqrt(max(outgoingLight,vec3(.0)))+.073*outgoingLight);
        #include <opaque_fragment>`)
    }
    return mat
  }
  return [layer(undercoat,512,false),layer(guard,128,true)]
}

// Sections for the torso are [forward, height, half width, half height].
// Limbs use a moving frame along a spine of [x, y, z, radius, depth].
export function mammal(T, type) {
  const {sin,cos,PI,abs,max,min}=Math, tau=2*PI, V=T.Vector3
  const panda=type==='panda', tapir=type==='tapir', pudu=type==='pudu'
  const deer=pudu||type==='deer', roo=type==='wallaby'
  const squirrel=!panda&&!tapir&&!deer&&!roo
  const col={panda:0xded3bf,tapir:0x534740,deer:0x9c6c47,pudu:0x834932,
    plantain:0x776449,red:0x9a4c25,douglas:0x655748,wallaby:0xb39571}[type]
  const dark=0x212123,white=0xede6d6,nose=0x18171b
  const belly=type==='plantain'?0xc86b30:type==='douglas'?0xdb8b30:pudu?0x945c3b:tapir?0x5a5048:white
  const fur=panda?.046:tapir?.009:.019
  let seed=452
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  const palette=new Map(),parts=new Map()
  const layers=pelage(T)
  const batch=()=>({p:[],n:[],c:[],uv:[],idx:[]})
  function group(parent,x=0,y=0,z=0){
    const node=new T.Group()
    node.position.set(x,y,z);parent.add(node)
    return node
  }
  const root=new T.Group(),body=group(root)
  function patch(parent,rows,cols,at,paint,length,flow){
    if(!parts.has(parent))parts.set(parent,[batch(),batch()])
    const [skin,pile]=parts.get(parent),base=skin.p.length/3
    const points=[],coats=[]
    for(let i=0;i<=rows;i++){
      const t=i/rows
      for(let j=0;j<cols;j++){
        const a=j*tau/cols, pt=at(t,cos(a),sin(a))
        points.push(pt)
        const hex=typeof paint==='function'?paint(pt.x,pt.y,pt.z,t,cos(a),sin(a)):paint
        if(!palette.has(hex))palette.set(hex,new T.Color(hex))
        coats.push(palette.get(hex))
      }
    }
    const normals=[]
    function vertex(out,v,m,color,k,u,w){
      out.p.push(v.x,v.y,v.z);out.n.push(m.x,m.y,m.z)
      out.c.push(color.r*k,color.g*k,color.b*k)
      out.uv.push(u,w)
    }
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
      const a=i*cols+j%cols,b=i*cols+(j+1)%cols
      const tangent=new V().subVectors(points[b],points[i*cols+(j+cols-1)%cols])
      const axis=new V().subVectors(points[i===rows?a:a+cols],points[i?a-cols:a])
      const m=tangent.cross(axis).normalize()
      if(j<cols)normals.push(m)
      const p=points[a],ao=.91+.16*m.y+.042*sin(34*p.x+21*p.z+7*p.y)
      vertex(skin,p,m,coats[a],length?ao:.95+.05*m.y,j/cols,length?.045+.95*i/rows:.009)
      const k=base+i*(cols+1)+j
      if(i<rows&&j<cols)skin.idx.push(k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1)
    }
    if(!length)return
    const density=squirrel?8800:panda?1820:tapir?680:1420
    for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
      const a=i*cols+j,b=i*cols+(j+1)%cols,d=a+cols,e=b+cols
      const area=new V().subVectors(points[d],points[a]).cross(new V().subVectors(points[b],points[a])).length()
      let count=area*density+rand()
      while(count-->1){
        const f=rand(),g=rand()
        const pos=points[a].clone().lerp(points[b],f).lerp(points[d].clone().lerp(points[e],f),g)
        const n=normals[a].clone().lerp(normals[b],f).lerp(normals[d].clone().lerp(normals[e],f),g).normalize()
        const dir=flow?new V(...flow):new V().subVectors(points[d],points[a]).normalize()
        const wave=sin(32*pos.y+17*pos.z+15*pos.x)
        dir.x+=.16*wave+.28*(rand()-.5)
        dir.y+=.16*(rand()-.5)
        if(panda&&flow){
          // The cheek tufts fan out from the muzzle. Body fur falls down the flanks.
          dir.x+=pos.x*(parent===head?5.8:1.1)
          dir.y-=.54*abs(n.x)
        }
        dir.addScaledVector(n,-dir.dot(n)).normalize()
        const across=new V().crossVectors(dir,n).normalize()
        const color=coats[(g<.5?0:cols)+(f<.5?a:b)]
        const shade=(.88+.14*n.y+.045*wave)*(.91+rand()*.18)
        const size=length*(.76+.47*rand()+(panda?.18*wave:0)), width=size*(.29+rand()*.17)
        const mirror=rand()<.5
        // Blend a layer of short tapered strands over the longer guard hair.
        for(const t of [0,.48,1]){
          const lift=(.92*t-.53*t*t-.024)*(squirrel?1.33:panda?1.21:1)
          const pt=pos.clone().addScaledVector(n,size*lift).addScaledVector(dir,t*size)
          const m=n.clone().addScaledVector(dir,.24*t-.08).normalize()
          const k=pile.p.length/3
          for(const side of [-1,1]){
            const v=pt.clone().addScaledVector(across,side*width*(1-.24*t))
            vertex(pile,v,m,color,shade*(.95+.52*t),Number(mirror===(side>0)),t)
          }
          if(t)pile.idx.push(k-2,k-1,k,k,k-1,k+1,k,k-1,k-2,k+1,k-1,k)
        }
      }
    }
  }
  function oval(parent,x,y,z,rx,ry,rz,paint,fluff=0,roll=0,cols=16){
    patch(parent,cols/2,cols,(t,u,v)=>{
      const r=max(.003,sin(t*PI)),a=u*rx*r,b=v*ry*r
      return new V(x+a*cos(roll)-b*sin(roll),y+a*sin(roll)+b*cos(roll),z-rz*cos(t*PI))
    },paint,fluff,[0,-.5,-1])
  }
  function sweep(parent,sections,paint,hair=0,sides=14,axial=false){
    const xyz=sections.map(r=>axial?new V(0,r[1],r[0]):new V(...r))
    const path=new T.CatmullRomCurve3(xyz)
    const frame=[],steps=(sections.length-1)*4
    for(let i=0;i<=steps;i++){
      const t=i/steps, k=min(sections.length-2,Math.floor(i/4)),f=i/4-k
      const p=path.getPoint(t),z=axial?new V(0,0,1):path.getTangent(t)
      const y=new V().crossVectors(z,new V(1,0,0)).normalize(),x=new V().crossVectors(y,z)
      function radius(offset){
        const get=j=>sections[max(0,min(sections.length-1,j))][offset]??sections[max(0,min(sections.length-1,j))][3]
        const s=get(k),v=get(k+1)
        return max(.00015,s+(v-s)*f*f*(3-2*f)+.5*f*(1-f)*((1-f)*(v-get(k-1))-f*(get(k+2)-s)))
      }
      frame.push([p,x.multiplyScalar(radius(axial?2:3)),y.multiplyScalar(radius(axial?3:4))])
    }
    patch(parent,steps,sides,(t,u,v)=>{
      const [p,x,y]=frame[Math.round(t*steps)]
      return p.clone().addScaledVector(x,u).addScaledVector(y,v)
    },paint,hair,axial?[0,-.52,-1]:null)
  }
  const skin=(node,sections,paint,hair=fur,sides=36)=>sweep(node,sections,paint,hair,sides,true)
  const sides=[-1,1]
  let head,neck,tail
  const ears=[]
  function eyes(x,y,z,r){
    for(const s of sides){
      oval(head,s*x,y,z,r*1.13,r*.98,r*.91,0x3e291d,0,-s*.16)
      oval(head,s*(x+r*.18),y,z+r*.19,r*.93,r*.85,r*.87,0x0b0a09)
      oval(head,s*(x+r*.47),y+r*.37,z+r*.93,r*.185,r*.16,r*.15,0xf7f8ed,0,0,8)
    }
  }
  function snout(y,z,w){
    oval(head,0,y,z,w,w*.57,w*.55,nose)
    for(const s of sides){
      oval(head,s*w*.58,y+w*.05,z+w*.416,w*.245,w*.14,w*.096,0x040307,0,s*.4)
      sweep(head,[[0,y-w*.35,z+w*.24,w*.038],[0,y-w*.89,z+w*.16,w*.04],[s*w*.62,y-w*.99,z-w*.06,w*.043],[s*w*1.21,y-w*.78,z-w*.54,.0002]],dark,0,6)
    }
  }
  function ear(s,x,y,z,w,h,angle,coat,inside,point=.02){
    const e=group(head,x*s,y,z)
    ears.push({e,s,angle})
    e.rotation.y=s*.34
    sweep(e,[[0,-h*.13,0,w*.47,w*.28],[0,h*.4,0,w,w*.52],[0,h*.79,0,w*.77,w*.38],[0,h,-h*.08,w*point,w*.04]],coat,fur*.6,18)
    oval(e,0,h*.47,w*.355,w*.66,h*.39,w*.197,inside)
  }
  if(panda){
    skin(body,[[-.72,.46,0,0],[-.64,.48,.18,.215],[-.48,.49,.255,.285],[-.29,.49,.267,.27],[-.03,.481,.25,.255],[.16,.51,.245,.275],[.32,.53,.237,.246],[.445,.565,.196,.172],[.54,.55,0,0]],
      (x,y,z)=>{
        const shoulder=.015+.13*(y-.48)+.024*sin(y*16+x*8)+.009*cos(81*y+49*x)-z
        const hip=.1*(((z+.43)/.20)**2+((y-.28)/.18)**2-1)
        const edge=min(shoulder,hip)
        return edge<-.008?dark:edge<.008?0x48403a:edge<.023?0xad9f89:y<.32?0xc6b99c:col
      },fur,72)
    oval(body,0,.52,-.671,.082,.078,.094,0xc4b791,fur)
    head=group(body,0,.577,.497)
    skin(head,[[-.189,.04,0,0],[-.125,.042,.18,.174],[-.045,.033,.226,.211],[.044,.014,.238,.203],[.117,-.004,.201,.163],[.148,-.017,.164,.135],[.17,-.036,.132,.113],[.192,-.062,.108,.096],[.244,-.076,.081,.065],[.271,-.081,0,0]],
      (x,y,z)=>{
        const a=abs(x)-.11,b=y+.006
        const mask=((a*.85+b*.52)/.051)**2+((b*.85-a*.52)/.077)**2
        if(z>.067&&mask<1.15)return mask<.86?0x232124:mask<1?0x554e49:0xb9afa1
        return y<-.145?0xcfbea2:white
      },.025,112)
    for(const s of sides){
      ear(s,.147,.149,-.025,.072,.138,.51,dark,0x17161a,.26)
      oval(head,s*.049,-.087,.213,.056,.046,.049,0xe0d5bf,.006)
      for(let j=0;j<5;j++) {
        const x=.061+j*.007,y=-.073-.01*(j%3),z=.257-.003*j
        sweep(head,[[s*x,y,z,.00086],[s*(x+.04),y+.004,z+.008,.00056],[s*(x+.075),y-.013+.008*j,z+.016,.00015]],0x978672,0,5)
      }
    }
    eyes(.088,.021,.17,.019)
    snout(-.052,.254,.054)
  }else if(tapir){
    skin(body,[[-.92,.56,0,0],[-.82,.585,.22,.311],[-.56,.61,.319,.385],[-.28,.567,.32,.367],[.08,.544,.29,.349],[.35,.559,.26,.32],[.57,.589,.18,.231],[.72,.573,0,0]],col)
    head=group(body,0,.618,.555)
    skin(head,[[-.191,.05,0,0],[-.082,.076,.143,.186],[.08,.048,.182,.211],[.23,-.005,.153,.185],[.33,-.051,.136,.136],[.453,-.11,.104,.114],[.531,-.157,.076,.09],[.548,-.206,.042,.053],[.555,-.225,0,0]],(x,y,z)=>y<-.135&&z<.46?0x9e917b:col)
    for(const s of sides)ear(s,.11,.165,.026,.067,.169,.55,(x,y)=>y>.12?white:dark,0x776253,.25)
    sweep(head,[[0,.156,-.406,.001],[0,.224,-.202,.044],[0,.277,.018,.049],[0,.242,.128,.01],[0,.192,.191,.001]],0x2c2520,.018)
    eyes(.142,.024,.244,.019)
    for(const s of sides){
      oval(head,s*.02,-.206,.548,.013,.019,.008,nose)
      sweep(head,[[s*.126,-.125,.34,.001],[s*.109,-.148,.419,.006],[s*.075,-.177,.476,.003]],nose)
    }
    tail=group(body,0,.715,-.869)
    sweep(tail,[[0,0,0,.018],[0,-.1,-.068,.021],[0,-.182,-.067,.015],[0,-.202,-.06,.001]],col,.011)
  }else if(deer){
    if(pudu)body.scale.set(.57,.49,.54)
    skin(body,[[-.662,.62,0,0],[-.53,.645,.17,.229],[-.384,.664,.195,.242],[-.18,.63,.18,.212],[.15,.628,.203,.25],[.343,.638,.199,.256],[.478,.659,.136,.174],[.547,.686,.002,.002]],
      (x,y,z)=>y<.451?belly:y>.83?0x733e26:col)
    neck=group(body,0,.69,.342)
    sweep(neck,[[0,-.034,-.01,.005],[0,.061,.04,.153],[0,.13,.09,.148],[0,.289,.183,.112],[0,.411,.253,.097],[0,.462,.273,.066]],(x,y,z,t,u,v)=>v<-.76?belly:col,.014,28)
    head=group(neck,0,.425,.268)
    skin(head,[[-.12,.022,0,0],[-.062,.045,.096,.116],[.045,.018,.125,.157],[.132,-.001,.104,.12],[.225,-.05,.069,.084],[.31,-.08,.057,.061],[.348,-.078,.001,.003]],(x,y,z)=>y<-.092||(!pudu&&y>.015&&y<.072&&z>.071&&z<.16)?belly:z>.265?0x714128:col,.008)
    eyes(.102,.019,.119,.021)
    snout(-.066,.329,.057)
    for(const s of sides){
      ear(s,.071,.114,-.037,pudu?.067:.061,pudu?.157:.208,.82,col,0xe0c6ab)
      if(!pudu){
        sweep(head,[[s*.046,.128,.023,.023],[s*.089,.236,.018,.019],[s*.178,.338,-.011,.017],[s*.219,.368,.138,.013],[s*.186,.371,.254,.001]],0xb79b6b)
        for(let k=0;k<3;k++){
          const x=[.077,.172,.216][k],y=[.203,.332,.369][k],z=[.021,-.011,.131][k]
          sweep(head,[[s*x,y,z,.013],[s*(x-.005),y+.069,z+.005,.009],[s*(x-.03),y+.13,z+.04,.001]],0xcbb389,0,9)
        }
      }
    }
    tail=group(body,0,.793,-.582)
    sweep(tail,[[0,0,0,.037],[0,-.092,-.089,.062],[0,-.219,-.111,.046],[0,-.255,-.104,.001]],(x,y,z,t,u,v)=>v>.15?belly:col,.022)
    if(pudu)tail.scale.setScalar(.33)
  }else if(roo){
    skin(body,[[-.398,.366,0,0],[-.316,.386,.145,.19],[-.169,.409,.186,.237],[.002,.458,.15,.194],[.118,.554,.115,.156],[.231,.619,.076,.104],[.279,.658,0,0]],(x,y,z)=>y<.4+.53*z?0xd9c8a4:col)
    neck=group(body,0,.548,.119)
    sweep(neck,[[0,-.046,-.053,.112],[0,.118,.076,.085],[0,.218,.122,.063],[0,.257,.131,.037]],(x,y,z,t,u,v)=>v<-.5?0xe1cda3:col,.012,24)
    head=group(neck,0,.216,.15)
    skin(head,[[-.097,0,0,0],[-.051,.022,.081,.097],[.023,.011,.092,.102],[.094,-.021,.066,.063],[.173,-.031,.047,.05],[.201,-.036,0,0]],
      (x,y,z)=>y<-.045||abs(y+.011+z*.18)<.012?0xe6d3b8:y<.006?0x63462c:col,.007)
    eyes(.077,.025,.052,.016)
    snout(-.02,.181,.036)
    for(const s of sides){
      ear(s,.044,.089,-.032,.034,.17,.29,(x,y)=>y>.129?dark:col,0xb79885)
      sweep(body,[[s*.082,.558,.153,.043],[s*.106,.434,.104,.034],[s*.099,.352,.208,.024],[s*.083,.296,.245,.015],[s*.064,.284,.255,.007]],(x,y)=>y<.345?dark:col,.006)
    }
    tail=group(body,0,.356,-.3)
    sweep(tail,[[0,0,0,.099],[0,-.193,-.18,.071],[0,-.296,-.353,.045],[0,-.314,-.527,.024],[0,-.325,-.724,.001]],(x,y,z)=>z<-.545?0x41372a:col,.009)
  }else{
    const stripe=type==='plantain',tuft=type==='red'
    skin(body,[[-.206,.123,.001,.001],[-.164,.134,.075,.102],[-.077,.146,.088,.113],[.019,.157,.077,.087],[.104,.175,.062,.076],[.16,.196,.04,.051],[.177,.203,0,0]],
      (x,y,z,t,u,v)=>v<-.44?belly:!tuft&&v<-.266?dark:stripe&&v<-.115?0xf7d98a:col,.011,42)
    head=group(body,0,.205,.162)
    skin(head,[[-.082,.005,0,0],[-.045,.013,.063,.069],[.006,.005,.072,.078],[.059,-.009,.053,.051],[.098,-.023,.031,.032],[.118,-.021,0,0]],
      (x,y,z)=>y<-.039?belly:abs(y-.01)<.013&&z>.015?0xc49770:col,.006)
    for(const s of sides){
      ear(s,.042,.053,-.027,.022,tuft?.077:.055,.255,col,0xb67765)
      if(tuft)sweep(head,[[s*.053,.096,-.031,.018],[s*.06,.143,-.04,.011],[s*.059,.178,-.06,.001]],0x6b2e18,.021)
      for(let j=0;j<3;j++)sweep(head,[[s*.026,-.028,.093,.00065],[s*.063,-.017-j*.009,.115,.0005],[s*.104,-.012-j*.02,.12,.00012]],0xc6b08e,0,5)
    }
    eyes(.057,.012,.046,.013)
    snout(-.014,.111,.012)
    tail=group(body,0,.133,-.174)
    sweep(tail,[[0,0,0,.037],[0,.048,-.126,.057],[0,.206,-.186,.074],[0,.342,-.136,.08],[0,.409,-.037,.071],[0,.38,.072,.049],[0,.318,.098,.014]],
      (x,y,z,t,u,v)=>tuft?(t>.95?0xd58a53:0x8b3e21):rand()<.45?0x84725e:0x615241,.057,36)
  }
  // Hip height, lateral spacing, stride joint positions, segment lengths, thigh, wrist, pad height.
  const [hip,x,rear,front,u,l,w,ankle,pad]=panda?[.509,.14,-.436,.261,.253,.245,.115,.068,.061]:
    tapir?[.57,.163,-.568,.335,.31,.29,.126,.067,.064]:
    deer?[.674,.121,-.424,.332,.34,.355,.093,.026,.038]:
    roo?[.384,.116,-.195,0,.263,.247,.117,.033,.035]:
    [.148,.051,-.107,.099,.088,.084,.041,.013,.014]
  const legs=[]
  for(const s of sides)for(const hind of (roo?[true]:[false,true])){
    const h=group(body,x*s,hip,hind?rear:front)
    const k=group(h,0,-u,0),paw=group(k,0,-l,0)
    const color=panda?dark:col
    const r=hind?w:w*.83
    sweep(h,[[0,r*1.33,0,.002],[0,r*.86,0,r*.74,r],[0,0,0,r,r*1.21],[0,-u*.56,.01,r*.93,r*1.15],[0,-u,0,(r+ankle)*.49],[0,-u-ankle*1.33,0,.001]],color,fur*.7,20)
    sweep(k,[[0,ankle*1.65,0,.001],[0,.012,0,(r+ankle)*.47],[0,-l*.32,0,ankle*1.31],[0,-l*.86,0,ankle*.86],[0,-l,0,ankle*.79],[0,-l-pad*.75,0,.002]],color,fur*.44)
    if(deer){
      for(const dir of sides)oval(paw,dir*.015,0,.019,.017,pad,.056,0x32261f)
    }else{
      const foot=roo?.182:squirrel?(hind?.059:.033):panda?.118:.107
      oval(paw,0,0,foot*.51,ankle*1.2,pad,foot,color,fur*.27)
      for(let j=-1;j<=1;j++)oval(paw,j*ankle*.58,-pad*.29,foot*(1.31-.123*abs(j)),ankle*.393,pad*.44,foot*.238,squirrel?0x714022:tapir?0x978773:0x302c29,0,0,10)
    }
    legs.push({h,k,paw,hind,s})
  }
  for(const [parent,batches] of parts)for(const [i,{p,n,c,uv,idx}] of batches.entries()){
    if(!idx.length)continue
    const g=new T.BufferGeometry()
    for(const [name,array] of [['position',p],['normal',n],['color',c]])g.setAttribute(name,new T.Float32BufferAttribute(array,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(idx)
    parent.add(new T.Mesh(g,layers[i]))
  }
  parts.clear()
  let phase=0,last=0
  function animate(t,speed=0,flight=0,calm=1,feed=0){
    const dt=min(.12,max(t-last,0));last=t
    const pace=min(1,abs(speed)/(squirrel?.28:.45))
    phase+=tau*dt*abs(speed)/(squirrel?.29:pudu?.38:roo?.63:.76)
    const stride=squirrel?.051:roo?.105:.149
    const rise=roo?max(0,sin(phase))*.128*pace:hip*.023*pace*sin(2*phase)
    const sniff=panda?feed*(.96+.04*sin(t*9)):calm*(.5+.5*sin(t*1.18-1.55))**3*(1-.84*pace)
    const sit=squirrel?sniff*.75:0
    body.rotation.x=-sit
    body.position.y=rise*body.scale.y-rear*sin(sit)+hip*(1-cos(sit))
    body.position.x=.027*hip*sin(phase)*pace
    for(const {h,k,paw,hind,s} of legs){
      const a=phase+(s===1?PI:0)+(hind?0:PI*.84)
      const y=hip-pad+rise-(roo?rise*1.32:pace*stride*.55*max(0,sin(a)))
      const z=roo?-.07+pace*.078*cos(phase):stride*pace*cos(a)
      const bend=(hind?1:-1)*Math.acos(max(-1,min(1,(y*y+z*z-u*u-l*l)/(2*u*l))))
      h.rotation.x=Math.atan2(-z,y)-Math.atan2(l*sin(bend),u+l*cos(bend))+(hind?sit:-sit*.44)
      k.rotation.x=bend
      paw.rotation.x=-h.rotation.x-bend+(hind?sit:sit*1.53)
    }
    if(neck)neck.rotation.x=(roo?.53:1.735)*sniff+.016*sin(2*phase)*pace
    head.position.y=(panda?.577-.14*sniff+.055*(1-calm):tapir?.618-.089*sniff:deer?.425:roo?.216:.205)+sin(t*2)*hip*.009
    head.rotation.x=-.14*(1-calm)+sin(2*phase)*.04*pace+.036*sin(2.56*t)+(panda?.64:deer?-.675:tapir?.53:roo?.1:.2)*sniff+sit
    head.rotation.y=(.29*sin(1.37*t)+.199*sin(.76*t))*(1-.7*pace)*(1-sniff)
    head.rotation.z=.049*sin(t*1.8)
    for(const {e,s,angle} of ears)e.rotation.z=-s*(angle-.12*(1-calm)+.2*max(0,sin(t*3.16+s))**19)
    if(tail){
      tail.rotation.y=(squirrel?.28:roo?.066:.32)*sin(t*2.26)
      tail.rotation.x=squirrel?sit*.5+.14*sin(t*3)+.27*pace:roo?-.08*rise:.115*sin(t*3.45)
    }
    return sniff
  }
  animate(0)
  return {root,animate}
}
