import * as T from './three.js'

// Both projection backends use the same lighting and ray/sphere/ring intersections.
const show = `
fn hash(p:vec2f)->f32 {
  var q:vec3f=fract(p.xyx*vec3f(.1031,.1030,.0973));
  q+=vec3f(dot(q,q.yzx+vec3f(33.33)));
  return fract((q.x+q.y)*q.z);
}
fn field(p:vec2f)->f32 {
  var i:vec2f=floor(p);
  var f:vec2f=fract(p);
  f=f*f*(vec2f(3.)-2.*f);
  return mix(mix(hash(i),hash(i+vec2f(1.,0.)),f.x),
             mix(hash(i+vec2f(0.,1.)),hash(i+vec2f(1.)),f.x),f.y);
}
fn clouds(p:vec2f)->f32 {
  return field(p)*.55+field(p*2.15)*.25+field(p*4.23)*.13+field(p*9.5)*.07;
}
fn atlas(uv:vec2f,t:f32,phase:f32)->vec3f {
  var p:vec2f=(uv-vec2f(.5))*vec2f(9.06,2.42);
  var col:vec3f=vec3f(.004,.009,.022);
  var ink:vec3f=vec3f(.062,.42,1.);
  var ice:vec3f=vec3f(.76,.96,1.13);
  var angle:f32=.27;
  if(phase>.5){ ink=vec3f(1.,.25,.043); ice=vec3f(1.31,.86,.38); angle=-.19; }
  if(phase>1.5){ ink=vec3f(.5,.089,1.); ice=vec3f(1.23,.51,.81); angle=.41; }
  var gas:vec2f=p*1.48+vec2f(t*.012,-t*.006);
  var swirl:f32=clouds(gas);
  var dust:f32=clouds(gas*2.4+vec2f(swirl*4.));
  col+=ink*(.09*dust+.14*swirl)*smoothstep(.29,.82,swirl*.7+dust*.3);
  for(var i:f32=1.;i<4.;i+=1.){
    var grid:vec2f=p*(17.*i)+vec2f(31.*i,27.);
    var spark:f32=hash(floor(grid));
    var gap:vec2f=fract(grid)-vec2f(.1+.78*fract(spark*37.),.1+.78*fract(spark*119.));
    var glint:f32=smoothstep(.81,1.,spark)*(.78+.22*sin(t+spark*193.));
    col+=mix(ice,vec3f(1.,.7,.41),fract(813.*spark))*glint*(1.2*exp(-dot(gap,gap)*185.)+.08*exp(-dot(gap,gap)*28.));
  }
  var sun:vec3f=normalize(vec3f(-.82,.61,.28));
  var h:vec2f=p-vec2f(.53+.22*sin(.082*t),.03*cos(.11*t));
  var rad:f32=length(h);
  var atm:f32=exp(-max(0.,rad-1.)*6.)*(.23+.32*max(0.,dot(sun.xy,h)));
  col+=ink*atm;
  var tilt:f32=angle+.041*sin(.13*t);
  var up:vec3f=normalize(vec3f(-sin(tilt),cos(tilt),.23+.049*sin(.14*t)));
  var depth:f32=-dot(up.xy,h)/up.z;
  var ring:vec3f=vec3f(h,depth);
  var r:f32=length(ring);
  var z:f32=sqrt(max(0.,1.-rad*rad));
  if(rad<=1.){
    var n:vec3f=vec3f(h,z);
    var lat:f32=dot(n,up);
    var ll:vec2f=vec2f(atan2(n.x,n.z)*2.5+t*.079,lat*11.);
    var storm:f32=clouds(ll+vec2f(.0,clouds(ll*1.71)*1.26));
    var bands:f32=sin(lat*65.+storm*8.)*.08+clouds(vec2f(ll.x*.38,lat*26.+storm*2.3));
    var rock:vec3f=mix(ink*.21,ice,smoothstep(.14,.95,bands*.72+storm*.47));
    var incidence:f32=max(0.,dot(n,sun));
    var crossDist:f32=-lat/dot(sun,up);
    var ringCross:f32=length(n+sun*crossDist);
    if(crossDist>0. && ringCross>1.21 && ringCross<2.32){
      incidence*=.28+.24*smoothstep(1.81,1.88,ringCross);
    }
    var air:f32=pow(max(0.,1.-z),3.);
    col=rock*(incidence*.96+.027)+ink*(.052+.85*air)*(.39+incidence);
    col+=ice*pow(max(0.,1.-z),7.)*(.18+incidence);
  }
  if(r>1.21 && r<2.34 && (rad>1. || depth>z)){
    var orbit:f32=field(vec2f(r*57.,12.))*.63+field(vec2f(r*199.,.6))*.37;
    var opacity:f32=(.36+orbit*.59)*smoothstep(1.21,1.38,r)*(1.-smoothstep(2.14,2.34,r));
    opacity*=1.-.91*(1.-smoothstep(.015,.045,abs(r-1.83)));
    var fromSun:f32=dot(ring,sun);
    var shadow:f32=smoothstep(.95,1.055,length(ring-max(0.,-fromSun)*(-sun)));
    col=mix(col,mix(ink,ice,.32+.67*orbit)*(.07+shadow*.92),opacity);
  }
  var glare:vec2f=p-vec2f(-2.22,.48+.14*sin(.13*t));
  col+=vec3f(1.,.65,.32)*(.0048/(.0008+dot(glare,glare))+.18*exp(-abs(glare.y)*104.-abs(glare.x)*2.));
  return col;
}`
const wgsl = show+`
@group(0) @binding(0) var<uniform> frame:vec4f;
@vertex fn vertex(@builtin(vertex_index) id:u32)->@builtin(position) vec4f{
  return vec4f(f32((id << 1u) & 2u)*2.-1., f32(id & 2u)*2.-1.,0.,1.);
}
@fragment fn fragment(@builtin(position) pos:vec4f)->@location(0) vec4f{
  let color=atlas(vec2f(pos.x/frame.x,1.-pos.y/frame.y),frame.z,frame.w);
  return vec4f(sqrt(color/(vec3f(1.)+color)),1.);
}`
// Only type/argument declarations and atan2 differ in this WGSL subset.
const glsl=show.replace(/fn (\w+)\(([^)]*)\)->(\w+)/g,(_,n,args,r)=>r+' '+n+'('+args.replace(/(\w+):(\w+)/g,'$2 $1')+')')
  .replace(/var (\w+):(\w+)/g,'$2 $1').replace(/vec(\d)f/g,'vec$1').replace(/f32/g,'float').replace(/atan2/g,'atan')
const vertex=`varying vec2 st; void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`

async function projector(screen,fallback) {
  const adapter=await navigator.gpu.requestAdapter()
  if(!adapter) return
  const device=await adapter.requestDevice()
  const canvas=document.createElement('canvas')
  canvas.width=1536;canvas.height=410
  const ctx=canvas.getContext('webgpu')
  if(!ctx){device.destroy();return}
  const format=navigator.gpu.getPreferredCanvasFormat()
  ctx.configure({device,format,alphaMode:'opaque'})
  const module=device.createShaderModule({code:wgsl})
  const pipeline=await device.createRenderPipelineAsync({layout:'auto',vertex:{module,entryPoint:'vertex'},
    fragment:{module,entryPoint:'fragment',targets:[{format}]}})
  const buffer=device.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})
  const group=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer}}]})
  const map=new T.CanvasTexture(canvas)
  map.generateMipmaps=false;map.minFilter=T.LinearFilter
  const film=new T.ShaderMaterial({vertexShader:vertex,uniforms:{film:{value:map}},fragmentShader:`
    varying vec2 st; uniform sampler2D film;
    void main(){vec3 c=texture2D(film,st).rgb;c*=c;gl_FragColor=vec4(c/max(vec3(.015),1.-c),1.);}`})
  let last=-10, old=-1, failed=false
  function fail(){failed=true;screen.material=fallback;map.dispose();film.dispose()}
  device.lost.then(fail)
  device.addEventListener('uncapturederror',fail,{once:true})
  return (time,phase)=>{
    if(failed || (time-last<1/24 && old===phase)) return
    try{
      last=time;old=phase
      device.queue.writeBuffer(buffer,0,new Float32Array([canvas.width,canvas.height,time,phase]))
      const cmd=device.createCommandEncoder()
      const pass=cmd.beginRenderPass({colorAttachments:[{view:ctx.getCurrentTexture().createView(),
        loadOp:'clear',storeOp:'store',clearValue:[0,0,0,1]}]})
      pass.setPipeline(pipeline);pass.setBindGroup(0,group);pass.draw(3);pass.end()
      device.queue.submit([cmd.finish()])
      map.needsUpdate=true;screen.material=film
    } catch {fail()}
  }
}

// All rigid furniture, inlays and rails share one batched draw call.
function fixtures(parent) {
  const pos=[],nor=[],tints=[]
  function add(g,x,y,z,color,rx=0,ry=0,rz=0) {
    g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z)
    const p=g.attributes.position.array,n=g.attributes.normal.array, idx=g.index.array
    for(const k of idx) {
      pos.push(p[k*3],p[k*3+1],p[k*3+2])
      nor.push(n[k*3],n[k*3+1],n[k*3+2])
      tints.push(...color)
    }
  }
  const black=[.035,.057,.084,0], steel=[.14,.21,.31,0], brass=[.51,.25,.087,0],
    cyan=[.12,1.12,2.6,1], gold=[2.3,.71,.12,1], dim=[.048,.31,.69,1]
  const box=(x,y,z,w,h,d,c,rx,ry,rz)=>add(new T.BoxGeometry(w,h,d),x,y,z,c,rx,ry,rz)
  const disc=(x,y,z,r,h,c,r2=r)=>add(new T.CylinderGeometry(r,r2,h,r>1?72:28),x,y,z,c)
  const ring=(x,y,z,r,w,c)=>add(new T.TorusGeometry(r,w,6,96),x,y,z,c,Math.PI/2)
  const obstacles=[{x:-2,z:0,w:2.33,d:2.33}]
  for(let i=0;i<=34;i++) {
    const a=(i-17)*.0595,x=.48-11.45*Math.cos(a),z=11.45*Math.sin(a)
    if(i===0 || i===34 || i%3===0) {
      box(x,3.23,z,.51,6.46,.26,steel,0,a)
      if(i===0||i===34) box(x+.24,3.25,z,.38,5.85,.13,gold,0,a)
    }
    if(i<34) {
      const b=a+.02975,xx=.48-11.21*Math.cos(b),zz=11.21*Math.sin(b)
      obstacles.push({x:xx,z:zz,w:.35,d:.35})
      for(const y of [.15,6.35]) {
        box(xx,y,zz,.55,.32,.69,black,0,b)
        box(xx+.24*Math.cos(b),y,zz-.24*Math.sin(b),.11,.035,.64,i%9===0?gold:cyan,0,b)
      }
    }
  }
  // Orrery base, concentric bearings, radial graduation marks and overhead light well.
  disc(-2,.125,0,2.31,.25,black,2.45)
  disc(-2,.255,0,2.22,.035,cyan)
  disc(-2,.405,0,2.39,.28,steel,2.1)
  disc(-2,.558,0,2.41,.05,brass)
  disc(-2,.618,0,2.35,.07,black)
  disc(-2,.66,0,.75,.04,dim)
  for(const r of [.8,1.32,1.81,2.18]) ring(-2,.66,0,r,.007,dim)
  ring(-2,.67,0,2.337,.014,gold)
  disc(-2,6.34,0,3.3,.25,black)
  ring(-2,6.19,0,3.12,.029,cyan)
  ring(-2,6.17,0,2.83,.044,brass)
  ring(-2,6.18,0,1.13,.016,gold)
  for(let i=0;i<96;i++){
    const a=i*Math.PI/48,u=Math.cos(a),v=-Math.sin(a)
    box(-2+u*2.255,.666,v*2.255,i%8?.068:.142,.013,.02,i%8?brass:gold,0,a)
    if(i%4===0) box(-2+u*2.67,6.085,v*2.67,1.72,.17,.16,steel,0,a)
  }
  for(const side of [-1,1]) {
    // End panels close the maintenance gap behind the curved LED wall.
    box(-5.64,3.25,side*10.24,.31,6.5,1.51,black)
    obstacles.push({x:-5.64,z:side*10.24,w:.17,d:.76})
    for(let j=0;j<5;j++)box(-5.45,3.21,side*(9.69+.27*j),.1,6.04,.07,j===2?dim:brass)
    // Sloped reading consoles by the windows, and split observation seats at the threshold.
    const z=side*6.95
    for(const x of [-1.7,2.9]) {
      obstacles.push({x,z,w:1.8,d:.6})
      for(const k of [-1,1]) {
        box(x+1.33*k,.54,z,.24,1.03,.7,steel)
        box(x+1.33*k,.08,z,.55,.14,1.16,brass)
        box(x+1.33*k,.57,z-side*.358,.063,.82,.035,dim)
      }
      box(x,1.17,z,3.66,.24,1.04,black,-side*.34)
      box(x,1.31,z,3.45,.039,.91,steel,-side*.34)
      box(x,1.035,z-side*.494,3.59,.036,.021,cyan)
      for(let j=0;j<12;j++) box(x-1.4+j*.24,.86,z-side*.51,.12,.03,.046,j%4?dim:gold)
    }
    const seat=side*4.06
    obstacles.push({x:6.34,z:seat,w:.68,d:1.82})
    box(6.34,.17,seat,1,.32,3.55,black)
    box(6.34,.33,seat,1.18,.043,3.62,dim)
    for(let i=-1;i<=1;i++) {
      box(6.3,.49,seat+1.17*i,1.25,.285,1.139,steel)
      box(6.86,.9,seat+1.17*i,.221,.86,1.139,black,0,0,-.18)
      box(6.997,.94,seat+1.17*i,.042,.034,1.072,gold)
    }
    for(const anchor of [0,4.85,8.98]) {
      box(anchor,6.32,side*6.65,.47,.34,8.4,steel)
      box(anchor,6.138,side*6.65,.075,.04,7.9,dim)
    }
    for(let i=0;i<18;i++) box(1.4+i*.51,.016,side*1.86,.375,.015,.025,i%5?dim:gold)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(nor,3))
  g.setAttribute('tint',new T.Float32BufferAttribute(tints,4))
  parent.add(new T.Mesh(g,new T.ShaderMaterial({vertexShader:`
    attribute vec4 tint;varying vec4 c;varying vec3 n,v,p;
    void main(){c=tint;p=position;n=mat3(modelMatrix)*normal;v=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec4 c;varying vec3 n,v,p;
    void main(){
      vec3 N=normalize(n),V=normalize(v),R=reflect(-V,N);
      float fres=pow(1.-clamp(dot(V,N),0.,1.),3.);
      float rail=pow(max(R.y,0.),18.)+.43*pow(abs(R.x),48.);
      vec3 lit=c.rgb*(.104+max(0.,N.y)*.29)+vec3(.16,.37,.55)*(rail+.35*fres);
      lit+=vec3(.48,.17,.037)*exp(-.24*length(p-vec3(-2.,1.82,0.)))*max(0.,N.y);
      gl_FragColor=vec4(mix(lit,c.rgb,c.w),1.);
    }`})))
  return obstacles
}

function orrery(parent,uniforms) {
  const root=new T.Group()
  parent.add(root);root.position.set(-2,1.76,0)
  const globe=new T.ShaderMaterial({
    uniforms,
    vertexShader:`attribute vec3 tint; varying vec3 p,n,hue,light;
      void main(){p=position;n=mat3(modelMatrix)*normal;hue=tint;
        light=mat3(modelMatrix)*vec3(1.,.15,0.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float t,phase;varying vec3 p,n,hue,light;
      void main(){
        float hot=step(1.5,hue.r);
        float tex=.74+.12*sin(p.y*53.+sin(11.*p.x+t*.3)+sin(p.z*7.+p.y*12.))+.09*sin(p.y*119.+cos(p.z*12.+t*.4));
        vec3 base=hue*(.13+1.18*max(0.,dot(normalize(n),normalize(light))))*tex;
        vec3 sun=phase<.5?vec3(2.8,1.04,.24):phase<1.5?vec3(1.,1.93,3.4):vec3(2.35,.68,2.76);
        gl_FragColor=vec4(mix(base,sun*(tex+.18*sin(p.x*47.+sin(p.y*21.+t))),hot),1.);
      }`})
  const palette=[[2,1,.28],[.38,.26,.22],[1,.51,.23],[.16,.58,1.3],[1,.26,.07],[.88,.58,.3],[.22,.67,.93]]
  const frame=new T.MeshBasicMaterial({color:new T.Color(.054,.31,.68)})
  const orbits=palette.map((color,i)=>{
    const plane=new T.Group()
    root.add(plane);plane.rotation.x=.13*Math.sin(i);plane.rotation.z=(i%2?.13:-.16)
    const radius=[.35,.055,.083,.102,.072,.181,.133][i]
    const geom=new T.SphereGeometry(1,28,20)
    const tint=new T.BufferAttribute(new Float32Array(geom.attributes.position.count*3),3)
    for(let j=0;j<tint.count;j++)tint.setXYZ(j,...color)
    geom.setAttribute('tint',tint)
    const planet=new T.Mesh(geom,globe)
    planet.scale.setScalar(radius)
    const r=i?(.28+.33*i):0
    planet.position.x=-r
    if(i) {
      const trail=new T.Mesh(new T.TorusGeometry(r,.005,4,108),frame)
      trail.rotation.x=Math.PI/2;plane.add(trail)
    }
    if(i===5) {
      const ring=new T.Mesh(new T.RingGeometry(.227,.293,64),new T.MeshBasicMaterial({color:0xd1b483,side:T.DoubleSide}))
      ring.rotation.x=1.14;ring.position.x=-r;plane.add(ring)
    }
    plane.add(planet)
    return plane
  })
  const particles=[]
  for(let i=0;i<1100;i++){
    const a=i*2.39996,r=1.77+.11*Math.sin(357*i)
    particles.push(new T.Vector3(Math.cos(a)*r,.102*Math.cos(i*35),Math.sin(a)*r))
  }
  const belt=new T.Points(new T.BufferGeometry().setFromPoints(particles),
    new T.PointsMaterial({size:.014,color:0xf3cc89,sizeAttenuation:true}))
  root.add(belt)
  return (time,phase)=>{
    root.rotation.z=.16*Math.sin(time*.29)+.09
    root.position.y=1.72+.078*Math.sin(time*.68)
    belt.rotation.y=time*.063
    orbits.forEach((g,i)=>g.rotation.y=i*2.66+time*.67/(i+.6)+phase*.91)
  }
}

function displays(parent) {
  if(typeof document==='undefined') return
  for(let i=0;i<2;i++){
    const canvas=document.createElement('canvas')
    canvas.width=1024;canvas.height=256
    const ctx=canvas.getContext('2d')
    if(!ctx) return
    ctx.fillStyle='#06172b';ctx.fillRect(0,0,1024,256)
    ctx.strokeStyle='#1b4c64';ctx.lineWidth=2
    for(let x=0;x<1024;x+=32)ctx.strokeRect(x,0,32,256)
    ctx.fillStyle='#a8e7ff';ctx.font='bold 45px sans-serif'
    ctx.fillText(i?'轨道与引力':'星环的光谱',31,68)
    ctx.fillStyle='#eaad66';ctx.font='24px monospace'
    ctx.fillText(i?'ORBITAL MOTION':'RING SPECTRUM',33,109)
    ctx.font='22px sans-serif';ctx.fillStyle='#8ec7e6'
    ctx.fillText(i?'相同中心天体下，轨道半径越大，':'星环中细小的冰尘颗粒会散射光线，',32,173)
    ctx.fillText(i?'行星的公转周期就越长。':'不同的成分会留下各自的光谱。',32,211)
    for(let j=0;j<9;j++) {
      ctx.beginPath();ctx.strokeStyle=j%3?'#398aa7':'#f8ad69'
      if(i)ctx.ellipse(749,127,31+23*j,15+8*j,-.2,0,Math.PI*2)
      else for(let x=0;x<435;x++)ctx.lineTo(x+533,170+j*7-(80-j*4)*Math.exp(-(((x-83-j*27)/(45-j*2))**2))*(1+.21*Math.sin(x*.3)))
      ctx.stroke()
    }
    const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace
    const mat=new T.MeshBasicMaterial({map:tex})
    for(const side of [-1,1]) {
      const panel=new T.Mesh(new T.PlaneGeometry(3.39,.837),mat)
      panel.position.set(i?2.9:-1.7,1.344,side*6.94)
      panel.rotation.set(-Math.PI/2+.34,side>0?Math.PI:0,0,'YXZ')
      parent.add(panel)
    }
  }
}

export function makeAtlas(parent) {
  const obstacles=fixtures(parent)
  const uniforms={t:{value:0},phase:{value:0}}
  const motion=orrery(parent,uniforms)
  motion(0,0)
  displays(parent)
  const geo=new T.PlaneGeometry(1,5.86,100,1)
  const pos=geo.attributes.position
  for(let i=0;i<pos.count;i++) {
    const a=(.5-geo.attributes.uv.getX(i))*2.022
    pos.setXYZ(i,.48-11.18*Math.cos(a),3.25+pos.getY(i),11.18*Math.sin(a))
  }
  const fallback=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:glsl+`
    varying vec2 st;uniform float t,phase;
    void main(){gl_FragColor=vec4(atlas(st,t,phase),1.);}`})
  const screen=new T.Mesh(geo,fallback)
  screen.name='星潮天文馆 · 星环投影'
  parent.add(screen)
  let draw,requested=false
  function update(time,active,phase=0){
    if(!active)return
    uniforms.t.value=time;uniforms.phase.value=phase
    motion(time,phase)
    if(!requested && typeof navigator!=='undefined' && navigator.gpu){
      requested=true
      projector(screen,fallback).then(fn=>{draw=fn}).catch(()=>{screen.material=fallback})
    }
    draw?.(time,phase)
  }
  return {obstacles,update}
}
