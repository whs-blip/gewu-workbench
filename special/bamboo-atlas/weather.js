import {rng} from './forest.js'

// One camera-sized volume of falling material, anchored in world space.
export function makeWeather(T,scene,profile,light){
  const anji=profile.id===0,wolong=profile.id===2
  const count=anji?154:wolong?320:1900,R=rng(profile.seed+71)
  const seeds=new Float32Array(count*4)
  for(let i=0;i<seeds.length;i++)seeds[i]=R()
  const geo=new T.InstancedBufferGeometry()
  geo.instanceCount=count
  geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0, 1,-1,0, -1,1,0, 1,1,0],3))
  geo.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4))
  geo.setIndex([0,1,2,2,1,3])
  const {clock,season,lightHue,skyHue,viewport}=light
  const mat=new T.ShaderMaterial({
    defines:anji?{LEAVES:1}:wolong?{SNOW:1}:{RAIN:1},
    uniforms:{clock,season,lightHue,skyHue,viewport},transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec4 seed;
      uniform float clock,season;
      uniform vec2 viewport;
      uniform vec3 lightHue,skyHue;
      varying vec2 uv0;
      varying vec4 tint;
      void main(){
        vec3 box=vec3(20.,10.,20.);
        vec3 p=box*seed.xyz;
        float t=clock, a=seed.x*42.+t*(.85+seed.w*.64);
        uv0=position.xy;
        #ifdef LEAVES
          p+=vec3(t*.35+.86*sin(a),-t*(.32+.41*seed.w)+.13*cos(a*2.),.48*cos(a));
        #elif defined(SNOW)
          p+=vec3(t*.24+.37*sin(a),-t*(.44+.53*seed.w),.18*cos(a));
        #else
          p+=t*vec3(.17,-3.9-2.8*seed.w,.09);
        #endif
        vec3 rel=mod(p-cameraPosition+vec3(10.,3.,10.),box)-vec3(10.,3.,10.);
        float d=length(rel);
        float fade=smoothstep(1.,2.4,d)*(1.-smoothstep(6.,9.7,d));
        fade*=smoothstep(-3.,-2.,rel.y)*(1.-smoothstep(5.,7.,rel.y));
        vec3 eye=mat3(viewMatrix)*rel;
        float pixel=max(-eye.z,0.)*2./(viewport.y*projectionMatrix[1][1]);
        #ifdef LEAVES
          float spin=.65*sin(a)+a*.74;
          vec2 axis=vec2(cos(spin),sin(spin));
          eye.xy+=(.054+.048*seed.w)*(axis*uv0.x+vec2(-axis.y,axis.x)*uv0.y*(.14+.09*sin(2.7*a)));
          vec3 pigment=mix(vec3(.92,.74,.34),vec3(.57,.72,.23),seed.z);
          tint=vec4(pigment*(.44*skyHue+.63*lightHue),fade*(.53+.28*season));
        #elif defined(SNOW)
          eye.xy+=uv0*(.005+.009*seed.w+pixel*.66);
          tint=vec4(.64*skyHue+.56*lightHue,fade*.65*(1.-season));
        #else
          eye+=mat3(viewMatrix)*vec3(-.03,1.,-.016)*uv0.y*(.045+.068*seed.w);
          eye.x+=uv0.x*(.002+pixel*1.03);
          float drops=1.-smoothstep(.03,.14,fract(seed.w*11.))*season;
          tint=vec4(.79*skyHue+.36*lightHue,fade*(.21+.15*seed.y)*drops);
        #endif
        gl_Position=projectionMatrix*vec4(eye,1.);
      }`,
    fragmentShader:`
      varying vec2 uv0;
      varying vec4 tint;
      void main(){
        vec4 color=tint;
        #ifdef LEAVES
          float rib=abs(uv0.y-.22*(1.-uv0.x*uv0.x));
          color.a*=1.-smoothstep(.65,1.,rib+pow(abs(uv0.x),1.4));
          color.rgb*=1.-.21*smoothstep(.0,.17,rib);
        #elif defined(SNOW)
          color.a*=1.-smoothstep(.02,.98,dot(uv0,uv0));
        #else
          color.a*=(1.-abs(uv0.x))*(1.-uv0.y*uv0.y);
        #endif
        gl_FragColor=color;
      }`
  })
  const air=new T.Mesh(geo,mat)
  air.frustumCulled=false
  scene.add(air)
  function update(clock,dt,cam,preset,phase,reduce){
    const wind=anji?.72+.74*season.value:wolong?1.28-.43*season.value:.99-.36*season.value
    light.breeze.value=reduce?.18:wind*(.95+.24*Math.sin(clock*.67)+.1*Math.sin(clock*1.42))
    air.visible=!reduce&&(!wolong||season.value<.99)
  }
  function dispose(){scene.remove(air);geo.dispose();mat.dispose()}
  return {update,dispose}
}
