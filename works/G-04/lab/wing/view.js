import * as T from 'three';
import {OrbitControls} from '../../../../vendor/addons/controls/OrbitControls.js';
const BRAND_NAME='熄灯以北';
import {bind,validate,pose,author,hz,maxBytes} from './sparse.js';
const el=id=>document.getElementById(id),stage=el('stage');
el('brand').textContent=BRAND_NAME;
async function texture(type){
  const map=await new T.TextureLoader().loadAsync('./wing-'+type+'.webp');
  map.flipY=false;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
  return map
}
async function setup(){
  const [spec,normalMap,roughnessMap]=await Promise.all([
    fetch('./tern-sections.json').then(r=>r.json()),texture('normal'),texture('roughness')
  ]);
  const model=bind(spec),stock=validate(model,author(model)),{mesh,nodes,rest}=model;
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  stage.append(renderer.domElement);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.02,30);
  const orbit=new OrbitControls(camera,renderer.domElement);
  orbit.enablePan=false;orbit.minDistance=.7;orbit.maxDistance=6;
  function resize(){
    const w=stage.clientWidth,h=stage.clientHeight;
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
    draw();
  }
  function home(){
    const fit=Math.max(1,1.42/camera.aspect);
    camera.position.set(-.99*fit,1.19*fit,-1.90*fit);
    orbit.target.set(0,.04,0);orbit.update();draw();
  }
  const bird=new T.Mesh(mesh,new T.MeshStandardMaterial({
    vertexColors:true,normalMap,normalScale:new T.Vector2(.43,.43),roughnessMap,roughness:.76
  }));
  const ghost=new T.Mesh(mesh.clone(),new T.MeshBasicMaterial({
    color:0x77cacb,transparent:true,opacity:.14,wireframe:true,depthWrite:false
  }));
  const points=new T.BufferGeometry();
  points.setAttribute('position',new T.BufferAttribute(new Float32Array(nodes.length*3),3));
  const icon=document.createElement('canvas');icon.width=icon.height=32;
  const dot=icon.getContext('2d');
  dot.beginPath();dot.arc(16,16,12,0,Math.PI*2);dot.fillStyle='#ffc674';dot.fill();
  dot.lineWidth=3;dot.strokeStyle='#5c3822';dot.stroke();
  const pins=new T.Points(points,new T.PointsMaterial({
    size:8,sizeAttenuation:false,map:new T.CanvasTexture(icon),transparent:true,
    depthWrite:false,depthTest:false,toneMapped:false
  }));
  pins.frustumCulled=false;pins.renderOrder=4;
  scene.add(bird,ghost,pins,new T.HemisphereLight(0xd2e9ff,0x7599bf,1.55));
  function light(color,power,x,y,z){
    const l=new T.DirectionalLight(color,power);l.position.set(x,y,z);scene.add(l)
  }
  light(0xffefd7,2.22,-2,3,-2);light(0x9cdfff,2.4,1.5,1,2.5);
  el('counts').textContent=[mesh.attributes.position.count.toLocaleString()+' 顶点',(mesh.index.count/3).toLocaleString()+' 三角面','UV 固定'].join('  ·  ');
  el('id').textContent=model.id.slice(0,16)+'…';el('id').title=model.id;
  el('showLabel').textContent='显示 '+nodes.length+' 个表面节点';
  const pixels=el('code').getContext('2d');
  for(const [i,hex] of [...model.id].entries()){
    pixels.fillStyle='rgba(151,228,221,'+(.14+.055*parseInt(hex,16))+')';
    pixels.fillRect((i%8)*11,(i>>3)*5.5,9,4);
  }
  let mode='pose',clip=stock,index=0,playing=true,time=0,last=performance.now();
  const tip=nodes.reduce((best,v,i)=>rest[3*v]>rest[3*nodes[best]]?i:best,0);
  function graph(){
    const c=el('curve'),g=c.getContext('2d');
    const w=c.width=Math.round(c.clientWidth*devicePixelRatio),h=c.height=Math.round(c.clientHeight*devicePixelRatio);
    const samples=clip.frames.map(f=>f[3*tip+1]);
    const cap=Math.max(.01,...samples.map(Math.abs));
    const x=i=>i/(samples.length-1)*(w-2)+1;
    g.fillStyle='#31454d';g.fillRect(0,h/2,w,1.2);
    g.beginPath();
    samples.forEach((v,i)=>g.lineTo(x(i),h*(.5-.43*v/cap)));
    g.strokeStyle='#76bfb9';g.lineWidth=1.5*devicePixelRatio;g.stroke();
    g.fillStyle='#f0bf7d';g.fillRect(x(index)-devicePixelRatio,0,2*devicePixelRatio,h);
  }
  function draw(){renderer.render(scene,camera)}
  function update(){
    const active=mode==='rest'?null:clip.frames[index];
    pose(model,active);
    const xyz=mesh.attributes.position.array;
    ghost.visible=mode==='pair';
    let max=0;
    for(let i=0;i<nodes.length;i++){
      const k=3*nodes[i];
      points.attributes.position.setXYZ(i,xyz[k],xyz[k+1],xyz[k+2]);
      max=Math.max(max,Math.hypot(xyz[k]-rest[k],xyz[k+1]-rest[k+1],xyz[k+2]-rest[k+2]));
    }
    points.attributes.position.needsUpdate=true;
    el('delta').textContent=(max*1000).toFixed(1)+' mm';
    el('seek').value=index;
    el('frame').textContent=(index+1)+' / '+clip.frames.length;
    graph();draw();
  }
  function pause(){playing=false;el('toggle').textContent='播放';time=0}
  function select(key){
    mode=key;
    document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(key===b.dataset.mode)));
    update();
  }
  function install(data,name){
    clip=data;index=0;time=0;
    el('source').textContent=name;el('freq').textContent=clip.hz+' Hz';
    el('seek').max=clip.frames.length-1;
    select('pose');
  }
  const message=(msg,error=false)=>{
    el('message').textContent=msg;
    el('message').classList.toggle('error',error);
  };
  el('file').onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    try{
      if(file.size>maxBytes)throw Error('轨迹文件大于 12 MiB');
      const input=validate(model,JSON.parse(await file.text()));
      pause();install(input,'载入轨迹');
      message('载入成功，已停在首帧。');
    }catch(err){message(err instanceof SyntaxError?'无法读取 JSON。':err.message,true)}
    finally{e.target.value=''}
  };
  el('open').onclick=()=>el('file').click();
  el('save').onclick=()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(clip)],{type:'application/json'}));
    a.download='tern-motion.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  };
  el('reset').onclick=()=>{pause();install(stock,'内置振翅');message('内置振翅已恢复，停在首帧。')};
  el('toggle').onclick=()=>{
    if(playing){pause();return}
    last=performance.now();playing=true;el('toggle').textContent='暂停';
  };
  el('step').onclick=()=>{pause();index=(index+1)%clip.frames.length;update()};
  el('seek').oninput=e=>{pause();index=Number(e.target.value);update()};
  el('show').onchange=e=>{pins.visible=e.target.checked;draw()};
  el('home').onclick=home;
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>select(b.dataset.mode));
  orbit.addEventListener('change',draw);
  const observer=new ResizeObserver(()=>{resize();graph()});observer.observe(stage);
  function loop(){
    const now=performance.now(),dt=Math.min(.05,(now-last)/1000);
    last=now;
    if(playing){
      time+=dt*hz*Number(el('rate').value);
      if(time>=1){index=(index+Math.floor(time))%clip.frames.length;time%=1;update()}
    }
    requestAnimationFrame(loop);
  }
  el('loading').hidden=true;
  install(stock,'内置振翅');resize();home();
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)pause();
  requestAnimationFrame(loop);
  document.body.dataset.ready='true';
}
setup().catch(err=>{el('loading').textContent='启动失败。请从本机服务打开，并启用 WebGL2。'+err.message;console.error(err)});
