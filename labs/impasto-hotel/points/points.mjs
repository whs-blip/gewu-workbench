import {island} from './islands.mjs'
document.title="云上点彩 · 格物工坊"
const $=id=>document.getElementById(id)
const v=$('sky'),gl=v.getContext('webgl2',{alpha:false,preserveDrawingBuffer:true,antialias:false})
const clamp=(x,l,h)=>Math.max(l,Math.min(x,h))
if(!gl){$('msg').style.display='block';$('msg').textContent='请使用支持 WebGL 2 的浏览器打开，并启用图形加速。';throw Error('WebGL2 required')}
const vs=`#version 300 es
precision highp float;
layout(location=0)in vec3 xyz;
layout(location=1)in vec3 rgb;
layout(location=2)in vec4 attr;
uniform vec2 wh,ang;
uniform float scale,p,seconds,pigment,guide,offset,shift,travel,arrive;
uniform highp int pass;
out vec4 tint;
out vec2 rot;
out float dust;
void main(){
 if(pass==0||pass==4){
  gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);
  return;
 }
 float c=cos(ang.x),s=sin(ang.x),b=sin(ang.y),a=cos(ang.y);
 vec3 x=xyz;
 float rad=attr.x*pigment,theta=attr.y,r=attr.z,kind=attr.w;
 float pos=mix(-5.76,6.87,p);
 float band=clamp(floor((x.z+1.29)/2.58),-1.,1.);
 if(kind>4.&&pass==2)band=kind-6.;
 float scan=pos+band*.57+sin(2.7*band+pos*1.7)*.18;
 float height=5.21+.24*cos(band*3.4+pos*1.1);
 float mixup=1.-smoothstep(.866,1.,p);
 float alpha=1.;
 dust=0.;
 if(pass==3){
  tint=vec4(1.,.55,.15,(1.-smoothstep(scan-.17,scan+.18,x.x))*.34);
  rad=attr.x;
 }else if(pass==1){
  tint=vec4(.62,.79,.86,guide*.19*(.21+.79*smoothstep(scan-.22,scan+.55,x.x)));
 }else{
  vec3 col=rgb;
  if(kind>4.){
   x+=vec3(scan,height,band*2.58+.14*sin(pos));
   x.y+=sin(seconds*1.7+3.14*band+xyz.x*2.)*.055;
   rad*=mixup;
   alpha=mixup*.94;
  }else{
   float flight=(x.x-scan+.08+.35*(r-.5)+.05*sin(4.*x.z)+.084*x.y)/(1.05+.68*r);
   if(flight>1.||p<.001){gl_Position=vec4(-3.,-3.,0.,1.);return;}
   if(flight>0.){
     if(fract(321.95*r)>.074+.926*(1.-smoothstep(0.,.068,flight))){gl_Position=vec4(3.,3.,0.,1.);return;}
     dust=smoothstep(0.,.25,flight);
     float f=flight*(2.-flight);
     x.y=mix(x.y,height-.13,f);
     x.x=mix(x.x,scan+.32*sin(68.*r),flight)+sin(flight*8.+20.*r)*.18*sin(flight*3.14);
     x.z=mix(x.z,band*2.58+.71*cos(83.*r),flight)+sin(flight*11.+r*20.)*.15*sin(flight*3.14);
     col=mix(col,vec3(1.,.85,.50),dust*(.14+.61*r));rad*=1.+dust*.28;
     theta=1.4+sin(flight*4.+r*17.)*.45;
   }else{
     if(kind==1.0)x.y+=.008*sin(3.2*x.x+11.*x.z+seconds*1.1);
     if(kind==2.)x.y+=.018*cos(2.9*x.x+seconds*.58);
     if(kind==3.)alpha=.6;
     if(col.r>.88&&col.g>.58)col*=.98+.08*cos(1.8*seconds+r*20.);
   }
  }
  tint=vec4(col,alpha);
 }
 x.y-=1.22+mixup*.78;
 vec3 view=vec3(c*x.x-s*x.z,x.y,s*x.x+c*x.z);
 view.yz=vec2(a*view.y-b*view.z,b*view.y+a*view.z);
 float unit=min(wh.x,wh.y);
 vec2 q=view.xy*scale*2./unit;
 if(travel>0. && pass!=1){
   float wave=smoothstep(.09,.94,travel);
   float iris=1.72*wave;
   float dist=length(q);
   if(arrive==0.){
     float z=clamp(view.z*.065+r*.245-.12,-.4,.4);
     float glide=smoothstep(0.,1.,travel+z*sin(travel*3.14159)*.53);
     float spin=glide*(.92+.81*z);
     float cs=cos(spin),sn=sin(spin);
     vec2 along=(q+.00001)/max(dist,.001);
     float lens=glide*(.66+.77*r);
     q=mat2(cs,sn,-sn,cs)*q*(1.+lens*.89)+along*iris*(.32+.65*r);
     float d=length(q)-iris;
     if(d<-.045||travel>.865){gl_Position=vec4(3.,3.,0.,1.);return;}
     float hot=(1.-smoothstep(.0,.24,abs(d)))*smoothstep(.02,.26,travel);
     tint.rgb=mix(tint.rgb,vec3(1.,.73,.35),hot*.78);
     tint.a*=smoothstep(-.045,.06,d+.06*(1.-smoothstep(.0,.12,travel)))*(1.-smoothstep(.49,.865,travel));
     theta+=spin;
     rad*=1.+.78*lens;
   }else{
     float rem=1.-smoothstep(.13,1.,travel);
     float cs=cos(.39*rem),sn=sin(.39*rem);
     float lens=1.+rem*(.49+view.z*.084);
     q=mat2(cs,-sn,sn,cs)*q*lens;
     float d=iris-length(q);
     if(d<-.04){gl_Position=vec4(3.,3.,0.,1.);return;}
     tint.a*=smoothstep(-.04,.055,d)*smoothstep(.1,.24,travel);
     tint.rgb=mix(tint.rgb,vec3(.47,.91,1.),(1.-smoothstep(.0,.18,abs(d)))*.71);
     rad*=lens;
     theta-=.39*rem;
   }
 }
 gl_Position=vec4(q*(unit/wh)+vec2(shift,offset),-view.z*.075,1.);
 gl_PointSize=clamp(rad*scale*1.37,1.05,185.);
 rot=vec2(cos(theta),sin(theta));
}`
const fs=`#version 300 es
precision highp float;
uniform highp int pass;
uniform vec2 wh;
uniform float day,travel,offset,shift;
in vec4 tint;
in vec2 rot;
in float dust;
out vec4 color;
float noise(vec2 p){vec3 d=fract(vec3(p.xyx)*.1031);d+=dot(d,d.yzx+33.33);return fract((d.x+d.y)*d.z);}
void main(){
 if(pass==0){
    vec2 uv=(gl_FragCoord.xy-wh*.5)/min(wh.x,wh.y);
    float h=exp(-dot(uv*vec2(1.25,1.8),uv*vec2(1.25,1.8))*3.);
    vec3 bg=mix(vec3(.018,.042,.080),mix(vec3(.092,.174,.271),vec3(.125,.244,.263),day),h);
    vec2 v=(uv+vec2(.02,.271))*vec2(2.7,12.);
    bg*=1.-.58*exp(-dot(v,v));bg+=(noise(gl_FragCoord.xy)-.5)*.016;
    color=vec4(bg,1.);
 }else if(pass==4){
   vec2 v=(gl_FragCoord.xy*2.-wh*(vec2(1.)+vec2(shift,offset)))/min(wh.x,wh.y);
   float rho=length(v),ang=atan(v.y,v.x);
   float iris=1.72*smoothstep(.09,.94,travel);
   float d=rho-iris;
   float pulse=smoothstep(.012,.22,travel)*(1.-smoothstep(.54,.93,travel));
   float n=sin(ang*5.-travel*13.)*.006+sin(ang*13.+travel*27.)*.003;
   float seam=abs(d+n);
   float light=.76*exp(-seam*210.)+.26*exp(-seam*36.)+.09*exp(-seam*6.);
   float wind=ang*92.-travel*50.+d*73.;
   light+=pow(.5+.5*sin(wind+1.8*sin(ang*43.-travel*44.)),14.)*.28*exp(-seam*10.);
   light+=.46*exp(-abs(d-n*2.-.011)*342.);
   vec3 ember=mix(vec3(.32,.78,1.),vec3(1.,.64,.22),smoothstep(-.024,.033,d));
   color=vec4((ember+.24)*light,pulse);
 }else if(pass==1){color=tint;}
 else if(pass==3){
   vec2 xy=gl_PointCoord*2.-1.;
   color=vec4(tint.rgb,tint.a*pow(max(0.,1.-dot(xy,xy)),3.4));
 }
 else{
   vec2 q=gl_PointCoord*2.-1.;
   vec2 u=vec2(dot(q,rot),dot(q,vec2(-rot.y,rot.x)));
   u.y*=1.27;
   float d=length(u)+.062*sin(9.*u.y+5.*u.x)*cos(u.y*8.);
   if(d>.996||tint.a<.049)discard;
   float a=(1.-.64*smoothstep(.74,1.,d))*tint.a;
   float edge=1.+.11*(.6-d)-.105*q.y-.048*q.x+.046*cos(13.*u.y+1.6*u.x);
   color=vec4(tint.rgb*edge+vec3(.1,.07,.023)*dust,a);
 }
}`
function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
const program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vs));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(program)
if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
gl.useProgram(program)
const u=Object.fromEntries('wh ang scale p seconds pigment guide offset shift pass day travel arrive'.split(' ').map(n=>[n,gl.getUniformLocation(program,n)]))
let map,day=0,progress=.69,angle=-.43,height=.383,zoom=1,play=true,rotation=false,t=0,duration=24,grain=1,guide=true
let dirty=true,stamp=0,completed=0
let lines,flight=null,glideX=0,glideY=0,goal=1
const cache=[]
// A fixed, stratified subset keeps every frame of a gesture temporally coherent.
// Full precision returns for a still frame, a print or a model export.
let period=1,delay=0,stable=0,subset=1,settle=0
const stats=gl.getExtension("WEBGL_debug_renderer_info")
if(stats&&/swiftshader|llvmpipe|software/i.test(gl.getParameter(stats.UNMASKED_RENDERER_WEBGL)))period=12
function density(dt){
 if(!dt||!play&&!rotation&&!flight||flight?.manual||document.hidden)return
 if(dt>.035){stable=0;delay++}else{delay=0;stable=dt<.020?stable+1:0}
 if(delay>6&&period<12){
   period=Math.min(12,period<4?period*2:period+4);delay=0
 }
 if(stable>170&&period>1&&!flight){
   period=period>4?period-4:Math.max(1,period/2);stable=0
 }
}
function prepare(i){
 if(cache[i])return cache[i]
 const m=island(!!i)
 function upload(array){
   let b=gl.createBuffer()
   gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,array,gl.STATIC_DRAW)
   return b
 }
 m.cloud=upload(m.xyz);m.lines=upload(m.wire);if(!i)m.lights=upload(m.glow)
 m.groups={}
 for(const n of [2,4,8,12]){
    let N=Math.floor(m.xyz.length/10/n)
    let ids=new Uint32Array(N)
    let r=1999
    for(let j=0;j<N;j++){
      r=(Math.imul(r,1664525)+1013904223)>>>0
      ids[j]=j*n+Math.floor((r/4294967296)*n)
    }
    const b=m.groups[n]=gl.createBuffer()
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ids,gl.STATIC_DRAW)
 }
 return cache[i]=m
}
function transit(){
 if(flight)return
 const dest=1-day
 prepare(dest)
 flight={dest,k:0,manual:false}
 document.body.classList.add('trip');for(let e of document.querySelectorAll('button,input'))e.disabled=true
 glideX=glideY=0;goal=zoom;play=rotation=false;stamp=0;dirty=true
}
function land(){
 const i=flight.dest
 flight=null;load(i);home()
 play=false;guide=false;completed=t;progress=1;dirty=true
 document.body.classList.remove('trip');for(let e of document.querySelectorAll('button,input'))e.disabled=false
}
function paint(m,arrival){
 gl.uniform1f(u.arrive,arrival)
 gl.bindBuffer(gl.ARRAY_BUFFER,m.cloud)
 gl.vertexAttribPointer(0,3,gl.FLOAT,false,40,0)
 gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,40,12)
 gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,4,gl.FLOAT,false,40,24)
 const count=arrival||progress>=1?m.count:m.xyz.length/10
 if(subset>1){
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.groups[subset])
   gl.drawElements(gl.POINTS,Math.floor(count/subset),gl.UNSIGNED_INT,0)
 }else gl.drawArrays(gl.POINTS,0,count)
 if(m.lights){
   gl.disable(gl.DEPTH_TEST);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);gl.uniform1i(u.pass,3)
   gl.bindBuffer(gl.ARRAY_BUFFER,m.lights);gl.vertexAttribPointer(0,3,gl.FLOAT,false,16,0);gl.disableVertexAttribArray(1);gl.vertexAttribPointer(2,1,gl.FLOAT,false,16,12)
   gl.drawArrays(gl.POINTS,0,m.glow.length/4)
 }
}
const layout=[
 ['I　/　II','Minuit sur la mer','午夜海岸　·　千禧旅馆',['153561','337699','449799','d8824f','ffc662','fff0bf']],
 ['II　/　II','Le dimanche','河畔星期日　·　午后花园',['286575','76afc5','acc356','e6d374','d85d3a','f8ecc6']]
]
function load(i){
 day=i;const [idx,en,zh,c]=layout[i]
 $('tit').textContent=en;$('no').textContent=idx;$('cn').textContent=zh
 document.querySelector('.swatches').innerHTML=c.map(x=>'<i style="background:#'+x+'"></i>').join('')
 map=prepare(i);$('count').textContent=map.count.toLocaleString('en-US')+'　色点'
 lines=map.lines
 stamp=0;dirty=true
}
function home(){height=day?.47:.383;angle=day?.37:-.43;goal=zoom=1;glideX=glideY=0;rotation=false;dirty=true}
function sync(){
 $('line').value=Math.round(progress*10000);$('pct').textContent=Math.floor(progress*100)+'%'
 $('line').style.background='linear-gradient(to right,#f9d689 '+(progress*100)+'%,#ede1c232 0%)'
 $('go').textContent=play?'Ⅱ':progress>=1?'↻':'▷';$('spin').classList.toggle('on',rotation)
 $('mesh').classList.toggle('on',guide);$('go').title=play?'暂停打印':progress>=1?'重新打印':'接着打印'
}
function draw(w,h,print=false){
 if(!w){const d=Math.min(devicePixelRatio||1,2,2400/Math.max(innerWidth,innerHeight));w=Math.round(innerWidth*d);h=Math.round(innerHeight*d)}
 if(v.width!==w||v.height!==h){v.width=w;v.height=h}
 gl.viewport(0,0,w,h);gl.clearColor(.014,.04,.085,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
 const k=flight?.k||0
 subset=print||flight?.manual||(!flight&&!play&&!rotation&&t>=settle)?1:period
 gl.uniform1f(u.travel,k);gl.uniform1f(u.arrive,0)
 gl.uniform2f(u.wh,w,h);gl.uniform2f(u.ang,angle,height);gl.uniform1f(u.p,progress);gl.uniform1f(u.day,day+(1-2*day)*(k*k*(3-2*k)));gl.uniform1f(u.seconds,t);gl.uniform1f(u.pigment,grain*Math.pow(subset,.285))
 gl.uniform1f(u.guide,guide?(progress>=1?.56:1)*Math.max(0,1-k*6):0)
 gl.uniform1f(u.offset,print?-.018:(w/h<.95?.095:.008))
 gl.uniform1f(u.shift,print?0:clamp((w/h-1)*.12,0,.097))
 let mag=Math.min(w/(print?10.7:11.48),h/(print?11.3:11.64))
 gl.uniform1f(u.scale,mag*zoom*(1+.174*(.5-.5*Math.cos(Math.PI*clamp((progress-.865)/.135,0,1)))))
 gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.uniform1i(u.pass,0)
 for(let i=0;i<3;i++)gl.disableVertexAttribArray(i)
 gl.drawArrays(gl.TRIANGLES,0,3)
 gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
 gl.enableVertexAttribArray(0)
 if(guide&&(!print||progress<1)){
   gl.uniform1i(u.pass,1);gl.bindBuffer(gl.ARRAY_BUFFER,lines);gl.vertexAttribPointer(0,3,gl.FLOAT,false,12,0);gl.drawArrays(gl.LINES,0,map.wire.length/3)
 }
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.uniform1i(u.pass,2)
 if(k<.865)paint(map,0)
 if(flight&&k>.10){
   gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST)
   gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.uniform1i(u.pass,2)
   gl.uniform1f(u.scale,mag*1.174);gl.uniform1f(u.p,1)
   gl.uniform2f(u.ang,day?-.43:.37,day?.383:.47)
   paint(cache[1-day],1)
 }
 if(k>0&&k<.93){
   gl.disable(gl.DEPTH_TEST);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);gl.uniform1i(u.pass,4)
   for(let i=0;i<3;i++)gl.disableVertexAttribArray(i)
   gl.drawArrays(gl.TRIANGLES,0,3)
 }
 if(!print){dirty=false;sync()}
}
function advance(now){
 let dt=stamp?clamp((now-stamp)*.001,0,.115):0;stamp=now
 if(!document.hidden&&!$('box').open){
  density(dt);t+=dt
  if(!flight&&subset>1&&!rotation&&!play&&t>=settle)dirty=true
  if(flight&&!flight.manual){
   flight.k+=Math.min(dt,.075)/3.65;dirty=true
   if(flight.k>=1)land()
  }
  if(Math.abs(glideX)+Math.abs(glideY)+Math.abs(goal-zoom)>.00004){
    settle=t+.15;let k=1-Math.exp(-dt*23)
    angle+=glideX*k;height=clamp(height+glideY*k,-.22,1.47);zoom+=(goal-zoom)*k
    glideX*=1-k;glideY*=1-k;dirty=true
  }
  if(rotation){angle+=dt*.185;dirty=true}
  if(play){
    progress=Math.min(1,progress+dt/duration);dirty=true
    if(progress===1){play=false;completed=t;guide=false}
  }
  if(dirty||play||rotation||t-completed<.21)draw()
 }
 requestAnimationFrame(advance)
}
function printAgain(){guide=true;progress=0;play=true;dirty=true;stamp=0}
function toggle(){if(progress>=1)printAgain();else play=!play;dirty=true}
$('go').onclick=toggle;$('redo').onclick=printAgain
$('line').oninput=e=>{progress=+e.target.value/10000;play=false;dirty=true}
$('spin').onclick=()=>{rotation=!rotation;dirty=true}
$('home').onclick=home
$('mesh').onclick=()=>{guide=!guide;dirty=true}
$('trip').onclick=$('prev').onclick=$('next').onclick=transit
$('dot').oninput=e=>{grain=e.target.value/100;$('siz').textContent=e.target.value+'%';draw()}
$('sec').oninput=e=>{duration=+e.target.value;$('dur').textContent=duration+' 秒'}
function panel(isInfo){
 $('info').hidden=!isInfo;$('export').hidden=isInfo;$('box').querySelector('h2').textContent=isInfo?'云里藏着一幅画':'收藏这一刻'
 $('box').showModal()
}
$('shut').onclick=()=>$('box').close()
$('edu').onclick=()=>panel(true);$('save').onclick=()=>panel(false)
$('box').onclick=e=>{if(e.target===$('box')&&e.clientX<$('box').getBoundingClientRect().left)$('box').close()}
window.addEventListener('resize',()=>dirty=true)
window.addEventListener('keydown',e=>{
 if(flight||$('box').open||e.target.tagName==='INPUT')return
 if(e.code==='KeyP')transit
 if(e.code==='Space' && e.target.tagName!=='BUTTON'){e.preventDefault();toggle()}
 if(e.code==='KeyR')printAgain()
 if(e.code==='ArrowRight'||e.code==='ArrowLeft')$('next').click()
})
const fingers=new Map(),gap=()=>{let [a,b]=[...fingers.values()];return Math.max(2,Math.hypot(a.x-b.x,a.y-b.y))}
v.onpointerdown=e=>{v.setPointerCapture(e.pointerId);fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});rotation=false;dirty=true}
v.onpointerup=v.onpointercancel=e=>fingers.delete(e.pointerId)
v.onpointermove=e=>{
 let p=fingers.get(e.pointerId);if(!p)return
 let d=fingers.size>1?gap():0
 let s=3.65/Math.min(innerWidth,innerHeight)
 if(!d){glideX+=(e.clientX-p.x)*s;glideY+=(e.clientY-p.y)*s*.61}
 p.x=e.clientX;p.y=e.clientY
 if(d)goal=clamp(goal*gap()/d,.6,2.96)
 dirty=true
}
v.ondblclick=home
v.onwheel=e=>{e.preventDefault();goal=clamp(goal*Math.exp(-e.deltaY*.00112),.6,2.96);dirty=true}
function save(blob,ext){let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=(day?'Dimanche':'Minuit')+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),8000)}
function ply(){
 const buf=new ArrayBuffer(15*map.count),view=new DataView(buf)
 for(let i=0;i<map.count;i++)for(let j=0;j<3;j++){
  view.setFloat32(i*15+j*4,map.xyz[i*10+j],true)
  view.setUint8(i*15+12+j,Math.round(255*map.xyz[i*10+3+j]))
 }
 const h=['ply','format binary_little_endian 1.0','comment Gewu pointillism / AI-assisted procedural geometry','element vertex '+map.count,'property float x','property float y','property float z','property uchar red','property uchar green','property uchar blue','end_header',''].join('\n')
 return new Blob([h,buf],{type:'application/octet-stream'})
}
$('ply').onclick=()=>{save(ply(),'.ply');$('box').close()}
function snapshot(){draw(3840,2160,true);let src=v.toDataURL('image/png');draw();return src}
$('still').onclick=()=>{draw(3840,2160,true);v.toBlob(b=>save(b,'.png'));$('box').close();draw()}
$('paper').onclick=()=>{let p=$('proof');p.onload=()=>{$('box').close();window.print()};p.src=snapshot()}
load(0);home();if(matchMedia('(prefers-reduced-motion: reduce)').matches){progress=1;play=false}
prepare(1)
window.impression={draw,ply,snapshot,transit,sample(k){if(!flight)transit();flight.manual=true;flight.k=k;if(k>=1)land();draw()},read:()=>({travel:flight?.k||0,subset,progress,angle,height,zoom,day,play,rotation,count:map.count,glError:gl.getError()}),pose:(i,p,x,h,z,tt=0,m=false)=>{if(day!==i)load(i);home();play=false;guide=m;progress=p;angle=x;height=h;goal=zoom=z;t=tt;draw()}}
draw();requestAnimationFrame(advance)

