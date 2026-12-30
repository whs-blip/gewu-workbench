import * as T from './three.js';

// Facades are measured in metres. Each tower shares the shader, with a different seed.
const cityVS=`
attribute vec3 style;
varying vec3 sw,wp;
varying vec2 st;
void main(){
  sw=style; st=uv; wp=position;
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
}`;
const haze=`
uniform float t;
uniform vec3 mist;
float hash(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
vec3 foggy(vec3 c,vec3 p){
  float d=length(p-cameraPosition);
  float k=d*(.00305+.0015*exp(-max(p.y,0.)*.023));
  vec3 f=mix(mist,vec3(.037,.108,.14),.53*smoothstep(0.,280.,p.y));
  f+=vec3(.012,.015,.016)*sin(p.y*.045+sin(p.x*.021+p.z*.031))*.38;
  float low=exp(-max(p.y,0.)*.016);
  float bank=.5+.5*sin(p.z*.013+sin(p.x*.021+t*.029)+p.y*.041);
  float port=smoothstep(60.,330.,p.z-p.x*.37);
  f+=low*bank*mix(vec3(.002,.013,.022),vec3(.046,.014,.005),port);
  float dilute=exp(-k*k-.00053*d);
  return mix(f,c,dilute);
}`;
const cityFS=haze+`
varying vec3 sw,wp;
varying vec2 st;
uniform sampler2D posters,signs;
float band(float p,float a,float b,float px){
  return smoothstep(a-px,a+px,p)-smoothstep(b-px,b+px,p);
}
// Project each lit aperture into a shallow room. Side walls, desks and
// ceiling lamps slide independently behind the fixed frame as the eye moves.
float interior(vec2 aperture,vec2 ray,float id,float px){
  vec2 travel=(.5-sign(ray)*(aperture-.5))/max(abs(ray),vec2(.001));
  float depth=min(1.,min(travel.x,travel.y));
  vec2 q=aperture+depth*ray;
  float ceiling=step(travel.y,min(1.,travel.x))*step(.5,q.y);
  float side=step(travel.x,min(1.,travel.y));
  float light=.31+.38*q.y+.14*depth-.13*side;
  light+=ceiling*(.14+1.5*band(depth,.41,.68,px)*band(q.x,.12,.88,px));
  light+=.57*band(q.y,.82,.91,px)*depth;
  float shelf=step(.53,id)*band(q.y,.24,.52,px)*band(q.x,.43,.84,px);
  float cabinet=step(.83,id)*band(q.x,.12,.3,px);
  light*=1.-.72*max(shelf,cabinet)*step(.99,depth);
  vec2 front=aperture+.19*ray;
  float desk=(1.-smoothstep(.21-px,.21+px,front.y))*step(.19,depth);
  float monitor=band(front.x,.16,.48,px)*band(front.y,.21,.42,px)*step(.36,id);
  return light*(1.-.84*max(desk,monitor));
}
// An adjacent block reflected in the wet glass. Projection follows the eye
// direction, not the facade UVs. Narrow light strips bleed across wet panes.
vec3 reflection(vec3 normal,vec3 eye,vec3 tangent,float streak,float seed,vec3 local){
  vec3 ray=reflect(-eye,normal);
  vec3 p=wp+ray*(34./max(.32,dot(eye,normal)));
  vec2 u=vec2(dot(p,tangent),p.y)+vec2(streak*.24,seed);
  vec2 g=u*vec2(.49,.31);
  vec2 aa=clamp(fwidth(st)*vec2(.63,.39),.025,.49);
  float win=band(fract(g.x),.14,.86,aa.x)*band(fract(g.y),.39,.87,aa.y);
  float row=hash(vec2(seed,floor(g.y)));
  float lamps=smoothstep(.69,.96,hash(floor(g))*.81+.19*row)*win;
  float strip=abs(fract(u.x*.017)-.55);
  float line=exp(-106.*strip)+.13*exp(-19.*strip);
  float signLight=band(fract(u.y*.013),.21,.69,.07);
  float sky=smoothstep(122.,180.,p.y);
  vec3 glitter=mix(local,vec3(1.,.46,.21),step(.73,row));
  vec3 reflected=glitter*(lamps*.068+.009*row)+local*.24*line*signLight;
  return mix(reflected,vec3(.044,.107,.144),sky);
}
void main(){
  vec3 col;
  float k=sw.x, seed=floor(sw.y*512.+.5)/512., v=floor(sw.z*512.+.5)/512.;
  if(k<1.5){
    vec3 eye=normalize(cameraPosition-wp);
    vec3 normal=normalize(cross(dFdx(wp),dFdy(wp)));
    vec3 tangent=vec3(normal.z,0.,-normal.x);
    vec2 precinct=floor(wp.xz/80.);
    float amber=step(precinct.x,-3.)*step(precinct.y,-1.);
    float red=step(3.,precinct.y)*step(-2.,precinct.x);
    float ice=step(2.,precinct.x)*(1.-red);
    vec3 local=mix(vec3(.21,.81,1.),vec3(1.,.53,.18),amber);
    local=mix(local,vec3(1.,.11,.06),red);
    float fresnel=pow(1.-clamp(dot(eye,normal),0.,1.),3.);
    vec2 px=clamp(fwidth(st),.001,.62);
    // Runoff and fine rain trails break up otherwise smooth specular bands.
    float strand=hash(vec2(floor(st.x*9.),seed));
    float rain=fract(st.y*.44+t*(.4+strand*.91)+strand*11.);
    float streak=(strand-.5)*(.29+.71*band(rain,.29,.91,.08))*(1.-smoothstep(.031,.18,px.x));
    float grime=hash(floor(st*vec2(2.2,.16))+seed)-.5;
    vec3 refl=reflection(normal,eye,tangent,streak,seed,local);
    if(k<.5){
      float rnd=fract(seed*.347),style=fract(.172*seed);
      vec2 grid=vec2(1.38+.97*rnd+.32*amber,2.85+style*.95+.36*red);
      vec2 g=(st+vec2(seed*8.,rnd*4.))/grid;
      vec2 cell=floor(g),f=fract(g),aa=px/grid;
      float floorId=hash(vec2(cell.y,seed));
      float b=hash(cell+seed);
      float bay=hash(vec2(floor(g.x*.22),seed));
      float service=step(.91,floorId);
      float tall=max(ice,step(.59,style));
      float sill=.34-.19*tall+.16*service;
      float jamb=.068+.06*amber+.028*step(.7,bay);
      float frame=band(f.x,jamb,1.-jamb,aa.x)*band(f.y,sill,.916,aa.y);
      float mullion=band(f.x,.482,.519,aa.x)*(1.-tall*.87);
      float beam=band(fract(g.x*.2),.016,.051,aa.x*.2);
      float lit=step(.88,b*.82+floorId*.26+bay*.074);
      if(style>.73)lit=step(.74,floorId*.54+b*.49);
      vec3 metal=mix(vec3(.004,.009,.014),vec3(.013,.03,.041),bay*.41+.35*floorId);
      metal*=.82+.35*v+grime*.17+streak*.32;
      metal+=vec3(.014,.027,.032)*band(f.y,.076,.098,aa.y);
      metal*=1.-.58*band(f.y,.11,.138,aa.y);
      metal+=local*.032*band(f.x,jamb-.032,jamb-.012,aa.x);
      if(style<.3||red>.5)metal+=local*.16*step(.85,floorId)*band(f.y,.058,.116,aa.y);
      vec3 pane=vec3(.003,.009,.016)+refl*(.51+.47*fresnel+.37*streak)+local*(.006+.008*b);
      pane+=vec3(.04,.071,.083)*max(0.,streak-.2);
      vec3 room=mix(vec3(.43,.78,1.),vec3(1.,.57,.24),smoothstep(.31,.69,hash(vec2(seed+122.,cell.y+floor(cell.x*.26)))+.31*amber-.25*ice));
      float id=hash(cell+7.);
      float intensity=(.23+1.1*pow(hash(cell+3.),4.))*(.47+.57*floorId);
      float inside=.57;
      if(lit>.5 && frame>.01 && aa.x<.22){
        vec2 aperture=(f-vec2(jamb,sill))/vec2(1.-2.*jamb,.916-sill);
        vec2 ray=-vec2(dot(eye,tangent),eye.y)*vec2(1.35,1.05)/max(.2,dot(eye,normal));
        inside=interior(aperture,ray,id,aa.y);
        float blind=step(.68,id)*smoothstep(.45,.5,aperture.y);
        inside*=1.-blind*(.46+.31*sin(st.y*52.)*(1.-smoothstep(.015,.069,px.y)));
      }
      pane+=room*lit*intensity*inside*(1.-.64*fresnel)*(1.-.55*service);
      col=mix(metal,pane,frame*(1.-mullion)*(1.-.93*beam));
      col*=.6+.4*smoothstep(.0,3.4,wp.y);
    }else{
      // Ribbed aluminium service decks and maintenance grilles.
      vec2 a=st*vec2(.52,.73);
      vec2 joint=abs(fract(a+.5)-.5);
      vec2 seam=smoothstep(vec2(.005),.022+.46*px,joint);
      float panel=hash(floor(a)+seed);
      float vent=step(.79,panel)*band(fract(a.x),.13,.87,px.x)*band(fract(a.y),.21,.79,px.y);
      float rib=.45+.34*sin(65.*st.y)*(1.-smoothstep(.012,.068,px.y));
      col=vec3(.009,.016,.024)*v*(.67+.57*panel+.26*streak+.24*grime);
      col+=refl*(.13+.36*fresnel);
      col*=mix(.49,1.,seam.x*seam.y)*(1.-vent*rib);
      col+=local*.022*band(joint.y,.023,.036,px.y)*(.16+panel);
      if(abs(normal.y)>.7)col+=vec3(.013,.028,.036)*(.15+.66*fresnel);
    }
  }else if(k<2.5){
    col=sw.y<.5?vec3(.10,1.04,1.31):sw.y<1.5?vec3(2.25,.136,.064):sw.y<2.5?vec3(1.45,.68,.24):vec3(.76,1.32,1.55);
    col*=v;
    if(seed>3.5)col=vec3(4.,.038,.01)*(.25+1.7*pow(max(0.,sin(t*2.7+wp.z)),12.));
  }else{
    vec2 uv1=st;
    float line=fract(t*.11+v*.134);
    float flicker=step(.997,hash(vec2(floor(t*9.),v)));
    uv1.x=clamp(uv1.x+.027*flicker*sin(floor(uv1.y*28.)),0.,1.);
    if(k<3.5){
      uv1=vec2((seed+.019+.962*uv1.x)*.25,.009+.982*uv1.y);
      col=texture2D(posters,uv1).rgb;
      col=col*vec3(1.01,1.21,1.34)+vec3(.007,.019,.025);
    }else{
      uv1.x=(seed+.014+.972*uv1.x)*.125;
      col=texture2D(signs,uv1).rgb*2.;
    }
    float led=sin(st.y*1450.)*max(0.,1.-320.*fwidth(st.y));
    col*=.92+.22*led+.10*exp(-41.*abs(st.y-line));
    col+=vec3(.07,.22,.24)*exp(-460.*abs(st.y-line));
  }
  gl_FragColor=vec4(foggy(col,wp),1.);
}`;

function signAtlas(){
  const a=document.createElement('canvas');a.width=1536;a.height=1024;
  const c=a.getContext('2d');
  const words=['夜航電台','極光旅社','雲端市集','霧港映畫','深海集團','東方製藥','空中交通','星際列車'];
  const colors=['#f8462d','#75eaff','#ff9363','#e4faff','#9ce8ef','#fa5544','#fff0c7','#5afaff'];
  const sym=['FM . 88','AURORA','MARKET','CINEMA','OCEAN','LAB . 6','METRO','ORBIT'];
  for(let i=0;i<8;i++){
    c.save(); c.translate(i*192,0);
    c.fillStyle=i%3===0?'#260f13':'#071c27'; c.fillRect(0,0,192,1024);
    c.fillStyle=c.strokeStyle=colors[i]; c.lineWidth=3;
    c.strokeRect(8,10,176,1004); c.textAlign='center';
    c.font='bold 27px monospace'; c.fillText(sym[i],96,977);
    c.beginPath();c.arc(96,100,52,0,Math.PI*2);c.stroke();
    for(let j=0;j<3;j++){c.beginPath(); c.moveTo(57+21*j,120);c.lineTo(79+21*j,77);c.lineTo(92+21*j,77);c.lineTo(70+21*j,120);c.fill()}
    c.font='900 150px sans-serif';c.shadowColor=colors[i];c.shadowBlur=9;
    Array.from(words[i]).forEach((s,j)=>c.fillText(s,96,336+j*179));
    c.restore();
  }
  const tex=new T.CanvasTexture(a);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
}
export function makeCity(scene,poster){
  let seed=38627;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const time={value:0},mist={value:scene.fog.color};
  const mat=new T.ShaderMaterial({uniforms:{t:time,mist,posters:{value:poster},signs:{value:signAtlas()}},vertexShader:cityVS,fragmentShader:cityFS,side:T.DoubleSide});
  let positions=[],uv=[],style=[],idx=[];
  const blocks=[],bridges=[],obstacles=[];
  function face(x,z,X,Z,b,h,k,s,v=1){
    const i=positions.length/3,w=k>2?1:Math.hypot(X-x,Z-z),l=k>2?1:h;
    positions.push(x,b,z, X,b,Z, X,b+h,Z, x,b+h,z);
    uv.push(0,0,w,0,w,l,0,l);
    for(let a=0;a<4;a++)style.push(k,s,v);
    idx.push(i,i+1,i+2,i,i+2,i+3);
  }
  function top(x,z,w,d,y,k,s,v){
    const i=positions.length/3;
    positions.push(x-w,y,z+d,x+w,y,z+d,x+w,y,z-d,x-w,y,z-d);
    uv.push(0,0,2*w,0,2*w,2*d,0,2*d);for(let a=0;a<4;a++)style.push(k,s,v);
    idx.push(i,i+1,i+2,i,i+2,i+3);
  }
  function box(x,z,w,d,b,h,k,s,v=1,ch=0){
    const p=ch?[[x-w+ch,z+d],[x+w-ch,z+d],[x+w,z+d-ch],[x+w,z-d+ch],[x+w-ch,z-d],[x-w+ch,z-d],[x-w,z-d+ch],[x-w,z+d-ch]]:[[x-w,z+d],[x+w,z+d],[x+w,z-d],[x-w,z-d]];
    p.forEach(([a,bz],i)=>{
      const [u,vz]=p[(i+1)%p.length];
      face(a,bz,u,vz,b,h,k,s,v*(k>0?1:(.68+.32*Math.abs(a-u)/Math.hypot(a-u,bz-vz))));
    });
    if(!ch)top(x,z,w,d,b+h,k===0?1:k,s,k===0?1.4:v);
    else{
      const n=positions.length/3;
      p.forEach(([a,bz])=>{positions.push(a,b+h,bz);uv.push(a,bz);style.push(k===0?1:k,s,k===0?1.33:v)});
      for(let i=1;i<7;i++)idx.push(n,n+i,n+i+1);
    }
  }
  // Tie the chamfered corners to the projecting decks. The diagonal steel
  // sections stay tucked under the deck lip, clear of the flight corridors.
  function braces(x,z,w,d,h,chamfer,n,seed){
    const span=chamfer*.46,dy=h/(n+1);
    for(const a of [-1,1])for(const b of [-1,1]){
      const cx=x+a*(w-chamfer*.5+.53),cz=z+b*(d-chamfer*.5+.53);
      for(let j=0;j<=n;j++){
        const offset=j%2?span:-span, i=positions.length/3;
        for(const f of [offset-.21,offset+.21,-offset+.21,-offset-.21]){
          positions.push(cx+a*f,(j+(f*offset<0?1:0))*dy,cz-b*f);
          style.push(1,seed,2.4);
        }
        uv.push(0,0,.6,0,.6,dy,0,dy);
        idx.push(i,i+1,i+2,i,i+2,i+3);
      }
    }
  }
  function posterBoard(x,z,y,w,h,angle,n,kind=3){
    const a=Math.cos(angle),b=-Math.sin(angle);
    for(let u=-.44;u<.5;u+=.22)obstacles.push({x:x+a*w*u,z:z+b*w*u,b:y-h*.5,h:y+h*.5,w:w*.095,d:w*.095});
    function stripe(l,r,y0,hh,k,s,v,ofs=0){
      face(x+a*l-b*ofs,z+b*l+a*ofs,x+a*r-b*ofs,z+b*r+a*ofs,y0,hh,k,s,v);
    }
    stripe(-w*.53,w*.53,y-h*.517,h*1.034,1,0,.85,-.21);
    stripe(-w*.5,w*.5,y-h*.5,h,kind,n,rand()*91);
    for(const j of [-1,1]){
      stripe(w*.516*j-.15,w*.516*j+.15,y-h*.51,h*1.02,1,n,1.3,-.09);
      for(let a=0;a<4;a++)stripe(w*.51*j-.19,w*.51*j+.19,y-h*.43+a*h*.28,.55,1,n,2.1,.035);
      stripe(-w*.518,w*.518,y+j*h*.509,.095,2,n%2,1.1);
      stripe(w*.514*j-.08,w*.514*j+.08,y-h*.438,h*.875,2,n%2,.49);
    }
  }
  function flush(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setAttribute('style',new T.Float32BufferAttribute(style,3));g.setIndex(idx);
    scene.add(new T.Mesh(g,mat)); positions=[];style=[];uv=[];idx=[];
  }
  for(let u=-12;u<12;u+=4)for(let r=-12;r<12;r+=4){
    for(let i=u;i<u+4;i++)for(let j=r;j<r+4;j++){
      const x=i*80+40,z=j*80+40,side=x<0?1:-1;
      const hero=Math.abs(x)===40&&Math.abs(z)<=40;
      const core=Math.max(Math.abs(i+.5),Math.abs(j+.5))<9;
      let w=19+rand()*9,d=19+rand()*9,h=43+rand()*117+(rand()>.87?66:0);
      if(Math.abs(x+160)===40&&Math.abs(z)===40)w=15.5;
      if(hero){w=17.5;d=18.7;h=z>0?(x<0?164:135):x>0?182:145}
      const chamfer=hero?6:2+rand()*5,s=rand()*81;
      let neon=rand()<.21?1:rand()<.17?2:0;
      if(x<-200&&z<0)neon=2;
      if(z>260&&x>-200)neon=1;
      // Keep consuming the seeded stream for the two bespoke waterfront lots.
      const reserved=Math.abs(x)===40&&z===120;
      const arrays=reserved?[positions,uv,style,idx,blocks,bridges,obstacles]:null;
      const lengths=arrays?.map(a=>a.length);
      blocks.push({x,z,w,d,h,openRoof:core&&!hero&&(i*5+j*3)%13!==0});
      box(x,z,w,d,-3,h+3,0,s,1,chamfer);
      if(!core)continue;
      // Projecting service decks, spandrels and light coves break up the wall scale.
      const n=Math.floor(h/(14+rand()*28));
      for(let a=0;a<=n;a++){
        const y=h*(1-a/(n+1));
        box(x,z,w+.75,d+.75,y-2.5,2.65,1,s,1.16,chamfer);
        if(a===0||rand()>.52)box(x,z,w+.79,d+.79,y-.52,.17,2,neon,.54+rand()*.45,chamfer);
        if(a===0||rand()>.65)box(x,z,w+.3,d+.3,y-3.02,.27,1,s,1.28,chamfer);
      }
      for(const a of [-1,1]){
        if(!hero)box(x+w*a,z+d-chamfer-1.2,1,1.4,0,h+1.12,1,s,1.27);
        if(rand()>.55&&!hero)box(x+(w+1.04)*a,z+d-chamfer-1.2,.074,.11,h*.31,h*.62,2,neon,.75);
        if(!hero||a!==side)box(x+w*.48*a,z,w*.14,d+1.13,0,h,1,s,.62);
      }
      if(!hero&&(x<-200&&z<0||s<11))braces(x,z,w,d,h,chamfer,n,s);
      // Rooftop plant and communication masts.
      const tier=rand()*17+3;
      obstacles.push({x,z,w:w*.68,d:d*.66,h:h+tier+4,b:h});
      box(x,z,w*.68,d*.66,h,tier,0,s+9,1,3);
      box(x,z,w*.68+.4,d*.66+.4,h+tier,1.3,1,s,1,3);
      if(!hero&&s>43){
        // Cornice lighting and banks of rooftop heat exchangers.
        box(x,z,w*.68+.44,d*.66+.44,h+tier+.17,.14,2,neon,.91,3);
        for(let f=-2;f<=2;f++)
          box(x+f*3,z+d*.41,1.24,1.86,h+tier+1.22,1.49+.23*f,1,s+f,1.6);
      }
      for(let a=0;a<3;a++){
        const X=x+(a-1)*w*.36,Z=z+rand()*9-5,H=tier+rand()*7+1;
        box(X,Z,2+rand(),3,h,H,1,s,1.4);
        if(rand()>.38){
          const b=rand()*28+5;
          obstacles.push({x:X,z:Z,w:.32,d:.32,h:h+H+b,b:h+H});
          box(X,Z,.23,.23,h+H,b,1,s,1.2);
          box(X,Z,.32,.32,h+H+b,.45,2,4,1);
        }
      }
      if(!hero&&(i*5+j*3)%13===0){
        // Stacked observation decks crown the taller buildings.
        const layers=3+Math.floor(s%4);
        for(let k=0;k<layers;k++){
          const y=h+tier+1+k*6,rad=w*(.64-.064*k);
          box(x,z,rad,rad,y,5.5,0,s+k,1,rad*.52);
          box(x,z,rad+3,rad+3,y+4.75,1.2,1,s,1.7,rad*.58);
          box(x,z,rad+3.1,rad+3.1,y+5.13,.21,2,neon,1.5,rad*.58);
        }
        const cap=h+tier+layers*6;
        box(x,z,.48,.48,cap,18,1,s,1.5);
        box(x,z,.56,.56,cap+17,1.34,2,4);
        obstacles.push({x,z,w:w*.69,d:w*.69,h:cap+1,b:h},{x,z,w:.5,d:.5,b:cap,h:cap+18});
      }
      if(hero){
        for(const sign of [-1,1]){
          const X=x+side*(w+1.75),Z=z+sign*(d-6.6);
          if(sign===1)continue;
          box(X,Z,.7,.84,1,h-3,1,s,1.22);
          for(let a=0;a<8;a++){
            box(X+.78*side,Z,.093,.13,6+a*17,8,2,sign===1?0:1,.61);
          }
        }
        continue;
      }
      if(rand()<.54){
        const type=rand()<.55?3:4,ss=rand()<.5?-1:1;
        let hh=Math.min(h*.73,26+rand()*31);
        const ww=type===3?hh*.40:hh*.18;
        const y=hh*.55+rand()*(h-hh*1.1);
        const f=rand()>.5;
        posterBoard(f?x+ss*(w+1.58):x,f?z:z+ss*(d+1.58),y,ww,hh,f?ss*Math.PI*.5:ss>0?0:Math.PI,Math.floor(rand()*(type===3?4:8)),type);
      }
      if(rand()>.78){
        const y=18+rand()*Math.min(87,h-22);
        if(Math.abs(x)>80&&Math.abs(z)>60&&!(x===-120&&z===120)){
          const X=x+40;
          box(X,z,24,3.3,y,3.5,1,0,1.29);
          box(X,z,24,3.36,y+.6,.22,2,neon,1.1);
          box(X,z,24,3.38,y+3.4,.09,2,3,.48);
          top(X,z,24,3.3,y,1,0,.52);
          bridges.push({x:X,z,w:24,d:3.3,h:y+3.6,b:y});
        }
      }
      if(reserved)arrays.forEach((a,k)=>a.length=lengths[k]);
    }
    flush();
  }
  // The arrival boulevard.
  posterBoard(-21.4,53,76.2,17.8,43.5,.82,0);
  posterBoard(20.6,53.2,80.5,6.8,37,-.86,0,4);
  posterBoard(20.2,-24,79,21,53,-.91,2);
  posterBoard(-17,-35,96,8,47,1.32,1,4);
  posterBoard(-19,-34,44,17,39,1.47,3);
  posterBoard(19.6,32,40,14,33,-1.54,1);
  for(const [z,y] of [[40,51],[-40,112],[-120,46],[-200,124]]){
    box(0,z,26,3,y,2.9,1,0,1.28);top(0,z,26,3,y,1,0,.64);
    box(0,z,26,3.22,y+.29,.14,2,0,.98);
    for(const dir of [-1,1])box(0,z+dir*3.17,26,.065,y+2.96,.14,2,1,.74);
    for(let i=-10;i<11;i++)box(i*2,z,.07,3.22,y,3.35,1,0,1.7);
    bridges.push({x:0,z,w:26,d:3.2,h:y+3.5,b:y});
  }
  flush();
  const sky=new T.Mesh(new T.SphereGeometry(1480,32,18),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{t:time,mist},vertexShader:`
    varying vec3 dir;
    void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:haze+`
    varying vec3 dir;
    float noise(vec2 a){vec2 p=floor(a),f=fract(a);f=f*f*(3.-2.*f);return mix(mix(hash(p),hash(p+vec2(1.,0.)),f.x),mix(hash(p+vec2(0.,1.)),hash(p+1.),f.x),f.y);}
    void main(){
      vec3 d=normalize(dir);
      float h=max(.02,d.y);
      vec2 p=d.xz/(h+.115)+vec2(t*.003,-t*.0009);
      p+=.51*vec2(noise(p*.96),noise(p*1.15+18.));
      p.y*=1.36;
      float n=noise(p*1.7)*.61+noise(p*4.2)*.23+noise(p*12.)*.12+noise(p*32.)*.04;
      float shroud=smoothstep(.29,.82,n);
      vec3 col=mix(vec3(.022,.073,.104),vec3(.003,.009,.019),smoothstep(-.06,.92,h));
      col+=vec3(.042,.013,.005)*smoothstep(-.32,.83,d.z-d.x*.59)*exp(-h*3.8);
      col*=1.-.37*shroud;
      col+=vec3(.069,.14,.172)*max(0.,n-.39)*smoothstep(.03,.32,h);
      col+=vec3(.017,.032,.04)*noise(p*55.+t*.011)*shroud*smoothstep(.16,.52,h);
      float moon=distance(d,normalize(vec3(-.35,.51,-1.)));
      col+=vec3(.56,.83,1.)*(.08*exp(-5.*moon)+.15*exp(-22.*moon)+.72*(1.-smoothstep(.049,.051,moon)))*(1.-.81*shroud);
      col+=vec3(.041,.073,.103)*exp(-3.2*moon)*(1.-.69*shroud);
      col+=vec3(.013,.032,.039)*exp(-14.*abs(d.y));
      col=mix(mist,col,smoothstep(-.25,.085,d.y));
      gl_FragColor=vec4(col,1.);
    }`}));
  sky.renderOrder=10;scene.add(sky);
  return {blocks,bridges,obstacles,update(t,p){time.value=t;sky.position.copy(p)}};
}
