import * as T from './three.js';

// Positions and velocities in world metres. Only contacts rewrite the launch buffer.
export function puddles(scene,market,audio){
  const capacity=2400,geo=new T.BufferGeometry();
  function attr(name,n){
    const a=new T.BufferAttribute(new Float32Array(capacity*n),n);
    geo.setAttribute(name,a.setUsage(T.DynamicDrawUsage));
    return a;
  }
  const pos=attr('position',3),vel=attr('velocity',3),life=attr('flight',3);
  const clock={value:0},screen={value:720};
  const mat=new T.ShaderMaterial({
    uniforms:{clock,screen},depthWrite:false,transparent:true,
    vertexShader:`
      attribute vec3 velocity,flight;
      uniform float clock,screen;
      varying float opacity;
      varying vec2 flow;
      varying vec3 tint;
      void main(){
        float age=clock-flight.x;
        if(age<0.||age>=flight.y){
          gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;
        }
        vec3 p=position+velocity*age;
        p.y-=4.905*age*age;
        vec4 v=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
        vec3 speed=mat3(viewMatrix)*(velocity-vec3(0.,9.81*age,0.));
        flow=vec2(speed.x,-speed.y);
        tint=mix(vec3(.17,.65,1.),vec3(1.,.44,.16),smoothstep(-.8,.8,p.x+160.));
        gl_PointSize=clamp(flight.z*screen*projectionMatrix[1][1]/max(.25,-v.z),1.,27.);
        opacity=(1.-smoothstep(.76,1.,age/flight.y))*smoothstep(.08,.35,-v.z);
      }`,
    fragmentShader:`
      varying float opacity;
      varying vec2 flow;
      varying vec3 tint;
      void main(){
        vec2 d=gl_PointCoord*2.-1.;
        d+=vec2(flow.y,-flow.x)*dot(vec2(flow.y,-flow.x),d)*.047;
        float r=dot(d,d);
        if(r>1.)discard;
        float shine=pow(max(0.,1.-length(d+vec2(.32,.47))),4.);
        vec3 water=vec3(.024,.083,.12)+tint*(.14+.95*r)+vec3(.9,1.3,1.5)*shine*3.;
        gl_FragColor=vec4(water,(1.-smoothstep(.73,1.,r))*opacity*(.56+.35*r+shine));
      }`
  });
  const drops=new T.Points(geo,mat);
  drops.frustumCulled=false;drops.renderOrder=5;scene.add(drops);
  // A rupturing annular sheet. Its lip travels on the same ballistic arc as the spray.
  const sheet=new T.Mesh(new T.PlaneGeometry(1,1,288,14),new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{age:{value:0}},
    vertexShader:`
      uniform float age;
      varying vec3 wp;
      varying vec2 surface;
      void main(){
        float a=uv.x*6.283185;
        float ridge=sin(7.*a+2.)*.165+sin(a*13.)*.094+.059*cos(31.*a);
        ridge+=.032*sin(a*55.+age*9.)+.025*cos(a*36.-uv.y*6.);
        float lip=2.55+ridge*1.55+cos(a)*.68;
        float h=uv.y*max(0.,age*(lip-4.905*age));
        float r=.07+age*(.87+ridge*.60)+h*(.32+.42*uv.y);
        r+=.013*uv.y*sin(30.*a-uv.y*8.+age*13.);
        wp=(modelMatrix*vec4(r*sin(a),h+.009,r*cos(a),1.)).xyz;
        surface=vec2(uv.x,uv.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
      }`,
    fragmentShader:`
      uniform float age;
      varying vec3 wp;
      varying vec2 surface;
      void main(){
        vec3 n=normalize(cross(dFdx(wp),dFdy(wp)));
        vec3 v=normalize(cameraPosition-wp);
        float rim=pow(1.-abs(dot(v,n)),2.);
        float f=sin(surface.x*188.5+surface.y*3.)*cos(surface.y*13.+surface.x*88.);
        float breakup=smoothstep(.14,.48,age)*1.18+f;
        if(breakup>1.04&&surface.y>.24)discard;
        float edge=smoothstep(.965,.995,surface.y);
        vec3 tint=mix(vec3(.07,.48,.74),vec3(.85,.31,.12),smoothstep(-.55,.55,wp.x+160.));
        vec3 c=tint*(.3+rim+.19*f)+vec3(.45,.74,.91)*(edge+.4*rim);
        gl_FragColor=vec4(c,(.17+.42*rim+.41*edge)*(1.-smoothstep(.27,.58,age)));
      }`
  }));
  sheet.renderOrder=4;sheet.frustumCulled=false;scene.add(sheet);
  const ringGeo=new T.PlaneGeometry(2,2);ringGeo.rotateX(-Math.PI/2);
  const rings=Array.from({length:9},()=>{
    const ring=new T.Mesh(ringGeo,new T.ShaderMaterial({
      depthWrite:false,transparent:true,uniforms:{age:{value:0}},
      vertexShader:`varying vec2 st;void main(){
        st=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader:`varying vec2 st; uniform float age;
      void main(){
        float d=length(st)-.9*pow(age,.74)+.006*sin(st.x*59.+age*4.)*cos(st.y*31.);
        float s=sin(d*82.+age*9.);
        float ripple=exp(-103.*d*d)*(1.-age)*.63;
        gl_FragColor=vec4(mix(vec3(.0,.035,.061),vec3(.52,.88,1.),.5+.5*s),ripple*(.36+.45*abs(s)));
      }`
    }));
    scene.add(ring);ring.visible=false;return ring;
  });
  let head=0,ringIndex=0,impact=-10,last=-10,distance=0,side=1;
  const previous=new T.Vector3(),rnd=Math.random;
  function hit(x,y,z,dx,dz,kick,force){
    const count=kick?610:Math.round(18+force*36);
    for(let i=0;i<count;i++){
      const j=head++%capacity,a=rnd()*Math.PI*2;
      const spread=(kick?1.82:.68)*(.28+rnd())*(.54+.52*force);
      const vy=kick?1.65+rnd()*3.21: .33+rnd()*(1.25+2.2*force);
      pos.setXYZ(j,x+.087*Math.cos(a),y+.02,z+.087*Math.sin(a));
      vel.setXYZ(j,dx*(kick?1.04:1.61)+spread*Math.cos(a),vy,dz*(kick?1.04:1.61)+spread*Math.sin(a));
      life.setXYZ(j,clock.value+rnd()*.079,2*vy/9.81,.0025+rnd()**3*(kick?.019:.014));
    }
    for(const a of [pos,vel,life])a.needsUpdate=true;
    last=clock.value;
    const ring=rings[ringIndex++%rings.length];ring.visible=true;
    ring.userData.born=last;ring.position.set(x,y+.012,z);ring.scale.setScalar(kick?1.44:.56);
    if(kick){
      impact=last;sheet.position.set(x,y,z);sheet.rotation.y=Math.atan2(dx,dz);
      audio.splash();
    }
  }
  function kick(walk,cam){
    if(!walk.street||walk.talking||!walk.rain||clock.value-impact<.65)return;
    const a=-cam.rotation.y,dx=Math.sin(a),dz=-Math.cos(a),p=walk.feet;
    // Test the whole path so water cannot appear through a shop wall.
    let d=.19;
    while(d<1.35&&market.free(p.x+160+dx*d,p.z+dz*d))d+=.17;
    d-=.17;
    if(d<.35)return;
    hit(p.x+dx*d,p.y,p.z+dz*d,dx,dz,true,1);
    walk.glance();
  }
  function update(t,h,walk){
    clock.value=t;screen.value=h;
    const p=walk.feet,dx=p.x-previous.x,dz=p.z-previous.z,d=Math.hypot(dx,dz);
    previous.copy(p);
    if(walk.street&&walk.rain&&!walk.talking&&d<1&&d>.001){
      distance+=d;
      if(distance>.83){
        distance%=.83;side=-side;
        const a=dx/d,b=dz/d;
        hit(p.x+a*.31+b*side*.14,p.y,p.z+b*.31-a*side*.14,a,b,false,walk.pace);
      }
    }else distance=0;
    drops.visible=t-last<1.1;
    sheet.visible=t-impact<.64;
    if(sheet.visible)sheet.material.uniforms.age.value=t-impact;
    for(const r of rings)if(r.visible){
      const age=(t-r.userData.born)*.86;
      if(age>=1)r.visible=false;
      else r.material.uniforms.age.value=age;
    }
  }
  return {kick,update};
}
