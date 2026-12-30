// Linear radiance only. The viewing path through the glass belongs to the main pass.
import * as T from 'three';
import {MeshBasicNodeMaterial} from 'three/webgpu';
import {Fn,vec2,vec3,attribute,texture,uniform,uv,positionWorld} from 'three/tsl';
import {stream,stones,ribbons,floorHeight} from './bed-geometry.js';
const {sin,cos,exp,min,max}=Math;
function wetStone(nodes,map,U){
 const base={toneMapped:false,fog:false,side:T.DoubleSide};
 if(nodes){
  const m=new MeshBasicNodeMaterial(base);
  m.colorNode=Fn(()=>{
    const p=positionWorld;
    const f=p.xz.add(vec2(.35,-.24).mul(p.y)).mul(.174);
    const g=texture(map,f.mul(1.28).add(U.wind.xy));
    const uvWave=f.add(g.rg.sub(.5).mul(.053)).add(U.wind.zw);
    const r=texture(map,uvWave).b;
    const grain=texture(map,uv().mul(1.27)).a;
    const micro=texture(map,uv().mul(3.19)).a;
    const detail=grain.mul(1.13).add(micro.mul(.74)).add(.07);
    const light=vec3(.46,.78,.91).add(vec3(10.9,9.2,5.85).mul(r.mul(.39).add(r.mul(r).mul(1.72))));
    const lamp=p.xz.sub(U.lamp.xz);
    const add=vec3(3.82,1.49,.44).mul(lamp.dot(lamp).mul(-.82).exp()).mul(U.warm);
    return attribute('color','vec3').mul(light.mul(U.moon).add(add)).mul(detail)
  })();
  return m
 }
 return new T.ShaderMaterial({...base,uniforms:{...U,field:{value:map}},
 vertexShader:`attribute vec3 color;varying vec3 col,place;varying vec2 coord;
 void main(){
   col=color;coord=uv;place=(modelMatrix*vec4(position,1.)).xyz;
   gl_Position=projectionMatrix*viewMatrix*vec4(place,1.);
 }`,
 fragmentShader:`varying vec3 col,place;varying vec2 coord;uniform float warm,moon;uniform vec3 lamp;
 uniform vec4 wind;uniform sampler2D field;
 void main(){
   vec2 f=(place.xz+vec2(.35,-.24)*place.y)*.174;
   vec4 g=texture2D(field,f*1.28+wind.xy);
   vec2 uvWave=f+(g.rg-.5)*.053+wind.zw;
   float r=texture2D(field,uvWave).b;
   float detail=texture2D(field,coord*1.27).a*1.13+texture2D(field,coord*3.19).a*.74+.07;
   vec3 light=vec3(.46,.78,.91)+vec3(10.9,9.2,5.85)*(r*.39+r*r*1.72);
   vec2 d=place.xz-lamp.xz;
   vec3 add=vec3(3.82,1.49,.44)*exp(-.82*dot(d,d))*warm;
   gl_FragColor=vec4(col*(light*moon+add)*detail,1.);
 }`})
}
function glowTexture(ray){
 const n=256,bytes=new Uint8Array(4*n*n);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const x=i/n-.5,y=j/n,k=(j*n+i)*4;
   const bands=.64+.28*sin(41*x+.61)+.071*sin(272*x)+.085*cos(539*x)+.094*cos(x*802+4);
   const a=ray?exp(-21*x*x)*bands*y**.78:exp(-25*(x*x+(y-.5)**2));
   bytes[k]=bytes[k+1]=bytes[k+2]=255;bytes[k+3]=255*min(1,max(0,a))
 }
 const tex=new T.DataTexture(bytes,n,n);tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true;
 return tex
}
function hazeMaterial(map,hex){
 const m=new T.MeshBasicMaterial({map,color:hex,transparent:true,opacity:.11,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,fog:false,toneMapped:false});
 m.forceSinglePass=true;return m
}
function rays(isWarm,map){
 const m=hazeMaterial(map,isWarm?0xffad47:0x83d6ff),p=[],uv=[],idx=[];
 const rows=isWarm?[[0,0,1.04,.22,.08],[.1,.07,.47,.11,1.14]]:[
  [.69,5.15,1.73,1.44,.013],[.51,5.44,1.45,.89,.33],[.14,5.34,.41,.87,.2],
  [2.18,4.82,1.6,.36,.02],[4.48,4.52,.8,.5,.21],
  [5.79,1.98,2.44,1.25,1.38],[5.6,-2.34,1.7,.84,1.64],
  [-.86,.12,1.44,.74,.09],[1.16,-4.42,2.41,.36,.51]
 ];
 for(const [x,z,w,skew,a] of rows){
  const dx=cos(a)*w,dz=sin(a)*w,b=p.length/3;
  for(const v of [0,1]){
   for(const u of [0,1]){
     const size=(u-.5)*(1.39-.66*v);
     p.push(x+dx*size-(1-v)*skew,-2.065+v*2.063,z+dz*size);uv.push(u,v)
   }
  }
  idx.push(b,b+1,b+2,b+1,b+3,b+2)
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);
 const o=new T.Mesh(g,m);o.name=isWarm?'LamplitColumn':'ObliqueMoonbeams';o.renderOrder=2;return o
}
function motes(bank,map){
 const R=stream(9132),count=3700,pos=new Float32Array(count*12),idx=[],uv=[],spec=[];
 for(let i=0;i<count;i++){
   const z=R()<.64?3.97+R()*1.98:-6+R()*12,edge=bank(z),offset=.15+R()*(5.97-edge);
   const a=R(),radius=.012+.031*R()**3,phase=R()*6.28;
   spec.push({offset,z,a,radius,phase,edge,dz:.63*radius*sin(phase)});const n=4*i;
   uv.push(0,0,1,0,0,1,1,1);idx.push(n,n+1,n+2,n+1,n+3,n+2)
 }
 const g=new T.BufferGeometry(),attr=new T.BufferAttribute(pos,3);
 g.setAttribute('position',attr.setUsage(T.DynamicDrawUsage));g.setIndex(idx);
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 const o=new T.Mesh(g,hazeMaterial(map,0xadf5f8));o.name='SiltReturn';o.frustumCulled=false;o.renderOrder=3;
 function update(f,t){
  for(let i=0;i<count;i++){
   const {offset,z:z0,a,radius:r,phase,edge,dz}=spec[i];
   const base=edge+.21+((offset+t*.104*f.inflowSpeed)%(5.91-edge));
   const id=Math.round(f.cx+(base+1.56)/f.dx),j=Math.round(f.cy+(z0-3.65)/f.dx),k=id+f.w*j;
   const near=id>0&&id<f.w-1&&j>0&&j<f.h-1;
   const v=near?f.v[k]:0,eddy=near?Math.tanh(f.curl[k]*.195):0;
   const x=min(6.232,max(edge+.063,base+.094*eddy*cos(phase+t*1.7)));
   const z=min(6.041,max(-6.041,z0+.033*sin(phase+t*.82)+.058*v));
   const low=x-edge<1.29||x<-.23?floorHeight(bank,x,z)+.092:-1.97;
   const y=max(low,min(-.027,low+(-low-.041)*a+.119*sin(phase+t*(.88+.23*eddy))+.083*eddy));
   const n=i*4;
   attr.setXYZ(n,x-r*.5,y-r*.5,z-dz*.5);attr.setXYZ(n+1,x+r*.5,y-r*.5,z+dz*.5);
   attr.setXYZ(n+2,x-r*.5,y+r*.5,z-dz*.5);attr.setXYZ(n+3,x+r*.5,y+r*.5,z+dz*.5)
  }
  attr.needsUpdate=true
 }
 return {o,update}
}

export async function buildBed(bank,nodes){
 const map=await new T.TextureLoader().loadAsync(new URL('../assets/bed_field.png',import.meta.url).href);
 map.wrapS=map.wrapT=T.RepeatWrapping;
 const U={wind:uniform(new T.Vector4()),moon:uniform(1),warm:uniform(1),lamp:uniform(new T.Vector3())};
 const material=wetStone(nodes,map,U),group=new T.Group(),staticBed=new T.Mesh(stones(bank),material);
 const plant=ribbons(bank),leaves=new T.Mesh(plant.g,material),beam=glowTexture(true),grain=glowTexture(false);
 const cold=rays(false,beam),warm=rays(true,beam),silt=motes(bank,grain);
 group.name='SubmergedRiver';group.userData.label='水下 · 光束、河床与回流';
 staticBed.name='GravelAndDriftwood';leaves.name='RibbonWeed';leaves.frustumCulled=false;
 group.add(staticBed,leaves,cold,warm,silt.o);
 let lastFlow,lastTick,lastRevision;
 function update(s,k,flow,lampPos,lit,lightOn=true){
  const t=s.tick/120;
  U.moon.value=lightOn?1:.084;U.warm.value=lit?k.lanternGlow:0;U.lamp.value.copy(lampPos);
  U.wind.value.set(.063*t,.015*sin(t*1.43),-.012*t+.009*sin(t*.84),.014*cos(t*.91));
  warm.position.set(lampPos.x,0,lampPos.z);warm.visible=lit;warm.material.opacity=.252*k.lanternGlow;
  cold.material.opacity=(.157+.023*sin(1.13*t))*U.moon.value;
  cold.position.x=.043*sin(t*.81);silt.o.material.opacity=.47*U.moon.value;
  if(lastTick===s.tick&&lastFlow===flow&&lastRevision===flow.revision)return;
  lastTick=s.tick;lastFlow=flow;lastRevision=flow.revision;
  plant.update(t,flow);silt.update(flow,t)
 }
 return {group,update,dispose(){
   for(const mesh of group.children)mesh.geometry.dispose();
   for(const m of new Set(group.children.map(o=>o.material)))m.dispose();
   for(const tex of [map,beam,grain])tex.dispose()
 }}
}
