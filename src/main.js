import {EngineShell} from '../shared/engine-shell.js';
import {calibration} from './calibration.js';
import {Timeline} from '../shared/timeline.js';
import {preset,validate} from '../shared/preset.js';

const program={
  id:'Pack-00',Timeline,preset,validate,resetKey:'angle',
  release:v=>'释放 '+v.angle+'°',
  recipes:{baseline:{},quiet:{angle:2},clean:{damping:0},cut:{cx:.065,cy:.236,radius:.145}}
};
const options=new URLSearchParams(location.search);
const response=await fetch('./KNOBS.json');
if(!response.ok)throw Error('未找到 KNOBS.json');
const defs=window.KNOBS=await response.json();
const config={program,defs,kind:options.get('backend')||'auto',build:()=>calibration({procedural:options.get('asset')==='procedural'})};
const frame=document.body.cloneNode(true);
async function boot(){
  const shell=window.shell=new EngineShell();
  await shell.mount(config)
}
window.remount=async()=>{await window.shell.dispose();document.body.replaceWith(frame.cloneNode(true));await boot()};
window.addEventListener('pagehide',e=>{if(!e.persisted)window.shell.dispose()});
await boot();
