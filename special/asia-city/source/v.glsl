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

 vec3 F=normalize(U[1].xyz-U[0].xyz),R=normalize(cross(F,vec3(0.,1.,0.))),H=cross(R,F);
 vec3 q=p-U[0].xyz;float d=dot(F,q);
 vec2 xy=vec2(dot(R,q)/U[1].w,dot(H,q))/U[0].w;
 float a=U[6].w;
 xy=mat2(cos(a),sin(a),-sin(a),cos(a))*xy;
 gl_Position=vec4(xy,d*1.0008-.051,d);
}