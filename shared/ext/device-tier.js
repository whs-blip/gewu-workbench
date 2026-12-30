// shared/ext/device-tier.js
// Device tiering (high / med / low), smooth dynamic resolution scaling,
// and honest frame-time / hardware telemetry recorder.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const TIER_PROFILES = Object.freeze({
  high: Object.freeze({
    id: 'high',
    label: '高画质',
    maxDpr: 1.5,
    scaleMin: 0.85,
    scaleMax: 1.0,
    rainRatio: 1.0,
    particleRatio: 1.0,
    mirrorReflection: true,
    opticsEnabled: true
  }),
  med: Object.freeze({
    id: 'med',
    label: '均衡档',
    maxDpr: 1.25,
    scaleMin: 0.72,
    scaleMax: 0.92,
    rainRatio: 0.55,
    particleRatio: 0.65,
    mirrorReflection: true,
    opticsEnabled: true
  }),
  low: Object.freeze({
    id: 'low',
    label: '核显省载',
    maxDpr: 1.0,
    scaleMin: 0.65,
    scaleMax: 0.82,
    rainRatio: 0.28,
    particleRatio: 0.35,
    mirrorReflection: false,
    opticsEnabled: false
  })
});

export function normalizeTier(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'high' || s === 'hi' || s === '3') return 'high';
  if (s === 'med' || s === 'medium' || s === 'mid' || s === '2') return 'med';
  if (s === 'low' || s === 'lo' || s === '1') return 'low';
  return null;
}

export function parseTierFromSearch(search = '') {
  try {
    const params = new URLSearchParams(search);
    return normalizeTier(params.get('tier') || params.get('quality'));
  } catch {
    return null;
  }
}

export function detectInitialTier(env = {}) {
  const fromQuery = parseTierFromSearch(env.search ?? (typeof location !== 'undefined' ? location.search : ''));
  if (fromQuery) return { tier: fromQuery, reason: 'query' };

  const cores = Number(env.hardwareConcurrency ?? (typeof navigator !== 'undefined' ? navigator.hardwareConcurrency : 8)) || 8;
  const memGb = Number(env.deviceMemory ?? (typeof navigator !== 'undefined' ? navigator.deviceMemory : 8)) || 8;
  const gpu = String(env.gpuRenderer || '').toLowerCase();

  if (/swiftshader|llvmpipe|software|basic render|microsoft basic/.test(gpu)) {
    return { tier: 'low', reason: 'software-renderer' };
  }
  if (/intel|uhd|iris|radeon\(tm\) graphics|vega [3678]/.test(gpu) || cores <= 4 || memGb <= 4) {
    return { tier: 'med', reason: 'integrated-or-compact' };
  }
  return { tier: 'high', reason: 'default' };
}

function percentile(sorted, q) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * q) - 1));
  return sorted[idx];
}

/**
 * Create a tier + adaptive resolution controller with honest telemetry.
 * Target fps is an acceptance / tuning goal, never fabricated as achieved.
 */
export function createDeviceTier(options = {}) {
  const initial = options.initialTier
    ? { tier: normalizeTier(options.initialTier) || 'high', reason: 'explicit' }
    : detectInitialTier(options.env);

  let tierId = initial.tier;
  let profile = TIER_PROFILES[tierId];
  let scale = profile.scaleMax;
  let adaptive = options.adaptive !== false;

  const targetFps = clamp(Number(options.targetFps) || 30, 20, 120);
  const downThresholdMs = 1000 / Math.max(15, targetFps * 0.92);
  const upThresholdMs = 1000 / (targetFps * 1.35);
  const windowSize = Math.max(10, Number(options.windowSize) || 30);
  const downFramesNeeded = Math.max(4, Number(options.downFramesNeeded) || 18);
  const upFramesNeeded = Math.max(10, Number(options.upFramesNeeded) || 75);
  const onChange = typeof options.onChange === 'function' ? options.onChange : null;

  const samples = [];
  let slowStreak = 0;
  let fastStreak = 0;
  let autoAdjustCount = 0;

  function emitChange(cause) {
    if (onChange) onChange({ tier: tierId, profile, scale, cause });
  }

  function setTier(next, cause = 'manual') {
    const id = normalizeTier(next);
    if (!id) return false;
    tierId = id;
    profile = TIER_PROFILES[id];
    scale = clamp(profile.scaleMax, profile.scaleMin, profile.scaleMax);
    slowStreak = 0;
    fastStreak = 0;
    emitChange(cause);
    return true;
  }

  function setAdaptive(enabled) {
    adaptive = Boolean(enabled);
    slowStreak = 0;
    fastStreak = 0;
  }

  function effectiveDpr(devicePixelRatio = 1) {
    const dpr = clamp(Number(devicePixelRatio) || 1, 1, profile.maxDpr);
    return Number((dpr * scale).toFixed(3));
  }

  function sampleFrame(frameMs) {
    const ms = Number(frameMs);
    if (!Number.isFinite(ms) || ms <= 0 || ms > 1000) return { changed: false, scale, tier: tierId };
    samples.push(ms);
    if (samples.length > windowSize) samples.shift();

    let changed = false;
    if (adaptive) {
      if (ms > downThresholdMs) {
        slowStreak += 1;
        fastStreak = 0;
      } else if (ms < upThresholdMs) {
        fastStreak += 1;
        slowStreak = Math.max(0, slowStreak - 1);
      } else {
        slowStreak = Math.max(0, slowStreak - 1);
      }

      if (slowStreak >= downFramesNeeded && scale > profile.scaleMin + 0.001) {
        scale = Number(Math.max(profile.scaleMin, scale * 0.88).toFixed(3));
        slowStreak = 0;
        autoAdjustCount += 1;
        changed = true;
        emitChange('adaptive-down');
      } else if (fastStreak >= upFramesNeeded && scale < profile.scaleMax - 0.001) {
        scale = Number(Math.min(profile.scaleMax, scale * 1.07).toFixed(3));
        fastStreak = 0;
        autoAdjustCount += 1;
        changed = true;
        emitChange('adaptive-up');
      }
    }
    return { changed, scale, tier: tierId };
  }

  function stats() {
    const sorted = samples.slice().sort((a, b) => a - b);
    const meanMs = sorted.length ? sorted.reduce((a, b) => a + b, 0) / sorted.length : 0;
    const p50Ms = percentile(sorted, 0.5);
    const p95Ms = percentile(sorted, 0.95);
    const p99Ms = percentile(sorted, 0.99);
    return {
      tier: tierId,
      label: profile.label,
      reason: initial.reason,
      adaptive,
      scale,
      targetFps,
      sampleCount: sorted.length,
      meanMs: Number(meanMs.toFixed(2)),
      p50Ms: Number(p50Ms.toFixed(2)),
      p95Ms: Number(p95Ms.toFixed(2)),
      fpsMean: meanMs > 0 ? Number((1000 / meanMs).toFixed(1)) : 0,
      fpsP95Low: p95Ms > 0 ? Number((1000 / p95Ms).toFixed(1)) : 0,
      fpsP99Low: p99Ms > 0 ? Number((1000 / p99Ms).toFixed(1)) : 0,
      autoAdjustCount,
      profile
    };
  }

  function recordTelemetry(meta = {}) {
    const s = stats();
    return {
      recordedAt: new Date().toISOString(),
      scene: meta.scene || 'unknown',
      backend: meta.backend || 'unknown',
      device: meta.device || (typeof navigator !== 'undefined' ? navigator.userAgent : 'node'),
      resolution: {
        cssWidth: meta.cssWidth ?? null,
        cssHeight: meta.cssHeight ?? null,
        bufferWidth: meta.bufferWidth ?? null,
        bufferHeight: meta.bufferHeight ?? null
      },
      tier: s.tier,
      scale: s.scale,
      targetFps: s.targetFps,
      sampleCount: s.sampleCount,
      meanMs: s.meanMs,
      p50Ms: s.p50Ms,
      p95Ms: s.p95Ms,
      fpsMean: s.fpsMean,
      fpsP95Low: s.fpsP95Low,
      draws: meta.draws ?? null,
      triangles: meta.triangles ?? null,
      notes: meta.notes || ''
    };
  }

  return {
    get tier() { return tierId; },
    get profile() { return profile; },
    get scale() { return scale; },
    get adaptive() { return adaptive; },
    setTier,
    setAdaptive,
    effectiveDpr,
    sampleFrame,
    stats,
    recordTelemetry,
    resetSamples() { samples.length = 0; slowStreak = 0; fastStreak = 0; }
  };
}
