import * as T from 'three';
import {MeshBasicNodeMaterial} from 'three/webgpu';
import {Fn,glslFn,wgslFn,uniform,texture,vec2,positionWorld,cameraPosition,screenUV,positionView} from 'three/tsl';

// The shared numerical body is in linear RGB. It is placed inside a native
// node function on Three's node path, or a regular GLSL 3 fragment otherwise.
export function native(gpu,name,fields,body){
 if(!gpu)return glslFn('vec3 '+name+'('+fields+'){'+body+'}');
 const fmt=fields.replace(/vec([234]) (\w+)/g,'$2:vec$1f').replace(/float (\w+)/g,'$1:f32');
 const ops=body.replace(/\b(float|vec[234]) (\w+) =/g,'let $2 =').replace(/\bvec([234])\(/g,'vec$1f(');
 return wgslFn('fn '+name+'('+fmt+')->vec3f{'+ops+'}')
}
const args='vec3 p,vec3 eye,vec3 src,vec4 info,vec4 axis,vec4 centre,vec4 opt,vec4 dyn,vec3 lamp,float entry,float raw,float sheet';
const body=`
 float deep = clamp(-p.y/2.1,0.0,1.0);
 float high = 1.0-deep;
 float farZ = info.y;
 float nearZ = info.x;
 float viewZ = mix(nearZ*farZ/max(0.0001,farZ-raw*(farZ-nearZ)),nearZ+raw*(farZ-nearZ),info.z);
 float hit = max(0.0,viewZ-entry);
 float rayLen = clamp(hit*length(eye-p)/max(entry,0.01),0.03,10.0);
 vec3 trans = exp(-vec3(0.46,0.215,0.173)*rayLen-vec3(0.15,0.064,0.044)*deep);
 vec3 scatter = (vec3(1.0)-trans)*mix(vec3(0.0012,0.018,0.026),vec3(0.002,0.061,0.084),high);
 vec3 transmitted = src*trans*exp(-max(0.0,rayLen-1.15)*0.69)+scatter*opt.y;
 float side = mix(p.x,p.z,sheet);
 float q = side+0.61*deep;
 float beam = pow(0.5+0.5*cos(4.9*q+0.72*sin(2.55*q+opt.z*0.28)+opt.z*0.25),11.0);
 float ray = beam*(0.21+0.79*pow(0.5+0.5*sin(30.0*q+opt.z*0.38),2.0))*smoothstep(0.0,1.8,rayLen);
 float gold = exp(-abs(p.x-lamp.x)*2.35)*max(0.0,1.0-abs(lamp.z-p.z)*0.19);
 vec3 bath = transmitted+vec3(0.026,0.122,0.157)*ray*high*opt.y+vec3(0.051,0.019,0.006)*gold*dyn.y;
 float r = min(6.3-abs(p.x),6.1-abs(p.z));
 float corner = max(0.0,mix(6.3-abs(p.x),6.1-abs(p.z),sheet));
 float width = max(0.0015,fwidth(corner)*0.85);
 float strip = exp(-corner*38.0)*0.24+0.86*(1.0-smoothstep(0.0,width+0.008,corner));
 float lip = 0.11*exp(-deep*42.0)+0.64*exp(-deep*185.0);
 float trapped = smoothstep(0.0,0.027,corner)*(1.0-smoothstep(0.027,0.084,corner));
 vec3 rim = (vec3(0.135,0.615,0.72)*strip+vec3(0.58,0.91,1.0)*lip)*opt.y;
 vec3 underwater = bath*(0.96-0.41*trapped-0.21*sheet)+rim;
 vec2 chart = vec2(side,p.y)*5.0;
 vec2 marks = abs(fract(chart+vec2(0.5))-vec2(0.5))/max(fwidth(chart),vec2(0.0001));
 float grid = 1.0-smoothstep(0.12,0.89,min(marks.x,marks.y));
 float stipple = sin(side*138.0+sin(deep*37.0)*11.0)*cos(deep*270.0+side*28.0);
 float wash = clamp(dot(src,vec3(0.6,0.96,0.64)),0.0,1.0);
 float relief = clamp(fwidth(wash)*2.9,0.0,0.69);
 float bamboo = sin(p.x*81.0+p.y*96.0+stipple*0.42);
 float graphite = clamp((0.22+0.46*deep+0.16*bamboo)*(1.0-wash)+relief*0.74+0.2*grid,0.0,1.0);
 vec3 draft = mix(vec3(0.72,0.68,0.55),vec3(0.032,0.071,0.085),graphite)+rim;
 vec3 sketch = underwater*vec3(0.31,0.6,0.82)+vec3(0.022,0.12,0.19)*grid;
 vec3 u = p-centre.xyz;
 float dist = mix(length(u)-centre.w,dot(u,axis.xyz),axis.w)+stipple*dyn.x*0.049;
 float dissolve = dyn.z*smoothstep(-0.009,0.009,dist);
 vec3 ui = mix(mix(underwater,sketch,dyn.w),draft,dissolve)+dyn.z*vec3(0.52,0.83,1.02)*exp(-abs(dist)*55.0);
 return mix(ui,vec3(0.11,0.16,0.19)+vec3(0.28)*grid,step(opt.w,-0.5));`;

function wallMaterial(device,F,base,sheet){
 const {renderer,nodes}=device,face=uniform(sheet);
 const config={fog:false,side:T.FrontSide};
 if(nodes){
   const m=new MeshBasicNodeMaterial(config);
   const shader=native(renderer.backend.isWebGPUBackend,'waterSection',args,body);
   m.colorNode=Fn(()=>{
    const d=texture(base.depthTexture,screenUV).x;
    const n=face.mul(-2).add(1);
    const image=texture(base.texture,screenUV.add(vec2(n.mul(.0018),.0025).mul(positionWorld.y.negate()))).rgb;
    return shader(positionWorld,cameraPosition,image,F.info,F.axis,F.centre,F.dynTime,F.dyn,F.lamp,positionView.z.negate(),d,face)
   })();return m
 }
 return new T.ShaderMaterial({...config,
  uniforms:{...F,face,matte:{value:base.texture},depthField:{value:base.depthTexture}},
  vertexShader:`varying vec3 world;varying float viewD;
   void main(){vec4 v=modelViewMatrix*vec4(position,1.);
      world=(modelMatrix*vec4(position,1.)).xyz;viewD=-v.z; gl_Position=projectionMatrix*v;}`,
  fragmentShader:`varying vec3 world; varying float viewD;
    uniform vec2 dimensions;uniform vec4 info,axis,centre,dynTime,dyn;uniform vec3 lamp;uniform float face;
    uniform sampler2D matte,depthField;
    vec3 waterSection(${args}){${body}}
    void main(){
      vec2 st=gl_FragCoord.xy/dimensions;
      float d=texture2D(depthField,st).r;
      vec3 img=texture2D(matte,st+vec2((1.-2.*face)*.0018,-.0025)*(-world.y)).rgb;
      gl_FragColor=vec4(waterSection(world,cameraPosition,img,info,axis,centre,dynTime,dyn,lamp,viewD,d,face),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`})
}
function addRims(group,bank){
 const geo=new T.BufferGeometry(),pos=[],indices=[],colors=[];
 const tracks=[[-6.1,bank(-6.1),6.3,0,1],[6.1,bank(6.1),6.3,0,-1],[6.3,-6.1,6.1,1,-1]];
 for(const [a,l,h,dim,sign] of tracks){
   const start=pos.length/3,rows=6;
   for(let i=0;i<=224;i++){
    const s=l+(h-l)*i/224;
    for(let j=0;j<=rows;j++){
     const w=j/rows,b=a+sign*.072*w,y=.0008+.024*Math.pow(1-w,4);
     const sheen=.55+.39*Math.sin(s*17+dim)*Math.cos(s*29.4)+.1*Math.sin(s*119);
     const k=(.023+Math.exp(-w*8)*.98+.17*Math.exp(-((w-.51)**2)/.027))*sheen;
     pos.push(dim?b:s,y,dim?s:b);colors.push(.008+.38*k,.039+.88*k,.065+1.1*k);
     if(i&&j){const u=start+i*(rows+1)+j;indices.push(u-rows-2,u-1,u,u-rows-2,u,u-rows-1)}
    }
   }
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(indices);
 const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false}));
 mesh.name='Meniscus';group.add(mesh);return mesh
}
function tackle(scene){
 const tip=new T.Vector3(-3.05,-.035,.2);
 const curve=new T.CatmullRomCurve3([new T.Vector3(0,.035,0),new T.Vector3(.24,-.59,5.4),new T.Vector3(.33,-1.42,6.48)]);
 const trace=new T.Mesh(new T.TubeGeometry(curve,44,.009,5,false),new T.MeshBasicMaterial({color:0xc2dfec}));
 const sink=new T.Mesh(new T.LatheGeometry([[.001,-.103],[.034,-.092],[.047,-.051],[.043,-.001],[.019,.049],[.011,.071],[.002,.081]].map(v=>new T.Vector2(...v)),20),new T.MeshBasicMaterial({color:0xe4eaf1}));
 const p=sink.geometry.attributes.position,a=new Float32Array(p.count*3);
 for(let i=0;i<p.count;i++){const t=p.getX(i)/.047,s=.13+.39*(1+t)*.5+1.2*Math.exp(-((t+.41)**2)/.034);a.set([s*.8,s*.9,s],i*3)}
 sink.geometry.setAttribute('color',new T.BufferAttribute(a,3));sink.material.vertexColors=true;
 sink.scale.set(1.17,1.18,1.17);sink.position.set(.33,-1.49,6.48);trace.name='Leader';sink.name='Sinker';
 trace.add(sink);scene.add(trace);
 return {mesh:trace,update(boat,t){trace.position.copy(boat.localToWorld(tip.clone()));trace.rotation.z=Math.sin(t*1.33)*.026;trace.visible=boat.visible&&boat.getObjectByName('SilkTrace').visible}}
}
export function makeGlass(device,F,bank,bed){
 const {renderer:r}=device;
 const group=new T.Group(),sub=new T.Scene();
 sub.background=new T.Color(0x0e2c36);sub.add(bed.group);
 const fishing=tackle(sub);
 const rt=new T.RenderTarget(16,16,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(16,16,T.UnsignedIntType)});
 F.info=uniform(new T.Vector4());F.dimensions=uniform(new T.Vector2());
 const front=wallMaterial(device,F,rt,0),side=wallMaterial(device,F,rt,1);
 for(const sign of [-1,1]){
   const z=6.1*sign,l=bank(z),w=6.3-l;
   const pane=new T.Mesh(new T.PlaneGeometry(w,2.1),front);
   pane.rotation.y=sign===1?0:Math.PI;pane.position.set(l+w/2,-1.05,z);
   pane.name=sign===1?'FrontPane':'BackPane';group.add(pane)
 }
 const pane=new T.Mesh(new T.PlaneGeometry(12.2,2.1),side);
 pane.rotation.y=Math.PI/2;pane.position.set(6.3,-1.05,0);pane.name='RightPane';group.add(pane);
 const rim=addRims(group,bank);
 return {rt,group,sub,fishing,draw(cam,state,s,k,flow,src,lit){
   r.getDrawingBufferSize(F.dimensions.value);
   const size=F.dimensions.value;
   rt.setSize(size.x,size.y);
   F.info.value.set(cam.near,cam.far,cam.isOrthographicCamera?1:0,s.tick);
   fishing.update(src.boat,s.tick/120);
   bed.update(s,k,flow,src.emitter.position,lit,state.light);
   rim.visible=state.channel==='pbr';rim.material.color.setScalar(state.light?1:.2);
   const old=r.getRenderTarget(),auto=r.shadowMap.autoUpdate;
   try{r.shadowMap.autoUpdate=false;r.setRenderTarget(rt);r.render(sub,cam)}
   finally{r.setRenderTarget(old);r.shadowMap.autoUpdate=auto}
 },dispose(){
   rt.dispose();
   fishing.mesh.traverse(o=>{o.geometry.dispose();o.material.dispose()});
   bed.dispose();sub.clear()
 }}
}
