import {scanWater} from './scan-water.js';
import * as T from 'three';
import {MeshBasicNodeMaterial} from 'three/webgpu';
import {texture,uniform,reflector,vec2,vec3,positionWorld,smoothstep} from 'three/tsl';
const PI=Math.PI,TAU=PI*2,clamp=T.MathUtils.clamp;
const wave=(x,t)=>Math.sin(x*5.3+1.51*t)*.44+Math.sin(x*10.7-2.1*t)*.16+Math.sin(x*28.52-t)*.1;
function poolMaps(){
 // R and G encode slopes. B is a static bathymetric mask. Detail survives a
 // paused frame because every ripple is located by simulation time and seed.
 const n=512,b=new Uint8Array(n*n*4),slope=new Float32Array(n*n*2);
 const tex=new T.DataTexture(b,n,n,T.RGBAFormat);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.minFilter=tex.magFilter=T.LinearFilter;
 let seed=30485;const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
 const field=new Float32Array(n*n).fill(.5),wavelet=new Float32Array(n);
 for(let id=0;id<85;id++){
   const freq=.6+id**1.14,u=Math.round(Math.cos(id)*freq),v=Math.round(Math.sin(id)*freq);
   const phase=rnd()*TAU,a=.073/(1+id*.15);
   for(let i=0;i<n;i++)wavelet[i]=a*Math.cos(TAU*i/n+phase);
   for(let j=0;j<n;j++)for(let i=0;i<n;i++)field[j*n+i]+=wavelet[(u*i+v*j)&511]
 }
 for(let k=0;k<n*n;k++){
   b[4*k+2]=clamp(field[k]*255+rnd()*13,0,255);b[4*k+3]=255;
 }
 const points=Array.from({length:142},()=>[rnd()*n,rnd()*n,rnd(),rnd()*.48+.58]);
 let prev;
 function update(t,amount){
   const frame=Math.floor(t*40);
   if(prev===frame+':'+amount)return;prev=frame+':'+amount;
   slope.fill(0);
   for(let h=0;h<points.length*amount;h++){
     const [x,y,phase,speed]=points[h],life=(phase+frame/40*speed)%1;
     const r=2+life*13,s=Math.ceil(r+3);
     for(let j=-s;j<=s;j++)for(let i=-s;i<=s;i++){
       const l=Math.sqrt(i*i+j*j)+.001,d=r-l;
       if(Math.abs(d)>5)continue;
       const f=Math.sin(d*1.86)*Math.exp(-d*d*.18)*(1-life)*120/l;
       const k=2*(((y+j)&511)*n+((x+i)&511));slope[k]+=i*f;slope[k+1]+=j*f
     }
   }
   for(let q=0;q<n*n;q++){
     const grain=(b[q*4+2]-127)*.35;
     b[q*4]=clamp(126+grain+slope[q*2],0,255);b[q*4+1]=clamp(129-grain+slope[q*2+1],0,255)
   }
   tex.needsUpdate=true
 }
 return {tex,update}
}
// WebGL2 planar reflection uses the same drawing buffer resolution as TSL.
// An oblique near plane rejects the entire section below the road in one pass.
function mirrorPass(){
 const rt=new T.WebGLRenderTarget(8,8,{type:T.HalfFloatType});
 const cam=new T.PerspectiveCamera(),dir=new T.Vector3(),plane=new T.Plane(),clip=new T.Vector4(),q=new T.Vector4();
 return {rt,draw(renderer,scene,camera,mesh){
   if(!mesh.visible||camera.isOrthographicCamera||camera.position.y<=.025)return;
   const dims=renderer.getDrawingBufferSize(new T.Vector2());rt.setSize(dims.x,dims.y);
   cam.copy(camera,false);cam.position.y=-camera.position.y+.022;
   camera.getWorldDirection(dir);dir.y*=-1;
   cam.up.set(0,1,0).applyQuaternion(camera.quaternion);cam.up.y*=-1;
   cam.lookAt(dir.add(cam.position));cam.updateMatrixWorld();
   plane.setComponents(0,1,0,-.014).applyMatrix4(cam.matrixWorldInverse);
   clip.set(...plane.normal.toArray(),plane.constant);
   const e=cam.projectionMatrix.elements;
   q.set((Math.sign(clip.x)+e[8])/e[0],(Math.sign(clip.y)+e[9])/e[5],-1,(1+e[10])/e[14]);
   clip.multiplyScalar(2/clip.dot(q));e[2]=clip.x;e[6]=clip.y;e[10]=1+clip.z;e[14]=clip.w;
   cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
   const old=renderer.getRenderTarget(),shadow=renderer.shadowMap;
   const auto=shadow.autoUpdate;shadow.autoUpdate=false;mesh.visible=false;
   try{renderer.setRenderTarget(rt);renderer.render(scene,cam)}
   finally{shadow.autoUpdate=auto;mesh.visible=true;renderer.setRenderTarget(old)}
 }}
}
function wetRoad(nodes,patch){
 const geo=new T.PlaneGeometry(7.94,6.485).rotateX(-PI/2).translate(2.325,0,2.85);
 const water=uniform(0),lamp=uniform(1),power=uniform(.5);
 const p={transparent:true,depthWrite:false,fog:false};
 let m,ref,pass;
 if(nodes){
   m=new MeshBasicNodeMaterial(p);ref=reflector({resolutionScale:1,bounces:false,samples:0});
   ref.target.rotation.x=-PI/2;ref.target.position.y=.011;
   const g=texture(patch,positionWorld.xz.mul(.183)),offset=g.rg.sub(.5).mul(vec2(.021,-.074));
   ref.uvNode=ref.uvNode.add(offset);
   const wet=smoothstep(water,water.add(.115),g.b);
   m.colorNode=ref.rgb.min(5).mul(lamp).mul(.81).add(vec3(.013,.028,.042));
   m.opacityNode=wet.mul(.45).add(.08).mul(power)
 }else{
   pass=mirrorPass();
   m=new T.ShaderMaterial({...p,uniforms:{water,lamp,power,mirror:{value:pass.rt.texture},field:{value:patch}},
    vertexShader:`varying vec4 clip; varying vec2 plan;
      void main(){clip=projectionMatrix*modelViewMatrix*vec4(position,1.);
      plan=(modelMatrix*vec4(position,1.)).xz;gl_Position=clip;}`,
    fragmentShader:`varying vec4 clip; varying vec2 plan; uniform sampler2D mirror,field;uniform float water,lamp,power;
      void main(){
       vec3 g=texture2D(field,plan*.183).rgb;
       vec2 st=clip.xy/clip.w*.5+.5;
       vec3 image=texture2D(mirror,vec2(1.-st.x,st.y)+(g.rg-.5)*vec2(.021,.074)).rgb;
       float wet=smoothstep(water,water+.115,g.b);
       gl_FragColor=vec4(min(image,vec3(5.))*lamp*.81+vec3(.013,.028,.042),(.08+.45*wet)*power);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
      }`})
 }
 const mesh=new T.Mesh(geo,m);mesh.position.y=.011;mesh.renderOrder=2;mesh.name='StreetReflection';
 return {mesh,ref,pass,
   update(s,k,lit,visible){
    mesh.visible=visible;water.value=.513-.139*(1-Math.exp(-s.surfaceMm*1.9));
    lamp.value=lit?1:.44;power.value=(.65+.35*Math.min(1,s.surfaceMm*2))*Math.pow(k.rainRateMmHr/220,.28)
   },
   dispose(){pass?.rt.dispose();ref?.dispose()}
 }
}
function curtain(axis,sign){
 const n=144,r=6,len=axis===0?6.322:6.122;
 const g=new T.PlaneGeometry(1,1,n,r),p=g.attributes.position;
 const rgb=new T.BufferAttribute(new Float32Array(p.count*3),3);g.setAttribute('color',rgb);
 const m=new T.MeshBasicMaterial({transparent:true,vertexColors:true,opacity:.48,side:T.DoubleSide,depthWrite:false});
 const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=3;
 const line=new T.Line(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array((n+1)*3),3)),
   new T.LineBasicMaterial({transparent:true,color:0xc3fbff,opacity:.91,depthWrite:false}));
 line.renderOrder=4;line.frustumCulled=false;mesh.add(line);
 return {mesh,update(y,ratio,t){
   for(let i=0;i<=n;i++){
    const a=(i*2/n-1)*len,x=axis===0?a:sign*6.322,z=axis===0?sign*6.122:a;
    const dy=(.012*wave(x+z,t)+.026*Math.exp(-.13*Math.min(i,n-i)))*Math.min(1,ratio*18);
    for(let j=0;j<=r;j++){
      const k=i+j*(n+1),f=(j/r)**1.6;
      p.setXYZ(k,x,y+dy-(y+dy+1.31)*f,z);
      const sparkle=(.85+.18*Math.sin(a*8+t)+.13*Math.cos(a*27-t))*(1-f*.74);
      rgb.setXYZ(k,.01+sparkle*.045,.10+sparkle*.23,.13+sparkle*.31)
    }
    line.geometry.attributes.position.setXYZ(i,x,y+dy,z)
   }
   p.needsUpdate=rgb.needsUpdate=line.geometry.attributes.position.needsUpdate=true
 }}
}
function conduit(){
 const n=56,r=176;
 const g=new T.PlaneGeometry(1,1,n,r),p=g.attributes.position;
 const colors=new T.BufferAttribute(new Float32Array(p.count*3),3);g.setAttribute('color',colors);
 const surf=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
 surf.frustumCulled=false;
 const seal=new T.Mesh(new T.CircleGeometry(.768,96),new T.MeshPhysicalMaterial({roughness:.09,color:0x20313c,transparent:true,opacity:.05,depthWrite:false,clearcoat:.21,envMapIntensity:.018}));
 seal.position.set(2,-2.31,6.236);seal.renderOrder=4;
 const face=new T.Mesh(new T.PlaneGeometry(1,1,1,56),new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.91,side:T.DoubleSide}));
 const faceTint=new T.BufferAttribute(new Float32Array(114*3),3);face.geometry.setAttribute('color',faceTint);
 face.frustumCulled=false;face.renderOrder=2;
 return {surf,seal,face,update(s,t,on){
   const h=s.pipeFill*1.54,y=h-.77,half=Math.sqrt(Math.max(0,.77*.77-y*y)),gp=face.geometry.attributes.position;
   face.visible=surf.visible=on&&h>0;seal.visible=on;
   if(!surf.visible)return;
   for(let j=0;j<=56;j++){
    const yy=-.77+h*j/56,w=Math.sqrt(Math.max(0,.77*.77-yy*yy));
    const glint=.012+.04*(j/56)**3+.11*Math.exp(-Math.abs(56-j)*2);
    for(const side of [0,1])faceTint.setXYZ(2*j+side,.19*glint,.6*glint,glint);
    gp.setXYZ(2*j,2-w,-2.31+yy,6.215);gp.setXYZ(2*j+1,2+w,-2.31+yy,6.215)
   }
   gp.needsUpdate=faceTint.needsUpdate=true;
   for(let j=0;j<=r;j++)for(let i=0;i<=n;i++){
    const k=i+j*(n+1),a=(i*2/n-1),z=6.215-12.312*j/r;
    const f=wave(z*1.75+a*.18,-t*2.1*s.use)+Math.sin(z*36-a*3-t*10*s.use)*.14+Math.cos(a*32+z*17+t*5*s.use)*.128+Math.cos(a*9-z*57+Math.sin(a*34)+t*s.use*6)*.11;
    const dy=(1-a*a)*f*.033*Math.min(1,h*8)*Math.min(j,1);
    p.setXYZ(k,2+half*a,-2.31+y+dy,z);
    const v=(.12+.67*(.72+f)**4)*Math.exp(-j*.05)*(1-.5*a*a);
    colors.setXYZ(k,.005+.033*v,.013+.10*v,.019+.149*v)
   }
   colors.needsUpdate=p.needsUpdate=true;g.computeVertexNormals()
 }}
}
export function waterSystem(group,nodes){
 const patch=poolMaps(),road=wetRoad(nodes,patch.tex);group.add(road.mesh);if(nodes)group.add(road.ref.target);
 const film=new T.MeshPhysicalMaterial({color:0x163035,metalness:.13,roughness:.128,clearcoat:.8,normalMap:patch.tex,normalScale:new T.Vector2(.13,.13),transparent:true,opacity:.6,depthWrite:false});
 const pond=new T.Mesh(new T.CircleGeometry(1,96).rotateX(-PI/2),film);pond.position.set(-3.58,-.13,2.78);pond.scale.set(1.15,1,1.63);group.add(pond);
 const pipe=conduit();group.add(pipe.surf,pipe.face,pipe.seal);
 const sheets=[curtain(0,1),curtain(1,1),curtain(0,-1),curtain(1,-1)];
 const pool=new T.Mesh(new T.PlaneGeometry(12.635,12.24).rotateX(-PI/2),film);group.add(pool);
 for(const o of sheets)group.add(o.mesh);
 const scan=scanWater(nodes,[road.mesh,pool,pond,pipe.face,pipe.surf,pipe.seal,...sheets.flatMap(c=>[c.mesh,...c.mesh.children])]);
 return {road,pipe,pool,pond,scan,update(s,k,lit,layers,pbr,cam){
   const t=s.tick/120;
   patch.update(t,k.rainRateMmHr/220);
   road.update(s,k,lit,pbr&&layers[0].visible&&cam.isPerspectiveCamera&&cam.position.y>.025);
   pond.visible=pbr&&layers[0].visible;pond.position.y=-.165+Math.min(.094,s.surfaceMm*.012+s.bedRatio*.061);
   pipe.update(s,t,pbr&&layers[3].visible);
   const y=-1.31+s.bedHeadMm/1000;
   pool.position.y=y;pool.visible=pbr&&s.bed>0&&layers[2].visible;
   for(const c of sheets){c.mesh.visible=pool.visible;if(pool.visible)c.update(y,s.bedRatio,t)}
 },dispose(){road.dispose()}}
}
