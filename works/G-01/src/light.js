import * as T from 'three';
import {MeshBasicNodeMaterial} from 'three/webgpu';
import {positionWorld,cameraPosition,uniform,glslFn,wgslFn} from 'three/tsl';
import {sunDir} from './mechanics.js';
import {TARGET,ALTAR,EMBERS} from './layout.js';
const {sin,cos,PI,exp}=Math,V=(...v)=>new T.Vector3(...v),up=V(0,1,0);
function spot(){
 const n=96,b=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const d=Math.hypot(x-47.5,y-47.5)/48,i=4*(y*n+x);
   b[i]=b[i+1]=b[i+2]=255;b[i+3]=Math.round(255*Math.max(0,1-d)**2*(.45*exp(-4*d)+.55*exp(-16*d)))
 }
 const t=new T.DataTexture(b,n,n);t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;return t
}
// Intersect the camera ray with a finite volume. Integrate the transverse
// density analytically at the midpoint of the clipped chord.
const body=`
 vec3 axis=normalize(endPoint-origin);
 vec3 viewDir=normalize(p-eye);
 vec3 rel=p-origin;
 float a=dot(viewDir,axis);
 float z=dot(rel,axis);
 float h=length(endPoint-origin);
 vec3 b=viewDir-axis*a;
 vec3 side=rel-z*axis;
 float q=max(dot(b,b),.0001);
 float projection=dot(side,b);
 float radius=setting.x;
 float endWall=(sqrt(max(0.0,projection*projection+q*(radius*radius-dot(side,side))))-projection)/q;
 float endCap=mix(z/max(-a,.00001),(h-z)/max(a,.00001),step(0.0,a));
 float travel=clamp(min(endWall,endCap),0.0,4.0*radius);
 float axial=clamp((z+.5*travel*a)/h,0.0,1.0);
 vec3 coord=(side+.5*travel*b)/radius;
 float width=max(0.0,1.0-dot(coord,coord));
 float band=.76+.16*cos(coord.x*24.0+coord.z*8.0+setting.z*.13)+.08*cos(coord.z*61.0+setting.z*.25);
 float veil=smoothstep(0.0,.32,axial)*(1.0-smoothstep(.65,1.0,axial));
 float alpha=setting.y*width*width*travel/radius*veil*band;
 return vec4(1.0,.716,.332,alpha);`;
function shaftShader(device){
 const args='vec3 p,vec3 eye,vec3 origin,vec3 endPoint,vec3 setting';
 const gl='vec4 columnLight('+args+'){'+body+'}';
 if(!device.nodes)return gl;
 if(!device.renderer.backend.isWebGPUBackend)return glslFn(gl);
 return wgslFn('fn columnLight('+args.replace(/vec3 (\w+)/g,'$1:vec3f')+')->vec4f{'+body.replace(/\b(float|vec3) (\w+)=/g,'let $2=').replace('vec4(','vec4f(')+'}')
}
const add={depthWrite:false,transparent:true,blending:T.AdditiveBlending,fog:false,toneMapped:false};
function rod(m,a,b,r){
 const d=b.clone().sub(a);
 m.position.copy(a).lerp(b,.5);m.scale.set(r,d.length(),r);m.quaternion.setFromUnitVectors(up,d.normalize())
}
function scatter(group,device){
 const chord=shaftShader(device),g=new T.CylinderGeometry(1,1,1,36),shafts=[];
 for(const [x,z,y,r,s] of [[.07,-4.65,2.48,1.04,.343],[-.65,-4.6,1.93,.38,.142],[.64,-4.6,2.12,.25,.17],[-3.52,-2.43,2.88,.87,.183],[3.5,-2.37,2.44,.62,.136],[-4.42,-2.44,2.10,.39,.24]]){
   const origin=uniform(V()),endPoint=uniform(V()),setting=uniform(V(r,s,0));
   let mat;
   if(device.nodes){
     mat=new MeshBasicNodeMaterial(add);const fog=chord(positionWorld,cameraPosition,origin,endPoint,setting);
     mat.colorNode=fog.rgb;mat.opacityNode=fog.a
   }else mat=new T.ShaderMaterial({...add,uniforms:{origin,endPoint,setting},
    vertexShader:'varying vec3 wp;void main(){vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader:'varying vec3 wp; uniform vec3 origin,endPoint,setting;'+chord+'void main(){gl_FragColor=columnLight(wp,cameraPosition,origin,endPoint,setting);}'});
   const mesh=new T.Mesh(g,mat);group.add(mesh);mesh.renderOrder=4;
   shafts.push({mesh,origin,endPoint,setting,c:V(x,y,z),r,s})
 }
 const n=1310,xyz=new T.BufferAttribute(new Float32Array(n*3),3),shades=xyz.clone();
 const points=new T.BufferGeometry();
 points.setAttribute('position',xyz);points.setAttribute('color',shades);
 const m=new T.PointsMaterial({...add,size:.029,vertexColors:true,opacity:.54}),dust=new T.Points(points,m);
 dust.frustumCulled=false;dust.renderOrder=5;group.add(dust);
 let seed=52;const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 const particles=Array.from({length:n},(_,i)=>{
   const power=.15+.84*rand()**4;
   shades.setXYZ(i,power,power*.74,power*.36);
   return [rand()*6.28,rand(),rand(),rand()*.024+.013]
 });
 const p=V();
 return (s,k,enabled)=>{
   const v=V(...sunDir(k.sunElevation)),t=s.tick/120;
   for(const o of shafts){
    const {origin:a,endPoint:b,setting,c,r}=o;
    a.value.copy(c).addScaledVector(v,-2.12);
    b.value.copy(c).addScaledVector(v,Math.min(6.8,(c.y+.09)/-v.y));
    setting.value.z=t;setting.value.y=o.s*(c.z<-4?.26+.74*s.gate:1);
    rod(o.mesh,a.value,b.value,r);o.mesh.visible=enabled
   }
   dust.visible=enabled;
   if(!enabled)return;
   for(let j=0;j<n;j++){
    const [a,h,l,rate]=particles[j],o=shafts[j%shafts.length];
    const d=(h+rate*t)%1;
    p.copy(o.origin.value).lerp(o.endPoint.value,.08+.85*d);
    xyz.setXYZ(j,p.x+o.r*l*sin(a+.42*t),p.y+.27*cos(a+.58*t),p.z+o.r*l*cos(a+.51*t))
   }
   xyz.needsUpdate=true
 }
}
export function lights(device){
 const group=new T.Group(),rays=new T.Group(),extra=new T.Group(),t=spot(),segments=[],tokens=[];
 group.add(rays,extra);
 const shaft=scatter(group,device);
 function shine(parent,w,amplitude){
  const m=new T.SpriteMaterial({...add,map:t,color:0xffad40,opacity:amplitude});
  const flare=new T.Sprite(m);flare.scale.setScalar(w);flare.renderOrder=8;parent.add(flare);
  return flare
 }
 const cyl=new T.CylinderGeometry(1,1,1,10,1,true);
 const mk=(color,opacity)=>new T.MeshBasicMaterial({...add,color,opacity});
 const filament=mk(0xfff6a1,.99),aura=mk(0xffa32d,.34),soft=mk(0xff9624,.095);
 const values=new Uint8Array(64*4).fill(255);
 for(let i=0;i<64;i++)values[4*i+3]=Math.round(255*T.MathUtils.smoothstep(i,0,34));
 const entrance=new T.DataTexture(values,1,64);entrance.magFilter=entrance.minFilter=T.LinearFilter;entrance.needsUpdate=true;
 for(let i=0;i<7;i++){
  const set=[filament,aura,soft].map(m=>new T.Mesh(cyl,i?m:Object.assign(m.clone(),{map:entrance})));rays.add(...set);
  segments.push({set,tip:shine(rays,1.42,2)})
 }
 const gems=new T.OctahedronGeometry(.125,1);
 for(const p of EMBERS){
   const g=new T.Group(),o=new T.Mesh(gems,new T.MeshStandardMaterial({emissive:0xff7515,emissiveIntensity:2.6,color:0xffd787,roughness:.28}));
   g.add(o);o.scale.set(.72,1.73,.72);shine(g,1.65,2.15);extra.add(g);tokens.push(g)
 }
 const ring=new T.Mesh(new T.RingGeometry(.977,1,144),new T.MeshBasicMaterial({...add,color:0xffce61,side:T.DoubleSide}));
 ring.rotation.x=-PI/2;extra.add(ring);
 const sand=new T.BufferGeometry(),grains=new T.BufferAttribute(new Float32Array(186*3),3);
 sand.setAttribute('position',grains);
 const stream=new T.Points(sand,new T.PointsMaterial({...add,color:0xffc058,size:.076}));stream.frustumCulled=false;extra.add(stream);
 const lantern=shine(group,1.33,1.63),focus=shine(group,2.04,1.45);
 const heart=new T.PointLight(0xffae44,1.35,2.72,2),ember=new T.PointLight(0xff9635,1.44,1.6,2);
 const works=new T.PointLight(0xffb064,2.28,4.25,2);
 works.position.set(-.45,-1.13,6.47);group.add(heart,ember,works);
 heart.position.set(...TARGET);focus.position.copy(heart.position);
 function shift(obj,cam,at,r){
   obj.position.copy(at).lerp(cam.position,Math.min(.42,r/cam.position.distanceTo(at)))
 }
 return {group,update(s,k,state,cam,rig){
   const now=s.tick/120,pbr=state.channel==='pbr',lit=state.light&&pbr;
   group.visible=pbr;shaft(s,k,lit&&state.fog&&!state.xray);
   rays.visible=lit;ember.visible=works.visible=lit;heart.visible=focus.visible=lit&&s.optics.focused;
   heart.intensity=1.48+s.ripple*4;
   shift(focus,cam,heart.position,.31);
   rig.lightPosition(ember.position);shift(lantern,cam,ember.position,.125);lantern.visible=lit;
   for(const [i,{set,tip}] of segments.entries()){
    const line=s.optics.segments[i];tip.visible=!!line&&line.index>=0;
    for(const m of set)m.visible=!!line;
    if(!line)continue;
    const a=V(...line.a),b=V(...line.b);
    set.forEach((m,j)=>rod(m,a,b,[.012,.033,.091][j]*(i===0?1.58:1)));
    tip.material.opacity=1.84+.28*sin(now*4+i);
    shift(tip,cam,b,.19)
   }
   for(const [i,o] of tokens.entries()){
     o.visible=s.law===3&&!s.picked[i];
     o.position.set(...EMBERS[i]);o.position.y+=.085*sin(now*3+i);o.rotation.y=2*now+i
   }
   ring.visible=s.law===3||s.law===5;
   const beat=s.beat%1,h=s.law===5;
   ring.position.set(h?TARGET[0]:ALTAR[0],.047,h?TARGET[2]:ALTAR[2]);
   ring.scale.setScalar(h?1.15+2.31*beat:.72+.028*cos(now*5));ring.material.opacity=h?.87-.49*beat:.93;
   stream.visible=h;
   if(h){
    for(let i=0;i<grains.count;i++){
      const f=(s.beat+i*.61803)%1;
      grains.setXYZ(i,TARGET[0]+(.014+.066*f)*sin(i*4),TARGET[1]+1.79*(1-f),TARGET[2]+.044*cos(i*3))
    }
    grains.needsUpdate=true
   }
 },dispose(){t.dispose();entrance.dispose()}}
}
