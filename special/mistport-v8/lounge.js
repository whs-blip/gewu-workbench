import * as T from './three.js';

// Blender scene in metres. Each vertex shares its slot across position, finish & baked AO.
const vertexShader=`
attribute vec3 tint;
attribute vec2 finish;
varying vec3 p,n,v,base;
varying vec2 mat;
void main(){
  p=position; n=normal; mat=finish; base=tint;
  vec3 localEye=transpose(mat3(modelMatrix))*(cameraPosition-modelMatrix[3].xyz);
  v=localEye-p;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragmentShader=`
varying vec3 p,n,v,base;
varying vec2 mat;
float grain(vec2 p){
  vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
vec3 N,V,C;
float shine,metal;
vec3 lit(vec3 light,vec3 energy){
  vec3 L=light-p;
  float att=1./(.52+dot(L,L));
  L=normalize(L);
  float d=max(0.,dot(N,L));
  float spec=pow(max(.0,dot(normalize(L+V),N)),shine);
  return energy*att*d*(C+spec*mix(vec3(.014*shine),C*6.,metal));
}
void main(){
  float id=floor(mat.x+.5);
  N=normalize(n);V=normalize(v);
  if(dot(N,V)<0.)N=-N;
  float edge=pow(1.-clamp(dot(N,V),0.,1.),3.);
  C=base;shine=34.;metal=0.;
  if(id==1.||id==0.){
    float u=p.x*.65+p.z*.3+p.y;
    float q=u*153.+2.*sin(12.*u+3.*p.z)+.77*sin(u*27.);
    float lines=.5+.5*sin(q);
    C*=.79+.35*lines+.19*sin(q*.153);
    shine=id==1.?52.:118.;
  }
  if(id==2.){shine=114.;metal=1.;C*=.40;}
  if(id==3.||id==14.){
    C*=.79+grain(floor(p.xy*260.+p.z*248.))*.31;shine=id==14.?4.:17.;
  }
  if(id>=9.&&id<=12.) shine=148.;
  vec3 col=C*(vec3(.14,.073,.071)+vec3(.061,.091,.12)*(.5+.5*N.y));
  // Pendant clusters, table lamps, backbar light wells and cool rim from city windows.
  vec3 candle=vec3(1.,.512,.228);
  float zBar=clamp(floor(p.z/2.818+.5),-2.,2.)*2.818;
  float xBooth=p.z<0.?-7.015:clamp(floor((p.x+.991)/5.73+.5),-1.,1.)*5.73-.991;
  col+=lit(vec3(7.10,3.07,zBar),candle*5.);
  col+=lit(vec3(6.854,1.51,zBar),candle*1.22);
  col+=lit(vec3(xBooth,1.11,sign(p.z)*7.198),candle*1.72);
  col+=lit(vec3(xBooth,3.01,sign(p.z)*7.198),candle*4.24);
  col+=lit(vec3(-1.8,4.4,-4.65),vec3(9.,4.25,2.4));
  col+=lit(vec3(2.34,3.23,-8.37),vec3(.83,3.79,6.44));
  col+=lit(vec3(0.,4.54,0.),candle*10.1);
  if(p.x>8. && id!=0.){
    float lane=clamp(floor((p.y-.74)/.876),0.,4.)*.876+1.54;
    col+=lit(vec3(9.24,lane,p.z+.141),candle*.731);
  }
  vec3 R=reflect(-V,N);
  float stripe=pow(abs(sin(R.x*6.+R.y*2.+R.z)),28.);
  float cool=pow(max(0.,abs(R.z)),5.);
  vec3 env=vec3(.031,.172,.285)*cool+vec3(.58,.265,.079)*stripe+vec3(.068,.041,.023);
  col+=env*(.0018*shine+.57*metal+edge*.7)*mix(vec3(1.),C,metal);
  col*=mat.y*mat.y*.83+.17;
  if(id==5.)col=vec3(2.31,.921,.321)*(.72+.28*abs(dot(N,V)));
  if(id==7.)col=vec3(.48,.119,.027)*(.33+.87*pow(1.-fract((p.y-.91)/.875),2.));
  if(id==13.)col=vec3(.12,1.124,1.15);
  if(id==14.){
    vec2 q=p.xz-vec2(-1.065,-6.51);
    float shade=exp(-dot(q,q)*.82);
    q=p.xz-vec2(1.75,-6.871);
    shade+=exp(-q.x*q.x*1.3-q.y*q.y*2.3);
    q=p.xz-vec2(-1.065,-5.07);
    shade+=exp(-q.x*q.x*3.4-q.y*q.y*11.);
    float rim=length(p.xz-vec2(.147,-7.006));
    col*=1.-.84*min(1.,shade);
    col+=vec3(.162,.067,.008)*(1.-smoothstep(.023,.036,abs(rim-3.523)));
  }
  if(id==1.&&abs(p.y-.758)<.004&&abs(p.z)>6.54){
    vec2 q=p.xz-vec2(xBooth,sign(p.z)*7.12);
    q.x=abs(q.x);
    float shade=exp(-dot(q,q)*39.);
    q.x-=.787;
    shade+=exp(-dot(q,q)*19.);
    col*=1.-.8*shade;
  }
  if(id==3.)col+=vec3(.089,.019,.018)*edge;
  gl_FragColor=vec4(col,1.);
}`;

function decode(buffer) {
  const [count,n]=new Uint32Array(buffer,0,2);
  const P=new Int16Array(buffer,8,count*3), info=new Int8Array(buffer,8+count*6,count*4);
  const ao=new Uint8Array(buffer,8+count*10,count);
  const indices=new Uint32Array(buffer.slice(8+count*11));
  if(indices.length!==n)throw new Error('Incomplete lounge mesh');
  const swatches=[0x141621,0x7f402b,0xdb9f52,0xad1f30,0xffbd76,0xffda9b,0xfff2d8,0xff8c34,0x2d663e,0x1b5035,0x862d10,0x63371e,0x44858e,0x77ffff,0x671e28].map(h=>new T.Color(h));
  const g=new T.BufferGeometry(),xyz=new Float32Array(count*3),norm=new Float32Array(count*3);
  const tint=new Float32Array(count*3),finish=new Float32Array(count*2);
  for(let i=0;i<count;i++){
    for(let k=0;k<3;k++){
      xyz[3*i+k]=P[3*i+k]/2048*(k===2?.989:1);
      norm[3*i+k]=info[i*4+k]/127;
    }
    let id=info[i*4+3];swatches[id].toArray(tint,3*i);finish[i*2]=id;finish[i*2+1]=ao[i]/255;
  }
  for(const [name,data] of Object.entries({position:xyz,normal:norm,tint,finish}))
    g.setAttribute(name,new T.BufferAttribute(data,name==='finish'?2:3));
  g.setIndex(new T.BufferAttribute(indices,1));
  return new T.Mesh(g,new T.ShaderMaterial({side:T.DoubleSide,vertexShader,fragmentShader}));
}

export function makeLounge(parent){
  const obstacles=[],pos=[],coords=[],index=[];
  function block(x,z,w,d,round=false){
    obstacles.push({x,z,w,d});
    const j=pos.length/3;
    for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      pos.push(x+a*(w+.39),.012,z+b*(d+.39));
      coords.push(a*(w+.39),b*(d+.39),w,d,Number(round));
    }
    index.push(j,j+1,j+2,j,j+2,j+3);
  }
  block(10.15,0,.681,7.18);block(7.11,0,.793,6.258);
  for(let i=-4;i<=4;i++)block(5.486,i*1.393,.301,.301,true);
  for(const [x,z] of [[-6.754,8.706],[-.991,8.706],[4.69,8.706],[-7.015,-8.706]]){
    block(x,z,2.04,.71);block(x,z-Math.sign(z)*1.584,1.251,.513);
  }
  for(const [x,z] of [[-9,-4],[-9,4],[-3.903,8.861],[1.847,8.861],[8.95,-8.945],[8.95,8.945]])
    block(x,z*.989,.384,.384,true);
  block(.147,-7.006,3.96,3.96,true);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  const ext=[],rad=[];
  for(let i=0;i<coords.length;i+=5){ext.push(...coords.slice(i,i+4));rad.push(coords[i+4])}
  g.setAttribute('extent',new T.Float32BufferAttribute(ext,4));g.setAttribute('circle',new T.Float32BufferAttribute(rad,1));g.setIndex(index);
  const shadow=new T.Mesh(g,new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
    vertexShader:`attribute vec4 extent;attribute float circle;varying vec4 box;varying float radius;
    void main(){box=extent;radius=circle;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec4 box;varying float radius;
    void main(){vec2 e=abs(box.xy)-box.zw;
    float d=mix(max(e.x,e.y),length(box.xy)-box.z,radius);
    gl_FragColor=vec4(.004,.001,.002,.84*(1.-smoothstep(-.17,.38,d)));}`
  }));
  const ready=fetch(new URL('./lounge.bin',import.meta.url)).then(r=>r.arrayBuffer()).then(buf=>{
    parent.add(decode(buf),shadow);
  });
  return {obstacles,ready};
}
