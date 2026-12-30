import {EngineShell} from '../../../shared/engine-shell.js';
import {BRAND_NAME} from '../../../portal/brand.js';
import {program} from './timeline.js';
import {build,installScene} from './scene.js';
import {lesson} from './lesson.js';

const kind=new URLSearchParams(location.search).get('backend')||'auto';
const response=await fetch('./KNOBS.json');
if(!response.ok)throw Error('无法载入本章参数表');
const defs=window.KNOBS=await response.json();
const template=document.body.cloneNode(true);
document.title='百窗复廊 · 建筑构件实例化与跨工具审校工坊 · '+BRAND_NAME;

async function boot(){
  window.__READY__=false;
  const shell=new EngineShell();
  await shell.mount({build,defs,kind,program});
  shell.suspend(true);shell.ready=false;
  const loading=document.getElementById('loading');
  loading.hidden=false;loading.textContent='正在装配砖雕、瓦阵与竹影…';
  try{
    const q=new URLSearchParams(location.search).get('quality');
    if(['low','medium','high'].includes(q)){shell.state.quality=q;document.getElementById('quality').value=q}
    await installScene(shell);
    lesson(shell,defs);
    shell.render();loading.hidden=true
  }catch(err){await shell.dispose();throw err}
  const release=shell.dispose.bind(shell);
  shell.dispose=async()=>{
    if(!shell.ready)return;
    window.__READY__=false;
    const renderer=shell.scene.device.renderer;
    await release();
    if(renderer.isWebGLRenderer)renderer.forceContextLoss()
  };
  window.shell=shell;shell.ready=true;window.__READY__=true;if(!new URLSearchParams(location.search).has('manual'))shell.suspend(false);
  return shell
}
window.remount=async()=>{
  await window.shell.dispose();
  document.body.replaceWith(template.cloneNode(true));
  return boot()
};
window.addEventListener('pagehide',e=>{if(!e.persisted)window.shell?.dispose()});
await boot()
