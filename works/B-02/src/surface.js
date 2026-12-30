// Upper section, in metres. All features are emitted in world coordinates, Y up.
import * as T from 'three';
import {mat} from './materials.js';

const {sin,cos,PI,sqrt,hypot,max,min}=Math;
const TAU=PI*2;
const v=(...p)=>new T.Vector3(...p);
const up=v(0,1,0);
const clamp=x=>max(0,min(1,x));
function random(seed){
  return (a=0,b=1)=>a+(b-a)*((seed=seed*16807%2147483647)/2147483647)
}
const gray=x=>[x,x,x];
const tint=(r,g,b,k=1)=>[r*k,g*k,b*k];

// One draw unit per family of surfaces, with separate stable names for interactive parts.
function factory(root){
  const batches=new Map();
  function batch(name,type,color,props={}){
    const m=type ? mat(type) : new T.MeshStandardMaterial();
    m.name=name;
    if(color)m.color.set(color);
    m.setValues(props);m.vertexColors=true;
    batches.set(name,{m,points:[],uv:[],colors:[],index:[],norm:[]});
    return name
  }
  function emit(name,g,color=gray(1),customUV=false){
    const q=batches.get(name),start=q.points.length/3;
    const a=g.attributes.position,uv=g.attributes.uv;
    if(!g.attributes.normal)g.computeVertexNormals();
    const n=g.attributes.normal;
    const tile=q.m.userData.tile,metres=tile==='gravel'?.6:['iron','brass','glass','wetSoil'].includes(tile)?1:tile==='asphalt'?5.2:2;
    for(let i=0;i<a.count;i++){
      const x=a.getX(i),y=a.getY(i),z=a.getZ(i),nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i);
      q.norm.push(nx,ny,nz);
      // Ease the last 30 cm of planting into the edge, retaining natural silhouettes.
      const planted=name==='IrisBlades'||name==='Acanthus'||name==='FlowerStems';
      const margin=(u,k)=>Math.abs(u)<=k-.3?u:Math.sign(u)*(k-.3+.3*Math.tanh((Math.abs(u)-k+.3)/.3));
      q.points.push(planted&&x< -6.0?margin(x,6.3):x,y,planted&&Math.abs(z)>5.8?margin(z,6.1):z);
      q.colors.push(...(typeof color==='function'?color(i,x,y,z):color));
      if(customUV)q.uv.push(uv.getX(i),uv.getY(i));
      else if(Math.abs(ny)>.65)q.uv.push(x/metres,-z/metres);
      else q.uv.push((Math.abs(nx)>Math.abs(nz)?z:x)/metres,y/metres);
    }
    if(g.index)for(const i of g.index.array)q.index.push(i+start);
    else for(let i=0;i<a.count;i++)q.index.push(i+start);
    g.dispose()
  }
  function finalise(){
    for(const [name,q] of batches){
      if(!q.points.length){q.m.dispose();continue}
      const geo=new T.BufferGeometry();
      for(const [attr,data,count] of [['position',q.points,3],['normal',q.norm,3],['uv',q.uv,2],['color',q.colors,3]])
        geo.setAttribute(attr,new T.Float32BufferAttribute(data,count));
      geo.setIndex(q.index);geo.computeBoundingBox();geo.computeBoundingSphere();
      const mesh=new T.Mesh(geo,q.m);
      mesh.name=name;
      mesh.castShadow=!(q.m.transparent||name==='GlassBeads'||name==='FrontRoots');
      mesh.receiveShadow=true;
      root.add(mesh)
    }
  }
  function box(name,x,y,z,w,h,d,r=0,color,angle=0){
    const s=r?3:1;
    const g=new T.BoxGeometry(1,1,1,s,s,s);
    if(r){
      const a=g.attributes.position,n=g.attributes.normal;
      const p=v(),b=v(),nd=v();
      const half=[w/2,h/2,d/2];
      r=min(r,...half.map(u=>u*.96));
      for(let i=0;i<a.count;i++){
        p.fromBufferAttribute(a,i);
        for(let k=0;k<3;k++){
          const f=p.getComponent(k),sg=Math.sign(f);
          b.setComponent(k,sg*(half[k]-r));p.setComponent(k,sg*(half[k]-(Math.abs(f)<.3?r:0)))
        }
        nd.copy(p).sub(b).normalize();
        p.copy(b).addScaledVector(nd,r);a.setXYZ(i,p.x,p.y,p.z);n.setXYZ(i,nd.x,nd.y,nd.z)
      }
    }else g.scale(w,h,d);
    if(angle)g.rotateY(angle);
    g.translate(x,y,z);
    emit(name,g,color)
  }
  function rod(name,a,b,r,color,segments=10,rt=r){
    const o=v(...a),d=v(...b).sub(o);
    const g=new T.CylinderGeometry(rt,r,d.length(),segments);
    o.addScaledVector(d,.5);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,d.normalize())).translate(...o);
    emit(name,g,color)
  }
  function patch(name,nx,ny,pos,color,customUV=false){
    const g=new T.PlaneGeometry(1,1,nx,ny),a=g.attributes.position;
    for(let i=0;i<a.count;i++){
      const s=(i%(nx+1))/nx,t=Math.floor(i/(nx+1))/ny;
      a.setXYZ(i,...pos(s,t,i));g.attributes.uv.setXY(i,s,t)
    }
    g.computeVertexNormals();emit(name,g,color,customUV)
  }
  function oval(name,x,y,z,w,h,d,color,segments=8){
    emit(name,new T.SphereGeometry(1,segments,Math.max(4,segments/2|0)).scale(w,h,d).translate(x,y,z),color)
  }
  return {batch,box,rod,patch,oval,emit,finalise}
}
function pavement({batch,box,rod,emit}){
  const rng=random(3955);
  const street=batch('RoadBase','asphalt',0x353d46,{roughness:.52});
  const paving=batch('BasaltPaving','concrete',0x727876,{roughness:.42});
  const kerb=batch('ChiseledKerb','concrete',0x95958f,{roughness:.46});
  const mortar=batch('RoadBed','shale',0x655f59);
  const paint=batch('RoadPaint','painted',0xebece8,{roughness:.39});
  const yellow=batch('DoubleYellow','painted',0xf7ad3c,{roughness:.4});
  const tray=batch('IronGrid','iron',0x534d4a,{roughness:.36});
  const dark=batch('DrainVoid',null,0x10181b);
  // The slot beneath the grate is a real recess in the road slab.
  box(mortar,2.325,-.345,2.85,7.95,.31,6.50);
  box(mortar,5.015,-.345,-3.25,2.57,.31,5.70);
  box(street,5.015,-.095,-3.25,2.57,.19,5.70);
  for(const [x0,x1,z0,z1] of [[-1.65,6.3,-.4,4.69],[-1.65,6.3,5.86,6.1],[-1.65,-1.46,4.69,5.86],[-.41,6.3,4.69,5.86]])
    box(street,(x0+x1)/2,-.095,(z0+z1)/2,x1-x0,.19,z1-z0);
  box(dark,-.935,-.11,5.275,1.05,.15,1.17);
  for(const x of [-1.415,-.455])box(tray,x,-.014,5.275,.08,.045,1.16,.008);
  for(const z of [4.73,5.82])box(tray,-.935,-.014,z,.90,.045,.07,.007);
  for(let i=0;i<10;i++)box(tray,-1.337+i*.0895,-.017,5.275,.033,.051,1.04,.007,gray(rng(.7,1.1)));
  box(tray,-.935,-.045,5.275,.96,.033,.065);
  for(const x of [-1.416,-.45])for(const z of [4.77,5.78])rod(tray,[x,.007,z],[x,.016,z],.022,gray(1.5),6);
  for(const z of [5.46,5.72])box(yellow,2.985,.0018,z,6.61,.0036,.104);
  for(let i=0;i<4;i++)box(paint,3.55+i*.814,.0019,2.60,.396,.0038,2.59,0,gray(rng(.65,.96)));
  // Elevated apron. Rounded limestone curbs surround spalled pavement with open joints.
  box(mortar,-1.285,-.209,-3.25,10.03,.582,5.7);
  box(mortar,-1.81,-.209,2.85,.32,.582,6.50);
  const tileX=9.76/14,tileZ=5.42/8;
  for(let i=0;i<14;i++)for(let j=0;j<8;j++){
    const x=-6.3+(i+.5)*tileX,z=-6.1+(j+.5)*tileZ;
    box(paving,x,.099,z,tileX-.007,.037,tileZ-.007,0,gray(rng(.75,1.04)))
  }
  for(let i=0;i<14;i++){
    box(kerb,-6.3+(i+.5)*tileX,.084,-.54,tileX-.009,.095,.28,.008,gray(rng(.78,1.03)))
  }
  for(const [x,z0,z1,n] of [[-1.81,-.4,6.1,10],[3.595,-6.1,-.4,9]]){
    const d=(z1-z0)/n;
    for(let i=0;i<n;i++)box(kerb,x,.069,z0+(i+.5)*d,x<0?.322:.27,.134,d-.009,.01,gray(rng(.77,1.02)))
  }
  // Overflow throat and bent trash screen.
  box(dark,-3.52,-.031,-.316,1.29,.33,.166);
  for(const x of [-4.206,-2.834])box(kerb,x,-.046,-.265,.14,.43,.28,.014);
  box(kerb,-3.52,.15,-.25,1.50,.11,.38,.012);
  for(let i=0;i<9;i++)rod(tray,[-4.08+i*.14,-.207,-.098],[-4.08+i*.14,.102,-.175],.021,gray(.96),8);
  // A sparse top layer of individually visible mineral chips on the emulsion.
  const chips=batch('MineralGrain',null,0x787e80,{roughness:.36});
  const chip=new T.BufferGeometry(),points=[],col=[];
  for(let i=0;i<3200;i++){
    const x=rng(-1.633,6.27),z=rng(-.376,6.069);
    if(z>4.67&&x<-.39)continue;
    const a=rng(0,TAU),r=rng(.0035,.016),tone=rng(.07,.74);
    for(let j=0;j<3;j++){
      points.push(x+r*cos(a-j*TAU/3),.0011+rng(-.00035,.0003),z+r*sin(a-j*TAU/3));
      col.push(tone)
    }
  }
  chip.setAttribute('position',new T.Float32BufferAttribute(points,3));chip.computeVertexNormals();
  // Draw chips as part of one primitive set, under the transparent reflection film.
  emit(chips,chip,i=>gray(col[i]));
}
function station({batch,box,rod,patch,oval,emit}){
  const rng=random(726941);
  const wall=batch('StationConcrete','concrete',0x929692,{roughness:.70});
  const roof=batch('Coping','concrete',0x777e80,{roughness:.32});
  const steel=batch('PavilionFrames','iron',0x434348,{roughness:.38});
  const trim=batch('SteelTrim','iron',0xc5c8c2,{roughness:.29});
  const brass=batch('GaugeBody','brass',0xe7b772,{roughness:.37});
  const shade=batch('Reveal',null,0x1a1917);
  const ivory=batch('Enamel','painted',0xe2d8bd);
  const tip=batch('TipBucket','brass',0xf2b370,{roughness:.31});
  const pane=batch('RainPane','glass',0xa6babb,{roughness:.16,opacity:.26,side:T.DoubleSide});
  const drop=batch('GlassBeads',null,0xe2edf3,{roughness:.12,metalness:.28,transparent:true,opacity:.48,depthWrite:false});
  const lamp=batch('SolarCore',null,0xffebbf,{emissive:new T.Color(0xffb86b),emissiveIntensity:5.4,roughness:.23});
  const screen=batch('SolarScreen',null,0xf4b47e,{emissive:new T.Color(0xff952a),emissiveIntensity:2.6,roughness:.31});
  // Cast concrete core, separate board marks and form ties.
  box(shade,-1.66,1.414,-3.957,2.14,2.57,2.51,.012);
  for(let j=0;j<2;j++)for(let i=0;i<2;i++)
    box(wall,-2.209+i*1.094,.766+j*1.303,-4.003,1.087,1.296,2.61,.006,gray(rng(.91,1)));
  box(wall,1.08,1.415,-5.201,3.385,2.598,.21,.01,gray(.74));
  for(const x of [-2.57,-1.846,-1.485,-.787])for(const y of [.37,1.17,1.672,2.47]){
    rod(shade,[x,y,-2.703],[x,y,-2.697],.022,gray(.8),10);
    rod(roof,[x,y,-2.697],[x,y,-2.695],.015,gray(.8),10)
  }
  box(roof,.10,2.82,-3.975,6.50,.18,3.65,.019);
  box(steel,.10,2.717,-3.97,6.30,.028,3.43,.006);
  // Flush fascia with drip recess and raised seams on the roof.
  for(let i=1;i<=8;i++)box(trim,-3.15+i*.72,2.915,-3.975,.022,.012,3.60,0,gray(.62));
  for(const x of [-3.124,3.324])box(trim,x,2.914,-3.975,.025,.021,3.63);
  for(const z of [-5.777,-2.174])box(trim,.1,2.914,z,6.49,.021,.021);
  for(const x of [-.57,.175,1.67,2.769])box(steel,x,1.41,-2.731,.064,2.59,.082,.005);
  for(const z of [-3.65,-4.322,-5.06])box(steel,2.764,1.41,z,.08,2.59,.055,.006);
  for(const y of [.194,2.602]){
    box(steel,1.095,y,-2.727,3.406,.118,.102,.005);
    box(steel,2.766,y,-3.95,.107,.118,2.35,.005)
  }
  patch(pane,1,1,(u,w)=>[-.58+3.347*u,.215+(1-w)*2.40,-2.732]);
  patch(pane,1,1,(u,w)=>[2.765,.215+(1-w)*2.40,-2.733-2.38*u]);
  box(trim,.055,1.232,-2.640,.021,.33,.022,.005);
  for(const y of [1.08,1.38])box(trim,.055,y,-2.664,.016,.017,.062);
  // Condensate beads are small, plump at their lower edge, sparse near the roof line.
  for(let i=0;i<410;i++){
    const side=i%4===0,u=rng(),y=rng(.27,2.53),x=side?2.771:-.525+u*3.235,z=side?-2.80-u*2.225:-2.726;
    const r=.004+rng()**3*.013;
    oval(drop,x,y,z,r,r*rng(1.0,2.8),r,tint(.94,.97,1,rng(.55,1)),5)
  }
  // Power rails, warm luminaires and wall wash.
  for(const z of [-2.961,-4.620]){
    box(steel,1.047,2.658,z,2.906,.09,.153,.013);
    box(lamp,1.047,2.608,z,2.81,.02,.084,.006)
  }
  box(steel,-1.4,2.208,-2.628,.18,.17,.147,.012);
  rod(steel,[-1.4,2.087,-2.522],[-1.4,2.273,-2.522],.128,gray(.71),24,.098);
  rod(lamp,[-1.4,2.072,-2.522],[-1.4,2.087,-2.522],.109,gray(1),24);
  // Public gauge staff with a long tick every 100 mm and two brass clamps.
  rod(brass,[-.934,.116,-2.55],[-.934,2.038,-2.55],.059,gray(1),18);
  box(ivory,-.934,1.117,-2.49,.116,1.748,.026,.006);
  for(let i=0;i<84;i++){
    const w=i%5===0?.099:.044;
    box(shade,-.986+w*.5,.279+i*.020,-2.474,w,.008,.007)
  }
  for(const y of [.419,1.881]){
    box(brass,-.934,y,-2.686,.326,.078,.048,.011);
    rod(brass,[-.934,y-.024,-2.55],[-.934,y+.024,-2.55],.112,gray(.83),16);
    for(const x of [-1.061,-.809])rod(trim,[x,y,-2.68],[x,y,-2.62],.022,gray(1),6)
  }
  // Recording station and datalogger. The front panel has its own small luminous segments.
  box(steel,1.892,.985,-3.430,1.433,.062,.724,.014);
  box(trim,1.892,1.022,-3.430,1.412,.024,.711,.006);
  for(const x of [1.285,2.499])for(const z of [-3.714,-3.153]){
    box(steel,x,.538,z,.034,.84,.034);
    rod(trim,[x,.118,z],[x,.15,z],.042,gray(.85),10)
  }
  box(roof,2.035,1.29,-3.425,.874,.502,.53,.04);
  box(shade,2.035,1.303,-3.153,.708,.387,.03,.008);
  box(screen,2.009,1.316,-3.128,.529,.273,.022,.006);
  // Twenty-two equal intervals cover 0–220 mm/h. The pointer reads the same knob as the inflow.
  const pointer=batch('RainNeedle',null,0x3c211b);
  for(let j=0;j<=22;j++){
    const h=j%5===0||j===22?.062:.031;
    box(shade,1.789+j*.020,1.411-h*.5,-3.113,.005,h,.006)
  }
  box(shade,2.009,1.256,-3.113,.447,.005,.006);
  box(pointer,1.789,1.296,-3.105,.013,.117,.009);
  rod(pointer,[1.789,1.244,-3.107],[1.789,1.244,-3.092],.020,gray(1),10);
  for(const x of [1.70,2.35])for(const y of [1.17,1.42])rod(trim,[x,y,-3.14],[x,y,-3.092],.024,gray(.9),10);
  for(let i=0;i<3;i++)box(ivory,1.376,1.044+.021*i,-3.391,.308,.021,.456,0,gray(.82),i*.08);
  box(wall,1.67,.369,-4.777,1.86,.496,.675,.016,gray(.48));
  // Ceiling housing and a small amber strip also visible from the road.
  box(steel,1.099,2.497,-2.867,3.23,.129,.094,.008);
  box(lamp,1.099,2.431,-2.865,3.14,.009,.081);
  for(const x of [1.003,2.375]){
    rod(trim,[x,.628,-4.794],[x,1.42,-4.794],.027,gray(.73),8);
    box(steel,x,1.575,-4.80,.481,.304,.225,.006);
    box(screen,x,1.572,-4.683,.36,.178,.011)
  }
  for(let i=0;i<8;i++)box(trim,1.721,.179+i*.052,-4.423,1.57,.009,.024);
  // Exposed tipping-bucket collector, Y-axial funnel, knife edge and locked pivot.
  const gx=.615,gz=-3.374;
  rod(steel,[gx,.118,gz],[gx,.155,gz],.236,gray(1),30);
  rod(brass,[gx,.155,gz],[gx,1.051,gz],.034,gray(.93),16);
  rod(trim,[gx,.155,gz],[gx,.242,gz],.086,gray(.78),18,.056);
  for(const side of [-1,1]){
    rod(steel,[gx,1.04,gz],[gx+side*.174,1.112,gz],.019);
    rod(brass,[gx+side*.174,1.112,gz],[gx+side*.174,1.488,gz],.018);
    const bx=gx+side*.080;
    box(tip,bx,1.204,gz,.165,.015,.137,.004);
    for(const z of [gz-.067,gz+.067])box(tip,bx,1.227,z,.165,.044,.009);
    box(tip,bx+side*.075,1.225,gz,.014,.045,.138)
  }
  rod(steel,[gx,1.177,gz-.115],[gx,1.177,gz+.115],.017,gray(1),16);
  const funnel=[[.018,1.324],[.027,1.324],[.034,1.401],[.195,1.538],[.197,1.683],[.202,1.685],[.202,1.696],[.184,1.696],[.184,1.552],[.018,1.415],[.018,1.324]];
  emit(trim,new T.LatheGeometry(funnel.map(([a,b])=>new T.Vector2(a,b)),40).translate(gx,0,gz));
  rod(brass,[gx,1.514,gz],[gx,1.534,gz],.194,gray(1),32);
  // Exterior downpipe and elbow clamps.
  rod(steel,[-2.90,.123,-4.82],[-2.90,2.711,-4.82],.056,gray(.82),14);
  for(const y of [.36,2.38])box(trim,-2.85,y,-4.82,.222,.04,.044)
}
function garden({batch,box,rod,patch,oval,emit}){
  const rng=random(672267);
  const soil=batch('StormSoil','wetSoil',0x584430);
  const pebbles=batch('ShorePebbles','gravel',0xaaa18e,{roughness:.47});
  const roots=batch('FrontRoots',null,0xa8855f,{roughness:.87});
  const blades=batch('IrisBlades','leaf',0x818f3a,{side:T.DoubleSide,roughness:.42});
  const broad=batch('Acanthus','leaf',0x466839,{side:T.DoubleSide,roughness:.39});
  const stem=batch('FlowerStems',null,0x739047,{roughness:.5});
  const petals=batch('BlueIris',null,0xa8a5fb,{side:T.DoubleSide,roughness:.4});
  const gold=batch('Anthers',null,0xffcb3f,{side:T.DoubleSide,roughness:.42});
  const distance=(x,z)=>hypot((x+3.58)/1.15,(z-2.78)/1.63);
  function ground(x,z){
    const d=distance(x,z),channel=1.18*(Math.abs(x+3.52)+.44)+max(0,z-2.3)*.58;
    const u=clamp((min(d,channel)-.82)/.76);
    const shore=u*u*(3-2*u);
    return -.297+.339*shore+(.011*sin(x*7.3+z*3.9)+.017*cos(z*5.1-1.8*x)+.013*sin(29*z+13*x)*cos(22*x-z*9))*(.1+.9*shore)
  }
  const lerp=(a,b,t)=>a+(b-a)*t;
  patch(soil,47,62,(s,t)=>{
    const x=lerp(-6.3,-1.97,s),z=lerp(-.4,6.1,t);return [x,ground(x,z),z-.019*t**12]
  },(i,x,y,z)=>tint(1,.96,.9,rng(.66,.96)*(.76+.24*clamp((y+.16)/.17))));
  patch(soil,47,8,(u,t)=>{
    const x=lerp(-6.3,-1.97,u);
    return [x,lerp(ground(x,6.1),-.5,t),6.081-.010*sin(t*PI)*cos(49*x+t*5)]
  },(i,x,y,z)=>gray(rng(.6,1)*(.65-.7*y)));
  patch(soil,62,8,(u,t)=>{
    const z=lerp(-.4,6.1,u);
    return [-6.3+.010*sin(t*PI)*(1+sin(31*z+t*7)),lerp(ground(-6.3,z),-.5,t),z-.019*u**12]
  },()=>gray(rng(.5,1)));
  // Low rootlets following the exposed soil face.
  for(let i=0;i<54;i++){
    const x=rng(-6.25,-2.01),length=rng(.084,.46);
    let a=[x,ground(x,6.1)-.018,6.081];
    const n=length>.21?6:4;
    for(let j=0;j<n;j++){
      const b=[a[0]+rng(-.037,.037),a[1]-length/n,6.082+rng(.001,.010)],r=.007*(1-j/n);
      rod(roots,a,b,r,gray(rng(.32,.72)),4,r*.70);
      if(j===2)rod(roots,a,[a[0]+.052,a[1]-.046,6.084],r*.72,gray(.52),4,.0015);
      a=b
    }
  }
  // Uneven shoreline. Pebbles are displaced closed geodesic hulls.
  function stone(x,y,z,r){
    const g=new T.IcosahedronGeometry(1,r>.092?1:0),p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const a=p.getX(i),b=p.getY(i),c=p.getZ(i);
      const f=1+.094*sin(11*a+7*b+3*c+x);
      p.setXYZ(i,a*f,b*f,c*f)
    }
    g.computeVertexNormals();
    const n=g.attributes.normal;
    for(let i=0;i<p.count;i++){
      const m=v().fromBufferAttribute(n,i).lerp(v().fromBufferAttribute(p,i).normalize(),.76).normalize();
      n.setXYZ(i,m.x,m.y,m.z)
    }
    g.rotateY(rng(0,TAU)).scale(r,r*rng(.48,.83),r*rng(.64,1.24)).rotateX(rng(-.2,.2)).translate(x,y,z);
    g.computeBoundingBox();
    if(g.boundingBox.min.x < -6.3)g.translate(-6.3-g.boundingBox.min.x,0,0);
    emit(pebbles,g,tint(rng(.76,1),.91,rng(.84,1),rng(.32,.97)))
  }
  for(let i=0;i<430;i++){
    const x=rng(-6.18,-2.096),z=rng(-.23,5.995);
    if(Math.abs(x+3.52)<.74&&z<.35)continue;
    const r=.018+rng()**2*(distance(x,z)>1.55?.119:.064);
    stone(x,ground(x,z)+r*.21,z,r)
  }
  for(let i=0;i<68;i++){
    const t=rng(),a=rng(.042,.09),x=lerp(-6.2,-2.04,t);
    stone(x,ground(x,5.98)+.01,5.98,a)
  }
  // Seeded 16-leaf rosettes with eight spine stations. The middle edge is the raised vein.
  const tufts=[[-5.82,.14,1.12],[-5.51,.82,.86],[-5.83,1.37,1.09],[-5.15,1.59,1.05],[-5.58,2.14,.93],
    [-5.25,2.72,.80],[-5.96,3.08,1.03],[-5.58,3.67,.95],[-5.09,4.14,.86],[-5.34,4.91,1.03],
    [-5.95,5.37,.65],[-4.65,5.07,.72],[-3.89,5.56,.61],[-3.30,5.28,.41],[-2.72,5.67,.36],
    [-2.40,4.31,.48],[-2.25,3.62,.66],[-2.14,2.71,.42],[-2.24,1.69,.59],[-2.27,.95,.77],
    [-2.34,.29,.67],[-4.64,.51,.77],[-4.76,1.15,.57],[-4.84,3.61,.55],[-4.54,4.46,.75],
    [-4.41,5.78,.52],[-4.32,.07,.55],[-5.19,.36,1.03],[-2.42,4.95,.63],[-2.98,.90,.40]];
  for(const [cx,cz,scale] of tufts){
    const phase=rng(0,TAU);
    for(let j=0;j<16;j++){
      const a=phase+j*2.399963,h=scale*rng(.68,1.19),r=rng(.025,.18),lean=rng(.27,1.95),
            w0=rng(.014,.034)*sqrt(scale),x=cx+r*cos(a),z=cz+r*sin(a),colour=rng(.44,.98);
      let spine=[[x,ground(x,z)-.041,z]];
      for(let n=1;n<8;n++){
        const bend=(n-.5)*lean/7,prev=spine[n-1],l=h/7;
        spine.push([prev[0]+cos(a)*l*sin(bend),prev[1]+l*cos(bend),prev[2]+sin(a)*l*sin(bend)])
      }
      patch(blades,2,7,(s,t)=>{
        const mid=spine[Math.round(t*7)],width=w0*(1-.94*t**2.8),f=(s-.5)*2*width,theta=a+t*.67;
        const ridge=s===.5?width*.32:0;
        return [mid[0]-f*sin(theta)+ridge*cos(theta),mid[1],mid[2]+f*cos(theta)+ridge*sin(theta)]
      },i=>{
        const t=Math.floor(i/3)/7,vein=i%3===1;
        return tint(.61+.34*t,.89,.62+.29*t,colour*(.21+.79*sqrt(t))*(vein?1:.77))
      },true)
    }
  }
  // Leaves on the wetter margin. Their arch and rolled edge silhouette vary independently.
  function shrub(cx,base,cz,scale){
    for(let j=0;j<10;j++){
      const a=j*2.39996+cx,sz=scale*rng(.31,.88),stemHeight=sz*rng(.32,.65),dy=sz*rng(1.05,1.34),
        reach=sz*rng(.57,1.1),width=.18*sz,shade=rng(.52,.98);
      const x=cx+sz*.18*cos(a),z=cz+sz*.18*sin(a),y=base+stemHeight;
      rod(stem,[cx,base,cz],[x,y,z],.012*scale,gray(.48),5,.009*scale);
      patch(broad,2,5,(s,t)=>{
        const k=s*2-1,w=width*k*Math.pow(max(.002,sin(t*PI)),.69),d=t*reach;
        return [x+d*cos(a)-w*sin(a),y+t*(dy-t*sz*1.25)-.46*Math.abs(w),z+d*sin(a)+w*cos(a)]
      },i=>tint(.75,.92,.79,shade*(.33+.64*Math.sin(Math.floor(i/3)*.492))*(i%3===1?1:.76)),true)
    }
  }
  for(const [x,z,k] of [[-6,.49,.75],[-5.9,2.57,.83],[-5.27,3.51,.64],[-5.92,4.62,.56],[-5.61,5.56,.70],[-4.16,5.72,.40],[-2.39,5.47,.38],[-2.57,4.97,.37],[-2.22,4.06,.47],[-2.18,2.28,.36],[-2.20,.64,.4],[-4.55,.22,.59]])
    shrub(x,ground(x,z)-.04,z,k);
  // Rear planting box borders the pavilion and shelters the overflow.
  const bed=batch('RearPlanter','concrete',0x77796e,{roughness:.66});
  for(const [x,z,w,d] of [[-4.75,-3.19,3.06,5.29],[-2.65,-1.28,1.14,1.18]]){
    box(bed,x,.303,z,w,.37,d,.014);
    box(soil,x,.492,z,w-.142,.029,d-.149,0,gray(.67));
    for(let i=0;i<(w>2?17:3);i++)shrub(x+rng(-.41,.41)*w,.484,z+rng(-.4,.4)*d,w>2?rng(.72,1.43):.67)
  }
  // Dense low foliage and gravel at the planter lip stop the eye from seeing a bare shelf.
  for(let i=0;i<120;i++){
    const x=rng(-6.14,-3.362),z=rng(-5.6,-.72);
    stone(x,.513,z,rng(.025,.083))
  }
  for(let i=0;i<10;i++)shrub(-5.99+.27*i,.49,-.874+rng(-.15,.15),rng(.43,.86));
  for(let i=0;i<15;i++){
    const x=rng(-5.96,-4.45),z=rng(.29,5.66);
    shrub(x,ground(x,z)-.03,z,rng(.31,.68))
  }
  // Each iris has three standards, three drooping falls and golden beards.
  for(const [x,z,h] of [[-5.41,4.66,1.06],[-5.24,4.87,.92],[-5.64,4.83,.86],[-5.32,4.99,1.13],[-4.58,5.44,.78],
    [-4.73,5.62,.69],[-5.23,1.08,1.19],[-5.39,.81,1.02],[-2.41,1.18,.81],[-2.38,1.45,.74]]){
    const y=ground(x,z)+h;
    rod(stem,[x-.05,ground(x-.05,z)-.02,z],[x,y,z],.013,gray(.67),7,.008);
    oval(stem,x,y,z,.034,.05,.029,gray(.78));
    const zero=rng(0,TAU);
    for(let i=0;i<6;i++){
      const a=zero+TAU*i/6,stand=i%2===0;
      patch(petals,4,6,(s,t)=>{
        const w=(s*2-1)*(.003+.058*sin(t*PI)**.62),d=stand?.069*t:.137*t;
        const rise=stand?.169*t:.08*sin(t*PI)-.051*t;
        return [x+d*cos(a)-w*sin(a),y+.022+rise-Math.abs(w)*.55,z+d*sin(a)+w*cos(a)]
      },i=>tint(.39,.48,1,(stand?.95:.81)*(.55+.08*Math.floor(i/5))),true);
      if(!stand)rod(gold,[x,y+.03,z],[x+cos(a)*.056,y+.084,z+sin(a)*.056],.018,gray(.99),6,.008)
    }
  }
}
export function surface(){
  const root=new T.Group();root.name='L1';
  const f=factory(root);
  pavement(f);station(f);garden(f);f.finalise();
  return root
}
