import {redact} from './gate.js';

export function contract(form) {
  const data=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]));
  if(Object.values(data).some(x=>redact(x)!==x)) throw new Error('内容中疑有凭据，清除后再导出。');
  if(!data.task || !data.criteria || !data.inputs) throw new Error('请填写任务、输入与判据。');
  if(data.result && !(data.machine && data.backend && data.observations && data.evidence))
    throw new Error('填写结论前需补齐设备、实际后端、原始读数与证据位置。');
  const status=data.result?'填写者记录 · 待复核':'草稿 · 无结论';
  const rows=[['任务',data.task],['输入与版本',data.inputs],['判据与容差',data.criteria],
    ['设备与浏览器',data.machine],['实际渲染后端',data.backend],['原始读数及单位',data.observations],
    ['证据位置',data.evidence],['填写者结论',data.result],['人工备注',data.notes]];
  return '# 可复现契约评测\n\n'+status+'　/　'+new Date().toISOString()+'\n\n'+
    rows.map(([label,value])=>'## '+label+'\n\n'+(value||'待填')).join('\n\n')+'\n';
}
