// Local interchange for a sequence of registered, fixed-order mesh frames.
import {readFile,writeFile} from 'node:fs/promises';
import {bind,fromPositions,hz,validate} from './sparse.js';
import assert from 'node:assert/strict';
const model=bind(JSON.parse(await readFile(new URL('./tern-sections.json',import.meta.url),'utf8')));
const [input,output]=process.argv.slice(2);
const template={
  format:'gewu.tern.matched/1', id:model.id, hz, units:'m', up:'Y',
  rest:Array.from(model.rest), triangles:Array.from(model.mesh.index.array),
  uv:Array.from(model.mesh.attributes.uv.array), nodes:model.nodes
};
if(input==='--template' && output){
  await writeFile(output,JSON.stringify({...template,frames:[template.rest,template.rest]}),{flag:'wx'});
}else if(input&&output){
  const {frames,...identity}=JSON.parse(await readFile(input,'utf8'));
  assert.deepEqual(Object.keys(identity).sort(),Object.keys(template).sort(),'身份字段不完整');
  for(const key in template)assert.deepEqual(identity[key],template[key],'与原网格不符的字段 '+key);
  assert(Array.isArray(frames)&&frames.length>=2&&frames.length<=1200,'仅接收 2 到 1200 帧');
  const clip=validate(model,fromPositions(model,frames));
  await writeFile(output,JSON.stringify(clip),{flag:'wx'});
  console.log('已采样 '+clip.frames.length+' 帧、每帧 '+clip.nodes.length+' 节点。');
}else throw Error('用法 node convert.mjs --template mesh.json 或 node convert.mjs mesh.json motion.json');
