import * as THREE from './three.js'

// The body is a set of smooth cross-sections [x, spine height, half height, half width].
const sections = [
  [-25,0,0,0],[-24.75,.05,.8,1.25],[-24,.1,1.42,2.16],[-21,.28,2.50,3.12],
  [-16,.28,3.55,3.7],[-10,.19,4.15,3.95],[-6,.14,4.05,3.85],[-1,.20,3.47,3.33],
  [4,.24,2.8,2.56],[6,.24,2.62,2.18],[9,-.14,1.87,1.52],[13,-.40,1.27,.96],
  [16,.26,1.02,.69],[18,1,.76,.55],[20,1.62,.6,.39]
]
function body(x,theta) {
  let i=1
  while (i<sections.length-1 && sections[i][0]<x) i++
  const a=sections[Math.max(0,i-2)], b=sections[i-1], c=sections[i], d=sections[Math.min(i+1,sections.length-1)]
  const h=c[0]-b[0], t=(x-b[0])/h
  const f=k=>b[k]+(c[k]-b[k])*t*t*(3-2*t)
    + h*t*(1-t)*((1-t)*(c[k]-a[k])/(c[0]-a[0])-t*(d[k]-b[k])/(d[0]-b[0]))
  return new THREE.Vector3(x,f(1)+f(2)*Math.sin(theta),f(3)*Math.cos(theta))
}
function anatomy() {
  const points=[]
  let seed=972
  const rnd=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  const pi=Math.PI
  const blue=[.016,.45,1.18], pale=[.27,1.33,1.65], aqua=[.04,1.02,1.47]
  function dot(p,u,v,color,intensity,kind=0) {
    points.push([p.x,p.y,p.z,kind, u.x,u.y,u.z, v.x,v.y,v.z,
      color[0]*intensity,color[1]*intensity,color[2]*intensity,rnd()*6.28])
  }
  function spot(p,size,color,intensity,kind=1) {
    dot(p,new THREE.Vector3(size,0,0),new THREE.Vector3(0,size*.85,0),color,intensity,kind)
  }
  // Elongated splats lie tangent to the skin. Carve out the mouth and eye in the base layer.
  for (let i=0;i<10600;i++) {
    const x=-25+45*rnd()
    if (rnd() > Math.min(1,(body(x,0).z+1.3)/4)) continue
    const side=rnd()<.5?-1:1, a=(rnd()-.5)*pi
    const theta=side===1?a:pi-a, p=body(x,theta)
    const mouth=-.024*(x+25)
    const eye=Math.hypot(x+13.3,p.y+.12)
    if ((x<-13.6 && Math.abs(a-mouth)<.043) || eye<.53) continue
    const u=body(x+.01,theta).sub(p).normalize().multiplyScalar(.14+.13*rnd())
    const v=body(x,theta+.01).sub(p).normalize().multiplyScalar(.064+.056*rnd())
    const belly=x<1 && a<Math.min(mouth-.04,-.42-.09*(x+11))
    const shade=belly?pale:a>.84?aqua:blue
    dot(p,u,v,shade,(.072+.36*rnd()**2)*(belly ? .84 : 1))
  }
  for (const s of [-1,1]) {
    const skin=(x,a)=>body(x,s>0?a:pi-a)
    // Swept jaw, knobbled rostrum, pleated throat and an eye with a fine luminous iris.
    for(let i=0;i<120;i++) {
      const x=-24.94+11.3*i/120
      spot(skin(x,-.024*(x+25)-.065),.066,pale,.93)
    }
    for(let i=1;i<14;i++) {
      const x=-25+10*i/14
      spot(skin(x,.12+.042*i),.097,pale,1.45)
      spot(skin(x,1.12),.083,pale,1.25)
    }
    for(let row=0;row<8;row++) for(let j=0;j<110;j++) {
      const t=j/110,x=-24.87+(23-.2*row)*t
      const a=-.16-row*.148-(.91-.05*row)*t
      spot(skin(x,a),.074,aqua,.74*(1-t*.7))
    }
    for(let i=0;i<21;i++) {
      const a=2*pi*i/21
      spot(skin(-13.3+.31*Math.cos(a),-.10+.05*Math.sin(a)),.065,pale,1.48,4)
    }
    spot(skin(-13.39,-.087),.085,pale,3,4)
    for(let row=0;row<3;row++) for(let i=0;i<150;i++) {
      const t=i/150,x=-23+42*t
      const a=.42+row*.39+.08*Math.sin(t*10+row)
      spot(skin(x,a),.052+rnd()*.051,aqua,.38+.66*rnd())
    }

    // Long, scalloped pectorals followed by banked, forked tail flukes.
    for (let i=0;i<1350;i++) {
      const t=rnd(), c=rnd(), w=(1-t)**.68*(3.9+Math.sin(t*pi)*1.1)
      const x=-10.8+12.2*t**1.35+w*c-.16*Math.sin(53*t)*(1-c)
      const y=-1.06-6.7*Math.sin(t*1.59)+.33*c
      const z=s*(3.27+7.3*t**.81-.45*c)
      const edge=c<.08 || t>.88
      spot(new THREE.Vector3(x,y,z),.097,edge?pale:aqua,edge?.93:.32,2)
    }
    for (let i=0;i<1290;i++) {
      const t=rnd(),c=rnd()
      const front=17.55+7.5*t**2.12, back=20.42+4.63*t**.39+.11*Math.sin(t*47)
      const x=front+(back-front)*c
      const y=1.05+.18*(x-18)-s*t*6.25
      const z=s*t*6.35+.16*Math.sin(t*pi)
      const edge=c<.08 || c>.93 || t>.91
      spot(new THREE.Vector3(x,y,z),.112,edge?pale:blue,edge?.85:.34)
    }
  }
  for(let i=0;i<290;i++) {
    const t=rnd(),x=4.2+4.15*t+(1-t)**1.62*rnd()*5
    spot(new THREE.Vector3(x,2.29+2.12*t,.34*(1-t)*(rnd()-.5)),.086,aqua,.42)
  }
  // Suspended plankton and soft flecks in the wake.
  for(let i=0;i<1450;i++) {
    const x=-24+62*rnd(), r=3+rnd()**2*8, a=rnd()*2*pi
    const p=new THREE.Vector3(x,r*Math.sin(a),r*Math.cos(a))
    const k=.038+.085*rnd()
    dot(p,new THREE.Vector3(k*(1+2*rnd()),0,0),new THREE.Vector3(0,k,0),aqua,(.13+rnd()**4)*Math.min(1,(38-x)/12),3)
  }
  // Each lower-density draw is an unbiased sample of the same cloud.
  for(let i=points.length-1;i>0;i--) {
    const j=Math.floor(rnd()*(i+1)),tmp=points[i]
    points[i]=points[j];points[j]=tmp
  }
  const geo=new THREE.InstancedBufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
  geo.setIndex([0,1,2,0,2,3])
  const data=new THREE.InstancedInterleavedBuffer(new Float32Array(points.flat()),14)
  for(const [name,n,offset] of [['center',4,0],['axisU',3,4],['axisV',3,7],['lightPhase',4,10]]) {
    geo.setAttribute(name,new THREE.InterleavedBufferAttribute(data,n,offset))
  }
  geo.instanceCount=points.length
  geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(5,0,0),39)
  return geo
}
const vertexShader=`
  attribute vec4 center, lightPhase;
  attribute vec3 axisU, axisV;
  varying vec2 delta;
  varying vec3 emission;
  uniform float clock, strength;
  void main(){
    vec3 p=center.xyz;
    float t=clock;
    float tail=smoothstep(-1.,25.,p.x);
    float stroke=sin(.85*t-p.x*.095);
    p.y+=3.5*stroke*tail;
    p.z+=1.7*cos(t*.53-.1*p.x)*tail;
    if(center.w==2.) {
      float fin=smoothstep(3.2,10.6,abs(p.z));
      p.y+=fin*(1.32*sin(.68*t+sign(p.z))+.94*sign(p.z));
      p.x+=fin*.71*sin(.68*t);
    }
    if(center.w==3.) {
      p.x+=2.*sin(t*.39+lightPhase.w);
      p.y+=1.5*cos(t*.55+lightPhase.w);
    }
    vec3 eye=(modelViewMatrix*vec4(p,1.)).xyz;
    if(eye.z>-.38){ gl_Position=vec4(2.,2.,2.,1.); return; }
    vec3 u=mat3(modelViewMatrix)*axisU;
    vec3 v=mat3(modelViewMatrix)*axisV;
    vec3 n=normalize(cross(u,v));
    float face=dot(n,normalize(-eye));
    float scatter=center.w==0.?mix(.11,1.,smoothstep(-.23,.07,face)):1.;
    float side=dot(normalize(modelViewMatrix[2].xyz),normalize(-eye))*sign(center.z);
    if(center.w==4.) scatter*=smoothstep(.0,.45,side);
    if(center.w==2.) scatter*=mix(.36,1.,smoothstep(-.4,.4,side));
    vec3 w=n*length(v)*(center.w == 0. ? .37 : .85);

    // Apply the perspective Jacobian to the three principal axes of each 3D Gaussian,
    // then factor its projected covariance to get a screen-aligned quad.
    vec2 q=eye.xy/eye.z;
    vec2 a=u.xy-u.z*q, b=v.xy-v.z*q, c=w.xy-w.z*q;
    vec2 variance=a*a+b*b+c*c;
    float xy=a.x*a.y+b.x*b.y+c.x*c.y;
    float area=sqrt(max(0.,variance.x*variance.y-xy*xy));
    float aa=-eye.z*.00061;
    variance+=vec2(aa*aa);
    float xx=sqrt(variance.x), yx=xy/xx, yy=sqrt(max(.0000001,variance.y-yx*yx));
    delta=2.55*position.xy;
    eye.xy+=mat2(xx,yx,0.,yy)*delta;
    gl_Position=projectionMatrix*vec4(eye,1.);
    float d=length(eye);
    float fog=exp(-.00355*.00355*d*d);
    float pulse=.9+.10*sin(t*1.6+lightPhase.w);
    if(center.w==3.) pulse=pow(.5+.5*sin(t*1.54+lightPhase.w),2.);
    emission=lightPhase.xyz*(strength*scatter*area/(xx*yy)*pulse*fog*smoothstep(.6,2.,d));
  }`
const fragmentShader=`
  varying vec2 delta;
  varying vec3 emission;
  void main(){
    float r2=dot(delta,delta);
    float weight=max(0.,exp(-.5*r2)-.039);
    gl_FragColor=vec4(emission*weight,1.);
  }`

export function addWhales(scene) {
  const geometry=anatomy()
  const whales=[[0,95,-80,0,1],[250,231,240,-.6,1.58],[-250,245,-245,2.3,1.84],[0,75.2,106,-.08,.35]].map(([x,y,z,yaw,size],i)=>{
    const material=new THREE.ShaderMaterial({
      uniforms:{clock:{value:0},strength:{value:i?1.68:1}}, vertexShader,fragmentShader,
      blending:THREE.AdditiveBlending, transparent:true, depthWrite:false, toneMapped:false
    })
    const geo=i?Object.assign(new THREE.InstancedBufferGeometry(),{
      attributes:geometry.attributes,index:geometry.index,boundingSphere:geometry.boundingSphere,
      instanceCount:Math.floor(geometry.instanceCount*.47)
    }):geometry
    const mesh=new THREE.Mesh(geo,material)
    mesh.scale.setScalar(size)
    mesh.renderOrder=3
    scene.add(mesh)
    return time=>{
      const t=time+8*i, drift=(i===3?4:i?45:5)*Math.sin(t*.093)
      material.uniforms.clock.value=t
      mesh.position.set(x-Math.cos(yaw)*drift,y+Math.sin(t*.49)*1.45,z+Math.sin(yaw)*drift)
      mesh.rotation.set(-.11+.08*Math.sin(.43*t),yaw+.071*Math.sin(.31*t),-.055-.04*Math.sin(t*.52),'YXZ')
    }
  })
  const update=time=>whales.forEach(move=>move(time))
  update(0)
  return update
}
