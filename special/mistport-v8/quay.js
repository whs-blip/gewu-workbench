import * as T from './three.js';

const places=[
  {x:-12,z:-70,name:'旧港候船厅'},
  {x:12,z:-70,name:'潮汐水族馆'},
  {x:0,z:-96,name:'引航灯塔'}
];
const sheltered=(x,z)=>Math.abs(x)>6&&Math.abs(x)<16.4&&Math.abs(z+70)<7;
function zone(x,z){
  if(z>=-53.21)return '';
  if(sheltered(x,z))return places[+(x>0)].name;
  return z< -93?places[2].name:'北港栈桥';
}

// The north pier uses full widths, unlike the market's half extents.
function clear(walls,x,z,r=.274){
  return !walls.some(b=>Math.abs(x-b.x)<b.w*.5+r&&Math.abs(z-b.z)<b.d*.5+r);
}

function lettering(){
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=2048;
  const c=canvas.getContext('2d');c.textAlign='center';c.textBaseline='middle';
  [
    [places[0].name,'01   /   NORTH   FERRY'],
    [places[1].name,'02   /   TIDAL   AQUARIUM'],
    [places[2].name,'03   /   NORTH   LIGHT'],
    ['北 港 栈 桥','候船厅    ←      01     ·     02     →    水族馆'],
    ['港 务 电 报','COAST   RADIO    /    RX'],
    ['水 下 拾 音','HYDROPHONE    /    08'],
    ['23:10   西 屿   停 航','23:45       外 海        待 定'],
    ['白 鹭 号  07','M I S T P O R T']
  ].forEach(([a,b],i)=>{
    const ink=['#ffc27c','#58f0ff','#ffe6b1','#fff2bc','#ffd492','#72fafa','#ffd274','#d4ffff'][i];
    c.fillStyle=i===0||i===4?'#491b0e':'#091824';c.fillRect(0,0,1024,256);
    c.strokeStyle=ink;c.lineWidth=3;c.strokeRect(9,9,1006,238);
    c.fillStyle=ink;c.font='bold 117px "PingFang SC",sans-serif';
    c.fillText(a,512,90,953);
    c.font='bold 46px sans-serif';c.fillText(b,512,198,939);
    c.translate(0,256);
  });
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
}

function timber(deck,texture,atlas,water,clock){
  const mat=new T.ShaderMaterial({
    uniforms:{atlas:{value:atlas},clock,reflected:water.reflected,projector:water.projector,shine:deck.reflect},
    vertexShader:`
      varying vec3 p; varying vec4 mr; uniform mat4 projector;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);
        p=world.xyz+vec3(160.,-1.2,0.);
        mr=projector*world;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:texture+`
      varying vec3 p; varying vec4 mr;
      uniform float clock,shine;uniform sampler2D reflected;
      void main(){
        float x=abs(p.x),z=abs(p.z+70.);
        bool inside=x>6.&&x<16.4&&z<7.;
        vec2 q=p.xz*vec2(.224,3.1);
        q.x+=floor(q.y)*.367;
        vec2 f=abs(fract(q)-.5);
        float wood=hash(floor(q));
        vec3 plank=grain(p.xz*vec2(.18,1.4)+wood,vec2(1.));
        float seams=1.-.85*smoothstep(.458,.5,max(f.y,f.x*.93));
        float wet=grain(p.xz*.18,vec2(1.,0.)).r;
        vec3 lamp=p.x<0.?vec3(1.,.42,.113):vec3(.03,.69,.92);
        vec3 key=vec3(.133,.24,.31)+lamp*exp(-.076*(x-7.)*(x-7.)-.019*z*z);
        float pool=length(vec2(x-5.12,mod(p.z+3.,8.)-4.));
        key+=vec3(1.,.46,.17)*exp(-.43*pool*pool);
        float shade=1.;
        if(inside){
          key=lamp*(.87+.34*cos(p.z*2.)+.25*sin(x*2.));
          shade=.3+.7*smoothstep(.0,1.2,min(min(7.-z,16.4-x),length(vec2(max(abs(x-13.5)-.61,0.),max(z-1.45,0.)))));
          if(p.x>0.)key+=vec3(.01,.48,.71)*pow(1.-abs(sin(2.*p.x+2.*sin(p.z+clock*.64)+sin(2.*p.z+2.7*p.x-clock*.32))),4.);
        }
        vec3 col=(plank*.58+.026)*(.63+.7*wood)*key;
        if(abs(x-4.72)<.058)col+=vec3(.38,.186,.03);
        if(shine>0.&&mr.w>0.){
          vec2 uv=mr.xy/mr.w*.5+.5;
          float r=hash(floor(p.xz*91.));
          uv+=(plank.rg-.12+.2*(r-.5))*vec2(.054,.19);
          vec3 ref=texture2D(reflected,uv).rgb*.5+.25*(texture2D(reflected,uv+.005).rgb+texture2D(reflected,uv-.005).rgb);
          col+=ref*shine*(inside?.126:.19+.38*smoothstep(.02,.23,wet));
        }
        gl_FragColor=vec4(fogged(col*seams*shade,length(cameraPosition-p-vec3(-160.,1.2,0.))),1.);
      }`
  });
  for(const [w,d,z] of [[36,30,-69],[14,21,-94.5]]){
    const floor=new T.Mesh(new T.PlaneGeometry(w,d),mat);
    floor.rotation.x=-Math.PI/2;floor.position.z=z;deck.floors.add(floor);
  }
}

function coating(texture,atlas,clock,beacon){
  return new T.ShaderMaterial({
    uniforms:{atlas:{value:atlas},signs:{value:lettering()},clock,beacon},
    vertexShader:`
      attribute vec4 coat;varying vec4 c;varying vec3 p,n,v;varying vec2 st;uniform float clock;
      void main(){
        c=coat;st=uv;n=normal;
        p=position;
        if(c.a>=100.){
          p.y=.52+mod(p.y+clock*.37,2.86);
          p.z+=.062*sin(4.*p.y+clock);
        }else if(c.a>=10.){
          float id=c.a-10.,t=clock*.48+1.4*floor(id/7.)+.142*id;
          vec2 center=vec2(15.24+.32*cos(id*8.8),-73.47+6.94*fract(id*.712));
          vec2 local=p.xz-center;
          local.x+=min(local.y,0.)*.28*sin(t*13.+local.y*6.);
          vec2 dir=normalize(vec2(-.31*sin(t),2.4*cos(t)));
          p.xz=center+vec2(dir.y,-dir.x)*local.x+dir*local.y+vec2(.22*cos(t),2.4*sin(t));
          p.y+=.18*sin(2.2*t);
        }
        vec4 world=modelMatrix*vec4(p,1.);
        v=cameraPosition-world.xyz;
        p=world.xyz+vec3(160.,-1.2,0.);
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:texture+`
      varying vec4 c;varying vec3 p,n,v;varying vec2 st;
      uniform sampler2D signs;uniform float clock;uniform vec3 beacon;
      void main(){
        vec3 N=normalize(n),V=normalize(v),rgb=c.rgb;
        float x=abs(p.x),z=abs(p.z+70.),y=p.y;
        vec2 q=abs(N.y)>.65?p.xz:(abs(N.x)>.65?p.zy:p.xy);
        float rim=pow(1.-abs(dot(V,N)),3.);
        float type=floor(c.a+.5);
        if(type==2.)rgb=texture2D(signs,st).rgb*1.38;
        else if(type==3.)rgb=beacon*c.rgb;
        else if(type==4.){
          float wave=sin(p.z*4.2+clock*.7+y*.36)+sin(p.z*3.5-clock*.4)+sin(y*4.+clock*.6+p.z*2.62);
          float shaft=pow(max(0.,sin(3.04*p.z+y*.8+.28*wave)),4.);
          rgb=vec3(.006,.21,.3)*(.18+.68*y*y*.09+.76*shaft+.56*pow(1.-abs(wave*.32),7.));
        }else if(c.a>=10.)rgb*=.31+.57*max(N.y,0.)+1.26*rim;
        else if(c.a<.5){
          vec3 surf=grain(q*vec2(.33,.42),vec2(1.,0.));
          vec3 key=p.x<0.?vec3(1.,.48,.169):vec3(.046,.67,1.);
          float spot=max(0.,cos(1.571*p.z)*cos(1.3*x));
          vec3 ambient=vec3(.16,.265,.345);
          if(x>5.9&&x<16.5&&z<7.1&&y<5.8){
            float nearLight=length(vec2(x-11.2,mod(z+2.,4.)-2.));
            ambient+=key*(.23+.62*spot*spot+1.26*exp(-.4*nearLight));
            ambient*=.59+.41*smoothstep(.02,1.33,abs(y-4.1));
          }else{
            ambient+=key*.78*exp(-.22*abs(y-3.2)-.076*abs(x-6.)-.119*z);
          }
          ambient+=beacon*.27*exp(-.28*length(vec2(x,p.z+99.)));
          float glint=pow(max(0.,dot(reflect(-V,N),normalize(vec3(.4,1.,-.47)))),18.);
          rgb=rgb*(.61+1.88*surf)*ambient*(.78+.36*N.y-.12*N.x)+ambient*(.118*rim+.27*glint);
          rgb*=.44+.56*smoothstep(.0,.43,y);
        }
        gl_FragColor=vec4(fogged(rgb,length(v)),1.);
      }`
  });
}

export function makeQuay(root,deck,texture,atlas,water,clock){
  const walls=[],colliders=[];
  function free(x,z){
    return z>=-104.58&&Math.abs(x)<(z< -83.58?6.57:17.57)&&Math.hypot(x,z+99)>2.15&&clear(walls,x,z);
  }
  timber(deck,texture,atlas,water,clock);
  const pi=Math.PI,beacon={value:new T.Vector3()},mat=coating(texture,atlas,clock,beacon);
  const pier=new T.Group();root.add(pier);
  const steel=[.15,.24,.28,0],iron=[.026,.054,.068,0],gold=[.74,.38,.11,0],
    cream=[.84,.74,.55,0],red=[.66,.056,.021,0],teal=[.018,.25,.29,0],oak=[.38,.149,.058,0],
    ice=[.08,1.21,1.94,1],amber=[2.28,.82,.174,1],warm=[1.5,1.07,.617,1],light=[1,1,1,3];
  const unit=new T.BoxGeometry(),panel=new T.PlaneGeometry(),pole=new T.CylinderGeometry(1,1,1,8);
  const ball=new T.SphereGeometry(1,10,7),ring=new T.TorusGeometry(1,.13,6,28);
  const p=[],n=[],uv=[],coats=[],idx=[];
  const rot=new T.Quaternion(),euler=new T.Euler(),m=new T.Matrix4(),vec=new T.Vector3(),
    scale=new T.Vector3(),norm=new T.Matrix3(),up=new T.Vector3(0,1,0);
  function put(g,x,y,z,w,h,d,c,q=rot.identity(),id=0){
    m.compose(vec.set(x,y,z),q,scale.set(w,h,d));norm.getNormalMatrix(m);
    const a=g.attributes,first=p.length/3;
    for(let i=0;i<a.position.count;i++){
      vec.fromBufferAttribute(a.position,i).applyMatrix4(m);p.push(vec.x,vec.y,vec.z);
      vec.fromBufferAttribute(a.normal,i).applyMatrix3(norm).normalize();n.push(vec.x,vec.y,vec.z);
      uv.push(.006+.988*a.uv.getX(i),1-(id+.994-.988*a.uv.getY(i))/8);coats.push(...c);
    }
    for(const i of g.index.array)idx.push(first+i);
  }
  function flush(){
    const g=new T.BufferGeometry();
    g.setIndex(idx);
    for(const [key,a,k] of [['position',p,3],['normal',n,3],['uv',uv,2],['coat',coats,4]]){
      g.setAttribute(key,new T.Float32BufferAttribute(a,k));a.length=0;
    }
    idx.length=0;
    const mesh=new T.Mesh(g,mat);pier.add(mesh);return mesh;
  }
  const box=(x,y,z,w,h,d,c,rx=0,ry=0,rz=0)=>put(unit,x,y,z,w,h,d,c,rot.setFromEuler(euler.set(rx,ry,rz)));
  const sign=(x,y,z,w,ry,i)=>put(panel,x,y,z,w,w*.25,1,[1,1,1,2],rot.setFromEuler(euler.set(0,ry,0)),i);
  const stop=(x,z,w,d)=>walls.push({x,z,w,d});
  const solid=(x,y,z,w,h,d,c)=>{box(x,y,z,w,h,d,c);stop(x,z,w,d)};
  const flight=(x,z,w,d,h)=>colliders.push({x:x-160,z,w:w/2,d:d/2,h:h+1.2});
  function rod(x,y,z,X,Y,Z,r,c){
    vec.set(X-x,Y-y,Z-z);
    const h=vec.length();
    put(pole,(x+X)*.5,(y+Y)*.5,(z+Z)*.5,r,h,r,c,rot.setFromUnitVectors(up,vec.normalize()));
  }
  const post=(x,y,z,r,h,c)=>put(pole,x,y,z,r,h,r,c);
  function rail(x,z,X,Z){
    for(const h of [.35,.68,1.04])rod(x,h,z,X,h,Z,h===1.04?.048:.025,h===1.04?gold:steel);
    const count=Math.ceil(Math.hypot(x-X,z-Z)/2.85);
    for(let j=0;j<=count;j++){
      const u=x+(X-x)*j/count,v=z+(Z-z)*j/count;
      post(u,0,v,.09,2.22,steel);
      if(!(j%2))post(u,1.085,v,.108,.089,warm);
    }
  }
  for(const [w,d,z] of [[36,30,-69],[14,21,-94.5]]){
    box(0,-.65,z,w,1.24,d,steel);flight(0,z,w,d,1.25);
    for(const s of [-1,1])rail(s*(w/2-.05),z+d/2,s*(w/2-.05),z-d/2);
  }
  rail(-7,-104.94,7,-104.94);
  for(const s of [-1,1]){
    rail(s*7,-83.95,s*18,-83.95);
    for(const z of [-55,-63,-77,-87,-95,-103]){
      const x=5.26*s;stop(x,z,.41,.41);flight(x,z,.81,.81,4.5);
      post(x,1.92,z,.086,3.84,iron);post(x,.33,z,.184,.66,steel);
      for(const h of [.61,3.25,4.08])post(x,h,z,.247,.094,gold);
      post(x,3.68,z,.19,.77,warm);
      for(const k of [-1,1])box(x+.181*k,3.68,z,.041,.77,.22,iron);
      put(new T.CylinderGeometry(.063,.31,.29,8),x,4.26,z,1,1,1,steel);
    }
  }
  box(0,4.05,-55,10.62,.16,.23,steel);flight(0,-55,10.62,.28,4.81);
  box(0,4.06,-55,5.83,1.56,.28,iron);sign(0,4.06,-54.84,5.7,0,3);
  for(const z of [-59,-67,-75,-83,-91]){
    for(let i=-8;i<=8;i++){
      const x=i*.68,y=4.86+x*x*.035;
      if(i<8)rod(x,y,z,x+.68,4.86+(x+.68)**2*.035,z,.032,iron);
      if(i%2===0)put(ball,x,y-.121,z,.063,.115,.063,warm);
    }
    flight(0,z,11,.16,5.96);
    for(const s of [-1,1]){
      post(s*5.44,2.95,z,.05,5.9,steel);stop(s*5.44,z,.12,.12);
    }
  }

  // Curved iron ribs over two former ferry sheds retain a 3.2 m clear door.
  for(const s of [-1,1]){
    const x=11.2*s,trim=s>0?teal:red,bulb=s>0?ice:amber,yaw=-s*pi/2;
    flight(x,-70,11.6,15.6,6.51);
    solid(16.4*s,2,-70,.19,4,14.2,steel);
    for(const k of [-1,1]){
      solid(x,2,-70+7*k,10.4,4,.22,steel);
      const face=-70+6.82*k;
      for(const y of [.17,1.04,3.28,3.88])box(x,y,face,10.41,.086,.12,gold);
      for(let i=0;i<5;i++){
        const X=(7.14+1.55*i)*s;
        box(X,2,face,.092,4,.13,iron);
        if(i===0||i===4)continue;
        const frame=face-.096*k;
        box(X,2.14,frame,1.364,1.82,.14,iron);
        box(X,2.14,frame-.076*k,1.23,1.71,.03,teal);
        put(ring,X,2.14,frame-.118*k,.489,.489,.489,gold);
        for(const j of [-1,1])box(X+j*.286,2.14,frame-.126*k,.042,1.71,.028,steel);
        box(X,2.97,frame-.128*k,1.04,.038,.033,bulb);
      }
      solid(6*s,.44,-70+k*4.3,.17,.88,5.4,trim);
      for(let i=0;i<4;i++){
        const v=-70+k*(1.6+i*1.8);
        box(s*6,2,v,.21,4,.13,gold);
        box(s*6,2.98,v-.05*k,.28,.08,.21,bulb);
      }
      for(const j of [.88,3.07,3.52])box(s*6,j,-70+k*4.3,.27,.11,5.4,steel);
      for(let i=0;i<9;i++)box(s*(6.4+i*1.2),2,-70+7.16*k,.18,4.1,.17,iron);
      box(x,2.61,-70+7.26*k,6.25,1.65,.21,iron);
      sign(x,2.61,-70+7.38*k,6.05,k<0?pi:0,+(s>0));
      box(x,.45,-70+7.22*k,10.39,.12,.08,bulb);
    }
    box(s*6,3.59,-70,.24,1.19,14,trim);
    box(s*5.83,3.58,-70,1.1,.14,14.74,iron);
    box(s*5.24,3.58,-70,.04,.061,14.66,bulb);
    box(s*5.71,3.28,-70,.35,1.35,5.32,iron);
    sign(s*5.515,3.28,-70,5.13,yaw,+(s>0));
    for(let i=-8;i<8;i++){
      const a=i*.9,b=a+.9;
      const y=6.32-a*a*.046,Y=6.32-b*b*.046;
      box(x,(y+Y)/2,-70+(a+b)/2,11.18,.184,Math.hypot(.9,Y-y)+.012,trim,-Math.atan((Y-y)/.9));
      for(let j=-2;j<=2;j++){
        const X=x+2.69*j;
        rod(X,y-.061,-70+a,X,Y-.061,-70+b,.117,steel);
        if(j===2||j===-2)rod(X,y+.083,-70+a,X,Y+.083,-70+b,.049,bulb);
      }
    }
    for(let i=-2;i<=2;i++){
      const X=x+i*2.69;
      rod(X,3.82,-77,X,3.82,-63,.082,gold);
      for(const k of [-1,1])rod(X,3.85,-70+k*6.9,X,6.22,-70,.067,steel);
    }
    for(let i=-1;i<=1;i++){
      const z=-70+4*i;
      rod(x,5.8,z,x,3.53,z,.024,iron);
      put(new T.CylinderGeometry(.087,.44,.319,18),x,3.62,z,1,1,1,steel);
      post(x,3.454,z,.42,.052,bulb);
    }
    solid(s*13.51,.536,-70,1.28,1.07,2.94,trim);
    box(s*13.51,1.101,-70,1.4,.092,3.08,gold);
    box(s*12.842,.83,-70,.08,.07,2.84,bulb);
    sign(s*12.811,.502,-70,1.68,yaw,4+(s>0));
    box(s*13.48,1.386,-70,.46,.47,.93,iron);
    for(let j=-10;j<=10;j++){
      box(s*13.227,1.41,-70+j*.038,.031,.057+.209*Math.sin(j*1.16)**2,.018,bulb);
    }
    for(let j=0;j<3;j++)post(s*13.13,1.195,-69.339+j*.191,.063,.102,steel);
  }
  // Slatted benches, a split-flap schedule, brass clock and radio reels.
  for(let j=-33;j<=33;j++){
    box(-16.235,1.97,-70+j*.204,.112,3.94,.168,j%3?oak:iron);
  }
  for(const y of [.2,1.13,3.1,3.86])box(-16.14,y,-70,.068,.065,13.67,gold);
  for(const k of [-1,1]){
    for(let row=0;row<2;row++){
      const x=-9.13-row*2.35,z=-70+4.34*k;
      stop(x,z,.71,3.11);
      for(let i=0;i<5;i++){
        box(x-.27+i*.128,.51,z,.117,.089,3.11,oak);
        box(x-.324-.031*i,.62+.104*i,z,.08,.094,3.11,oak,0,0,.22);
      }
      for(const j of [-1,1]){
        box(x,.251,z+1.203*j,.53,.502,.071,iron);
        box(x-.303,.74,z+1.203*j,.079,.84,.071,steel,0,0,.22);
      }
    }
    box(-16.18,2.08,-70+3.51*k,.28,1.44,4.85,iron);
    sign(-16.02,2.08,-70+3.51*k,4.62,pi/2,6);
    const z=-70+.267*k;
    put(ring,-13.22,1.779,z,.19,.19,.19,gold,rot.setFromAxisAngle(up,pi/2));
    rod(-13.51,1.779,z,-13.18,1.779,z,.069,steel);
    for(let j=0;j<6;j++)rod(-13.21,1.779,z,-13.21,1.779+.18*Math.sin(j*pi/3),z+.18*Math.cos(j*pi/3),.014,cream);
  }
  rod(-16.48,2.91,-70,-16.076,2.91,-70,.823,warm);
  put(ring,-16.084,2.91,-70,.875,.875,.875,gold,rot.setFromAxisAngle(up,pi/2));
  for(let i=0;i<12;i++){
    const a=i*pi/6;box(-16.061,2.91+.691*Math.cos(a),-70+.691*Math.sin(a),.036,.106,.045,iron,a);
  }
  rod(-16.037,2.91,-70,-16.037,3.46,-69.71,.037,iron);
  rod(-16.037,2.91,-70,-16.037,3.21,-70.24,.043,red);
  // Fish travel in the volume behind the cut stone window.
  stop(15.38,-70,2,13.88);
  box(16.17,1.98,-70,.227,3.97,13.83,[0,0,0,4]);
  for(const y of [.224,3.66]){
    box(15.35,y,-70,2,.45,13.94,iron);box(14.323,y,-70,.048,.052,13.91,ice);
  }
  for(let i=-2;i<=2;i++)box(14.42,1.92,-70+3.34*i,.125,3.19,.1,steel);
  flush();
  const fin=new T.SphereGeometry(1,6,4),dot=new T.SphereGeometry(1,5,3);
  for(let i=0;i<46;i++){
    const x=15.24+.32*Math.cos(i*8.8),y=.987+1.89*(i*.414%1),z=-73.47+6.94*(i*.712%1);
    const r=.11+.21*(i*.376%1),c=[...(i%5?[.082,.355,.562]:[1.19,.49,.062]),10+i];
    put(ball,x,y,z,r*.32,r*.51,r,c);
    for(const k of [-1,1]){
      put(fin,x,y+k*r*.211,z-1.139*r,r*.091,r*.157,r*.51,c,rot.setFromEuler(euler.set(k*.55,0,0)));
      put(dot,x+k*r*.232,y+.089*r,z+.565*r,r*.046,r*.089,r*.084,[.002,.009,.023,10+i]);
    }
    const a=.009+.014*(i%4);
    put(dot,14.81+.081*Math.sin(i),i*.478,-75.4+3.55*(i%4)+.169*Math.sin(i*7.),a,a,a,[.09,.64,.79,100]);
  }
  for(let i=0;i<31;i++){
    const z=-76.3+.422*i;
    put(ball,15.26,.462,z,.42,.12+.25*Math.abs(Math.sin(i*2.)),.351,steel);
    for(const k of [-1,1])rod(15,.511,z,15.242,.89+.35*Math.sin(i+k),z+.12*k,.039,teal);
  }
  const aquarium=flush(),tank=new T.Vector3(15,2,-70);

  // Stone lighthouse, signal console and glazed lantern gallery.
  flight(0,-99,4.84,4.84,15.98);
  solid(0,.604,-96.986,1.61,1.21,.68,steel);
  box(0,1.175,-96.986,1.71,.167,.79,gold);
  box(0,1.14,-96.579,1.61,.085,.026,light);
  sign(0,.771,-96.623,1.45,0,2);
  for(const k of [-1,1])post(k*.41,1.35,-96.897,.124,.17,k===-1?amber:ice);
  for(let j=0;j<5;j++){
    const r=1.86-.139*j;
    put(new T.CylinderGeometry(r-.139,r,2.136,36),0,1.06+j*2.12,-99,1,1,1,j%2?red:cream);
    post(0,.092+j*2.12,-99,r+.055,.146,steel);
    if(j)box(0,1.14+j*2.12,-99+r-.064,.46,1.02,.131,iron);
    if(j)box(0,1.14+j*2.12,-99+r+.012,.34,.86,.037,warm);
  }
  box(0,2.529,-97.256,2.34,.71,.19,iron);
  sign(0,2.529,-97.151,2.25,0,2);
  for(const [y,r,h,c] of [[10.68,2.28,.47,steel],[10.81,2.34,.082,light],[11.29,1.37,1.07,red],[12.48,.67,1.31,[6,6,6,3]],[13.348,1.71,.32,steel],[14.96,.043,1.97,gold],[15.88,.104,.193,amber]])
    put(new T.CylinderGeometry(r,r,h,32),0,y,-99,1,1,1,c);
  put(new T.CylinderGeometry(.15,1.78,.956,32),0,13.91,-99,1,1,1,red);
  for(let i=0;i<16;i++){
    const a=i*pi/8,X=Math.sin(a),Z=Math.cos(a);
    post(2.12*X,11.38,-99+2.12*Z,.049,1.12,steel);
    if(i%2===0)post(1.29*X,12.56,-99+1.29*Z,.047,1.53,gold);
    for(const y of [11.41,11.9])rod(2.12*X,y,-99+2.12*Z,2.12*Math.sin(a+pi/8),y,-99+2.12*Math.cos(a+pi/8),.044,gold);
  }
  flush();

  // Keep the ferry's flight collider on its hull while the signal plays out.
  flight(-10.2,-93,4.42,9.9,4.11);
  const ferry=colliders.at(-1);
  put(new T.CylinderGeometry(1,.79,1.47,24),0,.248,0,2.03,1,4.68,teal);
  put(new T.CylinderGeometry(1,1,.192,24),0,.941,0,2.08,1,4.74,cream);
  box(0,1.609,-.2,2.86,1.35,4.02,red);
  box(0,2.562,-.678,2.51,1.048,3.04,steel);
  box(0,3.122,-.678,2.91,.159,3.39,cream);
  post(0,3.91,0,.062,1.72,steel);post(0,4.78,0,.094,.225,amber);
  for(const s of [-1,1]){
    sign(s*1.45,1.655,0,2.7,s*pi/2,7);
    for(let i=-1;i<=1;i++){
      box(s*1.26,2.58,-.678+i*.908,.063,.71,.78,warm);
      put(ring,s*1.93,.692,1.69*i,.37,.37,.37,iron,rot.setFromAxisAngle(up,pi/2));
    }
    box(.644*s,2.58,-2.21,1.04,.71,.081,ice);
  }
  const launch=flush();
  const beam=new T.Mesh(new T.CylinderGeometry(3.7,.57,42,24,1,true),new T.ShaderMaterial({
    uniforms:{beacon},transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying float along;varying vec3 norm,eye;
      void main(){
        along=uv.y;norm=normalize(mat3(modelMatrix)*normal);
        vec4 wp=modelMatrix*vec4(position,1.);eye=cameraPosition-wp.xyz;
        gl_Position=projectionMatrix*viewMatrix*wp;
      }`,
    fragmentShader:`uniform vec3 beacon;varying float along;varying vec3 norm,eye;
      void main(){
        float center=abs(dot(normalize(norm),normalize(eye)));
        gl_FragColor=vec4(beacon*.18*center*center*pow(1.-along,2.),1.);
      }`
  }));
  const sweep=new T.Group();pier.add(sweep);sweep.position.set(0,12.48,-99);
  sweep.add(beam);beam.rotation.z=-pi/2;beam.position.x=21;
  let steady=false,target=-93,origin=-93,start=0;
  function mission(result){
    steady=!!result;
    const berth=result==='away'?-149:result==='home'?-89.5:-93;
    if(target!==berth){
      origin=ferry.z;target=berth;start=clock.value;
    }
    beacon.value.set(...(result==='home'?[2.3,.92,.215]:result==='away'?[.044,1.69,2.48]:[1,.865,.626]));
  }
  mission(null);
  function update(t,eye){
    pier.visible=eye.z<40;
    if(!pier.visible)return;
    aquarium.visible=eye.distanceToSquared(tank)<42*42;
    sweep.rotation.y=steady?pi/2:t*.52;
    const u=T.MathUtils.smoothstep(t-start,0,Math.max(5,Math.abs(target-origin)*.48));
    ferry.z=origin+(target-origin)*u;
    launch.position.set(-10.2,-1.21+.093*Math.sin(1.65*t),ferry.z+.136*Math.cos(t));
    launch.rotation.set(.019*Math.cos(1.51*t),.032*Math.sin(t*.8),.051*Math.sin(t*1.09));
  }
  return {places,zone,sheltered,free,colliders,update,mission};
}
