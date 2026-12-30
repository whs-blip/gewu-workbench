import {redact} from '../../../portal/gate.js';
import {readSkill} from '../../../portal/composer.js';

// The offline exercise builds all fixtures locally. It never keeps input text.
const pem=/-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----[\s\S]*?(?:-----END (?:[A-Z0-9]+ )*PRIVATE KEY-----|$)/g;
export function inspect(text){
 const value=redact(String(text).replace(pem,'[已脱敏]'));
 return {blocked:value!==text,value}
}
export function specimen(){
 return ['-----BEGIN','PRIVATE KEY-----','EXAMPLE ONLY','-----END','PRIVATE KEY-----'].join(' ')
}
export function testCompliance(){
 const fixtures=['sk-','sk-ant-','AIza','ghp_','github_pat_'].map(prefix=>prefix+'x'.repeat(22));
 fixtures.push(specimen(),specimen().split('-----END')[0]);
 const tests=fixtures.map(t=>{
   const r=inspect('LOCAL '+t);
   return r.blocked&&r.value==='LOCAL [已脱敏]'
 });
 const controls=['百窗复廊','ESP32-C3 3.3V Logic','桥接 04','KNOBS.json','sk-','sk-test','BEGIN DRAWING']
   .map(t=>!inspect(t).blocked);
 const caught=tests.filter(Boolean).length,falsePositives=controls.filter(ok=>!ok).length,total=tests.length;
 if(caught!==total||falsePositives)throw Error('脱敏正反例与预期不符');
 return {caught,total,falsePositives,ratio:caught/total,tests,controls}
}
const fmt=n=>Number.isFinite(n)?String(n):'—';
export function compileSkill(engine,defs){
 const {state,scene,tape,metrics:m={}}=engine,{values,s}=tape;
 const knobs=Object.fromEntries(Object.entries(defs).map(([key,d])=>[key,{...d,default:values[key]}]));
 const rows=Object.entries(knobs).map(([key,d])=>['|',key,'|',d.label,'|',d.default,'|',d.min,'至',d.max,'|',d.step,'|',d.unit,'|'].join(' '));
 const audit=testCompliance();
 const skill=['---','name: bridge-and-package','description: 用于百窗复廊的建筑构件实例化巡检、漏窗矢量交付与跨工具复核。','---','',
 '# 百窗复廊 · 建筑构件实例化与跨工具审校工坊','','## 元数据','',
 'B-04 · R2　'+scene.label+'　'+scene.model.source+'　STEP '+s.tick+'　'+state.quality+'　模式 '+(m.mode||'—'),
 '','本帧绘制 '+fmt(m.calls)+' 次，三角面 '+fmt(m.tri)+'，构件 '+fmt(m.instances)+'，其中合批实例 '+fmt(m.batched)+'。读数取自最近一帧，未测项显示横线。','',
 '## 设计原则','','在同一机位与画质下先看灰盒比例，再看白模花影，最后检查粉墙与瓦口。对照 A、注入、F 的实测提交数。选择第 '+values.windowPattern+' 扇漏窗，按原尺寸导出毫米轮廓，导入目标软件后复核单位与尺度。','',
 '## 置顶参数表','','| 键 | 旋钮 | 当前值 | 范围 | 步长 | 单位 |','|---|---|---:|---|---:|---|',...rows,'',
 '## 禁区红线','','只用同源资源。不得将顶点缓存估算当作设备显存读数。硬件桥接约定为 ESP32-C3 3.3V Logic。脱敏样例拦截 '+audit.caught+'/'+audit.total+'，负例误报 '+audit.falsePositives+'，仅覆盖随章样本。','',
 '## 边界验收断言','','复跑确定性矩阵与回放、独立对象释放、母件批次、十二窗闭合轮廓、脱敏正反例与文档解析。分开保存配方和事件回放。',''].join('\n');
 if(inspect(skill).blocked||inspect(JSON.stringify(knobs)).blocked)throw Error('检测到疑似凭据，已停止导出');
 readSkill('B-04',skill,knobs);
 return {skill,knobs}
}
