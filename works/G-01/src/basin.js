import * as T from 'three';
import {MeshBasicNodeMaterial} from 'three/webgpu';
import {Fn,positionWorld,uniform,reflector,vec2,vec3,float,mix,sin,cos} from 'three/tsl';

const level=-.008;
function glass(device,ref,rt,U){
 const opts={side:T.DoubleSide,fog:false};
 if(device.nodes){
  const m=new MeshBasicNodeMaterial(opts),old=ref.uvNode;
  m.colorNode=Fn(()=>{
    const p=positionWorld.xz.sub(vec2(0,1.1)),radius=p.length();
    const f=U.basin,t=f.x;
    const impulse=sin(radius.mul(42).sub(t.mul(17))).mul(f.y).mul(radius.mul(-1.45).exp());
    const n=vec2(sin(p.y.mul(44).add(t)),cos(p.x.mul(32).add(t.mul(1.43)))).mul(.00037)
      .add(p.div(radius.add(.012)).mul(impulse.mul(.009)));
    ref.uvNode=old.add(n);
    const m=ref;
    const base=mix(vec3(.028,.152,.173),m.rgb.mul(.88),m.a.mul(.77));
    const rim=radius.sub(float(1).sub(f.y).mul(1.47)).abs().mul(-171).exp().mul(f.y);
    return base.add(vec3(.013,.065,.089)).add(vec3(1,.73,.35).mul(rim)).mul(f.z)
  })();
  return m
 }
 return new T.ShaderMaterial({...opts,uniforms:{...U,rmap:{value:rt.texture}},
   vertexShader:`varying vec3 wp;
   void main(){vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
   fragmentShader:`varying vec3 wp;
    uniform sampler2D rmap;uniform vec4 basin;uniform mat4 clipMatrix;
    void main(){
      vec2 p=wp.xz-vec2(0.,1.1);float r=length(p),t=basin.x;
      float pulse=sin(r*42.-17.*t)*basin.y*exp(-r*1.45);
      vec2 n=.00037*vec2(sin(44.*p.y+t),cos(32.*p.x+1.43*t))+.009*p/(r+.012)*pulse;
      vec4 q=clipMatrix*vec4(wp,1.);
      vec4 mir=texture2D(rmap,q.xy/q.w*.5+.5+n*vec2(1.,-1.));
      float ring=exp(-171.*abs(r-(1.-basin.y)*1.47))*basin.y;
      vec3 base=mix(vec3(.028,.152,.173),.88*mir.rgb,mir.a*.77);
      gl_FragColor=vec4((base+vec3(.013,.065,.089)+vec3(1.,.73,.35)*ring)*basin.z,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`})
}
export function basin(device){
 const renderer=device.renderer,rt=new T.RenderTarget(64,64,{type:T.HalfFloatType});
 const U={clipMatrix:uniform(new T.Matrix4()),basin:uniform(new T.Vector4())};
 const ref=device.nodes?reflector({resolutionScale:1,bounces:false,samples:0}):null;
 if(ref){
   ref.target.rotation.x=-Math.PI/2;ref.target.position.y=level;ref.target.updateMatrixWorld(true);
   const draw=ref.reflector.updateBefore.bind(ref.reflector);
   ref.reflector.updateBefore=frame=>{
     const {scene}=frame,bg=scene.background,auto=renderer.shadowMap.autoUpdate;
     try{scene.background=null;renderer.shadowMap.autoUpdate=false;return draw(frame)}
     finally{scene.background=bg;renderer.shadowMap.autoUpdate=auto}
   }
 }
 const surface=new T.Mesh(new T.PlaneGeometry(2.8,1.10).rotateX(-Math.PI/2),glass(device,ref,rt,U));
 surface.position.set(0,level,1.10);surface.name='BlackStoneWater';
 const dims=new T.Vector2(),dir=new T.Vector3(),persp=new T.PerspectiveCamera(),ortho=new T.OrthographicCamera();
 function mirror(scene,camera){
   const cam=camera.isOrthographicCamera?ortho:persp;
   cam.copy(camera,false);cam.position.y=2*level-camera.position.y;
   camera.getWorldDirection(dir);dir.y*=-1;
   cam.up.set(0,1,0).applyQuaternion(camera.quaternion);cam.up.y*=-1;
   cam.lookAt(dir.add(cam.position));cam.updateMatrixWorld(true);
   renderer.getDrawingBufferSize(dims);rt.setSize(dims.x,dims.y);
   const p=new T.Plane().setComponents(0,1,0,-level).applyMatrix4(cam.matrixWorldInverse);
   const clip=new T.Vector4(...p.normal.toArray(),p.constant),e=cam.projectionMatrix.elements;
   const q=new T.Vector4(Math.sign(clip.x),Math.sign(clip.y),1,1).applyMatrix4(cam.projectionMatrixInverse);
   clip.multiplyScalar(2/clip.dot(q));e[2]=clip.x-e[3];e[6]=clip.y-e[7];e[10]=clip.z-e[11];e[14]=clip.w-e[15];
   cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
   const old=renderer.getRenderTarget(),bg=scene.background,auto=renderer.shadowMap.autoUpdate;
   scene.background=null;surface.visible=false;renderer.shadowMap.autoUpdate=false;
   try{renderer.setRenderTarget(rt);renderer.render(scene,cam);U.clipMatrix.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)}
   finally{renderer.setRenderTarget(old);surface.visible=true;scene.background=bg;renderer.shadowMap.autoUpdate=auto}
 }
 return {surface,ref,rt,update(scene,cam,state,s){
   U.basin.value.set(s.tick/120,s.ripple,state.light?1:.12,0);
   surface.material.wireframe=state.channel==='wire';
   if(!ref&&cam.position.y>level)mirror(scene,cam)
 },dispose(){rt.dispose();ref?.dispose()}}
}
