export const defaults=defs=>Object.fromEntries(Object.entries(defs).map(([k,d])=>[k,d.default]));
export const units=defs=>Object.fromEntries(Object.entries(defs).map(([k,d])=>[k,d.unit]));
export const preset=(defs,knobs)=>({version:1,caseId:'Pack-00',seed:8603,units:units(defs),knobs:{...knobs}});
export function check(ok,msg){if(!ok)throw Error(msg)}
export function exact(obj,keys){
  check(obj&&typeof obj==='object'&&!Array.isArray(obj),'应为对象');
  for(const k of keys)check(Object.hasOwn(obj,k),'缺少 '+k);
  for(const k of Object.keys(obj))check(keys.includes(k),'未知字段 '+k);
}
export function validate(p,defs){
  exact(p,['version','caseId','seed','units','knobs']);
  check(p.version===1&&p.caseId==='Pack-00'&&p.seed===8603,'配方版本或场景不符');
  exact(p.knobs,Object.keys(defs));exact(p.units,Object.keys(defs));
  for(const [k,d] of Object.entries(defs)){
    const v=p.knobs[k];check(p.units[k]===d.unit,d.label+' 单位不符');
    check(Number.isFinite(v)&&v>=d.min&&v<=d.max,d.label+' 超出范围');
    check(Math.abs((v-d.min)/d.step-Math.round((v-d.min)/d.step))<1e-6,d.label+' 精度不符')
  }
  return {...p.knobs}
}
export function hash(p){return '#p='+encodeURIComponent(JSON.stringify(p))}
export function parseHash(s){if(!s.startsWith('#p='))throw Error('无法辨识的链接');return JSON.parse(decodeURIComponent(s.slice(3)))}
