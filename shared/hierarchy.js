import {$,element,icon,button} from './ui.js';
export const label=o=>o.userData.label||o.name||o.type;
export function visible(o){while(o){if(!o.visible)return false;o=o.parent}return true}
export function hierarchy(roots,select,hide){
  const flat=[],open=new Set([roots[0]]);
  for(const root of roots)root.traverse(o=>flat.push(o));
  $('nodeCount').textContent=flat.length;
  let selected=null;
  function show(){
    const term=$('search').value.trim().toLowerCase(),target=$('tree');target.replaceChildren();
    function row(o,depth){
      const match=!term||(label(o)+o.name).toLowerCase().includes(term);
      if(match){
        const el=element('div',null,'node'+(selected===o?' active':'')+(visible(o)?'':' dim'));
        el.dataset.node=o.name;el.style.paddingLeft=5+depth*15+'px';
        const arrow=button(o.children.length?open.has(o)?'▾':'▸':'',()=>{open.has(o)?open.delete(o):open.add(o);show()},'展开 '+label(o));
        arrow.className='arrow';arrow.disabled=!o.children.length;
        const name=button(label(o),()=>select(o));name.className='name';icon(name,o.isLight?'sun':o.isMesh?'cube':'layers');
        const eye=button('',()=>{hide(o);show()},(o.visible?'隐藏':'显示')+label(o));icon(eye,o.visible?'eye':'off');eye.className='eye';
        el.append(arrow,name,eye);target.append(el)
      }
      if(term||open.has(o))o.children.forEach(c=>row(c,depth+1))
    }
    roots.forEach(o=>row(o,0));if(!target.children.length)target.append(element('p','没有匹配的节点','help'))
  }
  $('search').oninput=show;show();
  return {show,flat,set(o){selected=o;for(let p=o?.parent;p;p=p.parent)open.add(p);show()}}
}
