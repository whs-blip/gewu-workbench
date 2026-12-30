// grid = 水线中心 (i,j)、格宽、细化倍率。coeff = 来流、ν、ε、h。
// 输入/输出为 u,v,ω,dye；FBO 工作对为 u*,v*,φ,dye，φ 吸收步长和格距。
export const glsl=`#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D field;
uniform int mode;
uniform vec4 grid;
uniform vec4 coeff;
out vec4 frag;
const ivec2 X=ivec2(1,0),Y=ivec2(0,1);
vec4 loadAt(ivec2 p){
 return texelFetch(field,clamp(p,ivec2(0),textureSize(field,0)-1),0);
}
float radial(ivec2 ij){
 vec2 p=(vec2(ij)-grid.xy)*grid.z;
 return grid.w>1.0?length(p/vec2(2.14,0.445)):length(p)/0.25;
}
vec4 interpolate(vec2 p){
 ivec2 q=ivec2(floor(p));vec2 t=fract(p);
 return mix(mix(loadAt(q),loadAt(q+X),t.x),mix(loadAt(q+Y),loadAt(q+X+Y),t.x),t.y);
}
vec4 predict(ivec2 ij,float radius){
 // 在最后一个子步起点重建粗网格速度，回溯时按米转换到源网格。
 vec2 p=vec2(ij)/grid.w;
 float dx=grid.z,h=coeff.w;
 vec4 c=interpolate(p);
 vec2 d=vec2(1.0/grid.w,0.0);
 vec4 l=interpolate(p-d),r=interpolate(p+d),t=interpolate(p-d.yx),b=interpolate(p+d.yx);
 vec2 n=vec2(abs(r.z)-abs(l.z),abs(b.z)-abs(t.z));
 vec2 force=coeff.z*dx*c.z*vec2(n.y,-n.x)*inversesqrt(dot(n,n)+1e-12);
 vec2 lap=(l.xy+r.xy+t.xy+b.xy-4.*c.xy)/(dx*dx);
 vec4 trace=interpolate(p-c.xy*h/(dx*grid.w));
 vec2 velocity=trace.xy+h*(force+coeff.y*lap);
 bool source=grid.w>1.0?radius<1.18&&float(ij.x)>grid.x-12.:radius<1.32&&float(ij.x)<=grid.x+1.;
 float dye=source&&h>0.?1.:trace.a;
 if(ij.x<=1)return vec4(coeff.x,0.,0.,0.);
 return vec4(velocity,0.,dye);
}
void main(){
 ivec2 q=ivec2(gl_FragCoord.xy);
 float radius=radial(q);
 if(radius<=1.){frag=vec4(0.);return;}
 if(mode==0){frag=predict(q,radius);return;}
 vec4 c=loadAt(q),l=loadAt(q-X),r=loadAt(q+X),t=loadAt(q-Y),b=loadAt(q+Y);
 float pL=radial(q-X)<=1.?c.z:l.z,pR=radial(q+X)<=1.?c.z:r.z;
 float pT=radial(q-Y)<=1.?c.z:t.z,pB=radial(q+Y)<=1.?c.z:b.z;
 if(mode==1){
  float divergence=.5*(r.x-l.x+b.y-t.y);
  float phi=.25*(pL+pR+pB+pT-divergence);
  frag=vec4(c.xy,coeff.w>0.?phi:0.,c.a);return;
 }
 vec2 v=c.xy-.5*vec2(pR-pL,pB-pT);
 if(q.x<=1)v=vec2(coeff.x,0.);
 if(q.y<=1||q.y>=textureSize(field,0).y-2)v.y=0.;
 // 中心差分在内部可交换，curl(grad φ) 为零。固壁处用零速外延。
 float omega=.5*(r.y-l.y-b.x+t.x)/grid.z;
 frag=vec4(v,omega,c.a);
}`;
