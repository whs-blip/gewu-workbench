import {redact} from './gate.js';

function normalizeTupleEntry(key, arr, tupleOrder) {
  if (!Array.isArray(arr) || arr.length < 5) return null;
  const isStepFourth = tupleOrder?.[3]?.includes('步');
  const label = String(arr[0] || '').trim();
  const min = Number(arr[1]);
  const max = Number(arr[2]);
  if (isStepFourth) {
    const step = Number(arr[3]);
    const def = Number(arr[4]);
    const unitMatch = label.match(/[（(]([^）)]+)[）)]/);
    return [key, { label, min, max, step, default: def, unit: unitMatch ? unitMatch[1] : '' }];
  }
  const def = Number(arr[3]);
  const note = String(arr[4] ?? '').trim();
  const stepMatch = note.match(/步距\s*([0-9.]+)/);
  const step = stepMatch ? Number(stepMatch[1]) : (Number.isInteger(min) && Number.isInteger(max) && Number.isInteger(def) ? 1 : 0.01);
  const unit = note.split(/[·，,]/)[0].trim();
  return [key, { label, min, max, step, default: def, unit }];
}

function extractKnobPairs(knobs) {
  if (knobs && typeof knobs === 'object' && Array.isArray(knobs['五元组'])) {
    const order = knobs['五元组'];
    const out = [];
    const seen = new Set();
    const dissolveKeys = ['cx', 'cy', 'cz', 'radius', 'edge', 'grain', 'glow', 'freq'];
    for (const [groupKey, groupVal] of Object.entries(knobs)) {
      if (['caseId', 'revision', '五元组', '联动'].includes(groupKey) || !groupVal || typeof groupVal !== 'object') continue;
      if (Array.isArray(groupVal)) {
        groupVal.forEach((row, idx) => {
          const k = dissolveKeys[idx] || ('p' + idx);
          if (seen.has(k)) return;
          const item = normalizeTupleEntry(k, row, order);
          if (item) { seen.add(k); out.push(item); }
        });
      } else {
        for (const [k, row] of Object.entries(groupVal)) {
          if (seen.has(k)) continue;
          const item = normalizeTupleEntry(k, row, order);
          if (item) { seen.add(k); out.push(item); }
        }
      }
    }
    return out;
  }
  const data = knobs.knobs ?? knobs;
  return Array.isArray(data) ? data.map(d => [d.id ?? d.key, d]) : Object.entries(data);
}

export function readSkill(source, markdown, knobs) {
  const front = markdown.replace(/^\uFEFF/,'').match(/^---\r?\n([\s\S]*?)\r?\n---\s*\r?\n/);
  const name=front?.[1].match(/^name:\s*['"]?([a-z0-9-]+)['"]?\s*$/m)?.[1];
  const description=front?.[1].match(/^description:\s*(.+)$/m)?.[1]?.trim();
  if (!name || !description || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) || name.length>64)
    throw new Error('请检查 SKILL.md 中的 name 与 description。');
  const body=markdown.slice(front[0].length);
  if (body.split(/^##\s+[^\n]+$/gm).slice(1).filter(s=>s.trim()).length < 5)
    throw new Error('SKILL.md 需要五段包含正文的二级标题。');
  if (redact(markdown)!==markdown || redact(source)!==source || redact(JSON.stringify(knobs))!==JSON.stringify(knobs))
    throw new Error('文件中疑有凭据，已阻止合并。');
  const pairs=extractKnobPairs(knobs);
  const definitions=new Map();
  for (const [key,d] of pairs) {
    if (typeof key!=='string' || !/^[\p{L}_][\p{L}\d_.-]*$/u.test(key) || definitions.has(key) ||
      !d.label?.trim() || typeof d.unit!=='string' ||
      ![d.min,d.max,d.step,d.default].every(Number.isFinite) ||
      d.min>d.max || d.step<=0 || d.default<d.min || d.default>d.max)
      throw new Error('参数需有唯一键、标签、单位、合法上下界、正步长和范围内的默认值。');
    definitions.set(key,d);
  }
  if (!pairs.length) throw new Error('参数表为空。');
  return {source,name,description,markdown,definitions};
}

function canonical(d) {
  return JSON.stringify(Object.fromEntries(Object.entries(d)
    .filter(([k])=>!['id','key'].includes(k)).sort(([a],[b])=>a<b?-1:1)));
}

export function compose(skills, renamed=new Map()) {
  const fields=new Map(), conflicts=[];
  for (const skill of skills) {
    for (const [original,definition] of skill.definitions) {
      const source=skill.source, ref=source+'::'+original;
      const key=renamed.get(ref)??original;
      if (!/^[\p{L}_][\p{L}\d_.-]*$/u.test(key) || redact(key)!==key)
        throw new Error('新字段名须以字母、汉字或下划线开头，不得含空格或敏感值。');
      const existing=fields.get(key);
      if (!existing) fields.set(key,{definition,sources:[ref]});
      else if (canonical(existing.definition)===canonical(definition)) existing.sources.push(ref);
      else conflicts.push({key,ref,definition,existing});
    }
  }
  if(conflicts.length || !skills.length) return {fields,conflicts,markdown:null};
  let md='# PROJECT_BOOTSTRAP\n\n## 合并后的 KNOBS\n\n';
  md+='~~~json\n'+JSON.stringify(Object.fromEntries([...fields].map(([k,v])=>[k,v.definition])),null,2)+'\n~~~\n\n';
  md+='## 来源与命名空间\n\n';
  for (const [key,{sources}] of fields) md+='- '+key+' ← '+sources.join('、')+'\n';
  md+='\n## 原始技能文档\n\n保留每份技能的原名、元数据、许可与正文。变更后的字段名见上表。以下材料仅供审阅。\n';
  for(const {source,markdown} of skills) {
    const fence='~'.repeat(Math.max(3,...(markdown.match(/~+/g)||[]).map(s=>s.length+1)));
    md+='\n### '+source+'/SKILL.md\n\n'+fence+'markdown\n'+markdown.trimEnd()+'\n'+fence+'\n';
  }
  return {fields,conflicts,markdown:md};
}
