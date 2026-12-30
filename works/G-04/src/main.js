import * as T from 'three';
import {EngineShell} from '../shared/engine-shell.js';
import {city} from './city.js';
import {buildStreet,preloadStreet} from './street.js';
import {buildBike} from './bike.js';
import {buildFlock} from './flock.js';
import {Sound} from './sound.js';
import {Story,phase} from './game.js';
import {shoot} from './director.js';
import {film} from './film.js';
import {chart,paths} from './paths.js';
import {movie} from './movie.js';

async function build(scene,device,params){
  const story=new Story(),audio=new Sound(),cam=new T.PerspectiveCamera(60,1,.046,640);
  const scan=new T.Group();scan.name='江口 · 建筑与群鸟';scene.add(scan,cam);
  const [town,flock]=await Promise.all([city(scene),buildFlock(scan,{procedural:params.get('asset')==='procedural'}),preloadStreet()]);
  const street=buildStreet(scan),bike=buildBike(cam),rays=paths(scene);
  const draw=film(device,scene,town.ground,town.wet,town.noise);
  const roots=[scan,town.env,town.lights,bike.group];bike.group.userData.label='骑行 · 车把';
  const paint=(time,story,pair,k,camera,state)=>{
    const frame=shoot(cam,story,pair,state.title,time,state.shot);
    const dim=Array.from({length:6},(_,i)=>story.amount(i));
    street.update(time,dim,k.wind);
    bike.group.visible=frame.cycle&&state.mode==='game';bike.update(time,frame.speed,frame.steer);
    flock.group.visible=!!frame.flight;
    if(frame.flight)flock.update(frame.air,frame.flight);
    town.update(time,dim,k,camera,bike.group.visible,state.light,state.fog);
    rays(state.xray,pair,frame,dim);
    return {speed:frame.speed,stat:draw(camera,time,k,state.quality,state.channel==='pbr'&&state.fog)}
  };
  return {story,cam,chart,phase,scan,roots,paint,audio,source:flock.source,skip:town.wet,movie:actions=>movie(story,actions)}
}
window.shell=new EngineShell();
await window.shell.mount(build);
