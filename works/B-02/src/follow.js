import {CatmullRomCurve3,Vector3,Mesh,MeshBasicMaterial,SphereGeometry} from 'three';
// A teaching tracer passes down the exposed cut, never contributes to the hydraulic volume.
export function follow(engine,host){
 const curve=points=>new CatmullRomCurve3(points.map(p=>new Vector3(...p)));
 const eye=curve([[2.16,1.29,7.15],[1.82,1.68,8.09],[.4,1.52,9.45],[-.47,.69,9.07],[-.69,-.28,8.84],[-.52,-.93,9.21]]);
 const aim=curve([[1.42,.01,1.63],[.73,0,3.26],[-.12,.1,5.33],[-.53,-.15,6.1],[-.65,-.68,6.1],[-.65,-1.05,6.1]]);
 const marker=new Mesh(new SphereGeometry(.023,16,12),new MeshBasicMaterial({color:0xc5fbff,toneMapped:false}));
 marker.name='InfiltrationTracer';marker.visible=false;host.add(marker);
 const {view,canvas}=engine.scene;
 let start=null;
 function stop(){start=null;marker.visible=false}
 for(const event of ['pointerdown','wheel'])canvas.addEventListener(event,stop,{signal:engine.controller.signal});
 return {stop,begin(){start=engine.tape.s.tick},get start(){return start},restore:v=>{start=v??null},
  update(s,running){
   if(start===null)return;
   if(s.tick<start||engine.state.mode!=='scene'){stop();return}
   const u=Math.min(1,(s.tick-start)/1440),t=u*u*(3-2*u);
   const y=-1.31+s.bedHeadMm*.001,at=aim.getPoint(t);
   at.y+=(y+1.05)*Math.max(0,(t-.79)/.21);
   const q=Math.min(1,Math.max(0,(t-.535)/.425));
   marker.visible=t>.448&&t<.96&&running;
   marker.position.set(-.65,t<.535?(.535-t)*5.8:y*q,6.152);
   marker.scale.set(1,t<.535?2.5:1.35,1);
   const cam=eye.getPoint(t).sub(at).multiplyScalar(Math.max(1,1.15/view.camera.aspect)).add(at);
   view.restore({pos:cam.toArray(),target:at.toArray(),ortho:false,zoom:1});
   if(u===1)stop()
  }}
}
