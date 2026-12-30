import * as T from 'three';
import {label} from './parts.js';
import {windowLoops} from './patterns.js';
const V=(...p)=>new T.Vector3(...p);
function blockout(){
 const group=new T.Group();
 const block=new T.BoxGeometry(),lines=new T.EdgesGeometry(block);
 const clay=new T.MeshStandardMaterial({color:0xa9a49a,roughness:.88});
 const white=new T.LineBasicMaterial({color:0xffda9e,transparent:true,depthTest:false,opacity:.92});
 function box(x,y,z,w,h,d,line=false){
   const o=line?new T.LineSegments(lines,white):new T.Mesh(block,clay);
   o.position.set(x,y,z);o.scale.set(w,h,d);group.add(o);
   if(!line)o.castShadow=o.receiveShadow=true;
   return o
 }
 box(0,-.41,0,14.4,.82,5.2);
 box(0,.47,0,14.05,.94,.24);box(0,2.64,0,14.05,1.44,.24);
 for(let i=0;i<13;i++)box((i-6)*1.12,1.43,0,.14,.98,.24);
 for(let i=0;i<12;i++)box((i-5.5)*1.12,1.43,0,.98,.98,.249,true);
 for(let i=-2;i<=2;i++)box(i*3.36,1.35,1.805,.175,2.7,.175);
 for(const line of [false,true])box(0,3.25,1.066,14.4,.214,2.4,line).rotation.x=.418;
 box(0,1.58,0,14.4,4.8,5.2,true);
 return group
}
function frames(array,color,alpha){
 const g=new T.BufferGeometry();
 const a=new T.BufferAttribute(array,3);
 g.setAttribute('position',a);
 const m=new T.LineBasicMaterial({color,depthTest:false,depthWrite:false,toneMapped:false,transparent:true,opacity:alpha});
 const mesh=new T.LineSegments(g,m);mesh.frustumCulled=false;mesh.renderOrder=6;
 return mesh
}
function carving(id){
 const [outline,...holes]=windowLoops(id).map(loop=>loop.map(([x,y])=>new T.Vector2(x*.001-.49,.49-y*.001)));
 const shape=new T.Shape(outline);
 shape.holes=holes.map(ring=>new T.Path(ring));
 return new T.ExtrudeGeometry(shape,{depth:.048,bevelEnabled:false})
}
export function guides(pool){
 const group=new T.Group(),gray=blockout(),scan=new T.Group();
 const prototype=['barrel','pan','rafter','brick','leaf'],entries=[];
 const mat=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.58,color:0xffdc91,emissive:0x65411b,emissiveIntensity:.48});
 const array=new Float32Array(prototype.length*6*6),network=frames(array,0xfbd592,.49);
 for(const name of prototype){
   const source=pool.byName[name],geo=source.mesh.geometry;
   const m=mat.clone();
   if(name==='leaf'){m.map=source.mat.map;m.alphaTest=.36}
   const o=new T.Mesh(name==='brick'?carving(4):geo,m);o.frustumCulled=false;
   scan.add(o);entries.push({o,source,name})
 }
 const panel=document.createElement('canvas');Object.assign(panel.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none'});
 document.getElementById('viewport').append(panel);panel.hidden=true;
 const ctx=panel.getContext('2d');
 const highlight=frames(new Float32Array(0),0xffc377,.9);
 scan.add(network);group.add(gray,scan,highlight);
 let shown=0,drawn='',motif=4;
 function aim(id){
   if(id===shown)return;
   const vertices=[];
   for(const ring of windowLoops(id)){
    const p=([x,y])=>[(id-6.5)*1.12+x*.001-.49,1.92-y*.001,.159];
    for(const [i,v] of ring.entries())vertices.push(...p(v),...p(ring[(i+1)%ring.length]))
   }
   highlight.geometry.dispose();
   highlight.geometry=new T.BufferGeometry();highlight.geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));shown=id
 }
 function update(state,k,s,lod,distance,camera){
  gray.visible=lod===1;scan.visible=lod===3&&state.mode==='dissolve';
  highlight.visible=lod===3&&(state.xray||state.mode==='scene'&&camera.position.z<5&&camera.position.z>1);
  if(highlight.visible)aim(k.windowPattern);
  panel.hidden=!scan.visible;
  if(!scan.visible)return;
  const w=panel.clientWidth,h=panel.clientHeight;
  if(!w||!h)return;
  const clean=document.body.classList.contains('clean');
  const factor=Math.min(w/1480,h/840),y=(clean?.101:.157)*h;
  const screen=Math.min(.72*w,1220*factor);
  let n=0;
  const keys=[w,h,k.windowPattern,k.tileDensity,k.bambooLeaves,clean,devicePixelRatio].join('|');
  const paint=keys!==drawn;
  if(paint){
   panel.width=w*devicePixelRatio;panel.height=h*devicePixelRatio;ctx.scale(devicePixelRatio,devicePixelRatio);
   ctx.textAlign='center';ctx.textBaseline='middle';
   const ww=Math.min(w*.78/12,91*factor),box=.692*ww,base=h-(clean?.078:.15)*h;
   for(let i=0;i<12;i++){
    const cx=w*.5+(i-5.5)*ww,active=k.windowPattern===i+1;
    ctx.lineWidth=(active?1.56:1.05)*factor;ctx.strokeStyle=active?'#ffce83':'#e2e3dfce';
    for(const loop of windowLoops(i+1)){
     ctx.beginPath();
     for(const [x,y] of loop)ctx.lineTo(cx+box*(x/980-.5),base+box*(y/980-.5));
     ctx.closePath();ctx.stroke()
    }
    ctx.font='500 '+factor*12+'px monospace';ctx.fillStyle=active?'#ffcd79':'#b6b4ac';
    ctx.fillText(String(i+1).padStart(2,'0'),cx,base+box*.74)
   }
  }
  for(const [i,{o,source,name}] of entries.entries()){
   const x=.5*w+(i-2)*screen*.244;
   const point=X=>V(2*X/w-1,1-2*y/h,.993).unproject(camera);
   const a=point(x);o.position.copy(a);
   const width=a.distanceTo(point(x+72*factor));
   o.scale.setScalar(width/({barrel:.105,pan:.14,rafter:1.24,brick:1.15,leaf:1.2}[name]));
   if(name==='brick'&&k.windowPattern!==motif){
    o.geometry.dispose();motif=k.windowPattern;o.geometry=carving(motif)
   }
   o.quaternion.copy(camera.quaternion);
   o.rotateX(name==='leaf'?1.03:name==='brick'?-.13:.56);o.rotateY(name==='leaf'?-.25:name==='brick'?-.21:-.48);
   o.rotateZ(name==='rafter'?1.14:name==='leaf'?.42:0);
   if(paint){
    ctx.fillStyle='#f7d7a0';ctx.font='500 '+(14*factor)+'px "Microsoft YaHei",sans-serif';
    ctx.fillText(name==='brick'?'砖雕   '+String(motif).padStart(2,'0')+' / 12':label[name]+'   × '+(name==='leaf'?k.bambooLeaves:source.src.count).toLocaleString('en-US'),x,y-44*factor)
   }
   const inst=source.mesh.instanceMatrix.array;
   for(let j=0;j<6;j++){
    const fraction=name==='leaf'?.04+.17*j:.024+.22*i+j*.066;
    const index=Math.min(source.mesh.count-1,Math.floor(source.mesh.count*fraction)),v=index*16;
    const point=name==='brick'?[(j+.5)*1.12,1.43,.135]:[inst[v+12],inst[v+13],inst[v+14]];
    array.set([a.x,a.y,a.z,...point],n);n+=6
   }
  }
  drawn=keys;network.geometry.attributes.position.needsUpdate=true
 }
 return {group,update,dispose(){panel.remove();mat.dispose()}}
}
