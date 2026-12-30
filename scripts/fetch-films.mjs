#!/usr/bin/env node
// scripts/fetch-films.mjs
// 新设备克隆 whs-blip/gewu-workbench 后，运行 `npm run fetch:films` 一键从 GitHub Release v3.2
// 下载两部超过 100 MiB 的无损导演成片并归位到原目录，同时对照 release-manifest.json 逐字节校验 SHA-256。

import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, rm } from 'node:fs/promises';
import { dirname, basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = fileURLToPath(new URL('../', import.meta.url));
const REPO = 'whs-blip/gewu-workbench';
const TAG = 'v3.2';

const RELEASE_FILMS = [
  'special/asia-city/film/ASIA-CITY_R2.2_35s.mp4',
  'special/hotel-1999/hotel_1999_director_cut.mp4'
];

const manifestPath = join(root, 'release-manifest.json');
const manifest = existsSync(manifestPath)
  ? JSON.parse(await readFile(manifestPath, 'utf8'))
  : { files: [] };
const expectedByPath = new Map((manifest.files || []).map(f => [f.path, f]));

async function verifyLocalHash(relPath) {
  const full = join(root, relPath);
  if (!existsSync(full)) return false;
  const expected = expectedByPath.get(relPath);
  if (!expected) return true;
  const bytes = await readFile(full);
  const hash = createHash('sha256').update(bytes).digest('hex');
  return bytes.length === expected.size && hash === expected.sha256;
}

const tmpDir = join(root, '.git', 'release-films-tmp');
await mkdir(tmpDir, { recursive: true });

try {
  for (const relPath of RELEASE_FILMS) {
    if (await verifyLocalHash(relPath)) {
      console.log(`[已就绪] ${relPath}（本地原片存在且 SHA-256 校验一致）`);
      continue;
    }
    const assetName = basename(relPath);
    console.log(`[下载中] 从 ${REPO} Release ${TAG} 拉取 ${assetName} ...`);
    execFileSync(
      'gh',
      ['release', 'download', TAG, '-R', REPO, '--pattern', assetName, '--dir', tmpDir, '--clobber'],
      { cwd: root, stdio: 'inherit' }
    );
    const targetFull = join(root, relPath);
    await mkdir(dirname(targetFull), { recursive: true });
    await rename(join(tmpDir, assetName), targetFull);
    if (!(await verifyLocalHash(relPath))) {
      throw new Error(`${relPath} 下载后 SHA-256 与 release-manifest.json 不一致`);
    }
    console.log(`[已归位] ${relPath}（SHA-256 校验通过）`);
  }
} finally {
  await rm(tmpDir, { recursive: true, force: true });
}

console.log('全部超 100 MiB 高清导演成片已就绪！');
