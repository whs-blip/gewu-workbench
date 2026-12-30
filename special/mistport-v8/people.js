import * as T from './three.js'

const tau=2*Math.PI, sin=Math.sin, cos=Math.cos, clamp=T.MathUtils.clamp
const black=0x151922, silver=0xa2a9ae, skin=0xc98162, gold=0xd29b4c
const jobs=['ramen','vinyl','florist','books','arcade','coffee','courier']
const jackets=[0xe9e1d3,0x392d4c,0x7f2d33,0x764733,0x222431,0x50362e,0xf5ad25]
const coats=[0x425554,0x20314b,0x882937,0x504064,0x39343d,0xc6ac86,0xb75136,0x182535,0x427987,0x1b262b]
const lights=[0x80fff8,0xff5444,0xf7ac33,0x7eeeff,0x9f83ff]
const hair=[0x524849,0x1b151f,0x623520,0xb6b1a7,0x574071,0x933e27,0x292026,0x201c22]

// A single indexed surface per character. Part pivots are animated as rigid
// bones, with overlapping sleeve, boot and collar seams hiding the joints.
const vs=`
  attribute float part;
  uniform vec2 drape;
  attribute vec4 dye;
  uniform mat4 joints[17];
  uniform float speech, principal, flutter;
  uniform vec3 expression;
  varying vec3 pos,nrm,weave;
  varying vec4 finish;
  varying vec2 st;
  void main(){
    mat4 frame=modelMatrix*joints[int(part)];
    vec3 pt=position;
    if(part==1.){
      if(dye.a==2.){
        float jaw=(1.-smoothstep(.027,.061,pt.y))*smoothstep(.011,.073,pt.z);
        float x=abs(pt.x), y=pt.y;
        float mouth=exp(-pow(abs(y-.046)*62.,2.)-pow(x*32.,2.));
        float corner=mouth*smoothstep(.005,.028,x)*1.52;
        float muscle=exp(-pow(abs(x-.041)*37.,2.));
        float cheek=muscle*exp(-pow(abs(y-.087)*42.,2.));
        float brow=muscle*exp(-pow(abs(y-.139)*78.,2.));
        pt.x+=pt.x*(expression.x*.22-expression.z*.37)*mouth;
        pt.y+=expression.x*(.0058*corner+.0037*cheek)*(.95+pt.x*3.2);
        pt.y+=expression.y*.0046*brow*(.88-5.5*pt.x);
        pt.y-=.007*speech*jaw;
        pt.z+=expression.x*(.0028*cheek-.002*corner)+.003*expression.z*mouth-.0025*speech*jaw;
      }else if(dye.a>1.2&&dye.a<1.5){
        // Roots follow the skull; damp locks lag progressively towards the tips.
        float tip=1.-smoothstep(-.055,.186,pt.y);
        float lag=sin(pt.x*56.+pt.z*35.+flutter*1.8+dye.a*28.);
        float breeze=flutter*tip*(.010+.003*lag);
        pt.x+=breeze;
        pt.z+=breeze*.56*sin(pt.x*29.+flutter*1.4);
        pt.y+=tip*.0016*flutter*(flutter+lag);
      }
    }
    if(part==0.){
      // Pinned shoulders, looser hem and lapel edges. Drape is the lag
      // of the coat relative to the turning torso, in local metres.
      float hem=1.-smoothstep(-.13,.14,pt.y);
      float roll=dye.a>8.5?uv.y:0.;
      float edge=roll*(.50+.5*sin(pt.x*32.+flutter));
      pt.x+=drape.x*hem;
      pt.z+=drape.y*smoothstep(.20,.43,pt.y)*(1.-smoothstep(.49,.59,pt.y))*smoothstep(.01,.10,pt.z);
      pt.z+=edge*(.4*drape.x+.009*flutter)+hem*.004*flutter*sin(pt.x*38.);
      pt.y+=edge*(.64*drape.x+.004*flutter)+hem*.006*sin(pt.x*26.+flutter);
    }
    vec4 world=frame*vec4(pt,1.);
    nrm=mat3(frame)*normal;
    pos=world.xyz; weave=position;
    finish=dye; st=uv;
    if(dye.a>1.2&&dye.a<1.31){
      finish.xyz=mat3(frame)*dye.rgb;
      nrm=mat3(frame)*vec3(pt.x,(pt.y-.1)*.58,pt.z+.02);
    }
    gl_Position=projectionMatrix*viewMatrix*world;
  }`
const fs=`
  uniform sampler2D faces,garment;
  uniform vec2 tile,gaze;
  uniform vec3 expression;
  uniform float glance;
  uniform float speech,blink,ready,principal;
  varying vec3 pos,nrm,weave;
  varying vec4 finish;
  varying vec2 st;
  float hash(vec2 x){
    vec3 p=fract(vec3(x.xyx)*vec3(.1031,.1030,.0973));
    p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
  }
  float bell(vec2 p){return exp(-dot(p,p));}
  void main(){
    vec3 v=normalize(cameraPosition-pos);
    vec3 n=normalize(nrm);
    if(dot(v,n)<0.)n=-n;
    vec3 paint=finish.rgb;
    float kind=finish.a;
    float spec=.036,coverage=1.;
    vec3 gleam=vec3(0.);
    float dist=length(cameraPosition-pos);
    float detail=1.-smoothstep(1.8,5.,dist);
    float grain=fract(dot(fract(weave.xy*vec2(1773.1,2852.4)),vec2(13.2,32.19)))-.5;
    float eye=0.,lip=0.,wet=0.,pores=0.,cheek=0.;
    if(kind>1.5&&kind<2.5){
      vec2 p=st,atlas=p;
      float dx=abs(p.x-.5);
      float mouth;
      float lid=0.,lash=0.,sclera=0.,lacrimal=0.;
      vec2 iris=vec2(0.);
      bool male=tile.y<.5&&tile.x>.5;
      vec2 center;
      if(principal>.5){
        float axis=tile.x<.5?.537:.51;
        atlas.x=(p.x-.5)*1.206+axis;
        atlas.y-=mix(.075,.061,tile.y)*smoothstep(.383,.575,1.-p.y);
        atlas.y=clamp(atlas.y,.01,.99);
        center=vec2(axis+sign(p.x-.5)*(male?.204:.195),male?.322:mix(.348,.358,tile.y));
        mouth=p.y-mix(.772,.764,tile.y)-.008*pow(dx*8.,1.5)+.003*exp(-dx*66.);
      }else{
        // The eight supporting roles share an atlas with tighter eye spacing.
        int col=int(tile.x);
        float level=mix(vec4(.405,.419,.402,.419)[col],vec4(.400,.43,.436,.418)[col],tile.y);
        center=vec2(.508+sign(p.x-.5)*.154,level);
        mouth=p.y-mix(vec4(.77,.769,.76,.772)[col],vec4(.758,.777,.781,.78)[col],tile.y);
      }
      if(detail>0.){
        // Local eye coordinates, positive towards the outer canthus.
        vec2 q=atlas-center;
        float u=q.x*sign(p.x-.5)/mix(.078,.096,principal);
        float y=q.y+u*mix(.004,.017,principal);
        float taper=max(0.,1.-u*u);
        float upper=mix(.008-.028*taper,.009-.029*taper,principal);
        float lower=mix(.011+.011*taper,.013+.024*taper,principal)-.008*taper*max(expression.x,0.);
        float edge=mix(upper,lower,blink);
        float span=1.-smoothstep(.84,1.075,abs(u));
        eye=span*smoothstep(edge-.002,edge+.007,y)*(1.-smoothstep(lower-.006,lower+.003,y))*(1.-blink);
        iris=(q-gaze+vec2(.008*glance,-.001))/mix(.029,.037,principal);
        sclera=1.-smoothstep(.92,1.02,length(iris));
        // A damp lower waterline, shaded inner corners and an articulated
        // lash line follow the same lid curve throughout each blink.
        lacrimal=span*exp(-pow(abs(y-lower)*475.,2.));
        lash=exp(-pow(abs(y-edge)*220.,2.))*span;
        float fibres=sin((u+(y-edge)*9.)*62.+sin(u*18.));
        lash+=.54*span*smoothstep(.0,.68,u)*smoothstep(.84,1.,fibres)*smoothstep(-.024,.001,y-edge)*step(y,edge);
        lid=span*smoothstep(upper-.028,upper-.004,y)*(1.-smoothstep(edge-.005,edge+.003,y))*smoothstep(.0,.25,blink);
        float crease=exp(-pow(abs(y-edge+.016)*280.,2.))*span;
        lash+=.19*crease*(1.-blink);
        atlas-=gaze*eye;
        atlas.y=mix(atlas.y,center.y+upper-.019-u*mix(.004,.017,principal)+.31*(y-edge),lid);
      }
      float bow=1.-smoothstep(.012,mix(.121,.107,principal)-.021*expression.z,dx);
      float gap=speech*bow*.017;
      mouth-=gap*.38;
      atlas.y-=(sign(mouth)+.38)*gap*exp(-max(0.,abs(mouth)-gap)*24.);
      vec2 tc=vec2(.25+.25*principal,.5)*(tile+vec2(clamp(atlas.x,.005,.995),1.-atlas.y));
      vec3 albedo=texture2D(faces,tc,-.63).rgb;
      float openMouth=(1.-smoothstep(-.002,.004,abs(mouth)-gap))*smoothstep(.002,.007,gap);
      if(openMouth>0.){
        // The top row stays anchored to the maxilla. Occlude the incisors
        // with both lips; soften the tooth seams and darken the corners.
        float seam=smoothstep(.37,.5,abs(fract(dx*28.+.5)-.5));
        float height=mouth+gap*.38-.001+.003*seam+.84*dx*dx;
        float enamel=(1.-smoothstep(-.002,.002,height))*smoothstep(.001,.009,mouth+gap);
        vec3 teeth=vec3(.39,.342,.267)*(.97-.21*seam)*bow;
        vec3 cavity=vec3(.018,.003,.004)+vec3(.12,.025,.027)*smoothstep(.002,.022,mouth)*bow;
        albedo=mix(albedo,mix(cavity,teeth,enamel),openMouth);
      }
      float weight=1.-smoothstep(.301,.365,dx);
      spec=.006;
      if(principal<.5&&tile.x>2.5&&tile.y<.5){
        float fringe=.269+.05*sin(23.*p.x)+.023*sin(97.*p.x)+.12*dx;
        albedo*=mix(.063,1.,smoothstep(fringe-.075,fringe+.072,p.y));
      }
      if(detail>0.){
        // Resolve skin texture in head space; fade subpixel detail away.
        vec2 cell=p*292.;
        float poreMask=detail*(1.-smoothstep(.65,1.77,length(fwidth(cell))))*(1.-eye);
        vec2 jitter=vec2(hash(floor(cell)),hash(floor(cell)+67.))-.5;
        vec2 pit=fract(cell)-.5-.56*jitter;
        pores=(.37*jitter.x+.14*(hash(floor(cell*1.71))-.5)-.46*bell(pit*5.))*poreMask;
        n=normalize(n+vec3(jitter*.081+pit*.52*bell(pit*4.),.0)*poreMask);
        cheek=bell(vec2((dx-.182)/.108,(p.y-.555)/.094));
        lip=bow*(1.-smoothstep(.021,.052,abs(mouth)-gap))*(1.-openMouth);
        wet=lip*bell(vec2(dx/.058,(mouth-.017-gap)/.011))*(.62+.23*sin(p.x*502.+sin(p.x*239.))+.7*pores);
        albedo*=vec3(1.045,1.,.98)+vec3(.133,-.096,-.05)*cheek;
        albedo*=1.+.21*pores;
        albedo*=mix(.50,1.,smoothstep(.13,.335,p.y))*mix(.44,1.,smoothstep(.0,.019,weave.y));
        // A small contact shadow follows the hairline and brow.
        if(principal>.5){
          float line=tile.y<.5&&!male?.313:.126+.44*dx*dx;
          float root=p.y-line+.006*sin(p.x*39.)+.009*grain;
          albedo*=mix(vec3(.17,.12,.115),vec3(1.),smoothstep(-.008,.108,root));
        }
        albedo*=(1.-.13*lid)*(1.-.79*min(1.,lash));
        albedo*=mix(vec3(1.),vec3(1.04,.78,.82),lip);
        albedo*=1.-.21*smoothstep(.28,.365,dx);
        // Dark limbal ring around the iris, translucent iris fibres over
        // the original texture and separate wet corneal reflections.
        if(eye>0.){
          float r=length(iris);
          float spokes=sin(atan(iris.y,iris.x+.00001)*48.+r*9.)*.198;
          vec3 tint=principal<.5?vec3(.064,.034,.019):male?vec3(.056,.122,.084):tile.y>.5?vec3(.072,.139,.178):vec3(.124,.068,.036);
          vec3 colour=mix(albedo*.75,tint,.63);
          colour*=.27+1.18*smoothstep(-.16,.71,iris.y)+spokes;
          colour*=1.-.79*smoothstep(.74,1.,r);
          colour=mix(vec3(.003,.004,.006),colour,smoothstep(.38,.52,r));
          albedo=mix(albedo,mix(albedo*1.14,colour,sclera),eye);
          vec2 glint=iris+vec2(.31-.63*glance,.21)-gaze*8.;
          gleam+=eye*vec3(2.16,1.85,1.62)*bell(glint*vec2(11.,10.));
          gleam+=eye*vec3(.19,.19,.27)*bell((glint+vec2(-.11,.04))*vec2(2.7,9.));
          gleam+=eye*vec3(.15,.36,.45)*bell((glint-vec2(.85,.63))*vec2(12.,6.));
          gleam+=eye*vec3(.021,.033,.048)*bell((glint-vec2(.19,.68))*vec2(1.9,5.));
        }
        gleam+=lacrimal*vec3(.119,.093,.071)*(.58+.42*sin(p.x*250.));
      }
      paint=mix(paint,albedo,weight*ready);
    }else if(kind>8.5){
      // Returned edge, narrow piping, and a row of topstitching.
      if(kind<9.5){
        vec2 uv=vec2(.5+weave.x*1.94,(weave.y+.09)*1.55);
        vec3 tex=texture2D(garment,.5*(tile+clamp(uv,.014,.986))).rgb;
        paint=mix(paint,tex,.96);
      }
      float seam=1.-smoothstep(.009,.026,abs(st.x-.887));
      float thread=smoothstep(-.2,.3,sin(weave.y*1410.+weave.x*328.));
      paint*=.95+.21*detail*grain;
      paint*=.7+.3*smoothstep(.0,.29,st.x);
      paint+=vec3(.065,.052,.041)*detail*thread*seam;
      paint*=1.-.77*smoothstep(.965,1.,st.x);
      if(kind<9.5)paint*=.35+.65*smoothstep(.015,.053,st.x);
      spec=.012+.028*smoothstep(.91,.967,st.x);
    }else if(kind>7.5){
      float rib=sin(atan(weave.x,weave.z)*120.);
      paint*=.84+.12*detail*rib+.23*grain;
      spec=.004;
    }else if(kind>6.5){
      paint*=.23+.43*smoothstep(.53,.63,weave.y);
      paint*=1.-.71*smoothstep(.573,.637,weave.y);
      paint*=1.-.36*smoothstep(.04,.054,weave.z);
      spec=.005;
    }else if(kind>4.5){
      // The jacket front follows the chest. Sleeves use the outer fabric
      // from the same panel and move with their own joint.
      vec2 uv=vec2(.5+weave.x*1.94,(weave.y+.09)*1.55);
      float front=smoothstep(-.023,.059,weave.z);
      if(kind>5.5){
        uv=vec2(.06+.61*weave.x,.78+weave.y*1.88);
        front=.92;
      }
      vec3 dye=texture2D(garment,.5*(tile+clamp(uv,.014,.986))).rgb;
      paint=mix(paint*.53,dye*1.18,front);
      paint*=.93+.07*sin(weave.y*90.+weave.x*31.)+.14*detail*grain;
      if(kind<5.5){
        float shadow=smoothstep(.285,.46,weave.y)*(1.-smoothstep(.11,.189,abs(weave.x)));
        paint*=1.-.56*shadow*front;
      }
      spec=.021;
    }else if(kind>3.5){
      float panel=fract(st.x*12.);
      float ribs=smoothstep(.46,.498,abs(panel-.5));
      paint*=.85+.15*sin(panel*3.14159);
      paint=mix(paint,vec3(.05,.043,.04),ribs*.78);
      paint+=vec3(.82,.72,.45)*smoothstep(.975,.983,st.y);
      spec=.14;
    }else if(kind>.5&&kind<1.5)spec=.12;
    bool hair=kind>1.2&&kind<1.5;
    if(hair){
      // A signed world tangent follows the bend of each guide. Two narrow
      // lobes pick up the warm key and the reflected cool light separately.
      bool strand=kind<1.31;
      vec3 axis=strand?normalize(finish.xyz):normalize(vec3(.014*weave.x,-.09,weave.y-.07));
      // A translucent fringe has a finite raster footprint even when
      // its physical radius is much smaller than one pixel.
      bool fine=strand&&st.y<0.;
      float offset=fine?st.x*(.00081-.001*st.y):st.x;
      float phase=offset*4270.+kind*927.+.65*sin(weave.y*39.+weave.x*17.+kind*216.);
      float band=.57*sin(phase*.31)+.25*sin(phase*.69)+.18*sin(phase);
      float bands=band*(1.-smoothstep(4.,13.,fwidth(phase)))*(strand?1.:.56);
      if(fine){
        float aa=clamp(fwidth(st.x)*.48,.17,.99);
        float radius=-st.y/(.81-st.y);
        coverage=.85*(1.-smoothstep(radius-aa,radius+aa,abs(st.x)));
        coverage*=smoothstep(0.,.43,radius/aa);
      }
      if(strand){
        float tint=(kind-1.21)*11.;
        paint=principal<.5&&tile.y<.5?mix(vec3(.081,.015,.006),vec3(.33,.075,.021),tint)
          :tile.y>.5&&tile.x>.5
          ?mix(vec3(.273,.235,.22),vec3(.84,.805,.789),tint)
          :mix(vec3(.004,.003,.005),vec3(.023,.016,.019),tint);
      }
      vec3 h=normalize(v+vec3(-.67,.87,.47));
      float t=dot(axis,h)+bands*.054;
      float b=dot(axis,normalize(v+vec3(.87,.36,-.49)))+bands*.04;
      float keyLobe=exp(-37.*t*t)+.4*exp(-87.*(t-.18)*(t-.18));
      float moonLobe=exp(-69.*b*b);
      float occlusion=strand?1.:.52;
      paint*=mix(.9,1.+.36*bands,detail)*(.65+.21*occlusion);
      if(principal>.5&&tile.x>.5&&tile.y>.5){
        float roots=bell(vec2(weave.x/.046,(weave.y-.21)/.071));
        paint*=.79-.39*roots-.13*bands;
      }
      float wet=.64+.46*smoothstep(.012,.093,abs(weave.x));
      gleam+=(vec3(.075,.057,.051)*keyLobe+vec3(.043,.062,.087)*moonLobe)*
        (.64+.47*bands)*wet*occlusion;
      spec=.004;
    }
    float fog=dist;
    float rim=pow(max(0.,1.-dot(v,n)),3.);
    float warm=.53+.47*sin(pos.z*.41+pos.x*.36);
    vec3 signColor=mix(vec3(.16,.68,1.),vec3(1.,.22,.085),warm);
    vec3 key=normalize(vec3(.43,.8,.36));
    vec3 light=vec3(.34,.38,.44)+vec3(.86,.68,.53)*max(0.,dot(n,key));
    light+=vec3(.25,.21,.195)*max(0.,dot(v,n));
    light+=signColor*max(0.,dot(n,normalize(vec3(-.84,.14,.41))))*.59;
    if(principal>.5||(kind>1.5&&kind<2.5&&detail>0.)){
      vec3 side=normalize(cross(vec3(0.,1.,0.),v));
      float plane=dot(n,side);
      float edgeLight=smoothstep(.3,.97,abs(plane));
      light=light*.69+vec3(.96,.51,.275)*max(.0,-plane+.1);
      light+=vec3(.17,.48,.66)*smoothstep(.32,.78,plane);
      if(kind>1.5&&kind<2.5){
        vec3 keyN=normalize(v*.57-side*.91+vec3(0.,.52,0.));
        float nl=dot(n,keyN);
        vec3 wrap=vec3(.43,.19,.106);
        vec3 diffuse=max(vec3(nl)+wrap,vec3(0.))/(1.+wrap);
        light=light*.32+vec3(.983,.778,.67)*diffuse+vec3(.029,.042,.085);
        light+=vec3(.045,.12,.16)*smoothstep(.36,.95,plane);
        light=mix(light,vec3(.91,.91,.89),eye*.85);
        vec3 halfway=normalize(keyN+v);
        float gloss=pow(max(0.,dot(n,halfway)),66.+31.*pores);
        float oil=bell(vec2(weave.x/.019,(weave.y-.096)/.036));
        gleam+=vec3(1.,.84,.69)*(1.-eye)*(.81+1.28*pores)*(
          gloss*(.049+.19*oil+.091*cheek+.12*lip)+wet*(.171+.111*gloss));
        gleam+=vec3(.039,.012,.007)*bell(vec2(nl*4.,weave.x*11.))*(1.-eye);
      }
      paint+=edgeLight*edgeLight*mix(vec3(.057,.172,.274),vec3(.25,.106,.048),step(plane,0.))*(hair?.054:.46);
    }
    if(kind<.5){
      float creases=weave.y*44.+4.*sin(weave.x*11.+weave.z*12.)+2.*sin(weave.y*17.);
      float fold=sin(creases)+.47*sin(2.5*creases);
      paint*=.58+.078*fold+.018*sin(weave.x*750.);
    }
    vec3 c=paint*light*(kind>1.5&&kind<2.5?.92:.84);
    c+=(.58*rim+pow(max(0.,dot(n,normalize(key+v))),32.))*spec;
    c+=signColor*rim*(.058+spec)*(.63+.37*abs(n.x))*(hair?.11:1.);
    if(kind>6.5&&kind<7.5){
      float shade=smoothstep(.571,.6,weave.y+.30*weave.z);
      c*=mix(vec3(.84,.88,.91),vec3(.44,.37,.40),shade);
      c*=.74+.26*smoothstep(.565,.58,weave.y);
      c*=1.+.083*grain;
      c+=vec3(.009,.021,.036)*rim;

    }
    if(kind>1.5&&kind<2.5){
      c*=1.-.28*smoothstep(.058,.086,abs(weave.x));
      c*=1.-.68*(1.-smoothstep(.055,.094,weave.z))*(1.-smoothstep(.018,.046,weave.y));
    }
    if(kind>2.5&&kind<3.5)c=paint*1.78;
    c+=gleam;
    gl_FragColor=vec4(mix(vec3(.016,.052,.066),c,exp(-.000057*fog*fog-.0031*fog)),coverage);
  }`

function tailor(index,job,face,umbrella){
  const p=[],idx=[],dye=[],bones=[],uv=[],fineHair=[],fringe=[]
  const staff=job>=0, female=[1,2,5,7].includes(face)
  const hero=[1,2,4,6].includes(job)
  const coat=staff?jackets[job]:coats[index%coats.length], tech=staff?[1,4,6].includes(job):index%3===0
  const long=!staff&&!tech&&index%2===1
  const cloth=job===2?0x325842:job===5?0xc39266:0x283446
  const trim=hero?(job===6?0x9a8861:0x8358b5):lights[index%lights.length], locks=job===1?0xd9d7db:hero?0x14141a:hair[face]
  const pants=index%3===0?0x293646:0x23232a
  const shoulder=female?.168:.196
  const rgb=new T.Color()
  let part=0
  function add(x,y,z,u=0,v=0){
    p.push(x,y,z);bones.push(part);uv.push(u,v)
    dye.push(rgb.r,rgb.g,rgb.b,mode)
  }
  let mode=0
  function paint(color,kind){
    rgb.setHex(color)
    mode=hero&&part===1&&kind===1&&(color===locks||color===0x292331||color===0x211f2a||color===0x201d28)?1.35:kind
  }
  function connect(base,n,rows){
    for(let j=1;j<rows;j++)for(let i=0;i<n;i++){
      const a=base+(j-1)*n+i,b=base+(j-1)*n+(i+1)%n
      idx.push(a,b,a+n,b,b+n,a+n)
    }
  }
  // Each garment is lofted through measured elliptical cross-sections.
  function loft(color,rows,n=10,kind=0){
    paint(color,kind)
    const base=p.length/3
    const gather=staff&&((part>=8&&part<=11&&kind===6)||color===pants||kind===5||color===coat&&kind===0)
    for(const [y,w,d,z=0,x=0] of rows)for(let i=0;i<n;i++){
      const a=tau*i/n
      // Oblique folds tighten at the knee and inside the elbow.
      let fold=0
      if(gather){
        const phase=part*2.32+sin(3*a+y*17)+1.4*cos(a)
        const depth=kind===5?.005:.0036
        fold=depth*(sin(phase+79*y)+.65*sin(6*a+part-21*y))*smoothstep(w,.024,.064)
      }
      add(x+(w+fold)*sin(a),y+.62*fold,z+(d+fold)*cos(a))
    }
    connect(base,n,rows.length)
  }
  function oval(color,x,y,z,w,h,d,n=8,kind=0){
    loft(color,[[-1,.02],[-.63,.78],[0,1],[.63,.78],[1,.02]].map(([v,r])=>[y+h*v,w*r,d*r,z,x]),n,kind)
  }
  function line(color,a,b,width,kind=0,n=5){
    paint(color,kind)
    const base=p.length/3, axis=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
    const u=new T.Vector3(0,0,1)
    if(Math.abs(axis.z)>.9)u.set(0,1,0)
    u.cross(axis).normalize()
    const v=u.clone().cross(axis)
    for(const point of [a,b])for(let i=0;i<n;i++){
      const x=width*cos(tau*i/n),z=width*sin(tau*i/n)
      add(point[0]+x*u.x+z*v.x,point[1]+x*u.y+z*v.y,point[2]+x*u.z+z*v.z)
    }
    connect(base,n,2)
  }
  function patch(color,a,b,c,d,kind=0){
    paint(color,kind)
    const i=p.length/3
    for(const pt of [a,b,c,d])add(...pt)
    idx.push(i,i+1,i+2,i,i+2,i+3)
  }

  // Torso pivot at the belt. A shaped waist and raised shoulders give the
  // coats different silhouettes even when seen against a bright shop window.
  const waist=staff?(female?.15:.167):(female?.138:.159)
  const body=[
    ...(staff?[
      [-.102,.161,.097],[-.104,.194,.139],[-.095,.197,.142],[-.071,.189,.14],[-.062,.199,.148],[-.033,.19,.138],
      [.005,.177,.127],[.058,.168,.126],[.079,.169,.125],[.126,waist,.119],
      [.154,waist+.009,.124],[.184,waist+.002,.118],[.207,waist+.009,.121],[.25,waist+.014,.123,.006]
    ]:[
      [long?-.36:-.098,.204,.145,-.013],[-.074,.189,.136],[.005,.177,.127],
      [.058,.168,.126],[.079,.174,.13],[.108,waist,.114],[.25,waist+.014,.119,.006]
    ]),
    [.376,shoulder,.128,.013],[.455,shoulder+.023,.113,.012],[.493,shoulder+.012,.109,.008],[.521,shoulder-.036,.098,.003],
    [.552,.075,.076],[.55,.01,.01]
  ]
  loft(coat,body,staff?32:16,hero?5:0)
  if(hero){
    const r=female?.045:.051
    loft(0xc27d64,[[.492,.092,.074],[.545,r+.01,.061],[.568,r+.006,.055,.003],[.581,r+.002,.051,.004],
      [.596,r+.001,.05,.006],[.616,r+.005,.054,.009],[.639,r+.01,.06,.01],[.662,r+.013,.06,.012]],36,7)
  }else loft(skin,[[.505,.066,.063],[.57,.055,.056],[.67,.055,.056]],staff?22:12,staff?7:0)
  // Sewn panels follow the chest but curl away at the free edge.
  // The final two columns turn under to give the edge real thickness.
  function flap(s,color,rows,kind=10){
    paint(color,kind)
    const base=p.length/3
    const offsets=[0,.07,.26,.52,.71,.87,.944,.97,1]
    for(const [y,x0,z0,x1,z1,lift=.009] of rows){
      for(const t of offsets){
        const u=t>.97?.907:t>.944?.97:t
        const under=t===1?.012:t>.944?.003:0
        add(s*(x0+u*(x1-x0)),y,z0+u*(z1-z0)+lift*sin(u*Math.PI)-under,t,t*t)
      }
    }
    for(let j=1;j<rows.length;j++)for(let i=1;i<offsets.length;i++){
      const k=base+j*offsets.length+i,a=k-offsets.length
      idx.push(a-1,a,k-1,a,k,k-1)
    }
  }
  const apron=[0,2,5].includes(job)
  if(staff){
    const knit=job===2?0x512934:job===0?0xb7a790:0x201c24
    loft(knit,[[.468,.113,.098],[.495,.113,.125],[.507,.106,.123],[.519,.101,.117],[.525,.101,.113],
      [.531,.093,.109],[.536,.089,.102],[.538,.091,.104],[.543,.09,.099],[.545,.087,.097],
      [.554,.082,.092],[.564,.079,.082],[.567,.075,.079],[.572,.073,.076],[.575,.071,.073],[.575,.061,.062],[.565,.05,.053]],36,8)
    if(job===6){
      // A collapsed hood folds behind the head, exposing its dark lining.
      loft(coat,[[.405,.136,.09,-.071],[.479,.164,.104,-.056],[.505,.171,.112,-.061],
        [.514,.168,.1,-.059],[.53,.166,.107,-.056],[.553,.16,.102,-.054],
        [.559,.151,.098,-.055],[.565,.148,.102,-.053],[.571,.141,.097,-.057],
        [.574,.133,.096,-.056],[.574,.127,.093,-.053]],38,6)
      loft(black,[[.544,.125,.092,-.055],[.561,.126,.093,-.056],[.568,.129,.09,-.055],
        [.572,.13,.091,-.056],[.576,.129,.096,-.053],[.574,.117,.082,-.053],[.552,.109,.081,-.056]],38,8)
    }
    for(const s of [-1,1]){
      if(job===6||job===1){
        const width=job===6?1:.80
        flap(s,coat,[
          [.298,.005,.144,.009,.149],[.34,.018,.149,.045*width,.16],
          [.39,.029,.152,.085*width,.167],[.435,.047,.147,.136*width,.152,.014],
          [.469,.057,.136,.174*width,.116,.021],[.505,.068,.11,.16*width,.087,.023],
          [.544,.075,.089,.143*width,.057,.016],[.562,.077,.072,.123*width,.039,.008],[.565,.082,.034,.114*width,.023,.007]
        ],9)
        if(job===6){
          oval(0x61462f,s*.139,.449,.149,.009,.009,.004,12,1)
          oval(silver,s*.139,.449,.153,.0055,.0055,.003,12,1)
        }
      }else if(job===4||job===3){
        const dye=job===4?9:10
        flap(s,coat,[[.124,.014,.128,.019,.131],[.23,.028,.133,.067,.136],[.366,.051,.15,.101,.14],
          [.418,.061,.137,.172,.102,.015],[.455,.067,.135,.124,.108],[.517,.081,.104,.089,.094]],dye)
        flap(s,coat,[[.452,.067,.138,.158,.11],[.502,.074,.128,.135,.097],[.541,.078,.096,.115,.069],
          [.566,.087,.057,.099,.047]],dye)
      }else{
        flap(s,coat,[[.443,.106,.139,.112,.138],[.496,.034,.127,.106,.122],
          [.552,.038,.104,.088,.086],[.568,.052,.078,.072,.067]],hero?9:10)
      }
    }
    if(job===1||job===6){
      const zip=job===6?.294:.3
      line(0x353238,[0,zip,.144],[.003,zip-.039,.143],.006,1)
      oval(silver,0,zip,.147,.006,.005,.003,10,1)
    }
    if(apron){
      loft(cloth,[[-.271,.196,.16,.014],[-.268,.229,.19,.016],[-.258,.228,.191,.016],[-.216,.224,.184,.015],
        [-.114,.219,.155,.007],[-.07,.21,.153,.006],[.104,.166,.13]],28)
      if(job!==2){
        flap(1,cloth,[[.058,-.154,.073,.154,.073,.08],[.179,-.134,.083,.134,.083,.069],
          [.32,-.11,.121,.11,.121,.043],[.39,-.106,.123,.106,.123,.042],[.402,-.103,.119,.103,.119,.046]])
        for(const s of [-1,1]){
          flap(s,0x704430,[[.38,.076,.146,.103,.129,.002],[.459,.081,.121,.108,.114,.003],
            [.517,.085,.095,.117,.09,.003],[.546,.095,.038,.124,.029,.002],[.531,.1,-.037,.127,-.036,.002]])
          oval(gold,s*.087,.386,.145,.007,.007,.005,10,1)
        }
        flap(1,0x835735,[[.32,-.05,.158,.05,.158],[.365,-.05,.158,.05,.158]])
        for(const s of [-1,1])oval(gold,s*.041,.343,.166,.003,.003,.002,8,1)
        for(const y of [.339,.347])line(0xbfa581,[-.022,y,.168],[.022,y,.168],.0017,1)
      }
      loft(0x5f3a29,[[.074,.177,.15],[.079,.184,.164],[.113,.179,.164],[.117,.168,.149]],32,1)
    }
    if(job===3){
      for(let k=0;k<4;k++)oval(gold,.012,.033+.057*k,.139,.006,.006,.004,9,1)
    }
  }else{
    loft(tech?black:coat,[[.48,.121,.122],[.517,.116,.123],[.565,.101,.104],[.564,.063,.063]],14)
    if(tech)loft(trim,[[.535,.112,.119],[.544,.111,.118]],14,3)
    line(black,[0,-.081,.146],[0,.396,.145],.008)
    for(const s of [-1,1]){
      patch(tech?black:coat,[s*.01,.235,.14],[s*.147,.442,.112],[s*.092,.532,.092],[s*.006,.417,.145])
      line(tech?trim:0xa59179,[s*.032,.235,.146],[s*.133,.442,.122],tech?.004:.002,tech?3:1)
      line(black,[s*.125,.133,.088],[s*.078,.04,.128],.01)
    }
    if(!tech)for(let k=0;k<4;k++)oval(gold,.015,.03+.065*k,.144,.006,.006,.004,5,1)
    if(tech){
      line(trim,[-.151,.352,.097],[-.074,.352,.142],.005,3)
      line(trim,[-.14,.406,-.108],[.14,.406,-.108],.006,3)
    }
  }
  if(job===6||!staff&&index%4===0){
    loft(0x202934,[[.035,.143,.009,-.17],[.05,.161,.084,-.17],[.403,.154,.094,-.17],[.474,.116,.073,-.16],[.488,.04,.02,-.16]],10,1)
    if(!hero)for(const s of [-1,1])line(black,[s*.142,.55,-.012],[s*.123,.215,.124],.021)
    line(trim,[-.105,.217,-.259],[.105,.217,-.259],.008,3)
  }

  // The photographic albedo is mapped only to the front of a sculpted head.
  // The nose, cheek planes, eye sockets, lips and jaw project in profile.
  part=1
  const section=[[.002,.027,.061,.039],[.016,.046,.083,.024],[.035,.06,.093,.016],
    [.048,.067,.096,.014],[.061,.073,.098,.012],[.073,.077,.099,.011],
    [.081,.08,.1,.01],[.095,.083,.103,.007],[.108,.085,.101,.005],
    [.119,.087,.098,.003],[.129,.088,.102,.003],[.139,.089,.108,.002],
    [.158,.088,.106,0],[.178,.085,.101,-.003],[.206,.073,.086,-.007],[.224,.035,.054,-.007]]
  if(staff){
    section[0]=[.008,.04,.064,.039]
    section[1]=[.019,.052,.073,.034]
    section.unshift([.002,.018,.036,.059],[.004,.029,.049,.051])
    const broad=job===4||job===0||job===3
    for(const row of section){
      const low=1-T.MathUtils.smoothstep(row[0],.013,.092)
      row[1]*=1+(broad?.11:-.022)*low
      row[0]+=(broad?.001:.002)*low
    }
    // Cubic sampling keeps specular highlights continuous across the jaw,
    // sockets and nose. Preserve the existing silhouette under the fringe.
    const rows=section.splice(0);
    for(let i=1;i<rows.length;i++){
      const a=rows[Math.max(i-2,0)],b=rows[i-1],c=rows[i],d=rows[Math.min(i+1,rows.length-1)]
      const steps=Math.ceil((c[0]-b[0])/(hero?.0028:.005))
      for(let j=0;j<steps;j++){
        const t=j/steps
        section.push(b.map((v,k)=>v+(c[k]-v)*t*t*(3-2*t)+.5*t*(1-t)*((c[k]-a[k])*(1-t)-(d[k]-v)*t)))
      }
    }
    section.push(rows.at(-1))
  }
  const n=hero?98:staff?62:24,base=p.length/3
  const gauss=(a,b)=>Math.exp(-(a*a+b*b))
  paint(skin,2)
  for(const [y,rx,rz,cz] of section)for(let i=0;i<=n;i++){
    const a=(i/n-.5)*Math.PI
    const x=rx*sin(a),ax=Math.abs(x)
    let z=cz+rz*cos(a)
    if(staff){
      const eyeY=job===4?.125:job===2||job===0?.121:.118
      const eye=(ax-.036)/.019
      const h=y-eyeY-.003*eye
      // Orbit, raised cornea, upper & lower lid folds and brow plane.
      z-=.007*gauss((ax-.034)/.027,h/.014)
      z+=.0077*gauss(eye/.81,h/.010)+.0025*gauss(eye,(h-.005)/.004)
      z+=.0016*gauss(eye,(h+.008)/.004)+.0041*gauss(eye,(h-.019)/.009)
      z+=.0077*gauss((ax-.043)/.028,(y-.094)/.017)
      z-=.0015*gauss((ax-.026+.26*(y-.051))/.006,(y-.056)/.012)
      z+=.011*gauss(x/.010,(y-.103)/.033)+.020*gauss(x/.013,(y-.081)/.014)
      z+=.003*gauss(x/.009,(y-.079)/.007)+.0042*gauss((ax-.012)/.007,(y-.074)/.006)
      z-=.0012*gauss((ax-.0085)/.005,(y-.071)/.003)
      z+=.0015*gauss((ax-.004)/.003,(y-.062)/.009)
      z+=.008*gauss(x/.023,(y-.052)/.009)+.006*gauss(x/.020,(y-.043)/.006)
      z-=.002*gauss(x/.022,(y-.048)/.002)+.0024*gauss(x/.020,(y-.034)/.004)
    }else{
      z+=.027*gauss(x/.015,(y-.08)/.016)+.014*gauss(x/.011,(y-.107)/.028)
      z+=.006*gauss(x/.026,(y-.05)/.009)-.005*gauss((ax-.032)/.018,(y-.117)/.012)
      z+=.006*gauss((ax-.044)/.025,(y-.097)/.016)
    }
    const jaw=staff?.027*(1-T.MathUtils.smoothstep(y,.003,.08))*(1-cos(a))**1.25:0
    add(x,y+jaw,z,.5+x*4.42,clamp(.985-(y+jaw)*4.79,.022,.978))
  }
  for(let j=1;j<section.length;j++)for(let i=0;i<n;i++){
    const a=base+(j-1)*(n+1)+i,b=a+n+1
    idx.push(a,a+1,b,a+1,b+1,b)
  }
  // Return the chin to the throat using its own edge loop. The underside
  // shares jaw displacement so opening the mouth cannot reveal a seam.
  if(staff){
    for(let k=1;k<=4;k++)for(let i=0;i<=n;i++){
      const at=base+i,previous=k===1?at:at+(section.length+k-2)*(n+1)
      const j=p.length/3,t=k/4,side=Math.abs(i*2/n-1)
      const y=p[3*at+1]+.024*t
      add(p[3*at]*(1+.67*t),y,p[3*at+2]*(1-.71*t),uv[at*2],.97-.04*side)
      if(i)idx.push(j-1,j,previous-1,j,previous,previous-1)
    }
    loft(0x60362e,[[.029,.036,.038,-.009],[.064,.058,.054,-.019],[.11,.078,.073,-.024],[.183,.071,.069,-.03],[.216,.042,.041,-.017]],26)
  }else oval(skin,0,.107,-.029,.084,.113,.073,14)
  for(const s of [-1,1]){
    if(staff){
      // Hollow concha, inner ridge, curled rim and tapered lobe.
      const ear=p.length/3
      const rings=[[.01,.002,0x5e312d],[.26,.003,0x77372e],[.49,.009,0xb76550],[.67,.006,0x8a493c],[.81,.01,0xc0705a],[.99,.006,0xb16654],[1,.001,0x994f44],[.72,-.012,0x70382e]]
      for(const [r,d,c] of rings){
        paint(c,0)
        for(let i=0;i<22;i++){
          const a=i*tau/22,h=r*cos(a),w=r*sin(a)*(.015+.003*h)
          add(s*(.079+.004*h+.61*w+.81*d),.099+.032*h,.007-.004*h-.79*w+.58*d)
        }
      }
      connect(ear,22,rings.length)
    }else oval(skin,s*.085,.095,.001,.014,.033,.019,8)
  }
  // Swept hairline with a longer nape, side locks, tied hair and bangs.
  const bob=face===7, longHair=face===2||face===1
  if(!staff){
    const cap=p.length/3
    const count=20
    paint(locks,1)
    for(let j=0;j<6;j++)for(let i=0;i<count;i++){
      const a=tau*i/count, f=cos(a), side=sin(a), l=j/5
      const fringe=.185+.01*sin(4*a+index)+.005*sin(11*a)
      const edge=(bob?-.036:longHair?-.176:.048)+.012*sin(a*7.)+.007*sin(11*a)
      const hem=edge+(fringe-edge)*T.MathUtils.smoothstep(f,.39,.86)
      const y=j===0?hem:j===1?.165+.041*f:j===2?.207+.016*f:j===3?.229:j===4?.243:.246
      const w=[1,1.04,.91,.65,.33,.004][j]+.014*sin(a*8)*(1-l)
      const short=face===0||face===3
      add(side*(short?.091:.098+(female?.009:0))*w,short?y*.966:y,f*(short?.108:.118)*w-.008)
    }
    connect(cap,count,6)
  }else{
    // Continuous hair shell, with separate ribbons laid along the parting.
    // All curve guides are in head space. The same phase survives LOD changes.
    const male=job===4, courier=job===6, florist=job===2
    const lightHair=job===1, cropped=job===3||job===0
    const glint=lightHair?0xe8ded3:0x322b30
    const shade=lightHair?0x8c8383:0x0e0b11
    let seed=357+job
    function rand(){seed=seed*16807%2147483647;return seed/2147483647}
    function ribbon(points,width,tone,angle=0,steps=9){
      const x=cos(angle),z=-sin(angle)
      const split=width<.00165?0:Math.ceil(steps*.72)
      const h=rand()
      paint(tone,(tone===glint?1.29:tone===shade?1.211:lightHair?1.27:1.232)+h*.009)
      for(let j=0;j<=steps;j++){
        const a=j/steps, b=1-a, w=width*(.32+.68*sin(Math.PI*a))*(1-a*a)
        const m=b*b*b,k=3*a*b*b,l=3*a*a*b,q=a*a*a
        const at=i=>points[0][i]*m+points[1][i]*k+points[2][i]*l+points[3][i]*q
        const cx=at(0),cy=at(1),cz=at(2)
        const slope=i=>b*b*(points[1][i]-points[0][i])+
          2*a*b*(points[2][i]-points[1][i])+a*a*(points[3][i]-points[2][i])
        const dx=slope(0),dy=slope(1),dz=slope(2)
        // Hair ribbons store their tangent in the three unused dye channels.
        rgb.setRGB(dx,dy,dz)
        const tilt=dx*x+dz*z,length=Math.hypot(dy,tilt)||1
        // Widen only the transparent pass. The last opaque row is also
        // its first row, so the core and the feathered end meet exactly.
        const row=feather=>{
          const i=p.length/3
          for(const sign of [-1,1]){
            const radius=sign*(feather?w+.00081:w)/length
            add(cx-radius*dy*x,cy+radius*tilt,cz-radius*dy*z,feather?sign:h+sign*w,feather?-w*1000-.0001:a)
          }
          const triangles=feather?fringe:width<.003?fineHair:idx
          if(j>(feather?split:0))triangles.push(i-2,i-1,i,i-1,i+1,i)
        }
        if(split&&j<=split)row(false)
        if(j>=split)row(true)
      }
    }
    const crown=(a,t,puff=0)=>{
      const f=cos(a),side=sin(a),front=T.MathUtils.smoothstep(f,.58,.89)
      const line=.181+.004*Math.abs(sin(a*3.2))+.001*sin(a*7)-.007*side*side
      const edge=(courier?.038:cropped?.092:.057)+.026*side*side+.009*sin(5*a+1)+.005*sin(a*18)
      const base=edge+(line-edge)*front
      const start=Math.asin(clamp((base-.122)/.131,-.97,.96))
      const theta=start+(Math.PI/2-start)*t
      const r=cos(theta), lift=sin(theta)
      const wave=1+.017*sin(19*a+2*t)+.01*sin(34*a+t*.7)+.012*sin(7*a-1.9*t)
      const volume=r*wave*(cropped?.888:1)*(.998+front*(.052-.184*(1-T.MathUtils.smoothstep(t,.0,.22))))
      const sweep=(cropped?.0:courier?-.014:male?.003:-.004)*sin(t*1.93)
      return [sweep+side*(.11*volume+puff),.122+((courier?.142:.131)+puff)*lift,-.002-.036*t+f*(.122*volume+puff)]
    }
    const count=cropped?64:100, root=p.length/3, rows=cropped?10:14
    paint(locks,1.4)
    for(let j=0;j<=rows;j++)for(let i=0;i<count;i++){
      const a=i*tau/count,t=j/rows
      add(...crown(a,t),.12*a+t*.016*sin(a*4),t)
    }
    connect(root,count,rows+1)
    const tufts=cropped?80:133
    for(let i=0;i<tufts;i++){
      const a=tau*(i+rand()*.72)/tufts, drift=(rand()-.6)*.91
      const tip=crown(a-.038,-.007-rand()*.039,-.004), f=cos(a)
      const w=rand()*.0012+.00076
      const points=[crown(a+drift,.88,-.006),crown(a+drift,.61,.007),crown(a+drift*.22,.23,.016),tip]
      if(f<.36&&courier){
        tip[1]-=rand()*.037
        tip[2]-=.009
      }
      if(f<.72||cropped||florist)ribbon(points,w,rand()<.46?shade:glint,a,8)
      if(f>.69&&job===3){
        for(let j=0;j<3;j++){
          const b=a+rand()*.057
          ribbon([crown(b,.39),crown(b-.04,.18,.004),crown(b,.05,.006),
            crown(b+.062*sin(b*7),-.008-.026*rand(),-.002)],.00047+rand()*.00081,j===0?shade:locks,b,5)
        }
      }
    }
    // Split clumps around a fixed part. The front guides bow out from the
    // roots, then end along the temple. The thinnest strands use the close LOD.
    function lock(points,w,n,angle){
      ribbon(points,w,locks,angle,15)
      for(let j=0;j<n;j++){
        const q=(rand()-.5)*w*2.6, loose=j<2, l=loose?.007:.002
        const guide=points.map(([x,y,z],k)=>[
          x+q*cos(angle)+(rand()-.5)*l*k,y+q*.28+(rand()-.5)*l*k,
          z-q*sin(angle)+l*(k===1||k===2?1:.32)])
        ribbon(guide,loose?.00044:.00071+rand()*.00061,j%3?locks:glint,angle,13)
      }
    }
    if(!florist&&!cropped){
      const partX=courier?.022:male?-.008:-.004
      for(const s of [-1,1]){
        const large=s*partX<0
        // The inner layer lies almost flat against the skull. Release
        // the outer curls at the brow and sweep them past the cheekbone.
        for(let k=0;k<5;k++){
          const f=k/4, dx=partX-s*.0014+s*.001*rand(), x=s*.067
          lock([[dx,.179+f*.027,.084],[dx+s*.014,.203+.019*f,.133],
            [x,.212-.041*f,.104],[x,.123+.013*f,.083]],.008-f*.005,4,s*.23)
        }
        if(large){
          // A few loose, damp wisps cling together in front of the temple.
          for(let j=0;j<9;j++){
            const u=j/8, x=s*(.051+.008*u)
            const fall=.027
            ribbon([[partX+s*.008,.197,.082],[partX+s*.01,.199-fall*u,.137],
              [x+s*(.021-.021*u),.157+.024*u,.106],
              [x-s*(.012-.013*u),.078+.027*rand(),.098]],j===4?.00083:.00026+.00024*rand(),j%4?locks:glint,s*.32,16)
          }
        }
        for(let i=0;i<8;i++){
          const t=i/7,x=s*(.059+.032*t)
          const low=large?(courier?.027:.057):.073
          lock([[partX+s*.003+s*.003*t,.18+.065*t,.071-.034*t],
            [partX*.94+s*(.019+.014*t),.219+.058*t,.137-.058*t],
            [x+s*(large?.016:.023),.208-.036*t,.117-.04*t],
            [x+s*(.005+.009*sin(i)),low+.062*rand(),.089-.053*t]],
            .006+.003*rand(),6,s*(.24+.6*t))
        }
        // Curves emerge from a narrow part and fan over the side of
        // the crown. Split their tips around the nape and ear.
        for(let i=0;i<13;i++){
          const f=i/12, h=.034*rand(), drape=(courier?.002:male?.072:.037)+h+.013*sin(i*1.7)
          const x=s*(.068+.027*f), end=s*(.08+.011*sin(i*2.1)+.013*f)
          const z=.067-.133*f
          lock([[partX*.8,.227+f*.032,.055-.091*f],
            [x+s*.029,.287-.029*f,z+.035],
            [s*(.128-.019*f),.108,z+.05],
            [end,drape+.025*(1.-f),z-.017]],.007+rand()*.004,3,s*(.53+1.39*f))
        }
        // Fine hairs grow along the temples below the part.
        for(let i=0;i<16;i++){
          const t=rand(),x=partX+s*t*.049
          const z=.101-.42*x*x/.079
          ribbon([[x,.186-.012*t,z-.017],[x+s*.006,.18-.013*t,z+.008],
            [x+s*.019,.178-.022*t,z+.011],[x+s*.025,.174-.018*t+.011*rand(),z+.003]],
            .00013+.00029*rand(),shade,s*.24,8)
        }
        // Soft tendrils in front of the ears. Keep the iris clear.
        const depth=lightHair?.015:.0
        for(let i=0;i<3;i++){
          const t=i/3,x=s*(.061+t*.014)
          lock([[s*.019,.23,.062],[s*.097,.218,.086],[x-s*.019,.124,.102],
            [x+s*.022*cos(i),.043+rand()*.052-depth,.094-.015*t]],
            .00094+rand()*.00065,3,s*.27)
        }
      }
    }
    if(florist){
      for(let j=-15;j<=15;j++){
        const x=.00425*j,z=.112-.54*x*x/.096
        lock([[x*.22,.248,.024],[x*.82,.239,z+.031],[x+.006,.171,z+.017],
          [x+.003*sin(31*x),.13+.006*sin(j*4)+.004*cos(j),z]],.004+rand()*.004,3,x*8)
      }
    }
    if(job===3){
      for(let j=0;j<22;j++){
        const t=j/22, x=t*.087
        lock([[.053,.178+.026*t,.047],[.069-x,.215+.031*t,.133-.068*t],
          [-.111,.217,.077-.05*t],[-.073,.137+.021*t,.021]],.0038,2,-.58)
      }
    }
    for(const s of [-1,1]){
      if(cropped){
        for(let j=0;j<14;j++){
          const u=j/14
          ribbon([[s*.06,.199,.023],[s*.098,.181,.079-.061*u],
            [s*.086,.123,.032],[s*.078,.084+.028*rand(),.036-.013*u]],.002,j%2?locks:glint,s*.86)
        }
        continue
      }
      for(let i=0;i<31;i++){
        const u=i/31, thick=i%6===0, x=s*(.064+.033*u), z=.078-.054*u
        const long=lightHair||(courier&&s<0)
        const tip=(long?.035:male?.066:.058)+rand()*.073
        const sweep=long?.02:.009
        const mid=s*(.065+.02*u-.014*rand())
        ribbon([[s*(courier?.005:.026),.233,.048],[mid,.217+rand()*.03,z+.04],
          [x-s*sweep,.132,z+.026],[x+.009*s*sin(i),tip,z-.008+rand()*.028]],
          thick?.0053:.00095+rand()*.00087,i%4===0?glint:i%3===0?shade:locks,s*.6)
      }
      for(let i=0;i<17;i++){
        const a=s*(1.32+i*.081), tip=crown(a,.018,.002)
        const t=.027*rand()
        tip[0]+=s*(courier?.018*sin(i*.84):.008)
        tip[1]-=t+(courier?.026:.006)
        tip[2]-=.017
        ribbon([crown(a+s*.37,.87),crown(a+s*.24,.59,.029),
          crown(a-s*.24,.19,.019),tip],.005+.005*rand(),i%2?locks:shade,a,13)
        if(courier||lightHair){
          const drift=rand()*.36
          tip[1]-=.024*rand()
          tip[0]+=s*rand()*.023
          ribbon([crown(a,.76),crown(a+s*drift,.53,.042),
            crown(a-s*drift,.07,.019),tip],.00061,glint,a,13)
        }
      }
    }
    // The style-specific silhouette follows the skull, then tapers into loose
    // locks. Bound braids are three interlaced strands with different sheen.
    function braid(s,j,length,radius){
      const florist=job===2, rows=florist?42:19
      for(let strand=0;strand<3;strand++){
        const rope=[]
        for(let i=rows;i>=0;i--){
          const f=i/rows, k=tau*(strand/3+f*(florist?4.6:3.1))
          const x=s*(florist?.072+.016*T.MathUtils.smoothstep(f,0,.12)+.028*f+.014*sin(3.7*f):.071+.024*T.MathUtils.smoothstep(f,0,.23)+.012*f+.005*sin(5*f+j))
          const z=florist?.004+.156*T.MathUtils.smoothstep(f,.015,.48):-.047+j*.025+.065*f
          const r=radius*(1.-.34*f)*(1-.93*T.MathUtils.smoothstep(f,.9,1))
          rope.push([.083-length*f+(florist?.048:.068)*(1-f),.71*r,.68*r,z+.55*r*cos(k),x+r*.67*sin(k)])
        }
        loft(strand===0?0x292331:locks,rope,5,1)
      }
    }
    if(job===4){
      oval(locks,.005,.251,-.061,.064,.058,.071,28,1)
      for(let i=0;i<41;i++){
        const a=tau*i/41
        const arc=(t,r)=>[.005+sin(a+t)*r,.255+t*.103,-.061+cos(a+t)*r]
        ribbon([arc(-.36,.047),arc(-.26,.088),arc(.54,.082),arc(.47,.002)],.002+rand()*.005,i%4?locks:glint,a)
      }
      for(const s of [-1,1])for(let j=0;j<3;j++)braid(s,j,.184+.032*sin(j*7+s),.0046)
    }
    if(job===2)for(const s of [-1,1])braid(s,0,.413,.02)
    if(job===1)oval(locks,0,.102,-.111,.069,.059,.065,14,1)
    for(const s of [-1,1]){
      if(job===6||job===1){
        const hoop=a=>[s*(.09+.007*cos(a)),.052+.017*sin(a),.014+.012*cos(a)]
        for(let i=0;i<14;i++)line(0xe9f7ff,hoop(tau*i/14),hoop(tau*(i+1)/14),.0016,1,4)
      }
    }
  }
  if(!staff&&(female||face===4))for(const s of [-1,1])for(let i=0;i<4;i++){
    const length=longHair?.28:bob?.185:face===4?.092:.134
    const end=.208-length+.014*sin(i*2.3+s)
    const angle=.032+i*.012
    loft(locks,[[end,.002,.002,.058-i*.006,s*(.087+.004*sin(i))],
      [.152-length*.31,.012,.013,.062-i*.008,s*(.08+i*.003)],
      [.174,.017,.016,.08-i*.007,s*(.069+i*.004)],
      [.199,.022,.013,.082-i*.004,s*angle],[.219,.015,.008,.064-i*.005,s*angle]],6,1)
  }
  if(face===5||face===2&&!hero)oval(locks,0,.19,-.095,.074,.079,.078,staff?24:12,staff?1.36:1)
  if(face===0){
    loft(0x16243a,[[.14,.1,.122,-.005],[.188,.104,.124,-.005],[.223,.089,.106,-.005],[.244,.06,.074],[.254,.005,.006]],18)
    oval(0x142036,.057,.16,-.102,.035,.027,.038)
    line(0x142036,[.058,.15,-.1],[.052,.017,-.12],.019)
  }
  if(face===1){
    for(const s of [-1,1]){
      oval(black,s*.11,.105,0,.031,.061,.052,12,1)
      oval(job===1?0x433c57:0xb292ec,s*.139,.105,0,.006,.04,.036,12,job===1?1:3)
      const band=a=>[s*.112*cos(a),.124+.136*sin(a),0]
      for(let j=0;j<12;j++)line(black,band(j*tau/48),band((j+1)*tau/48),.011,1,7)
    }
  }
  if(face===3){
    for(const s of [-1,1]){
      const rim=a=>[s*.036+.03*cos(a),.116+.024*sin(a),.114-s*.009*cos(a)]
      for(let i=0;i<16;i++)line(0x524339,rim(i*tau/16),rim((i+1)*tau/16),.0019,1,4)
      line(black,[s*.066,.117,.104],[s*.088,.116,.002],.0022)
    }
    line(0x76664f,[-.009,.12,.123],[.009,.12,.123],.002)
  }

  for(const s of [-1,1]){
    part=s<0?2:5
    loft(pants,[[-.481,.042,.061],[-.445,.058,.066,.004],[-.39,.064,.073],[-.31,.071,.082],
      [-.125,.087,.097],[-.03,.094,.108],[.042,.074,.085]],8)
    part++
    loft(pants,[[-.437,.059,.059],[-.399,.053,.058],[-.374,.061,.057],
      [-.342,.047,.054],[-.249,.055,.061,-.005],[-.194,.064,.075,-.016],[-.128,.064,.074,-.013],
      [-.032,.062,.071],[.024,.057,.063]],8)
    part++
    loft(black,[[-.074,.066,.148,.059],[-.041,.067,.148,.059],[-.012,.063,.135,.047],
      [.024,.067,.099,.012],[.067,.063,.074,-.005],[.077,.052,.067,0]],10,1)
    loft(tech?0x7c98a1:0x10141b,[[-.081,.065,.146,.062],[-.065,.069,.15,.062]],10)
    line(tech?trim:0x6c635d,[-.045,.015,.106],[.045,.015,.106],.006,tech?3:1)
    part=s<0?8:10
    if(staff){
      loft(coat,[[-.36,.016,.015],[-.345,.051,.057],[-.31,.073,.072],[-.286,.074,.076],[-.272,.068,.069],
        [-.258,.076,.079],[-.227,.066,.071],[-.21,.074,.077],[-.176,.069,.073],[-.107,.076,.081],
        [-.046,.079,.086],[.002,.075,.081],[.033,.066,.072,-.003,-s*.005],[.059,.05,.055,-.005,-s*.018],
        [.078,.027,.034,-.006,-s*.028],[.086,.002,.003,-.008,-s*.035]],20,hero?6:0)
      part++
      loft(coat,[[-.239,.042,.044],[-.22,.058,.061],[-.203,.059,.061],[-.19,.052,.055],
        [-.173,.061,.062],[-.143,.052,.055],[-.115,.062,.066],[-.097,.059,.064],[-.058,.067,.071],
        [-.029,.07,.076],[.015,.066,.073],[.047,.042,.046],[.056,.003,.003]],20,hero?6:0)
      loft(tech?black:coat,[[-.255,.022,.03],[-.261,.032,.04],[-.263,.045,.05],[-.259,.049,.053],[-.231,.052,.054],
        [-.227,.055,.058],[-.222,.054,.059],[-.219,.047,.049]],18,8)
    }else{
      loft(coat,[[-.333,.059,.065],[-.285,.068,.072],[-.252,.074,.079],
        [-.215,.069,.073],[-.15,.073,.078],[-.054,.079,.085],[.007,.076,.081],[.042,.067,.073],[.066,.044,.054,-.004,-s*.012],[.078,.016,.025,-.005,-s*.019],[.08,.003,.004,-.005,-s*.026]],10)
      if(tech)for(const h of [-.119,-.096])loft(trim,[[h,.083,.087],[h+.009,.083,.087]],10,3)
      part++
      loft(coat,[[-.251,.045,.044],[-.224,.051,.056],[-.19,.051,.055],
        [-.161,.055,.061],[-.143,.053,.057],[-.08,.065,.071],[-.029,.067,.073],[.024,.058,.065]],9)
      loft(tech?black:coat,[[-.259,.022,.022],[-.259,.046,.046],[-.216,.052,.051]],10,1)
    }
    const glove=job===6?black:skin
    const grip=umbrella&&s===1
    if(staff){
      // Wrist and knuckles turn independently. Thumb rests against the
      // handle, with the other fingers wrapping around its opposite side.
      part=s<0?13:15
      loft(glove,[[-.077,.009,.026],[-.067,.018,.039],[-.046,.022,.041],[-.024,.021,.034],[.006,.02,.03]],12)
      const thumb=[-.022*s,-.046,.046]
      line(glove,[0,-.02,.019],thumb,.013,0,8)
      oval(glove,...thumb,.013,.014,.013)
      line(glove,thumb,[-.042*s,-.064,grip?.021:.051],.011,0,8)
      oval(glove,-.042*s,-.064,grip?.021:.051,.011,.012,.011)
      if(!grip)loft(job===6?0x8c7652:0x553831,[[-.022,.023,.036],[-.016,.023,.035]],14,1)
      part++
      for(let a=0;a<4;a++){
        const z=.029-a*.019, l=[.073,.081,.074,.059][a], spread=grip?0:(1.5-a)*.003
        const curl=grip?.06:.013+.006*a
        loft(glove,[[-l,.002,.003,z+spread,-s*curl],[-l+.006,.007,.007,z+spread,-s*curl],
          [-l*.69,.008,.008,z+spread*.8,-s*curl*.39],[-l*.5,.009,.009,z+spread*.5,-s*curl*.12],
          [-.011,.009,.009,z,0],[.009,.009,.009,z,0]],8)
        if(job!==6)oval(0xe5a085,s*(.006-curl*.88),-l+.011,z+spread,.002,.007,.005,6,1)
      }
    }else{
      oval(glove,0,-.293,0,.031,.066,.042)
      oval(glove,-s*.023,-.299,.032,.016,.037,.017,6)
      if(grip)oval(glove,0,-.337,.014,.036,.035,.042)
      else for(let a=0;a<4;a++){
        const z=.025-a*.016
        const tip=[-s*.012,-.37+.007*Math.abs(a-1),z-.004]
        line(glove,[0,-.319,z],tip,.0085,0,5)
      }
    }
  }

  if(umbrella){
    part=12
    const canopy=job===6?0xf35022:[0xb52b21,0x227773,0x942e54,0x3d4c7e,0xc89760,0x233646][index%6]
    line(silver,[0,-.053,0],[0,.942,0],.009,1)
    line(black,[0,-.17,0],[0,.064,0],.018,1)
    const base=p.length/3
    paint(canopy,4)
    const radii=[.001,.16,.34,.509,.61,.617]
    for(let j=0;j<6;j++)for(let i=0;i<=48;i++){
      const a=tau*i/48, r=radii[j], dip=sin(i*Math.PI/4)**2
      const h=.89-r*r*.81-.026*dip*r-(j===5?.02:0)
      add(sin(a)*r-.23*r*r,h,cos(a)*r-.27*r*r,i/48,r/.617)
    }
    for(let j=1;j<6;j++)for(let i=0;i<48;i++){
      const a=base+(j-1)*49+i
      idx.push(a,a+49,a+1,a+1,a+49,a+50)
    }
    for(let i=0;i<12;i++){
      const x=sin(i*tau/12),z=cos(i*tau/12)
      line(black,[0,.615,0],[x*.34-.027,.789,z*.34-.033],.004,1,4)
      line(black,[x*.34-.027,.789,z*.34-.033],[x*.61-.086,.57,z*.61-.103],.004,1,4)
    }
    oval(black,0,.921,0,.023,.029,.023)
  }
  const g=new T.BufferGeometry()
  for(const [k,arr,n] of [['position',p,3],['uv',uv,2],['dye',dye,4],['part',bones,1]])g.setAttribute(k,new T.Float32BufferAttribute(arr,n))
  g.userData.silhouette=idx.length
  if(staff)g.userData.fringe=fringe
  g.setIndex(idx.concat(fineHair));g.computeVertexNormals()
  g.boundingSphere=new T.Sphere(new T.Vector3(0,1.06,0),1.49)
  return g
}

// Use the recorded time marks where available. Pause on punctuation,
// anticipate closed consonants and vary the aperture across a syllable.
function cueLine(person){
  const text=person.spokenText||'啊'.repeat(person.lineLength||14)
  let end=0
  const beats=[],marks=person.voice?.marks
  for(const ch of text){
    const pause=/[，。？！、：…；,.?!;:\s]/.test(ch)
    const duration=pause?(/[。？！…?!]/.test(ch)?.36:.21):.13+ch.codePointAt(0)%6*.013
    const open=pause?0:/[啊那大来好爱他她它哈吗呀]/.test(ch)?1:.57+ch.codePointAt(0)%9*.045
    const start=marks?marks[beats.length]/1000:end
    end=marks?marks[beats.length+1]/1000:end+duration
    beats.push({start,end,open,closed:/[不把别没们明吗朋友买卖怕爸妈bpm]/i.test(ch)})
  }
  return {beats,end,index:0,question:/[?？]/.test(text)}
}

const rotation=new T.Euler(), anchor=new T.Vector3()
const {damp,smoothstep}=T.MathUtils
function animate(actor,time,dt,eye,talking){
  const {mesh,joints,person,umbrella,phase,scale}=actor
  const walking=!person, talk=person&&talking===person
  const d=eye.distanceTo(mesh.position)
  mesh.visible=d<76&&d>.15&&!(walking&&talking?.study&&d<2.55)
  if(!mesh.visible&&actor.posed)return
  actor.posed=true
  if(person){
    // At street scale keep the silhouette and omit only subpixel flyaways.
    if(talking===person||d<3.4)actor.detail=true
    else if(d>4.2)actor.detail=false
    const geo=mesh.geometry
    geo.setDrawRange(0,actor.detail?geo.index.count:geo.userData.silhouette)
    actor.fringe.visible=!!actor.detail
  }
  const u=mesh.material.uniforms
  const dist=Math.hypot(eye.x-mesh.position.x,eye.z-mesh.position.z)
  const phaseShift=time*1.7+phase, sway=sin(phaseShift)
  const faceTo=Math.atan2(eye.x-mesh.position.x,eye.z-mesh.position.z)-mesh.rotation.y
  const direction=Math.atan2(sin(faceTo),cos(faceTo))
  const near=person?1-smoothstep(dist,1.9,5.2):
    .44*(1-smoothstep(dist,1.7,3.4))*(1-smoothstep(Math.abs(direction),.7,1.86))
  const look=clamp(direction,-1.04,1.04)*near*(person?.study ? .17 : 1)
  actor.look=damp(actor.look,look,6,dt)
  actor.chat=damp(actor.chat,talk?1:0,7,dt)
  const chat=actor.chat
  if(talk&&(!actor.cue||person.lineId!==actor.lineId)){
    actor.lineId=person.lineId
    actor.cue=cueLine(person)
    actor.line=0
  }else if(!talk)actor.cue=null
  const cue=actor.cue
  const voice=talk&&person.voice
  if(voice?.index!==undefined){
    voice.offset=cue.beats[voice.index]?.start??voice.offset
    delete voice.index
  }
  let at=voice?.now?.()??(actor.line+dt)
  if(voice?.now&&!voice.marks&&at>=cue.end)at=Math.max(0,cue.end-.47)+((at-cue.end)%.46)
  const line=actor.line=talk?(person.listening||voice?.done||voice?.waiting?cue.end:at):0
  let speech=0
  if(talk&&line<cue.end){
    if(cue.beats[cue.index].start>line)cue.index=0
    while(cue.beats[cue.index].end<=line)cue.index++
    const b=cue.beats[cue.index], f=(line-b.start)/(b.end-b.start)
    const blend=b.closed?0:.18
    speech=f<0?0:b.open*(blend+(1-blend)*sin(Math.PI*clamp((f-.05)*1.09,0,1)))
  }
  if(voice?.level&&line<cue.end){
    const power=voice.level(line)
    speech=Math.min(1,speech*(.23+.64*power)+.22*power)
  }
  u.speech.value=speech*chat
  const speaking=talk?1-smoothstep(line,cue.end-.16,cue.end):0
  actor.listen=damp(actor.listen,talk&&!speaking?1:0,4,dt)
  const listen=actor.listen
  if(person){
    // Asymmetric zygomatic lift, a quick questioning brow, rounded vowels.
    const face=u.expression.value
    const cheerful=talk&&/[谢笑喜好棒爱幸哈嘿！]/.test(person.spokenText)
    const sad=talk&&/悲|哀|痛|难过|歉|苦|怕|失去/.test(person.spokenText)
    const smile=talk?(cheerful?.84:sad?-.19:.37)+.10*sway:.13*near
    face.x=damp(face.x,smile*(1-.43*speech),4.4,dt)
    face.y=damp(face.y,.44*listen+.18*sway+speaking*(cue?.question?.74:.26)*(.83+.52*sin(line*5.4)),8,dt)
    face.z=damp(face.z,speech*(.42+.41*cos(line*9.18)),19,dt)
  }
  const blinkTime=(time+phase)%(3.44+.57*sin(phase))
  const blink=clamp(Math.min((blinkTime-.96)/.059,(1.146-blinkTime)/.098),0,1)
  u.blink.value=blink*blink*(3-2*blink)
  // Eyes find a new target before the head follows. Short, held fixations
  // alternate between the listener's eyes, with a glance down when thinking.
  const fix=Math.floor((time+phase)*1.89)
  const aside=fix%7===0&&talk
  const yaw=actor.look+.049*sin(phaseShift*.62)+listen*.034*sway
  u.glance.value=clamp(direction-yaw,-1,1)
  const pitch=near*clamp((1.664*scale-eye.y)/Math.max(.4,dist),-.28,.28)
  const nod=chat*speaking*(.085*sin(line*6.7)*Math.exp(-line*1.6)+.018*sin(line*4.9))
  const tilt=(talk&&cue.question?.125:.053)*chat+.055*listen
  const gaze=u.gaze.value
  gaze.set(damp(gaze.x,clamp(.032*(look-yaw)+(aside?.007:.0024)*sin(fix*4.79),-.01,.01),39,dt),
    damp(gaze.y,clamp(-.029*nod+(aside?.004:.001)*cos(fix*2.94),-.005,.005),32,dt))
  u.flutter.value=.52*sin(phaseShift*1.7)+.31*sin(phaseShift*2.8)+.36*(look-actor.look)

  function pose(i,x,y,z,rx=0,ry=0,rz=0,order='YXZ'){
    joints[i].makeRotationFromEuler(rotation.set(rx,ry,rz,order)).setPosition(x,y,z)
  }
  const cycle=actor.cycle, stride=cos(tau*cycle)
  const bob=walking?-.024*cos(tau*(cycle-.0375)*2):.002*sway
  const hip=(walking?.938:.964)+bob
  const point=actor.left-actor.right
  const twist=walking?.085*stride:.031*sway+.34*actor.look+.096*point
  actor.trailing=damp(actor.trailing??twist,twist,5.2,dt)
  u.drape.value.set(clamp(.14*(actor.trailing-twist),-.023,.023)+.005*u.flutter.value,.004*sway+.006*Math.abs(point))
  const side=walking?.021*sin(tau*cycle):.014*sin(phaseShift*.56)
  const back=walking?.061:.014+.019*chat+.05*listen+.009*sway
  const roll=walking?.023*sin(tau*cycle):-.018*sway-.028*point
  pose(0,side,hip,0,back,twist,roll)
  anchor.set(0,.585,.027).applyMatrix4(joints[0])
  pose(1,anchor.x,anchor.y,anchor.z,pitch+.012*sway+nod+.026*listen,
    yaw+twist*.13,tilt*(.53*sway+.47*sin(phase+.51)))
  // Alternate hand beats by speaker and phrase. Settle into a listening pose
  // between answers instead of cycling the entire time the dialog is open.
  const lead=umbrella||sin(phase+(actor.lineId||0))>0?-1:1
  const beat=sin(Math.PI*clamp((line-.11)/1.37,0,1))**2
  const follow=sin(Math.PI*clamp((line-1.85)/1.14,0,1))**2
  const reach=speaking*chat*(.74*beat+.42*follow+.24*(.5+.5*sin(3.6*line)))
  for(const s of [-1,1]){
    const leg=s<0?2:5, arm=s<0?8:10
    const foot=(cycle+(s<0?.5:0))%1
    const swing=clamp((foot-.575)/.425,0,1)
    // Keep the stance foot still as the pelvis shifts over it. Roll the toe
    // off the pavement and land heel first without burying either sole.
    const lift=sin(Math.PI*swing)
    const angle=.39*lift*cos(Math.PI*swing)
    const z=walking?.306*(swing>0?-cos(Math.PI*swing):1-2*foot/.575):.06*s
    const y=.081+.064*lift+Math.max(.209*sin(angle),-.09*sin(angle))
    const x=s*.092+side, height=Math.hypot(hip-y,side)
    const lean=-Math.atan2(z,height), leanX=-Math.atan2(side,hip-y)
    const bend=Math.acos(Math.min(1,Math.hypot(z,height)/.89))
    pose(leg,x,hip,0,lean-bend,0,leanX,'ZXY')
    anchor.set(0,-.445,0).applyMatrix4(joints[leg])
    pose(leg+1,anchor.x,anchor.y,anchor.z,lean+bend,0,leanX,'ZXY')
    pose(leg+2,s*.092,y,z,angle,s*.062)
    const holding=umbrella&&s>0
    const handKey=s<0?'left':'right'
    const gesture=actor[handKey]=damp(actor[handKey],holding?0:reach*(s===lead?1:.33),10,dt)
    const bicep=holding?-.19:walking?s*.37*stride+.094:-.076-.47*gesture+.042*sway
    const elbow=holding?-2.02-.16*chat:walking?bicep-.39-.094*sin(tau*foot):
      -.72-.17*sin(phaseShift*.43+s)-2.03*gesture-.15*listen
    anchor.set(s*(actor.female?.178:.204),.442+.011*gesture,.013+.016*gesture).applyMatrix4(joints[0])
    pose(arm,anchor.x,anchor.y,anchor.z,bicep,0,s*(.141+gesture*.215))
    anchor.set(0,-.296,0).applyMatrix4(joints[arm])
    pose(arm+1,anchor.x,anchor.y,anchor.z,elbow,holding?0:-s*(.18+.42*gesture),s*.024)
    if(person){
      const hand=s<0?13:15
      pose(hand,0,-.246,0,gesture*(.19+.13*sin(line*4.7)),s*(.23+.54*gesture),holding?0:s*(.065+.09*gesture))
      joints[hand].premultiply(joints[arm+1])
      pose(hand+1,0,-.064,0,0,0,-s*(holding?.44:.53-.34*gesture+.05*sway+.096*sin(6.2*line)*gesture))
      joints[hand+1].premultiply(joints[hand])
    }
    if(holding){
      if(person)anchor.set(-.031,-.064,0).applyMatrix4(joints[15])
      else anchor.set(-.013,-.308,0).applyMatrix4(joints[arm+1])
      pose(12,anchor.x,anchor.y,anchor.z,-.21+.024*sway,0,.198-.123*chat)
    }
  }
}

export function makePeople(parent,persons){
  const group=new T.Group()
  parent.add(group)
  function atlas(file){
    const map={value:null},loaded={value:0}
    const ready=new Promise(resolve=>{
      map.value=new T.TextureLoader().load(new URL(file,import.meta.url).href,tex=>{
        tex.colorSpace=T.SRGBColorSpace
        loaded.value=1;resolve()
      },undefined,()=>resolve())
    })
    return {map,loaded,ready}
  }
  const standard=atlas('./people.webp'),main=atlas('./principals.webp'),clothes=atlas('./coats.webp')
  const ready=Promise.all([standard.ready,main.ready,clothes.ready])
  const people=[]
  function create(index,person,lane,offset){
    const job=person?jobs.indexOf(person.style):-1
    const face=person?(job===6?7:Math.max(0,job)):[4,2,6,1,5,7,3,0][index%8]
    const umbrella=person?job===6:index%5!==1&&index%3!==1
    const joints=Array.from({length:17},()=>new T.Matrix4())
    const panel=[6,1,2,4].indexOf(job)
    const {map,loaded}=panel<0?standard:main
    const cell=panel<0?face:panel, cols=panel<0?4:2
    const uniforms={garment:clothes.map,faces:map,ready:loaded,principal:{value:panel<0?0:1},tile:{value:new T.Vector2(cell%cols,1-Math.floor(cell/cols))},
      drape:{value:new T.Vector2()},
      expression:{value:new T.Vector3()},glance:{value:0},
      joints:{value:joints},gaze:{value:new T.Vector2()},flutter:{value:0},blink:{value:0},speech:{value:0}}
    const mat=new T.ShaderMaterial({uniforms,vertexShader:vs,fragmentShader:fs,side:T.DoubleSide})
    const mesh=new T.Mesh(tailor(index,job,face,umbrella),mat)
    let fringe
    if(person){
      // Shade thin wisps over opaque hair and skin without writing depth.
      // Both layers share vertex buffers, animation and the same shader.
      const geometry=new T.BufferGeometry()
      geometry.attributes=mesh.geometry.attributes
      geometry.boundingSphere=mesh.geometry.boundingSphere
      geometry.setIndex(mesh.geometry.userData.fringe)
      delete mesh.geometry.userData.fringe
      const veil=new T.ShaderMaterial({uniforms,vertexShader:vs,fragmentShader:fs,
        side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true})
      fringe=new T.Mesh(geometry,veil)
      mesh.add(fringe)
    }
    const female=[1,2,5,7].includes(face)
    const phase=index*2.39
    const scale=(female?.958:1.013)+sin(phase)*.038
    mesh.scale.setScalar(scale)
    if(person){
      person.eyeLevel=1.664*scale
      mesh.position.set(person.x,0,person.z)
      mesh.rotation.y=person.yaw
    }
    group.add(mesh)
    people.push({mesh,fringe,joints,person,lane,offset,phase,scale,female,umbrella,cycle:0,line:0,listen:0,left:0,right:0,chat:0,look:0,shift:0,pass:0})
  }
  persons.forEach((p,i)=>create(i,p))
  // Two nested promenade loops share a direction of travel on each side.
  for(let i=0;i<36;i++){
    const lane=i%2?2:3.8
    const offset=(Math.floor(i/2)+.5)*(252+tau*lane)/18+2*sin(i*.94)
    create(i+9,null,lane,offset)
  }

  const shadow=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 p;void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;void main(){float radius=dot(p,p);gl_FragColor=vec4(.002,.005,.007,.69*exp(-18.*radius));}`
  }),people.length)
  shadow.frustumCulled=false
  group.add(shadow)
  const foot=new T.Object3D()
  foot.rotation.x=-Math.PI/2
  foot.scale.set(1.21,1.05,1)
  function update(t,dt,eye,talking){
    let number=0
    for(const a of people){
      const {mesh,lane,person,offset,scale,phase}=a
      if(!person){
        const inner=lane<3, speed=inner?1.26:.98
        const travel=t*speed, half=126+Math.PI*lane
        const distance=(offset+travel)%(2*half)
        const dir=distance<half?1:-1, l=distance%half
        const angle=Math.max(0,l-126)/lane
        const z=(dir>0?-78:48)+dir*(Math.min(l,126)+lane*sin(angle))
        const extra=inner?0:.8*T.MathUtils.smoothstep(z,-55,-40)*(1-T.MathUtils.smoothstep(z,45,48))
        let x=dir*(lane+extra)*cos(angle)+.115*sin(.27*t+phase)
        const turn=-angle
        const avoid=(ox,oz,w,r)=>{
          const dx=x-ox
          const push=(w-Math.abs(dx))*(1-T.MathUtils.smoothstep(Math.abs(z-oz),r,r+2.25))
          if(push>0)x+=(dx===0?dir:Math.sign(dx))*push
        }
        avoid(0,41,3.05,3.36)
        avoid(1.35,29,1.59,.86)
        // Commit to a passing side until the pedestrian has cleared the eye.
        const away=x-eye.x, gap=Math.abs(z-eye.z)
        if(gap>3.8)a.pass=0
        if(!a.pass&&gap<3.7&&Math.abs(away)<1.57){
          a.pass=Math.sign(away||dir)
          if(Math.abs(eye.x)>4.36)a.pass=-Math.sign(eye.x)
          if(Math.abs(eye.z-41)<5&&Math.abs(eye.x)<4.37)a.pass=dir
          if(Math.abs(eye.z-29)<2.7&&inner&&dir>0)a.pass=1
        }
        const detour=a.pass*Math.min(1.97,Math.max(0,1.45-a.pass*away))*
          (1-T.MathUtils.smoothstep(gap,1.08,3.56))
        a.shift=T.MathUtils.damp(a.shift,detour,7,dt)
        x+=a.shift
        avoid(0,41,2.85,3.42)
        avoid(1.35,29,1.28,.74)
        const bound=z< -54?4.18:5.75
        const dx=clamp(x,-bound,bound)-mesh.position.x, dz=z-mesh.position.z
        mesh.position.set(clamp(x,-bound,bound),0,z)
        const step=Math.hypot(dx,dz)
        const course=(dir<0?Math.PI:0)+turn
        if(step>.24){
          mesh.rotation.y=course
          a.cycle=(travel*.575/(.612*scale)+offset)%1
        }else if(step>0){
          const delta=Math.atan2(dx,dz)-mesh.rotation.y
          mesh.rotation.y+=Math.atan2(sin(delta),cos(delta))*(1-Math.exp(-dt*8.5))
          a.cycle=(a.cycle+step*.575/(.612*scale))%1
        }
      }
      animate(a,t,dt,eye,talking)
      if(mesh.visible){
        foot.position.copy(mesh.position)
        foot.position.y=.012
        foot.updateMatrix()
        shadow.setMatrixAt(number++,foot.matrix)
      }
    }
    shadow.count=number
    shadow.instanceMatrix.needsUpdate=true
  }
  return {update,ready}
}
