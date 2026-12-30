import * as T from 'three';
import {windowLoops,patternNames,moduleMM} from './patterns.js';

function surface(root,name,tile){
 const positions=[],uv=[],rgb=[],index=[];
 const meshName='Tracery'+name;
 function vertex(p,z,tint){
   const i=positions.length/3;
   positions.push(p.x,p.y,z);
   if(tile==='lime')uv.push(.64*p.x,.64*p.y);
   else uv.push(1.53*p.x-.7*z,1.53*p.y+.58*z);
   rgb.push(tint.r,tint.g,tint.b);
   return i
 }
 function panel(boundary,holes,z,tint){
   const faces=T.ShapeUtils.triangulateShape(boundary,holes);
   const all=[...boundary,...holes.flat()],base=positions.length/3;
   for(const v of all)vertex(v,z,tint);
   for(const [a,b,c] of faces){
     // Earcut may add zero-area joins where two axial hole edges are collinear.
     const p=all[a],q=all[b],r=all[c];
     if(Math.abs((q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x))<1e-10)continue;
     if(z>0)index.push(base+a,base+b,base+c);
     else index.push(base+a,base+c,base+b)
   }
 }
 function belt(before,after,back,tint){
   for(let j=0;j<before.loop.length;j++){
    const k=(j+1)%before.loop.length;
    const a=vertex(before.loop[j],before.z,tint),b=vertex(before.loop[k],before.z,tint);
    const c=vertex(after.loop[k],after.z,tint),d=vertex(after.loop[j],after.z,tint);
    if(back)index.push(a,c,b,c,a,d);
    else index.push(a,b,c,c,d,a)
   }
 }
 function seal(){
   const g=new T.BufferGeometry();
   for(const [key,data,n] of [['position',positions,3],['color',rgb,3],['uv',uv,2]]){
     g.setAttribute(key,new T.Float32BufferAttribute(data,n))
   }
   g.setIndex(index);g.computeVertexNormals();
   const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.84,side:T.DoubleSide});
   m.name=meshName+'PBR';m.userData.tile=tile;m.normalScale.setScalar(.5);
   const mesh=new T.Mesh(g,m);mesh.name=meshName;mesh.castShadow=mesh.receiveShadow=true;root.add(mesh)
 }
 return {panel,belt,seal}
}

export function buildTracery(){
 const root=new T.Group();root.name='Tracery';root.userData.label='十二式砖雕漏窗';
 const plaster=surface(root,'Plaster','lime'),ashlar=surface(root,'Ashlar','stone'),
      bead=surface(root,'Bead','blue'),grille=surface(root,'Grille','stone');
 const white=new T.Color(0xfffcf2),frame=new T.Color(0xaca99e),pearl=new T.Color(0xd2cdbc),
       blue=new T.Color(0x535860),cove=new T.Color(0x727373);
 const square=[[0,0],[moduleMM,0],[moduleMM,moduleMM],[0,moduleMM]];
 const profile=[
  [1,120,frame],[1,130,blue],[.988,136,blue],[.972,136,cove],[.961,144,pearl],
  [.906,144,frame],[.898,138,frame],[.892,138,blue],[.888,146,blue],
  [.873,146,cove],[.867,141,pearl],[.856,119,frame],[.856,24,cove]
 ];
 for(let i=0;i<patternNames.length;i++){
   const [outline,...cells]=windowLoops(i+1),x=(i-5.5)*1.12;
   const map=(loop,scale=1)=>loop.map(([u,v])=>new T.Vector2(x+(u-490)*scale*.001,1.43+(490-v)*scale*.001));
   const ring=map(outline),inside=cells.map(cell=>map(cell));
   const tint=new T.Color(0x878782).multiplyScalar(.97+.055*Math.cos(i*5.8));
   const side=tint.clone().multiplyScalar(.79);
   for(const sign of [1,-1]){
     plaster.panel(map(square),[ring],sign*.12,white);
     let prev;
     for(const [fraction,mm,color] of profile){
       const next={loop:map(outline,fraction),z:sign*.001*mm};
       if(prev)(color===blue||color===cove?bead:ashlar).belt(prev,next,sign===1,color);
       prev=next
     }
     grille.panel(prev.loop,inside,sign*.024,tint)
   }
   for(const loop of inside)grille.belt({loop,z:.024},{loop,z:-.024},false,side)
 }
 for(const group of [plaster,ashlar,bead,grille])group.seal();
 return root
}
