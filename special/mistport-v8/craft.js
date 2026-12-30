import * as THREE from './three.js';

// All panels, glazing, machined edges and lamps share a single indexed hull.
export function makeCraft(poster) {
  const group = new THREE.Group();
  const time = {value:0}, power = {value:0}, velocity = {value:0};
  const uniforms = {posterMap:{value:poster},uTime:time, uPower:power, uSpeed:velocity};
  const V = THREE.Vector3;
  const paint = (rgb, shine) => [...new THREE.Color(rgb).toArray(), shine];
  const shell=paint(0x365263,.72), glass=paint(0x07111d,.94), dark=paint(0x162533,.38);
  const rubber=paint(0x081018,.07), titanium=paint(0x708b96,.8), gold=paint(0xe58a41,.54);
  // Negative gloss marks light-emitting surfaces.
  const red=[2.5,.022,.006,-1], lamp=[4.5,.23,.054,-1], ice=[.38,1.9,2.5,-1], hot=[2.6,.31,.057,-2];
  const positions=[], normals=[], finishes=[], indices=[];
  function vertex(p,n,m) {
    const id=positions.length/3;
    positions.push(p.x,p.y,p.z); normals.push(n.x,n.y,n.z); finishes.push(...m);
    return id;
  }
  const bevel=[[-.74,1],[.74,1],[.94,.72],[1,.25],[1,-.37],[.78,-1],[-.78,-1],[-1,-.37],[-1,.25],[-.94,.72]];
  const oval=Array.from({length:20},(_,k)=>[Math.sin(k*Math.PI/10),Math.cos(k*Math.PI/10)]);
  function loft(rows,mat,profile=bevel,round=.35,transverse=false) {
    const rings=rows.map(([z,x,y,w,h])=>profile.map(([dx,dy])=>transverse?
      new V(z,y+dy*h,x+dx*w):new V(x+dx*w,y+dy*h,z)));
    const n=profile.length, end=rings.length-1;
    for(let j=0;j<n;j++) {
      const k=(j+1)%n;
      for(let i=0;i<=end;i++) {
        const r=rings[i], side=r[k].clone().sub(r[j]).normalize();
        for(const a of [j,k]) {
          const across=r[(a+1)%n].clone().sub(r[(a+n-1)%n]).normalize();
          const along=rings[Math.min(end,i+1)][a].clone().sub(rings[Math.max(0,i-1)][a]);
          const norm=side.clone().lerp(across,round).cross(along).normalize();
          const idx=vertex(r[a],norm,mat);
          if(i && a===k)indices.push(idx-3,idx-2,idx,idx-3,idx,idx-1);
        }
      }
    }
    for (const i of [0,end]) {
      const r=rings[i];
      const normal=r[1].clone().sub(r[0]).cross(r[2].clone().sub(r[0])).normalize();
      const first=positions.length/3;
      for(const p of r)vertex(p,normal,mat);
      for(let j=1;j<n-1;j++)indices.push(first,first+j,first+j+1);
    }
  }
  function bar(points,depth,height,mat) {
    loft(points.map(([x,y,z])=>[x,z,y,depth,height]),mat,bevel,.1,true);
  }
  // Keel, belt line, raised glass and the structural hoop over the cockpit.
  loft([[-3,0,-.11,.56,.06],[-2.57,0,-.07,1.1,.21],[-1.54,0,-.06,1.41,.31],
    [.2,0,-.11,1.31,.36],[1.9,0,-.16,1.48,.36],[2.61,0,-.18,1.47,.29],
    [2.82,0,-.17,1.26,.24],[2.88,0,-.17,1.12,.18]],dark);
  loft([[-2.96,0,-.03,.63,.04],[-2.53,0,.029,1.22,.17],[-1.47,0,.12,1.37,.2],
    [-.43,0,.15,1.27,.23],[.72,0,.15,1.28,.22],[1.98,0,.12,1.36,.15],
    [2.58,0,.087,1.31,.125],[2.75,0,.075,1.15,.079]],shell,bevel,.8);
  const bubble=[[-2.06,0,.206,.59,.03],[-1.63,0,.257,.806,.142],[-.76,0,.3,.925,.41],
    [-.27,0,.302,.945,.472],[.22,0,.28,.953,.479],[.687,0,.25,.935,.405],
    [1.54,0,.191,.865,.196],[1.81,0,.168,.779,.104]];
  loft(bubble,glass,oval,1);
  loft([[-.37,0,.305,.96,.476],[-.31,0,.307,.966,.493],[.08,0,.3,.968,.488],
    [.14,0,.297,.96,.475]],shell,oval,.98);
  // Five overlapping, gradually widening aerofoils over the rear power unit.
  for(let j=0;j<5;j++) {
    const z=1.18+j*.224, y=.553-.063*j, w=.695+.035*j;
    loft([[z-.15,0,y+.021,w-.045,.019],[z,0,y,w,.035],[z+.075,0,y-.038,w,.022]],dark);
    bar([[-w+.05,y-.027,z+.078],[w-.05,y-.027,z+.078]],.008,.008,titanium);
  }
  // Airbrake rails, outboard fans and compound rear lamp housings.
  for(const s of [-1,1]) {
    const side=(rows,m,shape=bevel,round=.44)=>loft(rows.map(([z,x,y,w,h])=>[z,s*x,y,w,h]),m,shape,round);
    const rail=(pts,d,h,m)=>bar(pts.map(([x,y,z])=>[s*x,y,z]),d,h,m);
    side([[-2.76,.96,-.02,.12,.095],[-2.35,1.17,.026,.29,.18],[-1.4,1.31,.11,.324,.246],
      [-.65,1.27,.099,.28,.211],[.15,1.21,.048,.23,.19],[1.16,1.36,.111,.37,.248],
      [2.11,1.38,.083,.433,.294],[2.48,1.35,.049,.392,.25],[2.69,1.29,.04,.31,.202]],shell,bevel,.76);
    side([[-1.48,.81,.247,.04,.021],[-.5,.886,.421,.073,.068],[.28,.886,.412,.08,.084],
      [1.18,.85,.316,.141,.131],[2.14,.952,.231,.118,.084],[2.632,1.145,.19,.078,.058]],shell);
    side([[-.46,.818,.471,.012,.01],[.145,.814,.478,.013,.012],[1.236,.748,.405,.017,.01],
      [2.21,.865,.294,.014,.011]],titanium);
    side([[-2.52,1.05,-.198,.143,.065],[-1.58,1.197,-.166,.426,.241],[.215,1.216,-.191,.32,.269],
      [1.55,1.273,-.21,.463,.322],[2.506,1.295,-.219,.418,.279],[2.764,1.21,-.202,.35,.232]],rubber);
    side([[-1.92,1.47,-.192,.063,.046],[-.84,1.555,-.247,.104,.092],[.08,1.48,-.318,.128,.08],
      [1.315,1.643,-.216,.135,.097],[2.493,1.624,-.227,.118,.086],[2.62,1.538,-.202,.093,.075]],shell);
    side([[-1.35,1.63,-.201,.02,.012],[.01,1.61,-.274,.013,.013],[1.413,1.772,-.182,.021,.014]],ice);
    side([[-2.77,1.06,.073,.073,.026],[-2.4,1.198,.223,.199,.029],[-1.92,1.28,.306,.205,.014]],ice);
    // Swept dorsal fins and inset slots make the silhouette legible against bright billboards.
    side([[.05,1.21,.237,.048,.014],[.833,1.354,.32,.121,.055],[1.986,1.542,.409,.145,.135],
      [2.45,1.632,.482,.087,.131],[2.592,1.663,.556,.051,.08]],dark);
    side([[.67,1.314,.365,.027,.01],[1.946,1.539,.544,.052,.013],[2.444,1.624,.611,.04,.012],[2.597,1.656,.636,.024,.011]],titanium);
    side([[1.572,1.625,.335,.032,.012],[2.364,1.73,.46,.024,.017],[2.488,1.712,.492,.014,.014]],red);
    for(let j=0;j<4;j++){
      const off=j*.133;
      rail([[1.10,.34+.009*j,1.063+off],[1.325,.37+.014*j,1.159+off]],.035,.016,rubber);
    }
    // Inset turbine cowls, layered vanes and a luminous slit in each nozzle.
    const jet=(z,w,h,m)=>side([[z-.082,1.155,-.211,w*.94,h*.975],[z,1.155,-.211,w,h]],m,bevel,.17);
    jet(2.882,.426,.211,shell); jet(2.906,.387,.174,titanium);
    jet(2.928,.36,.148,rubber); jet(2.94,.32,.105,red); jet(2.952,.307,.087,dark);
    jet(2.963,.281,.043,hot);
    for(let j=-3;j<=3;j++) {
      const x=1.155+j*.077;
      side([[2.958,x,-.213,.009,.078],[2.976,x,-.213,.009,.078]],rubber);
    }
    // Lower diffuser, inboard exhaust baffles.
    for(let j=0;j<4;j++) {
      const x=.18+j*.164;
      side([[1.84,x,-.439,.028,.059],[2.582,x,-.46,.029,.098],[2.91,x,-.339,.021,.057]],dark);
    }
    for(let j=0;j<3;j++){
      const y=-.273+.063*j;
      rail([[.191,y,2.907],[.7,y+.014,2.907]],.026,.014,j===2?titanium:rubber);
    }
    const arc=[[.131,.055,2.932],[.475,.068,2.919],[1.213,.177,2.833],[1.556,.215,2.742],[1.727,.31,2.473]];
    const arcBar=(dy,dz,d,h,m)=>rail(arc.map(([x,y,z])=>[x,y+dy,z+dz]),d,h,m);
    arcBar(.001,-.094,.126,.133,rubber);
    arcBar(.113,-.086,.127,.027,shell);
    arcBar(.033,.034,.037,.048,red);
    arcBar(.045,.072,.01,.017,lamp);
    arcBar(-.051,.039,.026,.016,red);
    rail([[.732,.099,2.858],[1.211,.164,2.794],[1.552,.205,2.707],[1.682,.298,2.507]],.026,.009,gold);
    // Twin sliver insignia at the center of the tail.
    rail([[.008,.013,2.966],[.086,.102,2.957]],.013,.019,ice);
    rail([[.043,-.027,2.965],[.123,.066,2.961]],.012,.009,titanium);
  }

  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  geometry.setAttribute('finish',new THREE.Float32BufferAttribute(finishes,4));
  geometry.setIndex(indices);
  group.add(new THREE.Mesh(geometry,new THREE.ShaderMaterial({
    side:THREE.DoubleSide, uniforms,
    vertexShader:`
      attribute vec4 finish;
      varying vec4 coating;
      varying vec3 pos, norm, local;
      void main() {
        coating=finish;
        local=position;
        pos=(modelMatrix*vec4(position,1.)).xyz;
        norm=mat3(modelMatrix)*normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:`
      varying vec4 coating;
      varying vec3 pos, norm, local;
      uniform float uPower, uTime, uSpeed;
      uniform sampler2D posterMap;
      float hash(vec2 p) {
        vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      // A reflected cylindrical skyline shifts with viewpoint and the car's position.
      vec3 city(vec3 r) {
        vec2 st=vec2(atan(r.x,r.z),asin(clamp(r.y,-1.,1.)))*vec2(2.54648,2.5)
                  +vec2(pos.z*.014+pos.x*.018,pos.y*.021);
        vec2 facet=fract(st);
        float tower=hash(vec2(floor(st.x),1.));
        vec2 windowGrid=st*vec2(12.,10.);
        vec2 win=abs(fract(windowGrid)-.5);
        float pane=(1.-smoothstep(.2,.43,win.x))*(1.-smoothstep(.09,.34,win.y));
        float soft=1.-smoothstep(.34,2.3,length(fwidth(windowGrid)));
        float lit=step(.75,hash(floor(windowGrid)))*pane;
        vec3 tint=mix(vec3(.13,.71,1.),vec3(1.,.265,.116),smoothstep(.61,.85,tower));
        vec3 c=vec3(.07,.16,.22)*smoothstep(-.15,.85,r.y);
        c+=tint*(mix(.046,lit,soft)*.44+pow(1.-facet.x,17.)*.5);
        c+=tint*.65*step(.67,tower)*smoothstep(.19,.25,facet.x)*(1.-smoothstep(.68,.74,facet.x))
            *smoothstep(.23,.26,facet.y)*(1.-smoothstep(.64,.68,facet.y));
        c+=vec3(.22,.43,.6)*pow(abs(r.x),14.);
        c+=vec3(.88,.95,1.)*pow(max(dot(r,vec3(-.47,.68,-.562)),0.),34.);
        return c;
      }
      // Intersect clear-coat reflection rays with the LED screens on the avenue.
      vec3 panel(vec3 r,vec3 ctr,vec2 right,vec2 dim,float slot){
        vec2 axis=vec2(-right.y,right.x);
        float t=dot(ctr.xz-pos.xz,axis)/min(-.0001,dot(r.xz,axis));
        vec3 q=pos+r*t-ctr;
        vec2 uv=vec2(dot(q.xz,right),q.y)/dim+.5;
        vec2 edge=min(uv,1.-uv);
        float fade=smoothstep(0.,.034,min(edge.x,edge.y))*step(.0,t)*(1.-smoothstep(31.,78.,t));
        vec3 tex=textureLod(posterMap,vec2((slot+.015+uv.x*.97)*.25,uv.y),3.2).rgb;
        return tex*fade;
      }
      void main() {
        vec3 n=normalize(norm)*(gl_FrontFacing?1.:-1.);
        vec3 v=normalize(cameraPosition-pos);
        float edge=pow(1.-clamp(dot(v,n),0.,1.),3.);
        float k=coating.a;
        vec3 c=coating.rgb;
        if(k>0.) {
          vec2 film=local.xz*63.+local.y*vec2(16.,27.);
          float ran=hash(floor(film));
          vec2 bead=fract(film)-.25-.5*vec2(ran,hash(floor(film)+.12));
          float rain=(1.-smoothstep(.05,.215,length(bead)))*step(.45,ran);
          rain*=1.-smoothstep(.56,1.43,length(fwidth(film)));
          n=normalize(n+vec3(bead.x,.0,bead.y)*rain*2.5);
          vec3 r=reflect(-v,n);
          c*=.14+.32*max(n.y,0.)+.12*abs(n.x);
          c+=city(r)*k*(.175+.42*edge);
          if(abs(pos.x)<65.&&abs(pos.z-29.)<107.){
            vec3 ad=panel(r,vec3(-21.4,76.2,53.),vec2(.682,-.731),vec2(17.8,43.5),.0);
            ad+=panel(r,vec3(20.2,79.,-24.),vec2(.614,.79),vec2(21.,53.),2.);
            c+=ad*k*(.45+.44*edge);
          }
          float trace=pow(abs(r.x),28.)*pow(.5+.5*cos(r.z*48.+pos.z*.13),10.);
          c+=mix(vec3(.18,.74,1.),vec3(1.,.28,.075),step(.0,r.x))*(trace*.94+rain*.26)*k;
          c+=vec3(.069,.18,.27)*edge*k;
          float tail=exp(-3.9*abs(local.z-2.81)-7.4*abs(local.y-.156));
          c+=vec3(.53,.022,.007)*tail*(.2+k);
          c+=vec3(.12,.013,.004)*uPower*smoothstep(2.,2.8,local.z);
        } else if(k< -1.5) {
          c*=.47+.28*uSpeed+1.65*uPower+.031*sin(41.*uTime);
          c+=vec3(1.,.85,.33)*uPower;
        }
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })));

  // Local radiance and tapered engine wash. Geometry stays in vehicle space as it banks.
  const quads=[], uv=[], fx=[], faces=[];
  function light(points,type) {
    const i=quads.length/3;
    quads.push(...points.flat()); uv.push(0,0,1,0,1,1,0,1);
    faces.push(i,i+1,i+2,i,i+2,i+3);
    fx.push(type,type,type,type);
  }
  for(const s of [-1,1]){
    light([[-.38*s,-.21,3.045],[2.17*s,.075,2.87],[2.17*s,.565,2.87],[-.38*s,.28,3.045]],0);
    const x=s*1.155;
    light([[x-.68,-.55,3.01],[x+.68,-.55,3.01],[x+.68,.13,3.01],[x-.68,.13,3.01]],1);
    light([[x-.366,-.2,2.994],[x+.366,-.2,2.994],[x+.25,-.214,2.994],[x-.25,-.214,2.994]],2);
    const f=s*1.571;
    light([[f-.067,.24,2.812],[f+.067,.24,2.812],[f+.044,.24,2.812],[f-.044,.24,2.812]],3);
  }
  const glow=new THREE.BufferGeometry();
  glow.setAttribute('position',new THREE.Float32BufferAttribute(quads,3));
  glow.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  glow.setAttribute('kind',new THREE.Float32BufferAttribute(fx,1));
  glow.setIndex(faces);
  const lights=new THREE.Mesh(glow,new THREE.ShaderMaterial({
    uniforms, side:THREE.DoubleSide, transparent:true, blending:THREE.AdditiveBlending,
    depthWrite:false,forceSinglePass:true,
    vertexShader:`
      attribute float kind;
      varying vec2 vUv;
      varying float typeId;
      uniform float uPower, uSpeed;
      void main() {
        vUv=uv; typeId=kind;
        vec3 p=position;
        if(kind>1.5)p.z+=uv.y*(kind>2.5?3.1*uPower:.23+.43*uSpeed+1.91*uPower);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 vUv;
      varying float typeId;
      uniform float uPower,uSpeed,uTime;
      void main(){
        vec2 p=abs(2.*vUv-1.);
        vec3 c=vec3(1.,.034,.008);
        if(typeId<1.5) {
          float falloff=exp(-4.6*p.x*p.x-5.5*p.y*p.y);
          if(typeId<.5) c*=.21*falloff+.19*exp(-1.9*p.x*p.x-92.*p.y*p.y);
          else c=vec3(1.,.095,.018)*(.21+.19*uSpeed+.56*uPower)*falloff;
        } else {
          float taper=pow(1.-vUv.y,1.8);
          if(typeId<2.5) {
            c=vec3(1.,.125,.03)+vec3(1.,.61,.3)*uPower*(1.-p.x);
            c*=exp(-4.*p.x*p.x)*(.29+.31*uSpeed+1.7*uPower)*taper;
            c*=.94+.06*sin(vUv.y*38.-uTime*54.);
          } else c*=exp(-7.*p.x*p.x)*uPower*taper*1.74;
        }
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  lights.frustumCulled=false;
  group.add(lights);
  return {group,update(t,boost,speed){
    time.value=t; power.value=boost; velocity.value=speed;
  }};
}
