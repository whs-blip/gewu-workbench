import * as T from 'three';
import {v,rand} from './cutter.js';
import {goalLight} from './sight.js';

function radial(n,stops){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=n;
 const g=canvas.getContext('2d'),p=g.createRadialGradient(n/2,n/2,0,n/2,n/2,n/2);
 for(const [x,y] of stops)p.addColorStop(x,'rgba(255,255,255,'+y+')');
 g.fillStyle=p;g.fillRect(0,0,n,n);return new T.CanvasTexture(canvas)
}
// Radial integration across a ruled bundle of rays. Each sheet follows the incident vector.
// The depth buffer keeps intervening stone in front of the luminous dust.
function sheets(){
 const c=document.createElement('canvas');c.width=512;c.height=128;
 const g=c.getContext('2d'),rng=rand(414);
 const phase=Array.from({length:64},rng);
 for(let x=0;x<c.width;x++){
  const u=x/512,grain=.61+.16*Math.cos(63*u)+.09*Math.sin(93*u)+.16*phase[Math.floor(u*64)];
  const fade=g.createLinearGradient(0,0,0,128),a=Math.max(0,Math.sin(Math.PI*u))**.46*grain;
  for(const [v,b] of [[0,.68],[.12,.85],[.49,.74],[.865,.39],[1,0]])fade.addColorStop(v,'rgba(255,255,255,'+a*b+')');
  g.fillStyle=fade;g.fillRect(x,0,1,128)
 }
 const tex=new T.CanvasTexture(c),pos=[],uv=[],tri=[];
 for(let j=0;j<31;j++){
  const z=(j-15)/15.3,w=Math.sqrt(1-z*z);
  for(let i=0;i<4;i++){
   pos.push((i&1?1:-1)*w,-(i>>1),z);uv.push(i&1,1-(i>>1))
  }
  const b=j*4;tri.push(b,b+2,b+1,b+2,b+3,b+1)
 }
 const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.setIndex(tri);
 const m=new T.MeshBasicMaterial({color:0xd6e7ff,transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending,map:tex,side:T.DoubleSide,toneMapped:false});
 m.forceSinglePass=true;
 const bundle=new T.Mesh(geom,m);bundle.frustumCulled=false;bundle.renderOrder=2;
 bundle.matrixAutoUpdate=false;
 return bundle
}
export function lightwell(host,fx){
 const oc=v(-.9,12.86,-.9);
 const shaft=sheets(),lens=radial(256,[[0,1],[.04,1],[.11,.78],[.21,.38],[.42,.107],[.68,.036],[1,0]]);
 const haze=new T.Sprite(new T.SpriteMaterial({color:0xffac43,map:lens,blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false}));
 haze.position.copy(goalLight).add(v(.14,.045,.217));haze.scale.setScalar(3.16);haze.renderOrder=8;
 const light=new T.PointLight(0xffac53,24,5.4,2);
 light.position.copy(goalLight).add(v(.17,.12,.24));
 const rng=rand(745),dust=[];
 for(let j=0;j<900;j++){
  const a=6.283*rng(),r=Math.sqrt(rng())*1.55;
  dust.push([Math.cos(a)*r,rng(),Math.sin(a)*r])
 }
 const p=new T.BufferAttribute(new Float32Array(dust.length*3),3);
 const geom=new T.BufferGeometry();geom.setAttribute('position',p);
 const mote=new T.Points(geom,new T.PointsMaterial({size:.033,transparent:true,depthWrite:false,opacity:.64,blending:T.AdditiveBlending,color:0xe8f2ff}));
 mote.frustumCulled=false;mote.renderOrder=3;
 host.add(shaft,haze,light,mote);
 return function(state,k,s,sun){
  const a=k.skylightAngle*Math.PI/180,slope=Math.tan(a),dx=.97898*slope,dz=.20396*slope;
  sun.target.position.set(oc.x,oc.y,oc.z);sun.target.updateMatrixWorld();
  sun.position.copy(oc).addScaledVector(v(-dx,1,-dz).normalize(),19);
  const len=Math.min(12.86,5.65/dx);
  shaft.matrix.set(1.54,-dx*len,0,oc.x,0,len,0,oc.y,0,-dz*len,1.54,oc.z,0,0,0,1);
  shaft.matrixWorldNeedsUpdate=true;
  const active=state.light&&!state.xray&&state.channel==='pbr'&&fx.root.visible;
  shaft.visible=mote.visible=active&&state.fog&&k.beamDensity>0;
  const intensity=k.beamDensity*(fx.white?.63:1);
  shaft.material.opacity=.037*intensity;mote.material.opacity=.47*intensity;
  if(mote.visible){
   for(const [i,[x,h,z]] of dust.entries()){
    const y=((h+s.tick*.000104)%1)*len;
    p.setXYZ(i,oc.x+dx*y+x+.074*Math.sin(s.tick*.015+i),oc.y-y,oc.z+dz*y+z)
   }
   p.needsUpdate=true
  }
  light.visible=haze.visible=active&&fx.beacon.stand.visible&&fx.beacon.core.visible;
  const pulse=1+.048*Math.sin(s.tick*.031)+.025*Math.cos(s.tick*.0441);
  light.intensity=12*k.beaconGlow*pulse;
  haze.material.opacity=.86*k.beaconGlow*pulse;
  fx.beacon.fire.emissiveIntensity=active?6.5*pulse*k.beaconGlow:0
 }
}
