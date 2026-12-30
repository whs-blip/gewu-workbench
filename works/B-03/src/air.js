import * as T from 'three';

function speck(focus){
 const n=64,b=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=(y*n+x)*4,d=Math.hypot(x-31.5,y-31.5)/32;
  const a=focus<0?Math.exp(-5*d)*Math.pow(Math.max(1-d,0),1.5):Math.max(0,1-d*d)**focus;
  b[i]=b[i+1]=b[i+2]=255;b[i+3]=Math.round(255*a)
 }
 const m=new T.DataTexture(b,n,n);m.minFilter=m.magFilter=T.LinearFilter;m.needsUpdate=true;return m
}
export function lampGlow(){
 const o=new T.Sprite(new T.SpriteMaterial({map:speck(-1),depthTest:true,transparent:true,depthWrite:false,color:0xff9832,toneMapped:false,blending:T.AdditiveBlending}));
 o.scale.setScalar(2.08);o.renderOrder=7;
 return o
}
export function quiver(){
 const length=(168/5+1)*(64/5+1)*6*3;
 const geo=new T.BufferGeometry(),p=new T.BufferAttribute(new Float32Array(Math.ceil(length)),3);
 geo.setAttribute('position',p);
 const mat=new T.LineBasicMaterial({color:0xacddff,transparent:true,opacity:.82,depthWrite:false,fog:false,toneMapped:false});
 const lines=new T.LineSegments(geo,mat);lines.frustumCulled=false;lines.name='Quiver';lines.renderOrder=3;
 function update(f,origin,state,distance){
  const xray=state.xray;lines.visible=xray||state.mode==='dissolve';if(!lines.visible)return;
  mat.color.setHex(xray?0xe9f9ff:0x123244);
  let n=0;
  for(let j=3;j<f.h-1;j+=5)for(let i=3;i<f.w-1;i+=5){
    const m=i+f.w*j,spd=Math.hypot(f.u[m],f.v[m]);
    if(spd<.015)continue;
    const x=origin.x+(i-f.cx)*f.dx,z=origin.z+(j-f.cy)*f.dx;
    if(!xray&&distance([x,0,z])<.08)continue;
    const u=f.u[m]/spd,v=f.v[m]/spd,d=Math.min(.19,spd*.091),w=d*.24;
    const X=x+d*u,Z=z+d*v;
    p.setXYZ(n++,x,.016,z);p.setXYZ(n++,X,.016,Z);
    for(const side of [-1,1]){
     p.setXYZ(n++,X,.016,Z);p.setXYZ(n++,X-w*u+side*w*v*.57,.016,Z-w*v-side*w*u*.57)
    }
  }
  geo.setDrawRange(0,n);p.needsUpdate=true
 }
 return {lines,update}
}
