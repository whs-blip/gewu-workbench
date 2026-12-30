import * as T from 'three';
import {WebGPURenderer} from 'three/webgpu';
export async function makeRenderer(kind,log){
  const options={antialias:false,alpha:true,powerPreference:'high-performance'};
  if(kind!=='webgl'){
    let r,initialized=false;
    try{
      if(kind!=='nodes'&&!navigator.gpu)throw Error('浏览器未开放 WebGPU');
      if(kind!=='nodes'&&/Chrom(e|ium)\/(\d+)/.test(navigator.userAgent)&&Number(RegExp.$2)<146)
        throw Error('此 Chromium 版本与 r187 的纹理视图接口不兼容');
      r=new WebGPURenderer({...options,forceWebGL:kind==='nodes'});
      await r.init();initialized=true;
      const actual=r.backend.isWebGPUBackend;
      if(kind!=='nodes'&&!actual)throw Error('未取得 WebGPU 设备');
      return prepare(r,true,actual?'WebGPU · TSL':'WebGL2 · TSL');
    }catch(e){
      if(initialized)r.dispose();
      log('warn',e.message+'，已回退至独立 WebGL2');
    }
  }
  return prepare(new T.WebGLRenderer(options),false,'WebGL2 · GLSL')
}
function prepare(renderer,nodes,label){
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  renderer.info.autoReset=false;
  renderer.setClearColor(0x000000,0);
  let w=0,h=0,d=0;
  function resize(width,height,quality,one=false){
    const s=one?1:Math.min(devicePixelRatio,1.75,Math.sqrt(3900000/(width*height)))*({high:1,medium:.8,low:.56})[quality];
    if(w===width&&h===height&&d===s)return;
    w=width;h=height;d=s;renderer.setDrawingBufferSize(width,height,s);
  }
  function draw(scene,camera){
    renderer.info.reset();renderer.render(scene,camera);
    const stat=renderer.info.render;
    return {calls:nodes?stat.drawCalls:stat.calls,tri:stat.triangles,renderCalls:nodes?stat.calls:null}
  }
  return {renderer,nodes,label,draw,resize}
}
