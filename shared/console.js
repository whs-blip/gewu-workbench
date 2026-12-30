import {$,all,element,press} from './ui.js';
export function logger(signal){
  let level='all';const box=$('messages');
  const filter=l=>{level=l;all('[data-level]').forEach(b=>press(b,b.dataset.level===l));for(const n of box.children)n.hidden=l!=='all'&&l!==n.className};
  all('[data-level]').forEach(b=>b.onclick=()=>filter(b.dataset.level));filter('all');
  $('clear').onclick=()=>box.replaceChildren();
  function log(l,str){
    const t=new Date().toLocaleTimeString('zh-CN',{hour12:false}),entry=element('div',t+'  '+l.toUpperCase()+'  '+(str?.stack||str),l);
    entry.hidden=level!=='all'&&l!==level;box.prepend(entry);
    if(box.children.length>200)box.lastChild.remove()
  }
  window.addEventListener('error',e=>log('error',e.error||e.message),{signal});
  window.addEventListener('unhandledrejection',e=>log('error',e.reason),{signal});
  return log
}
