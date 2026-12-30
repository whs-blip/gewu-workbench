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

layout(location=0)in vec4 XY;
layout(location=1)in vec4 UV;
out vec4 v;
out vec3 p;
flat out int id;
void main(){
 v=UV;p=XY.xyz;id=int(round(XY.w));

 gl_Position=(id<0&&id!=-9&&id!=-11&&id!=-35&&id>-40)||id==14 ? vec4(-2.,0.,0.,1.) : vec4(lightpos(p),1.);
}