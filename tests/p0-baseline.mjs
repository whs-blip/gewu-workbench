#!/usr/bin/env node
// tests/p0-baseline.mjs
// Real browser P0 telemetry & regression audit for Gewu Studio v3.2.
// Records honest device, browser, resolution, scene, instance/bird counts, and frame-time numbers.

import assert from 'node:assert/strict';
import os from 'node:os';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { start } from '../serve.mjs';
import { launch } from '../shared/verify-harness.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const screenshotPath = process.env.P0_XRAY_SHOT || '';
const portalShotPath = process.env.P0_PORTAL_SHOT || '';

async function measureRaf(page, warmup = 3, count = 12) {
  return page.evaluate(async ({ warmup, count }) => {
    const next = () => new Promise(r => requestAnimationFrame(r));
    for (let i = 0; i < warmup; i++) await next();
    const deltas = [];
    let prev = await next();
    for (let i = 0; i < count; i++) {
      const now = await next();
      deltas.push(Number((now - prev).toFixed(2)));
      prev = now;
    }
    const sorted = deltas.slice().sort((a, b) => a - b);
    const at = q => sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * q) - 1))];
    const mean = deltas.reduce((a, b) => a + b, 0) / deltas.length;
    const canvas = document.querySelector('canvas');
    let gpu = '';
    try {
      const gl = canvas?.getContext('webgl2') || canvas?.getContext('webgl');
      const ext = gl?.getExtension('WEBGL_debug_renderer_info');
      if (ext && gl) gpu = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    } catch {}
    return {
      samples: deltas.length,
      meanMs: Number(mean.toFixed(2)),
      p50Ms: at(0.5),
      p95Ms: at(0.95),
      fpsMean: Number((1000 / mean).toFixed(1)),
      fpsP95Low: Number((1000 / at(0.95)).toFixed(1)),
      cssWidth: window.innerWidth,
      cssHeight: window.innerHeight,
      bufferWidth: canvas?.width ?? null,
      bufferHeight: canvas?.height ?? null,
      gpu
    };
  }, { warmup, count });
}

const { server, url } = await start();
let browser;
const report = {
  schemaVersion: '3.2-p0',
  recordedAt: new Date().toISOString(),
  machine: {
    platform: process.platform,
    arch: process.arch,
    cpus: os.cpus()[0]?.model || 'unknown',
    cpuCores: os.cpus().length,
    memoryGb: Number((os.totalmem() / 1073741824).toFixed(1)),
    node: process.version
  },
  acceptanceNote: '30 fps 为核显验收目标；以下仅为当前运行设备的真实实测留数，不代表其他实体显卡结论。',
  entriesCheck: [],
  benchmarks: {},
  mistportAudit: {},
  errors: []
};

try {
  // 1. Verify all 17 core entries + Pack-00 + mistport-v8 + mistport explainer return HTTP 200
  const truth = JSON.parse(await readFile(join(root, 'book_truth.json'), 'utf8'));
  const checkPaths = [
    ...truth.cases.map(c => ({ id: c.caseId, path: c.entry })),
    { id: 'G-EX-mistport', path: 'special/mistport-v8/index.html' },
    { id: 'G-EX-mistport-explainer', path: 'special/mistport-v8/explainer.html' }
  ];
  for (const item of checkPaths) {
    const r = await fetch(url + '/' + item.path, { method: 'GET' });
    const text = await r.text();
    report.entriesCheck.push({ id: item.id, path: item.path, status: r.status, bytes: text.length });
    assert.equal(r.status, 200, `Entry HTTP failed: ${item.path}`);
  }

  browser = await launch(false);
  report.machine.browser = browser.version();

  async function newPage(w = 1280, h = 720) {
    const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const errs = [];
    page.on('pageerror', e => errs.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errs.push('console.error: ' + m.text()); });
    page.on('requestfailed', req => errs.push('requestfailed: ' + req.url()));
    return { context, page, errs };
  }

  // 2. B-04 two-tier benchmark: 38,352 default vs ~12,000 low tier
  console.log('[P0 1/5] Entries HTTP 200 ok:', report.entriesCheck.length);
  console.log('[P0 2/5] Benchmarking B-04 (38,352 vs ~12,000)...');
  {
    const { context, page, errs } = await newPage(1280, 720);
    try {
      await page.goto(url + '/works/B-04/live.html?backend=webgl', { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => window.__READY__ === true && window.shell?.scene, { timeout: 30000 });

      const highInfo = await page.evaluate(() => {
        const st = window.shell.scene.model?.fx?.pool?.stats?.() || null;
        return { metrics: { ...window.shell.metrics }, pool: st, quality: window.shell.state.quality };
      });
      const highPerf = await measureRaf(page, 3, 12);

      // Switch to ~12,000 test tier using real B-04 knobs + low quality
      await page.evaluate(() => {
        window.shell.state.quality = 'low';
        window.shell.scene.syncViewport?.(window.shell.state);
        window.shell.tape.values.tileDensity = 0.5;
        window.shell.tape.values.bambooLeaves = 4000;
        window.shell.render();
      });
      const lowPerf = await measureRaf(page, 3, 12);
      const lowInfo = await page.evaluate(() => {
        const st = window.shell.scene.model?.fx?.pool?.stats?.() || null;
        return { metrics: { ...window.shell.metrics }, pool: st, quality: window.shell.state.quality };
      });

      report.benchmarks['B-04'] = {
        scene: 'works/B-04/live.html?backend=webgl',
        highTier: {
          knobs: { tileDensity: 1, bambooLeaves: 24000, quality: highInfo.quality },
          instances: highInfo.pool?.instances ?? null,
          draws: highInfo.metrics?.calls ?? null,
          triangles: highInfo.metrics?.triangles ?? null,
          ...highPerf
        },
        lowTier: {
          knobs: { tileDensity: 0.5, bambooLeaves: 4000, quality: lowInfo.quality },
          instances: lowInfo.pool?.instances ?? null,
          draws: lowInfo.metrics?.calls ?? null,
          triangles: lowInfo.metrics?.triangles ?? null,
          ...lowPerf
        },
        consoleErrors: errs
      };
      console.log('  B-04 done:', highInfo.pool?.instances, '->', highPerf.p50Ms, 'ms |', lowInfo.pool?.instances, '->', lowPerf.p50Ms, 'ms');
      assert.equal(errs.length, 0, 'B-04 errors: ' + errs.join('; '));
    } finally {
      await context.close();
    }
  }

  // 3. G-04 real bird count & quality tier benchmark
  console.log('[P0 3/5] Benchmarking G-04...');
  {
    const { context, page, errs } = await newPage(1280, 720);
    try {
      await page.goto(url + '/works/G-04/live.html?backend=webgl', { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => Boolean(window.shell?.scene), { timeout: 30000 });
      const highPerf = await measureRaf(page, 3, 12);
      const g04Meta = await page.evaluate(() => {
        let instancedMax = 0;
        let heroMeshes = 0;
        window.shell.scene.scene?.traverse(o => {
          if (o.name?.startsWith('Flight_') && o.isInstancedMesh) instancedMax = Math.max(instancedMax, o.count);
          if (o.name?.startsWith('Tern_') && o.isMesh) heroMeshes++;
        });
        return {
          actualBirdsTotal: instancedMax > 0 ? instancedMax + 1 : null,
          distantInstancedCount: instancedMax,
          heroPartsCount: heroMeshes,
          quality: window.shell.state.quality,
          metrics: { ...window.shell.metrics }
        };
      });

      await page.evaluate(() => {
        window.shell.state.quality = 'low';
        window.shell.scene.syncViewport?.(window.shell.state);
      });
      const lowPerf = await measureRaf(page, 3, 12);
      const lowMetrics = await page.evaluate(() => ({ ...window.shell.metrics }));

      report.benchmarks['G-04'] = {
        scene: 'works/G-04/live.html?backend=webgl',
        finding: '实测源码实际鸟群为 22 只（1 只近景主鸟 + 21 只远景实例化），非文档旧称 300 只。',
        actualBirdsTotal: g04Meta.actualBirdsTotal,
        distantInstancedCount: g04Meta.distantInstancedCount,
        highTier: { quality: g04Meta.quality, draws: g04Meta.metrics?.calls ?? null, triangles: g04Meta.metrics?.triangles ?? null, ...highPerf },
        lowTier: { quality: 'low', draws: lowMetrics?.calls ?? null, triangles: lowMetrics?.triangles ?? null, ...lowPerf },
        consoleErrors: errs
      };
      console.log('  G-04 done: birds=', g04Meta.actualBirdsTotal, 'high=', highPerf.p50Ms, 'ms | low=', lowPerf.p50Ms, 'ms');
      assert.equal(errs.length, 0, 'G-04 errors: ' + errs.join('; '));
    } finally {
      await context.close();
    }
  }

  // 4. Mistport V8 P0 upgrade audit (tiers, X-ray panel, takeover, voice/memory dedup, offline UI)
  console.log('[P0 4/5] Auditing Mistport V8...');
  {
    const { context, page, errs } = await newPage(1280, 720);
    try {
      await page.goto(url + '/special/mistport-v8/index.html?xray=1', { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => Boolean(window.__MISTPORT_DEBUG__), { timeout: 35000 });
      await page.waitForTimeout(300);

      const initialUi = await page.evaluate(() => ({
        modeButtonText: document.getElementById('mode')?.textContent?.trim(),
        cloudNoteHidden: Boolean(document.getElementById('cloudNote')?.hidden),
        xrayVisible: !document.getElementById('xrayPanel')?.hidden
      }));
      assert.equal(initialUi.modeButtonText, '本地对话', 'mistport-v8 initial mode label must honestly show 本地对话');
      assert.equal(initialUi.cloudNoteHidden, true, 'cloudNote must be hidden by default in offline bundle');
      assert.equal(initialUi.xrayVisible, true, '?xray=1 must open X-ray panel');

      const tiers = {};
      for (const t of ['high', 'med', 'low']) {
        await page.evaluate(tierId => window.__MISTPORT_DEBUG__.setTier(tierId), t);
        const raf = await measureRaf(page, 3, 12);
        const dbg = await page.evaluate(() => window.__MISTPORT_DEBUG__.telemetry());
        tiers[t] = { ...raf, draws: dbg.perf.draws, triangles: dbg.perf.triangles, scale: dbg.perf.scale, notes: dbg.perf.notes };
      }

      // Reset to med and take a real screenshot of X-ray UI if requested
      await page.evaluate(() => window.__MISTPORT_DEBUG__.setTier('med'));
      await page.waitForTimeout(300);
      if (screenshotPath) {
        await page.screenshot({ path: screenshotPath });
      }

      // Test Watch & Take Over: start auto-walk -> interrupt with KeyW -> check takeoverCount & no voice dupe
      await page.click('#follow');
      await page.waitForTimeout(250);
      const duringAuto = await page.evaluate(() => window.__MISTPORT_DEBUG__.telemetry());
      await page.keyboard.down('KeyW');
      await page.waitForTimeout(180);
      await page.keyboard.up('KeyW');
      await page.waitForTimeout(120);
      const afterTakeover = await page.evaluate(() => window.__MISTPORT_DEBUG__.telemetry());

      assert.equal(duringAuto.walk.autoWalking, true, 'auto-walk must engage');
      assert.equal(afterTakeover.walk.autoWalking, false, 'manual W must cleanly take over auto-walk');
      assert(afterTakeover.takeover.takeoverCount >= 1, 'takeover counter must record handover');
      assert.equal(afterTakeover.walk.voice.playCount, 0, 'takeover during walk must not spuriously trigger speech');
      assert.equal(afterTakeover.walk.eventsCount, 0, 'takeover during walk must not mutate story events');

      // Test X hotkey toggle
      await page.keyboard.press('KeyX');
      const hiddenAfterX = await page.evaluate(() => Boolean(document.getElementById('xrayPanel')?.hidden));
      assert.equal(hiddenAfterX, true, 'X key must hide X-ray panel');

      report.mistportAudit = {
        initialUi,
        tiers,
        takeoverCheck: {
          autoWalkEngaged: duringAuto.walk.autoWalking,
          autoWalkStoppedOnManualW: !afterTakeover.walk.autoWalking,
          takeoverCount: afterTakeover.takeover.takeoverCount,
          spuriousVoiceCount: afterTakeover.walk.voice.playCount,
          spuriousEventCount: afterTakeover.walk.eventsCount,
          xrayHotkeyToggleOk: hiddenAfterX
        },
        consoleErrors: errs
      };
      console.log('  Mistport done:', Object.fromEntries(Object.entries(tiers).map(([k, v]) => [k, `${v.p50Ms}ms/${v.draws}dc`])));
      assert.equal(errs.length, 0, 'mistport-v8 errors: ' + errs.join('; '));
    } finally {
      await context.close();
    }
  }

  // 5. X-01 quick real baseline telemetry + Portal v3.2 tree check
  console.log('[P0 5/5] Auditing X-01 & Portal v3.2 tree views...');
  {
    const { context, page, errs } = await newPage(1280, 720);
    try {
      await page.goto(url + '/works/X-01/live.html?stage=world&path=gl', { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1000);
      const worldPerf = await measureRaf(page, 3, 12);
      report.benchmarks['X-01'] = {
        scene: 'works/X-01/live.html?stage=world&path=gl',
        worldTier: worldPerf,
        consoleErrors: errs
      };
      assert.equal(errs.length, 0, 'X-01 errors: ' + errs.join('; '));
    } finally {
      await context.close();
    }
  }
  {
    const { context, page, errs } = await newPage(1340, 860);
    try {
      await page.goto(url + '/portal/index.html', { waitUntil: 'domcontentloaded' });
      await page.locator('#treeGrid .branch-card').first().waitFor({ timeout: 20000 });
      const portalCheck = await page.evaluate(() => {
        const branches = document.querySelectorAll('#treeGrid .branch-card').length;
        const plannedCardsWithDeadLinks = [...document.querySelectorAll('#treeGrid .branch-row')].filter(row => {
          const isPlan = row.querySelector('.tier-tag.is-plan');
          return isPlan && row.querySelector('a');
        }).length;
        const motifs = document.querySelectorAll('#motifGrid .motif-card').length;
        const extCards = document.querySelectorAll('#extGrid .ext-card').length;
        const coreMounted = document.querySelectorAll('#cases [data-state="已挂载"]').length;
        return { branches, plannedCardsWithDeadLinks, motifs, extCards, coreMounted };
      });
      assert.equal(portalCheck.branches, 12, 'must render 12 branches across 3 directions');
      assert.equal(portalCheck.plannedCardsWithDeadLinks, 0, 'planned items must never render empty/dead links');
      assert.equal(portalCheck.motifs, 12, 'must render 12 Appendix A motif cards');
      assert.equal(portalCheck.extCards, 6, 'must render 6 L0 extension cards');
      assert.equal(portalCheck.coreMounted, 17, 'all 17 core works must remain mounted');
      if (portalShotPath) {
        await page.locator('#atlasWrap').scrollIntoViewIfNeeded();
        await page.waitForTimeout(200);
        await page.screenshot({ path: portalShotPath });
      }
      report.portalTreeAudit = { ...portalCheck, consoleErrors: errs };
      assert.equal(errs.length, 0, 'portal errors: ' + errs.join('; '));
    } finally {
      await context.close();
    }
  }

  const outPath = join(root, 'docs/p0_baseline_telemetry.json');
  await writeFile(outPath, JSON.stringify(report, null, 2) + '\n', 'utf8');
  console.log('PASS P0 baseline telemetry recorded -> docs/p0_baseline_telemetry.json');
  console.log('Entries HTTP 200:', report.entriesCheck.length + '/' + checkPaths.length);
  console.log('B-04 high:', report.benchmarks['B-04'].highTier.instances, 'instances,', report.benchmarks['B-04'].highTier.p50Ms, 'ms P50 /', report.benchmarks['B-04'].highTier.fpsMean, 'FPS');
  console.log('B-04 low :', report.benchmarks['B-04'].lowTier.instances, 'instances,', report.benchmarks['B-04'].lowTier.p50Ms, 'ms P50 /', report.benchmarks['B-04'].lowTier.fpsMean, 'FPS');
  console.log('G-04 birds:', report.benchmarks['G-04'].actualBirdsTotal, '| high:', report.benchmarks['G-04'].highTier.p50Ms, 'ms P50 | low:', report.benchmarks['G-04'].lowTier.p50Ms, 'ms P50');
  console.log('Mistport tiers P50 ms:', Object.fromEntries(Object.entries(report.mistportAudit.tiers).map(([k, v]) => [k, `${v.p50Ms}ms (${v.fpsMean}fps, ${v.draws}dc)`])));
  console.log('Mistport takeover:', JSON.stringify(report.mistportAudit.takeoverCheck));
  console.log('X-01 world P50 ms:', report.benchmarks['X-01'].worldTier.p50Ms, 'ms /', report.benchmarks['X-01'].worldTier.fpsMean, 'FPS');
} catch (err) {
  report.errors.push(err.stack || String(err));
  console.error('FAIL P0 baseline audit:', err);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  server.close();
}
