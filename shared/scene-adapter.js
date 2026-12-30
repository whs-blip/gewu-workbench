import * as T from 'three';
import {createChannels} from './channels.js';
import {makeRenderer,studio} from './renderer.js';
import {transform} from './transform.js';
import {visible} from './hierarchy.js';
import {Soundscape} from './audio-engine.js';

function release(scene){
  const resources=new Set();
  scene.traverse(o=>{
    if(o.geometry)resources.add(o.geometry);
    for(const m of [o.material].flat())if(m){
      resources.add(m);for(const v of Object.values(m))if(v?.isTexture)resources.add(v)
    }
  });
  for(const r of resources){r.dispose();if(r.isTexture)r.image?.close?.()}
  scene.clear()
}
export async function mount({host,kind,build,log,signal,onChange,onPick}){
  const scene=new T.Scene(),audio=new Soundscape(),device=await makeRenderer(kind,log);
  const {renderer,nodes,label}=device,canvas=renderer.domElement;
  let model;
  try{model=await build()}catch(e){renderer.dispose();throw e}
  const {root,overlay}=model;scene.add(root);if(overlay)scene.add(overlay);
  if(signal.aborted){release(scene);renderer.dispose();throw new DOMException('已取消','AbortError')}
  host.replaceChildren(canvas);
  const space=studio(scene),channels=createChannels(root,nodes),center=new T.Group();
  center.name='ScanCenter';scene.add(center);
  const view=transform(scene,canvas,{change:onChange,pick:ray=>onPick(ray.intersectObject(root,true).find(x=>visible(x.object))?.object??null)},signal);
  const roots=[root,space.lights];
  const nodesByName=new Map();for(const o of roots)o.traverse(n=>nodesByName.set(n.name,n));
  function transforms(){
    const cache={};for(const [id,o] of nodesByName){
      const m=channels.original(o);
      cache[id]={p:o.position.toArray(),q:o.quaternion.toArray(),s:o.scale.toArray(),v:o.visible};
      if(m?.isMeshStandardMaterial)cache[id].m={color:m.color.toArray(),roughness:m.roughness,metalness:m.metalness,clearcoat:m.clearcoat,clearcoatRoughness:m.clearcoatRoughness};
      if(o.isLight)cache[id].intensity=o.intensity
    }
    return cache
  }
  function apply(t){
    for(const [id,n] of Object.entries(t)){
      const o=nodesByName.get(id);o.position.fromArray(n.p);o.quaternion.fromArray(n.q);o.scale.fromArray(n.s);o.visible=n.v;
      if(n.m){const m=channels.original(o);m.color.fromArray(n.m.color);for(const k of ['roughness','metalness','clearcoat','clearcoatRoughness'])if(n.m[k]!=null)m[k]=n.m[k];m.needsUpdate=true}
      if(o.isLight)o.intensity=n.intensity
    }
  }
  let lastListen=0,dead=false;
  const base=transforms();
  function syncViewport(state){
    const w=host.clientWidth||1,h=host.clientHeight||1;
    device.resize(w,h,state.quality,state.capture);view.resize(w/h,state.mode==='game');
    return [canvas.width,canvas.height]
  }
  function prepareFrame(state,k,s,now){
    model.pose(s,state.xray,k);
    const az=k.azimuth*Math.PI/180,el=k.elevation*Math.PI/180;
    const pos=[k.cx,k.cy,k.cz];center.position.fromArray(pos);
    if(model.roughnessTarget)channels.original(model.roughnessTarget).roughness=k.roughness;
    channels.update({channel:state.channel,dissolve:state.mode==='dissolve',center:pos,radius:k.radius,plane:state.plane,
      normal:[Math.cos(az)*Math.cos(el),Math.sin(el),Math.sin(az)*Math.cos(el)],noise:k.noise*.001,burn:k.burn*.001,time:s.tick/120});
    space.update(state.light,state.fog);
    if(now-lastListen>=50){audio.listen(view.camera);lastListen=now}
  }
  return {scene,model,audio,device,roots,center,channels,canvas,view,label,base,transforms,apply,syncViewport,
    render(state,k,s,now){
      syncViewport(state);view.update(now);prepareFrame(state,k,s,now);
      return device.draw(scene,view.camera)
    },
    renderStill(state,k,s,width,height,drawBackdrop){
      const w=host.clientWidth||1,h=host.clientHeight||1;
      const out=document.createElement('canvas');out.width=width;out.height=height;
      const ctx=out.getContext('2d');
      try{
        device.resize(width,height,'high',true);view.resize(width/height,state.mode==='game');view.update(performance.now());
        prepareFrame(state,k,s,performance.now());device.draw(scene,view.camera);
        drawBackdrop?.(ctx,width,height);ctx.drawImage(canvas,0,0,width,height);
        return out
      }finally{
        device.resize(w,h,state.quality,state.capture);view.resize(w/h,state.mode==='game');device.draw(scene,view.camera)
      }
    },
    async dispose(){
      if(dead)return;dead=true;model.dispose?.();view.dispose();channels.dispose();space.dispose();release(scene);renderer.dispose();canvas.remove();await audio.dispose()
    }
  }
}
