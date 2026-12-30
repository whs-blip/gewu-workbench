import {launch} from './launch.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {shops,tones,windows} from './shops.js';
export {shops,tones,windows};
const V=(...a)=>new T.Vector3(...a);
const C=(hex,gain=1)=>new T.Color(hex).multiplyScalar(gain);
const box=new T.BoxGeometry(),plane=new T.PlaneGeometry(),tube=new T.CylinderGeometry(1,1,1,9);
function layer(root,name){const obj=new T.Group();obj.name=name;root.add(obj);return obj}
function add(root,g,m,x=0,y=0,z=0){
  const o=new T.Mesh(g,m);o.position.set(x,y,z);root.add(o);return o
}
function instance(root,geo,mat,values,name){
  const obj=new T.InstancedMesh(geo,mat,values.length);
  obj.name=name;const node=new T.Object3D();
  values.forEach(([x,y,z,w,h,d,c,q],i)=>{
    node.position.set(x,y,z);node.scale.set(w,h,d);node.quaternion.identity();
    if(q)node.quaternion.copy(q);
    node.updateMatrix();obj.setMatrixAt(i,node.matrix);if(c)obj.setColorAt(i,c)
  });
  root.add(obj);return obj
}
const quat=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z));
const basic=options=>new T.MeshBasicMaterial(options);
const std=options=>new T.MeshStandardMaterial(options);
function canvas(w,h,fn,alpha=false){
  const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);
  const tex=new T.CanvasTexture(c);if(!alpha)tex.colorSpace=T.SRGBColorSpace;return tex
}
function radial(){
  return canvas(128,128,g=>{
    const gr=g.createRadialGradient(64,64,0,64,64,64);
    for(const [n,a] of [[0,1],[.07,.7],[.2,.34],[.45,.11],[1,0]])gr.addColorStop(n,'rgba(255,255,255,'+a+')');
    g.fillStyle=gr;g.fillRect(0,0,128,128)
  },true)
}
export async function city(scene){
  let state=484;const rnd=()=>((state=state*16807%2147483647)/2147483647);
  const load=new T.TextureLoader();
  const [pano,tar,normalMap,roughnessMap,noise]=await Promise.all(['north','tar','tar-normal','tar-rough','shore'].map(a=>load.loadAsync('./assets/'+a+'.webp')));
  for(const tex of [tar,normalMap,roughnessMap,noise]){
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4
  }
  for(const tex of [tar,normalMap,roughnessMap])tex.repeat.set(42,42);
  pano.colorSpace=tar.colorSpace=T.SRGBColorSpace;
  const env=layer(scene,'江口 · 港城'),land=layer(env,'港区远景'),ground=layer(env,'街面'),lights=layer(scene,'街灯与天光');
  const hemi=new T.HemisphereLight(0xb0ddff,0x574c58,1.05),moon=new T.DirectionalLight(0xabdfff,1.3);
  moon.position.set(10,23,-27);lights.add(hemi,moon);
  const fog=new T.FogExp2(0x213f56,.0078);scene.fog=fog;
  scene.background=C(0x0c172b);
  const skyGeo=new T.PlaneGeometry(1,1,150,1);
  const uv=skyGeo.attributes.uv,pt=skyGeo.attributes.position;
  for(let i=0;i<pt.count;i++){
    const t=(uv.getX(i)-.5)*2*Math.PI;
    pt.setXYZ(i,Math.sin(t)*340,(uv.getY(i)*1024-219)*340/652,-Math.cos(t)*340)
  }
  const sky=add(scene,skyGeo,basic({map:pano,fog:false,side:T.DoubleSide,depthWrite:false}));
  sky.name='山海月色';sky.renderOrder=-20;
  const glowTex=radial();
  const halo=(r,x,y,z,size,color,power)=>{
    const o=new T.Sprite(new T.SpriteMaterial({map:glowTex,color:C(color,power),depthWrite:false,blending:T.AdditiveBlending,transparent:true}));
    o.position.set(x,y,z);o.scale.setScalar(size);r.add(o);return o
  };
  const tarMat=std({map:tar,normalMap,normalScale:new T.Vector2(.25,.25),roughnessMap,roughness:1});
  const tarMesh=add(ground,new T.PlaneGeometry(336,336),tarMat,-147,0,0);tarMesh.rotation.x=-Math.PI/2;
  tarMesh.name='雨夜沥青';
  const wet=add(ground,new T.PlaneGeometry(510,510),basic(),0,.013,0);wet.name='街灯与江面反射';wet.rotation.x=-Math.PI/2;
  const tex=wet.geometry.attributes.uv;
  for(let i=0;i<tex.count;i++)tex.setXY(i,tex.getX(i)*63.75+60.375,tex.getY(i)*63.75+49.125);
  const quay=add(ground,new T.PlaneGeometry(125,345),std({color:0x263746,roughness:.8}),185,.07,0);
  quay.rotation.x=-Math.PI/2;quay.name='江东码头';
  const water=add(ground,new T.PlaneGeometry(250,500),std({color:0x0c2635,roughness:.23,metalness:.42,normalMap}),146,-.04,0);
  water.rotation.x=-Math.PI/2;water.name='潮水';
  const structures=[],marks=[],beads=[],posts=[],pools=[];
  const asphalt=layer(ground,'街道与人行线');
  for(let i=-12;i<=12;i++){
    if(Math.abs(i)%4!==2)marks.push([0,.006,i*5,.085,.007,2.75,C(0xb59e65)]);
  }
  for(const side of [-1,1]){
    for(const z of [20,0,-20]){
      structures.push([side*4.93,.053,z,2.6,.105,12,C(0x46545a)]);
      marks.push([3.4*side,.004,z,.068,.006,12,C(0xc0b577)]);
      for(let j=0;j<10;j++)structures.push([3.64*side,.064,z-5.4+1.2*j,.21,.135,1.17,C(j%2?0x37424c:0x798581)]);
    }
    for(const z of [-30,-10,10,30]){
      for(let j=-5;j<=5;j++)marks.push([j*.61,.004,z+side*4.98,.32,.006,1.16,C(0x95a7a4)]);
    }
  }
  for(const z of [-30,-10,10]){
    for(let j=0;j<10;j++)marks.push([-6-j*4,.005,z,2.1,.006,.08,C(0x929175)])
  }
  instance(asphalt,box,std({roughness:.66}),marks,'斑马线与车道线');
  const yAxis=V(0,1,0);
  function rod(a,b,r,col,dst=posts){
    const p=V(...a),q=V(...b).sub(p);p.addScaledVector(q,.5);
    dst.push([...p.toArray(),r,q.length(),r,C(col),new T.Quaternion().setFromUnitVectors(yAxis,q.normalize())])
  }
  for(let z=-80;z<=80;z+=5){
    rod([20,0,z],[20,1.15,z],.06,0x3a515e);
    beads.push([20,1.2,z,.12,.14,.12,C(0xffba62,1.9)])
  }
  for(const h of [.36,1.04])rod([20,h,-80],[20,h,80],.048,0x495971);
  const lampList=[];
  for(let j=-6;j<=6;j++){
    let side=j%2?-1:1;
    const x=4*side,z=j*20+4.91,ix=x-side*1.24;
    rod([x,.05,z],[x,6.3,z],.072,0x334957);
    rod([x,.05,z],[x,.75,z],.158,0x495357);
    rod([x,6.23,z],[ix,6.54,z],.047,0x415466);
    rod([x,5.73,z],[ix,6.54,z],.035,0x415466);
    structures.push([ix,6.51,z,.88,.16,.43,C(0x182b3b)]);
    beads.push([ix,6.4,z,.74,.062,.32,C(0xffcf93,5)]);
    pools.push([ix,.019,z,9,13,1,C(0xffbf77,.29),quat(-Math.PI/2,0,0)]);
    if(Math.abs(j)<=2){
      halo(lights,ix,6.2,z,4.7,0xffba73,.65);
      lampList.push([ix,z])
    }
  }
  // A cable-stayed bridge over the shipping lane.
  for(const z of [-85,98]){
    structures.push([40,9,z,218,.8,5,C(0x233349)]);
    for(let a=-65;a<=145;a+=2)beads.push([a,9.48,z-Math.sign(z)*2.43,.23,.19,.22,C(0xffbd76,3)]);
    for(const x of [28,107]){
      for(const s of [-1,1])rod([x+s*2.85,-2,z],[x+s*.45,42,z],.68,0x8190a2);
      beads.push([x,42.4,z,.55,.65,.55,C(0xff2817,6)]);
      for(let i=2;i<=10;i++)for(const s of [-1,1]){
        rod([x,26+1.56*i,z],[x+3.8*i*s,9.4,z],.082,0xb6c1cc);
        beads.push([x+3.8*i*s,9.75,z,.33,.34,.33,C(0x97ebff,1.9)])
      }
    }
  }
  // Seeded building atlas. Local tones above 1 survive the HDR chain.
  const tower=canvas(1024,1024,(g,w,h)=>{
    g.fillStyle='#142432';g.fillRect(0,0,w,h);
    for(let j=0;j<32;j++){
      const stripe=rnd();
      g.fillStyle='#233645';g.fillRect(0,j*32+29,w,2);
      for(let i=0;i<22;i++){
        let x=i*48,y=j*32;
        g.fillStyle='#0c1424';g.fillRect(x+3,y+3,42,25);
        g.fillStyle='#172d3d';g.fillRect(x+4,y+5,38,20);
        if(rnd()<.13+.33*stripe){
          g.fillStyle=rnd()<.55?'#ffbd81':rnd()<.5?'#70bbc8':'#e9dcbe';g.globalAlpha=.35+.65*rnd();
          g.fillRect(x+4,y+6,36,14+rnd()*6);g.globalAlpha=1
        }
        g.fillStyle='#122330';g.fillRect(x+19,y+5,2,22);g.fillRect(x+29,y+5,1,20);
        if(rnd()<.3){g.fillStyle='#10202d9c';g.fillRect(x+3,y+4,39,5+10*rnd())}
      }
    }
  });
  tower.wrapS=tower.wrapT=T.RepeatWrapping;
  function blocks(far){
    const array=[];
    function block(x,z,w,h,d){
      const geo=box.clone();geo.scale(w,h,d);geo.translate(x,h/2,z);
      const f=geo.attributes.uv,co=[],a=rnd(),b=rnd(),c=.62+.55*rnd();
      for(let i=0;i<f.count;i++){
        const roof=i>=8&&i<16;
        f.setXY(i,roof?.0011:Math.round((a+f.getX(i)*(i<8?d:w)/35)*22)/22,roof?.001:Math.round((b+f.getY(i)*h/66)*32)/32);
        co.push(c*.9,c,c)
      }
      geo.setAttribute('color',new T.Float32BufferAttribute(co,3));array.push(geo);
      structures.push([x,h+.2,z,w+.12,.4,d+.12,C(0x1c3446)]);
      structures.push([x+w*.13,h+.83,z,w*.42,1.6,d*.62,C(0x243649)]);
      if(rnd()<.66){
        rod([x,h,z],[x,h+3,z],.058,0x2c4757);
        beads.push([x,h+3,z,.17,.22,.17,C(0xff3025,2.5)])
      }
    }
    if(far){
      for(let z=-160;z<=160;z+=18)for(let x=-156;x<=170;x+=19){
        if((x>-50&&x<129)||(x>-140&&x<120&&Math.abs(z)<39))continue;
        if(Math.abs(z)>76&&Math.abs(z)<108&&x>-80)continue;
        const w=8+8*rnd(),h=9+(x<-105||x>125?62:29)*rnd()**1.65;
        block(x,z,w,h,9+7*rnd())
      }
    }else{
      for(let z=-60;z<=60;z+=20)for(const x of [-39,-26,-11,11]){
        if(Math.abs(x)===11&&Math.abs(z)<30)continue;
        if(x===-26)continue;
        block(x,z,Math.abs(x)==11?11:12,5+rnd()*7,12)
      }
    }
    const mesh=add(land,mergeGeometries(array),basic({map:tower,color:C(0xeeeeff,far?1.7:.98),vertexColors:true}));
    mesh.name=far?'城市轮廓':'沿江公寓'
  }
  blocks(true);blocks(false);
  instance(land,box,std({roughness:.68}),structures,'梁柱与屋面');
  instance(land,tube,std({roughness:.6}),posts,'路灯与桥索');
  instance(lights,box,basic({}),beads,'航标');
  const poolMat=basic({transparent:true,map:glowTex,blending:T.AdditiveBlending,depthWrite:false});
  const groundLights=instance(ground,plane,poolMat,pools,'路面光晕');groundLights.renderOrder=3;
  const lit=windows.map(([x,y,z],i)=>{
    const pl=new T.PointLight(tones[i],19,11,1.75);pl.position.set(x*.74,y+.16,z);pl.name=shops[i];lights.add(pl);
    const halo0=halo(lights,x*.88,y,z,7,tones[i],.36);
    const o=add(ground,plane,poolMat.clone(),x*.70,.118,z);o.rotation.x=-Math.PI/2;o.scale.set(8,11,1);o.renderOrder=3;
    o.material.color.setHex(tones[i]).multiplyScalar(.33);return {pl,halo0,o}
  });
  const head=add(ground,plane,poolMat.clone());head.rotation.order='YXZ';head.rotation.x=-Math.PI/2;
  head.scale.set(4.2,10,1);head.material.color.setHex(0xffe5a3);head.renderOrder=4;
  const ferry=layer(env,'末班渡船');
  const hull=[],buoys=[];
  for(const [w,d,y,h,color] of [[6,20,.7,1.8,0x4a1c1a],[5.6,16,2.15,1.76,0xd2c29f],[5.92,16.5,3.12,.19,0x1e4c64],[4,6,3.83,1.34,0xc4c9bb],[1.2,1.2,5,2,0x763237]])
    hull.push([0,y,0,w,h,d,C(color)]);
  for(let i=-7;i<=7;i+=1.25)for(const s of [-1,1])buoys.push([s*2.81,2.3,i,.052,.89,.87,C(0xffbc77,2.1)]);
  for(const z of [-8,8])buoys.push([0,2.32,z,4.9,.93,.08,C(0xffd494,1.8)]);
  instance(ferry,box,std({roughness:.55}),hull,'船身');instance(ferry,box,basic({}),buoys,'舷窗');
  halo(ferry,0,6,0,2.5,0xff7755,2);
  const boat=launch(ferry);
  // Small bright rain streaks in a volume that follows the camera in whole cells.
  const count=2300,arr=new Float32Array(count*6),points=arr.map(()=>rnd());
  const rainGeo=new T.BufferGeometry();rainGeo.setAttribute('position',new T.BufferAttribute(arr,3));
  const rain=new T.LineSegments(rainGeo,new T.LineBasicMaterial({color:0xa7c9dd,transparent:true,opacity:.14,depthWrite:false,blending:T.AdditiveBlending}));
  rain.frustumCulled=false;rain.name='雨丝';scene.add(rain);
  const span=46,wrap=v=>v-span*Math.floor(v/span);
  return {env,lights,ground,wet,noise,update(t,dim,k,cam,bike,light,fx){
    const p=cam.position;
    scene.fog=fx?fog:null;fog.density=k.fog/1000;lights.visible=light;
    sky.position.copy(p);
    ferry.position.set(44,.11*Math.sin(t),54-(t*.71)%120);ferry.rotation.z=.033*Math.sin(t*.53);boat(p,t);
    for(let i=0;i<lit.length;i++){
      const {pl,halo0,o}=lit[i],amt=(1-dim[i])*(i===3?1.2+.08*Math.sin(5*t):1);
      pl.intensity=amt*19;halo0.material.opacity=.55*amt;o.material.opacity=light?amt:0
    }
    head.visible=bike&&light;
    if(head.visible){const d=cam.getWorldDirection(V());head.position.set(p.x+5*d.x,.022,p.z+5*d.z);head.rotation.y=Math.atan2(d.x,d.z)}
    rain.visible=fx&&k.rain>0;
    if(rain.visible){
      const len=Math.floor(count*k.rain);rainGeo.setDrawRange(0,2*len);
      for(let i=0;i<len*6;i+=6){
        const x=wrap(points[i]*span+t*k.wind*3-p.x)+p.x-span/2;
        const y=wrap(points[i+1]*span-t*(12+points[i+3]*6)-p.y)+p.y-span/2;
        const z=wrap(points[i+2]*span-p.z)+p.z-span/2;
        arr[i]=x;arr[i+1]=y;arr[i+2]=z;arr[i+3]=x-.044*k.wind;arr[i+4]=y+.13+.125*points[i+4];arr[i+5]=z
      }
      rainGeo.attributes.position.needsUpdate=true
    }
  }}
}
