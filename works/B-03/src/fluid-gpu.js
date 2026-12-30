import { DataTexture, LinearFilter, RGBAFormat, HalfFloatType, DataUtils } from 'three';
import { wgsl } from './fluid-wgsl.js';
import { glsl } from './fluid-glsl.js';

// 每次以末子步起点的格心速度、涡量和示踪量作为输入，显卡独立重算该子步。
// 由粗网格承担回放和测量，GPU 域承担表面输运。不存在沿渲染帧累加的隐式时钟。
const iterations=8;
function tiles(){
 return [[168,64,26,32,.05],[160,48,40,24,.08]].map(([w,h,x,y,dx],id)=>{
  const texture=new DataTexture(new Uint16Array(4*w*h),w,h,RGBAFormat,HalfFloatType);
  texture.minFilter=texture.magFilter=LinearFilter;texture.generateMipmaps=false;
  texture.flipY=false;texture.name=id?'舟 · 速度 / 涡量 / 示踪量':'礁 · 速度 / 涡量 / 示踪量';
  texture.needsUpdate=true;
  const ratio=id?2:1,sw=w/ratio,sh=h/ratio;
  return {id,w,h,x,y,dx,sw,sh,texture,params:new Float32Array([x,y,dx,ratio,0,0,0,0]),cold:new Float32Array(4*sw*sh)}
 })
}
function params(tile,f){
 const u=tile.params;
 u[4]=f.inflowSpeed;u[5]=f.viscosity;u[6]=f.vorticity;u[7]=f.hasPrevious?f.dt:0;
 tile.seed=f.hasPrevious?f.previous:f.pack(tile.cold)
}
export async function createFluid(renderer){
 const fields=tiles(),gpu=!!renderer.backend?.isWebGPUBackend;
 const stats={backend:'',updates:0,dispatches:0,drawCalls:0,tick:null,iterations,disposed:false};
 let solver,latest,version=-1;
 try{
  for(const tile of fields)renderer.initTexture(tile.texture);
  solver=gpu?await compute(renderer,fields):pingPong(renderer,fields)
 }catch(e){for(const tile of fields)tile.texture.dispose();throw e}
 stats.backend=solver.backend;
 return {rock:fields[0].texture,boat:fields[1].texture,stats,backend:solver.backend,
  update(f){
   if(stats.disposed)throw Error('流体计算器已释放');
   stats.dispatches=stats.drawCalls=0;
   if(f===latest&&version===f.revision)return;
   params(fields[0],f);params(fields[1],f.boat);
   const count=solver.submit();
   if(gpu)stats.dispatches=count;else stats.drawCalls=count;
   latest=f;version=f.revision;stats.updates++;stats.tick=f.tick
  },
  async probe(domain='rock',x=46,y=32){
   const tile=fields[domain==='boat'?1:0];
   if(stats.disposed||!latest||!Number.isInteger(x)||!Number.isInteger(y)||x<0||x>=tile.w||y<0||y>=tile.h)throw Error('无法读取此流体格点');
   return solver.probe(tile,x,y)
  },
  dispose(){
   if(stats.disposed)return;
   latest=null;solver.dispose();stats.disposed=true;
   for(const t of fields){t.seed=null;t.texture.dispose()}
  }
 }
}

async function compute(renderer,fields){
 const backend=renderer.backend,device=backend.device,queue=device.queue;
 const module=device.createShaderModule({label:'B-03 river',code:wgsl});
 const info=await module.getCompilationInfo(),errors=info.messages.filter(e=>e.type==='error');
 if(errors.length)throw Error(errors.map(e=>e.lineNum+' · '+e.message).join('\n'));
 const visibility=GPUShaderStage.COMPUTE;
 const layout=device.createBindGroupLayout({entries:[
   {binding:0,visibility,texture:{sampleType:'unfilterable-float'}},
   {binding:1,visibility,storageTexture:{access:'write-only',format:'rgba16float'}},
   {binding:2,visibility,buffer:{type:'uniform'}}
 ]});
 const pipelineLayout=device.createPipelineLayout({bindGroupLayouts:[layout]});
 const passes=await Promise.all(['advect','jacobi','project'].map(entryPoint=>
  device.createComputePipelineAsync({layout:pipelineLayout,compute:{module,entryPoint}})
 ));
 const resources=[];
 const keep=obj=>{resources.push(obj);return obj};
 for(const t of fields){
  const {w,h,sw,sh}=t;
  const tx=(width,height,format,extra)=>keep(device.createTexture({size:[width,height],format,usage:GPUTextureUsage.TEXTURE_BINDING|extra}));
  t.input=tx(sw,sh,'rgba32float',GPUTextureUsage.COPY_DST);
  t.target=backend.get(t.texture).texture;
  t.paramsGPU=keep(device.createBuffer({size:32,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}));
  t.a=tx(w,h,'rgba16float',GPUTextureUsage.STORAGE_BINDING);
  t.b=tx(w,h,'rgba16float',GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.COPY_SRC);
  function bind(src,dst){
    return device.createBindGroup({layout,entries:[
     {binding:0,resource:src.createView()},{binding:1,resource:dst.createView()},{binding:2,resource:{buffer:t.paramsGPU}}
    ]})
  }
  t.slots=[bind(t.input,t.a),bind(t.a,t.b),bind(t.b,t.a)]
 }
 return {backend:'WebGPU · WGSL compute',
  submit(){
   const encoder=device.createCommandEncoder();let count=0;
   for(const t of fields){
    queue.writeBuffer(t.paramsGPU,0,t.params);
    queue.writeTexture({texture:t.input},t.seed,{bytesPerRow:t.sw*16},[t.sw,t.sh]);
    const pass=encoder.beginComputePass();
    const run=(p,b)=>{pass.setPipeline(passes[p]);pass.setBindGroup(0,t.slots[b]);pass.dispatchWorkgroups(Math.ceil(t.w/8),Math.ceil(t.h/8));count++};
    run(0,0);
    for(let i=0;i<iterations;i++)run(1,1+i%2);
    run(2,1);pass.end();
    encoder.copyTextureToTexture({texture:t.b},{texture:t.target},[t.w,t.h])
   }
   queue.submit([encoder.finish()]);return count
  },
  async probe(tile,x,y){
   const dst=device.createBuffer({size:256,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
   try{
    const encoder=device.createCommandEncoder();
    encoder.copyTextureToBuffer({texture:tile.target,origin:[x,y]},{buffer:dst,bytesPerRow:256},[1,1]);
    queue.submit([encoder.finish()]);await dst.mapAsync(GPUMapMode.READ);
    return Array.from(new Uint16Array(dst.getMappedRange(),0,4),n=>DataUtils.fromHalfFloat(n))
   }finally{dst.destroy()}
  },
  dispose(){for(const res of resources)res.destroy();resources.length=0}
 }
}

function pingPong(renderer,fields){
 const gl=renderer.getContext();
 if(!gl.getExtension('EXT_color_buffer_float')&&!gl.getExtension('EXT_color_buffer_half_float'))throw Error('此 WebGL2 设备不支持可渲染半浮点纹理');
 const textures=[],frames=[],program=gl.createProgram(),vao=gl.createVertexArray();
 function dispose(){
  for(const t of textures)gl.deleteTexture(t);
  for(const f of frames)gl.deleteFramebuffer(f);
  gl.deleteProgram(program);gl.deleteVertexArray(vao)
 }
 function compile(kind,source){
  const sh=gl.createShader(kind);
  try{
   gl.shaderSource(sh,source);gl.compileShader(sh);
   if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
   gl.attachShader(program,sh)
  }finally{gl.deleteShader(sh)}
 }
 function tex(w,h,format){
  const t=gl.createTexture();textures.push(t);gl.bindTexture(gl.TEXTURE_2D,t);
  gl.texStorage2D(gl.TEXTURE_2D,1,format,w,h);
  for(const n of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,n,gl.NEAREST);
  return t
 }
 function attached(texture){
  const fb=gl.createFramebuffer();frames.push(fb);gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('流场浮点帧缓冲不完整');
  return {texture,fb}
 }
 const loc={};
 try{
  compile(gl.VERTEX_SHADER,`#version 300 es
  void main(){vec2 v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,0.,1.);}`);
  compile(gl.FRAGMENT_SHADER,glsl);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  for(const id of ['field','mode','grid','coeff'])loc[id]=gl.getUniformLocation(program,id);
  gl.activeTexture(gl.TEXTURE0);
  for(const t of fields){
   t.input=tex(t.sw,t.sh,gl.RGBA32F);
   t.a=attached(tex(t.w,t.h,gl.RGBA16F));t.b=attached(tex(t.w,t.h,gl.RGBA16F));
   const target=renderer.backend?renderer.backend.get(t.texture).textureGPU:renderer.properties.get(t.texture).__webglTexture;
   if(!target)throw Error('Three.js 未初始化流场纹理');
   t.output=attached(target)
  }
 }catch(e){dispose();throw e}finally{renderer.resetState()}
 return {backend:'WebGL2 · GLSL FBO ping-pong',
  submit(){
   let count=0;
   try{
    gl.bindVertexArray(vao);gl.useProgram(program);
    gl.activeTexture(gl.TEXTURE0);gl.bindSampler(0,null);gl.uniform1i(loc.field,0);
    for(const cap of [gl.BLEND,gl.DEPTH_TEST,gl.STENCIL_TEST,gl.CULL_FACE,gl.SCISSOR_TEST])gl.disable(cap);
    gl.colorMask(true,true,true,true);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    const draw=(mode,input,dst)=>{
     gl.uniform1i(loc.mode,mode);gl.bindTexture(gl.TEXTURE_2D,input);gl.bindFramebuffer(gl.FRAMEBUFFER,dst.fb);
     gl.drawArrays(gl.TRIANGLES,0,3);count++
    };
    for(const t of fields){
     gl.viewport(0,0,t.w,t.h);
     gl.bindTexture(gl.TEXTURE_2D,t.input);
     gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,t.sw,t.sh,gl.RGBA,gl.FLOAT,t.seed);
     gl.uniform4fv(loc.grid,t.params,0,4);gl.uniform4fv(loc.coeff,t.params,4,4);
     draw(0,t.input,t.a);
     for(let i=0;i<iterations;i+=2){draw(1,t.a.texture,t.b);draw(1,t.b.texture,t.a)}
     draw(2,t.a.texture,t.output)
    }
   }finally{gl.bindVertexArray(null);gl.bindTexture(gl.TEXTURE_2D,null);renderer.resetState()}
   return count
  },
  probe(tile,x,y){
   const dst=new Float32Array(4);
   try{gl.bindFramebuffer(gl.READ_FRAMEBUFFER,tile.output.fb);gl.readPixels(x,y,1,1,gl.RGBA,gl.FLOAT,dst)}
   finally{gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null)}
   return Array.from(dst)
  },
  dispose
 }
}
