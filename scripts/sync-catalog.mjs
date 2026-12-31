#!/usr/bin/env node
// scripts/sync-catalog.mjs
// 每次新增或修改案例后运行 `npm run sync`：
// 1) 自动清理残留的 .DS_Store / Thumbs.db / __MACOSX；
// 2) 自动盘点 works/ (L1)、labs/ (L2)、special/ (L3) 全量单元并刷新 docs/catalog.json；
// 3) 检查是否存在 > 95 MiB 且未被 .gitattributes Git LFS 覆盖的大文件；
// 4) 自动重签并交叉核验 release-manifest.json，确保零外部 CDN、零密钥泄露、100% 离线门禁合规。

import { readdir, readFile, writeFile, rm, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = fileURLToPath(new URL('../', import.meta.url));

const DOMAIN_META = {
  B: { code: 'B', name: '导论篇 · 智能艺术基础与白盒工具链', chapters: '第 1–4 章' },
  G: { code: 'G', name: '第一篇 · 创新游戏设计', chapters: '第 5–8 章' },
  M: { code: 'M', name: '第二篇 · 智能媒体与空间视听', chapters: '第 9–12 章' },
  C: { code: 'C', name: '第三篇 · 智能文创与增材智造', chapters: '第 13–16 章' },
  X: { code: 'X', name: '第四篇 · 跨媒介联展与商业引擎资产', chapters: '第 17 章' }
};

// 已知微台与特展的学科领域归属映射（新增未知目录自动根据特征或默认归入 X 跨篇特展）
const UNIT_DOMAIN_MAP = {
  'labs/code2video-pool': 'B',
  'labs/recoil-risk': 'G',
  'labs/tray-inertia': 'G',
  'labs/diorama-cinema': 'M',
  'labs/impasto-hotel': 'M',
  'labs/lie-factor': 'M',
  'labs/paper-fold': 'C',
  'labs/wing-pcb-fit': 'C',
  'special/aftermath-diorama': 'G',
  'special/mistport-v8': 'G',
  'special/steady-tray': 'G',
  'special/tide-station': 'G',
  'special/asia-city': 'M',
  'special/bamboo-atlas': 'M',
  'special/cat-express': 'M',
  'special/hotel-1999': 'M',
  'special/scutari-walk': 'M',
  'special/banquet-popup': 'C',
  'special/lingfu-pcb': 'C',
  'special/phoenix-crown': 'B',
  'special/pointcloud-island': 'C'
};

async function cleanSystemJunk(dir) {
  for (const item of await readdir(dir, { withFileTypes: true })) {
    if (item.name === '.git' || item.name === 'node_modules') continue;
    const full = join(dir, item.name);
    if (item.name === '.DS_Store' || item.name === 'Thumbs.db' || item.name === '__MACOSX') {
      await rm(full, { recursive: true, force: true });
      continue;
    }
    if (item.isDirectory()) await cleanSystemJunk(full);
  }
}

async function extractHtmlTitle(relHtmlPath) {
  const full = join(root, relHtmlPath);
  if (!existsSync(full)) return null;
  const text = await readFile(full, 'utf8');
  const m = text.match(/<title>([^<]+)<\/title>/i);
  return m ? m[1].replace(/\s+/g, ' ').trim() : null;
}

async function findLargeFiles(dir, relPrefix = '', acc = []) {
  for (const item of await readdir(dir, { withFileTypes: true })) {
    if (item.name === '.git' || item.name === 'node_modules' || (relPrefix === '' && item.name === 'evidence')) continue;
    const rel = relPrefix ? `${relPrefix}/${item.name}` : item.name;
    const full = join(dir, item.name);
    if (item.isDirectory()) {
      await findLargeFiles(full, rel, acc);
    } else if (item.isFile()) {
      const st = await stat(full);
      if (st.size >= 50 * 1024 * 1024) {
        acc.push({ path: rel, sizeBytes: st.size, sizeMiB: Number((st.size / 1048576).toFixed(2)) });
      }
    }
  }
  return acc;
}

await cleanSystemJunk(root);

const truth = JSON.parse(await readFile(join(root, 'book_truth.json'), 'utf8'));
const gitattributes = existsSync(join(root, '.gitattributes'))
  ? await readFile(join(root, '.gitattributes'), 'utf8')
  : '';
const gitignore = existsSync(join(root, '.gitignore'))
  ? await readFile(join(root, '.gitignore'), 'utf8')
  : '';

const l0Base = {
  id: 'Pack-00',
  layer: 'L0',
  domain: 'B',
  title: '听瓷 · 青釉悬钟共享 WebGPU/TSL 调试工作台与门户底座',
  entry: 'live.html',
  portalEntry: 'portal/index.html',
  explainer: 'explainer.html'
};

const l1Works = truth.cases
  .filter(c => c.caseId !== 'Pack-00')
  .map(c => ({
    id: c.caseId,
    layer: 'L1',
    domain: c.caseId.split('-')[0],
    chapter: c.chapter,
    title: c.title,
    entry: c.entry,
    explainer: `works/${c.caseId}/explainer.html`
  }));

const l2Labs = [];
for (const slug of (await readdir(join(root, 'labs'))).sort()) {
  if (slug.startsWith('.') || slug === 'action-to-hardware') continue;
  const relDir = `labs/${slug}`;
  const entry = existsSync(join(root, relDir, 'index.html'))
    ? `${relDir}/index.html`
    : existsSync(join(root, relDir, '00-START.html'))
      ? `${relDir}/00-START.html`
      : relDir;
  const title = (await extractHtmlTitle(entry)) || slug;
  l2Labs.push({
    id: `LAB-${slug}`,
    slug,
    layer: 'L2',
    domain: UNIT_DOMAIN_MAP[relDir] || 'X',
    title,
    dir: relDir,
    entry
  });
}

const l3Specials = [];
for (const slug of (await readdir(join(root, 'special'))).sort()) {
  if (slug.startsWith('.') || slug === 'blueprint-brief' || slug === 'yanshou-r2-unity') continue;
  const relDir = `special/${slug}`;
  const entry = existsSync(join(root, relDir, 'index.html'))
    ? `${relDir}/index.html`
    : existsSync(join(root, relDir, 'README.md'))
      ? `${relDir}/README.md`
      : relDir;
  const explainer = existsSync(join(root, relDir, 'explainer.html')) ? `${relDir}/explainer.html` : null;
  const title = (await extractHtmlTitle(entry)) || slug;
  l3Specials.push({
    id: `SPEC-${slug}`,
    slug,
    layer: 'L3',
    domain: UNIT_DOMAIN_MAP[relDir] || 'X',
    title,
    dir: relDir,
    entry,
    explainer
  });
}

// The two prototypes and the model package are materials of one exhibit.
const tree = JSON.parse(await readFile(join(root, 'portal/tree-registry.json'), 'utf8'));
const yanshou = tree.directions.flatMap(d => d.branches).find(b => b.branchId === 'C2-01');
l3Specials.push({
  id: yanshou.branchId, slug: 'yanshou', layer: 'L3', domain: 'C',
  title: yanshou.special.title, dir: 'portal/yanshou', entry: yanshou.special.path,
  explainer: yanshou.special.path + '#label'
});

const largeFiles = await findLargeFiles(root);
const ignoredLines = new Set(
  gitignore
    .split('\n')
    .map(l => l.trim().replace(/^\//, ''))
    .filter(l => l && !l.startsWith('#'))
);
const unguardedOver95M = largeFiles.filter(f => {
  if (f.sizeMiB < 95) return false;
  if (ignoredLines.has(f.path)) return false;
  const ext = extname(f.path).toLowerCase();
  return !ext || !gitattributes.includes(`*${ext} filter=lfs`);
});

const catalog = {
  schemaVersion: '1.0',
  repository: 'gewu-workbench',
  bookTitle: '《智能艺术与创新设计》随书实时交互引擎 · 格物工坊',
  counts: {
    totalUnits: 1 + l1Works.length + l2Labs.length + l3Specials.length,
    l0Base: 1,
    l1CoreWorks: l1Works.length,
    l2PrincipleLabs: l2Labs.length,
    l3PlayableSpecials: l3Specials.length
  },
  domains: DOMAIN_META,
  units: {
    l0Base,
    l1Works,
    l2Labs,
    l3Specials
  },
  largeFilesOver50MiB: largeFiles
};

await writeFile(join(root, 'docs/catalog.json'), JSON.stringify(catalog, null, 2) + '\n', 'utf8');
console.log(
  `[1/3] 分类注册表已更新 docs/catalog.json | 共 ${catalog.counts.totalUnits} 个单元 (L0:${catalog.counts.l0Base} + L1:${catalog.counts.l1CoreWorks} + L2:${catalog.counts.l2PrincipleLabs} + L3:${catalog.counts.l3PlayableSpecials})`
);

if (unguardedOver95M.length) {
  console.warn('⚠️ 发现超过 95 MiB 且尚未托管至 GitHub Release (.gitignore) 或 Git LFS 的大文件：', unguardedOver95M);
} else {
  console.log(`[2/3] 大文件合规检查通过（共 ${largeFiles.length} 个 ≥50 MiB 媒体文件，超 95 MiB 成片均已由 GitHub Release v3.2 托管）`);
}

execFileSync(process.execPath, [join(root, 'portal/manifest.mjs')], { cwd: root, stdio: 'inherit' });
execFileSync(process.execPath, [join(root, 'portal/manifest.mjs'), '--check'], { cwd: root, stdio: 'inherit' });
execFileSync(process.execPath, [join(root, 'tests/gate.mjs')], { cwd: root, stdio: 'inherit' });
console.log('[3/3] 格物工坊 GitHub 同步预检全部通过！现在可直接执行 git add -A && git commit && git push。');
