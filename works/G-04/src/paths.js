import * as T from 'three';
import {windows} from './shops.js';
// Positions in the overlay come directly from the trajectory buffers.
export function paths(scene){
  const layer=new T.Group();scene.add(layer);
  const ink=(color,opacity=1)=>new T.LineBasicMaterial({color,depthTest:false,depthWrite:false,transparent:true,opacity,fog:false});
  const guides=[];let key='';
  function line(points,mat,segments=false){
    const geo=new T.BufferGeometry().setFromPoints(points.map(p=>new T.Vector3(...p)));
    const o=segments?new T.LineSegments(geo,mat):new T.Line(geo,mat);
    o.renderOrder=1000;o.frustumCulled=false;layer.add(o);return o
  }
  const vec=line(Array.from({length:44},()=>[0,0,0]),ink(0xffdb93),true);
  const boxes=windows.map(([x,y,z])=>{
    const obj=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(10.9,9.7,12)),ink(0x83e4fc,.48));
    obj.position.set(Math.sign(x)*11.5,4.85,z);obj.renderOrder=997;layer.add(obj);return obj
  });
  return (show,runs,air,dim)=>{
    layer.visible=show;if(!show)return;
    boxes.forEach((b,i)=>b.material.color.setHex(dim[i]>.5?0x7292bc:0xf5be6b));
    const id=runs.map(r=>r&&[...r.closed,r.flight.deviation,r.ride.distance,...r.flight.path[320]].join()).join('/');
    if(id!==key){
      key=id;for(const l of guides){layer.remove(l);l.geometry.dispose();l.material.dispose()}guides.length=0;
      runs.forEach((r,i)=>{
        if(!r)return;
        const color=i?0xffaa5a:0x76fff2;
        guides.push(line(r.flight.path,ink(color)),line(r.ride.path.map(([x,z])=>[x,.56+i*.18,z]),ink(color)));
      });
    }
    vec.visible=!!air.flight;
    if(vec.visible){
      const a=vec.geometry.attributes.position;
      air.flight.sample(air.air).birds.forEach(([x,y,z,u,v,w],i)=>{
        a.setXYZ(2*i,x,y,z);a.setXYZ(2*i+1,x+u*.52,y+v*.52,z+w*.52)
      });
      a.needsUpdate=true
    }
  }
}
export function chart(canvas,runs,frames){
  const g=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  g.font='12px sans-serif';g.fillStyle='#b9daea';g.fillText(runs[0]?'两次群心横向位置 x(m)　·　0 → 30 s':'帧间隔（毫秒）　·　选择三扇窗后查看横向航迹',7,13);
  g.strokeStyle='#495559';g.beginPath();g.moveTo(0,h/2);g.lineTo(w,h/2);g.stroke();
  (runs[0]?runs.map(r=>r?.flight.path.map(p=>p[0])):[frames]).forEach((arr,i)=>{
    if(!arr)return;
    g.strokeStyle=i?'#ffb877':'#75e6d7';g.lineWidth=1.7;g.beginPath();
    arr.forEach((x,n)=>g.lineTo(w*n/Math.max(1,arr.length-1),runs[0]?h/2-x*h/16:h-(h-17)*x/Math.max(...arr,32)));
    g.stroke()
  })
}
