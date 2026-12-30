import {sha256} from '../vendor/sha256/sha256.js';

export const MANIFEST = 'release-manifest.json';
// The portal only owns the display order. Editorial state lives in book_truth.json.
const expectedIds=['B','G','M','C'].flatMap(group=>[1,2,3,4].map(n=>group+'-0'+n)).concat('X-01');
export function resolveRegistry(index,truth) {
  const ids=new Set(index.map(row=>row.id));
  if(index.length!==expectedIds.length || expectedIds.some(id=>!ids.has(id)))
    throw new Error('登记表须逐一列出 17 项作品。');
  return index.map(({id,source})=>{
    const row=truth.cases.find(c=>c.caseId===id);
    if(!row || source!=='../book_truth.json#/cases' || truth.cases.filter(c=>c.caseId===id).length!==1)
      throw new Error('请核对登记表的来源与作品编号。');
    return {...row,id};
  });
}
export const sortPath = (a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0;
export function relative(path) {
  const p = path.replaceAll('\\', '/').normalize('NFC');
  if (/^[a-z]:|[\u0000-\u001f]/i.test(p) || p.split('/').some(x => ['', '.', '..'].includes(x)))
    throw new Error('路径非法，请重新选择一个本地发布目录。');
  return p;
}
export function ignored(p) {
  return p === MANIFEST || /^(?:node_modules|evidence|\.git|__MACOSX)(?:\/|$)/.test(p) ||
    /(?:^|\/)(?:\.DS_Store|Thumbs\.db|__pycache__)(?:\/|$)/.test(p);
}
const credPattern = /sk-ant-[\w-]+|sk-[\w-]{16,}|AIza[\w-]+|gh[pousr]_[\w-]+|github_pat_[\w-]+/g;
export const redact = s => String(s).replace(credPattern, '[已脱敏]');
const knownCdn = /(?:https?:)?\/\/(?:[a-z0-9-]+\.)*(?:jsdelivr\.(?:net|com)|unpkg\.com|cdnjs\.cloudflare\.com|esm\.sh|skypack\.dev|bootcdn\.net|staticfile\.org|cdn\.jsdelivr\.net|googleapis\.com|gstatic\.com|jspm\.io|esm\.run|jsm\.sh|cdn\.babylonjs\.com|threejs\.org\/(?:build|examples))(?:[/:?#]|$|['"\s])/i;
const networkUse = /(?:\b(?:src|href|poster|srcset)\s*=\s*|(?:\b(?:fetch|import|importScripts|Worker|WebSocket|EventSource|Audio|load|url)\s*\(\s*|(?:\bfrom|\bimport|@import)\s*)|["'](?:url|src|href|uri|three|three\/addons\/)["']\s*:\s*)["'`]?(?:https?|wss?)?:?\/\/(?!localhost\b|127\.0\.0\.1\b|\[::1\])/i;
const inlineMediaDataUri = /data:(?:image|audio|video|font|application\/(?:octet-stream|wasm|font-woff2?|x-font-ttf|vnd\.ms-fontobject))\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+/gi;
function inspectCode(path, text, issue) {
  const sanitized = text.includes(';base64,') ? text.replace(inlineMediaDataUri, 'data:media;base64,[omitted]') : text;
  const runtime = /\.(?:[mc]?[jt]sx?|html?|css|json|svg|gltf|webmanifest)$/i.test(path) &&
    !/(?:^|\/)(?:package(?:-lock)?|EVIDENCE)\.json$/.test(path);
  const clean = runtime ? sanitized.replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\//g, s => s.replace(/[^\n]/g, ' ')).split('\n') : null;
  for (const [i,line] of sanitized.split('\n').entries()) {
    if (line.search(credPattern) !== -1) issue(path,'疑似凭据',i+1);
    const code = clean?.[i];
    if (code && !/^\s*(?:\/\/|\*)/.test(code) && (knownCdn.test(code) || networkUse.test(code))) {
      issue(path,'运行时外链',i+1);
    }
  }
}
export const hasCredits = text => !!text && !/待填|待补|待署名|未填写|_{3,}|\[\s*\]/.test(text) &&
  text.split(/^##\s+.+$/gm).slice(1).filter(s => s.trim()).length >= 3;

export function standardVectors() {
  return sha256(new Uint8Array()) === 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' &&
    sha256(new TextEncoder().encode('abc')) === 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
}

export function baselineMap(manifest) {
  if (manifest?.version !== 1 || manifest.algorithm !== 'SHA-256' || !Array.isArray(manifest.files) || !manifest.files.length)
    throw new Error('基准需为非空的 v1 SHA-256 发布清单。');
  const data = new Map();
  for (const f of manifest.files) {
    const path = relative(f.path);
    if (data.has(path) || ignored(path) || !Number.isSafeInteger(f.size) || f.size < 0 || !/^[0-9a-f]{64}$/.test(f.sha256))
      throw new Error('基准有重复路径、非法大小或错误摘要。');
    data.set(path, f);
  }
  return data;
}

export function assessCases(registry, paths) {
  const cache = new Map(), seen = new Set();
  function check(c) {
    if (cache.has(c.id)) return cache.get(c.id);
    if (seen.has(c.id)) throw new Error('作品依赖中存在循环。');
    seen.add(c.id);
    const missing = [c.entry,...c.resources].filter(p => !paths.has(p));
    const waiting = c.requires.filter(id => {
      if (id === 'Pack-00') return !paths.has('shared/engine-shell.js');
      const upstream = registry.find(x => x.id === id);
      return !upstream || !check(upstream).mounted;
    });
    const mounted = !missing.length && !waiting.length;
    const state = !paths.has(c.entry) ? '未交付' : mounted ? '已挂载' : '缺依赖';
    const row = {...c, state, mounted, missing, waiting, hasEvidence: !!c.evidence && paths.has(c.evidence)};
    cache.set(c.id, row);
    seen.delete(c.id);
    return row;
  }
  return registry.map(check);
}

// The caller supplies the independently chosen baseline, never the untrusted dropped copy.
export async function scan(entries, baseline, {protocol='file:', registry=[], progress=()=>{}}={}) {
  const issues=[], files=[], seen=new Set(), credits=new Set();
  const issue=(path,type,line=null)=>issues.push({path:redact(path),type,line});
  const expected = baseline ? baselineMap(baseline) : null;
  const vectors = standardVectors();
  if (!vectors) issue('SHA-256','标准向量校验失败');
  if (!/^https?:$/.test(protocol)) issue('协议','必须通过本地 HTTP 服务核验');
  if (!expected) issue(MANIFEST,'未选择独立基准');
  const queue = entries.map(e=>({...e,path:relative(e.path)})).filter(e=>!ignored(e.path)).sort(sortPath);
  if (!queue.length) issue('目录','没有可核验文件');
  const decoder = new TextDecoder('utf-8',{fatal:true});
  let total=0;
  for (const e of queue) {
    const {path}=e;
    if (seen.has(path)) { issue(path,'规范化后路径重复'); continue; }
    seen.add(path);
    if (redact(path)!==path) issue(path,'文件名疑似凭据');
    let bytes;
    try { bytes = new Uint8Array(e.read ? await e.read() : e.file ? await e.file.arrayBuffer() : e.bytes); }
    catch { issue(path,'文件读取失败'); continue; }
    const hash = sha256(bytes), size=bytes.length;
    total+=size;
    files.push({path:redact(path),size,sha256:hash});
    if (expected) {
      const prior = expected.get(path);
      if (!prior) issue(path,'清单外新增');
      else if (prior.size!==size || prior.sha256!==hash) issue(path,'文件内容变化');
    }
    if (/\.(?:html?|[mc]?[jt]sx?|json|css|svg|py|md|gltf|txt|bat|command|sh|webmanifest|yaml|yml|tsv|csv|ini|env)$/i.test(path)) {
      try {
        const text=decoder.decode(bytes);
        inspectCode(path,text,issue);
        if (/(?:^|\/)CREDITS\.md$/i.test(path) && hasCredits(text)) credits.add(path);
      } catch { issue(path,'文本无法按 UTF-8 解码'); }
    }
    progress(files.length,queue.length);
  }
  if (expected) for (const path of expected.keys()) if (!seen.has(path)) issue(path,'文件缺失');
  const cases=assessCases(registry,seen);
  const reviewPending=cases.filter(c=>!c.mounted || !c.hasEvidence || !c.reviewed || !c.revision).map(c=>c.id);
  const missingCredits=['CREDITS.md',...cases.filter(c=>c.mounted).map(c=>'works/'+c.id+'/CREDITS.md')].filter(p=>!credits.has(p));
  const integrity=!!files.length && !issues.length;
  const complete=integrity && cases.length===expectedIds.length && expectedIds.every(id=>cases.some(c=>c.id===id)) &&
    !reviewPending.length && !missingCredits.length;
  return {time:new Date().toISOString(),algorithm:'SHA-256',vectors,hasBaseline:!!expected,files,total,issues,
    integrity,missingCredits,reviewPending,complete,
    conclusion:complete?'整书登记与核验齐备':integrity?'目录与基准一致，整书待审':'未通过目录核验'};
}

// Repeated readEntries calls are required for folders containing more than one browser batch.
export async function walkDirectory(root) {
  const entries=[];
  async function visit(dir,prefix) {
    const reader=dir.createReader();
    for (;;) {
      const batch=await new Promise((ok,fail)=>reader.readEntries(ok,fail));
      if (!batch.length) break;
      for (const item of batch) {
        const path=relative(prefix+item.name);
        if (ignored(path)) continue;
        if (item.isDirectory) await visit(item,path+'/');
        else if (item.isFile) entries.push({path,file:await new Promise((ok,fail)=>item.file(ok,fail))});
      }
    }
  }
  await visit(root,'');
  return entries;
}
