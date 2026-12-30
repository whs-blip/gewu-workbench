import * as T from './three.js';

import {nightWalk} from './district.js';
import {routes} from './route.js';
const $=id=>document.getElementById(id);
const {clamp,damp}=T.MathUtils;
const phases=['冰蓝星环','琥珀风暴','紫霞星云'];
const albums=['雨落蓝调','午夜渡船','天台微风'];
const loc=['','七号停机坪','琥珀酒廊','星潮天文馆'];

export function walker(port,city,cam,craft,audio,notify,market,guard=null){
  const district=nightWalk(market,audio,notify,()=>cancelWalk('district'),guard),route=routes(market.free);
  let path=null,goal;
  function setPath(points){
    path=points;
    $('follow').textContent=path?'停止步行':'自动步行';
    $('follow').setAttribute('aria-pressed',!!path);
  }
  function cancelWalk(reason='walk-cancel'){
    if(path){
      setPath(null);
      if(reason&&reason!=='arrived'&&reason!=='blocked')guard?.takeOver?.(reason,performance.now());
    }
  }
  function follow(){
    if(path)return cancelWalk('walk-toggle');
    if(!street||district.talking)return;
    goal=district.destination();
    const points=route({x:feet.x+160,z:feet.z},goal);
    if(!points.length)return notify('请先回到开阔处');
    turn=glance=0;
    guard?.startWatch?.();
    setPath(points);
    notify('步行前往'+goal.name);
  }
  function autoStep(dt){
    const next=path[0],dx=next.x-(feet.x+160),dz=next.z-feet.z;
    const d=Math.hypot(dx,dz),arrived=d<.001&&path.length===1;
    if(d<.001&&!arrived){path.shift();return}
    const a=(arrived?goal.yaw:Math.atan2(dx,-dz))-heading;
    const angle=Math.atan2(Math.sin(a),Math.cos(a));
    heading+=clamp(angle,-dt*3.5,dt*3.5);
    tilt=damp(tilt,arrived&&goal.device?-.16:0,6,dt);
    if(arrived){
      if(Math.abs(angle)<.025){cancelWalk('arrived');guard?.setMode?.('play','arrived');notify('已到达'+goal.name)}
      return;
    }
    const speed=Math.min(d,dt*district.run*Math.max(0,Math.cos(angle)));
    const x=feet.x+dx*speed/d,z=feet.z+dz*speed/d;
    if(!free(x,z)){cancelWalk('blocked');guard?.setMode?.('play','blocked');notify('前方有障碍，请重新导航');return}
    feet.x=x;feet.z=z;
  }
  let street=false;
  const feet=new T.Vector3(),car=new T.Vector3();
  let roof,area=0,heading=0,tilt=0,phase=0,record=0,pace=0,steps=0,turn=0;
  const padY=70;
  let glance=0,zoom=0,orbit=0,lift=0;
  function roofAt(p){
    return city.blocks.find(b=>b.openRoof&&b.d>19.8&&b.w>=15.5&&Math.abs(b.x)<620&&Math.abs(b.z)<620&&
      p.y>b.h+4.4&&Math.abs(p.x-b.x)<b.w&&Math.abs(p.z-b.z)<b.d);
  }
  function enter(site){
    cancelWalk();
    street=site===market;
    roof=street?null:site;
    if(street){
      document.body.classList.add('market');
      car.set(-160,2.16,41);feet.set(-160,1.2,33.35);heading=0;
    }else if(site){
      car.set(site.x,site.h+1.06,site.z+site.d-3.47);
      feet.set(site.x+4.44,site.h+.15,car.z);
      heading=2.76;
    }else{
      car.set(0,padY+.91,120);
      feet.set(2.95,padY,120);heading=Math.PI/2;
    }
    craft.group.visible=true;craft.group.position.copy(car);
    craft.group.rotation.set(0,roof?-Math.PI/2:0,0);
    glance=pace=steps=turn=0;tilt=street?.04:0;
    document.body.classList.add('onfoot');
    $('place').textContent=roof?'楼顶观景台':loc[1];
    area=1;audio.chime();
  }
  function exit(){
    cancelWalk();
    if(district.talking)district.leave();
    street=false;document.body.classList.remove('market');
    document.body.classList.remove('onfoot');area=0;turn=0;
  }
  function free(x,z){
    if(street)return market.free(x+160,z);
    if(roof){
      const a=Math.abs(x-roof.x),b=Math.abs(z-roof.z);
      if(a>roof.w-.75||b>roof.d-.75||a+b>roof.w+roof.d-7.55)return false;
      if(a<roof.w*.69+1.03&&b<roof.d*.69+1.03)return false;
      return Math.abs(x-car.x)>3.34||Math.abs(z-car.z)>2.14;
    }
    const a=Math.abs(x),b=Math.abs(z-120);
    if(a>37.35||b>(a<16.57?7.94:10.44))return false;
    if(Math.abs(a-16)<.72&&b>1.76)return false;
    if(a<2.12&&b<3.29)return false;
    if(a>26.52&&x<0&&Math.hypot(a-26.52,b)>10.61)return false;
    return !port.stops.some(o=>Math.abs(x-o.x)<o.w+.32&&Math.abs(z-120-o.z)<o.d+.32);
  }
  function look(dx,dy){
    if(dx||dy)cancelWalk('look-drag');
    glance=0;turn=0;heading+=dx*.005;tilt=clamp(tilt-dy*.004,-1.35,1.35);
  }
  function reverse(){cancelWalk('reverse');turn=Math.PI;tilt=0}
  function update(t,dt,keys,jx,jy){
    const person=street&&district.talking;
    if(person)turn=jx=jy=0;
    const held=(...s)=>Number(!person&&s.some(k=>keys.has(k)));
    const f=clamp(held('KeyW','ArrowUp')-held('KeyS','ArrowDown')+jy,-1,1);
    const s=clamp(held('KeyD')-held('KeyA')+jx,-1,1);
    const v=(held('ShiftLeft','ShiftRight')?(street?district.run:6.15):3.52)/Math.max(1,Math.hypot(s,f));
    const step=turn*(1-Math.exp(-dt*10));turn-=step;
    heading+=step+dt*2.07*(held('ArrowRight','KeyE')-held('ArrowLeft','KeyQ'));
    const x0=feet.x,z0=feet.z;
    const x=x0+dt*v*(Math.cos(heading)*s+Math.sin(heading)*f);
    const z=z0+dt*v*(Math.sin(heading)*s-Math.cos(heading)*f);
    if(path&&(f||s||held('ArrowRight','KeyE','ArrowLeft','KeyQ')))cancelWalk('walk-keys');
    if(path)autoStep(dt);
    else{
      if(free(x,z0))feet.x=x;
      if(free(feet.x,z))feet.z=z;
    }
    const dist=Math.hypot(feet.x-x0,feet.z-z0);
    pace=damp(pace,dist/dt/6.15,8,dt);steps+=dist*3.75;
    cam.position.copy(feet);
    cam.position.y+=1.64+Math.sin(steps*2)*.023*pace+.005*Math.sin(t*2.4);
    glance=Math.max(0,glance-dt);
    const glanceDown=Math.min(1,(1.14-glance)*6,glance*2.25);
    cam.rotation.set(tilt+Math.min(0,-.54-tilt)*glanceDown,-heading,.011*Math.sin(steps)*pace,'YXZ');
    cam.fov=68+clamp(1.36-cam.aspect,0,.9)*17+3*pace;
    if(person&&!person.object){
      // Keep the player at the counter while the reverse shot uses its own lens.
      const detail=person.study;
      zoom=damp(zoom,detail?1:0,8,dt);
      orbit=damp(orbit,detail?.yaw||0,11,dt);
      lift=damp(lift,detail?.pitch||0,11,dt);
      const az=person.yaw+(person.style==="courier"?-.114:.147)+.038*Math.sin(t*.65)+orbit;
      const small=innerWidth<621;
      const normal=innerHeight<=520&&!small?.059:small?.15:Math.min(.174,115/innerHeight);
      const offset=normal*(1-zoom)+.019*zoom;
      cam.position.set(person.x-160+1.86*Math.sin(az),1.2+person.eyeLevel+lift+.007*Math.sin(t*.93),person.z+1.86*Math.cos(az));
      cam.lookAt(person.x-160,1.2+person.eyeLevel-offset,person.z);
      const framing=20.8+clamp(1.32-cam.aspect,0,.95)*11.5;
      if(innerHeight<=520&&innerWidth>620)cam.setViewOffset(innerWidth,innerHeight,innerWidth*.26*(1-zoom),0,innerWidth,innerHeight);
      else if(cam.view?.enabled)cam.clearViewOffset();
      cam.fov=framing*(1-zoom)+(12.8+clamp(1.0-cam.aspect,0,.75)*12)*zoom;
    }else{zoom=orbit=lift=0;if(cam.view?.enabled)cam.clearViewOffset()}
    cam.updateProjectionMatrix();cam.updateMatrixWorld();
    craft.update(t,0,0);craft.group.position.y=car.y+.025*Math.sin(t*1.72);
    if(street){
      district.update(feet.x+160,feet.z,heading,pace);return;
    }
    let zone=roof?1:feet.x>16?2:feet.x< -16?3:1;
    if(zone!==area){area=zone;$('place').textContent=loc[area]}
    const range=Math.round(Math.hypot(feet.x-car.x,feet.z-car.z));
    $('walkDistance').textContent='飞车 '+range+' m';
    $('actionLabel').textContent=area===2?'切换唱片':area===3?'切换星幕':range<=5?'上车起飞':'返回飞车';
    $('track').textContent=area===2?'正在播放 · '+albums[record]:area===3?'星幕 · '+phases[phase]:roof?'露天步道':'西 · 天文馆　东 · 酒廊';
    const dir= Math.atan2(car.x-feet.x,feet.z-car.z)-heading;
    $('carDir').style.transform='rotate('+dir+'rad)';
    audio.update(0,0,0,area,pace,record);
  }
  function interact(){
    cancelWalk();
    if(street)return district.interact(feet.x+160,feet.z,a=>{
      turn=Math.atan2(Math.sin(a-heading),Math.cos(a-heading));tilt=0;
    });
    if(area===2){record=(record+1)%albums.length;notify('正在播放《'+albums[record]+'》');return true}
    if(area===3){phase=(phase+1)%phases.length;notify(phases[phase]);audio.chime();return true}
    return false;
  }
  return {enter,exit,update,interact,reverse,look,roofAt,feet,car,follow,
    stopVoice:district.stopVoice,
    telemetry(){return {...district.telemetry(),autoWalking:!!path,street,area,pace:Number(pace.toFixed(2)),x:Number(feet.x.toFixed(1)),z:Number(feet.z.toFixed(1))}},
    glance(){cancelWalk('glance');glance=1.14},get pace(){return pace},
    get talking(){return district.talking},get street(){return street},
    get rain(){return street?(district.inside?0:.61):roof||area===1?.52:0},
    get roof(){return roof},get phase(){return phase},get active(){return area!==0}};
}
