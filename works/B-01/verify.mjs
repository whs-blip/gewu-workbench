#!/usr/bin/env node
// B-01 验收：纯 Node 的方程/资产/契约/只读服务检查，以及真实浏览器里的
// WebGPU · TSL / WebGL2 · TSL / WebGL2 · GLSL、参数化降级、十次重挂与 4K 试片。
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile, writeFile, mkdir, stat, readdir} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {start} from '../../serve.mjs';
import {Timeline, TAU} from './src/timeline.js';
import {CASE_ID, SEED, validate, preset} from './src/preset.js';
import * as Sci from './src/science.js';
import {analyzeRgba, PROBE_W, PROBE_H, BLANK_L} from './src/optical.js';
import {cameraSnapshot} from './src/runtime.js';

const argv = process.argv.slice(2);
for (const arg of argv) assert(['--unit', '--quick', '--software', '--capture-only'].includes(arg), '未知选项 ' + arg);
const software = argv.includes('--software'), unitOnly = argv.includes('--unit');
const quick = argv.includes('--quick'), captureOnly = argv.includes('--capture-only');
const caseDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(caseDir, '../..');
const evidenceDir = path.join(caseDir, 'evidence');
const assetDir = path.join(caseDir, 'assets');
await mkdir(evidenceDir, {recursive: true});
const sha = (data) => createHash('sha256').update(data).digest('hex');
const abs = (rel) => path.join(caseDir, rel);
const json = async (rel) => JSON.parse(await readFile(abs(rel), 'utf8'));
const report = {
  when: new Date().toISOString(), caseId: CASE_ID, args: argv, node: process.version,
  platform: process.platform, arch: process.arch, checks: [], warnings: [], errors: [], skipped: [],
  manual: ['出版署名、授权与人工审美裁决', '展厅音量与空间声场的主观听感', '不同实体 GPU / 浏览器的性能体感'],
};
const results = new Map();
async function check(name, fn) {
  const item = {name}; report.checks.push(item); results.set(name, item);
  try {
    const t = Date.now(); const value = await fn(); item.actual = value; item.status = '通过'; item.ms = Date.now() - t;
    console.log('通过  ' + name);
    return value;
  } catch (err) {
    item.status = '失败'; item.message = err.stack || String(err); process.exitCode = 1;
    console.error('失败  ' + name + '\n' + item.message);
    return null;
  }
}
const assertNoPlaceholder = (text, name) => {
  assert(!/待填|待补|待署名|未填写|_{3,}|\[\s*\]/.test(text), name + ' 含未完成标记');
};
const trimmed = (s) => s.trim().length > 0;

const {server, url} = await start(0);
console.log('B-01 本机只读服务：' + url);

// ──────────────────────────────────────────────────────────────
// 0　纯 Node：契约、示例、方程、资产、红线、只读服务
// ──────────────────────────────────────────────────────────────
let defs, manifest, glb, glbBuf;
await check('KNOBS、示例与 Schema', async () => {
  defs = await json('KNOBS.json');
  const keys = Object.keys(defs);
  assert.equal(keys.length, 15, '应有 15 个参数');
  for (const k of ['keyElevationDeg', 'keyAzimuthDeg', 'glazeRoughness', 'ambientSuppress', 'chiralityBias', 'meanCollapse']) assert(keys.includes(k), '缺少主参数 ' + k);
  for (const k of ['volume', 'radius', 'cx', 'cy', 'cz', 'azimuth', 'elevation', 'noise', 'burn']) assert(keys.includes(k), '缺少扫描/声音参数 ' + k);
  for (const [k, d] of Object.entries(defs)) {
    assert.equal(typeof d.label, 'string'); assert(trimmed(d.label)); assert.equal(typeof d.unit, 'string');
    for (const f of ['min', 'max', 'step', 'default']) assert(Number.isFinite(d[f]), k + '.' + f);
    assert(d.min <= d.max && d.step > 0 && d.default >= d.min && d.default <= d.max, k + ' 边界非法');
    assert(Math.abs((d.default - d.min) / d.step - Math.round((d.default - d.min) / d.step)) < 1e-6, k + ' 默认值不在步长格点');
  }
  const p = await json('examples/preset.json');
  const pv = validate(p, defs);
  assert.deepEqual(p, preset(defs, pv));
  for (const [bad, why] of [
    [{...p, caseId: 'Pack-00'}, 'caseId'], [{...p, seed: 8603}, 'seed'],
    [{...p, knobs: {...p.knobs, meanCollapse: 101}}, 'range'], [{...p, knobs: {...p.knobs, extra: 1}}, 'knob'],
    [{...p, units: {...p.units, volume: 'L'}}, 'unit'], [{...p, knobs: {...p.knobs, glazeRoughness: 0.145}}, 'step'],
  ]) assert.throws(() => validate(bad, defs), undefined, '配方应拒绝：' + why);
  const r = await json('examples/replay.json');
  const tape = new Timeline(p);
  tape.load(r.timeline, defs);
  assert.equal(r.timeline.end, 240); assert.equal(tape.s.tick, 0);
  tape.seek(120);
  assert.equal(tape.s.tick, 120); assert.equal(tape.values.meanCollapse, 88); assert.equal(tape.values.ambientSuppress, 0.36);
  assert.equal(tape.values.chiralityBias, 0.8); assert.equal(tape.values.keyAzimuthDeg, 126);
  tape.seek(240);
  assert.equal(tape.values.meanCollapse, 0); assert.equal(tape.values.chiralityBias, 0.35);
  assert.equal(tape.tape.end, 240);
  // 时间轴的确定性：同一输入两次走 120 步，growth/time 必须逐位一致
  const t1 = new Timeline(p), t2 = new Timeline(p);
  for (let i = 0; i < 360; i++) { t1.step(); t2.step(); }
  assert.equal(t1.s.tick, 360); assert.equal(t1.s.growth, t2.s.growth); assert.equal(t1.s.time, 3);
  assert(Math.abs(t1.s.growth - (1 - Math.exp(-3 / TAU))) < 1e-12);
  // seek 回退、再前进与回放不重发声音（本案无事件命中）
  tape.seek(60); tape.seek(240); assert.equal(tape.s.tick, 240); assert.equal(tape.s.hits, 0);
  assert.equal(tape.tape.events.length, 10);
  // 错误回放
  const bad = structuredClone(r.timeline); bad.events[1].seq = 9;
  assert.throws(() => new Timeline(p).load(bad, defs), '回放应拒绝乱序 seq');
  const bad2 = structuredClone(r.timeline); bad2.events[0].tick = 999;
  assert.throws(() => new Timeline(p).load(bad2, defs), '回放应拒绝超出 end 的事件');
  for (const name of ['preset.schema.json', 'replay.schema.json']) {
    const s = await json('schemas/' + name);
    assert.equal(s.properties.caseId.const, CASE_ID);
  }
  return {keys: keys.length, replayEnd: r.timeline.end, replayEvents: r.timeline.events.length};
});

await check('科学方程与边界', async () => {
  const yw = Sci.relativeLuminance(255, 255, 255), yb = Sci.relativeLuminance(0, 0, 0);
  assert(Math.abs(yw - 1) < 1e-12 && yb === 0);
  assert(Math.abs(Sci.wcagContrast(yw, yb) - 21) < 1e-12);
  assert(Math.abs(Sci.labLstar(1) - 100) < 1e-9 && Sci.labLstar(0) === 0);
  assert(Math.abs(Sci.labLstar(0.18) - 49.496) < 0.05, '18% 灰的 L* 应约为 49.5');
  assert(Math.abs(Sci.deltaLstar(1, 0) - 100) < 1e-9);
  assert(Math.abs(Sci.opticalRotation(12, 1, 0.2, 1) - 2.4) < 1e-12);
  assert(Math.abs(Sci.opticalRotation(12, 1, 0.2, -0.5) + 1.2) < 1e-12);
  assert.equal(Sci.tartrateRotation(0), 0);
  const st = Sci.thermalMismatchStress({modulusGPa: 70, poisson: 0.22, deltaAlphaPerK: 1.7, deltaTK: 650}) / 1e6;
  assert(Math.abs(st - 70 * 1.7 * 650 / (1 - .22) / 1000) < 1e-9, '热失配公式');
  assert(Math.abs(st - 99.1666667) < 0.001);
  const F = Sci.fresnelAndRefraction(1, 1.544, [0, 0, -1], [0, 0, 1]);
  assert(F.thetaI === 0 && F.thetaT === 0);
  assert(Math.abs(F.R - ((1 - 1.544) / (1 + 1.544)) ** 2) < 1e-12);
  const T = Sci.fresnelAndRefraction(1.52, 1.0, [Math.sin(Math.PI / 3), 0, Math.cos(Math.PI / 3)], [0, 0, 1]);
  assert.equal(T.TIR, true); assert.equal(T.R, 1);
  const bb = Sci.planckianRGB(2400);
  assert(bb.linear[0] > bb.linear[1] && bb.linear[1] > bb.linear[2]);
  assert(bb.hex === '#ffa141', '2400 K 黑体色度色应可复算，当前 ' + bb.hex);
  assert(Sci.planckianRGB(6500).linear.every((v) => v > 0.8));
  // 合成像素：一半黑一半白
  const px = new Uint8ClampedArray(2 * 2 * 4);
  for (let i = 0; i < 4; i++) {
    const w = i % 2 === 1 ? 255 : 0; px.set([w, w, w, 255], i * 4);
  }
  const pm = analyzeRgba(px, 2, 2);
  assert.equal(pm.samples, 4); assert.equal(pm.blankPct, 50);
  assert.equal(Math.round(pm.contrast), 21); assert.equal(pm.deltaL, 100);
  assert.equal(pm.hist.reduce((a, b) => a + b, 0), 4);
  return {stressMPa: Number(st.toFixed(4)), fresnelNormalIncidence: Number(F.R.toFixed(6)), blackbody2400K: bb.hex};
});

await check('SKILL、CREDITS 与重建文档', async () => {
  const skill = await readFile(abs('SKILL.md'), 'utf8');
  const fm = /^---\r?\n([\s\S]*?)\r?\n---\s*\r?\n/.exec(skill);
  assert(fm, 'SKILL.md 缺少 YAML frontmatter');
  assert.match(fm[1], /^name:\s*['"]?aesthetic-deconstruct['"]?\s*$/m);
  const desc = fm[1].match(/^description:\s*(.+)$/m); assert(desc && desc[1].length > 20);
  const body = skill.slice(fm[0].length);
  const headings = [...body.matchAll(/^##\s+([^\n]+)$/gm)].map((m) => m[1].trim());
  assert.deepEqual(headings, ['元数据', '设计原则', '置顶参数表', '禁区红线', '边界验收断言'], 'SKILL.md 必须恰有 5 个指定二级标题：' + headings.join(' / '));
  const parts = body.split(/^##\s+[^\n]+$/gm).slice(1);
  assert.equal(parts.length, 5); for (const part of parts) assert(trimmed(part), 'SKILL.md 存在空的二级标题段落');
  assert(!/TODO|FIXME|待填|待补/.test(skill));
  const credits = await readFile(abs('CREDITS.md'), 'utf8');
  const ch = [...credits.matchAll(/^##\s+([^\n]+)$/gm)].map((m) => m[1]);
  assert(ch.length >= 3, 'CREDITS.md 至少 3 个二级标题');
  for (const t of ['人类原创立意', '人机协同工程实现', '一手科学文献']) assert(ch.some((x) => x.includes(t)), 'CREDITS.md 缺少分类 ' + t);
  assertNoPlaceholder(credits, 'CREDITS.md');
  for (const s of ['Laurent', 'Science', '故宫博物院', 'WCAG', 'CIELAB', 'PubChem']) assert(credits.includes(s), 'CREDITS 缺少来源 ' + s);
  const rebuild = await readFile(abs('assets/REBUILD.md'), 'utf8');
  for (const s of ['textures.py', 'build_assets.py', 'chiral_celadon.glb', 'vertex-ao.bin', 'asset-manifest.json', 'Draco']) assert(rebuild.includes(s), 'REBUILD.md 缺少 ' + s);
  const skillsnippet = skill.split('## 禁')[0]; assert(!/待填|待补|未填写/.test(skillsnippet));
  return {skillHeadings: headings, creditSections: ch.length};
});

await check('资产清单、GLB、贴图与遮蔽', async () => {
  manifest = await json('assets/asset-manifest.json');
  glbBuf = await readFile(abs('assets/chiral_celadon.glb'));
  assert.equal(glbBuf.toString('ascii', 0, 4), 'glTF');
  assert.equal(glbBuf.readUInt32LE(4), 2);
  assert.equal(glbBuf.readUInt32LE(8), glbBuf.length);
  const jl = glbBuf.readUInt32LE(12); assert.equal(glbBuf.readUInt32LE(16), 0x4E4F534A);
  glb = JSON.parse(glbBuf.toString('utf8', 20, 20 + jl));
  const requiredMeshes = ['B01', 'CeladonVase', 'VaseBody', 'VaseFoot', 'QuartzL', 'QuartzR', 'Polarimeter',
    'AnalyzerNeedle', 'Collimator', 'LampEmitter', 'BasaltAltar', 'TartrateCrystals', 'Altar'];
  const nodeNames = new Set(glb.nodes.map((n) => n.name));
  for (const n of requiredMeshes) assert(nodeNames.has(n), 'GLB 缺少节点 ' + n);
  const mats = new Set(glb.materials.map((m) => m.name));
  for (const m of ['Celadon', 'Basalt', 'Brass', 'Quartz', 'Tartrate', 'Stoneware', 'Glass', 'Polaroid', 'DarkMetal', 'Source2400K']) assert(mats.has(m), 'GLB 缺少材质 ' + m);
  let tris = 0, prims = 0;
  for (const mesh of glb.meshes) for (const prim of mesh.primitives) {
    prims++;
    tris += glb.accessors[prim.indices].count / 3;
    for (const attr of ['POSITION', 'NORMAL', 'TANGENT', 'TEXCOORD_0', 'COLOR_0']) assert(prim.attributes[attr] !== undefined, `${mesh.name} 缺少 ${attr}`);
  }
  assert.equal(tris, manifest.triangles, 'GLB 三角面与 manifest 一致');
  assert.equal(manifest.primitives, prims);
  assert(glb.extensionsUsed.includes('KHR_draco_mesh_compression'));
  assert((glb.images || []).length === 0, 'GLB 不应内嵌图片');
  assert(glb.scenes[0].nodes.length === 1 && glb.nodes[glb.scenes[0].nodes[0]].name === 'B01', '场景应只有一个 B01 根节点');
  assert.deepEqual(manifest.supports, ['CeladonVase', 'QuartzL', 'QuartzR', 'TartrateSpecimen', 'Polarimeter', 'Altar']);
  assert.equal(manifest.files.length, 19);
  for (const entry of manifest.files) {
    const data = await readFile(path.join(assetDir, entry.path));
    assert.equal(data.length, entry.bytes, entry.path + ' 字节数');
    assert.equal(sha(data), entry.sha256, entry.path + ' SHA-256');
  }
  const ao = await readFile(path.join(assetDir, 'vertex-ao.bin'));
  assert.equal(ao.length, manifest.vertices);
  const counts = manifest.aoOrder.reduce((s, o) => s + o.count, 0); assert.equal(counts, manifest.vertices);
  let mean = 0, varc = 0, min = 255; for (const v of ao) { mean += v; min = Math.min(min, v); }
  mean /= ao.length; for (const v of ao) varc += (v - mean) ** 2; varc /= ao.length;
  assert(mean > 100 && mean < 250, 'AO 均值异常'); assert(Math.sqrt(varc) > 10, 'AO 过于均一'); assert(min < 100, 'AO 应包含暗部');
  const blend = await readFile(path.join(assetDir, 'chiral_celadon.blend'));
  assert(blend.length > 1_000_000 && blend.subarray(0, 7).toString('ascii') === 'BLENDER', '.blend 不是有效 Blender 文件');
  for (const t of ['celadon-color', 'celadon-normal', 'celadon-surface', 'celadon-coat-normal', 'basalt-color', 'basalt-surface',
    'brass-color', 'brass-normal', 'brass-surface', 'quartz-color', 'quartz-normal', 'quartz-surface', 'stoneware-color', 'stoneware-surface']) {
    const data = await readFile(path.join(assetDir, 'textures', t + '.webp'));
    assert.equal(data.toString('ascii', 0, 4), 'RIFF'); assert.equal(data.toString('ascii', 8, 12), 'WEBP');
    assert(data.length > 1000);
  }
  const topo = await json('assets/textures/crackle-topology.json');
  assert.equal(topo.caseId, CASE_ID); assert(Array.isArray(topo.segments)); assert(topo.segments.length > 100);
  const b = manifest.boundsRuntimeYUp;
  assert(b.y[0] <= 0 && b.y[1] > 0.34 && b.y[1] < 0.36, '高度范围应覆盖 0.34 m 以上瓶身');
  assert(Math.abs(b.x[1] - b.x[0]) > 1.0, '玄武岩台直径应超过 1 m');
  return {triangles: tris, primitives: prims, nodes: glb.nodes.length, aoMean: Number(mean.toFixed(2)), aoStd: Number(Math.sqrt(varc).toFixed(2)), files: manifest.files.length};
});

await check('离线红线、接入路径与页面约定', async () => {
  for (const p of ['live.html', 'explainer.html', 'src/main.js', 'src/runtime.js', 'src/scene-b01.js', 'src/procedural-assets.js',
    'src/materials.js', 'src/timeline.js', 'src/preset.js', 'src/science.js', 'src/optical.js', 'src/explainer.js', 'src/shape.js']) {
    assert(existsSync(abs(p)), '缺少 ' + p);
  }
  for (const p of ['../shared', '../vendor', 'shared', 'vendor']) {
    if (p.startsWith('../')) continue;
    assert(!existsSync(abs(p)), 'B-01 不得复制 ' + p);
  }
  const live = await readFile(abs('live.html'), 'utf8');
  const explainer = await readFile(abs('explainer.html'), 'utf8');
  for (const s of ['../../shared/engine-shell.css', '../../vendor/three/three.module.js', '../../vendor/three/three.webgpu.js',
    './src/main.js', 'data-brand', 'b01-guides', 'b01-meters', 'b01-caption', '显影开片']) assert(live.includes(s), 'live.html 缺少 ' + s);
  for (const s of ['Why does life require chirality?', '当其无，有器之用', '虚室生白', 'p98', 'pol-canvas', 'stress-canvas',
    'prediction-form', 'hist-base', 'WCAG', 'CIELAB', '不是对该装置的实测旋光值', '教学量级模型', 'assets/optical-metrics.json']) {
    assert(explainer.includes(s), 'explainer.html 缺少 ' + s);
  }
  const main = await readFile(abs('src/main.js'), 'utf8');
  assert(main.includes("new EngineShell()") && main.includes('installB01Runtime') && main.includes('BRAND_NAME') && main.includes('KNOBS.json'));
  assert(main.includes('window.remount'));
  const runtime = await readFile(abs('src/runtime.js'), 'utf8');
  assert(runtime.includes('createFrameProbe') && runtime.includes('drawOpticalHistogram') && runtime.includes('formatOptical'));
  const scene = await readFile(abs('src/scene-b01.js'), 'utf8');
  const proc = await readFile(abs('src/procedural-assets.js'), 'utf8');
  assert(!/ShaderMaterial\b/.test(scene), '场景不得使用 WebGPURenderer 不兼容的裸 ShaderMaterial');
  assert(scene.includes('vaseSurfacePoint') && scene.includes('chiralityBias') && scene.includes('meanCollapse'));
  assert(proc.includes('GLTFLoader') && proc.includes('DRACOLoader') && proc.includes('mergeGeometries'));
  assert(proc.includes("source: '同源参数化'") || proc.includes("source: '同源参数化'"));
  // 运行期文件不得出现外部源/CDN；只在运行时文件上检查，文献正文中的 URL 作为纯文本保留。
  const runtimeFiles = ['live.html', 'explainer.html', 'src/main.js', 'src/runtime.js', 'src/scene-b01.js', 'src/procedural-assets.js',
    'src/materials.js', 'src/timeline.js', 'src/preset.js', 'src/science.js', 'src/optical.js', 'src/explainer.js', 'src/shape.js', 'src/b01.css'];
  const knownCdn = /(?:https?:)?\/\/(?:[a-z0-9-]+\.)*(?:jsdelivr\.(?:net|com)|unpkg\.com|cdnjs\.cloudflare\.com|esm\.sh|skypack\.dev|cdn\.jsdelivr\.net|googleapis\.com|gstatic\.com|jspm\.io|esm\.run|cdn\.babylonjs\.com|threejs\.org\/(?:build|examples))(?:[/:?#]|$|['"\s])/i;
  const netUse = /(?:\b(?:src|href|poster|srcset)\s*=\s*|(?:\b(?:fetch|import|importScripts|Worker|WebSocket|EventSource|Audio|load|url)\s*\(\s*|(?:\bfrom|\bimport|@import)\s*)|["'](?:url|src|href|uri|three|three\/addons\/)["']\s*:\s*)["'`]?(?:https?|wss?)?:?\/\/(?!localhost\b|127\.0\.0\.1\b|\[::1\])/i;
  for (const f of runtimeFiles) {
    const text = await readFile(abs(f), 'utf8');
    const clean = text.replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\//g, (s) => s.replace(/[^\n]/g, ' '));
    for (const [i, line] of text.split('\n').entries()) {
      const code = clean.split('\n')[i] || '';
      if (/^\s*(?:\/\/|\*)/.test(code)) continue;
      assert(!(knownCdn.test(code) || netUse.test(code)), `${f}:${i + 1} 运行时外链`);
    }
    assert(!/sk-ant-|sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]+|gh[pousr]_[A-Za-z0-9_]+/.test(text), f + ' 疑似凭据');
    assert(!/TODO|FIXME|其余类似/.test(text), f + ' 仍有代码省略或待办');
  }
  const credits = await readFile(abs('CREDITS.md'), 'utf8');
  assert(credits.includes('2400 K') && credits.includes('不是') && credits.includes('教学'));
  return {runtimeFiles: runtimeFiles.length};
});

await check('只读静态服务', async () => {
  const get = async (p) => { const r = await fetch(url + p); return {status: r.status, type: r.headers.get('content-type') || '', body: await r.arrayBuffer()}; };
  const h = await get('/works/B-01/live.html'); assert.equal(h.status, 200); assert(h.type.includes('text/html'));
  const g = await get('/works/B-01/assets/chiral_celadon.glb'); assert.equal(g.status, 200); assert.equal(g.body.byteLength, glbBuf.length);
  const e = await get('/works/B-01/explainer.html'); assert.equal(e.status, 200);
  const k = await get('/works/B-01/KNOBS.json'); assert.equal(k.status, 200); assert.equal(JSON.parse(Buffer.from(k.body).toString()).meanCollapse.step, 1);
  const head = await fetch(url + '/works/B-01/assets/chiral_celadon.glb', {method: 'HEAD'}); assert.equal(head.status, 200); assert.equal((await head.arrayBuffer()).byteLength, 0);
  const post = await fetch(url + '/works/B-01/live.html', {method: 'POST'}); assert.equal(post.status, 405);
  const nm = await fetch(url + '/node_modules/playwright/package.json'); assert.equal(nm.status, 403);
  return {live: h.status, glbBytes: g.body.byteLength};
});

// ──────────────────────────────────────────────────────────────
// 浏览器辅助
// ──────────────────────────────────────────────────────────────
let chromium;
async function loadPlaywright() {
  if (chromium) return chromium;
  try { ({chromium} = await import('playwright')); }
  catch (err) {
    throw Error('缺少 Playwright。请在格物工坊根目录运行 npm ci 后重试，或先使用 --unit。原始错误：' + err.message);
  }
  return chromium;
}

let browser;
function watch(page, sink) {
  page.on('console', (msg) => {
    const t = msg.type();
    if (t === 'error') sink.errors.push(msg.text().slice(0, 1800));
    else if (t === 'warning') sink.warnings.push(msg.text().slice(0, 1000));
  });
  page.on('pageerror', (err) => sink.errors.push('PAGEERROR ' + (err.stack || err.message)));
  page.on('response', (r) => { if (r.status() >= 400) sink.errors.push('HTTP ' + r.status() + ' ' + r.url()); });
  page.on('requestfailed', (r) => sink.errors.push('REQFAIL ' + r.url() + ' ' + (r.failure()?.errorText || '')));
  page.on('request', (r) => {
    const q = new URL(r.url()); if (/^https?:/.test(q.protocol) && q.origin !== new URL(url).origin) sink.errors.push('EXTERNAL ' + r.url());
  });
  return sink;
}

async function openLive(page, backend = 'webgl', procedural = false) {
  const href = new URL('works/B-01/live.html', url);
  href.searchParams.set('backend', backend); if (procedural) href.searchParams.set('asset', 'procedural');
  await page.goto(href.href, {waitUntil: 'domcontentloaded'});
  await page.waitForFunction(() => {
    const el = document.getElementById('loading');
    if (el && el.textContent.includes('启动未完成')) throw Error(el.textContent);
    return window.shell?.ready === true && !!window.shell?.optical;
  }, null, {timeout: 240000, polling: 30});
  return page.evaluate(() => {
    const s = window.shell;
    return {label: s.scene.label, source: s.scene.model.source, ready: s.ready,
      canvas: [s.scene.canvas.width, s.scene.canvas.height], canvasCount: document.querySelectorAll('#stage canvas').length,
      optical: s.optical?.latest ? {samples: s.optical.latest.samples, blankPct: s.optical.latest.blankPct, tick: s.optical.latest.tick} : null,
      metrics: s.metrics};
  });
}

async function newPage(width, height) {
  const ctx = await browser.newContext({viewport: {width, height}, deviceScaleFactor: 1, acceptDownloads: true});
  const page = await ctx.newPage();
  page.setDefaultTimeout(180000);
  await page.setDefaultNavigationTimeout(180000);
  const sink = {errors: [], warnings: [], page};
  watch(page, sink);
  return {ctx, page, sink};
}

async function assertClean(sink, label) {
  if (sink.errors.length) throw Error(label + ' 浏览器错误：\n' + sink.errors.slice(0, 8).join('\n'));
  const hardWarn = sink.warnings.filter((w) => /Shader Error|WebGLProgram|redefinition|not found on geometry/i.test(w));
  if (hardWarn.length) throw Error(label + ' 着色器/几何警告：\n' + hardWarn.slice(0, 5).join('\n'));
  if (sink.warnings.length) report.warnings.push(label + ': ' + sink.warnings.slice(0, 5).join(' | '));
}

// ──────────────────────────────────────────────────────────────
// 4K 试片与真实读数（必须在解释页读取实测数据以前完成）
// ──────────────────────────────────────────────────────────────
let metricsData = null;
let captureData = null;
async function captureStills() {
  const {ctx, page, sink} = await newPage(1600, 900);
  const basePreset = await json('examples/preset.json');
  const camSnap = cameraSnapshot(16 / 9);
  await openLive(page, 'auto');
  await page.evaluate(() => window.shell.suspend(true));
  await page.setViewportSize({width: 3840, height: 2160});
  await page.waitForTimeout(160);
  const prep = await page.evaluate(async ({basePreset, camSnap}) => {
    const s = window.shell;
    const wait = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    document.body.classList.add('clean');
    await wait();
    s.loadPreset(structuredClone(basePreset));
    Object.assign(s.state, {capture: true, quality: 'high', channel: 'pbr', light: true, fog: true, xray: false, plane: false, mode: 'scene'});
    s.applyInput({type: 'mode', value: 'game'});
    s.applyInput({type: 'mode', value: 'scene'});
    for (let i = 0; i < 360; i++) s.step();
    s.scene.view.restore(camSnap);
    s.render();
    return {tick: s.tape.s.tick, label: s.scene.label, source: s.scene.model.source};
  }, {basePreset, camSnap});
  assert.equal(prep.tick, 360);
  // 读取 0% 与 90% 两个状态（同一相机、同一 tick）
  const measured = await page.evaluate(async () => {
    const s = window.shell;
    const pick = (m) => ({meanCollapse: m.meanCollapse, blankPct: m.blankPct, centroidL: m.centroidL, contrast: m.contrast,
      deltaL: m.deltaL, p15L: m.p15L, p98L: m.p98L, p15Y: m.p15Y, p98Y: m.p98Y, hist: m.hist, tick: m.tick,
      width: m.width, height: m.height, samples: m.samples, mode: m.mode, xray: m.xray, channel: m.channel});
    s.applyInput({type: 'knob', key: 'meanCollapse', value: 0});
    s.render();
    const base = pick(s.optical.latest);
    const camBase = s.scene.view.snapshot();
    s.applyInput({type: 'knob', key: 'meanCollapse', value: 90});
    s.render();
    const collapse = pick(s.optical.latest);
    const camCollapse = s.scene.view.snapshot();
    s.applyInput({type: 'knob', key: 'meanCollapse', value: 0});
    s.render();
    const restored = pick(s.optical.latest);
    const camRestored = s.scene.view.snapshot();
    return {base, collapse, restored, camBase, camCollapse, camRestored, tick: s.tape.s.tick};
  });
  assert.equal(measured.tick, 360);
  assert.deepEqual(measured.camBase, measured.camCollapse, '基线/坍缩必须同机位');
  assert.deepEqual(measured.camBase, measured.camRestored, '恢复后必须同机位');
  assert(measured.base.meanCollapse === 0 && measured.collapse.meanCollapse === 90);
  assert(measured.base.blankPct >= 65, `默认低明度留白应 ≥65%，实测 ${measured.base.blankPct.toFixed(2)}%`);
  assert(measured.base.blankPct - measured.collapse.blankPct > 20, '均值坍缩应使低明度留白下降超过 20 个百分点');
  assert(measured.collapse.centroidL - measured.base.centroidL > 10, '均值坍缩应使直方图重心右移超过 10 L*');
  assert(measured.collapse.contrast < measured.base.contrast, '均值坍缩应降低 Y 分位对比');
  assert(measured.base.hist.length === 32 && measured.base.samples === 14400);
  // 三态：game / dissolve / xray，同一步、同一机位
  const states = [];
  const shot = async (name, stateSpec) => {
    await page.evaluate((spec) => {
      const s = window.shell;
      if (spec.mode) s.applyInput({type: 'mode', value: spec.mode});
      if (spec.xray != null) s.state.xray = spec.xray;
      Object.assign(s.state, {channel: 'pbr', plane: false, xray: !!spec.xray, capture: true, quality: 'high'});
      s.render();
    }, stateSpec);
    await page.waitForTimeout(70);
    const buf = await page.screenshot({type: 'png', timeout: 240000});
    assert.equal(buf.readUInt32BE(16), 3840); assert.equal(buf.readUInt32BE(20), 2160);
    await writeFile(path.join(evidenceDir, name + '.png'), buf);
    const data = await page.evaluate(() => {
      const s = window.shell, cam = s.scene.view.snapshot();
      return {tick: s.tape.s.tick, mode: s.state.mode, xray: s.state.xray, cam,
        guide: getComputedStyle(document.getElementById('b01-guides')).display,
        label: s.scene.label, optical: s.optical.latest ? {blankPct: s.optical.latest.blankPct, centroidL: s.optical.latest.centroidL, contrast: s.optical.latest.contrast, deltaL: s.optical.latest.deltaL, hist: s.optical.latest.hist, tick: s.optical.latest.tick, mode: s.optical.latest.mode, xray: s.optical.latest.xray} : null};
    });
    data.name = name; data.sha256 = sha(buf); data.bytes = buf.length;
    states.push({name, ...data, path: 'evidence/' + name + '.png', buffer: buf});
    // 1600×900 WebP 预览（用浏览器自身把 4K 帧缩为 1600）
    const b64 = buf.toString('base64');
    const webp = await page.evaluate(async (src) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + src; await img.decode();
      const c = document.createElement('canvas'); c.width = 1600; c.height = 900;
      c.getContext('2d').drawImage(img, 0, 0, 1600, 900);
      return c.toDataURL('image/webp', 0.9);
    }, b64);
    await mkdir(path.join(assetDir, 'previews'), {recursive: true});
    await writeFile(path.join(assetDir, 'previews', name + '.webp'), Buffer.from(webp.split(',')[1], 'base64'));
  };
  await shot('game', {mode: 'game', xray: false});
  await shot('dissolve', {mode: 'dissolve', xray: false});
  await shot('xray', {mode: 'scene', xray: true});
  for (const f of states) assert.deepEqual(f.cam, states[0].cam, '三态相机必须相同');
  for (const f of states) {
    assert.equal(f.tick, 360); assert.equal(f.cam.pos.length, 3);
    if (f.name === 'xray') { assert.equal(f.guide, 'block'); assert.equal(f.xray, true); }
    else { assert.equal(f.guide, 'none'); assert.equal(f.xray, false); }
    if (f.name === 'dissolve') assert.equal(f.mode, 'dissolve'); else if (f.name === 'xray') assert.equal(f.mode, 'scene'); else assert.equal(f.mode, 'game');
  }
  metricsData = {
    caseId: CASE_ID, method: '真实 WebGPU/WebGL 画布下采样至 160×90 后按 WCAG 2.2 相对亮度与 CIELAB L* 计算；DOM 题签不计入像素。',
    probe: {width: PROBE_W, height: PROBE_H, blankThresholdL: BLANK_L},
    renderer: prep.label, assetSource: prep.source, tick: 360, capturedAt: new Date().toISOString(),
    baseline: measured.base, collapse: measured.collapse,
  };
  await writeFile(path.join(assetDir, 'optical-metrics.json'), JSON.stringify(metricsData, null, 2) + '\n');
  await writeFile(path.join(evidenceDir, 'optical-metrics.json'), JSON.stringify(metricsData, null, 2) + '\n');
  for (const s of states) delete s.buffer;
  captureData = {
    caseId: CASE_ID, capturedAt: new Date().toISOString(), tick: 360, renderer: prep.label, assetSource: prep.source,
    viewport: [3840, 2160], camera: states[0].cam, cameraSameAcrossStates: true, modeNote: 'game / dissolve / xray 共用同一相机快照',
    frames: states, measuredAt: measured.tick,
  };
  await writeFile(path.join(evidenceDir, 'capture.json'), JSON.stringify(captureData, null, 2) + '\n');
  await assertClean(sink, '4K 试片');
  await ctx.close();
  return {label: prep.label, baselineBlank: measured.base.blankPct, collapseBlank: measured.collapse.blankPct, baselineCentroid: measured.base.centroidL, collapseCentroid: measured.collapse.centroidL};
}

// ──────────────────────────────────────────────────────────────
// 浏览器：原理页、工作台、后端、重挂、移动端
// ──────────────────────────────────────────────────────────────
async function testExplainer() {
  if (!metricsData) metricsData = await json('assets/optical-metrics.json');
  const {ctx, page, sink} = await newPage(1440, 1000);
  await page.goto(new URL('works/B-01/explainer.html', url).href, {waitUntil: 'domcontentloaded'});
  await page.waitForFunction(() => document.querySelectorAll('#sample-body tr').length > 0, null, {timeout: 60000});
  await page.waitForFunction(() => {
    const el = document.getElementById('base-blank'); return el && el.textContent.trim() !== '—';
  }, null, {timeout: 30000}).catch(() => { throw Error('explainer 未能读取 assets/optical-metrics.json；请先运行默认验收生成实测数据'); });
  const brand = await page.locator('.brand span').first().textContent();
  assert.equal(brand.trim(), '格物工坊');
  // polarimeter
  await page.evaluate(() => {
    for (const [id, v] of [['ee', 1], ['path', 1], ['conc', .2]]) { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input', {bubbles: true})); }
  });
  assert.equal((await page.locator('#alpha-out').textContent()).trim(), '+2.40°');
  await page.evaluate(() => { const el = document.getElementById('ee'); el.value = -1; el.dispatchEvent(new Event('input', {bubbles: true})); });
  assert.equal((await page.locator('#alpha-out').textContent()).trim(), '−2.40°');
  await page.selectOption('#step-size', '0.5');
  assert.equal(await page.locator('#sample-body tr').count(), 5);
  await page.evaluate(() => {
    const step = document.getElementById('step-size'); step.value = '0.25'; step.dispatchEvent(new Event('change', {bubbles: true}));
    for (const [id, v] of [['ee', .35], ['path', 1], ['conc', .2]]) { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input', {bubbles: true})); }
  });
  // stress
  assert.equal((await page.locator('#stress-out').textContent()).trim(), '99.2 MPa');
  await page.evaluate(() => { const el = document.getElementById('delta-t'); el.value = 800; el.dispatchEvent(new Event('input', {bubbles: true})); });
  assert.equal((await page.locator('#stress-out').textContent()).trim(), '122.1 MPa');
  // luminance calculator
  await page.evaluate(() => {
    for (const [id, v] of [['lum-low', 10], ['lum-high', 90]]) { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input', {bubbles: true})); }
  });
  const lum = (await page.locator('#lum-values').textContent()).trim();
  assert(lum.includes('ΔL* = 80.0'), '亮度计算 ΔL* 应为 80.0，实际 ' + lum);
  assert(lum.includes('Y 对比 = '), '亮度计算应显示 Y 对比');
  // prediction：先确保未选时提示，再选择正确项
  await page.click('#prediction-form button');
  assert((await page.locator('#prediction-result').textContent()).includes('先选一个预测'));
  await page.check('input[name="prediction"][value="b"]');
  await page.click('#prediction-form button');
  await page.waitForTimeout(120);
  assert((await page.locator('#prediction-result').textContent()).includes('与实测一致'));
  assert.equal(await page.locator('#prediction-data table tbody tr').count(), 4);
  assert(await page.locator('#prediction-data').isVisible());
  // Images and actual metrics
  const imgs = await page.evaluate(() => [...document.querySelectorAll('img[data-soft]')].map((img) => ({src: img.getAttribute('src'), ok: img.complete && img.naturalWidth > 0})));
  assert(imgs.length >= 4, '原理页应使用 4 张预览图');
  for (const im of imgs) assert(im.ok, '原理页图片未加载：' + im.src);
  const hist = await page.evaluate(() => ['hist-base', 'hist-collapse'].map((id) => { const c = document.getElementById(id); return [c.width, c.height]; }));
  for (const [w, h] of hist) assert(w > 300 && h > 100, '直方图画布未按真实像素绘制');
  const metricsShown = await page.locator('#base-blank').textContent();
  const mb = Number(metricsShown.replace(/[^0-9.]/g, ''));
  assert(Math.abs(mb - metricsData.baseline.blankPct) < 0.06, '页面实测数值与 JSON 不一致');
  // mobile layout smoke for this very long page
  await page.setViewportSize({width: 390, height: 844}); await page.waitForTimeout(300);
  const m = await page.evaluate(() => ({sw: document.documentElement.scrollWidth, iw: innerWidth}));
  assert(m.sw <= m.iw + 1, `explainer 移动端横向溢出 ${m.sw}/${m.iw}`);
  await assertClean(sink, 'explainer');
  await ctx.close();
  return {brand, images: imgs.length, sampleRows: 9, prediction: 'measured-consistent'};
}

async function testWebglCore() {
  const {ctx, page, sink} = await newPage(1440, 1000);
  const info = await openLive(page, 'webgl');
  assert.equal(info.label, 'WebGL2 · GLSL');
  assert(info.source.includes('Draco'));
  assert.equal(info.canvasCount, 1);
  await page.waitForFunction(() => window.shell.optical?.latest?.samples === 14400, null, {timeout: 30000});
  const tri = await page.evaluate(() => {
    let n = 0; const root = window.shell.scene.model.root, runtime = root.getObjectByName('RuntimeStage');
    root.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      let p = o, extra = false; while (p) { if (p === runtime) { extra = true; break; } p = p.parent; }
      if (extra) return;
      const g = o.geometry; n += (g.index ? g.index.count : g.getAttribute('position').count) / 3;
    });
    return n;
  });
  assert.equal(tri, manifest.triangles, '浏览器中 GLB 三角面总数应与清单一致');
  const physical = await page.evaluate((supports) => {
    const root = window.shell.scene.model.root, runtime = root.getObjectByName('RuntimeStage');
    root.updateWorldMatrix(true, true);
    const underRuntime = (o) => { for (let p = o; p; p = p.parent) if (p === runtime) return true; return false; };
    const underSupport = (o) => { for (let p = o; p; p = p.parent) if (supports.includes(p.name)) return p.name; return null; };
    let glbMeshes = 0, orphans = [];
    const normals = [];
    root.traverse((o) => {
      if (!o.isMesh || underRuntime(o)) return;
      glbMeshes++;
      if (!underSupport(o)) orphans.push(o.name);
      const g = o.geometry; if (!g?.index || !g.attributes.normal) return;
      const pos = g.attributes.position, nor = g.attributes.normal, idx = g.index;
      let signed = 0, areaSum = 0, negArea = 0;
      for (let i = 0; i < idx.count; i += 3) {
        const ia = idx.getX(i), ib = idx.getX(i + 1), ic = idx.getX(i + 2);
        const ax = pos.getX(ia), ay = pos.getY(ia), az = pos.getZ(ia);
        const bx = pos.getX(ib), by = pos.getY(ib), bz = pos.getZ(ib);
        const cx = pos.getX(ic), cy = pos.getY(ic), cz = pos.getZ(ic);
        const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const len = Math.hypot(nx, ny, nz); if (!len) continue;
        const area = len / 2;
        const mx = nor.getX(ia) + nor.getX(ib) + nor.getX(ic), my = nor.getY(ia) + nor.getY(ib) + nor.getY(ic), mz = nor.getZ(ia) + nor.getZ(ib) + nor.getZ(ic);
        const ml = Math.hypot(mx, my, mz); if (!ml) continue;
        const d = (nx * mx + ny * my + nz * mz) / (len * ml);
        signed += d * area; areaSum += area; if (d < -0.05) negArea += area;
      }
      if (areaSum > 0) normals.push({name: o.name, mean: signed / areaSum, negPct: negArea / areaSum * 100});
    });
    const ymin = (group) => {
      let min = Infinity;
      group.traverse((o) => {
        if (!o.isMesh || !o.geometry) return;
        const e = o.matrixWorld.elements, p = o.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
          const wy = e[1] * x + e[5] * y + e[9] * z + e[13];
          if (wy < min) min = wy;
        }
      });
      return min;
    };
    const mins = {};
    for (const name of supports) { const o = root.getObjectByName(name); mins[name] = o ? ymin(o) : null; }
    normals.sort((a, b) => a.mean - b.mean);
    return {glbMeshes, orphans, normals: normals.slice(0, 6), minNormal: normals[0]?.mean, maxNegPct: Math.max(...normals.map((x) => x.negPct)), mins};
  }, manifest.supports);
  assert.equal(physical.glbMeshes, manifest.primitives, 'GLB 非运行时网格数');
  assert.equal(physical.orphans.length, 0, 'GLB 存在不属于支撑组的网格：' + physical.orphans.slice(0, 8).join(','));
  assert(physical.minNormal > 0.5 && physical.maxNegPct < 0.5, 'GLB 法线朝向不一致：' + JSON.stringify(physical.normals.slice(0, 3)));
  const support = physical.mins;
  assert(support.Altar < -0.088 && support.Altar > -0.092, '玄武岩台基座浮空');
  for (const n of ['CeladonVase', 'Polarimeter', 'TartrateSpecimen']) assert(Math.abs(support[n]) < 0.003, n + ' 接地异常 ' + support[n]);
  for (const n of ['QuartzL', 'QuartzR']) assert(support[n] > 0.065 && support[n] < 0.078, n + ' 未落在样品台 ' + support[n]);
  await page.evaluate(() => window.shell.suspend(true));
  const initial = await page.evaluate(() => ({
    profilerOpen: !document.getElementById('profiler').hidden,
    wave: [document.getElementById('wave').width, document.getElementById('wave').height],
    measure: document.getElementById('measure').textContent,
    gate: getComputedStyle(document.getElementById('b01-guides')).display,
    ee: document.getElementById('b01-ee')?.textContent, alpha: document.getElementById('b01-alpha')?.textContent,
    soundButtons: [...document.querySelectorAll('#b01-sounds button')].map((b) => b.textContent),
    labels: {strike: document.getElementById('strike').textContent.trim(), header: document.querySelector('#knobs > h3')?.textContent.trim()},
  }));
  assert(initial.profilerOpen, '默认应打开真实像素分析器');
  assert(initial.measure.includes('留白') && initial.measure.includes('ΔL*'), '分析器未显示真实读数');
  assert(initial.wave[0] > 100 && initial.wave[1] > 40);
  assert.equal(initial.gate, 'none');
  assert(initial.soundButtons.includes('青瓷泛音') && initial.soundButtons.includes('晶格压电'));
  // pause / single step 2×H
  await page.click('#pause'); const t0 = await page.evaluate(() => window.shell.tape.s.tick);
  await page.click('#step'); await page.waitForTimeout(30);
  const afterStep = await page.evaluate(() => ({tick: window.shell.tape.s.tick, running: window.shell.clock.running}));
  assert.equal(afterStep.tick - t0, 2); assert.equal(afterStep.running, false);
  // xray
  await page.click('#xray'); await page.evaluate(() => window.shell.render());
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('b01-guides')).display), 'block');
  assert.equal(await page.evaluate(() => window.shell.scene.model.overlay.getObjectByName('B01_XRay3D').visible), true);
  await page.click('#xray');
  // mode dissolve
  await page.click('[data-mode="dissolve"]'); await page.evaluate(() => window.shell.render());
  assert.equal(await page.evaluate(() => window.shell.scene.model.meta.latticeRoot.visible), true);
  await page.evaluate(() => window.shell.applyInput({type: 'mode', value: 'scene'}));
  // recipes (DOM change events)
  for (const [name, expect] of [
    ['baseline', (v) => v.meanCollapse === 0], ['quiet', (v) => v.keyAzimuthDeg === 116 && v.meanCollapse === 0],
    ['clean', (v) => v.chiralityBias === 1 && v.ambientSuppress === .93], ['cut', (v) => v.radius === .14],
    ['collapse', (v) => v.meanCollapse === 92 && v.ambientSuppress === .36],
  ]) {
    const state = await page.evaluate((n) => {
      const sel = document.getElementById('recipe'); sel.value = n; sel.dispatchEvent(new Event('change', {bubbles: true}));
      return {values: {...window.shell.tape.values}, mode: window.shell.state.mode};
    }, name);
    assert(expect(state.values), '配方 ' + name + ' 数值不符');
    if (name === 'cut') assert.equal(state.mode, 'dissolve'); else assert.equal(state.mode, 'game');
  }
  // knobs: UI slider max then reset for the six headline controls
  for (const key of ['keyElevationDeg', 'keyAzimuthDeg', 'glazeRoughness', 'ambientSuppress', 'chiralityBias', 'meanCollapse']) {
    const d = defs[key];
    const vals = await page.evaluate(({key, max, def}) => {
      const input = document.getElementById('knob-' + key);
      if (!input) throw Error('未找到控件 knob-' + key);
      input.value = max; input.dispatchEvent(new Event('input', {bubbles: true}));
      const maxVal = window.shell.tape.values[key];
      input.value = def; input.dispatchEvent(new Event('input', {bubbles: true}));
      return {maxVal, defVal: window.shell.tape.values[key], hash: decodeURIComponent(location.hash.slice(3))};
    }, {key, max: d.max, def: d.default});
    assert.equal(vals.maxVal, d.max); assert.equal(vals.defVal, d.default);
    const hp = JSON.parse(vals.hash); assert.equal(hp.caseId, CASE_ID);
  }
  // chirality readout
  await page.evaluate(() => {
    const input = document.getElementById('knob-chiralityBias'); input.value = 1; input.dispatchEvent(new Event('input', {bubbles: true}));
    window.shell.render();
  });
  await page.waitForTimeout(230);
  assert.equal((await page.locator('#b01-alpha').textContent()).trim(), '+2.40°');
  await page.evaluate(() => {
    const input = document.getElementById('knob-chiralityBias'); input.value = 0.35; input.dispatchEvent(new Event('input', {bubbles: true}));
  });
  // scanning knob and mode via DOM
  await page.evaluate(() => { const el = document.getElementById('knob-radius'); el.value = 0.22; el.dispatchEvent(new Event('input', {bubbles: true})); });
  const scan = await page.evaluate(() => ({mode: window.shell.state.mode, radius: window.shell.tape.values.radius}));
  assert.equal(scan.mode, 'dissolve'); assert.equal(scan.radius, .22);
  await page.evaluate(() => window.shell.render());
  assert.equal(await page.evaluate(() => window.shell.scene.model.meta.latticeRoot.visible), true);
  await page.evaluate(() => { window.shell.applyInput({type: 'mode', value: 'scene'}); window.shell.render(); });
  assert.equal(await page.evaluate(() => window.shell.scene.model.meta.latticeRoot.visible), false);
  // channels
  for (const ch of ['wire', 'albedo', 'normal', 'roughness', 'ao', 'pbr']) {
    await page.evaluate((ch) => { const el = document.getElementById('channel'); el.value = ch; el.dispatchEvent(new Event('change', {bubbles: true})); window.shell.render(); }, ch);
    const out = await page.evaluate(() => ({calls: window.shell.metrics.calls, tri: window.shell.metrics.tri}));
    assert(out.calls > 0, '通道 ' + ch + ' 没有真实绘制');
    if (ch !== 'wire') assert(out.tri > 0, '通道 ' + ch + ' 没有真实三角面绘制');
    if (ch === 'wire') assert.equal(await page.evaluate(() => window.shell.scene.model.root.getObjectByName('DarkroomBackdrop').visible), false);
  }
  // node selection
  await page.fill('#search', 'VaseBody'); await page.waitForTimeout(80);
  await page.click('[data-node="VaseBody"] .name'); await page.waitForTimeout(80);
  assert(await page.locator('#selection').isVisible());
  await page.click('#selection .nodeTitle button');
  await page.waitForTimeout(50);
  // snapshot / restore and timeline seek (after baseline reset)
  const basePreset = await json('examples/preset.json');
  const timeline = await page.evaluate((basePreset) => {
    const s = window.shell;
    s.applyInput({type: 'mode', value: 'scene'});
    s.suspend(true);
    s.loadPreset(structuredClone(basePreset));
    for (let i = 0; i < 100; i++) s.step();
    const before = s.tape.s.tick; s.applyInput({type: 'seek', tick: 40});
    const seeked = s.tape.s.tick; s.applyInput({type: 'step'}); const stepped = s.tape.s.tick;
    const snap = s.snapshot(); for (let i = 0; i < 7; i++) s.step();
    s.restore(snap);
    return {before, seeked, stepped, restored: s.tape.s.tick, lastWall: typeof s.tape.s.time};
  }, basePreset);
  assert.equal(timeline.seeked, 40); assert.equal(timeline.stepped, 42); assert.equal(timeline.restored, 42);
  // audio synthetic buttons (real user gesture via click)
  await page.evaluate(() => { const details = document.getElementById('soundPanel'); if (details) details.open = true; });
  await page.click('#audio');
  await page.waitForFunction(() => window.shell.scene.audio.enabled === true, null, {timeout: 15000});
  await page.click('#b01-sounds button:first-child');
  await page.click('#b01-sounds button:last-child');
  const audio = await page.evaluate(() => ({enabled: window.shell.scene.audio.enabled, state: window.shell.scene.audio.ctx?.state}));
  assert.equal(audio.enabled, true); assert(audio.state === 'running');
  await assertClean(sink, 'WebGL 工作台');
  await ctx.close();
  return {triangles: tri, label: info.label, source: info.source, initial, audio,
    supports: physical.mins, normalMinMean: physical.minNormal, normalMaxNegPct: physical.maxNegPct};
}

async function testBackends() {
  const out = {};
  const {ctx, page, sink} = await newPage(1440, 1000);
  // 直接请求 webgpu：若设备开放 WebGPU，底座应实际启用；否则按浏览器能力记录跳过。
  const info = await openLive(page, 'webgpu');
  const hasGpu = await page.evaluate(() => !!navigator.gpu);
  if (hasGpu) {
    assert.equal(info.label, 'WebGPU · TSL', '设备开放 WebGPU 时必须实际启用 WebGPU · TSL');
    await page.evaluate(() => { window.shell.suspend(true); });
    await page.click('#xray'); await page.evaluate(() => window.shell.render());
    await page.click('[data-mode="dissolve"]'); await page.evaluate(() => window.shell.render());
    assert.equal(await page.evaluate(() => window.shell.scene.model.meta.latticeRoot.visible), true);
    await assertClean(sink, 'WebGPU');
    out.webgpu = {label: info.label, tri: await page.evaluate(() => window.shell.metrics.tri)};
  } else {
    assert(info.label.includes('WebGL'), '无 WebGPU 时应回退到 WebGL');
    report.skipped.push('WebGPU：当前浏览器未开放 navigator.gpu；WebGL2 与 nodes 路径仍已实测');
    out.webgpu = {skipped: true};
  }
  await page.close();
  const p2 = await ctx.newPage(); p2.setDefaultTimeout(180000); const s2 = {errors: [], warnings: [], page: p2}; watch(p2, s2);
  const n = await openLive(p2, 'nodes');
  assert.equal(n.label, 'WebGL2 · TSL');
  await p2.evaluate(() => { window.shell.suspend(true); window.shell.applyInput({type: 'mode', value: 'dissolve'}); window.shell.render(); });
  assert.equal(await p2.evaluate(() => window.shell.scene.model.overlay.getObjectByName('B01_XRay3D')?.visible === false), true);
  await assertClean(s2, 'WebGL2 TSL');
  out.nodes = {label: n.label, tri: await p2.evaluate(() => window.shell.metrics.tri)};
  await p2.close();
  const p3 = await ctx.newPage(); p3.setDefaultTimeout(180000); const s3 = {errors: [], warnings: [], page: p3}; watch(p3, s3);
  const p = await openLive(p3, 'webgl', true);
  assert(p.source.includes('同源参数化'), 'procedural 必须标明同源参数化');
  assert.equal(await p3.evaluate(() => !!window.shell.scene.model.root.getObjectByName('VaseBody')), true);
  await p3.evaluate(() => { window.shell.suspend(true); window.shell.applyInput({type: 'mode', value: 'dissolve'}); window.shell.render(); });
  await assertClean(s3, 'procedural');
  out.procedural = {source: p.source, label: p.label, tri: await p3.evaluate(() => window.shell.metrics.tri)};
  await p3.close();
  await ctx.close();
  out.gpu = hasGpu;
  return out;
}

async function testRemounts() {
  const {ctx, page, sink} = await newPage(1280, 800);
  await openLive(page, 'webgl');
  await page.evaluate(() => window.shell.suspend(true));
  const results = [];
  for (let i = 0; i < 10; i++) {
    const r = await page.evaluate(async () => {
      const old = window.shell;
      await window.remount();
      const fresh = window.shell;
      fresh.suspend(true);
      const tick0 = fresh.tape.s.tick; fresh.applyInput({type: 'step'}); const tick1 = fresh.tape.s.tick;
      const audioState = old.scene.audio.ctx ? old.scene.audio.ctx.state : 'none';
      return {
        i: 0, oldAborted: old.controller.signal.aborted, oldReady: old.ready,
        oldChildren: old.scene.scene.children.length, oldCanvasConnected: old.scene.canvas.isConnected,
        audioState, voices: old.scene.audio.voices?.size ?? 0, stageCanvases: document.querySelectorAll('#stage canvas').length,
        freshReady: fresh.ready, freshLabel: fresh.scene.label, step: tick1 - tick0, guideCount: document.querySelectorAll('#b01-guides').length,
      };
    });
    r.i = i + 1;
    assert(r.oldAborted && r.oldReady === false, '旧 shell 未停止');
    assert.equal(r.oldChildren, 0, '旧场景未清空');
    assert.equal(r.oldCanvasConnected, false, '旧画布未移除');
    assert(['closed', 'none', 'running'].includes(r.audioState) ? r.audioState !== 'running' : true, '旧 AudioContext 未关闭');
    assert.equal(r.voices, 0); assert.equal(r.stageCanvases, 1); assert.equal(r.guideCount, 1);
    assert.equal(r.freshReady, true); assert.equal(r.freshLabel, 'WebGL2 · GLSL'); assert.equal(r.step, 2);
    results.push(r);
  }
  await page.evaluate(() => window.shell.suspend(true));
  await assertClean(sink, '十次重挂');
  await ctx.close();
  return {cycles: results.length, last: results[results.length - 1]};
}

async function testMobile() {
  const {ctx, page, sink} = await newPage(390, 844);
  const info = await openLive(page, 'webgl');
  await page.waitForTimeout(400);
  const m = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth, iw: innerWidth, vh: document.getElementById('viewport').clientHeight,
    brandFont: getComputedStyle(document.querySelector('.brand')).fontSize,
    guide: getComputedStyle(document.getElementById('b01-guides')).display,
    meter: document.getElementById('b01-meters').getBoundingClientRect().width,
    caption: getComputedStyle(document.getElementById('b01-caption')).display,
  }));
  assert(m.sw <= m.iw + 1, `工作台移动端横向溢出 ${m.sw}/${m.iw}`);
  assert(m.vh > 180, '移动端视口过小'); assert(m.meter <= 260, '光学仪表在移动端过宽');
  assert.equal(m.caption, 'none'); assert.equal(m.guide, 'none');
  await assertClean(sink, '移动端');
  const out = {label: info.label, ...m};
  await ctx.close();
  return out;
}

// ──────────────────────────────────────────────────────────────
// 运行
// ──────────────────────────────────────────────────────────────
let exitBrowser = null;
try {
  if (!unitOnly) {
    await loadPlaywright();
    const args = ['--ignore-gpu-blocklist', '--enable-unsafe-webgpu'];
    if (software) args.push('--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--enable-features=Vulkan', '--use-vulkan=swiftshader');
    else if (process.platform === 'darwin') args.push('--use-angle=metal');
    browser = await chromium.launch({executablePath: process.env.CHROME_PATH || undefined, headless: true, args});
    if (!quick && !captureOnly) {
      await check('三态 4K 试片、同机位与均值坍缩实测', async () => {
        const cap = await captureStills();
        // 捕捉过程会生成 assets/optical-metrics.json，随后检查解释页数据与生成物。
        const p = await json('assets/optical-metrics.json');
        assert.equal(p.caseId, CASE_ID); assert.equal(p.probe.width, PROBE_W); assert.equal(p.probe.height, PROBE_H);
        assert.equal(p.baseline.meanCollapse, 0); assert.equal(p.collapse.meanCollapse, 90);
        assert(p.baseline.blankPct - p.collapse.blankPct > 20);
        assert(p.collapse.centroidL - p.baseline.centroidL > 10);
        for (const name of ['game', 'dissolve', 'xray']) {
          const buf = await readFile(path.join(evidenceDir, name + '.png'));
          assert.equal(buf.readUInt32BE(16), 3840); assert.equal(buf.readUInt32BE(20), 2160);
          assert((await stat(path.join(assetDir, 'previews', name + '.webp'))).size > 1000);
        }
        const capFile = await json('evidence/capture.json');
        assert.equal(capFile.frames.length, 3); assert(capFile.frames.every((f) => f.tick === 360));
        return cap;
      });
    } else if (captureOnly) {
      await check('三态 4K 试片与均值坍缩实测（--capture-only）', async () => {
        const cap = await captureStills();
        for (const name of ['game', 'dissolve', 'xray']) {
          const buf = await readFile(path.join(evidenceDir, name + '.png'));
          assert.equal(buf.readUInt32BE(16), 3840); assert.equal(buf.readUInt32BE(20), 2160);
        }
        return cap;
      });
    }
    if (!captureOnly) {
      await check('原理实验页交互与实测数据', testExplainer);
      await check('WebGL2 工作台与真实读出', testWebglCore);
      if (!quick) {
        await check('WebGPU / WebGL2 TSL / 参数化降级', testBackends);
        await check('十次重挂与释放', testRemounts);
        await check('移动端布局冒烟', testMobile);
      } else {
        report.skipped.push('--quick：跳过 WebGPU/nodes/参数化、十次重挂与移动端冒烟');
      }
    }
  }
} finally {
  if (browser) await browser.close().catch(() => {});
}

// 在浏览器捕捉后，可选地复验生成的实测数据（--unit 时若存在也会检查）
await check('已生成实测数据与预览（如已运行浏览器验收）', async () => {
  const mp = path.join(assetDir, 'optical-metrics.json');
  if (!existsSync(mp)) {
    report.skipped.push('assets/optical-metrics.json 尚未生成：运行不带 --unit 的 verify 后生成');
    return {stale: 'not-generated'};
  }
  const m = await json('assets/optical-metrics.json');
  assert(m.baseline.blankPct - m.collapse.blankPct > 20, '实测留白下降不足');
  assert(m.collapse.centroidL - m.baseline.centroidL > 10, '实测重心未右移');
  assert.equal(m.baseline.hist.length, 32); assert.equal(m.baseline.hist.reduce((a, b) => a + b, 0), 14400);
  for (const name of ['game', 'dissolve', 'xray']) {
    const pv = path.join(assetDir, 'previews', name + '.webp');
    assert(existsSync(pv), '缺少预览 ' + name);
    assert.equal((await readFile(pv)).toString('ascii', 0, 4), 'RIFF');
  }
  if (existsSync(path.join(evidenceDir, 'game.png'))) {
    for (const name of ['game', 'dissolve', 'xray']) {
      const buf = await readFile(path.join(evidenceDir, name + '.png'));
      assert.equal(buf.readUInt32BE(16), 3840); assert.equal(buf.readUInt32BE(20), 2160);
    }
  }
  return {blankBase: Number(m.baseline.blankPct.toFixed(2)), blankCollapse: Number(m.collapse.blankPct.toFixed(2)), centroidBase: Number(m.baseline.centroidL.toFixed(2)), centroidCollapse: Number(m.collapse.centroidL.toFixed(2))};
});
for (const item of report.checks) if (item.status === '失败') report.errors.push({check: item.name, message: item.message});
report.ok = report.errors.length === 0;
report.generated = {opticalMetrics: existsSync(path.join(assetDir, 'optical-metrics.json')), previews: existsSync(path.join(assetDir, 'previews')),
  evidence4k: existsSync(path.join(evidenceDir, 'game.png'))};
const reportName = unitOnly ? 'unit.json' : quick ? 'quick.json' : captureOnly ? 'capture-only.json' : 'report.json';
await writeFile(path.join(evidenceDir, reportName), JSON.stringify(report, null, 2) + '\n');
await new Promise((resolve) => server.close(resolve));
console.log(`\n${report.checks.filter((c) => c.status === '通过').length}/${report.checks.length} 通过；写入 evidence/${reportName}`);
if (!report.ok) process.exitCode = 1;
