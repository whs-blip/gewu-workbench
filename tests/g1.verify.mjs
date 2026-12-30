#!/usr/bin/env node
// tests/g1.verify.mjs
// Root-server integration verification for G-I R2 (Pack-G1_tide-station_子夜水闸_R2):
// 1) Runs R2's 21-check pure Node unit suite (special/tide-station/tests/unit.mjs)
// 2) Audits terminology hygiene (zero legacy "诱流弹") & HTTP 200 across all G-I entries
// 3) Runs real Playwright browser integration under root serve.mjs (with strict CSP)
//    verifying labs/recoil-risk/, special/tide-station/, and portal/ previews
// 4) Persists honest integration telemetry to docs/g1_telemetry.json

import assert from 'node:assert/strict';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { start } from '../serve.mjs';
import { launch } from '../shared/verify-harness.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const portalShot = process.env.G1_PORTAL_SHOT || '';
const landingShot = process.env.G1_LANDING_SHOT || '';
const playShot = process.env.G1_PLAY_SHOT || '';

// ── 1. Run R2's own 21-check Node unit suite + terminology check ──
{
  const out = execFileSync(process.execPath, [join(root, 'special/tide-station/tests/unit.mjs')], { encoding: 'utf8' });
  assert.ok(out.includes('passed: true'), `R2 unit.mjs failed: ${out}`);

  for (const rel of [
    'labs/recoil-risk/index.html',
    'labs/recoil-risk/main.js',
    'labs/recoil-risk/sim.js',
    'special/tide-station/index.html',
    'special/tide-station/explainer.html',
    'special/tide-station/src/main.js',
    'special/tide-station/src/game.js',
    'special/tide-station/src/folio.js',
    'special/tide-station/CREDITS.md'
  ]) {
    const txt = await readFile(join(root, rel), 'utf8');
    assert.ok(!txt.includes('诱流弹'), `Found deprecated term 诱流弹 in ${rel}`);
  }
  console.log('[G-I R2 1/4] 21-check unit suite & terminology hygiene PASS');
}

const { server, url } = await start();
let browser;

const telemetry = {
  schemaVersion: '3.2-g1-r2-integration',
  recordedAt: new Date().toISOString(),
  machine: {
    platform: process.platform,
    arch: process.arch,
    cpus: os.cpus()[0]?.model || 'unknown',
    cpuCores: os.cpus().length,
    memoryGb: Number((os.totalmem() / 1073741824).toFixed(1)),
    node: process.version
  },
  acceptanceNote: '30 fps 为核显验收目标；以下为当前设备在总工程只读服务（serve.mjs 严格 CSP）下的真实集成实测留数。',
  httpChecks: [],
  labCheck: {},
  tideStationCheck: {},
  portalCheck: {},
  tiers: {}
};

try {
  for (const rel of [
    'labs/recoil-risk/index.html',
    'labs/recoil-risk/preview.webp',
    'labs/recoil-risk/CREDITS.md',
    'special/tide-station/index.html',
    'special/tide-station/live.html',
    'special/tide-station/explainer.html',
    'special/tide-station/CREDITS.md',
    'special/tide-station/assets/guanlan.glb',
    'special/tide-station/assets/previews/game.webp'
  ]) {
    const r = await fetch(`${url}/${rel}`);
    const buf = await r.arrayBuffer();
    telemetry.httpChecks.push({ path: rel, status: r.status, bytes: buf.byteLength });
    assert.equal(r.status, 200, `HTTP failed for ${rel}`);
  }

  browser = await launch(false);
  telemetry.machine.browser = browser.version();

  async function newPage(w = 1280, h = 720) {
    const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const errs = [];
    page.on('pageerror', e => errs.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errs.push('console.error: ' + m.text()); });
    page.on('requestfailed', req => errs.push('requestfailed: ' + req.url()));
    return { context, page, errs };
  }

  // ── 2. labs/recoil-risk/ R2 Integration Test under root serve.mjs ──
  console.log('[G-I R2 2/4] Testing labs/recoil-risk/ (3D Draco bench + L3)...');
  {
    const { context, page, errs } = await newPage(1280, 720);
    try {
      await page.goto(`${url}/labs/recoil-risk/index.html`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => Boolean(window.__RECOIL_LAB__?.assets), { timeout: 30000 });
      await page.evaluate(() => {
        window.__RECOIL_LAB__.fireFirstTarget();
        window.__RECOIL_LAB__.fireFirstTarget();
        window.__RECOIL_LAB__.bank();
      });
      await page.waitForTimeout(150);
      const st = await page.evaluate(() => ({
        state: window.__RECOIL_LAB__.getState(),
        assets: window.__RECOIL_LAB__.assets
      }));
      assert.ok(st.state.banked > 0, 'Lab banked score should be > 0');
      assert.deepEqual(errs, [], `Lab errors under root serve.mjs: ${errs.join('; ')}`);
      telemetry.labCheck = {
        passed: true,
        assets: st.assets,
        banked: st.state.banked,
        tasks: st.state.tasks,
        errors: errs.length
      };
    } finally {
      await context.close();
    }
  }

  // ── 3. special/tide-station/ R2 Integration Test under root serve.mjs ──
  console.log('[G-I R2 3/4] Testing special/tide-station/ R2 (Draco GLB, modes, takeover, optics, 3 tiers)...');
  {
    const { context, page, errs } = await newPage(1280, 720);
    try {
      await page.goto(`${url}/special/tide-station/index.html?tier=med`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => Boolean(window.__TIDE_STATION__), { timeout: 60000 });
      await page.waitForTimeout(300);
      if (landingShot) {
        await page.screenshot({ path: landingShot, fullPage: false });
      }
      await page.evaluate(() => window.__TIDE_STATION__.setMode('play'));
      await page.waitForTimeout(200);

      const boot = await page.evaluate(() => ({
        mode: window.__TIDE_STATION__.mode,
        stage: window.__TIDE_STATION__.stage,
        armed: window.__TIDE_STATION__.armed,
        telemetry: window.__TIDE_STATION__.telemetry
      }));
      assert.equal(boot.armed, false, 'Safe start must begin unarmed');
      assert.equal(boot.stage, 'single-gate', 'Must default to Stage 1 single-gate');

      // Stage 1: arm, fire, bank
      const st1 = await page.evaluate(() => {
        const api = window.__TIDE_STATION__;
        api.arm();
        api.spawnNow();
        api.fireAtNearest();
        api.spawnNow();
        api.fireAtNearest();
        api.bank();
        return { armed: api.armed, ledger: api.ledger };
      });
      assert.equal(st1.armed, true);
      assert.ok(st1.ledger.banked > 0, 'Stage 1 bank must record > 0');

      // Stage 2: multi-gate, deploy 导流标, verify Overdrive preserved on bank
      const st2 = await page.evaluate(() => {
        const api = window.__TIDE_STATION__;
        api.setStage('multi-gate');
        api.arm();
        api.deployBeacon();
        for (let i = 0; i < 8; i++) {
          api.spawnNow();
          api.fireAtNearest();
        }
        const beforeCharge = api.ledger.charge;
        api.bank();
        return {
          stage: api.stage,
          beaconActive: api.beaconActive,
          beforeCharge,
          afterCharge: api.ledger.charge,
          banked: api.ledger.banked
        };
      });
      assert.equal(st2.stage, 'multi-gate');
      assert.equal(st2.beaconActive, true, '导流标 must be active');
      assert.ok(st2.beforeCharge > 0, 'High streak in multi-gate must build overdrive charge');
      assert.equal(st2.afterCharge, st2.beforeCharge, 'Bank must preserve overdrive charge');

      if (playShot) {
        await page.evaluate(() => {
          const api = window.__TIDE_STATION__;
          api.setStage('single-gate');
          api.arm();
          api.spawnNow();
          api.advance(0.6);
        });
        await page.waitForTimeout(150);
        await page.screenshot({ path: playShot, fullPage: false });
      }

      // Optics zero-cost skip check
      const optZero = await page.evaluate(() => {
        const api = window.__TIDE_STATION__;
        api.setTier('med');
        api.setOptics(0);
        api.render();
        return api.activeOpticsPasses;
      });
      assert.equal(optZero, 0, 'Zeroed optics must yield 0 active passes');

      // Watch & Take Over check
      const takeRes = await page.evaluate(() => {
        const api = window.__TIDE_STATION__;
        api.setMode('watch');
        api.advance(0.5);
        api.takeover('integration-test');
        api.render();
        return { mode: api.mode, telemetry: api.telemetry };
      });
      assert.equal(takeRes.mode, 'play');
      assert.ok(takeRes.telemetry.takeovers >= 1, 'Takeover counter must increment');

      // Explore mode check
      const expRes = await page.evaluate(() => {
        const api = window.__TIDE_STATION__;
        api.setMode('explore');
        api.render();
        return { mode: api.mode, activeTargets: api.activeTargets };
      });
      assert.equal(expRes.mode, 'explore');
      assert.equal(expRes.activeTargets, 0, 'Explore mode must clear threats');

      // 3-tier honest GPU-synced telemetry sample (3 frames each via R2's built-in measure)
      await page.evaluate(() => window.__TIDE_STATION__.setManual(true));
      for (const tier of ['high', 'med', 'low']) {
        const sample = await page.evaluate(async t => {
          const api = window.__TIDE_STATION__;
          api.setMode('play');
          api.setTier(t);
          if (t !== 'low') api.setOptics({ rain: 0.19, vignette: 0.48, dispersion: 0.08, bloom: 0.26, shafts: 0.41, flash: 0.3 });
          const tel = await api.measure(3);
          return { ...tel };
        }, tier);
        telemetry.tiers[tier] = {
          backend: sample.backend,
          buffer: Array.isArray(sample.buffer) ? sample.buffer.join('x') : 'unknown',
          scale: sample.scale,
          draws: sample.drawCalls,
          triangles: sample.triangles,
          rain: sample.rainCount,
          opticsPasses: sample.activeOpticsPasses,
          mirror: sample.mirrorPasses,
          p50Ms: Number((sample.p50 || 0).toFixed(1)),
          p95Ms: Number((sample.p95 || 0).toFixed(1)),
          fps: Number((sample.fps || 0).toFixed(2))
        };
      }
      await page.evaluate(() => window.__TIDE_STATION__.setManual(false));

      assert.deepEqual(errs, [], `Tide station R2 errors under root serve.mjs: ${errs.join('; ')}`);
      telemetry.tideStationCheck = {
        passed: true,
        safeStartUnarmed: !boot.armed,
        stage1Banked: st1.ledger.banked,
        stage2BeaconActive: st2.beaconActive,
        stage2OverdrivePreserved: st2.afterCharge,
        opticsZeroPasses: optZero,
        takeovers: takeRes.telemetry.takeovers,
        exploreZeroTargets: expRes.activeTargets === 0,
        errors: errs.length
      };
    } finally {
      await context.close();
    }
  }

  // ── 4. Portal preview check ──
  console.log('[G-I R2 4/4] Verifying Portal R2 showcase & Life Tree...');
  {
    const { context, page, errs } = await newPage(1400, 900);
    try {
      await page.goto(`${url}/portal/index.html`, { waitUntil: 'networkidle' });
      const check = await page.evaluate(() => {
        const imgs = [...document.querySelectorAll('#playableWrap img')];
        const loaded = imgs.every(i => i.complete && i.naturalWidth > 0);
        const giLink = document.querySelector('#treeGrid a[href*="special/tide-station"]');
        return { imgCount: imgs.length, allImagesLoaded: loaded, giTreeLive: Boolean(giLink) };
      });
      assert.equal(check.allImagesLoaded, true, 'All showcase preview images must load');
      assert.equal(check.giTreeLive, true, 'G-I branch must be live in Life Tree');
      assert.deepEqual(errs, [], `Portal errors: ${errs.join('; ')}`);
      if (portalShot) {
        await page.locator('#playableWrap').scrollIntoViewIfNeeded();
        await page.waitForTimeout(200);
        await page.screenshot({ path: portalShot, fullPage: false });
      }
      telemetry.portalCheck = { passed: true, ...check, errors: errs.length };
    } finally {
      await context.close();
    }
  }

  await writeFile(join(root, 'docs/g1_telemetry.json'), JSON.stringify(telemetry, null, 2) + '\n', 'utf8');
  console.log('PASS G-I R2 root integration -> docs/g1_telemetry.json');
  console.log(JSON.stringify({
    lab: telemetry.labCheck,
    tideStation: telemetry.tideStationCheck,
    portal: telemetry.portalCheck,
    tiers: telemetry.tiers
  }, null, 2));
} finally {
  if (browser) await browser.close();
  server.close();
}
