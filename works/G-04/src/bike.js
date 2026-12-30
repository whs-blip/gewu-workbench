// Handlebar geometry is authored in centimetres, with the rider facing -Z.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const PI=Math.PI, TAU=2*PI;
function canvasTexture(size,draw,colour=true){
  const c=document.createElement('canvas');
  c.width=c.height=size;
  draw(c.getContext('2d'),size);
  const map=new T.CanvasTexture(c);
  if(colour) map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}

// A camera-space reflection study for metal. The narrow blue strip is the sky,
// the warm strips are lanterns. No dynamic reflection cube needs rendering.
function shopReflection(){
  return canvasTexture(256,(ctx,n)=>{
    const image=ctx.createImageData(n,n);
    const band=(x,c,width)=>Math.exp(-(((x-c)/width)**2));
    for(let p=0;p<n*n;p++){
      let x=(2*(p%n)+1)/n-1,y=1-(Math.floor(p/n)*2+1)/n;
      const d=Math.max(Math.hypot(x,y),1);x/=d;y/=d;
      const z=Math.sqrt(Math.max(0,1-x*x-y*y)),u=2*x*z,v=2*y*z,w=2*z*z-1;
      const rim=.13*band(z,.29,.26)+.72*band(z,.105,.043);
      const sky=(.22+.23*w)*Math.max(v,0)+.32*band(v,.62,.24)+.7*band(v,.46,.04);
      const cool=(band(u,-.65,.10)+band(u,-.33,.025)*.64)*band(v,.28,.75);
      const warm=(band(u,.53,.13)+.86*band(u,.24,.055)+.4*band(u,-.88,.08))*band(v,-.07,.65);
      const road=.23*band(v,-.43,.18)+.29*band(v,-.23,.04);
      const white=rim+1.15*band(v,.67,.047)*band(u,.18,.55)+.7*band(v,-.83,.035);
      const C=[.035+.34*sky+.35*cool+1.35*warm+.69*road,
        .07+.82*sky+1.03*cool+.75*warm+road,
        .095+1.0*sky+1.18*cool+.36*warm+1.06*road];
      for(let i=0;i<3;i++)image.data[4*p+i]=255*(white+C[i]);
      image.data[4*p+3]=255;
    }
    ctx.putImageData(image,0,0);
  });
}
function hideGrip(){
  let seed=93;
  function random(){return (seed=seed*16807%2147483647)/2147483647}
  const n=256,h=Float32Array.from({length:n*n},(_,i)=>
    .57*random()+.18*Math.sin(5.6*(i%n)+Math.cos(i/n*1.5))+.25*Math.sin((i%n)*.49-i/n*.22));
  function pack(normal){
    return canvasTexture(n,ctx=>{
      const map=ctx.createImageData(n,n);
      h.forEach((v,i)=>{
        const x=h[(i+1)%h.length]-v,y=h[(i+n)%h.length]-v;
        map.data.set(normal?[128+x*127,128+y*127,255,255]:[97+40*v,44+25*v,25+17*v,255],4*i);
      });
      ctx.putImageData(map,0,0);
    },!normal);
  }
  const map=pack(false),normalMap=pack(true);
  return new T.MeshStandardMaterial({map,normalMap,normalScale:new T.Vector2(.28,.28),roughness:.54,color:0xfac498,emissive:0x2a1008});
}
const maxKph=40,dialAngle=kph=>PI*(1.21-kph*1.42/maxKph);
function dial(){
  const map=canvasTexture(512,(ctx,n)=>{
    const gradient=ctx.createRadialGradient(256,280,16,256,256,258);
    gradient.addColorStop(0,'#234a4e');gradient.addColorStop(.84,'#0a2329');gradient.addColorStop(1,'#061317');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,n,n);ctx.translate(256,256);
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.lineWidth=2;
    for(let j=0;j<2;j++){
      ctx.strokeStyle=['#d8cda8','#679d9b'][j];ctx.beginPath();
      ctx.arc(0,0,[223,214][j],0,TAU);ctx.stroke();
    }
    for(let i=0;i<=maxKph;i++){
      const a=dialAngle(i),x=Math.cos(a),y=-Math.sin(a);
      ctx.strokeStyle=ctx.fillStyle=i<31?'#ffe5ad':'#ff9476';
      const r=i%5?192:169;
      ctx.lineWidth=i%5?3:7;ctx.beginPath();ctx.moveTo(x*r,y*r);ctx.lineTo(x*207,y*207);ctx.stroke();
      if(!(i%5)){
        ctx.font='bold 38px Georgia, serif';
        ctx.fillText(i,x*135,y*135);
      }
    }
    ctx.fillStyle='#edc586';ctx.font='bold 26px Georgia, serif';ctx.fillText('km/h',0,78);
    ctx.fillStyle='#efead8';ctx.font='bold 36px serif';ctx.fillText('白  帆',0,137);
    ctx.strokeStyle='#baaf86';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-66,170);ctx.lineTo(66,170);ctx.stroke();
  });
  return new T.MeshBasicMaterial({map,toneMapped:false});
}
export function buildBike(camera){
  const group=new T.Group();
  group.name='车把 · 白帆';camera.add(group);
  const parts=new Map();
  const matcap=shopReflection();
  const cap=color=>new T.MeshMatcapMaterial({matcap,color,toneMapped:false});
  const steel=cap(0xe3f3fc),gold=cap(0xffba59),teal=cap(0x4c898e);
  const rubber=new T.MeshStandardMaterial({color:0x151b1f,roughness:.66});
  const leather=hideGrip(),red=new T.MeshStandardMaterial({color:0xc23320,emissive:0x501408});
  const anchor=new T.Group();anchor.position.z=-72;group.add(anchor);
  function add(m,g,p=[0,0,0],rot=[0,0,0]){
    g.rotateX(rot[0]);g.rotateY(rot[1]);g.rotateZ(rot[2]);g.translate(p[0],p[1],p[2]+72);
    if(!parts.has(m))parts.set(m,[]);
    parts.get(m).push(g.index?g.toNonIndexed():g);
  }
  function tube(m,r,points,segments=20,sides=10){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    add(m,new T.TubeGeometry(path,segments,r,sides,false));
  }
  function ring(m,r,t,p,axis='x'){
    const a=axis==='x'?[0,PI*.5,0]:axis==='y'?[PI*.5,0,0]:[0,0,0];
    add(m,new T.TorusGeometry(r,t,7,28),p,a);
  }
  function bulb(m,p,r,scale=[1,1,1],seg=16){
    add(m,new T.SphereGeometry(r,seg,Math.round(seg*.62)).scale(...scale),p);
  }
  function nut(p,size){
    add(steel,new T.CylinderGeometry(size,size,size*.6,6),p,[PI/2,0,0]);
    add(rubber,new T.CylinderGeometry(size*.46,size*.46,size*.18,6),[p[0],p[1],p[2]+size*.26],[PI/2,0,0]);
  }
  tube(teal,2.22,[[0,-34,-68],[0,-38,-67],[0,-42,-61],[0,-47,-63],[0,-74,-68]]);
  tube(steel,1.4,[[-25,-24,-60],[-20,-24,-61],[-16,-25,-64],[-11,-31,-67],[-7,-33,-68],
    [0,-33,-68],[7,-33,-68],[11,-31,-67],[16,-25,-64],[20,-24,-61],[25,-24,-60]],62,24);
  for(const side of [-1,1]){
    const pt=(x,y,z)=>[side*x,y,z];
    // Handsweep, polished end caps, parallel grooves and waxed leather lacing.
    const grip=x=>pt(x+Math.max(x-23,0)*.24,-24+(x-23)*.07,-60+(x-23)*.30);
    const local=(x,a,r)=>{const [X,Y,Z]=grip(x);return [X,Y+Math.sin(a)*r,Z+Math.cos(a)*r]};
    tube(leather,1.82,[grip(23),grip(29),grip(36)],8,26);
    for(let i=0;i<10;i++)ring(rubber,1.81,.066,grip(23.64+i*1.25));
    for(const x of [23,36]){
      ring(gold,1.84,.26,grip(x));ring(steel,1.79,.13,grip(x+.43));
    }
    bulb(teal,grip(36.2),1.84,[.47,1,1]);
    for(let i=0;i<9;i++){
      const x=23.84+i*1.29;
      tube(gold,.047,[local(x,.23,1.83),local(x+.31,.34,1.87),local(x+.64,.53,1.82)],3,5);
    }
    // Brass lever mounts and Bowden housings.
    tube(teal,1.71,[pt(19,-24,-61.5),pt(20,-24,-61),pt(22.9,-24,-60.1)],6,22);
    for(const x of [19.3,22.4]) ring(steel,1.76,.16,grip(x));
    tube(steel,.92,[pt(21,-24,-61),pt(20,-23,-63),pt(20.4,-21.5,-65)]);
    nut(pt(20.4,-21.4,-64.5),.76);
    tube(gold,.48,[pt(20,-21.5,-65),pt(22.5,-20,-66),pt(25,-19.7,-65),pt(35.8,-20.8,-61.1)]);
    bulb(gold,pt(35.8,-20.8,-61.1),.75);
    tube(rubber,.29,[pt(20,-21.7,-65.4),pt(17,-19.9,-69),pt(10,-20+side*1.9,-78+side*3),
      pt(2+side*4,-25+side*2.7,-84+side*4),pt(-5,-32.5,-83),pt(-3,-42,-70),pt(-1,-48,-67)],32,9);
    tube(steel,.44,[pt(20,-21.7,-65.4),pt(19,-21,-66.7),pt(18.5,-20.6,-67.3)],7,12);
    ring(gold,1.59,.2,pt(4,-33,-68));ring(rubber,1.55,.14,pt(3.5,-33,-68));
    nut(pt(2.65,-33,-66.55),.58);
  }
  // Bell. Raised crown, a separate striker and knurled key.
  tube(gold,.71,[[-18.3,-24.6,-62],[-17.4,-21.6,-62],[-17,-20.2,-62]]);
  const bellProfile=[[0,0],[3.08,0],[3.49,.1],[3.49,.45],[3.17,.47],[3.12,1.25],[2.8,2.21],
    [2.27,2.78],[1.6,3.16],[.88,3.4],[.52,3.43],[0,3.5]];
  add(gold,new T.LatheGeometry(bellProfile.map(p=>new T.Vector2(...p)),44),[-17,-20.45,-62]);
  ring(steel,3.19,.085,[-17,-19.85,-62],'y');
  bulb(steel,[-17,-16.9,-62],.56,[1,.66,1]);
  tube(teal,.38,[[-17,-21,-62],[-20,-21,-60],[-21,-19,-60],[-20.7,-18.8,-61]]);
  bulb(steel,[-20.7,-18.8,-61],.69,[1,.84,1]);
  tube(gold,.26,[[-19,-20.75,-60],[-18.7,-20.5,-58],[-18,-22.4,-56.4]]);
  bulb(rubber,[-18,-22.4,-56.4],.73,[1.32,.68,1]);
  // Moisture clinging to the reflective bell and chrome arc.
  for(let j=0;j<43;j++){
    const a=j*2.4,phi=.25+(j*.73%1)*1.28;
    bulb(steel,[-17+3.24*Math.cos(a)*Math.sin(phi),-20.2+3.22*Math.cos(phi),-62+3.2*Math.sin(a)*Math.sin(phi)],.057+.1*(j*.79%1),[1,.91,1],6);
  }
  // Cinnabar good-luck knot. Each loop threads the bar.
  for(let j=0;j<4;j++)ring(red,1.55,.19,[7.5+.36*j,-32.82+.13*j,-68]);
  for(const side of [-1,1]){
    const x=8+side*1.5;
    tube(red,.26,[[8,-32.1,-66],[x,-31,-65.3],[x+side*.57,-32.6,-65.5],[8,-33,-66]]);
  }
  bulb(gold,[8,-32.2,-66],.68);
  const tassels=[];
  for(const dx of [-.8,.8]){
    const thread=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([
      new T.Vector3(),new T.Vector3(dx*1.9,-3,.4),new T.Vector3(dx,-6+dx,.85),new T.Vector3(dx*3,-12+dx,.4)
    ]),16,.31,7),red);
    thread.position.set(8,-32.6,6);anchor.add(thread);tassels.push(thread);
  }
  // Dial face and pointer share the same real speed scale.
  tube(teal,.84,[[0,-34,-68],[0,-37,-75],[0,-32,-78]]);
  const instrument=new T.Group();instrument.position.set(0,-29.35,-1.8);
  instrument.rotation.x=-.39;anchor.add(instrument);
  function fit(m,g,z){
    const obj=new T.Mesh(g,m);obj.position.z=z;instrument.add(obj);return obj;
  }
  fit(teal,new T.CylinderGeometry(5.6,4.6,3.6,48).rotateX(PI/2),-1.9);
  fit(gold,new T.TorusGeometry(5.23,.36,9,48),0);
  fit(steel,new T.TorusGeometry(4.97,.12,7,48),.14);
  fit(dial(),new T.CircleGeometry(5.17,48),.03);
  const hand=new T.Shape();
  hand.moveTo(-.97,-.18);hand.lineTo(3.93,-.043);hand.lineTo(3.93,.043);hand.lineTo(-.97,.18);hand.closePath();
  const needle=fit(new T.MeshBasicMaterial({color:0xff5936,toneMapped:false}),new T.ShapeGeometry(hand),.24);
  fit(gold,new T.SphereGeometry(.38,14,8),.27);
  for(const [m,geometries] of parts){
    const merged=mergeGeometries(geometries);anchor.add(new T.Mesh(merged,m));
    geometries.forEach(g=>g.dispose());
  }
  function update(t,speed,steer){
    const cadence=Math.min(1,Math.max(speed/3,0)),s=T.MathUtils.clamp(steer,-1,1);
    const f=Math.tan(camera.fov*PI/360)/Math.tan(31*PI/180);
    // Preserve the silhouette in portrait crops without letting the levers reach the horizon.
    const width=T.MathUtils.clamp(camera.aspect/1.28,.47,1);
    group.scale.setScalar(.01);
    const shift=.54*(1/width-1);
    group.position.set(0,(1-f)*.299-.028-shift*f*.415,-shift);
    anchor.rotation.y=-s*.19+cadence*.013*Math.sin(t*4.06);
    anchor.rotation.z=-s*.041+cadence*.008*Math.sin(t*4.06+.71);
    anchor.position.y=cadence*(.27*Math.sin(t*8.13)+.13*Math.sin(t*29.1));
    needle.rotation.z=dialAngle(T.MathUtils.clamp(speed*3.6,0,maxKph));
    tassels.forEach((o,i)=>{
      o.rotation.x=-.24-cadence*(.18+.13*Math.sin(t*7.6+i));
      o.rotation.z=.42*s+cadence*.23*Math.sin(t*5.27+i);
    });
  }
  update(0,0,0);
  return {group,update};
}
