import * as T from './three.js';

export function lens(renderer){
  const hdr=renderer.extensions.has('EXT_color_buffer_float');
  const target=depthBuffer=>new T.WebGLRenderTarget(1,1,{type:hdr?T.HalfFloatType:T.UnsignedByteType,depthBuffer});
  const main=target(true),haze=target(false),light=[target(false),target(false),target(false),target(false)];
  main.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
  const quad=new T.Mesh(new T.PlaneGeometry(2,2)),cam=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const pipe=new T.Scene();pipe.add(quad);
  const shared={haze:{value:haze.texture},shaft:{value:0},clipToWorld:{value:new T.Matrix4()},eye:{value:new T.Vector3()},focus:{value:.58},sceneDepth:{value:main.depthTexture},closeShot:{value:0},world:{value:main.texture},inputMap:{value:null},stepSize:{value:new T.Vector2()},first:{value:1},
    b1:{value:light[1].texture},b2:{value:light[2].texture},b3:{value:light[3].texture},t:{value:0},boost:{value:0},glint:{value:0},rain:{value:0}};
  function pass(source){
    return new T.ShaderMaterial({uniforms:shared,vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader:'varying vec2 st;\n'+source,depthTest:false,depthWrite:false});
  }
  const down=pass(`
    uniform sampler2D inputMap;uniform vec2 stepSize;uniform float first;
    void main(){
      vec2 d=stepSize;
      vec3 v=texture2D(inputMap,st).rgb*.2;
      v+=(texture2D(inputMap,st+d).rgb+texture2D(inputMap,st-d).rgb+
          texture2D(inputMap,st+vec2(d.x,-d.y)).rgb+texture2D(inputMap,st+vec2(-d.x,d.y)).rgb)*.125;
      v+=(texture2D(inputMap,st+vec2(d.x*2.,0.)).rgb+texture2D(inputMap,st-vec2(d.x*2.,0.)).rgb+
          texture2D(inputMap,st+vec2(0.,d.y*2.)).rgb+texture2D(inputMap,st-vec2(0.,d.y*2.)).rgb)*.075;
      float m=max(max(v.g,v.b),v.r);
      gl_FragColor=vec4(v*mix(1.,smoothstep(.061,.62,m),first),1.);
    }`);
  // March only the lit street corridor at quarter resolution, stopping at opaque depth.
  const shafts=pass(`
    uniform mat4 clipToWorld;
    uniform vec3 eye;
    uniform sampler2D sceneDepth;
    uniform float t;
    void main(){
      vec4 hit=clipToWorld*vec4(st*2.-1.,texture2D(sceneDepth,st).r*2.-1.,1.);
      vec3 ray=hit.xyz/hit.w-eye;
      float d=min(length(ray),26.);
      vec3 stride=normalize(ray)*(d/16.);
      float tau=exp(-.018*d/16.);
      float tr=1.;
      vec3 glow=vec3(0.);
      float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
      for(int i=0;i<16;i++){
        vec3 q=eye+stride*(float(i)+.18+.64*jitter);
        float x=q.x+160., h=7.34-q.y;
        if(h>0.&&h<6.3&&abs(x)<8.){
          float z=q.z;
          vec2 pole=z< -34.85?vec2(-43.,1.):z< -20.58?vec2(-26.7,-1.):
             z< -5.2?vec2(-14.46,1.):z<11.065?vec2(4.06,-1.):
             z<23.815?vec2(18.07,1.):z<36.78?vec2(29.56,-1.):vec2(44.,1.);
          vec2 off=vec2(abs(x)-4.71,z-pole.x);
          float dz=dot(off,off);
          float width=.32+h*.48;
          float cone=1.-smoothstep(.31*width*width,width*width,dz);
          vec3 lamp=x*pole.y>0.?vec3(1.,.43,.17):vec3(.19,.78,1.);
          float vapor=.92+.08*sin(q.z*2.+.7*t)*sin(q.x*3.-t);
          glow+=tr*(1.-tau)*vapor*lamp*cone*4.8/(1.9+dz+.46*h*h);
        }
        tr*=tau;
      }
      gl_FragColor=vec4(glow,1.);
    }`);
  const film=pass(`
    uniform sampler2D haze;
    uniform float shaft,focus;
    uniform sampler2D world,b1,b2,b3,sceneDepth;uniform float t,boost,glint,rain,closeShot;
    // Distance from the eyes in reciprocal metres.
    float defocus(vec2 uv){
      float z=texture2D(sceneDepth,uv).r;
      float inverseZ=(1.-z)/.13+z/1880.;
      return smoothstep(.043,.391,abs(inverseZ-focus));
    }
    vec3 aperture(vec2 uv,vec3 c){
      float blur=defocus(uv);
      if(blur<.04)return c;
      vec2 radius=blur*.0093*vec2(float(textureSize(world,0).y)/float(textureSize(world,0).x),1.);
      vec2 v=vec2(.961,.276);
      float sum=1.;
      for(int i=0;i<16;i++){
        v=mat2(-.7374,.6755,-.6755,-.7374)*v;
        vec2 sampleUV=uv+v*sqrt((float(i)+.5)/16.)*radius;
        vec3 b=texture2D(world,sampleUV).rgb;
        float w=defocus(sampleUV)*(1.+min(1.4,dot(b,vec3(.31,.6,.09))));
        c+=b*w;sum+=w;
      }
      return c/sum;
    }
    float noise21(vec2 q){
      vec3 a=fract(q.xyx*vec3(.1031,.1030,.0973));
      a+=dot(a,a.yzx+33.33);
      return fract((a.x+a.y)*a.z);
    }
    vec3 moisture(vec2 coord){
      vec2 id=floor(coord);
      float h=noise21(id);
      float phase=fract(t*(.085+h*.15)+h*83.);
      float slide=smoothstep(.51,1.,phase);
      vec2 droplet=fract(coord)-.19-.58*vec2(h,noise21(id+3.));
      droplet.y+=.19*slide;
      droplet.x+=.009*sin(phase*27.+h*31.);
      droplet.y*=.88-.28*slide;
      float r=length(droplet);
      float size=.049+.067*noise21(id+23.);
      float life=step(.68,h)*smoothstep(.0,.15,phase)*(1.-smoothstep(.71,1.,phase));
      float w=(1.-smoothstep(.23*size,size,r))*life;
      float shine=pow(max(.0,1.-length(droplet+vec2(.028,-.031))/size),6.)*life;
      return vec3(droplet*w,shine);
    }
    vec3 mpGrade(vec3 rgb,float ev,vec3 whiteBalance,float saturation){
      vec3 c=max(vec3(0.),rgb*whiteBalance*exp2(ev));
      return max(vec3(0.),mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,saturation));
    }
    vec3 grade(vec3 c){
      // Cool shadows and amber shoulders. Compress the lights without clipping skin.
      c=mpGrade(c,-.19+.19*closeShot,vec3(1.094,1.027,1.038),1.075);
      c=max(vec3(0.),c-vec3(.006,.0044,.0032));
      vec3 film=c*(1.21+c*.35)/(1.+1.20*c+.35*c*c);
      return film*smoothstep(vec3(-.12),vec3(.095),film)+vec3(.0016,.0028,.004);
    }
    void main(){
      vec2 p=st-.5;
      float r=dot(p,p);
      vec2 ca=p*r*(.0025+.016*boost);
      vec2 px=.43/vec2(textureSize(world,0));
      vec2 uv=st;
      vec3 drop=vec3(0.);
      if(rain>.01){
        vec2 grid=st*vec2(px.y/px.x,1.);
        drop=moisture(grid*15.)+.48*moisture(grid*32.+.31);
        drop*=rain*smoothstep(.005,.159,r);
        uv+=drop.xy*vec2(px.x/px.y,1.)*.93;
      }
      vec3 m=texture2D(world,uv).rgb;
      vec3 a=texture2D(world,uv+px).rgb,b=texture2D(world,uv-px).rgb;
      vec3 e=texture2D(world,uv+vec2(px.x,-px.y)).rgb,f=texture2D(world,uv+vec2(-px.x,px.y)).rgb;
      float edge=length(a-b)+length(e-f);
      vec3 c=mix(m,(a+b+e+f)*.25,.47*smoothstep(.1,.61,edge));
      if(closeShot>.5)c=aperture(uv,c);
      if(boost>.01){
        c.r=mix(c.r,texture2D(world,uv+ca).r,boost);
        c.b=mix(c.b,texture2D(world,uv-ca).b,boost);
      }
      vec3 bloom=texture2D(b1,st).rgb*.33+texture2D(b2,st).rgb*.32+texture2D(b3,st).rgb*.395;
      vec3 streak=vec3(0.);
      for(int i=1;i<=4;i++){
        vec2 offset=vec2(float(i)*.013,0.);
        streak+=(texture2D(b1,st+offset).rgb+texture2D(b1,st-offset).rgb)*(.044-float(i)*.007);
      }
      if(shaft>.0)c+=texture2D(haze,uv).rgb*shaft;
      c+=drop.z*vec3(.17,.22,.24)+(bloom*.535+streak*vec3(.54,.63,.79))*(1.-.63*closeShot);
      c+=vec3(.11,.43,.50)*glint*(.2+r);
      c=grade(c*(1.18-1.13*r));
      c=pow(c,vec3(.495));
      float grain=fract(52.982*fract(dot(gl_FragCoord.xy+vec2(t*43.,0.),vec2(.06711056,.00583715))));
      gl_FragColor=vec4(c+(grain-.5)*.018,1.);
    }`);
  function resize(w,h){
    renderer.setSize(w,h,false);main.setSize(w,h);
    haze.setSize(Math.max(1,w>>2),Math.max(1,h>>2));
    light.forEach((a,i)=>a.setSize(Math.max(1,w>>(i+1)),Math.max(1,h>>(i+1))));
  }
  let opticsEnabled=true,sceneCalls=0,sceneTriangles=0;
  function render(scene,camera,t,power,glint,rain=0,closeShot=false){
    shared.closeShot.value=closeShot?1:0;
    const targetRain=opticsEnabled?rain:0;
    shared.rain.value+=.106*(targetRain-shared.rain.value);
    if(!opticsEnabled&&shared.rain.value<.005)shared.rain.value=0;
    renderer.setRenderTarget(main);renderer.render(scene,camera);
    sceneCalls=renderer.info.render.calls;sceneTriangles=renderer.info.render.triangles;
    shared.t.value=t;shared.boost.value=opticsEnabled?power:0;shared.glint.value=glint;
    const p=camera.position;
    if(closeShot)shared.focus.value=1/(1.86*Math.cos(camera.rotation.x)-.123);
    shared.shaft.value=opticsEnabled?(1-T.MathUtils.smoothstep(Math.abs(p.x+160),8,13))*
      (1-T.MathUtils.smoothstep(Math.abs(p.z),48,64))*(1-T.MathUtils.smoothstep(p.y,7,16)):0;
    if(shared.shaft.value>0){
      shared.eye.value.copy(p);
      shared.clipToWorld.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse);
      quad.material=shafts;renderer.setRenderTarget(haze);renderer.render(pipe,cam);
    }
    quad.material=down;
    let input=main;
    for(const stage of light){
      shared.inputMap.value=input.texture;shared.first.value=input===main?1:0;
      shared.stepSize.value.set(.82/input.width,.82/input.height);
      renderer.setRenderTarget(stage);renderer.render(pipe,cam);input=stage;
    }
    quad.material=film;renderer.setRenderTarget(null);renderer.render(pipe,cam);
  }
  return {render,resize,
    stats(){return {calls:sceneCalls,triangles:sceneTriangles}},
    setOpticsEnabled(v){opticsEnabled=Boolean(v)},get opticsEnabled(){return opticsEnabled}};
}
