import {makeGlass} from './glass.js';
import * as T from 'three';
import {MeshBasicNodeMaterial} from 'three/webgpu';
import {Fn,vec2,vec4,positionWorld,cameraPosition,uniform,texture,glslFn,wgslFn,screenUV,reflector} from 'three/tsl';

// The algebra only operates on sampled values. Texture bindings and projection
// are constructed independently by the node path and the WebGL2 program.
const args='vec3 p,vec3 eye,vec3 lamp,vec4 reef,vec4 hull,vec4 a,vec4 b,vec4 hi,vec4 mir,vec4 bottom,vec4 dyn,vec4 opt,vec4 centre,vec4 axis,vec4 place';
const equation=`
 vec2 q = p.xz;
 vec2 rp = q-place.xy;
 vec2 bd = q-place.zw;
 vec2 bp = vec2(dot(bd,vec2(0.99156,-0.12963)),dot(bd,vec2(0.12963,0.99156)));
 float wind = dyn.x;
 float glow = dyn.y;
 float scan = dyn.z;
 float ray = dyn.w;
 float fog = opt.x;
 float lights = opt.y;
 float tick = opt.z;
 float channel = opt.w;
 vec3 dir = normalize(eye-p);
 float rng = length(eye-p);
 float dust = hi.a-0.5;
 float wr = (a.b-0.5)*0.52+(b.b-0.5)*0.4;
 float shore = length(rp*vec2(0.86,1.18));
 float beam = length(bp*vec2(0.232,1.04));
 float split = clamp(1.0-abs(rp.y)*0.70,0.0,1.0);
 float rb = (1.0-smoothstep(1.16,1.54,abs(rp.y)))*(1.0-smoothstep(5.65,6.8,rp.x))*smoothstep(-0.85,-0.21,rp.x);
 float bb = (1.0-smoothstep(1.0,1.81,abs(bp.y)))*(1.0-smoothstep(8.0,9.4,bp.x))*smoothstep(-2.82,-2.2,bp.x);
 float smoke = max(sqrt(max(0.0,reef.a))*rb,hull.a*bb*0.43);
 float rot = reef.z*rb+hull.z*bb;
 float wake = smoothstep(0.01,0.85,smoke+wr*0.25);
 float edge = smoothstep(0.38,0.95,1.0-abs(smoke-0.53)*2.65+wr)*smoothstep(0.003,0.08,smoke);
 float r1 = sin(shore*57.0-tick*5.5+wr*6.4)*exp(-shore*2.0);
 float r2 = sin(beam*99.0-tick*5.0+wr*4.4)*exp(-beam*2.8);
 float rings = (r1+r2)*0.6;
 vec2 slopes = (a.rg-vec2(0.5))*0.61+(b.rg-vec2(0.5))*0.35+(hi.rg-vec2(0.5))*0.16;
 float g = slopes.y+wr*0.17+rings*0.15;
 vec3 normal = normalize(vec3(slopes.x*0.28,1.0,g*0.43));
 float nd = clamp(dot(normal,dir),0.01,1.0);
 float fres = pow(1.0-nd,4.0);
 float crest = smoothstep(0.125,0.32,g+0.063*wr+0.03*edge);
 float shell = (1.0-smoothstep(0.02,0.45,shore))+(1.0-smoothstep(0.04,0.70,beam));
 float ripple = smoothstep(0.07,0.32,rings+0.095*wr+0.27*g);
 float foam = clamp(0.19*wake+0.81*edge+0.19*min(abs(rot)*0.14,1.0)+0.35*ripple,0.0,1.0);
 float flicker = smoothstep(0.09,0.53,0.85*hi.b+0.62*a.a+0.40*b.a+0.4*g-0.66);
 float sparkle = min(1.7,dust*0.14+0.2+flicker*flicker*1.25+crest*0.72);
 vec3 river = vec3(0.002,0.019,0.029)+vec3(0.067,0.138,0.161)*fres*(0.54+wr*0.55);
 vec3 wave = river+vec3(0.092,0.148,0.184)*(crest*0.28+ripple*0.22)*sparkle;
 vec3 reflected = mix(wave,mir.rgb*0.52+wave*0.21,clamp(mir.a,0.0,1.0)*0.92);
 vec3 moon = reflected*clamp(1.0-shell*0.79,0.23,1.0)+vec3(0.4,0.53,0.61)*foam*sparkle*(0.37+edge*0.91)*(1.0-0.63*smoothstep(3.1,6.9,rp.x));
 vec2 axisLamp = normalize(eye.xz-lamp.xz+vec2(0.0001));
 vec2 delta = p.xz-lamp.xz;
 float az = dot(axisLamp,delta);
 float expect = lamp.y*length(lamp.xz-eye.xz)/max(eye.y+lamp.y,0.02);
 float side = abs(dot(delta,vec2(-axisLamp.y,axisLamp.x))+0.28*slopes.x);
 float spec = exp(-side*side/(0.011+0.009*abs(az)))*exp(-abs(az-expect)*0.85)*smoothstep(-0.21,0.018,az);
 float flash = exp(-abs(g+(az-expect)*0.074)*13.0)*(0.46+hi.a);
 float halo = exp(-side*2.85)*exp(-abs(az-1.0)*0.83);
 vec3 gold = vec3(1.0,0.46,0.121)*glow*(spec*(0.062+3.4*flash)+halo*0.056);
 float haze = 1.0-exp(-fog*min(rng,45.0)*0.056);
 vec3 photo = mix((moon+gold+bottom.rgb*vec3(0.022,0.069,0.08)*(0.12+nd*0.83))*lights,vec3(0.097,0.15,0.225),haze);
 vec2 gridPos = (q-place.xy)/0.20;
 vec2 aa = max(fwidth(gridPos),vec2(0.0001));
 vec2 gridLine = abs(fract(gridPos+vec2(0.5))-vec2(0.5))/aa;
 float grid = (1.0-smoothstep(0.23,1.16,min(gridLine.x,gridLine.y)))*(1.0-smoothstep(0.07,0.32,max(aa.x,aa.y)));
 float iso = min(abs(abs(rot)-2.0),abs(abs(rot)-6.0));
 float contour = 1.0-smoothstep(0.04,clamp(fwidth(rot)*0.83,0.08,2.0),iso);
 vec3 dye = mix(vec3(0.032,0.13,0.18),vec3(0.38,0.105,0.041),step(0.0,rot));
 vec3 paper = vec3(0.752,0.704,0.594)*(0.96+wr*0.125+dust*0.11);
 float ink = clamp(foam*0.65+abs(rot)*0.037+shell*0.26+grid*0.29+contour*0.9,0.0,0.97);
 vec3 printColor = mix(paper,dye*0.37,ink);
 vec3 study = mix(vec3(0.003,0.012,0.021),mix(vec3(0.045,0.49,0.83),vec3(1.0,0.241,0.054),step(0.0,rot)),min(1.0,abs(rot)*0.14+smoke*0.25))+vec3(0.21,0.42,0.53)*(grid*0.26+contour*0.8);
 vec3 pq = p-centre.xyz;
 float dist = mix(length(pq)-centre.w,dot(pq,axis.xyz),axis.w)+wr*wind;
 float seam = exp(-abs(dist)*36.0);
 vec3 glowRim = mix(vec3(0.25,0.93,1.25),vec3(1.14,0.82,0.52),smoothstep(-0.024,0.024,dist))*seam;
 vec3 clean = mix(photo,study,ray*0.87);
 vec3 cut = mix(clean,printColor,smoothstep(-0.012,0.012,dist)*scan)+scan*glowRim;
 vec3 gray = vec3(0.085+nd*0.06+0.24*foam);
 vec3 diag = mix(vec3(0.018,0.048,0.078),normal*0.5+vec3(0.5),step(1.5,channel));
 vec3 aux = mix(diag,vec3(0.13+0.26*foam),step(2.5,channel));
 vec3 debugColor = mix(aux,vec3(1.0-0.65*shell),step(3.5,channel));
 return mix(mix(cut,gray,step(channel,-0.5)),debugColor,step(0.5,channel));`;
function shade(gpu){
 if(!gpu)return glslFn('vec3 riverLight('+args+'){'+equation+'}');
 // All inputs have explicit types. The numerical body consists solely of
 // straight-line scalar and vector expressions shared by GLSL and WGSL.
 const fields=args.replace(/vec([234]) (\w+)/g,'$2:vec$1f');
 const body=equation.replace(/\b(float|vec[234]) (\w+) =/g,'let $2 =').replace(/\bvec([234])\(/g,'vec$1f(');
 return wgslFn('fn riverLight('+fields+')->vec3f{'+body+'}')
}
function material(device,F,map,rt,U,glass,ref){
 const {renderer,nodes}=device;
 if(nodes){
  const m=new MeshBasicNodeMaterial({fog:false,side:T.DoubleSide});
  const light=shade(renderer.backend.isWebGPUBackend);
  const uv0=ref.uvNode;
  m.colorNode=Fn(()=>{
   const q=positionWorld.xz,t=U.dynTime.z;
   const a=texture(map,q.mul(vec2(0.112,0.098)).sub(vec2(t.mul(.013),t.mul(.003))));
   const b=texture(map,q.mul(vec2(.284,.236)).add(vec2(t.mul(.009),t.mul(.015))));
   const hi=texture(map,q.mul(.89).sub(vec2(t.mul(.024),t.mul(.028))));
   ref.uvNode=uv0.add(a.xy.add(b.xy).sub(1).mul(vec2(.008,-.07)));
   const mir=ref;
   const bottom=texture(glass.rt.texture,screenUV.add(a.xy.sub(.5).mul(.008)));
   const d=q.sub(U.place.zw);
   const local=vec2(d.dot(vec2(.99156,-.12963)),d.dot(vec2(.12963,.99156)));
   const drift=a.rb.sub(.5).mul(.034);
   const reef=texture(F.rock,q.sub(U.place.xy).add(drift).div(.05).add(vec2(26.5,32.5)).div(vec2(168,64)));
   const hull=texture(F.boat,local.add(drift).div(.08).add(vec2(40.5,24.5)).div(vec2(160,48)));
   return light(positionWorld,cameraPosition,U.lamp,reef,hull,a,b,hi,mir,bottom,U.dyn,U.dynTime,U.centre,U.axis,U.place)
  })();
  return m
 }
 return new T.ShaderMaterial({side:T.DoubleSide,fog:false,
   uniforms:{...U,underMap:{value:glass.rt.texture},rockField:{value:F.rock},hullField:{value:F.boat},ripples:{value:map},mirrorMap:{value:rt.texture}},
   vertexShader:`varying vec3 world;
   void main(){vec4 p=modelMatrix*vec4(position,1.);world=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
   fragmentShader:`
    varying vec3 world;
    uniform sampler2D rockField,hullField,ripples,mirrorMap,underMap;uniform vec2 dimensions;
    uniform vec3 lamp;
    uniform vec4 dyn,dynTime,centre,axis,place;
    uniform mat4 matrix;
    vec3 riverLight(${args}){${equation}}
    void main(){
      vec2 q=world.xz;
      float t=dynTime.z;
      vec4 a=texture2D(ripples,q*vec2(.112,.098)-vec2(.013,.003)*t);
      vec4 b=texture2D(ripples,q*vec2(.284,.236)+vec2(.009,.015)*t);
      vec4 hi=texture2D(ripples,q*.89-vec2(.024,.028)*t);
      vec4 st=matrix*vec4(world,1.);
      vec2 uv=st.xy/st.w*.5+.5+(a.xy+b.xy-1.)*vec2(.008,.087);
      vec4 mir=texture2D(mirrorMap,uv);
      vec2 drift=(a.rb-.5)*.034;
      vec4 bottom=texture2D(underMap,gl_FragCoord.xy/dimensions+(a.xy-.5)*.008);
      vec2 local=mat2(.99156,.12963,-.12963,.99156)*(q-place.zw);
      vec4 reef=texture2D(rockField,((q-place.xy+drift)/.05+vec2(26.5,32.5))/vec2(168.,64.));
      vec4 hull=texture2D(hullField,((local+drift)/.08+vec2(40.5,24.5))/vec2(160.,48.));
      gl_FragColor=vec4(riverLight(world,cameraPosition,lamp,reef,hull,a,b,hi,mir,bottom,dyn,dynTime,centre,axis,place),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`})
}
export async function makeRiver(device,F,bank,bed){
 const rt=new T.RenderTarget(64,64,{type:T.HalfFloatType});
 const map=await new T.TextureLoader().loadAsync('./assets/ripples.png');
 map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=1;
 const U={lamp:uniform(new T.Vector3()),matrix:uniform(new T.Matrix4())};
 for(const name of ['dyn','dynTime','centre','axis','place'])U[name]=uniform(new T.Vector4());
 const glass=makeGlass(device,U,bank,bed);
 const ref=device.nodes?reflector({resolutionScale:1,bounces:false,samples:0}):null;
 if(ref){
  ref.target.rotation.x=-Math.PI/2;ref.target.position.y=.0001;ref.target.updateMatrixWorld(true);
  const orig=ref.reflector.updateBefore.bind(ref.reflector);
  ref.reflector.updateBefore=frame=>{
   const scene=frame.scene,bg=scene.background;
   glass.group.visible=false;scene.background=null;
   try{return orig(frame)}finally{glass.group.visible=true;scene.background=bg}
  }
 }
 const m=material(device,F,map,rt,U,glass,ref);
 const sheet=new T.PlaneGeometry(12.6,12.2,90,180).rotateX(-Math.PI/2),p=sheet.attributes.position;
 for(let i=0;i<p.count;i++)p.setX(i,T.MathUtils.lerp(bank(p.getZ(i)),6.3,(p.getX(i)+6.3)/12.6));
 const surface=new T.Mesh(sheet,m);
 surface.name='RiverSurface';
 const v=new T.Vector2(),cam=new T.PerspectiveCamera(),dir=new T.Vector3();
 function mirror(scene,camera,overlay){
  const r=device.renderer;
  cam.copy(camera,false);
  cam.position.y=-camera.position.y;
  camera.getWorldDirection(dir);dir.y=-dir.y;
  cam.up.set(0,1,0).applyQuaternion(camera.quaternion);cam.up.y=-cam.up.y;
  cam.lookAt(dir.add(cam.position));cam.updateMatrixWorld(true);
  r.getDrawingBufferSize(v);
  rt.setSize(v.x,v.y);
  const plane=new T.Plane().setComponents(0,1,0,0).applyMatrix4(cam.matrixWorldInverse);
  const clip=new T.Vector4(...plane.normal.toArray(),plane.constant),e=cam.projectionMatrix.elements;
  const q=new T.Vector4((Math.sign(clip.x)+e[8])/e[0],(Math.sign(clip.y)+e[9])/e[5],-1,(1+e[10])/e[14]);
  clip.multiplyScalar(2/clip.dot(q));e[2]=clip.x;e[6]=clip.y;e[10]=1+clip.z;e[14]=clip.w;
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  const old=r.getRenderTarget(),bg=scene.background;
  const auto=r.shadowMap.autoUpdate;r.shadowMap.autoUpdate=false;
  overlay.visible=false;scene.background=null;
  try{r.setRenderTarget(rt);r.render(scene,cam);U.matrix.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)}
  finally{r.setRenderTarget(old);overlay.visible=true;scene.background=bg;r.shadowMap.autoUpdate=auto}
 }
 return {surface,glass,ref,rt,U,mirror,update(state,s,k,src,lit){
   const az=k.azimuth*Math.PI/180,el=k.elevation*Math.PI/180;
   U.centre.value.set(k.cx,k.cy,k.cz,k.radius);
   U.axis.value.set(Math.cos(az)*Math.cos(el),Math.sin(el),Math.sin(az)*Math.cos(el),+state.plane);
   U.place.value.set(src.rock.position.x,src.rock.position.z,src.boat.position.x,src.boat.position.z);
   U.lamp.value.copy(src.emitter.getWorldPosition(new T.Vector3()));
   U.dyn.value.set(k.noise*.003+k.burn*.001,lit?k.lanternGlow:0,+(state.mode==='dissolve'),+state.xray);
   U.dynTime.value.set(state.fog?k.fogDensity:0,state.light?1:.24,s.tick/120,s.version===1?-1:['pbr','albedo','normal','roughness','ao','wire'].indexOf(state.channel));
   m.wireframe=state.channel==='wire'
 },dispose(){rt.dispose();map.dispose();ref?.dispose();glass.dispose()}}
}
