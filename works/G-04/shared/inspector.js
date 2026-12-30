import {$,button,element} from './ui.js';
import {label} from './hierarchy.js';
export function inspector(defs,callbacks){
  const fields={};
  function range(host,key,d,update){
    const row=element('label',null,'param'),slider=document.createElement('input'),number=document.createElement('input');
    const unit=element('span',d.unit),v=element('div',null,'val');
    slider.type='range';number.type='number';number.style.paddingRight=(d.unit.length*6+8)+'px';
    for(const [el,tag] of [[slider,'滑块'],[number,'数值']]){
      el.min=d.min;el.max=d.max;el.step=d.step;el.setAttribute('aria-label',d.label+tag);
    }
    slider.id='knob-'+key;number.id='value-'+key;
    let current;
    function set(n){current=n;slider.value=n;number.value=n;slider.style.setProperty('--p',100*(n-d.min)/(d.max-d.min)+'%')}
    slider.oninput=()=>{set(+slider.value);update(current)};
    number.onchange=()=>{if(number.value===''||!number.validity.valid){set(current);callbacks.invalid(d.label);return}set(+number.value);update(current)};
    v.append(number,unit);row.append(element('span',d.label),slider,v);host.append(row);
    return {set,row}
  }
  for(const [key,d] of Object.entries(defs))fields[key]=range($(['cx','cy','cz','radius','azimuth','elevation','burn','noise'].includes(key)?'cutKnobs':'primary'),key,d,v=>callbacks.knob(key,v));
  let refresh=()=>{};
  function select(o,material){
    const p=$('selection');p.hidden=!o;p.replaceChildren();refresh=()=>{};
    if(!o)return;
    const title=element('div',label(o),'nodeTitle');title.append(button('×',callbacks.clear,'取消选中'));p.append(title);
    const bindings=[];
    for(const [name,k,f] of [['位移','position',1],['旋转','rotation',180/Math.PI],['缩放','scale',1]]){
      const row=element('div',name,'vec');
      for(const dim of 'xyz'){
        const el=document.createElement('input');el.type='number';el.step=k==='rotation'?1:.001;
        el.setAttribute('aria-label',name+dim.toUpperCase());el.title=dim.toUpperCase()+' '+(k==='position'?'m':k==='rotation'?'°':'');
        el.onchange=()=>{
          const v=el.valueAsNumber/f;
          if(!Number.isFinite(v)||Math.abs(v)>100||k==='scale'&&v<=0){callbacks.invalid(name);el.value=o[k][dim]*f;return}
          o[k][dim]=v;callbacks.change(o)
        };
        bindings.push(()=>{if(document.activeElement!==el)el.value=+((o[k][dim]*f).toFixed(4))});row.append(el)
      }
      p.append(row)
    }
    if(material?.isMeshStandardMaterial){
      const c=element('input');c.type='color';c.value='#'+material.color.getHexString();c.oninput=()=>material.color.set(c.value);
      const h=element('div','基础色','nodeTitle');h.append(c);p.append(h);
      for(const [k,n] of [['roughness','粗糙度'],['metalness','金属度'],['clearcoat','清漆'],['clearcoatRoughness','清漆粗糙度']]){
        if(!(k in material))continue;
        const linked=o===callbacks.roughnessTarget&&k==='roughness';
        const f=range(p,'mat-'+k,{label:n,min:linked?defs.roughness.min:0,max:linked?defs.roughness.max:1,step:.01,unit:''},val=>{
          if(linked)callbacks.knob(k,val);else{material[k]=val;material.needsUpdate=true}
        });
        bindings.push(()=>f.set(Number(material[k].toFixed(3))))
      }
    }else if(o.isLight){
      const f=range(p,'intensity',{label:'光强',min:0,max:8,step:.01,unit:''},v=>o.intensity=v);f.set(o.intensity)
    }
    p.append(button('恢复变换',()=>callbacks.undo(o)));refresh=()=>bindings.forEach(f=>f());refresh()
  }
  return {select,refresh:()=>refresh(),sync(k,plane){
    for(const [name,f] of Object.entries(fields))f.set(k[name]);
    fields.radius.row.hidden=plane;fields.azimuth.row.hidden=fields.elevation.row.hidden=!plane;
    refresh()
  }}
}
