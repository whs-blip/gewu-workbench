import * as T from 'three';
import {MeshBasicNodeMaterial,StorageBufferAttribute} from 'three/webgpu';
import {Fn,instanceIndex,vertexIndex,uint,vec3,vec4,uv,positionGeometry,uniform,storage,sin,cos,attribute} from 'three/tsl';

// Each flake keeps its seed. S and C integrate a curl shear at 120 Hz, so a
// seek is independent of draw order, previous quality level and camera orbit.
const capacities={high:65000,medium:20000,low:8000};
export function snowField(device){
 const {renderer,nodes}=device,gpu=!!renderer.backend?.isWebGPUBackend;
 const group=new T.Group();group.name='SnowStudio';
 let seed=148514;
 const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
 const layers=[];
 const across=uniform(new T.Vector3()),down=uniform(new T.Vector3());
 for(const [j,ratio,z0,z1,size,opacity] of [[0,.5,-6.04,-1.45,.012,.33],[1,.35,-1.45,2.8,.015,.43],[2,.15,2.8,6.04,.019,.5]]){
  const N=capacities.high*ratio;
  const positions=new Float32Array(N*12),u=new Float32Array(N*8),idx=new Uint32Array(N*6),info=new Float32Array(N*4),sizes=new Float32Array(N*4);
  for(let i=0;i<N;i++){
   const a=12.44*rnd(),b=5.68*rnd(),c=z0+rnd()*(z1-z0),d=size*(.27+1.6*rnd()**4);
   info.set([a,b,c,d],i*4);
   for(let q=0;q<4;q++){positions.set([a,b,c],12*i+3*q);sizes[4*i+q]=d}
   u.set([0,0,1,0,1,1,0,1],i*8);
   const k=i*4;idx.set([k,k+1,k+2,k+2,k+3,k],6*i)
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(positions,3));
  geo.setAttribute('scaleFlake',new T.BufferAttribute(sizes,1));
  geo.setAttribute('uv',new T.BufferAttribute(u,2));geo.setIndex(new T.BufferAttribute(idx,1));
  const drift=uniform(new T.Vector4()),density=uniform(opacity),base={depthWrite:false,transparent:true,fog:false,toneMapped:false,side:T.DoubleSide,forceSinglePass:true};
  let m,dispatch,seedNode,out;
  if(nodes){
   m=new MeshBasicNodeMaterial(base);
   function solve(v){
    const phase=v.y.mul(2);
    const x=v.x.add(drift.x).add(cos(phase).mul(drift.z)).add(sin(phase).mul(drift.w)).add(12.44).mod(12.44).sub(6.22);
    const y=v.y.add(drift.y).mod(5.68).negate().add(5.72);
    return vec4(x,y,v.z,v.w.mul(y.negate().add(5.72).clamp(0,1)).mul(x.abs().negate().add(6.22).clamp(0,1)))
   }
   if(gpu){
    seedNode=storage(new StorageBufferAttribute(info,4),'vec4',N).toReadOnly();
    out=storage(new StorageBufferAttribute(N,4),'vec4',N);
    const kernel=Fn(()=>{out.element(instanceIndex).assign(solve(seedNode.element(instanceIndex)))});
    dispatch=Object.fromEntries(Object.entries(capacities).map(([name,count])=>[name,kernel().compute(count*ratio)]))
   }
   m.positionNode=Fn(()=>{
    const v=gpu?storage(out.value,'vec4',N).toReadOnly().element(vertexIndex.div(uint(4))):solve(vec4(positionGeometry,attribute('scaleFlake','float')));
    return v.xyz.add(across.mul(uv().x.sub(.5).mul(v.w))).add(down.mul(uv().y.sub(.5).mul(v.w)))
   })();
   m.colorNode=vec3(.75,.87,1);
   m.opacityNode=uv().sub(.5).length().mul(2).oneMinus().clamp(0,1).pow(1.25).mul(density)
  }else{
   m=new T.ShaderMaterial({...base,uniforms:{drift,density,across,down},
    vertexShader:`attribute float scaleFlake;uniform vec4 drift;uniform vec3 across,down;varying vec2 st;
     void main(){st=uv;
     float x=mod(position.x+drift.x+drift.z*cos(2.*position.y)+drift.w*sin(2.*position.y)+12.44,12.44)-6.22;
     float y=5.72-mod(position.y+drift.y,5.68);
     vec3 p=vec3(x,y,position.z)+((uv.x-.5)*across+(uv.y-.5)*down)*scaleFlake*clamp(5.72-y,0.,1.)*clamp(6.22-abs(x),0.,1.);
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying vec2 st;uniform float density;
     void main(){gl_FragColor=vec4(.75,.87,1.,pow(max(0.,1.-length(st-.5)*2.),1.25)*density);
     #include <colorspace_fragment>
    }`})
  }
  const mesh=new T.Mesh(geo,m);mesh.name='SnowLayer'+j;mesh.frustumCulled=false;mesh.renderOrder=10+j;group.add(mesh);
  layers.push({mesh,j,ratio,opacity,dispatch,drift,density,out,seedNode})
 }
 let key='',count=0,calls=0;
 function update(s,k,state,cam){
  calls=0;group.visible=state.fog&&!state.xray&&s.version!==1&&state.channel==='pbr';
  count=group.visible?capacities[state.quality]:0;
  if(!group.visible)return;
  const stamp=[s.tick,s.fall,s.wind,...s.S,...s.C,count].join('/');
  across.value.set(1,0,0).applyQuaternion(cam.quaternion);
  down.value.set(-k.crossWind*.54,1+k.snowFallSpeed*.64,0).applyQuaternion(cam.quaternion);
  for(const {mesh,j,ratio,dispatch,drift,density,opacity} of layers){
   drift.value.set(.68*s.wind%12.44,s.fall%5.68,.26*s.S[j],.26*s.C[j]);
   density.value=opacity*(state.mode==='dissolve'?.26:1)*Math.min(1.5,Math.sqrt(65000/count));
   mesh.geometry.setDrawRange(0,count*ratio*6);
   if(gpu&&key!==stamp){renderer.compute(dispatch[state.quality]);calls++}
  }
  key=stamp
 }
 return {group,update,get count(){return count},get calls(){return calls},backend:gpu?'TSL compute':'vertex',dispose(){
   for(const {dispatch,out,seedNode} of layers)if(dispatch){
     for(const c of Object.values(dispatch))c.dispose();
     out.dispose();seedNode.dispose()
   }
 }}
}
