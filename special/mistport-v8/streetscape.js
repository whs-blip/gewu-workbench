import * as T from './three.js'

function lettering() {
  if(typeof document==='undefined')return null
  const canvas=document.createElement('canvas')
  canvas.width=2048;canvas.height=1024
  const c=canvas.getContext('2d')
  if(!c)return null
  c.textAlign='center';c.textBaseline='middle'
  c.fillStyle='#0d1923';c.fillRect(0,0,2048,1024)
  c.lineWidth=5;c.strokeStyle='#e68a42';c.strokeRect(9,9,2030,494)
  c.strokeStyle='#358b8d';c.strokeRect(23,23,2002,466)
  c.font='bold 323px "Noto Serif CJK TC","Songti TC","STSong",serif'
  c.shadowBlur=42;c.shadowColor='#ff4a24'
  for(const [i,ch] of [...'霧港夜市'].entries()){
    const x=402+i*416
    c.strokeStyle='#fc623c';c.lineWidth=10;c.strokeText(ch,x,209)
    c.fillStyle='#ffeabb';c.fillText(ch,x,209)
  }
  c.font='bold 57px sans-serif';c.fillStyle='#fea26a';c.shadowBlur=8
  c.fillText('M I S T   P O R T     /     N I G H T   M A R K E T',1024,433)
  c.shadowBlur=0
  const labels=['魚 蛋   ·   燒 賣','冰 涼 飲 品','雲 吞   ·   熱 湯','循 環 回 收']
  labels.forEach((text,i)=>{
    const x=i%2*1024,y=512+Math.floor(i/2)*256
    c.fillStyle=['#8b160d','#175868','#903024','#17353d'][i];c.fillRect(x,y,1024,256)
    c.strokeStyle='#fcc485';c.lineWidth=4;c.strokeRect(x+12,y+12,1000,232)
    c.fillStyle='#ffeac1';c.font='bold 141px "Songti TC",serif'
    c.fillText(text,x+512,y+124)
  })
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return map
}

const finishVS=`
  attribute vec4 coat;
  varying vec4 paint;
  varying vec2 st;
  varying vec3 n,p,v;
  uniform float time;
  void main(){
    paint=coat;st=uv;n=normal;p=position;
    if(coat.a>1.5 && coat.a<2.9){
      p.x+=.058*sin(time*1.4+p.z*.2+p.x*.32);
      p.z+=.053*cos(time*1.02+p.x*.4);
    }
    vec4 wp=modelMatrix*vec4(p,1.);
    v=cameraPosition-wp.xyz;
    gl_Position=projectionMatrix*viewMatrix*wp;
  }`
const finishFS=`
  uniform sampler2D signs;
  varying vec4 paint;
  varying vec2 st;
  varying vec3 n,p,v;
  float rand(vec2 q){
    vec3 a=fract(q.xyx*vec3(.1031,.103,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  void main(){
    vec3 N=normalize(n), V=normalize(v);
    vec3 rgb=paint.rgb;
    if(paint.a>2.9){
      rgb*=texture2D(signs,st).rgb;
    }else if(paint.a>1.6 && paint.a<2.4){
      float k=pow(max(.0,dot(V,N)),1.65);
      float rib=pow(.5+.5*cos(st.y*101.),4.);
      float paper=.05*rand(floor(st*262.));
      rgb=mix(rgb*.23,rgb+vec3(.46,.067,.004),k)*(.92-.39*rib+paper);
      rgb+=vec3(.68,.084,.012)*pow(k,7.);
    }else if(paint.a<.5 || paint.a>2.4){
      vec3 R=reflect(-V,N);
      float f=pow(max(0.,1.-clamp(dot(V,N),0.,1.)),4.);
      vec2 surf=abs(N.x)>.7?p.zy:abs(N.y)>.7?p.xz:p.xy;
      float rust=rand(floor(surf*72.));
      vec3 cool=vec3(.12,.52,.74), warm=vec3(1.,.38,.106);
      vec3 tone=mix(cool,warm,.5+.5*cos(p.z*.39+.21*p.x));
      float glow=smoothstep(.74,1.,abs(R.x))*(.55+.44*sin(7.*R.y+R.z*18.));
      float sheen=pow(max(R.y,.0),12.)*.32+pow(max(0.,abs(R.z)),22.)*.13;
      float grain=.71+.19*rust+.09*rand(floor(surf*13.));
      rgb*=grain*(.23+.27*max(N.y,0.)+tone*.34);
      rgb+=(tone*(.096*glow+sheen+.11*f)+cool*(.028+.038*grain))*grain;
      rgb*=.26+.74*smoothstep(0.,.42,p.y);
    }
    float fog=1.-exp(-.000086*dot(v,v));
    gl_FragColor=vec4(mix(rgb,vec3(.023,.063,.089),fog),1.);
  }`

export function streetscape(parent) {
  const obstacles=[],halos=[],vapors=[],time={value:0}
  const coords=[],normals=[],indices=[],uvs=[],coats=[]
  const iron=[.025,.038,.045,0], steel=[.14,.215,.244,0], jade=[.026,.21,.194,0],
    red=[.48,.037,.018,0],gold=[.72,.306,.074,0],oak=[.29,.11,.037,0],
    amber=[2.12,.69,.13,1],ruby=[2.4,.048,.013,1],ice=[.12,1.54,1.96,1],milk=[1.42,1.14,.77,1]
  const unit=new T.BoxGeometry(),panel=new T.PlaneGeometry(),bulb=new T.SphereGeometry(1,12,10)
  const cylinders=new Map(),m=new T.Matrix4(),rot=new T.Quaternion(),vec=new T.Vector3(),scale=new T.Vector3()
  const normalMatrix=new T.Matrix3(),axis=new T.Vector3(0,1,0),euler=new T.Euler()
  function piece(g,x,y,z,w,h,d,c,q,rect) {
    m.compose(vec.set(x,y,z),q,scale.set(w,h,d));normalMatrix.getNormalMatrix(m)
    const start=coords.length/3,{position:p,normal:n,uv}=g.attributes
    for(let i=0;i<p.count;i++){
      vec.fromBufferAttribute(p,i).applyMatrix4(m)
      coords.push(vec.x,vec.y,vec.z)
      vec.fromBufferAttribute(n,i).applyMatrix3(normalMatrix).normalize()
      normals.push(vec.x,vec.y,vec.z);coats.push(...c)
      const u=uv.getX(i),v=uv.getY(i)
      if(rect)uvs.push(rect[0]+u*rect[2],rect[1]+v*rect[3])
      else uvs.push(u,v)
    }
    for(const k of g.index.array)indices.push(start+k)
  }
  const box=(x,y,z,w,h,d,c,rx=0,ry=0,rz=0)=>piece(unit,x,y,z,w,h,d,c,rot.setFromEuler(euler.set(rx,ry,rz)))
  const label=(x,y,z,w,h,ry,id,bright=1)=>piece(panel,x,y,z,w,h,1,[bright,bright,bright,3],rot.setFromAxisAngle(axis,ry),
    id<0?[0,.5,1,.5]:[id%2*.5,id<2?.25:0,.5,.25])
  function pipe(a,b,r,c,segments=8) {
    if(!cylinders.has(segments))cylinders.set(segments,new T.CylinderGeometry(1,1,1,segments))
    const [x,y,z]=a,[X,Y,Z]=b
    vec.set(X-x,Y-y,Z-z)
    const h=vec.length()
    piece(cylinders.get(segments),(x+X)/2,(y+Y)/2,(z+Z)/2,r,h,r,c,rot.setFromUnitVectors(axis,vec.normalize()))
  }
  const post=(x,y,z,r,h,c,n)=>pipe([x,y-h/2,z],[x,y+h/2,z],r,c,n)
  const stop=(x,z,w,d)=>obstacles.push({x,z,w,d})
  function lamp(x,y,z,r){
    piece(bulb,x,y,z,r,r*1.18,r,[1.73,.017,.005,2],rot.identity())
    for(const s of [-1,1])post(x,y+s*r*1.11,z,.49*r,.2*r,[.34,.1,.025,2.5])
    post(x,y-1.51*r,z,.12*r,.62*r,[.84,.19,.01,2.5],5)
    halos.push([x,y,z,3.7*r,.63,.018,.008])
  }

  // Copper brackets and upturned double eaves over the north end of the market.
  const Z=-32
  for(const s of [-1,1]) {
    const x=s*6.39
    stop(x,Z,.54,.56)
    box(x,.19,Z,1.07,.38,1.12,iron)
    box(x,.59,Z,.86,.48,.88,steel)
    post(x,4.97,Z,.305,8.56,red,16)
    for(const y of [.84,1.06,5.82,6.03,7.74,8.05]){
      post(x,y,Z,.372,.14,gold,16)
      post(x,y+.064,Z,.381,.02,amber,16)
    }
    for(const f of [-1,1]){
      box(x,3.43,Z+.307*f,.035,4.21,.027,ruby)
      box(x*.9,6.71,Z+.39*f,2.55,.22,.23,red,0,0,s*.84)
      for(let i=0;i<4;i++){
        box(x,7.76+i*.25,Z+f*.39,1.23+i*.53,.16,.84,i%2?gold:jade)
        box(x,7.78+i*.25,Z+f*.84,.54+i*.41,.046,.04,i%2?ice:amber)
      }
      label(0,7.19,Z+.461*f,8.6,2.145,f>0?0:Math.PI,-1,1.9)
      for(const y of [6.04,8.34])box(0,y,Z+.45*f,10.81,.041,.08,amber)
    }
    for(let i=0;i<3;i++){
      const u=(4.72+i*.58)*s,y=7.3+.23*i
      post(u,(8.42+y)/2,Z,.016,8.42-y,iron)
      lamp(u,y,Z,.277)
    }
  }
  box(0,7.21,Z,8.86,2.32,.89,iron)
  box(0,5.88,Z,13.84,.32,.82,jade)
  box(0,5.695,Z,13.9,.048,.77,ice)
  box(0,8.49,Z,14.19,.34,.93,red)
  for(let i=-17;i<=17;i++){
    const x=i*.424,lift=1.09*Math.pow(Math.abs(x)/7.5,6)
    const tilt=Math.sign(i)*.711*Math.pow(Math.abs(x)/7.5,5)
    box(x,9.05+lift,Z,.47,.65,2.36,jade,0,0,tilt)
    box(x,9.59+lift,Z,.49,.36,.43,gold,0,0,tilt)
    for(const s of [-1,1]){
      box(x,9.02+lift,Z+s*.76,.45,.26,1.78,jade,s*.44,0,tilt)
      box(x,8.58+lift,Z+1.55*s,.466,.095,.08,ice,0,0,tilt)
      pipe([x,9.52+lift,Z],[x,8.83+lift,Z+1.58*s],.077,gold,6)
      box(x,8.44+lift,Z+1.42*s,.21,.13,.27,red)
    }
    if(i%2===0) post(x,5.64,Z,.044,.096,amber)
  }

  // Catenaries carry parallel utility lines and the warm paper lanterns.
  function wire(A,B,sag,n,lanterns=0,lights=false){
    const sample=q=>[A[0]+(B[0]-A[0])*q,A[1]+(B[1]-A[1])*q-4*q*(1-q)*sag,A[2]+(B[2]-A[2])*q]
    let prev=A
    for(let i=1;i<=n;i++){
      const next=sample(i/n)
      pipe(prev,next,lanterns ? .023 : .014,iron,4)
      if(lights && i<n)post(next[0],next[1]-.06,next[2],.036,.099,i%4?amber:milk,5)
      prev=next
    }
    for(let i=0;i<lanterns;i++){
      const [x,y,z]=sample((i+1)/(lanterns+1))
      const r=i%2 ? .247 : .315
      post(x,y-.125,z,.012,.29,iron,4)
      lamp(x,y-.26-1.11*r,z,r)
    }
  }
  const sites=[-43,-26.7,-14.46,4.06,18.07,29.56,44]
  for(const s of [-1,1]){
    const x=s*6.13
    sites.forEach((z,i)=>{
      const warm=(s>0)===(i%2===0), light=warm?amber:ice
      stop(x,z,.236,.236)
      post(x,4.35,z,.072,8.7,steel)
      post(x,.42,z,.197,.84,iron,10)
      for(const y of [.16,.68,.83,2.7,5.59,6.84,8.48])post(x,y,z,.127,.079,gold)
      box(x,8.31,z,1.15,.096,.11,iron)
      box(x,2.3,z,.339,.51,.27,steel)
      box(x-s*.18,2.34,z,.031,.084,.193,ruby)
      pipe([x,5.64,z],[s*5.19,6.32,z],.049,iron)
      box(s*5.47,6.33,z,1.48,.091,.103,steel)
      box(s*4.71,6.28,z,.83,.193,.37,iron)
      box(s*4.71,6.174,z,.756,.044,.333,light)
      halos.push([s*4.71,6.14,z,2.55,...light.slice(0,3)])
      for(const k of [-1,0,1]) {
        const a=x+.414*k
        post(a,8.457,z,.048,.229,steel)
        if(i)wire([a,8.55,sites[i-1]],[a,8.55,z],.69+.22*k,9)
      }
      if(i!==0 && i!==6) {
        const a=x-s*.36
        stop(a,z,.136,.136)
        post(a,.396,z,.083,.792,iron)
        post(a,.053,z,.124,.107,steel)
        post(a,.69,z,.087,.088,amber)
      }
    })
  }
  for(const [l,r,count] of [[1,1,0],[2,3,11],[3,2,0],[4,4,11],[5,4,0],[5,6,9]]){
    wire([-6.13,8.5,sites[l]],[6.13,8.5,sites[r]],count?1.42:.94,24,count,!count)
    wire([-6.13,8.68,sites[l]],[6.13,8.68,sites[r]],.73,14)
  }

  function kiosk(s,z,id){
    const x=s*6.83,front=x-.648*s
    stop(x,z,.69,1.33)
    box(x,.562,z,1.26,.85,2.55,oak)
    box(x,1.03,z,1.39,.117,2.73,steel)
    for(const k of [-1,1]){
      for(const f of [-1,1]){
        const u=x+k*.546
        post(u,1.33,z+1.198*f,.042,2.36,iron)
        pipe([u-.074,.166,z+1.12*f],[u+.074,.166,z+1.12*f],.165,iron)
        box(x+k*.633,.617,z+f,.03,.645,.06,gold)
      }
      box(front,.56,z+k*.79,.06,.073,.77,gold)
      box(x+k*.373,2.44,z,.855,.105,2.93,red,0,0,-k*.259)
      box(x+k*.732,2.267,z,.083,.15,2.876,gold)
      box(x+k*.732,2.193,z,.06,.04,2.78,amber)
      box(x,1.35,z+k*1.17,1.28,.051,.08,oak)
      for(let i=0;i<4;i++){
        const u=z+k*(.65+i*.109)
        post(x+.33*s,1.211,u,.046,.26,i%2?jade:gold)
        post(x+.33*s,1.39,u,.02,.102,red)
      }
      lamp(front,1.857,z+1.231*k,.177)
    }
    box(front,2.039,z,.06,.482,2.02,red)
    label(front-.038*s,2.039,z,2,.47,-s*Math.PI/2,id,1.37)
    box(front-.008*s,.698,z,.06,.034,2.47,red)
    box(front-.008*s,.25,z,.06,.067,2.47,iron)
    for(let j=0;j<3;j++){
      const u=z+(j-1)*.624
      post(x-.1*s,1.205,u,.278,.216,steel,14)
      post(x-.1*s,1.321,u,.301,.036,gold,14)
      post(x-.1*s,1.34,u,.26,.008,oak,14)
      for(let i=0;i<7;i++){
        const a=i*2.39996
        piece(bulb,x-.1*s+Math.cos(a)*.176,1.349,u+.177*Math.sin(a),.071,.063,.068,
          [.91,.42,.163,0],rot.identity())
      }
    }
    vapors.push([x-.21*s,1.355,z,.52,1.04,.55,.28])
  }
  kiosk(-1,26.61,0);kiosk(1,-6.33,2)
  function vending(s,z) {
    const x=6.936*s, f=x-s*.489
    stop(x,z,.501,.764)
    box(x,1.13,z,.972,2.26,1.5,red)
    box(f,1.29,z,.062,1.396,1.387,iron)
    box(f-s*.042,1.972,z,.058,.058,1.39,ice)
    label(f-s*.074,1.769,z,1.32,.316,-s*Math.PI/2,1,1.2)
    box(f-s*.069,1.144,z,.113,.981,1.054,steel)
    for(let j=0;j<3;j++){
      const y=.766+.31*j
      box(f-s*.141,y-.028,z,.13,.047,1.043,ice)
      for(let k=0;k<7;k++) {
        const u=z+.14*(k-3)
        post(f-s*.132,y+.112,u,.052,.206,[ruby,gold,milk,jade,amber,steel][(j*3+k)%6])
        post(f-s*.132,y+.221,u,.042,.019,steel)
        post(f-s*.132,y+.13,u,.054,.036,milk)
      }
    }
    box(f-s*.061,.413,z,.071,.248,1.112,iron)
    box(f-s*.076,1.119,z+s*.606,.078,.361,.108,gold)
    box(f-s*.122,1.178,z+s*.606,.043,.051,.068,ice)
    for(let i=0;i<8;i++)box(f-s*.027,.096+i*.017,z,.032,.01,1.08,iron)
    halos.push([f-s*.25,1.2,z,1.9,.184,.714,.83])
  }
  vending(1,26.363);vending(-1,-17.36)
  for(const s of [-1,1]){
    const x=6.697*s,z=s>0?15.17:-5.91
    stop(x,z,.44,1.286)
    for(let i=0;i<6;i++){
      box(x+s*(.26-i*.113),.502,z,.105,.073,2.51,oak)
      if(i<4)box(x+s*(.32+i*.019),.662+i*.123,z,.071,.11,2.51,oak)
    }
    for(const k of [-1,1]){
      box(x,.24,z+k*.95,.55,.466,.1,iron)
      box(x+s*.338,.77,z+k*.95,.09,.632,.093,steel,0,0,-.13*s)
      box(x,.715,z+k*1.174,.67,.048,.069,steel)
      box(x-s*.264,.609,z+k*1.174,.061,.226,.061,iron)
    }
    for(const u of [7.46,-28.31,34.72]) {
      stop(x,u,.339,.428)
      box(x,.523,u,.66,1.035,.831,steel)
      box(x,.93,u,.677,.18,.858,jade)
      box(x-.343*s,.776,u,.089,.16,.66,iron)
      label(x-.34*s,.498,u,.731,.186,-s*Math.PI/2,3,.59)
      for(let i=0;i<4;i++)box(x-.341*s,.146+.032*i,u,.041,.015,.628,iron)
    }
    for(const u of [-24.99,-3.61,14.2,28.42,39.6]){
      const a=s*5.86
      box(a,.016,u,.49,.033,1.057,iron)
      for(let j=-5;j<=5;j++)box(a,.035,u+j*.085,.458,.021,.034,steel)
      vapors.push([a,.048,u,1.37,...(s>0?[.247,.59,.69]:[.71,.33,.21])])
    }
  }

  const mesh=new T.BufferGeometry()
  mesh.setIndex(indices)
  for(const [key,data,n] of [['position',coords,3],['normal',normals,3],['uv',uvs,2],['coat',coats,4]])
    mesh.setAttribute(key,new T.Float32BufferAttribute(data,n))
  const material=new T.ShaderMaterial({uniforms:{time,signs:{value:lettering()}},vertexShader:finishVS,fragmentShader:finishFS})
  parent.add(new T.Mesh(mesh,material))

  // Steam leaves the grilles in successive soft, independently curling plumes.
  const p=[],info=[],colors=[],uv=[],idx=[]
  function puff([x,y,z,size,r,g,b],phase) {
    const n=p.length/3
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      p.push(x,y,z);info.push(size,phase);colors.push(r,g,b);uv.push(u,v)
    }
    idx.push(n,n+1,n+2,n,n+2,n+3)
  }
  halos.forEach(a=>puff(a,-1))
  vapors.forEach((a,i)=>{for(let j=0;j<9;j++)puff(a,j/9+i*.356)})
  const air=new T.BufferGeometry()
  air.setIndex(idx)
  for(const [k,d,n] of [['position',p,3],['info',info,2],['tint',colors,3],['uv',uv,2]])
    air.setAttribute(k,new T.Float32BufferAttribute(d,n))
  const mist=new T.Mesh(air,new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,uniforms:{time},
    vertexShader:`
      uniform float time;
      attribute vec2 info;
      attribute vec3 tint;
      varying vec3 glow;
      varying vec2 q;
      varying float age;
      void main(){
        q=uv;
        vec3 a=position;
        float size=info.x;
        age=info.y;
        glow=tint;
        if(age>=0.){
          age=fract(time*.354+age);
          float drift=age*size;
          a.x+=drift*(.44+.19*sin(time*1.81+info.y*72.));
          a.z+=drift*.37*cos(time*1.41+info.y*41.);
          a.y+=drift*1.54;
          glow*=.129*sin(3.14159*age);
          size*=.19+.68*age;
        }
        vec4 view=modelViewMatrix*vec4(a,1.);
        glow*=smoothstep(.41,2.,-view.z)*exp(-.00012*view.z*view.z);
        view.xy+=size*uv;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      varying vec3 glow;
      varying vec2 q;
      varying float age;
      void main(){
        vec2 p=q;
        if(age>=0.)p.x+=.14*sin(p.y*6.+age*18.);
        float r=dot(p,p);
        float k=age<.0?.161*exp(-r*11.)+.046*exp(-r*4.):exp(-r*4.)*(.79+.21*sin(p.x*13.+p.y*7.+age*37.));
        gl_FragColor=vec4(glow*k*(1.-smoothstep(.53,1.,r)),1.);
      }`
  }))
  mist.renderOrder=5
  parent.add(mist)
  return {obstacles,update(t,dt,eye){time.value=t}}
}
