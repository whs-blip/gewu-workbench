import * as T from 'three';

export function backdrop(){
 const el=document.createElement('canvas');el.width=2048;el.height=1152;
 const ctx=el.getContext('2d'),g=ctx.createRadialGradient(760,470,60,932,484,1160);
 for(const [n,c] of [[0,'#39606d'],[.44,'#234453'],[.78,'#112937'],[1,'#081620']])g.addColorStop(n,c);
 ctx.fillStyle=g;ctx.fillRect(0,0,2048,1152);
 ctx.save();ctx.translate(1000,921);ctx.scale(1,.17);
 const shade=ctx.createRadialGradient(0,0,94,0,0,812);
 shade.addColorStop(0,'#010509ed');shade.addColorStop(.5,'#02070bd0');shade.addColorStop(1,'#05111a00');
 ctx.fillStyle=shade;ctx.fillRect(-840,-840,1680,1680);ctx.restore();
 let seed=882;
 const field=ctx.getImageData(0,0,2048,1152);
 for(let i=0;i<field.data.length;i+=4){
   const d=((seed=seed*16807%2147483647)/2147483647-.5)*4;
   for(let j=0;j<3;j++)field.data[i+j]+=d
 }
 ctx.putImageData(field,0,0);
 const tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace;return tex
}

export async function plinth(geometryOnly=false){
 const [map,normalMap,roughnessMap]=geometryOnly?[null,null,null]:await Promise.all(['color','normal','surface'].map(async label=>{
  const tex=await new T.TextureLoader().loadAsync('./assets/textures/slate-'+label+'.webp');
  if(label==='color')tex.colorSpace=T.SRGBColorSpace;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;return tex
 }));
 const geo=new T.BoxGeometry(12.6,.45,12.2,172,9,171),p=geo.attributes.position,t=geo.attributes.uv;
 const tint=[];
 for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i),f=x+z+y*.45;
   const flake=Math.sin(5*f+Math.sin(f*8))*.019+Math.sin(f*39.7)*Math.cos(y*32)*.013;
   const fault=Math.pow(Math.abs(Math.sin(f*2.6+.152*Math.sin(f*17))),41);
   const offset=flake-.044*fault;
   p.setXYZ(i,x+Math.sign(x)*offset,y<-.221?y+offset:y,z+Math.sign(z)*offset);
   const value=(.7+flake*7-fault*.43)*(y<-.18?.58:1);
   tint.push(value*.44,value*.54,value*.63);
   const flat=Math.abs(geo.attributes.normal.getY(i))>.9;
   t.setXY(i,(flat?x:f)*.64,(flat?z:y)*.71)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(tint,3));geo.computeVertexNormals();
 const m=new T.MeshStandardMaterial({map,normalMap,roughnessMap,vertexColors:true,normalScale:new T.Vector2(1.3,1.3)});
 const base=new T.Mesh(geo,m);base.name='GraniteBed';base.userData.label='深灰裂隙花岗基岩';
 base.position.y=-2.325;base.receiveShadow=true;return base
}
