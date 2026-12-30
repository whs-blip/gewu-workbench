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

void main(){if(id==12&&U[4].x==0.&&hole(v.xy))discard;if(id>=13&&texture(art,vec3(v.xy,float(id))).a<.5)discard;}