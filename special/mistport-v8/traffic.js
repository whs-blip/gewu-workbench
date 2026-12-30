import * as THREE from './three.js';

// Batch each model's painted metal, luminaires and signage independently.
function batch() {
  const p = [], n = [], c = [], uv = [], indices = [];
  function part(geo, color, x=0, y=0, z=0, rx=0, ry=0, rz=0) {
    geo.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
    const base = p.length / 3, a = geo.attributes, tint = new THREE.Color(color);
    p.push(...a.position.array);
    n.push(...a.normal.array);
    for (let i = 0; i < a.position.count; i++) {
      c.push(tint.r, tint.g, tint.b);
      if (a.uv) uv.push(a.uv.getX(i), a.uv.getY(i));
    }
    const count = geo.index ? geo.index.count : a.position.count;
    for (let i=0; i<count; i++) indices.push(base + (geo.index ? geo.index.array[i] : i));
    geo.dispose();
  }
  function box(color, x,y,z, w,h,d, rx=0,ry=0,rz=0) {
    part(new THREE.BoxGeometry(w,h,d), color, x,y,z,rx,ry,rz);
  }
  // Cross-sections of an aerodynamic shell, ordered nose to stern.
  function hull(color, rings, sides=8) {
    const verts = [], idx = [];
    for (const [z,y,w,h] of rings) {
      const base = verts.length/3;
      for (let i=0; i<sides; i++) {
        const a = (i+.5)*2*Math.PI/sides;
        verts.push(w*Math.cos(a), y+h*Math.sin(a), z);
        if (!base) continue;
        const j = base+i, k = base+(i+1)%sides;
        idx.push(j-sides,k-sides,j, k-sides,k,j);
      }
    }
    const end = verts.length/3-sides;
    for (let i=1;i<sides-1;i++) idx.push(0,i+1,i, end,end+i,end+i+1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
    g.setIndex(idx);
    g.computeVertexNormals();
    part(g,color);
  }
  function finish() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
    if (uv.length === p.length*2/3) g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(indices);
    return g;
  }
  return {part, box, hull, finish};
}

function courier() {
  const metal = batch(), lamp = batch();
  metal.hull(0x879aa6, [[-2.55,-.1,1.02,.18],[-1.5,-.05,1.27,.39],[1.55,0,1.33,.44],[2.5,.04,1.1,.32]]);
  metal.hull(0x193748, [[-1.72,.22,.99,.06],[-.55,.45,.86,.29],[.65,.45,.84,.28],[1.81,.27,.98,.05]]);
  metal.box(0x222f39,0,-.29,.15,1.8,.32,4.25);
  for(const s of [-1,1]) {
    metal.box(0x253746,s*1.06,-.05,1.08,.46,.53,2.68);
    lamp.box(0xd8faff,s*.72,-.045,-2.56,.64,.105,.07);
    lamp.box(0xff3227,s*.68,.11,2.52,.82,.115,.07);
    lamp.box(0xffb660,s*1.3,0,1.35,.024,.065,.65);
  }
  return [metal.finish(),lamp.finish()];
}

function freight() {
  const metal = batch(), lamp = batch(), signs = batch();
  const dark = 0x172835, slate = 0x435865, red = 0xac3728, ice = 0xb1f9ff;
  metal.hull(0x344959, [[-30,.1,.7,.7],[-27,0,3.7,3.6],[-19,0,4.8,5.2],[-9,0,5.8,6.2],
    [9,0,5.8,6.2],[19,.3,4.5,4.95],[25,1,2.9,3.6],[29,1.4,2,2]],16);
  metal.box(dark,0,-5.2,0,6.2,2.5,34);
  metal.box(slate,0,-6.18,-14,5.2,1.65,5,.1);
  metal.box(dark,0,6.3,-1,2.4,.92,22);
  metal.box(slate,0,4.82,23,.38,6.4,6.2,.44);
  metal.box(red,0,7.32,24.5,.43,.87,5.6);
  lamp.box(0xff2a1a,0,7.92,26.6,.4,.3,.35);
  for (const s of [-1,1]) {
    metal.box(dark,s*5.42,.3,0,1,4.1,18);
    metal.box(red,s*5.95,-1.8,0,.14,.23,17.6);
    signs.part(new THREE.PlaneGeometry(16.6,3.4),0xffffff,s*5.934,.29,0,0,s*Math.PI/2);
    metal.box(slate,s*3.03,-4.1,-.5,.53,2.7,33);
    metal.box(red,s*3.25,-4.92,-1,.2,.64,29);
    lamp.box(ice,s*3.29,-5.73,-1,.12,.11,29);
    for(let i=-5;i<=5;i++) {
      metal.box(dark,s*3.34,-4.25,i*2.5,.24,3,.21,-.17);
      lamp.box(i%3 ? ice : 0xff401f,s*2.98,-6.49,i*2.5,.17,.08,1.52);
    }
    metal.box(dark,s*2,-2.53,-25.7,1.42,1.52,5,-.27);
    lamp.box(ice,s*2,-3.08,-27.67,1.34,.3,.7,-.27);
    metal.box(slate,s*2.7,1.5,25,.8,3.6,7,.32,0,-s*.36);
    lamp.box(0xff3925,s*2.73,1.55,28.46,.45,1.3,.21,0,0,-s*.36);
    for (const z of [-17.5,17.5]) {
      metal.box(dark,s*5,-.84,z,5.7,.66,1.65);
      const x=s*7.61;
      metal.part(new THREE.TorusGeometry(2.49,.41,6,24),dark,x,-.7,z,Math.PI/2);
      metal.part(new THREE.CylinderGeometry(2.18,2.18,.13,24),0x0c1a23,x,-.72,z);
      metal.part(new THREE.CylinderGeometry(.47,.61,.94,8),slate,x,-.7,z);
      for(const h of [-1.09,-.32])
        lamp.part(new THREE.TorusGeometry(2.37,.063,3,24),ice,x,h,z,Math.PI/2);
      for(let j=0;j<5;j++) metal.box(slate,x,-.73,z,4.26,.23,.14,0,j*Math.PI/5);
      lamp.box(0xff3021,s*10.42,-.69,z,.23,.25,.71);
    }
  }
  signs.part(new THREE.PlaneGeometry(21.6,4.4),0xffffff,0,-6.48,0,Math.PI/2,Math.PI/2);
  return [metal.finish(),lamp.finish(),signs.finish()];
}

function freightSign() {
  const cv = document.createElement('canvas');
  cv.width=1024; cv.height=208;
  const g=cv.getContext('2d');
  g.fillStyle='#0c1c22'; g.fillRect(0,0,1024,208);
  g.fillStyle='#eb3c28'; g.fillRect(10,9,185,190);
  g.fillStyle='#fff6e0';
  for(let i=0;i<3;i++) {
    const x=31+i*40;
    g.beginPath(); g.moveTo(x,151); g.lineTo(x+31,56);
    g.lineTo(x+56,56); g.lineTo(x+24,151); g.fill();
  }
  g.font='bold 130px sans-serif';
  for(const [i,c] of Array.from('恒星货运').entries()) g.fillText(c,226+i*166,136);
  g.font='bold 24px monospace';
  g.fillStyle='#b5efff'; g.fillText('S T E L L A R    /    C A R G O   +   H X 8',234,183);
  for(let i=0;i<11;i++) g.fillRect(910+i*8,27,i%4+1,155);
  g.fillStyle='rgba(0,10,20,.28)';
  for(let y=0; y<208; y+=4) g.fillRect(0,y,1024,1);
  const tex=new THREE.CanvasTexture(cv);
  tex.colorSpace=THREE.SRGBColorSpace;
  tex.anisotropy=4;
  return tex;
}

// View-facing halos and ribbons share the same lamp anchors at both LODs.
function lightTrails() {
  const p=[], uv=[], types=[], idx=[];
  for(const side of [-1,1]) for(const dir of [-1,1]) for(const beam of [0,1]) {
    const i=p.length/3;
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
      p.push(.7*side,dir<0?-.045:.11,dir*2.61);
      types.push(beam);
      uv.push(u,v);
    }
    idx.push(i,i+1,i+2,i,i+2,i+3);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('beam',new THREE.Float32BufferAttribute(types,1));
  g.setIndex(idx);
  const m=new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    side:THREE.DoubleSide, forceSinglePass:true, toneMapped:false,
    uniforms:{haze:{value:0}},
    vertexShader:`
      attribute float beam;
      uniform float haze;
      varying vec2 coord;
      varying vec3 tint;
      varying float kind;
      void main() {
        mat4 mv=modelViewMatrix*instanceMatrix;
        vec4 pos=mv*vec4(position,1.);
        float d=length(pos.xyz);
        float size=max(1.,d*.013);
        bool head=position.z<0.;
        vec3 axis=normalize(mv[2].xyz)*sign(position.z);
        float face=dot(axis,-pos.xyz/max(d,.01));
        float fade=exp(-haze*haze*d*d)*(1.-smoothstep(425.,520.,d));
        tint=head?vec3(.48,.88,1.0):vec3(1.,.036,.01);
        if(beam>.5) {
          float t=uv.x*.5+.5;
          pos.xyz+=axis*t*(head?4.1:7.8);
          vec2 ortho=vec2(axis.y,-axis.x)/max(length(axis.xy),.001);
          pos.xy+=ortho*uv.y*size*(head?.22+t*.74:.19+t*.16);
          tint*=fade*(1.-abs(face))*(head?.22:.85);
        } else {
          pos.xy+=uv*vec2(1.56,.95)*size;
          tint*=fade*(.33+.95*smoothstep(-.08,.77,face));
        }
        kind=beam; coord=uv;
        gl_Position=projectionMatrix*pos;
      }`,
    fragmentShader:`
      varying vec2 coord;
      varying vec3 tint;
      varying float kind;
      void main() {
        float r=dot(coord,coord);
        float k=kind>.5?exp(-5.*coord.y*coord.y)*pow(.5-.5*coord.x,2.)
                         :exp(-5.*r)*.4+exp(-38.*r)*2.2;
        gl_FragColor=vec4(tint*k,1.);
        #include <colorspace_fragment>
      }`
  });
  return [g,m];
}

export function createTraffic(scene) {
  const alloy=new THREE.MeshPhongMaterial({vertexColors:true,specular:0x719099,shininess:35,emissive:0x03080a});
  const neon=new THREE.MeshBasicMaterial({vertexColors:true,color:new THREE.Color(2.1,2.1,2.1),toneMapped:false});
  const ad=new THREE.MeshBasicMaterial({map:freightSign(),toneMapped:false});
  function fleet(geometry,material,capacity) {
    const mesh=new THREE.InstancedMesh(geometry,material,capacity);
    mesh.frustumCulled=false;
    mesh.count=0;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);
    return mesh;
  }
  const [body,lamps]=courier(), [ship,lights,sign]=freight();
  const cars=fleet(body,alloy,300), trims=fleet(lamps,neon,300);
  const trails=fleet(...lightTrails(),14*2*6*8);
  const freighters=[fleet(ship,alloy,7),fleet(lights,neon,7),fleet(sign,ad,7)];
  const all=[cars,trims,trails,...freighters];
  const colors=[0x73848e,0x537985,0xff7739,0xabc6ce,0x50728f,0x404450,0xebd9b9].map(c=>new THREE.Color(c));
  let seed=43451;
  function random(){ seed=seed*16807%2147483647; return seed/2147483647; }
  const routes=[];
  for (let road=-7;road<7;road++) for (const across of [true,false]) {
    const levels=across?[45,83,133]:[35,road===0?58:74,116];
    for (const y of levels) for (const dir of [-1,1]) {
      const v=dir*(16+random()*14);
      const offset=road===0 && y===83 ? -dir*27 : random()*1120;
      for(let i=0;i<8;i++) {
        const start=offset+Math.floor(i/2)*280+(i%2)*(15+random()*76);
        routes.push({across,lane:road*80+dir*5,y,v,start,scale:.77+.37*random(),paint:colors[Math.floor(random()*colors.length)]});
      }
    }
  }
  // Airships use wider, single-file corridors, each crossing at a separate height.
  const ships=[
    [false,0,148,-104,-5.5,1], [true,-160,183,66,-7.1,.95],
    [false,240,162,137,6.7,.85], [true,160,204,-195,5.8,.93],
    [false,-320,220,-204,6.2,.81], [true,400,182,380,-5.7,.84],
    [true,-400,203,-432,4.8,.95]
  ].map(([across,lane,y,start,v,scale])=>({across,lane,y,start,v,scale}));
  const mat=new THREE.Matrix4(), scale=new THREE.Vector3();
  function wrap(x) {return x-1120*Math.floor(x/1120+.5);}
  function place(route,t,p) {
    const {across,lane,start,v,y}=route;
    const along=start+t*v;
    const dx=wrap((across?along:lane)-p.x), dz=wrap((across?lane:along)-p.z);
    const dy=y-p.y;
    const d2=dx*dx+dy*dy+dz*dz;
    if(d2>520*520) return d2;
    const yaw=across?-Math.sign(v)*Math.PI/2:(v<0?0:Math.PI);
    mat.makeRotationY(yaw).scale(scale.setScalar(route.scale));
    mat.setPosition(p.x+dx, y+.18*Math.sin(t*1.2+start),p.z+dz);
    return d2;
  }
  return function update(t,p) {
    for (const mesh of all) mesh.count=0;
    trails.material.uniforms.haze.value=scene.fog?.density ?? .004;
    for (const r of routes) {
      const d2=place(r,t,p);
      if (d2>520*520) continue;
      trails.setMatrixAt(trails.count++,mat);
      if (d2>190*190) continue;
      cars.setColorAt(cars.count,r.paint);
      cars.setMatrixAt(cars.count++,mat);
      trims.setMatrixAt(trims.count++,mat);
    }
    for (const r of ships) {
      if(place(r,t,p)>520*520) continue;
      for (const mesh of freighters) mesh.setMatrixAt(mesh.count++,mat);
    }
    for (const mesh of all) mesh.instanceMatrix.needsUpdate=true;
    if (cars.instanceColor) cars.instanceColor.needsUpdate=true;
  };
}
