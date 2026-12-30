import * as T from 'three';
import {loadInstrument} from './procedural-assets.js';
import {visible} from '../shared/hierarchy.js';
import {contactPoint,contact,radians,DESIGN} from './bell-motion.js';

function annotation(){
  const layer=new T.Group(),pivot=new T.Vector3(...DESIGN.pivot),at=new T.Vector3(...contactPoint);
  const v=(x,y,z)=>new T.Vector3(x,y,z);
  function path(points,color){
    const l=new T.Line(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color,depthTest:false,transparent:true,toneMapped:false}));
    layer.add(l);return l
  }
  const arc=[];
  for(let i=0;i<=64;i++){const a=radians(-19)+i*(radians(19)+contact)/64;arc.push(v(.19-.18*Math.sin(a),.37-.18*Math.cos(a),0))}
  path(arc,0xf9c883);path([v(.19,.37,-.065),v(.19,.37,.065)],0x8addff);
  const rod=path([pivot,pivot],0x96d9e4);
  const arrow=new T.ArrowHelper(v(1,0,0),at,.101,0xffba66,.015,.009);layer.add(arrow);
  const sphere=new T.Mesh(new T.SphereGeometry(.018,16,10),new T.MeshBasicMaterial({color:0xffc889,wireframe:true,transparent:true,opacity:.58,depthTest:false}));
  layer.add(sphere);
  const ring=new T.Mesh(new T.TorusGeometry(.16,.0008,6,128),new T.MeshBasicMaterial({color:0x88e5ec,transparent:true,depthTest:false}));
  ring.rotation.x=Math.PI/2;ring.position.y=at.y;layer.add(ring);
  const c=document.createElement('canvas');c.width=640;c.height=104;
  const g=c.getContext('2d'),texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;
  const tag=new T.Sprite(new T.SpriteMaterial({map:texture,depthTest:false,toneMapped:false}));
  tag.scale.set(.29,.0471,1);tag.position.set(.205,.105,.012);layer.add(tag);
  path([at,v(.15,.135,.01),v(.16,.125,.01)],0xfbd195);
  layer.traverse(o=>{o.renderOrder=12;if(o.material){o.material.depthTest=false;o.material.depthWrite=false;o.material.transparent=true}});
  let prev;
  return {layer,update(s){
    sphere.position.set(.19-.18*Math.sin(s.theta),.37-.18*Math.cos(s.theta),0);
    rod.geometry.attributes.position.setXYZ(1,...sphere.position.toArray());rod.geometry.attributes.position.needsUpdate=true;
    if(prev===s.last)return;prev=s.last;
    g.clearRect(0,0,c.width,c.height);g.fillStyle='#111b20ec';g.fillRect(0,0,640,104);g.font='36px monospace';g.fillStyle='#ffdb9f';
    g.fillText(s.last?'#'+s.hits+'  /  STEP '+s.last.tick+'  /  '+s.last.time.toFixed(4)+' s':'N → +X   /   '+(contact*180/Math.PI).toFixed(3)+'°',28,66);texture.needsUpdate=true
  }}
}
export async function calibration(options){
  const model=await loadInstrument(options),overlay=annotation();
  const {root,mallet}=model;let offset=0;
  function moved(o,s){if(o===mallet)offset=o.rotation.z+s.theta}
  return {...model,overlay:overlay.layer,moved,
    epigraph:'大音希声，音声相和 · 《道德经》',
    dynamic:mallet,roughnessTarget:model.bell,
    resetNode(o,s){if(o===mallet)o.rotation.z=-s.theta},
    onHit(hit,audio){return visible(mallet)&&visible(model.bell)&&visible(root.getObjectByName('Head'))&&audio.strike(hit)},
    captionForHit(hit,sent){return '触钟 #' + hit.id + (sent?' · 青釉瓷钟余韵':' · 静音触发') + '（' + hit.speed.toFixed(2) + ' m/s）'},
    pose(s,xray){
      mallet.rotation.z=offset-s.theta;overlay.layer.visible=xray&&visible(mallet)&&visible(model.bell);
      if(overlay.layer.visible)overlay.update(s)
    },
    snapshot:()=>offset,restore:v=>{offset=v}
  }
}
