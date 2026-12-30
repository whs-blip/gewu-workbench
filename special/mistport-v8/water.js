import * as T from './three.js';

export function makeWater(scene) {
  // Tileable, mip-filtered noise yields smaller ripples close to the camera.
  const data = new Uint8Array(128*128*4);
  let seed=48836;
  for(let i=0;i<data.length;i++) {
    seed=seed*16807%2147483647;
    data[i]=seed%256;
  }
  const chop=new T.DataTexture(data,128,128);
  chop.wrapS=chop.wrapT=T.RepeatWrapping;
  chop.magFilter=T.LinearFilter;
  chop.minFilter=T.LinearMipmapLinearFilter;
  chop.generateMipmaps=true;
  chop.needsUpdate=true;
  const target=new T.WebGLRenderTarget(512,288);
  const mirror=new T.PerspectiveCamera(), projection=new T.Matrix4();
  const forward=new T.Vector3(), up=new T.Vector3(), rotation=new T.Quaternion();
  const plane=new T.Plane(), clip=new T.Vector4(), q=new T.Vector4();
  const uniforms={t:{value:0},amount:{value:0},chop:{value:chop},
    reflected:{value:target.texture},projector:{value:projection},mist:{value:new T.Color(0x183946)}};
  const material=new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      uniform mat4 projector;
      varying vec3 world;
      varying vec4 mirrorPos;
      void main(){
        vec4 wp=modelMatrix*vec4(position,1.);
        world=wp.xyz;
        mirrorPos=projector*wp;
        gl_Position=projectionMatrix*viewMatrix*wp;
      }`,
    fragmentShader:`
      uniform sampler2D chop,reflected;
      uniform vec3 mist;
      uniform float t,amount;
      varying vec3 world;
      varying vec4 mirrorPos;
      float hash(vec2 p){
        vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      vec2 rain(vec2 p) {
        vec2 id=floor(p);
        float phase=fract(hash(id)+t*1.24);
        vec2 off=fract(p)-.31-.38*vec2(hash(id+7.),hash(id-9.));
        float r=length(off), x=r-.31*phase;
        return off/max(.001,r)*sin(110.*x)*exp(-810.*x*x)*(1.-phase);
      }
      void main(){
        vec3 eye=cameraPosition-world;
        float d=length(eye);
        eye/=max(d,.001);
        vec2 p=world.xz;
        vec2 w=texture2D(chop,p*vec2(.005,.013)+t*vec2(.002,-.004)).rg-.5;
        w+=.62*(texture2D(chop,p.yx*vec2(.019,.034)+t*vec2(-.006,.003)).ba-.5);
        w+=.43*(texture2D(chop,p*vec2(.081,.054)+t*vec2(.003,.014)).gr-.5);
        if(d<40.) w+=rain(p*.91)*(1.-smoothstep(10.,40.,d));
        float f=pow(1.-clamp(eye.y+dot(eye.xz,w)*.085,0.,1.),4.);
        // Distant windows stretch across the water perpendicular to each quay.
        vec2 street=abs(mod(p+40.,80.)-40.);
        vec2 hit=p-eye.xz*min(32.,13./max(eye.y,.18))+w*3.2;
        if(street.x<street.y) hit=hit.yx;
        vec2 cell=hit*vec2(.41,.064);
        float strength=hash(floor(cell));
        float glint=1.-smoothstep(.07,.43,abs(fract(cell.x)-.5));
        vec3 illumination=mix(vec3(.16,.68,.89),vec3(1.,.15,.045),step(.61,hash(floor(cell*.23))));
        vec3 fake=vec3(.009,.026,.037)+illumination*glint*pow(strength,6.)*(.29+.34*w.y);
        vec3 reflectedColor=fake;
        if(amount>0. && mirrorPos.w>0.){
          vec2 uv=mirrorPos.xy/mirrorPos.w*.5+.5;
          float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
          uv+=w*vec2(.023,.047);
          vec3 sampleColor=texture2D(reflected,clamp(uv,.002,.998)).rgb;
          reflectedColor=mix(fake,sampleColor,amount*smoothstep(.0,.049,edge));
        }
        vec3 col=vec3(.0015,.008,.012)+reflectedColor*(.34+.54*f);
        float haze=d*.00355;
        gl_FragColor=vec4(mix(mist,col,exp(-haze*haze)),1.);
      }`
  });
  const mesh=new T.Mesh(new T.PlaneGeometry(3600,3600),material);
  mesh.rotation.x=-Math.PI/2;
  scene.add(mesh);

  let mirrorEnabled=true;
  function update(renderer,camera,time,deck,otherFloors=[]) {
    uniforms.t.value=time;
    camera.getWorldPosition(mirror.position);
    const base=deck?.height||0;
    const y=mirror.position.y-base;
    uniforms.amount.value=0;
    if(deck) deck.reflect.value=0;
    if(!mirrorEnabled||y<=.02||y>=35)return;
    const amount=1-T.MathUtils.smoothstep(y,19,35);
    const resolution=deck?768:512;
    const aspect=camera.aspect;
    target.setSize(Math.round(resolution*Math.min(1,aspect)),Math.round(resolution/Math.max(1,aspect)));
    camera.getWorldQuaternion(rotation);
    forward.set(0,0,-1).applyQuaternion(rotation);
    up.set(0,1,0).applyQuaternion(rotation);
    forward.y*=-1; up.y*=-1;
    mirror.up.copy(up).negate();
    mirror.position.y=base-y;
    mirror.lookAt(forward.add(mirror.position));
    mirror.updateMatrixWorld();
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    // Oblique near plane clips submerged tower foundations out of the reflection.
    plane.setComponents(0,1,0,-base).applyMatrix4(mirror.matrixWorldInverse);
    clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
    const e=mirror.projectionMatrix.elements;
    q.set((Math.sign(clip.x)+e[8])/e[0],(Math.sign(clip.y)+e[9])/e[5],-1,(1+e[10])/e[14]);
    const dot=clip.dot(q);
    if(dot<=.0001) {uniforms.amount.value=0;return;}
    clip.multiplyScalar(2/dot);
    e[2]=clip.x; e[6]=clip.y; e[10]=clip.z+1; e[14]=clip.w;
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
    projection.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    const previous=renderer.getRenderTarget();
    if(deck)deck.floors.visible=false;
    for(const floor of otherFloors)floor.visible=false;
    mesh.visible=false;
    renderer.setRenderTarget(target);
    if(!renderer.autoClear) renderer.clear();
    renderer.render(scene,mirror);
    renderer.setRenderTarget(previous);
    mesh.visible=true;
    for(const floor of otherFloors)floor.visible=true;
    if(deck){
      deck.floors.visible=true;
      deck.reflect.value=amount;
    }else uniforms.amount.value=amount;
  }
  return {mesh,update,setMirrorEnabled(v){mirrorEnabled=Boolean(v)},get mirrorEnabled(){return mirrorEnabled},projector:uniforms.projector,reflected:uniforms.reflected};
}
