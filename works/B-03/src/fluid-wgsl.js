// 三个独立入口，每次 dispatch 间的可见性由 WebGPU 保证。R/G=速度，B=涡量，A=示踪。
export const wgsl=`
struct FieldParams {grid: vec4f, coeff: vec4f}
@group(0) @binding(0) var field: texture_2d<f32>;
@group(0) @binding(1) var result: texture_storage_2d<rgba16float,write>;
@group(0) @binding(2) var<uniform> params: FieldParams;
const X=vec2i(1,0);
const Y=vec2i(0,1);
fn loadAt(p:vec2i)->vec4f{
 return textureLoad(field,clamp(p,vec2i(0),vec2i(textureDimensions(field))-vec2i(1)),0);
}
fn radial(ij:vec2i)->f32{
 let p=(vec2f(ij)-params.grid.xy)*params.grid.z;
 return select(length(p)/0.25,length(p/vec2f(2.14,0.445)),params.grid.w>1.0);
}
fn interpolateAt(p:vec2f)->vec4f{
 let q=vec2i(floor(p));let t=fract(p);
 return mix(mix(loadAt(q),loadAt(q+X),t.x),mix(loadAt(q+Y),loadAt(q+X+Y),t.x),t.y);
}
fn masked(q:vec2i)->bool{
 if(radial(q)<=1.0){textureStore(result,q,vec4f(0.0));return true;}
 return false;
}
@compute @workgroup_size(8,8) fn advect(@builtin(global_invocation_id) id:vec3u){
 let ij=vec2i(id.xy);
 if(masked(ij)){return;}
 let grid=params.grid;let coeff=params.coeff;
 let p=vec2f(ij)/grid.w;
 let dx=grid.z;let h=coeff.w;
 let c=interpolateAt(p);let d=vec2f(1.0/grid.w,0.0);
 let l=interpolateAt(p-d);let r=interpolateAt(p+d);
 let t=interpolateAt(p-d.yx);let b=interpolateAt(p+d.yx);
 let n=vec2f(abs(r.z)-abs(l.z),abs(b.z)-abs(t.z));
 let force=coeff.z*dx*c.z*vec2f(n.y,-n.x)*inverseSqrt(dot(n,n)+1e-12);
 let lap=(l.xy+r.xy+t.xy+b.xy-4.0*c.xy)/(dx*dx);
 let trace=interpolateAt(p-c.xy*h/(dx*grid.w));
 let velocity=trace.xy+h*(force+coeff.y*lap);
 let radius=radial(ij);
 let emit=select(radius<1.32&&f32(ij.x)<=grid.x+1.0,radius<1.18&&f32(ij.x)>grid.x-12.0,grid.w>1.0);
 let dye=select(trace.a,1.0,emit&&h>0.0);
 textureStore(result,ij,select(vec4f(velocity,0.0,dye),vec4f(coeff.x,0.0,0.0,0.0),ij.x<=1));
}
fn neighbour(p:vec2i,center:f32)->vec4f{
 let a=loadAt(p);
 return vec4f(a.xy,select(a.z,center,radial(p)<=1.0),a.w);
}
@compute @workgroup_size(8,8) fn jacobi(@builtin(global_invocation_id) id:vec3u){
 let q=vec2i(id.xy);if(masked(q)){return;}
 let c=loadAt(q);
 let l=neighbour(q-X,c.z);let r=neighbour(q+X,c.z);
 let t=neighbour(q-Y,c.z);let b=neighbour(q+Y,c.z);
 let divergence=0.5*(r.x-l.x+b.y-t.y);
 let phi=0.25*(l.z+r.z+b.z+t.z-divergence);
 textureStore(result,q,vec4f(c.xy,select(0.0,phi,params.coeff.w>0.0),c.a));
}
@compute @workgroup_size(8,8) fn project(@builtin(global_invocation_id) id:vec3u){
 let q=vec2i(id.xy);if(masked(q)){return;}
 let c=loadAt(q);
 let l=neighbour(q-X,c.z);let r=neighbour(q+X,c.z);
 let t=neighbour(q-Y,c.z);let b=neighbour(q+Y,c.z);
 var v=c.xy-0.5*vec2f(r.z-l.z,b.z-t.z);
 if(q.x<=1){v=vec2f(params.coeff.x,0.0);}
 if(q.y<=1||q.y>=i32(textureDimensions(field).y)-2){v.y=0.0;}
 let omega=0.5*(r.y-l.y-b.x+t.x)/params.grid.z;
 textureStore(result,q,vec4f(v,omega,c.a));
}`;
