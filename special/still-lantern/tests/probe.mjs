// Browser-only checks. Run from a same-origin page with a fresh renderer.
import * as T from '../runtime/three.webgpu.js'
import {vec4,uv,float,smoothstep,mix} from '../runtime/three.tsl.js'
import {focus,kernel,STOP} from '../runtime/field.mjs'
import {tape} from '../runtime/sound.mjs'
export async function fieldProbe(forceWebGL=false){
 const renderer=new T.WebGPURenderer({forceWebGL})
 await renderer.init()
 const gl=renderer.backend.isWebGPUBackend?'WebGPU':'WebGL2'
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,5)
 cam.position.z=1
 const target=new T.RenderTarget(80,1,{depthBuffer:false})
 const mat=new T.MeshBasicNodeMaterial(),quad=new T.PlaneGeometry(2,2)
 const params=focus(24),nodes={outer:float(params.outer),inner:float(params.inner),range:float(params.range)}
 const ops={smooth:smoothstep,mul:(a,b)=>a.mul(b),inv:a=>a.oneMinus(),sat:a=>a.saturate()}
 const u=uv().x
 const a=mix(.88,1,u),r=u.mul(params.range)
 const angular=kernel(a,float(1),nodes,ops),radial=kernel(float(1),r,nodes,ops),joint=kernel(a,r,nodes,ops)
 mat.fragmentNode=vec4(angular,radial,joint,1)
 scene.add(new T.Mesh(quad,mat));renderer.setRenderTarget(target);renderer.render(scene,cam)
 const bytes=await renderer.readRenderTargetPixelsAsync(target,0,0,80,1)
 let error=0
 for(let i=0;i<80;i++){
  const u=(i+.5)/80,a=.88+.12*u,r=u*params.range
  const truth=[kernel(a,1,params),kernel(1,r,params),kernel(a,r,params)]
  truth.forEach((x,j)=>{error=Math.max(error,Math.abs(x-bytes[4*i+j]/255))})
 }
 renderer.setRenderTarget(null);target.dispose();mat.dispose();quad.dispose();renderer.dispose()
 return {backend:gl,samples:240,maxAbsError:error,pass:error<=1.01/255}
}
export async function soundProbe(){
 const sr=48000,c=new OfflineAudioContext(1,Math.round(.4*sr),sr)
 const src=c.createOscillator(),env=c.createGain()
 src.frequency.value=660;env.gain.value=.55
 src.connect(env);env.connect(c.destination);src.start()
 tape([{src,env}],.1)
 const result=await c.startRendering(),pcm=result.getChannelData(0)
 function slice(t,dt){
  const a=pcm.slice(Math.round(t*sr),Math.round((t+dt)*sr))
  return {rms:Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length),crossings:a.reduce((s,x,i)=>s+(i>0&&x*a[i-1]<0),0)}
 }
 const before=slice(.04,.04),tail=slice(.23,.04),after=slice(.1+STOP,.1)
 return {sampleRate:sr,stopSeconds:STOP,before,tail,after,pass:before.rms>tail.rms&&tail.rms>.001&&tail.crossings<before.crossings&&after.rms<.00001}
}
