import * as T from '../three.js'
import {levels,rise,sat} from './block.mjs'
import {via,front} from './threshold.mjs'
const {PI,cos,sin,min,max,abs,hypot}=Math
const floorPos=x=>max(0,Math.floor(x))
const vert='varying vec2 uv0;void main(){uv0=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'
const wave= 'float hash(vec2 p){return fract(sin(dot(p,vec2(23.4871,127.73)))*36488.73);} float noise(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);}'
const fragment=wave+`
varying vec2 uv0;
uniform sampler2D view;
uniform float time,growth,age;
uniform vec3 gold,fire;uniform vec2 screen;
void main(){
   vec2 uv=(uv0-.5)*2.8;
   float a=atan(uv.y,uv.x),t=time;
   float cloud=noise(uv*4.9+vec2(t*.22,-t*.4));
   float wick=noise(uv*36.+vec2(t*.82,t*.39));
   float liquid=.007*sin(8.*a+t*1.74)+.012*sin(4.*a+t*1.091)+.0038*sin(21.*a-3.97*t);
   float edge=length(uv)+liquid+(.5-cloud)*.021+(.5-wick)*.009;
   float r=edge-growth;
   if(r>.343 || growth<.011)discard;
   float l=clamp(cloud*1.24+wick*.43,.0,1.31);
   float glare=exp(-abs(r)*23.3)*(.53+.44*l);
   float thick=max(.0063,.83*fwidth(r));
   float ring=1.-smoothstep(.0007,thick,abs(r));
   float band=exp(-abs(r-.018+.009*sin(a*13.+t*3.))*142.);
   float tail=sin(a*31.+t*2.69+cloud*21.);
   float thread=exp(-abs(r-.032-.026*sin(5.*a+t*2.63)-.012*cos(a*19.-t*4.02)-.014*tail)*277.);
   float fine=exp(-abs(r+.026+.013*sin(a*7.-t*1.04)+.017*sin(11.*a+t*1.881))*344.);
   float spark=pow(max(.0,cos(a*9.+t*3.+cloud*3.94)),19.);
   vec2 q=gl_FragCoord.xy/screen;
   float pulse=exp(-age*5.6)*.107;
   float distortion=(.008+wick*.016)*sin(r*78.+t*.72+cloud*6.37)*exp(-abs(r)*22.)+pulse*sin(r*20.-t*14.);
   vec2 st=q+uv*distortion;
   vec3 col=texture2D(view,clamp(st,.001,.999)).rgb;
   col*=1.-.24*glare;
   col.r=mix(col.r,texture2D(view,st+uv*.004).r,glare);
   col.b=mix(col.b,texture2D(view,st-uv*.004).b,glare);
   float aa=max(.0018,.65*fwidth(r));
   float inside=1.-smoothstep(-aa,aa,r);
   float hair=exp(-abs(r-.058-.034*sin(5.*a+1.35*t)-.012*sin(17.*a-2.2*t))*370.);
   float glint=pow(max(0.,sin(a*5.-1.22*t+1.21*cloud)),6.);
   float power=ring*2.48+band*1.14+thread*.79+fine*.88+hair*(.12+1.2*glint);
   float aureole=exp(-abs(r)*10.1)*(.23+.26*glint);
   vec3 light=gold*(glare*(.31+l*.46+spark*.58)+aureole*.57)+fire*(power*.72+.053*glare);
   light+=vec3(.095,.046,.011)*aureole;
   col*=1.+.045*exp(-abs(r)*7.);
   float alpha=max(inside,clamp(aureole*.59+glare*.94+power*1.53,.0,1.));
   gl_FragColor=vec4(col*inside+light,alpha);
   #include <colorspace_fragment>
}`
const pool=wave+`
varying vec2 uv0;
uniform vec3 gold;
uniform float time,growth;
void main(){
 vec2 p=uv0*2.-1.;
 float ripple=noise(vec2(p.x*34.,p.y*134.+time*.09));
 float brushed=noise(vec2(p.x*8.,p.y*71.-time*.12));
 float l=exp(-dot(p,p*vec2(4.,5.)))*(.43+brushed*.82+.45*ripple);
 float caustic=exp(-abs(p.y+.009*sin(p.x*15.+time)+.007*ripple)*69.)*exp(-p.x*p.x*7.);
 gl_FragColor=vec4(gold*(.58*l+caustic*1.22)*growth,1.);
 #include <colorspace_fragment>
}`
function mesh(root,g,m){let o=new T.Mesh(g,m);root.add(o);return o}
const colors=[['#ff9a48','#ffdb83'],['#20bdaa','#c8ffff'],['#ae5cff','#f2bfed'],['#91b9ff','#fff7e2']]
function construct(a,k){
 let fbo=new T.WebGLRenderTarget(4,4,{depthBuffer:true})
 fbo.texture.colorSpace=T.SRGBColorSpace
 const g=new T.Group();a.scene.add(g)
 let u={time:{value:0},age:{value:1},view:{value:fbo.texture},gold:{value:new T.Color()},fire:{value:new T.Color()},growth:{value:1},screen:{value:new T.Vector2(1,1)}}
 let panel=mesh(g,new T.PlaneGeometry(2.8*1.045,2.8*1.474),new T.ShaderMaterial({side:T.DoubleSide,transparent:true,forceSinglePass:true,uniforms:u,vertexShader:vert,fragmentShader:fragment}))
 panel.renderOrder=6
 const floor=mesh(g,new T.PlaneGeometry(4.5,3.2),new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:vert,fragmentShader:pool}))
 floor.rotation.x=-PI/2;floor.renderOrder=4
 const dots=new T.BufferGeometry(),n=510
 const points=new Float32Array(n*3),params=new Float32Array(n*3)
 const rand=x=>Math.sin(x*43.75)*.5+.5
 for(let i=0;i<n;i++){
    points.set([cos(i*2.39996),sin(i*2.39996),0],i*3)
    params.set([rand(i*51),rand(i+92.4),rand(i*23.471)],i*3)
 }
 dots.setAttribute('position',new T.BufferAttribute(points,3));dots.setAttribute('seed',new T.BufferAttribute(params,3))
 let sparks=new T.Points(dots,new T.ShaderMaterial({uniforms:u,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
   vertexShader:'attribute vec3 seed;uniform float time,growth;uniform vec2 screen;varying float fade;void main(){float t=fract(seed.x+time*(.27+.46*seed.y)); vec2 p=position.xy*(growth+.013+t*t*seed.z*.39);vec3 pt=vec3(p.x*1.045+.076*t*sin(time*2.+seed.z*17.),p.y*1.474+.24*t*t,.021+t*seed.y*.31);vec4 v=modelViewMatrix*vec4(pt,1.);gl_Position=projectionMatrix*v;fade=sin(3.14159*t)*growth;gl_PointSize=clamp(screen.y*.0113*(.13+seed.z*seed.z)*fade/max(.02,-v.z),1.,16.);}',
   fragmentShader:'uniform vec3 fire;varying float fade;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(fire*(1.+fade),max(.0,1.-d)*fade);}'
 }))
 sparks.frustumCulled=false;sparks.renderOrder=7;g.add(sparks)
 const place=(p,gate,w,h)=>{
    const co=colors[(p.hue+k)%4],age=gate.age
    u.gold.value.set(co[0]);u.fire.value.set(co[1]);u.screen.value.set(w,h);u.age.value=age;u.time.value=p.t+k
    u.growth.value=rise(age,0,.36)*(1+.097*expDamp(age))
    g.position.set(gate.x,levels[gate.i]+1.336,-gate.z)
    g.rotation.y=PI-gate.a;g.scale.setScalar(p.size)
    floor.position.y=(.036-1.336)/p.size
 }
 return {g,fbo,place}
}
function expDamp(t){return Math.exp(-4.1*max(0,t-.3))*Math.sin(19.8*(t-.236))}
function globule(a){
 const u={time:{value:0},gold:{value:new T.Color()},inv:{value:new T.Vector2()}}
 const glass=new T.ShaderMaterial({uniforms:u,depthWrite:true,
 vertexShader:'uniform float time;varying vec3 n,v;varying float d;void main(){vec3 p=position;float t=time;float w=sin(p.x*7.+t*2.)*cos(p.z*5.+t*1.37)*.046+sin(p.y*9.+p.z*2.+t*4.)*.019;p*=1.+w;vec4 m=modelViewMatrix*vec4(p,1.);v=normalize(-m.xyz);n=normalMatrix*(normal+vec3(sin(p.z*9.+t),cos(p.x*7.-t),sin(p.y*9.+t))*.106);d=w;gl_Position=projectionMatrix*m;}',
 fragmentShader:'uniform vec3 gold;uniform float time;varying vec3 n,v;varying float d;void main(){vec3 N=normalize(n),V=normalize(v);float mu=clamp(dot(N,V),.0,1.);vec3 r=reflect(-V,N);vec3 back=exp(-vec3(2.1,3.3,5.6)*.175*mu);float speck=pow(max(.0,dot(r,normalize(vec3(-.21,.66,.71)))),48.);float f=pow(1.-mu,2.43);vec3 c=gold*(.13+.3*abs(r.z)+.12*sin(d*169.+time))*back+vec3(1.,.91,.64)*speck*1.5+vec3(1.,.63,.25)*pow(abs(r.y),18.)+mix(gold,vec3(1.),.47)*f*2.4+gold*pow(mu,13.)*.48;gl_FragColor=vec4(c,1.);}'})
 return mesh(a.scene,new T.SphereGeometry(1,54,36),glass)
}
export function portals(a){
 let doors=[construct(a,0),construct(a,1)]
 const stats={through:0,subviews:0,allocations:0,culled:0}
 const orb=globule(a)
 return {stats,
  sight(x,y){
    const pick=new T.Raycaster()
    pick.setFromCamera(new T.Vector2(x*2-1,1-y*2),a.cam)
    const d=pick.ray.direction
    return [Math.atan2(d.x,-d.z),Math.asin(d.y)]
  },
  ray(p,x,y){
    const pick=new T.Raycaster()
    pick.setFromCamera(new T.Vector2(x*2-1,1-y*2),a.cam)
    let id=null,dist=1e6
    for(let j=0;j<doors.length;j++){
      let obj=doors[j].g
      if(!obj.visible||p.gates[j].age<.28)continue
      const hit=pick.intersectObject(obj.children[0],false)[0]
      if(hit&&hit.distance<dist&&hit.uv.distanceTo(new T.Vector2(.5,.5))*2.8<=1.04){id=j;dist=hit.distance}
    }
    return id
  },
  draw(p,w,h){
    let cam=p.camera(),s=p.state(),live=[]
    orb.visible=false
    for(let d of doors)d.g.visible=false
    for(let k of [0,1]){
      const A=p.gates[k],B=p.gates[1-k],d=doors[k]
      if(A.i!==p.i)continue
      const eye={...p,x:cam.x,z:cam.z}
      const df=(A.x-eye.x)*sin(cam.heading)+(A.z-eye.z)*cos(cam.heading)
      if(df< -1.58*p.size)continue
      const edge=front(eye,A)
      const body=front(p,A)
      const e=via(eye,A,B),exit={...B}
      if(body<0)exit.a+=PI
      let dest={...cam,x:e.x,y:levels[B.i]+p.eye(),z:e.z,heading:e.yaw}
      // Reproject the four screen corners onto the real gate. Hand the
      // whole view to the exit only if its interior covers every corner.
      const sn=sin(cam.heading),cs=cos(cam.heading),up=sin(cam.tilt),flat=cos(cam.tilt)
      const top=Math.tan(cam.fov*PI/360)/max(1.34,min(2.92,w/h)),side=top*w/h
      const ca=cos(A.a),sa=sin(A.a)
      let full=abs(edge)<.68&&A.age>.53&&B.age>.53&&!p.aim&&!p.flight,faces=false
      const sign=body>=0?1:-1
      for(const i of [-1,1])for(const j of [-1,1]){
        let vx=sn*(flat-up*j*top)+cs*i*side,vy=up+flat*j*top,vz=cs*(flat-up*j*top)-sn*i*side
        let dot=vx*sa+vz*ca
        if(dot*sign>=-.00001){full=false;continue}
        faces=true
        let hit=max(.00001,-edge/dot)
        let across=(cam.x-A.x+hit*vx)*ca-(cam.z-A.z+hit*vz)*sa
        let dy=p.eye()+hit*vy-1.336
        if((across/1.045)**2+(dy/1.474)**2>.585*p.size*p.size)full=false
      }
      if(full){
        stats.through++
        return a.render(p.state(B.i),w,h,{passage:true,iris:p,cam:dest,exit:abs(edge)>.025?exit:null})
      }
      if(!faces){stats.culled++;continue}
      // Only shade the part of the destination projected into the aperture.
      let x0=1,y0=1,x1=-1,y1=-1,behind=0
      for(const i of [-1,1])for(const j of [-1,1]){
        const x=A.x-cam.x+1.18*p.size*i*ca,z=A.z-cam.z-1.18*p.size*i*sa,y=1.336-p.eye()+1.63*p.size*j
        const straight=sn*x+cs*z,dist=flat*straight+up*y
        if(dist<.02){behind++;continue}
        const u=(x*cs-z*sn)/(side*dist),v=(y*flat-up*straight)/(top*dist)
        x0=min(x0,u);x1=max(x1,u);y0=min(y0,v);y1=max(y1,v)
      }
      if(behind===4||!behind&&(x0>1.13||x1< -1.13||y0>1.13||y1< -1.13)){stats.culled++;continue}
      if(d.fbo.width!==w||d.fbo.height!==h){d.fbo.setSize(w,h);stats.allocations++}
      d.fbo.scissorTest=!behind
      if(!behind){
        let x=floorPos((x0+1)*.5*w-12),y=floorPos((y0+1)*.5*h-12)
        d.fbo.scissor.set(x,y,max(1,min(w,Math.ceil((1+x1)*.5*w+12))-x),max(1,min(h,Math.ceil((1+y1)*.5*h+12))-y))
      }
      stats.subviews++
      d.place(p,A,w,h)
      a.render(p.state(B.i),w,h,{passage:true,iris:p,cam:dest,exit,fbo:d.fbo})
      live.push(d)
    }
    for(let d of live)d.g.visible=true
    if(p.aim||p.flight){
      orb.visible=true
      let v=orb.material.uniforms;v.time.value=p.t;v.gold.value.set(colors[(p.hue+(p.flight?.k??p.active))%4][0])
      let x,z,y,r=.082
      if(p.flight){
         let f=p.flight,{from,target}=f,t=sat((p.t-f.start)/f.duration)
         x=from.x+(target.x-from.x)*t;z=from.z+(target.z-from.z)*t;y=from.y+(1.336-from.y)*t+.275*sin(PI*t);r*=1+.39*t
      }else{
         let f=.64*cos(p.pitch)+.18*sin(p.pitch)
         x=p.x+.28*cos(p.yaw)+f*sin(p.yaw);z=p.z-.28*sin(p.yaw)+f*cos(p.yaw)
         y=p.eye()-.18*cos(p.pitch)+.64*sin(p.pitch)+.012*sin(p.t*2.92)
      }
      orb.position.set(x,levels[p.i]+y,-z)
      let bob=.063*sin(p.t*4.22)
      orb.scale.set(r*(1-bob*.5),r*(1+bob),r*(1-bob*.5))
    }
    return a.render(s,w,h,{cam,passage:true,iris:p})
  },dispose(){for(let d of doors)d.fbo.dispose();return a.dispose()}}
}
