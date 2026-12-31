import * as T from './runtime.js';

const vec = (x,y,z)=>new T.Vector3(x,y,z);

// Linear light from three large studio reflectors. Their edges move across the glaze on orbit.
function softboxes(){
  const w=512, h=w/2, data=new Uint16Array(w*h*4);
  const boxes=[
    [-.6,.65,.48, .36,.16, 8.6, [1,.90,.76]],
    [.78,.32,.45, .082,.44, 6.0, [.78,.91,1]],
    [.33,.65,-.58, .48,.075, 9.4, [1,.81,.58]],
    [-.76,.19,-.52, .12,.36, 3.4, [.70,.92,.94]]
  ].map(([x,y,z,a,b,p,c])=>{
    const n=vec(x,y,z).normalize(), u=vec(z,0,-x).normalize();
    return {n,u,v:n.clone().cross(u),a,b,p,c};
  });
  const d=vec(0,0,0);
  let i=0;
  for(let j=0;j<h;j++){
    const lat=Math.PI*((j+.5)/h-.5), l=Math.cos(lat);
    for(let k=0;k<w;k++){
      const lon=Math.PI*2*((k+.5)/w-.5);
      d.set(l*Math.cos(lon),Math.sin(lat),l*Math.sin(lon));
      const up=Math.max(.0,d.y), glow=.024+up*.14;
      const col=[glow*.84,glow,glow*1.07];
      for(const {n,u,v,a,b,p,c} of boxes){
        if(n.dot(d)<.70)continue;
        const edge=Math.max(Math.abs(d.dot(u))/a,Math.abs(d.dot(v))/b);
        if(edge>1.25)continue;
        const power=p*(1-T.MathUtils.smoothstep(edge,.74,1.25));
        for(let j=0;j<3;j++)col[j]+=c[j]*power;
      }
      for(const value of col)data[i++]=T.DataUtils.toHalfFloat(value);
      data[i++]=0x3c00;
    }
  }
  const map=new T.DataTexture(data,w,h,T.RGBAFormat,T.HalfFloatType);
  map.colorSpace=T.LinearSRGBColorSpace;
  map.mapping=T.EquirectangularReflectionMapping;map.needsUpdate=true;
  return map;
}

export function gallery(renderer,scene,mobile){
  renderer.toneMapping=T.AgXToneMapping;
  renderer.toneMappingExposure=1.18;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const env=softboxes(), pmrem=new T.PMREMGenerator(renderer);
  const reflection=pmrem.fromEquirectangular(env);
  scene.environment=reflection.texture;
  scene.environmentIntensity=.65;
  env.dispose();pmrem.dispose();
  const key=new T.DirectionalLight(0xffebd1,2.35);
  key.position.set(-.115,.20,.135);
  key.target.position.y=.055;key.castShadow=true;
  key.shadow.mapSize.setScalar(mobile?1024:1536);
  Object.assign(key.shadow.camera,{left:-.14,right:.14,bottom:-.14,top:.14,near:.025,far:.55});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias=.00011;
  key.shadow.bias=-.000065;key.shadow.radius=3;
  const edge=new T.DirectionalLight(0xffdda8,2.6);
  edge.position.set(.5,.65,-.78);
  const fill=new T.DirectionalLight(0xc5e7f4,.41);
  fill.position.set(.82,.1,.61);
  scene.add(key,key.target,edge,fill,new T.HemisphereLight(0xd4e9ef,0xa37e62,.28));
  return {
    setLight(t){
      key.position.set(-.115+.31*t,.2-.1*t,.135-.096*t);
      key.intensity=2.35+t*.55;
      scene.environmentRotation.y=t*1.36;
      scene.environmentIntensity=.65-.22*t;
      renderer.shadowMap.needsUpdate=true;
    },
    dispose(){reflection.dispose();key.shadow.dispose()}
  };
}

// The stone, brass and contact layer share the same world-space origin as the sculpture.
function stoneGrain(){
  const n=256, buf=new Uint8Array(n*n);
  let seed=3257;
  for(let i=0;i<buf.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    buf[i]=seed>>>24;
  }
  const map=new T.DataTexture(buf,n,n,T.RedFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(6,6);
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;map.needsUpdate=true;
  return map;
}
function contact(parts){
  const map=document.createElement('canvas');map.width=map.height=512;
  const ctx=map.getContext('2d'),p=vec(0,0,0),s=512/.17;
  for(const mesh of parts){
    const a=mesh.geometry.attributes.position;
    mesh.updateWorldMatrix(true,false);
    for(let i=0;i<a.count;i++){
      p.fromBufferAttribute(a,i).applyMatrix4(mesh.matrixWorld);
      if(p.y>.009)continue;
      ctx.globalAlpha=.32*Math.exp(-p.y*340);
      ctx.fillRect(256+s*p.x-4,256+s*p.z-4,8,8);
    }
  }
  const shadow=document.createElement('canvas');shadow.width=shadow.height=512;
  const c=shadow.getContext('2d');
  c.filter='blur(11px)';c.drawImage(map,0,0);c.filter='blur(3px)';c.drawImage(map,0,0);
  const layer=new T.Mesh(new T.PlaneGeometry(.17,.17),new T.MeshBasicMaterial({
    map:new T.CanvasTexture(shadow),transparent:true,color:0x020504,depthWrite:false
  }));
  layer.rotation.x=-Math.PI/2;layer.position.y=.000025;return layer;
}
export function plinth(scene,parts){
  const stand=new T.Group();stand.scale.set(.935,.74,.935);scene.add(stand);
  const grain=stoneGrain();
  const stone=new T.MeshPhysicalMaterial({color:0x161f1f,roughness:.87,specularIntensity:.19,bumpMap:grain,bumpScale:.000025});
  const dark=new T.MeshStandardMaterial({color:0x141b19,metalness:.5,roughness:.48});
  const brass=new T.MeshStandardMaterial({color:0xba8f52,roughness:.34,metalness:.88});
  function lathe(profile,mat){
    const points=profile.map(([r,y])=>new T.Vector2(r*.001,y*.001));
    const o=new T.Mesh(new T.LatheGeometry(points,192),mat);
    o.receiveShadow=true;stand.add(o);return o;
  }
  lathe([[0,-11.6],[67,-11.6],[69,-11.3],[70,-10.6],[70,-8.5],[73,-8.5],[74,-8],[74,-3.4],[73.7,-2.7],[73.7,-1.9]],dark);
  lathe([[69.9,-10.35],[70.2,-10.32],[70.2,-10.02],[69.9,-10]],brass);
  lathe([[73.9,-7.7],[74.1,-7.6],[74.1,-7.16],[73.9,-7.1]],brass);
  lathe([[73.6,-3.6],[74.12,-3.45],[74.12,-2.28],[73.65,-2],[72,-2]],brass);
  lathe([[73,-2],[73.6,-1.75],[73.6,-.8],[73.37,-.33],[72.8,-.03],[72,0],[0,0]],stone);
  lathe([[69,.007],[68.85,.007]],brass);
  const top=new T.Mesh(new T.CircleGeometry(.07195,192),stone);
  top.rotation.x=-Math.PI/2;top.position.y=.000003;top.receiveShadow=true;stand.add(top);
  const marks=[];
  for(let i=0;i<120;i++){
    const a=2*Math.PI*i/120;
    for(const r of [70.7,i%10?70.16:69.46])marks.push(.001*r*Math.cos(a),.000017,.001*r*Math.sin(a));
  }
  const ring=new T.BufferGeometry();
  ring.setAttribute('position',new T.Float32BufferAttribute(marks,3));
  stand.add(new T.LineSegments(ring,new T.LineBasicMaterial({color:0xb19165,opacity:.52,transparent:true})));
  const shade=contact(parts);shade.scale.setScalar(1/.935);stand.add(shade);
  return (angle,split,isolated)=>{
    stand.visible=angle<Math.PI*.5+.013 && !isolated;
    shade.material.opacity=.94*(1-T.MathUtils.smoothstep(split,0,.12));
  };
}
