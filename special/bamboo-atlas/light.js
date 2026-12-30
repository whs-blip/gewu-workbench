import * as T from './three.js'
export function material(key,uniforms){
  const def='#define '+key+'\n'
  return new T.ShaderMaterial({side:T.DoubleSide,uniforms,vertexShader:def+`
    varying vec3 world, info;
    varying vec2 coord;
    uniform float clock, breeze;
    void main(){
      vec3 p=position;
      info=normal; coord=uv;
      #ifdef LEAF
        float wind=sin(.6*p.x+.3*p.z+clock*1.6)+.34*sin(3.4*clock+p.x)+.44*sin(clock*.7-1.3*p.z);
        p.x+=wind*normal.x*normal.x*(.036+.006*max(p.y,0.))*breeze;
        p.y+=.029*wind*normal.x*breeze;
      #endif
      #if defined(BAMBOO) || defined(LEAF)
        p.x+=max(p.y,0.)*max(p.y,0.)*.00069*sin(.97*clock+p.z*.37)*breeze;
      #endif
      world=p;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
    fragmentShader:def+`
    varying vec3 world,info;
    varying vec2 coord;
    uniform sampler2D earth,path,rock,noiseTex,leaves,shadows;
    uniform vec3 skyHue,lightHue,shadeHue,canes,soil,stoneColor,waterTone;
    uniform sampler2D mirror;
    uniform vec2 viewport;
    uniform float reflection;
    uniform float fog,bright,clock,biome,season;
    uniform vec3 sunlight;
    vec2 projectShadow(vec3 p){return p.xz-sunlight.xz*p.y;}
    float noiseAt(vec2 p){return texture2D(noiseTex,p).r;}
    float shade(vec3 p,vec2 q){
      float mask=texture2D(shadows,q/112.+.5).r*32.-8.;
      return 1.-smoothstep(.06,.67,mask-p.y-.14);
    }
    float skyGap(vec2 q){
      vec2 move=vec2(.035*sin(clock*.59),.02*cos(clock*.67));
      return .74*noiseAt(q*.043+move*.04)+.26*texture2D(noiseTex,q*.092+move*.1).b;
    }
    void main(){
      if(reflection>0. && world.y<-.16)discard;
      vec2 uv0=coord;
      #ifdef LEAF
        vec4 leaf=texture2D(leaves,uv0);
        if(info.z<3.5 && leaf.a<.38)discard;
      #endif
      vec3 eye=world-cameraPosition;
      float dist=length(eye);
      vec3 ray=eye/dist;
      float towards=max(0.,dot(ray,normalize(sunlight)));
      float glare=pow(towards,9.);
      float ao=texture2D(shadows,world.xz/112.+.5).g;
      vec2 q=projectShadow(world);
      float light=shade(world,q)*smoothstep(.36,.535,skyGap(q));
      vec3 color=vec3(0.);
      vec3 ambient=vec3(.124,.227,.172)*shadeHue;
      vec3 gold=vec3(.81,.85,.38)*lightHue;
      #ifdef BAMBOO
        vec3 n=normalize(vec3(info.x,0.,info.z));
        float lit=dot(n,normalize(sunlight)),facing=max(.0,dot(-ray,n));
        vec3 noise=texture2D(noiseTex,uv0*vec2(.81,.082)).rgb;
        float streak=texture2D(noiseTex,uv0*vec2(2.2,.29)).g;
        float patchValue=noiseAt(uv0*vec2(.22,.127));
        float s=uv0.y+.018*(noise.r-.5)+.009*sin(uv0.x*6.283);
        float node=abs(fract(s)-.5);
        float variation=.64+.23*noise.g+.26*streak+.25*patchValue;
        float rim=pow(1.-facing,2.);
        float occl=mix(1.,.54,ao);
        float t=info.y;
        vec3 base=mix(vec3(.061,.152,.111),vec3(.28,.354,.126),smoothstep(.61,1.46,t+.18*patchValue));
        base=mix(base,vec3(.36,.36,.21),.64*smoothstep(.67,.85,patchValue)*noise.b);
        float vein=.18*pow(max(0.,dot(n,normalize(normalize(sunlight)-ray))),12.);
        vein*=.65+.68*streak;
        if(biome==11.)vein*=mix(2.1,1.15,season);
        color=base*(.67+.52*lit+.31*noise.r)+vec3(.058,.083,.071)*rim;
        color=color*shadeHue+light*lightHue*(vec3(.57,.67,.26)*(max(0.,lit)+.06)+vein+rim*.118);
        float fw=min(.14,.45*fwidth(s));
        float detail=1.-smoothstep(.015,.12,fw);
        color*=1.-.56*(1.-smoothstep(.008,.021+fw,node))*detail;
        color+=vec3(.22,.194,.126)*(1.-smoothstep(.002,.014+fw,abs(node-.024)))*(.4+.38*lit+light*.78)*detail;
        // Waxy bloom under the sheath scar, strongest on the pale Anji culms.
        float bloom=(1.-smoothstep(.035,.16,node))*smoothstep(.49,.54,fract(s));
        color+=vec3(.093,.105,.091)*bloom*(.38+noise.g)*(biome==0.?1.46:1.)*shadeHue;
        color*=variation*occl*mix(vec3(1.),canes/vec3(.54,.72,.41),.77);
      #endif
      #ifdef LEAF
        float t=info.x, sunleaf=light*(.75+.33*t);
        float value=leaf.r*info.y;
        vec3 diff=mix(vec3(.046,.126,.079),vec3(.415,.58,.153),value*value);
        color=(.66+.51*t)*(diff*shadeHue+sunleaf*gold*(.22+.86*value));
        color*=mix(vec3(1.),canes/vec3(.54,.72,.41),.34);
        if(info.z>3.5){
          float mid=abs(coord.x-.5),type=info.z;
          float lines=coord.y*141.-mid*15.;
          float grain=noiseAt(coord*vec2(1.9,2.6));
          float spine=1.-smoothstep(.004,.043,mid);
          float striae=mix(.07,.0,smoothstep(.7,4.,fwidth(lines)))*sin(lines);
          vec3 pigment=vec3(.22,.43,.094);
          if(type>4.5)pigment=vec3(.105,.24,.18);
          if(type>5.5)pigment=mix(vec3(.64,.18,.036),vec3(.94,.61,.12),smoothstep(.66,1.28,info.y));
          if(type>6.5)pigment=vec3(.85,.17,.064);
          if(type>7.5)pigment=vec3(.61,.5,.18);
          if(type>8.5)pigment=vec3(.113,.34,.11);
          if(biome==2.&&type==5.)pigment=mix(vec3(.048,.157,.134),vec3(.26,.43,.35),t);
          float slope=abs(dot(normalize(cross(dFdx(world),dFdy(world))),normalize(sunlight)));
          color=pigment*(shadeHue*.72+lightHue*light*(.51+.96*slope));
          color*=info.y*(.6+grain*.56+striae+.26*spine-.25*mid+.26*t);
        }
        if(biome==11.){
          vec3 normalLeaf=normalize(cross(dFdx(world),dFdy(world)));
          float wet=abs(dot(normalLeaf,normalize(normalize(sunlight)-ray)));
          color+=lightHue*(.19+light)*pow(wet,21.)*(.05+.17*value)*mix(1.8,.52,season);
        }
        color+=.11*glare*lightHue*(.25+value);
        color*=mix(.7,1.08,smoothstep(0.,1.8,world.y))*(1.-ao*.48);
      #endif
      #ifdef BARK
        vec3 n=normalize(info);
        float broad=noiseAt(coord*vec2(.83,.17));
        float furrows=texture2D(noiseTex,coord*vec2(2.3,.36)).g;
        vec3 lichen=texture2D(rock,coord*vec2(1.9,.49)).rgb;
        vec3 base=mix(vec3(.13,.081,.06),vec3(.54,.41,.29),broad*.74+furrows*.26);
        base=mix(base,vec3(.26,.34,.16),smoothstep(.51,.83,noiseAt(coord*.26)+.37*ao));
        color=base*(.32+1.15*lichen)*(.43+.85*furrows)*(.81+smoothstep(.4,.69,broad)*.28);
        color*=(.66*shadeHue+light*lightHue*(.16+max(.0,dot(n,normalize(sunlight)))*1.5))*(1.-ao*.48);
      #endif
      #ifdef TIMBER
        vec3 n=normalize(info);
        float type=floor(length(info)+.5);
        float grain=noiseAt(coord*vec2(1.41,.18));
        float lines=texture2D(noiseTex,coord*vec2(4.4,.24)).g;
        vec3 base=vec3(.64,.465,.261);
        if(type==2.)base=vec3(.39,.246,.149);
        if(type==3.)base=vec3(.625,.462,.269);
        if(type==4.)base=vec3(.28,.29,.265);
        if(type==5.)base=vec3(.89,.826,.69);
        if(type==6.)base=vec3(.59,.277,.157);
        if(type==7.)base=vec3(.27,.262,.26);
        if(type==8.)base=vec3(.64,.626,.568);
        if(type==9.)base=vec3(.493,.335,.194);
        if(type==9.||type==3.){
          float line=coord.x*65.+grain*2.+.6*sin(coord.y*5.6);
          float stalk=abs(fract(line)-.5);
          float twigs=smoothstep(.0,.29,stalk)*(.55+.67*lines+.26*grain);
          base*=mix(.36+twigs, .9, smoothstep(.18,1.1,fwidth(line)));
        }
        if(type>=4.&&type<=8.){
          base*=.56+texture2D(rock,coord*.92).rgb*.92;
          if(type==6.){
            float row=floor(coord.y*13.);
            vec2 seams=abs(fract(coord*vec2(4.3,13.)+vec2(row*.5,0.))-.5);
            base*=.63+.51*smoothstep(.0,.04,min(seams.x,seams.y))+.1*grain;
          }
        }else base*=.43+.82*grain+.37*lines;
        color=base*(.59*shadeHue+light*lightHue*(.14+max(.0,dot(n,normalize(sunlight)))*1.24))*(1.-ao*.68);
      #endif
      #ifdef WATER
        vec2 ripple=texture2D(noiseTex,world.xz*vec2(.13,.57)+vec2(.011,.031)*clock).rg-.5;
        ripple+=.28*(texture2D(noiseTex,world.xz*vec2(.38,1.2)-vec2(.031,.046)*clock).rg-.5);
        vec3 n=normalize(vec3(.099*ripple.x,1.,.114*ripple.y));
        vec3 reflectionRay=reflect(ray,n);
        vec3 trees=skyHue*(.26+.5*noiseAt(world.xz*.14+ripple*.06));
        if(viewport.y>.0){
          vec2 pix=gl_FragCoord.xy/viewport;
          trees=texture2D(mirror,vec2(pix.x,1.-pix.y)+ripple*vec2(.014,.056)).rgb;
        }
        float angle=clamp(1.-abs(dot(ray,n)),0.,1.);
        float sparkle=pow(max(0.,dot(reflectionRay,normalize(sunlight))),180.);
        color=mix(waterTone*shadeHue*(.77+.36*ripple.x+.35*light),trees,.32+.61*angle*angle);
        color+=lightHue*sparkle*.75;
      #endif
      #ifdef STONE
        vec3 n=normalize(info), p=world;
        vec3 w=abs(n);w/=w.x+w.y+w.z;
        vec3 tex=texture2D(rock,p.xz*.7).rgb*w.y+texture2D(rock,p.yz*.7).rgb*w.x+texture2D(rock,p.xy*.7).rgb*w.z;
        float moss=smoothstep(.27,.76,(tex.g-tex.r)*1.9+n.y*.41+noiseAt(p.xz*.16)*.43)*(1.-.88*coord.x);
        vec3 base=mix(tex*vec3(.73,.79,.75),tex*vec3(.62,.83,.25),moss);
        color=base*mix(vec3(1.),stoneColor/.51,.82)*(shadeHue*vec3(.45,.56,.52)+light*lightHue*max(.08,dot(n,normalize(sunlight)))*1.42)*smoothstep(-.8,.65,coord.y);
      #endif
      #ifdef GROUND
        vec2 p=world.xz;
        float edge=smoothstep(.61,1.14,coord.x+(noiseAt(p*.47)-.5)*.55);
        vec3 earthColor=texture2D(earth,p*.44).rgb;
        vec3 sand=texture2D(path,p*.37).rgb*vec3(1.16,1.11,1.05);
        vec3 moss=mix(earthColor*vec3(.62,.76,.63),earthColor*vec3(.58,1.13,.46),smoothstep(.31,.89,noiseAt(p*.118)));
        sand*=mix(vec3(1.),soil/vec3(.73,.61,.45),.91);
        moss*=mix(vec3(1.),canes/vec3(.54,.72,.41),.61);
        vec3 base=mix(sand,moss,edge)*coord.y;
        float grass=texture2D(noiseTex,p*.26).b;
        color=base*(shadeHue*vec3(.57,.65,.59)+light*lightHue*vec3(1.32,1.23,.91)*max(.15,dot(normalize(info),normalize(sunlight))))*(1.-ao*.84);
        color*=.73+.41*grass;
      #endif
      #ifdef LITTER
        color=vec3(.48,.377,.18)*(.56*shadeHue+light*lightHue)*coord.x*(1.-ao*.62);
      #endif
      #if defined(BAMBOO) || defined(LEAF)
        if(biome==0.)color*=mix(vec3(1.13,1.06,.97),vec3(.94,1.,1.08),season);
      #endif
      #if defined(STONE) || defined(GROUND)
        if(biome==2.){
          // Residual snow collects on the shoulders of the trail and upward-facing rock.
          float snow=.75*noiseAt(world.xz*.106)+.25*noiseAt(world.xz*1.72);
          snow+=clamp(world.y*.019,-.055,.08)-.30*season;
          float cap=smoothstep(.51,.89,normalize(info).y);
          #ifdef GROUND
            cap*=edge;
          #else
            snow+=.085;
          #endif
          vec3 ice=vec3(.66,.72,.77)*shadeHue+light*lightHue*.41;
          color=mix(color,ice*(1.-.35*ao),cap*smoothstep(.55,.64,snow));
        }
        if(biome==11.){
          float wetness=smoothstep(.26,.64,noiseAt(world.xz*.19));
          float sheen=pow(1.-abs(dot(normalize(info),ray)),4.);
          color=mix(color*mix(.94,1.,season),skyHue,mix(.46,.08,season)*wetness*sheen);
        }
      #endif
      float height=smoothstep(-.3,.8,ray.y);
      vec3 haze=mix(skyHue*.72,skyHue,height);
      haze+=lightHue*(.13*pow(towards,3.)+.265*glare);
      float att=1.-exp(-dist*fog*(.58+min(.81,dist*.036)));
      if(biome==0.||biome==11.){
        // Sample a drifting bank of mist beyond the near field, leaving the trail clear.
        vec3 layer=cameraPosition+ray*min(dist*.63,14.);
        float wisps=noiseAt(layer.xz*.036+vec2(.0021,.0007)*clock);
        float low=1.-smoothstep(.54,2.94,abs(layer.y-.72-(wisps-.44)*1.8));
        float dawn=smoothstep(.76,.98,lightHue.g)*(1.-smoothstep(.8,.96,shadeHue.r));
        float mist=low*smoothstep(3.,14.,dist)*(.44+wisps);
        mist*=biome==0.?dawn*mix(.38,.14,season):mix(.25,.065,season);
        att+=mist*(1.-att);
        haze=mix(haze,skyHue*.89+shadeHue*.12,mist);
      }
      color=mix(color,haze,att);
      #ifdef SKY
        float clouds=noiseAt(ray.xz*.54/(max(ray.y,.0)+.23)+clock*.0017);
        color=skyHue*(.89+.24*clouds+ray.y*.17)+lightHue*(.29*glare+.52*pow(towards,70.));
      #else
        float reach=min(dist,23.);
        float beams=0.;
        float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        for(int i=0;i<9;i++){
          vec3 samplePos=cameraPosition+ray*(reach*(float(i)+jitter)/9.);
          vec2 proj=projectShadow(samplePos);
          float grad=texture2D(noiseTex,proj*.043,-1.1).r;
          beams+=smoothstep(.53,.715,grad)*shade(samplePos,proj);
        }
        color+=lightHue*vec3(1.,.94,.65)*(beams*.0055*reach)*(.19+glare*2.5+pow(towards,2.)*.36);
      #endif
      color+=lightHue*(.054*glare+.132*pow(towards,32.)+.61*pow(towards,181.));
      color*=bright;
      #ifndef WATER
        vec3 over=max(color-.77,vec3(.0));
        color+=over/(1.+4.2*over)-over;
      #endif
      color=(color-vec3(.31))*1.1+.31;
      gl_FragColor=vec4(color,1.);
    }`})
}
