#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DArray;
precision highp sampler2D;
uniform vec4 U[8];
vec3 lightpos(vec3 p){
 vec3 L=normalize(U[2].xyz),rx=normalize(cross(vec3(0.,1.,0.),L)),ry=cross(L,rx);
 vec3 v=p-U[3].xyz;
 return vec3(dot(v,rx),dot(v,ry),-dot(v,L)*.5)/U[2].w;
}

in vec4 v;
in vec3 p;
flat in int id;
uniform sampler2DArray art;

bool hole(vec2 uv){
 float k=smoothstep(.47,2.56,U[4].y);
 vec2 a=uv-vec2(.5);
 if(max(abs(a.x),abs(a.y))>.465||k<.03)return false;
 a/=max(.2,k);
 return texture(art,vec3(.5+a*1.018,13.)).a>.48;
}

uniform sampler2D sm;
out vec4 frag;
float sat(float x){return clamp(x,0.,1.);}
float noise(vec2 p){return fract(52.982*fract(.06711056*p.x+.00583715*p.y));}
float shadows(vec3 N,float jitter){
 vec3 a=lightpos(p+.005*N);a=a*.5+.5;
 if(max(abs(a.x-.5),abs(a.y-.5))>.493)return 0.;
 float diff=a.z-texture(sm,a.xy).x;if(diff<.00032)return 0.;
 float pen=min(.019, .00069+max(diff,0.)*.171);
 vec2 r=vec2(cos(jitter*6.28),sin(jitter*6.28))*pen;
 float s=0.;
 for(int i=0;i<14;i++){
   s+=step(texture(sm,a.xy+r*(.22+.057*float(i))).x+.00062,a.z);
   r=mat2(-.713,.657,-.657,-.713)*r;
 }
 return s*.07142857;
}
vec3 leaf(vec3 E,vec3 R,float g){
 vec3 pos=E+R*((-2.53-E.z)/R.z);
 vec2 q=vec2(.455,.512)+(pos.xy-vec2(.35,2.63))*vec2(.188,-.1315);
 vec2 delta=q-vec2(.49,.5);vec2 edge=max(abs(delta)-vec2(.357,.375),vec2(0.));
 q-=sign(delta)*(edge-.132*(1.-exp(-edge/.132)));
 vec2 UV=clamp(q,.018,.984);
 float m=length(q-UV);
 float dir=smoothstep(13.25,15.41,g);
 float light=exp(-13.*pow(abs(q.x-.14-dir*.53+.34*(q.y-.5)),2.)-14.*pow(abs(q.y-.43),2.));
 vec3 raw=texture(art,vec3(UV,1.)).rgb;
 float lum=dot(raw,vec3(.31,.54,.15));
 vec3 b=mix(vec3(.061,.029,.009),pow(raw,vec3(.99,1.24,1.42))*vec3(1.11,.96,.85),smoothstep(.096,.43,lum));
 b=b*(vec3(.83,.765,.698)+.29*light)+vec3(.176,.12,.05)*light*smoothstep(.37,.89,lum);
 b+=vec3(.141,.075,.044)*light*exp(-abs(lum-.91)*6.);
 b+=vec3(.029,.011,.003)*light;
 return mix(b,vec3(.225,.094,.025),smoothstep(0.,.115,m));
}

vec3 gild(vec3 raw,vec2 q,float g){
 float light=exp(-13.*pow(abs(q.x-.14-smoothstep(13.25,15.41,g)*.53+.34*(q.y-.5)),2.)-14.*pow(abs(q.y-.43),2.));
 float lum=dot(raw,vec3(.31,.54,.15));
 vec3 b=mix(vec3(.061,.029,.009),pow(raw,vec3(.99,1.24,1.42))*vec3(1.11,.96,.85),smoothstep(.096,.43,lum));
 b=b*(vec3(.83,.765,.698)+.29*light)+vec3(.176,.12,.05)*light*smoothstep(.37,.89,lum);
 b+=vec3(.141,.075,.044)*light*exp(-abs(lum-.91)*6.);
 return b+vec3(.029,.011,.003)*light;
}
float grain2(vec2 q){
 vec2 i=floor(q),r=fract(q);r=r*r*(3.-2.*r);
 return mix(mix(noise(i),noise(i+vec2(1.,0.)),r.x),mix(noise(i+vec2(0.,1.)),noise(i+vec2(1)),r.x),r.y);
}
vec3 sand(float g,float t,vec3 E,vec3 N,vec3 V,vec3 L,float n){
 vec3 ray=-V,sky=normalize(U[5].xyz);float h=ray.y;
 float rr=length(ray-sky);float sun=smoothstep(15.4,17.35,g)*(1.-smoothstep(20.67,22.71,g));
 vec3 light=vec3(1.,.621,.255);
 float r=length(p-E);
 float book=smoothstep(21.2,23.67,g);
 vec3 paper=vec3(.998,.964,.899);
 vec3 air=mix(vec3(1.17,.828,.465),vec3(.322,.119,.043),smoothstep(-.05,.61,h));
 float flare=(.098*exp(-rr*4.8)+.129*exp(-rr*12.8)+.038*exp(-abs(ray.y-sky.y)*38.))*sun;
 vec3 finish;
 if(id==-33)return vec3(.153,.069,.035);
 if(id==-31){
   vec2 uv=ray.xy*vec2(4.,20.);
   float u=grain2(uv)+.49*grain2(uv*2.)+.19*grain2(uv*5.);
   finish=air+light*(u-.73)*.129;
   finish+=sun*vec3(1.,.93,.88)*(.7*(1.-smoothstep(.066,.068,rr))+.64*exp(-rr*10.)+.39*exp(-rr*3.7));
   finish=mix(finish,paper-vec3(.076,.06,.034)*smoothstep(.02,.71,h),book);
 }else if(id==-32){
  float r2=length(2.*v.xy-1.);
  if(r2>.98)discard;
  return vec3(1.08,.877,.478)*(.93+.14*sin(4.*g+v.z))+.26*smoothstep(.54,.95,r2);
 }else{
   vec4 tex=texture(art,vec3(v.xy,id==15?15.:14.));
   float sh=0.;
   if(id==15){
    if(tex.a<.54)discard;
    if(v.w>1.8&&v.w<2.2&&v.y>.501&&v.x>.392)discard;
    if(v.w>2.8&&v.w<3.2&&v.y<.515&&v.x<.419)discard;
    float a=texture(art,vec3(v.xy+vec2(.002*L.x,-.0015),15.)).a;
    float f=(1.-smoothstep(.11,.74,a))*smoothstep(.41,.91,tex.a);
    float back=exp(-rr*5.2);
    vec3 orig=gild(tex.rgb,v.xy,g);
    vec3 shade=tex.rgb*vec3(.795,.603,.507)+vec3(.035,.018,.011)+vec3(.154,.067,.017)*back;
    shade*=v.z>.5?1.:.50;
    shade+=vec3(.74,.42,.16)*f*(.36+1.7*back);
    if(v.z<.5)shade+=vec3(.16,.11,.064)*(.25+.28*abs(v.z));
    finish=mix(orig,shade,smoothstep(15.08,16.52,g));
   }else{
    float lum=dot(tex.rgb,vec3(.41,.5,.09));
    vec3 raw=tex.rgb;
    float grain=grain2(p.xz*vec2(167.,351.))-.5;
    vec3 gold=vec3(1.176,.926,.667)*pow(raw,vec3(1.08,1.36,1.74));
    float beam=abs(p.x+.65*p.z-sky.x*6.38);
    float bl=exp(-beam*1.64);
    float a=pow(sat(dot(reflect(-L,N),V)),13.);
    if(id==14){
     sh=shadows(N,n);
     float micro=texture(art,vec3(v.xy+vec2(.0017*L.x,-.00105),14.)).g;
     float ridge=clamp(4.*(tex.g-micro),-.65,.65);
     float diff=max(0.,dot(L,N));
     gold=gold*(.56+.58*diff+.18*ridge+.085*grain)+vec3(.048,.019,.009);
     gold+=light*(.85*bl+.25*a)*(.072+smoothstep(.32,.85,lum))*(.92+2.*ridge+.38*grain);
     gold+=light*(.007+.04*bl)*grain;
     gold*=1.-vec3(.62,.72,.75)*sh;
     float hoof=exp(-abs(p.z+.173*p.x-.07)*3.)*(1.-smoothstep(2.89,4.2,abs(p.x-.74)));
     gold*=1.-.42*hoof;
     gold+=vec3(.65,.39,.1)*pow(sat((tex.g-.5)*1.9),2.)*exp(-abs(p.x+.52*p.z-(-2.8+smoothstep(15.05,17.,g)*6.))*3.2)*.8;
     gold+=light*exp(-abs(beam)*4.)*smoothstep(.55,.82,lum)*.24;
     vec3 ref=gild(raw,v.xy,g);
     gold=mix(ref,gold,smoothstep(15.2,16.87,g));
     if(g<15.98)gold=mix(gild(texture(art,vec3(v.xy,1.)).rgb,v.xy,g),gold,smoothstep(15.17,15.44,g));
     finish=gold;
    }else{
      gold*=.49+.38*abs(dot(L,N))+.48*pow(1.-v.y,6.);
      gold+=vec3(.071,.033,.015)+light*(.27*bl+.049*a);
      gold+=vec3(.451,.292,.17)*(1.-smoothstep(.0,.042,v.y));
      finish=gold;
    }
   }
   float fog=1.-exp(-max(0.,r-3.73)*.109);
   finish=mix(finish,air,fog*sun*(id==15?.35:.86));
   finish=mix(finish,paper,book*.947);
 }
 return finish+light*flare;
}

vec3 gallery(float g,vec3 E,vec3 N,vec3 V,vec3 L,float n){
 vec3 color=vec3(.925,.89,.832);
 float book=smoothstep(20.57,23.68,g),entry=smoothstep(24.75,27.91,g);
 float diff=abs(dot(L,N));
 float k=length(E-p);
 float sh=shadows(N,n);
 
  if(id==-41||id==-43||id==-46||id==-47){
    color=vec3(.988,.965,.923)*(.79+.25*diff);
    color+=.043*smoothstep(2.,6.43,p.y);
    if(id==-46)color=mix(vec3(.715,.076,.015),vec3(.231,.183,.142),step(1.,mod(v.z,3.)));
    if(id==-43)color=mod(v.z,4.)<.8?vec3(.918,.092,.028):vec3(.949,.78,.56);
    if(id==-47)color=vec3(.957,.892,.818)*(.71+.39*diff);
    color*=1.-vec3(.137,.134,.125)*sh;
    color-=vec3(.127,.147,.168)*(1.-smoothstep(2.1,7.8,p.y))*(.22+.71*abs(sin(.947*p.z+.19*p.x)));
    color+=vec3(.09,.069,.04)*smoothstep(3.,7.,p.y)*pow(sat(1.-abs(dot(N,V))),1.5);
  }else if(id==-42){
    color=vec3(.89,.837,.762)*(.55+.38*diff);
  }else if(id==-48){
    vec3 tex=texture(art,vec3(vec2(v.x*.39+.24,v.y*.74+.08),floor(v.z+.5))).rgb;
    color=tex*(.62+.51*diff);
    color=mix(color,vec3(1.,.967,.917),.09+.65*smoothstep(.86,.89,v.x));
    color*=1.-.26*sh;
  }else if(id==-49){
    if(v.z>1.4&&fract(v.x*167.)<.38)discard;
    color=v.z<.5?vec3(.881,.102,.04):vec3(.13,.106,.081);
  }else if(id==-39){
    color=vec3(.996,.971,.914)-.091*pow(length((p.xy-vec2(0.,3.1))/7.),2.);
  }else if(id==-11||id==-12){
     if(id==-12){
      if(texture(art,vec3(v.xy,20.)).a<.5)discard;
      return vec3(.079,.082,.083);
     }
     int ids[8]=int[](4,6,5,0,10,8,7,3);
     vec3 ink=texture(art,vec3(v.xy*.68+vec2(.1),float(ids[int(v.z+.4)]))).rgb;
     if(v.w>.5)return vec3(.78,.114,.038)*(.43+.59*diff);
     float resolve=smoothstep(31.15+.13*v.z,32.68+.13*v.z,g);
     color=mix(ink,vec3(.054,.081,.093),smoothstep(0.,.29,1.31*resolve-v.y));
  }else
 if(id==-36){
    if(g<20.02)discard;
    vec3 sand=vec3(.921,.493,.14);
    color=mix(sand,vec3(.997,.968,.913),book);
    color-=vec3(.188,.212,.222)*sh*book*(1.-.78*smoothstep(20.,27.,-p.z));
    color-=vec3(.076,.11,.118)*exp(-abs(p.z+20.37)*1.97);
    float a=smoothstep(1.04,3.5,abs(p.x));
    color-=vec3(.014,.124,.158)*exp(-abs(p.z+18.)*.35)*a;
    color+=.05*exp(-abs(p.x)*1.24);
    float e=smoothstep(20.4,24.12,-p.z);
    float stripe=.5+.5*cos((p.z-.64*p.x)*3.746+.66);
    float side=smoothstep(.71,3.5,abs(p.x));
    color-=e*vec3(.074,.063,.051)*side;
    color-=e*vec3(.16,.126,.107)*smoothstep(.06,.43,stripe)*.64;
    color+=e*vec3(.049,.026,.018)*(1.-sh);
    float dx=abs(p.x)-2.56-1.78*smoothstep(32.67,39.3,-p.z);
    color-=vec3(.18,.138,.118)*e*exp(-abs(dx)*1.94);
    color-=vec3(.11,.093,.064)*e*exp(-abs(p.x-.85*sin(.54*p.z+1.5)-.59*sin(p.z*.3+1.7))*6.4);
    color-=vec3(.18,.145,.116)*exp(-3.71*length(p.xz-vec2(-2.59,-49.98)));
    color-=.19*exp(-3.63*length(p.xz-vec2(2.79,-52.96)));
 }else if(id==-45){
    vec3 leaf=texture(art,vec3(v.xy,14.)).rgb;
    float r=smoothstep(20.44,22.84,g-.22*v.z);
    color=mix(leaf*vec3(1.11,.921,.66),vec3(.983,.952,.889),r)*(.57+.59*diff);
    color*=1.-.25*sh;
 }else if(id==-44){
    color=mix(vec3(1.65,1.16,.36),vec3(.978,.093,.041),smoothstep(20.38,21.51,g-.12*p.x));
    color+=vec3(.04,.15,.13)*smoothstep(.944,1.,v.x);
    color*=.66+.37*diff+.09*pow(abs(cos(v.y*6.283)),8.);
    color+=.38*pow(1.-abs(dot(V,N)),3.);
    color*=1.-.34*sh;
 }else if(id==-40){
    color=vec3(.901,.218,.134)*(.61+.41*diff);
 }else if(id>=0){
    vec4 tex=texture(art,vec3(v.xy,float(id)));
    if(tex.a<.56)discard;
    color=tex.rgb;
    if(id==19)return vec3(.065,.071,.07)+tex.rgb*.31;
    if(id==13)color*=1.05;
    float fold=exp(-min(v.x,1.-v.x)*26.);
    float seam=exp(-abs(v.x-.5)*156.);
    color*=.803+.316*diff;
    if(id==2){
     color*=1.-.14*seam; 
     color*=1.015;
    }
    color*=1.-.106*fold;
    color+=.073*pow(max(0.,dot(N,normalize(V+L))),14.);
    color*=1.-.18*sh;
    if(p.z<-22.77){
      color*=1.146+.042*diff;
      color*=.79+.21*smoothstep(.14,.57,p.y);
    }
    color*=.81+.19*smoothstep(0.,.68,p.y);
 }else color=vec3(.64,.2,.1);
 if(p.z<-23. && id!=-39&&id!=-48&&id!=-49&&id!=-11)color=mix(color,vec3(1.,.944,.834),.065*smoothstep(4.,21.,k));
 float fog=exp(-.068*max(k-5.3,0.))*(1.-book);
 color=mix(color,vec3(1.1,.72,.35),smoothstep(4.1,13.6,k)*(1.-book)*.91);
 return color;
}

void main(){
 int scene=int(U[4].x);float t=U[4].y;
 vec3 E=U[0].xyz;vec3 L=normalize(U[2].xyz);
 vec3 V=normalize(E-p),N=normalize(cross(dFdx(p),dFdy(p)));
 float n=noise(gl_FragCoord.xy);
 vec2 xy=(gl_FragCoord.xy/U[6].xy-.5);
 vec3 color;
 float dist=length(E-p);
 float sh=0.;
 if(id>=0||id==-1||id==-9||id==-11||id==-13)sh=shadows(N,n);
 float g=U[3].w;
 if(scene==3){
 vec3 c= (id==-31||id==-32||id==-33||id==-35||id==14||id==15)?sand(g,t,E,N,V,L,n):gallery(g,E,N,V,L,n);
 frag=vec4(c*(1.-.234*dot(xy,xy))+(n-.5)*.024,1.);return;
 }
 if(id==-20 || (id==12&&hole(v.xy))){color=leaf(E,p-E,g);}
 else if(id==-22){color=vec3(1.,.987,.952)-(.032+.21*v.x)*(1.-.68*abs(dot(N,L)));}
 else if(id==-11){
    float s=abs(dot(N,L));
    float facing=abs(dot(N,V));
    float dur=smoothstep(.13,1.78,g);
    int ids[8]=int[](4,6,5,0,10,8,7,3);
    int i=int(v.z+.4);
    float lift=1.-smoothstep(.41+.056*v.z,1.55+.044*v.z,g);
    vec3 ink=texture(art,vec3(v.xy*.68+vec2(.1),float(ids[i]))).rgb;
    vec3 enamel=vec3(.057,.079,.091)+.032*s;
    if(v.w<.5){
       color=mix(enamel,ink,smoothstep(0.,.27,(lift*1.5+smoothstep(3.04,4.1,g))-(1.-v.y)));
       color+=vec3(.12,.11,.094)*pow(max(0.,1.-abs(v.x+.35*v.y+1.5-1.14*g)),9.);
    }else{
       color=mix(ink,vec3(.82,.061,.034),.85);
       color=mix(vec3(.061,.073,.079),color,smoothstep(.03,.26,v.x));
       color*=.43+.66*s;
       color+=.095*pow(.5+.5*sin(v.x*112.),7.);
    }
    color*=1.-.24*sh;
    color+=.063*pow(1.-facing,3.);
 }else if(id==-12){
   float a=texture(art,vec3(v.xy,20.)).a;
   if(a<.48||v.x>v.z)discard;
   color=vec3(.064,.079,.086);
 }else if(id==-13){
   float r=length(vec2(.65*p.x,p.y-8.8));
   color=mix(vec3(1.,.994,.962),vec3(.828,.791,.761),smoothstep(2.,22.,r));
   color-=vec3(.156,.179,.198)*sh*(1.-smoothstep(3.7,5.,g));
   color+=vec3(.012,-.18,-.15)*exp(-abs(p.y-8.)*.56)*smoothstep(3.1,4.3,g);
 }else if(id==-14){
   color=mix(vec3(.09,.084,.06),vec3(1.,.25,.077),step(2.,v.z))*(.5+.55*abs(dot(L,N)))+.7*pow(max(0.,dot(normalize(V+L),N)),28.);
 }else if(id==-16){
   color=mix(vec3(.098,.091,.089),vec3(.91,.114,.054),step(3.5,v.z));
   if(v.z==1.&&fract(v.x*210.)>.33)discard;
 }
 else if(id==-1){
  float far=length(p.xz-vec2(0,U[3].z));
  color=mix(vec3(.962,.913,.89),vec3(1.,.994,.986),smoothstep(1.,11.,far));
  color-=vec3(.04,.083,.09)*exp(-abs(p.z)*1.35)*exp(-abs(p.x)*.39);
  if(scene==0){
   color-=vec3(.005,.255,.23)*exp(-pow(abs(p.x-.5+.3*p.z)*.48,3.)) *exp(-abs(p.z)*.44);
   color-=vec3(.165,.083,.008)*exp(-abs(p.x+4.)*.8-abs(p.z)*.5);
   color-=vec3(.008,.045,.21)*exp(-abs(p.x-4.4)*.8-abs(p.z)*.52);
  }else{
   float edgeFade=exp(-abs(abs(p.x)-1.25)*2.);
   color-=vec3(.045,.067,.086)*edgeFade;
   float gallery=smoothstep(3.8,7.5,t);
   float edgeY=exp(-abs(p.z-.78)*.95);
   color-=mix(vec3(.00,.21,.21)*exp(-abs(p.x+3.91)*1.31)+vec3(.24,.074,.00)*exp(-abs(p.x-3.9)*1.14),vec3(.046,.098,.126)*(1.-.76*sin(p.z*2.62)),gallery)*edgeY;
   color-=vec3(.07,.068,.066)*gallery*smoothstep(.8,1.19,abs(p.x));
   color+=.09*gallery*pow(abs(sin(1.3*p.z)),7.);
   color-=.16*(1.-gallery)*exp(-abs(p.z)*1.5)*exp(-abs(p.x)*.65);
  }
  color*=1.-vec3(.24,.26,.264)*sh;
  color+=pow(sat(dot(normalize(L+V),vec3(0,1,0))),8.)*.12;
 }else if(id==-2){
  float s=v.y*2.-1.;
  color=mix(vec3(1.,.025,.25),vec3(1.,.51,.02),.5+.5*sin(v.x*16.-t*3.));
  color*=1.-.58*abs(s);
  color+=vec3(.95,.88,.65)*pow(sat(1.-abs(s-.32)),6.)+vec3(.5,.28,.1)*pow(sat(1.-abs(s+.8)),8.);
 }else if(id==-3){color=mix(vec3(.995,.985,.944),vec3(.86,.025,.042),smoothstep(.23,.45,v.w))*(.67+.4*abs(dot(L,N)));
 }else if(id==-4){color=vec3(.965,.947,.912)+.035*sat(p.y*.12);}
 else if(id==-5){
  vec2 m=v.xy*2.-1.; if(dot(m,m)>1.)discard;
  color=mix(vec3(.91,.55,.16),vec3(1.1,.98,.63),v.z);
 }else if(id==-6){color=vec3(1.,.36,.31)+vec3(.14,.19,.19)*(1.-v.y);}
 else if(id==-7){color=vec3(1.,.974,.939)*(.82+.12*abs(dot(N,L))+.16*pow(sin(v.y*3.14159),4.));}
 else if(id==-9){
  float edge=min(min(v.x,1.-v.x),1.-v.y);
  color=mix(vec3(1.,.968,.9),vec3(.81,.04,.04),smoothstep(.012,.035,edge+.013*(n-.5))*step(.5,v.z));
  color*=.64+.45*abs(dot(N,L));
  color*=1.-.33*sh;
 }else if(id==-8){color=vec3(.09,.065,.072)*(.6+.9*abs(dot(L,N)));}
 else {
  float b=0.;
  if(id==14)b=clamp((abs(p.z)-1.82)*.5,0.,2.);
  vec2 puv=v.xy;
if(id==13){
 float lid=smoothstep(9.96,10.064,g)*(1.-smoothstep(10.064,10.204,g));
 vec2 delta=(puv-vec2(.2325,.131))*vec2(568.,812.);
 float a=length(delta);
 float pulse=exp(-pow(abs(g-10.33)*3.78,2.));
 puv.y+=delta.y/812.*(2.47*lid)*(1.-smoothstep(12.,22.,a));
 puv.x+=.0045*pulse*(1.-smoothstep(7.,14.,a));
}
vec4 ink=texture(art,vec3(puv,float(id)),b);
  if(id>=13&&ink.a<.49)discard; 
  color=ink.rgb;
  if(id==1&&scene==0)sh=0.; if(id==3&&scene==2&&v.y<.499&&v.y>.035)color=mix(color,vec3(.679,.869,.95),smoothstep(.0,1.,U[4].y*1.31));
  if(scene==1){
   vec3 pos=U[5].xyz;
   vec3 q=p-pos;
   float r=length(q.xz);
   float hilite=exp(-r*.66);
   float lum=dot(color,vec3(.38,.5,.12));
   if(id==14){
    float lightSide=.83+.26*abs(dot(N,L));
    float ridge=smoothstep(.44,.74,lum);
    color=mix(vec3(.101,.035,.016),pow(color,vec3(.79,1.12,1.4))*vec3(1.20,1.07,.85),sat(lum*1.6));
    color=color*lightSide*(1.-.32*smoothstep(2.85,6.4,length(p.xz)))+vec3(.45,.24,.07)*ridge*hilite;
    color+=vec3(.29,.155,.035)*exp(-abs(q.x+.52*q.z)*1.34)*(.5+ridge);
    color*=1.-vec3(.65,.77,.76)*sh;
    color+=vec3(.13,.07,.035)*pow(sat(dot(V,reflect(-L,N))),6.)*(1.-sh);
   }else if(id==15){
    color=vec3(.16,.057,.01)+vec3(.96,.5,.17)*pow(lum,1.6);
    color*=v.z*(1.-.43*sh);
    float outl=texture(art,vec3(v.xy+vec2(.0018*L.x,-.0016),15)).a;
    color+=vec3(.95,.6,.26)*(1.-smoothstep(.38,.65,outl))*(.57+.71*hilite);
   }
  }else{
   float diffuse=abs(dot(N,L)),fres=pow(1.-abs(dot(N,V)),4.);
   if(!gl_FrontFacing&&id<13&&v.w<.1)color=mix(vec3(.99,.94,.89),color,.09);
   float edge=min(min(v.x,1.-v.x),min(v.y,1.-v.y));
   vec3 bright=vec3(1.035,1.,.976)*(.774+.344*diffuse+.031*sat(p.y*.9));
   if(id==13){
     color=(color-vec3(.019,.027,.042))*1.14;
     bright=vec3(1.02,.94,.88)*(.91+.33*diffuse);
     float alpha=texture(art,vec3(v.xy+vec2(-.003,-.003),13.)).a;
     color+=.122*(1.-smoothstep(.28,.72,alpha));
     color+=.044*(noise(v.xy*vec2(1200,1600))-.5);
   }
   color*=bright*v.z;
 if(id==13){
  float sheen=pow(max(0.,dot(N,normalize(L+V))),8.);
  color+=vec3(.21,.067,.01)*pow(1.-abs(dot(N,V)),2.)*smoothstep(10.1,11.9,g);
  color+=vec3(.07,.056,.031)*exp(-abs(v.x-.02-.23*(g-10.)+.3*(v.y-.42))*17.)*smoothstep(9.8,10.42,g);
 }
 if(id==12||id==13)sh*=.20+.80*smoothstep(8.45,11.37,g);
 if(id==4||id==5)sh*=1.-.84*smoothstep(7.4,9.5,g);
 
   if(scene==2) {
     color*=1.-.12*exp(-min(v.x,1.-v.x)*13.)-.105*exp(-v.x*8.);
     if(id==2&&v.x>.497&&v.x<.503)color*=.91;
     color*=.93+.07*smoothstep(0.,.8,p.y);
   }
   color+=.059*pow(sat(dot(normalize(L+V),N)),27.)+.084*fres;
   if(id<=12)color+=.13*(1.-smoothstep(0.,.0023,edge));
   color*=1.-vec3(.32,.349,.357)*sh*smoothstep(.13,.48,diffuse);
   color*=1.-.086*exp(-abs(p.y)*2.2);
   color*=.81+.19*smoothstep(-.02,.37,p.y);
  }
 }
 if(scene==1){
   vec3 A=U[5].xyz-E;vec3 R=normalize(p-E);
   float rr=length(A-R*dot(A,R))/length(A);
   color+=vec3(1.,.63,.28)*(1.36*exp(-rr*93.)+.27*exp(-rr*10.))*U[5].w;
   color+=vec3(.055,.021,.01)*smoothstep(1.,5.,-p.z);
   color*=1.-.78*dot(xy,xy);
 }else{
  color=mix(color,vec3(.987,.965,.922),smoothstep(14.,38.,dist)*.31);
  color*=1.-.153*dot(xy,xy);
 }
 if(id==-1){
 color*=1.-.14*exp(-abs(p.z-1.)*1.44-abs(p.x+.6)*.59);
 color*=1.-.43*exp(-4.*length(p.xz-vec2(-3.22,1.43)));
 color*=1.-.21*exp(-.97*length((p.xz-vec2(-.6-3.*smoothstep(12.88,14.21,g),2.12))*vec2(.64,1.78)))*smoothstep(11.,12.34,g);
 }
 color+=(n-.5)*.024;
 frag=vec4(color,1.);
}