// One instanced draw for the pigments, mobile clouds and ghosts.
// The CPU depth renderer remains usable if the browser cannot create a GL context.
import {sampleIslandGroundY} from './depth-engine.js';
export const vs=`#version 300 es
precision highp float;
layout(location=0) in vec4 place;
layout(location=1) in vec4 color;
layout(location=2) in vec4 extra;
uniform vec4 axes;
uniform vec3 eye;
uniform vec4 screen;
uniform vec4 params;
uniform vec4 style;
out vec2 coord;
flat out vec4 paint;
flat out vec3 zdata;
flat out vec2 brush;
float scan(float t){return clamp((t-.115)*2.58-1.005,-.78,.77);}
void main(){
 float T=params.x,cloud=params.y,morph=params.z,scale=params.w;
 float sy=axes.x,cy=axes.y,sp=axes.z,cp=axes.w;
 float phase=extra.x,q=extra.y,kind=extra.z;
 vec3 p=place.xyz;
 float R=place.w;
 float cube=style.y;
 paint=color;
 gl_Position=vec4(2.,2.,2.,1.);
 if(kind>1.5){
   if(T>=1.)return;
   float fade=smoothstep(0.,.083,1.-T);
   if(extra.w<1.-fade)return;
   p+=vec3(scan(T)+.062*sin(4.*q+T*4.),cloud+.035*sin(q*4.),(q-1.)*.541);
   R*=fade;cube=0.;
 }else{
   if(kind<.5&&morph==0.)return;
   R*=scale;
   if(kind<.5) R*=min(1.,morph*1.24);
   else if(morph<.84){
      float f=smoothstep(0.,.84,morph);
      p.y=mix(extra.w,p.y,f);
      R*=mix(.58,1.,f);
   }
   paint.rgb*=style.z;
   float dt=phase-T;
   if(T<1.&&dt>0.){
     float duration=.076+q*.012;
     if(dt>=duration||q>.277){
       if(kind<.5||q>.047)return;
       R=place.w*.32;paint=vec4(79.,100.,119.,.18);cube=0.;
     }else{
       float a=1.-dt/duration;
       float j=clamp(floor(1.5+p.z*1.67+(q-.138)*1.48),0.,2.);
       float i=float(gl_InstanceID);
       vec3 start=vec3(scan(phase-duration)+.116*sin(i*9.172),cloud+.035*sin(j*4.),(j-1.)*.541+.077*cos(i*3.264));
       p=mix(start,p,vec3(a,a*a,a));
       p.x+=.024*sin(i*4.+a*4.)*sin(a*3.141593);
       R*=(style.w>0.?.21:.41)+.34*a*a;paint.a=.72;paint.rgb*=1.34;
     }
   }else if(T<1.&&dt>-.012){
      p.y+=.009*sin(3.14159*(1.+dt/.012));paint.a+=.31*(1.+dt/.012);
   }
 }
 vec3 v=p-eye;
 float along=v.x*sy+v.z*cy,d=-along*cp-v.y*sp;
 if(d<=max(.013,R*.82))return;
 float m=style.x/d;
 vec2 center=screen.xy+vec2(v.x*cy-v.z*sy,along*sp-v.y*cp)*m;
 vec2 corner=vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.;
 coord=corner*(cube>.5?1.55:style.w>0.?1.34:1.);
 brush=vec2(kind>1.5?.5:q,max(.59,R*m));
 vec2 xy=(center+max(.59,R*m)*coord)/screen.zw;
 zdata=vec3(d,R,cube);
 gl_Position=vec4(xy*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
}`;
export const fs=`#version 300 es
precision highp float;
in vec2 coord;
flat in vec4 paint;
flat in vec3 zdata;
flat in vec2 brush;
uniform vec4 screen;
uniform vec4 style;
uniform vec4 axes;
out vec4 frag;
void main(){
 float u=coord.x,v=coord.y,shade,shine=0.,cool=0.,t;
 if(style.w>0.){
    float offset=brush.x*39.;
    vec2 uv=vec2(u+v*(brush.x-.5)*.72,v);
    float edge=dot(uv*uv,vec2(.77,1.09));
    if(edge>1.18)discard;
    float slant=(brush.x-.5)*.72;
    vec2 cell=(uv+vec2(uv.y,-uv.x)*slant)*vec2(1.,1.38)*brush.y/max(.68,style.w*min(brush.y,.014*screen.w))+offset*vec2(1.,.713);
    float q=fract(dot(floor(cell),vec2(.75487766,.5698403))+offset+floor(cell.x)*floor(cell.y)*.1031);
    if(edge>.78+.4*q)discard;
    t=.48-.38*edge+.39*q;
    shade=.988-.045*edge+(q-.5)*.156;
    shine=1.8+q*2.;cool=3.;
 }else if(zdata.z<.5){
    float a=dot(coord,coord);if(a>=1.)discard;
    float w=sqrt(1.-a),l=-.46*u-.74*v+.48*w,e=(1.-w)*(1.-w);
    t=w;
    shade=.53+.55*max(l,0.)+.092*w-.113*v-.082*e;
    shine=40.*pow(max(0.,-.28*u-.423*v+.861*w),31.)+14.*pow(max(0.,l),4.)+4.*e;
    cool=62.*pow(max(0.,.78*u-.57*v-.25*w),3.)+4.*e;
 }else{
    float sx=axes.x,cx=axes.y,sy=axes.z,cy=axes.w;
    vec3 p=vec3(cx*u+sx*sy*v,-cy*v,-sx*u+cx*sy*v);
    vec3 d=vec3(sx*cy,sy,cx*cy);
    d=mix(d,vec3(.0000001),lessThan(abs(d),vec3(.0000001)));
    vec3 s=(sign(d)*.86-p)/d;
    t=min(s.x,min(s.y,s.z));
    if(any(greaterThan(abs(p+d*t),vec3(.86005))))discard;
    shade=t==s.y?1.074:t==s.x?.62:.795;shine=t==s.y?7.:0.;cool=3.;
 }
 float M=mix(shade,1.08,paint.a);
 vec3 rgb=paint.rgb*M+shine*vec3(1.,.92,.76)+cool*vec3(.64,.86,1.)+vec3(17.*paint.a,9.*paint.a,(1.-M)*8.);
 frag=vec4(rgb/255.,1.);
 gl_FragDepth=clamp((zdata.x-zdata.y*t)/12.,0.,.999999);
}`;
export class FastCloud {
 constructor(vapor) {
   const canvas=document.createElement('canvas');
   const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,preserveDrawingBuffer:false,powerPreference:'high-performance'});
   if(!gl)throw Error('WebGL 2 unavailable');
   this.gl=gl;this.vapor=vapor;
   canvas.addEventListener('webglcontextlost',()=>{this.lost=true});
   const program=gl.createProgram();
   for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
     const shader=gl.createShader(type);
     gl.shaderSource(shader,src);gl.compileShader(shader);
     if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
     gl.attachShader(program,shader);gl.deleteShader(shader);
   }
   gl.linkProgram(program);
   if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
   gl.useProgram(program);
   this.u=Object.fromEntries(['axes','eye','screen','params','style'].map(k=>[k,gl.getUniformLocation(program,k)]));
   this.buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
   for(let i=0;i<3;i++){
     gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,48,i*16);gl.vertexAttribDivisor(i,1);
   }
   gl.enable(gl.DEPTH_TEST);
 }
 update(f,fine){
    const {targetPositions:p,shaded:lit,particleScales:r,glow,particlePhases:phase,seed,particleCount:n}=f;
    const gl=this.gl,c=fine?f.wash:lit;
    const data=new Float32Array((n+this.vapor.length)*12);
    for(let i=0,k=0;i<n;i++){
       const j=i*3;
       data[k++]=p[j];data[k++]=p[j+1];data[k++]=p[j+2];data[k++]=r[i];
       data[k++]=c[j];data[k++]=c[j+1];data[k++]=c[j+2];data[k++]=glow[i];
       data[k++]=phase[i];data[k++]=seed[i];data[k++]=i>=f.surfaceCount?1:0;
       data[k++]=i>=f.surfaceCount?sampleIslandGroundY(f,p[j],p[j+2]):0;
    }
    let i=n;
    for(const [x,y,z,j,R,m] of this.vapor)data.set([x,y,z,R,248*m,241*m+4,195*m+53,.14,0,j,2,m],(i++)*12);
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);this.field=f;this.fine=fine;
 }
 draw(ctx,c,f,s,w,h,morph){
   const {gl,u}=this;
   if(gl.canvas.width!==w||gl.canvas.height!==h){gl.canvas.width=w;gl.canvas.height=h;gl.viewport(0,0,w,h)}
   if(this.field!==f||s.fine!==this.fine)this.update(f,s.fine);
   gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   gl.uniform4f(u.screen,c.ox,c.oy,w,h);
   gl.uniform4f(u.axes,c.sy,c.cy,c.sp,c.cp);
   gl.uniform3f(u.eye,c.cx,c.cy0,c.cz);
   gl.uniform4f(u.params,s.print,f.highest+.326,morph,(s.fine?1.04:s.size)*(s.view==='crystal'?.72:1));
   gl.uniform4f(u.style,c.focal,s.voxel?1:0,s.day?1.035:1,s.fine?s.size:0);
   gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,f.particleCount+(s.print<1?this.vapor.length:0));
   ctx.drawImage(gl.canvas,0,0);
 }
}
