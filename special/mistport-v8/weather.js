import * as T from './three.js';
export function weather(scene){
  const g=new T.BufferGeometry(),seeds=[],ends=[];
  for(let i=0;i<4000;i++){
    const x=Math.random(),y=Math.random(),z=Math.random();
    seeds.push(x,y,z,x,y,z);ends.push(0,1);
  }
  g.setAttribute('position',new T.Float32BufferAttribute(seeds,3));
  g.setAttribute('tip',new T.Float32BufferAttribute(ends,1));
  const sky={rain:.84,windX:3.2,windZ:.91,wet:.84};
  let rainRatio=1,particleRatio=1;
  const uniforms={strength:{value:.84},wind:{value:new T.Vector2()},time:{value:0},motion:{value:new T.Vector3()}};
  const rain=new T.LineSegments(g,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute float tip;uniform float time;uniform vec3 motion;uniform float strength;uniform vec2 wind;
      varying float lum;
      void main(){
        float size=54.;
        vec3 p=(fract(position-cameraPosition/size+vec3(wind.x,-.35*time,wind.y))-.5)*size;
        p+=tip*(vec3(.059,-.32,.018)-motion*.013);
        float d=length(p);
        lum=(.11+.89*tip)*(.02+.19*position.y*position.y)*smoothstep(1.,5.,d)*(1.-smoothstep(10.,27.,d));
        lum*=strength;
        vec3 w=p+cameraPosition;
        if(abs(w.x+160.)>5.96&&abs(w.x+160.)<16.5&&abs(w.z+70.)<7.1&&w.y<7.8)lum=0.;
        if(abs(w.z-120.)<11.25&&abs(w.x)>15.7&&abs(w.x)<38.3&&w.y>69.7&&w.y<77.)lum=0.;
        if(abs(w.x+160.)>7.94&&abs(w.x+160.)<20.15&&abs(w.z-22.*clamp(round(w.z/22.),-1.,1.))<8.1&&w.y<6.)lum=0.;
        gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
      }`,fragmentShader:`varying float lum;void main(){gl_FragColor=vec4(.38,.71,.92,lum);}`}));
  rain.frustumCulled=false;scene.add(rain);
  // World-space wakes, raindrop spray, and luminous bursts share one particle pool.
  const N=2100,p=new Float32Array(N*3),v=new Float32Array(N*3),l=new Float32Array(N),rgb=new Float32Array(N*3);
  const spray=new T.BufferGeometry();let head=0;
  for(const [k,a,n] of [['position',p,3],['life',l,1],['color',rgb,3]])spray.setAttribute(k,new T.BufferAttribute(a,n).setUsage(T.DynamicDrawUsage));
  const drops=new T.Points(spray,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
    attribute float life;attribute vec3 color;varying vec3 hue;
    void main(){vec4 q=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*q;
      gl_PointSize=clamp((55.+life*35.)/max(.3,-q.z),1.,23.);
      hue=color*min(1.,life*2.)*smoothstep(.25,2.,-q.z);
    }`,fragmentShader:`varying vec3 hue;
      void main(){vec2 q=gl_PointCoord-.5;gl_FragColor=vec4(hue*exp(-dot(q,q)*20.),1.);}`}));
  drops.frustumCulled=false;scene.add(drops);
  function add(x,y,z,vx,vy,vz,L,hot){
    let i=head*3;l[head]=L;head=(head+1)%N;
    p[i]=x;p[i+1]=y;p[i+2]=z;v[i]=vx;v[i+1]=vy;v[i+2]=vz;
    rgb[i]=hot?2.4:.21;rgb[i+1]=hot?.54:.87;rgb[i+2]=hot?.09:1.65;
  }
  function burst(P,finish){
    for(let i=0;i<(finish?1450:620);i++){
      const a=Math.random()*6.283,b=Math.random()*2-1,r=Math.sqrt(1-b*b),x=r*Math.cos(a),z=r*Math.sin(a);
      const f=4+Math.random()*16;
      add(P.x+x*4,P.y+b*4,P.z+z*4,x*f,b*f+3,z*f,Math.random()*1.35+.33,Math.random()>.47);
    }
  }
  function update(t,dt,P,heading,velocity,power){
    const f=-Math.expm1(-dt/2);
    sky.rain+=f*(.72+.27*Math.sin(.116*t+.5)-sky.rain);
    sky.windX+=f*(2.82+Math.sin(t*.48)*1.09-sky.windX);
    sky.windZ+=f*(.8+.69*Math.sin(t*.25)-sky.windZ);
    sky.wet+=(sky.rain-sky.wet)*-Math.expm1(-dt/(sky.rain>sky.wet?7:65));
    uniforms.strength.value=sky.rain*1.19;
    uniforms.wind.value.x+=sky.windX*dt/54;
    uniforms.wind.value.y+=sky.windZ*dt/54;
    uniforms.time.value=t;uniforms.motion.value.copy(velocity);
    const wet=Math.max(0,1-P.y/6),amt=Math.min(1,velocity.length()/45);
    const k=dt*amt*(104+760*power+1700*wet)*particleRatio,dx=Math.cos(heading),dz=Math.sin(heading);
    for(let j=Math.random();j<k;j++){
      let s=Math.random()<.5?1:-1,side=s*(1.05+Math.random()*.6),h=2.45+Math.random()*.6;
      add(P.x+dx*side-dz*h,wet>.12?.05:P.y-.31,P.z+dz*side+dx*h,
        dx*s*(1+Math.random()*6)-dz*3,Math.random()*(2.6+10*wet),dz*s*(1+Math.random()*6)+dx*3,
        .21+Math.random()*(.28+wet*.63),wet<.12&&Math.random()>.38);
    }
    for(let i=0;i<N;i++)if(l[i]>0){
      l[i]=Math.max(0,l[i]-dt);let j=i*3;v[j+1]-=dt*15;
      p[j]+=v[j]*dt;p[j+1]+=v[j+1]*dt;p[j+2]+=v[j+2]*dt;
    }
    for(const attr of Object.values(spray.attributes))attr.needsUpdate=true;
  }
  function setDensity(rainScale=1,sprayScale=rainScale){
    rainRatio=Math.max(.15,Math.min(1,Number(rainScale)||1));
    particleRatio=Math.max(.2,Math.min(1,Number(sprayScale)||rainRatio));
    const segments=Math.round(4000*rainRatio);
    g.setDrawRange(0,segments*2);
  }
  return {update,burst,setDensity,
    get rainSegments(){return Math.round(4000*rainRatio)},
    get rain(){return sky.rain},get wet(){return sky.wet}};
}
