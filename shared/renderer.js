import * as T from 'three';
import {WebGPURenderer} from 'three/webgpu';
export async function makeRenderer(kind,log){
  const options={antialias:true,alpha:true,powerPreference:'high-performance'};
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
// 以线性亮度在经纬环境图中放置摄影棚柔光箱，避免任何在线 HDR 依赖。
function softboxes(){
  const w=512,h=256,data=new Uint16Array(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=x/w,v=y/h,i=(y*w+x)*4;
    const rgb=[.05,.075,.087].map(k=>k*(.25+v));
    for(const [a,b,c,d,p,q,r] of [[.78,.64,.048,.205,5.3,6,6.7],[.985,.56,.021,.25,3,1.8,.92],[.42,.68,.1,.035,3.1,2.4,1.8],[.25,.8,.24,.085,1,1.6,1.85],[.59,.54,.012,.19,2.5,2.3,2]]){
      const l=Math.exp(-Math.pow((u-a)/c,6)-Math.pow((v-b)/d,6));
      rgb[0]+=l*p;rgb[1]+=l*q;rgb[2]+=l*r;
    }
    for(let j=0;j<4;j++)data[i+j]=T.DataUtils.toHalfFloat(rgb[j]??1)
  }
  const tex=new T.DataTexture(data,w,h,T.RGBAFormat,T.HalfFloatType);
  tex.mapping=T.EquirectangularReflectionMapping;tex.needsUpdate=true;return tex
}
function studioFloor(){
  const c=document.createElement('canvas');c.width=c.height=1024;
  const g=c.getContext('2d'),bg=g.createRadialGradient(512,512,0,512,512,512);
  bg.addColorStop(0,'#141b1e');bg.addColorStop(.16,'#162227');bg.addColorStop(.36,'#131d20');bg.addColorStop(.75,'#1d2a2f');bg.addColorStop(1,'#10171c');
  g.fillStyle=bg;g.fillRect(0,0,1024,1024);
  const shadow=g.createRadialGradient(512,512,76,512,512,109);
  shadow.addColorStop(0,'#020406');shadow.addColorStop(.48,'#070b0dd8');shadow.addColorStop(1,'#00000000');
  g.fillStyle=shadow;g.fillRect(0,0,1024,1024);
  let s=81623;const a=g.getImageData(0,0,1024,1024);
  for(let i=0;i<a.data.length;i+=4){const d=((s=s*16807%2147483647)/2147483647-.5)*5;for(let j=0;j<3;j++)a.data[i+j]+=d}
  g.putImageData(a,0,0);
  const fade=g.createRadialGradient(512,512,100,512,512,410);
  fade.addColorStop(0,'#fff');fade.addColorStop(.46,'#ffffff56');fade.addColorStop(1,'#ffffff00');
  g.globalCompositeOperation='destination-in';g.fillStyle=fade;g.fillRect(0,0,1024,1024);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
  const o=new T.Mesh(new T.PlaneGeometry(3.6,3.6),new T.MeshStandardMaterial({map:tex,roughness:.93,metalness:.04,transparent:true,depthWrite:false}));
  o.rotation.x=-Math.PI/2;o.position.y=-.00025;o.receiveShadow=true;return o
}
export function studio(scene){
  const env=softboxes(),floor=studioFloor(),fog=new T.FogExp2(0x19262c,.125);
  const lights=new T.Group();lights.name='Studio';lights.userData.label='影棚灯光';
  function add(name,label,light,p){light.name=name;light.userData.label=label;light.position.set(...p);lights.add(light);return light}
  const key=add('Key','主光 · 暖白',new T.DirectionalLight(0xffebcd,2.15),[-.9,1.5,.66]);
  key.castShadow=true;key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera,{left:-.61,right:.61,bottom:-.61,top:.61,near:.2,far:3.5});key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias=-.00024;key.shadow.normalBias=.0007;key.shadow.radius=3;
  add('Rim','轮廓光 · 月青',new T.DirectionalLight(0xb3e8ff,2.65),[.15,.66,-1]);
  add('Fill','天光',new T.HemisphereLight(0xe2f7ff,0x735b48,.51),[0,1,0]);
  const base=new T.AmbientLight(0xffffff,1.55);
  scene.add(lights,floor,base);scene.environment=env;
  return {lights,update(enabled,fx){
    scene.environmentIntensity=enabled?.83:.21;base.visible=!enabled;
    lights.visible=enabled;scene.fog=fx?fog:null;
  },dispose(){env.dispose();key.shadow.dispose()}}
}
