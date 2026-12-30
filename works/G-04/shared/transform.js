import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {TransformControls} from 'three/addons/controls/TransformControls.js';
import {$,all,press} from './ui.js';
import {visible} from './hierarchy.js';
const V=(...p)=>new T.Vector3(...p);
export function transform(scene,canvas,callbacks,signal){
  const a=new T.PerspectiveCamera(52,1,.04,650),b=new T.OrthographicCamera(-1,1,1,-1,.04,650);
  let camera=a,aspect=1,motion,picked,pressPoint,drag=false;
  const axis=$('orientation').querySelector('svg'),orbit=new OrbitControls(a,canvas);
  orbit.minDistance=.05;orbit.maxDistance=240;orbit.minZoom=.1;orbit.maxZoom=12;orbit.enableDamping=false;
  const tc=new TransformControls(camera,canvas);tc.setSize(.72);
  scene.add(tc.getHelper());
  tc.addEventListener('dragging-changed',e=>{drag=e.value;orbit.enabled=!drag;if(drag)pressPoint=null});
  tc.addEventListener('objectChange',()=>callbacks.change(tc.object));
  orbit.addEventListener('start',()=>motion=null);
  const target=orbit.target;
  function setCamera(c){
    if(camera!==c){c.position.copy(camera.position);c.quaternion.copy(camera.quaternion);camera=c;tc.camera=c;orbit.object=c}
    $('projection').textContent=c===a?'Persp':'Ortho';updateProjection()
  }
  function updateProjection(){
    a.aspect=aspect;a.updateProjectionMatrix();
    const top=a.position.distanceTo(target)*Math.tan(Math.PI*26/180);
    Object.assign(b,{left:-top*aspect,right:top*aspect,top,bottom:-top});b.updateProjectionMatrix()
  }
  function reset(){
    motion=null;target.set(2,3,0);setCamera(a);b.zoom=1;
    const d=11/Math.min(aspect,1);
    a.position.setFromSphericalCoords(d,80*Math.PI/180,-15*Math.PI/180).add(target);
    orbit.update();updateProjection()
  }
  function resize(ar,lock){
    const prev=Math.min(aspect,1);aspect=ar;
    if(lock&&prev!==Math.min(ar,1)){camera.position.sub(target).multiplyScalar(prev/Math.min(1,ar)).add(target)}
    updateProjection()
  }
  function toggle(){
    if(camera===a){b.zoom=1;setCamera(b)}
    else{
      const dir=b.position.clone().sub(target).multiplyScalar(1/b.zoom);
      setCamera(a);a.position.copy(target).add(dir);orbit.update()
    }
  }
  $('projection').onclick=toggle;
  function align(n){
    const d=camera.position.distanceTo(target);
    if(camera===a){b.zoom=1;setCamera(b)}
    let dir=V(...n);if(camera.position.clone().sub(target).normalize().dot(dir)>.9999)dir.negate();
    if(dir.y)dir.z=.00001;
    const dest=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(dir,V(),camera.up));
    motion={from:camera.quaternion.clone(),dest,d,start:performance.now()};
  }
  function focus(){
    if(!picked)return reset();
    let box=new T.Box3().setFromObject(picked),center=V(),s=V();
    if(box.isEmpty()){picked.getWorldPosition(center);s.setScalar(.1)}
    else{box.getCenter(center);box.getSize(s)}
    const dir=camera.position.clone().sub(target).normalize();
    setCamera(a);target.copy(center);a.position.copy(center).addScaledVector(dir,Math.max(.125,s.length()*1.85/Math.min(aspect,1)));orbit.update()
  }
  const axes=[[1,0,0],[0,1,0],[0,0,1]];
  axis.innerHTML=axes.map((v,i)=>'<g tabindex="0" role="button" aria-label="对齐 '+('XYZ'[i])+' 轴" fill="'+['#f47c83','#6ee0b2','#6fb3ff'][i]+'"><line stroke-width="1.6" stroke="'+['#eb6c74','#5bcfa0','#5ea1f5'][i]+'"/><circle r="8"/><text text-anchor="middle" dy="3.4" fill="#121920">'+('XYZ'[i])+'</text></g>').join('')+'<circle r="6" fill="#d8dfe4" role="button" tabindex="0" aria-label="切换投影"/>';
  [...axis.children].forEach((el,i)=>{
    const action=i===3?toggle:()=>align(axes[i]);el.onclick=action;el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();action()}}
  });
  const inv=new T.Quaternion(),vec=V(),old=new T.Quaternion(0,0,0,0);
  function update(now){
    if(motion){
      const t=matchMedia('(prefers-reduced-motion: reduce)').matches?1:Math.min(1,Math.max(0,(now-motion.start)/400));
      camera.quaternion.slerpQuaternions(motion.from,motion.dest,t*t*(3-2*t));
      camera.position.set(0,0,motion.d).applyQuaternion(camera.quaternion).add(target);
      if(t===1){motion=null;orbit.update()}
    }
    if(!old.equals(camera.quaternion)){
      old.copy(camera.quaternion);inv.copy(old).invert();
      axes.forEach((p,i)=>{
        vec.fromArray(p).applyQuaternion(inv).multiplyScalar(31);
        const [line,dot,text]=axis.children[i].children;
        for(const [name,value] of [['x',vec.x],['y',-vec.y]]){
          line.setAttribute(name+'2',value);dot.setAttribute('c'+name,value);text.setAttribute(name,value)
        }
      })
    }
  }
  function key(k){
    if(picked?.name==='ScanCenter'&&(k==='r'||k==='e'))return;
    if(k==='f'){focus();return}
    if(k==='q')tc.detach();else if(picked&&visible(picked)){
      tc.setMode(({w:'translate',e:'rotate',r:'scale'})[k]);tc.attach(picked)
    }else return;
    all('[data-key]').forEach(b=>press(b,b.dataset.key===k))
  }
  all('[data-key]').forEach(b=>b.onclick=()=>key(b.dataset.key));
  const cursor=e=>{const r=canvas.getBoundingClientRect();return new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2)};
  canvas.addEventListener('pointerdown',e=>{
    $('viewport').focus({preventScroll:true});if(!drag)pressPoint=[e.clientX,e.clientY]
  },{signal});
  canvas.addEventListener('pointerup',e=>{
    if(!pressPoint||drag||Math.hypot(pressPoint[0]-e.clientX,pressPoint[1]-e.clientY)>4)return;
    pressPoint=null;
    if(!orbit.enabled)return;const ray=new T.Raycaster();ray.setFromCamera(cursor(e),camera);callbacks.pick(ray)
  },{signal});
  function snapshot(){return {ortho:camera===b,pos:camera.position.toArray(),target:target.toArray(),zoom:b.zoom}}
  function restore(v){motion=null;setCamera(a);target.fromArray(v.target);a.position.fromArray(v.pos);orbit.update();b.zoom=v.zoom;if(v.ortho)setCamera(b)}
  reset();key('q');
  return {enable(v){orbit.enabled=v;tc.enabled=v;if(!v)tc.detach()},get camera(){return camera},update,resize,key,reset,snapshot,restore,
    attach(o){picked=o;key(o?'w':'q')},
    dispose(){tc.detach();scene.remove(tc.getHelper());tc.dispose();orbit.dispose()}}
}
