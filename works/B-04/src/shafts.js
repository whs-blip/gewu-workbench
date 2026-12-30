import * as T from 'three';
import {windowLoops} from './patterns.js';

// Sample the actual twelve clear apertures in 26 planes along the sun vector.
// These additive slices only colour the air. The ground uses the renderer's shadow map.
export function shafts(){
 const tile=256,c=document.createElement('canvas');c.width=tile*4;c.height=tile*3;
 const g=c.getContext('2d');g.fillStyle='#fff';
 for(let i=0;i<12;i++){
  const ox=i%4,oy=Math.floor(i/4);
  for(const loop of windowLoops(i+1).slice(1)){
   g.beginPath();for(const [x,y] of loop)g.lineTo(tile*(ox+x/980),tile*(oy+y/980));
   g.closePath();g.fill()
  }
 }
 const tex=new T.CanvasTexture(c);
 const n=26,position=new T.BufferAttribute(new Float32Array(12*n*12),3),colors=[],uv=[],index=[];
 for(let j=0;j<n;j++)for(let i=0;i<12;i++){
  const base=(12*j+i)*4,weight=(.07+.93*Math.sin(Math.PI*(j+.5)/n)**1.15)/n;
  for(let v=0;v<4;v++){
   uv.push((i%4+(v&1))/4,1-(Math.floor(i/4)+(v>>1))/3);
   colors.push(.55*weight,.277*weight,.089*weight)
  }
  index.push(base,base+1,base+2,base+2,base+1,base+3)
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',position);
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(index);
 const m=new T.MeshBasicMaterial({map:tex,vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,fog:false,toneMapped:false,opacity:.155});
 m.forceSinglePass=true;
 const o=new T.Mesh(geo,m);o.renderOrder=2;o.frustumCulled=false;
 let prev='';
 function update(a,e,active){
   o.visible=active;if(!active)return;
   const key=a+','+e;if(key===prev)return;prev=key;
   const x=Math.sin(a)/Math.tan(e),z=Math.cos(a)/Math.tan(e);
   const length=Math.min(1.47,2.28/z);
   for(let j=0;j<n;j++){
    const t=(j+.65)/n*length;
    for(let i=0;i<12;i++)for(let v=0;v<4;v++){
     const y=1.92-.98*(v>>1)-t;
     position.setXYZ((12*j+i)*4+v,Math.max(-7.2,Math.min(7.2,(i-5.5)*1.12+((v&1)-.5)*.98+x*t)),Math.max(.014,y),Math.min(z*t,z*(1.92-.98*(v>>1))))
    }
   }
   position.needsUpdate=true
 }
 return {o,update}
}
