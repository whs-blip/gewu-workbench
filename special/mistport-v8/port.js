import * as T from './three.js';
import {makeLounge} from './lounge.js';
import {makeAtlas} from './atlas.js';
const V=T.Vector3;
const brass=0xae7842,steel=0x415566,black=0x16202a,ice=0x51e4ff,honey=0xffaf63;
const VS=`
  varying vec3 p,n,col; varying float surface;
  attribute vec4 finish;
  void main(){
    p=(modelMatrix*vec4(position,1.)).xyz; n=mat3(modelMatrix)*normal;
    col=finish.xyz;surface=finish.w;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`;
const basics=`
  uniform sampler2D atlas;
  uniform float clockTime;
  varying vec3 p;
  float rnd(vec2 q){
    vec3 a=fract(q.xyx*vec3(.1031,.103,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  vec3 materialUV(vec2 st,float slot){
    vec2 offset=vec2(mod(slot,2.),1.-floor(slot*.5));
    vec2 uv=(.012+.976*abs(fract(st*.5)*2.-1.)+offset)*.5;
    return textureGrad(atlas,uv,dFdx(st)*.48,dFdy(st)*.48).rgb;
  }
  vec3 lightColor(float s){
    return s>0.?vec3(1.,.43,.16):vec3(.12,.52,1.);
  }
`;
const walls=basics+`
  varying vec3 n,col;varying float surface;
  void main(){
    vec3 v=cameraPosition-p; float d=length(v);v/=max(d,.01);
    vec3 a=abs(n);vec2 st=a.y>.6?p.xz:a.z>.6?p.xy:p.zy;
    vec3 rgb;
    float x=abs(p.x),h=p.y-70.,z=abs(p.z-120.);
    vec3 tint=lightColor(p.x);
    if(surface<0.)rgb=col*(-surface);
    else if(surface>4.5){
      vec2 g=st/vec2(1.36,3.35),f=fract(g);
      float lamp=rnd(floor(g)+floor(p.x/22.));
      float panels=step(.065,f.x)*step(.2,f.y)*step(f.y,.85);
      rgb=vec3(.007,.015,.024)*(.75+.65*lamp)+vec3(.007,.032,.043)*panels+
        mix(vec3(1.,.56,.29),vec3(.4,.8,1.),rnd(floor(g.yy)))*pow(lamp,12.)*.76*panels;
    }else{
      vec3 albedo=materialUV(st/4.,surface);
      float glow=exp(-.34*abs(x-16.)-.21*z);
      float fres=pow(1.-clamp(abs(dot(n,v)),0.,1.),4.);
      vec3 r=reflect(-v,normalize(n));
      float k=.55+.38*cos(st.y*2.)+.12*sin(st.x*2.3);
      float wet=surface==0.?1.:.24;
      float sheen=.36*pow(max(.0,abs(r.y)),9.)+.56*pow(max(0.,abs(r.x)),14.);
      float inside=step(15.5,x)*step(x,38.5)*step(z,11.);
      vec3 l=mix(vec3(.42,.6,.78),tint*.85+vec3(.22),inside)*(.48+.5*max(n.y,0.)+.13*abs(n.x));
      rgb=col*(surface==0.?(.63+albedo*4.5):(.26+albedo*5.))*(l+tint*(glow*1.85+.1));
      rgb+=tint*((.033+.11*fres)*k+sheen*(.09+.23*glow))*wet;
      rgb+=vec3(.038,.09,.14)*fres;
      rgb*=.42+.58*smoothstep(0.,.58,abs(h));
    }
    gl_FragColor=vec4(mix(rgb,vec3(.009,.041,.061),1.-exp(-.000012*d*d)),1.);
  }`;
const deckShader=basics+`
  uniform mat4 projector;
  uniform sampler2D reflected;
  uniform float shine;
  void main(){
    vec2 q=p.xz-vec2(0.,120.);
    float x=abs(q.x),z=abs(q.y);
    float room=step(16.,x);
    vec3 tint=lightColor(p.x);
    vec2 uv=q/6.4;
    vec3 a=materialUV(uv,room*2.);
    vec3 eye=cameraPosition-p;
    float d=length(eye);eye/=d;
    vec2 f=fract(q*.8333+.5),seam=min(f,1.-f);
    float bevel=smoothstep(.0,.006,min(seam.x,seam.y));
    vec2 ruv=q*1.87;
    vec2 id=floor(ruv);
    float r=rnd(id);
    vec2 off=fract(ruv)-.21-.58*vec2(r,rnd(id+7.));
    float dist=length(off);
    float ripple=dist-.27*fract(r+clockTime*1.34);
    vec2 splash=off/max(.001,dist)*sin(ripple*74.)*exp(-1300.*ripple*ripple)*(1.-room);
    float tex=a.r*.3+a.g*.7;
    vec2 bump=.014*vec2(dFdx(tex),dFdy(tex))+.0042*splash;
    bump+=.0009*vec2(sin(q.x*97.+q.y*78.),cos(q.y*123.+q.x*86.));
    float gloss=mix(.48+.31*smoothstep(.01,.07,tex),.41,room);
    vec3 col=a*mix(vec3(.46,.72,.91),tint*1.15+.16,room);
    vec3 ray=reflect(-eye,vec3(0.,1.,0.));
    vec3 light=tint*(.013+.135*exp(-.28*abs(x-16.)-.28*z)+room*.019);
    light+=vec3(.26,.57,.7)*exp(-2.*abs(z-8.))*(1.-room);
    float rad=length(q);
    if(room<.5){
      float line=min(abs(rad-5.88),abs(rad-6.14));
      float paint=1.-smoothstep(.04,.075,line);
      if(x>6.15&&x<15.7){
        float m=fract(x*.77);
        paint+=float(abs(z-1.5)<.045);
        paint+=float(z<.37&&abs(m+.52*z-.63)<.05);
      }
      col+=paint*(.18+tex*3.)*mix(vec3(.68,.89,.89),tint,step(6.15,x));
      col+=vec3(.08,.55,.69)*exp(-11.*abs(rad-6.3));
      col+=tint*.13*exp(-4.*abs(z-1.77))*smoothstep(6.,9.,x);
    }
    col+=light;
    if(shine>.0){
      vec4 vp=projector*vec4(p,1.);
      vec2 sampleUV=vp.xy/vp.w*.5+.5;
      vec2 e=min(sampleUV,1.-sampleUV);
      float border=smoothstep(0.,.06,min(e.x,e.y));
      sampleUV+=bump*(.42+.65*room+.55*tex);
      vec2 spread=vec2(.0014,.002)*(.67+room);
      vec3 ref=texture2D(reflected,sampleUV).rgb*.44+
        .14*(texture2D(reflected,sampleUV+spread).rgb+texture2D(reflected,sampleUV-spread).rgb+
          texture2D(reflected,sampleUV+vec2(-spread.x,spread.y)).rgb+texture2D(reflected,sampleUV+vec2(spread.x,-spread.y)).rgb);
      col+=ref*gloss*(.31+.83*pow(1.-max(eye.y,0.),2.))*border*shine;
    }
    col+=.011*length(splash);
    col*=mix(1.,bevel*.53+.47,room);
    col*=.35+.65*smoothstep(0.,.85,abs(x-16.)+max(0.,2.-z));
    col*=.44+.56*smoothstep(.01,1.45,38.-x);
    col*=1.-.89*exp(-.43*q.x*q.x-.19*q.y*q.y);
    col+=vec3(.65,.025,.005)*exp(-1.3*abs(q.y-3.1)-.54*x);
    gl_FragColor=vec4(mix(col,vec3(.009,.041,.061),1.-exp(-.000012*d*d)),1.);
  }`;
const glassFS=basics+`
  varying vec3 n;
  void main(){
    vec3 dir=normalize(cameraPosition-p);
    vec2 st=vec2(abs(n.x)>.5?p.z:p.x,p.y)*vec2(21.,16.);
    vec2 grid=floor(st);
    float water=rnd(grid);
    float drops=length(fract(st)-.21-.58*vec2(water,rnd(grid+1.)));
    float bead=(1.-smoothstep(.04,.13,drops))*step(.53,water);
    float rainline=pow(.5+.5*sin(st.x*.71),72.)*pow(.5+.5*sin(st.y*.048+clockTime*1.5+floor(st.x*.113)),8.);
    float fres=pow(1.-abs(dot(n,dir)),3.);
    vec3 sheen=mix(vec3(.037,.117,.17),lightColor(p.x)*.48,smoothstep(.0,.9,abs(dir.y)));
    gl_FragColor=vec4(sheen+.57*bead+.28*rainline,.12+fres*.41+bead*.48+rainline*.23);
  }`;

// Fixed architectural elements share buffers and a world-space material atlas.
function batch(parent,mat){
  const points=[],norm=[],finish=[],idx=[];
  const cube=new T.BoxGeometry();
  function box(x,y,z,w,h,d,c,s=0){
    const base=points.length/3,clr=new T.Color(c);
    const {position,normal}=cube.attributes;
    for(let i=0;i<position.count;i++){
      points.push(x+position.getX(i)*w,y+position.getY(i)*h,z+position.getZ(i)*d);
      norm.push(normal.getX(i),normal.getY(i),normal.getZ(i));
      finish.push(clr.r,clr.g,clr.b,s);
    }
    for(const q of cube.index.array)idx.push(q+base);
  }
  function end(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
    g.setAttribute('finish',new T.Float32BufferAttribute(finish,4));g.setIndex(idx);
    parent.add(new T.Mesh(g,mat));cube.dispose();
  }
  return {box,end};
}

function placard(parent,x,y,z,dir,title,sub,color,w,h){
  const cv=document.createElement('canvas');cv.width=1024;cv.height=256;
  const g=cv.getContext('2d');g.fillStyle='#080e16';g.fillRect(0,0,1024,256);
  g.textAlign='center';g.fillStyle=color;g.shadowColor=color;g.shadowBlur=14;
  g.font='600 117px "PingFang SC",sans-serif';g.fillText(title,512,139);
  g.shadowBlur=6;g.font='500 45px Arial';g.fillText(sub,512,215);
  const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,color:new T.Color(1.9,1.9,1.9)}));
  mesh.position.set(x,y,z);mesh.rotation.y=dir;parent.add(mesh);
}

export function makePort(scene,atlas,water){
  const center=new T.Group();center.position.set(0,70,120);scene.add(center);
  const clockTime={value:0},reflect={value:0},u={clockTime,atlas:{value:atlas}};
  const wall=new T.ShaderMaterial({vertexShader:VS,fragmentShader:walls,uniforms:u});
  const glass=new T.ShaderMaterial({vertexShader:VS,fragmentShader:glassFS,uniforms:u,transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true});
  const solid=batch(center,wall),windowBatch=batch(center,glass),box=solid.box;
  const floors=new T.Group();center.add(floors);
  const ground=new T.ShaderMaterial({uniforms:{...u,shine:reflect,projector:water.projector,reflected:water.reflected},vertexShader:`
    varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,fragmentShader:deckShader});
  const floor=(x,w,d)=>{
    let plane=new T.Mesh(new T.PlaneGeometry(w,d),ground);
    plane.rotation.x=-Math.PI/2;plane.position.x=x;floors.add(plane);
  };
  const colliders=[{x:0,z:120,b:67.8,h:71.3,w:16,d:8.5}];
  const stops=[],doors=[];
  floor(0,32,17);
  box(0,-1.04,0,33,2.03,17,black);
  for(const k of [-1,1]){
    const color=k>0?honey:ice;
    const x=k*27,side=new T.Group();
    side.position.x=x;center.add(side);floor(x,22,22);
    colliders.push({x,z:120,b:0,h:158,w:11.2,d:11.5});
    // Tall facade above a floor-to-ceiling glass observation room.
    box(x,-35.59,0,22,71.1,22,0x172f39,5);
    box(x,81.25,0,22,149.5,22,0x172f39,5);
    for(let a=-6;a<15;a++){
      const y=a<0?10.1*a:7.1+a*10.1;
      box(x,y,0,22.73,1.11,22.73,black);
      if(a%2===0)box(x,y+.39,0,22.77,.09,22.77,color,-.91);
    }
    box(x,6.52,0,22.6,.23,22.6,steel,3);
    box(k*37.9,3.25,0,.26,6.5,22,k>0?0xc4a281:steel,k>0?1:3);
    for(const s of [-1,1]){
      const v=s*11;
      box(x,3.21,v,22,.47,.28,black);
      for(const a of [0,6.25]){
        box(x,a+.07,v,22,.2,.4,brass);box(x,a+.21,v,.02+22,.06,.43,color,-1.4);
      }
      for(let j=-10;j<=10;j+=2.5)box(x+j,3.2,v,.12,6.4,.35,black);
      windowBatch.box(x,3.25,v,22,6.5,.035,black);
      box(x,3.22,s*10.6,22,.036,.13,brass);
      box(k*16,3.25,s*6.62,.49,6.5,8.74,0x968772,k>0?1:3);
      for(let j=0;j<26;j++)
        box(k*16,3.24,s*(2.65+j*.307),.57,6.5,.082,j%6===0?brass:black);
      for(const j of [2.39,7.1,10.63]){
        box(k*16,3.25,s*j,.82,6.5,.3,black);
        box(k*16,3.25,s*j,.845,6.08,.039,color,-1.77);
      }
      // Recessed brass jambs and glazed motorised doors.
      box(k*16,1.98,s*2.21,.54,4.04,.19,brass);
      const pivot=new T.Group();center.add(pivot);pivot.position.set(k*16,0,0);
      const moving=batch(pivot,wall),glazing=batch(pivot,glass);
      glazing.box(0,1.96,s*1.075,.038,3.91,2.15,black);
      for(let j of [.052,2.108])moving.box(0,1.96,s*j,.102,3.92,.096,brass);
      for(let a of [.1,1.18,3.85])moving.box(0,a,s*1.075,.094,a===1.18?.026:.16,2.15,color,a===1.18?-.71:0);
      moving.end();glazing.end();doors.push({pivot,k,s});
      for(const j of [1.96,5.41,9.48]){
        box(x,6.27,s*j,21.5,.21,.13,brass);
        box(x,6.14,s*j,21.5,.06,.068,color,-1.9);
      }
      for(let j=0;j<17;j++){
        const start=16.5+j*1.31;
        box(k*start,6.32,s*5.5,.17,.18,10.9,black);
        if(j%3===1)box(k*start,6.14,s*7.6,.42,.12,.42,color,-2.3);
      }
      box(k*13.76,2.63,s*5.4,.44,5.27,.44,steel);
      box(k*13.76,2.61,s*5.4,.455,4.81,.13,color,-1.64);
      stops.push({x:k*13.76,z:s*5.4,w:.3,d:.3});
      box(k*13.68,5.25,s*5.32,5,.37,.18,brass);
      box(k*13.6,4.94,s*5.16,5,.095,.086,color,-1.8);
      box(k*15,2,s*2.35,.19,4.21,.18,color,-2.3);
      stops.push({x:k*15,z:s*2.35,w:.16,d:.16});
    }
    box(k*16,5.21,0,.67,2.45,4.57,black);
    box(k*13.9,5.49,0,5.1,.44,10.9,black);
    box(k*11.38,5.44,0,.15,.46,10.86,brass);
    box(k*11.28,5.32,0,.052,.052,10.88,color,-1.65);
    box(k*11.38,4.5,0,.19,1.68,7.64,black);
    placard(center,k*11.27,4.5,0,-k*Math.PI*.5,k>0?'琥 珀 酒 廊':'星 潮 天 文 馆',k>0?'A M B E R    /    J A Z Z    L O U N G E':'T I D A L    /    P L A N E T A R I U M',k>0?'#ffbf7e':'#94ecff',7.26,1.59);
    placard(center,k*16.357,4.77,0,k*Math.PI*.5,'出  口','A I R    D E C K    0 7','#bcf4f3',4.22,1.15);
    for(let i=-9;i<=9;i+=1.5){
      box(x+i,6.45,-11.54,.081,4.52,.28,brass);
      box(x+i,-.8,-11.54,.081,2.45,.28,brass);
    }
    if(k>0)center.east=side;else center.west=side;
    // Catwalk guard rails and inlaid deck lights.
    const z=k*8.35;
    box(0,.075,z,32,.15,.35,steel);
    box(0,1.065,z,32,.083,.104,brass);
    box(0,.97,z,32,.03,.114,ice,-.94);
    box(0,-1.46,z+.17*k,32,.126,.12,ice,-1.66);
    windowBatch.box(0,.52,z,32,1,.028,black);
    for(let j=-15;j<=15;j+=1.5){
      box(j,.56,z,.084,1.12,.115,black);
      box(j,.17,z,.32,.26,.27,steel);
      box(j,.23,z,.17,.074,.295,ice,-1.15);
    }
    for(let j=-14;j<=14;j+=2){
      box(j,.014,1.83*k,.43,.026,.055,j>0?honey:ice,-1.11);
      box(j,.014,7.81*k,.09,.026,.38,ice,-1.38);
    }
  }
  solid.end();windowBatch.end();
  const lounge=makeLounge(center.east),planet=makeAtlas(center.west);
  for(const [room,offset] of [[lounge,27],[planet,-27]])for(const ob of room.obstacles)stops.push({...ob,x:ob.x+offset});
  const deck={height:70,reflect,floors};
  const deckBounds=new T.Box3(new V(-38,69.95,109),new V(38,70.1,131));
  const matrix=new T.Matrix4(),view=new T.Frustum();
  function update(time,dt,cam,phase){
    const p=cam.position;
    const gap=Math.hypot(p.x,p.y-70,p.z-120);
    clockTime.value=time;
    center.east.visible=gap<85&&p.x>-20;
    center.west.visible=gap<85&&p.x<20;
    for(const door of doors){
      const on=Math.abs(p.x-door.k*16)<3.8&&Math.abs(p.z-120)<3.2&&Math.abs(p.y-72)<3.9;
      door.pivot.position.z=T.MathUtils.damp(door.pivot.position.z,on?door.s*2.12:0,7,dt);
    }
    planet.update(time,center.west.visible&&p.x<1&&gap<48,phase);
    reflect.value=0;
    if(gap>=58||p.y<=70)return null;
    view.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    return view.intersectsBox(deckBounds)?deck:null;
  }
  return {update,colliders,stops,ready:lounge.ready,deck};
}
