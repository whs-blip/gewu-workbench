import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Detailed launch for the river pass. Bow is toward -Z. All dimensions are metres.
export function launch(ferry){
  const skin=[],lamps=[];
  const V=(...xyz)=>new T.Vector3(...xyz);
  const prism=new T.BoxGeometry(),pipe=new T.CylinderGeometry(1,1,1,10),axis=V(0,1,0);
  function part(g,c,level=0){
    if(g.index)g=g.toNonIndexed();
    g.deleteAttribute('uv');g.deleteAttribute('uv1');
    if(!g.attributes.normal)g.computeVertexNormals();
    const col=new T.Color(c).multiplyScalar(level||1);
    const t=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<t.length;i+=3)col.toArray(t,i);
    g.setAttribute('color',new T.BufferAttribute(t,3));(level?lamps:skin).push(g)
  }
  const cream=0xe4dcc6,teal=0x245562,navy=0x0c2531,rust=0xa84625,wood=0x966248,amber=0xffbf65;
  function box(x,y,z,w,h,d,c,m=0){part(prism.clone().scale(w,h,d).translate(x,y,z),c,m)}
  function line(a,b,r,c,m=0){
    const p=V(...a),d=V(...b).sub(p);p.addScaledVector(d,.5);
    part(pipe.clone().scale(r,d.length(),r).applyQuaternion(new T.Quaternion().setFromUnitVectors(axis,d.normalize())).translate(...p.toArray()),c,m)
  }
  function ring(x,y,z,r,t,c){part(new T.TorusGeometry(r,t,6,22).rotateY(Math.PI/2).translate(x,y,z),c)}
  // A stack of bevelled sections gives the hull a rounded stern, sheer and tapered bow.
  const shape=new T.Shape();
  shape.moveTo(0,-11);shape.bezierCurveTo(2.15,-9.4,3.35,-7.19,3.35,-3.3);
  shape.lineTo(3.35,7.55);shape.bezierCurveTo(3.35,9.68,2.85,10,0,10);
  shape.bezierCurveTo(-2.85,10,-3.35,9.68,-3.35,7.55);shape.lineTo(-3.35,-3.3);shape.bezierCurveTo(-3.35,-7.19,-2.15,-9.4,0,-11);
  for(const [y,h,w,color] of [[-.4,1.14,.932,rust],[.55,.79,1,navy],[1.29,.22,1.02,cream],[1.53,.13,1.03,teal],[1.64,.083,1.005,wood]]){
    const plate=new T.ExtrudeGeometry(shape,{depth:h,bevelThickness:.035,bevelSize:.052,bevelSegments:2,curveSegments:12});
    part(plate.rotateX(Math.PI/2).scale(w,1,w).translate(0,y+h,0),color)
  }
  const rim=shape.getPoints(10);
  rim.splice(11,0,...Array.from({length:9},(_,i)=>V(3.35,-2.2+1.1*i,0)));
  const back=rim.findIndex(p=>p.x===-3.35&&p.y===7.55);
  if(back>=0)rim.splice(back+1,0,...Array.from({length:9},(_,i)=>V(-3.35,6.55-i*1.08,0)));
  for(let i=1;i<rim.length;i++){
    const a=rim[i-1],b=rim[i];
    for(const h of [2.06,2.52])line([a.x,h,a.y],[b.x,h,b.y],.026,cream);
    if(i%2||Math.abs(b.x)>3.3)line([b.x,1.7,b.y],[b.x,2.52,b.y],.026,cream)
  }
  box(0,2.76,.38,5.45,2.04,14,cream);box(0,3.76,.35,6.23,.15,15.02,teal);
  box(0,3.86,.35,6.27,.1,15.06,cream);box(0,3.96,.35,6.03,.105,14.77,0x48606a);
  box(0,4.87,-3.46,4.48,1.88,4.4,cream);box(0,5.88,-3.46,4.96,.18,4.96,teal);
  box(0,5.99,-3.46,4.98,.055,5,cream);
  for(let i=-2;i<=2;i++){
    box(i*.81,5.13,-5.69,.68,.81,.04,0x92d5df,.68);
    box(i*.93,2.9,-6.65,.79,.99,.06,amber,1.36);
    box(i*.93,2.9,7.4,.79,.99,.06,amber,1.15)
  }
  for(const s of [-1,1]){
    for(let i=-6;i<=6;i++){
      const z=i+.36;
      box(2.74*s,2.98,z,.07,1.04,.84,navy);
      box(2.79*s,2.98,z,.05,.89,.73,i%5?amber:0xff7632,i%4?2.15:.53);
      box(2.839*s,3.09,z,.04,.066,.83,teal);
      if(i%3===0){ring(3.52*s,1.14,z,.38,.13,0x0a171d);line([3.45*s,1.9,z],[3.52*s,1.45,z],.035,cream)}
    }
    for(let i=0;i<4;i++)box(2.25*s,5.12,-5+i,.044,.83,.81,0x73bfd6,.84);
    for(const z of [-3.15,3.87]){ring(2.92*s,4.65,z,.369,.107,0xff5322);for(const dy of [-.37,.37])box(2.92*s,4.65+dy,z,.225,.23,.14,cream)}
    line([2.88*s,4.83,-6.6],[2.88*s,4.83,7.49],.042,cream);
    for(let z=-6;z<=7;z++)line([2.88*s,3.97,z],[2.88*s,4.82,z],.028,cream);
    for(let j=0;j<7;j++){
      const x=s*1.87,z=.95+j*.81;
      box(x,4.29,z,1.18,.13,.39,wood);
      box(x,4.55,z+.22,1.18,.43,.09,wood);
      box(x,4.15,z,.61,.31,.26,navy)
    }
    box(s*2.4,6.13,-4.7,.21,.28,.26,s>0?0x64ffac:0xff4134,3)
  }
  for(const [y1,y2,r,c] of [[4,4.68,.77,navy],[4.68,6.15,.58,rust],[6.15,6.54,.63,navy],[5.41,5.6,.6,cream]])line([0,y1,1],[0,y2,1],r,c);
  line([0,6,-3],[0,8.9,-3],.086,cream);line([-1.69,7.3,-3],[1.69,7.3,-3],.065,cream);
  line([0,8.88,-3],[0,9.16,-3],.12,0xff3521,6);
  for(const s of [-1,1]){
    const point=u=>[s*2.8*u,8.6-5.7*u+2.41*u*u,-3+10*u];
    for(let j=1;j<=14;j++){
      const [x,y,z]=point(j/14);
      line(point((j-1)/14),[x,y,z],.018,navy);
      line([x,y-.11,z],[x,y,z],.074,amber,4.2)
    }
    line([0,8.81,-3],[s*2.2,6.01,-5.62],.018,navy);
    line([0,8.81,-3],[s*2.7,4.07,7.25],.018,navy)
  }
  const g=new T.Group();g.name='渡轮近景';ferry.add(g);
  for(const [arr,mat] of [[skin,new T.MeshStandardMaterial({vertexColors:true,roughness:.66,side:T.DoubleSide})],[lamps,new T.MeshBasicMaterial({vertexColors:true})]]){
    const m=new T.Mesh(mergeGeometries(arr),mat);m.name=arr===skin?'客舱与前甲板':'航灯与舷窗';g.add(m)
  }
  // Wake ribbons stay on the world waterline despite the pitch of the parent.
  const ribbon=new T.Group();ribbon.name='航迹泡沫';g.add(ribbon);
  let n=642;function r(){n=n*16807%2147483647;return n/2147483647}
  const foam=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({transparent:true,color:0x8ad4e7,opacity:.27,blending:T.AdditiveBlending,depthWrite:false}),440);
  const m=new T.Object3D();m.rotation.x=-Math.PI/2;
  for(let i=0;i<440;i++){
    const u=r(),s=i%2?1:-1;m.rotation.z=s*(-.32+r()*.3);
    m.scale.set(.037+r()*.21,.05+r()*.68,1);m.position.set(s*(3.32+u*(2.9+3.5*r())),.046,-2+u*23);
    m.updateMatrix();foam.setMatrixAt(i,m.matrix);foam.setColorAt(i,new T.Color().setScalar(1-u*.8))
  }
  foam.renderOrder=5;ribbon.add(foam);
  const low=ferry.children.filter(o=>o!==g);
  return (p,t)=>{
    const d=Math.hypot(p.x-ferry.position.x,p.z-ferry.position.z,p.y-3);
    const near=d<54&&p.x>18;g.visible=near;
    low.forEach(o=>o.visible=!near);
    ribbon.rotation.z=-ferry.rotation.z;ribbon.position.y=-ferry.position.y;
    foam.position.z=t*.91%1;foam.material.opacity=.29+.06*Math.sin(t*3)
  }
}
