import * as T from 'three';
import {MeshBasicNodeMaterial} from 'three/webgpu';
import {vec2,vec3,uniform,uv,texture,screenUV,mix} from 'three/tsl';

// The mirrored pass and the film buffer keep linear radiance until the final ACES transform.
export function film(device,scene,ground,wet,noise){
  const {renderer:r,nodes}=device;
  function target(mips){
    const rt=new T.RenderTarget(16,16,{type:T.HalfFloatType,minFilter:mips?T.LinearMipmapLinearFilter:T.LinearFilter,generateMipmaps:mips});
    return rt
  }
  const beauty=target(true),mirror=target(false),refCam=new T.PerspectiveCamera();
  const screen=new T.Scene(),pick=new T.OrthographicCamera(-1,1,1,-1,0,2);
  const size=uniform(new T.Vector2()),glow=uniform(.42),wetness=uniform(.45);
  const turn=uniform(0);
  function mat(body,fn){
    if(nodes){
      const m=new MeshBasicNodeMaterial();
      m.colorNode=fn();m.fog=false;return m
    }
    return new T.ShaderMaterial({uniforms:{shot:{value:beauty.texture},reflection:{value:mirror.texture},grainMap:{value:noise},size,glow,wetness,turn},
      vertexShader:'varying vec2 tc; void main(){tc=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`uniform sampler2D shot,reflection,grainMap;
      uniform vec2 size;
      uniform float glow,wetness,turn;
      varying vec2 tc;
      void main(){ ${body}
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`})
  }
  wet.material=mat(`
    vec3 patchy=texture2D(grainMap,tc).rgb;
    vec2 p=gl_FragCoord.xy/size;
    vec2 off=(patchy.rg-.5)*vec2(.024,.094);
    vec3 b=texture2D(reflection,vec2(1.-p.x,p.y)+off).rgb;
    gl_FragColor=vec4(min(b,vec3(5.))*wetness*patchy.b*patchy.b,1.);`,()=>{
    const g=texture(noise,uv()),q=vec2(screenUV.x.oneMinus(),screenUV.y);
    const p=q.add(g.rg.sub(.5).mul(vec2(.024,-.094)));
    return texture(mirror.texture,p).rgb.min(5).mul(wetness).mul(g.b).mul(g.b)
  });
  Object.assign(wet.material,{transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  wet.renderOrder=2;
  const filter=mat(`
    vec2 p=tc;
    vec3 c=textureLod(shot,p,0.).rgb;
    vec3 halo=textureLod(shot,p,3.).rgb*.34+textureLod(shot,p,4.6).rgb*.43+textureLod(shot,p,6.6).rgb*.35;
    c+=glow*max(halo-.038,vec3(0));
    float v=dot(p-.5,p-.5);
    float grain=texture2D(grainMap,p*size/1024.+turn).r-.5;
    c=(c*vec3(1.,1.025,1.06)+vec3(.0006,.002,.004))*(1.03-v*.93+grain*.13);
    gl_FragColor=vec4(c,1.);`,()=>{
    const p=screenUV,read=l=>texture(beauty.texture,p).level(l).rgb;
    const halo=read(3).mul(.34).add(read(4.6).mul(.43)).add(read(6.6).mul(.35));
    const g=texture(noise,p.mul(size).div(1024).add(turn)).r.sub(.5);
    const v=p.sub(.5).dot(p.sub(.5));
    return read(0).add(halo.sub(.038).max(0).mul(glow)).mul(vec3(1,1.025,1.06)).add(vec3(.0006,.002,.004)).mul(v.mul(-.93).add(1.03).add(g.mul(.13)))
  });
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),filter);quad.position.z=-1;screen.add(quad);
  const dir=new T.Vector3();
  return function draw(camera,time,k,quality,fx=true){
    r.info.reset();
    const d=r.getDrawingBufferSize(size.value);
    beauty.setSize(d.x,d.y);glow.value=fx?k.bloom:0;turn.value=(Math.floor(time*24)*.373)%1;
    const show=fx&&camera.isPerspectiveCamera&&camera.position.y>.05;
    wet.visible=false;
    if(show){
      const scale=quality==='high'?.53:quality==='medium'?.38:.23;
      mirror.setSize(Math.max(1,Math.round(d.x*scale)),Math.max(1,Math.round(d.y*scale)));
      wetness.value=(.15+k.rain*.53)*Math.min(1,2.5/camera.position.y+.042);
      refCam.copy(camera,false);refCam.position.y*=-1;
      camera.getWorldDirection(dir);dir.y*=-1;
      refCam.up.set(0,1,0).applyQuaternion(camera.quaternion);refCam.up.y*=-1;
      refCam.lookAt(dir.add(refCam.position));
      ground.visible=false;const vis=camera.visible;camera.visible=false;
      r.setRenderTarget(mirror);r.render(scene,refCam);
      camera.visible=vis;ground.visible=true;wet.visible=true
    }
    r.setRenderTarget(beauty);r.render(scene,camera);
    r.setRenderTarget(null);r.render(screen,pick);
    const m=r.info.render;return {calls:nodes?m.drawCalls:m.calls,tri:m.triangles}
  }
}
