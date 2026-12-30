#!/usr/bin/env node
import {readFile, writeFile, readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {relative, ignored, sortPath, MANIFEST, scan, baselineMap, resolveRegistry} from './gate.js';

const root = fileURLToPath(new URL('../',import.meta.url));
const entries = [];
async function collect(dir='') {
  for (const item of await readdir(join(root,dir),{withFileTypes:true})) {
    const path=dir+item.name;
    if (ignored(path)) continue;
    if (item.isDirectory()) await collect(path+'/');
    else if (item.isFile()) entries.push({path:relative(path),read:()=>readFile(join(root,path))});
    else throw new Error('发布包不能包含链接或特殊文件。');
  }
}
await collect();
const file=join(root,MANIFEST);
const files=[];
for (const e of entries.sort(sortPath)) {
  const bytes=await e.read();
  files.push({path:e.path,size:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
}
const computed={version:1,algorithm:'SHA-256',files};
baselineMap(computed);
const check=process.argv.includes('--check');
const ref=check ? JSON.parse(await readFile(file,'utf8')) : computed;
const readJSON=async path=>JSON.parse(await readFile(join(root,path),'utf8'));
const registry=resolveRegistry(await readJSON('portal/registry.json'),await readJSON('book_truth.json'));
const report=await scan(entries,ref,{protocol:'http:',registry});
for(const issue of report.issues) console.error(issue);
if (!report.integrity || JSON.stringify(computed.files)!==JSON.stringify(ref.files)) {
  console.error('发布校验未通过，未覆盖基准。');
  process.exitCode=1;
} else {
  if(!check) await writeFile(file,JSON.stringify(computed,null,2)+'\n');
  console.log(check?'摘要一致':'已生成并交叉验证',MANIFEST,files.length,'项',report.total,'字节');
}
