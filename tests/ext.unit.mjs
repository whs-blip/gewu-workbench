import assert from 'node:assert/strict';
import {
  EXT_VERSION,
  EXT_STAGE_READY,
  createInputResilience,
  createDeviceTier,
  parseTierFromSearch,
  detectInitialTier,
  createWatchTakeover
} from '../shared/ext/index.js';

// 1. Metadata check
assert.equal(EXT_VERSION, '3.2.0');
assert.deepEqual([...EXT_STAGE_READY], ['input-resilience', 'device-tier', 'watch-takeover']);

// 2. input-resilience: safe-start window, unlocked drag, keyboard yaw, gamepad deadzone
{
  let firstAction = null;
  const input = createInputResilience({
    safeStartSeconds: 6.0,
    onFirstUserAction: info => { firstAction = info; }
  });
  let snap = input.step(0.05);
  assert.equal(snap.armed, false, 'should remain in safe-start grace window before user input or 6s');
  assert(snap.safeRemainingS > 5.9 && snap.safeRemainingS < 6.0);

  // Advance timer past 6.0s (clamped to 0.05s per step)
  for (let i = 0; i < 120; i++) snap = input.step(0.05);
  assert.equal(snap.armed, true);
  assert.equal(snap.armedBy, 'timer');

  // Reset safe window and verify unlocked drag immediately arms & turns yaw/pitch
  input.resetSafeWindow(6.0);
  assert.equal(input.snapshot().armed, false);
  input.applyLookDelta(100, -50, 'unlocked-drag');
  snap = input.step(0.016);
  assert.equal(snap.armed, true);
  assert.equal(snap.armedBy, 'unlocked-drag');
  assert(snap.yaw > 0.5, 'unlocked drag must rotate yaw without pointer lock');
  assert(snap.pitch > 0.15, 'unlocked drag must pitch camera');
  assert.equal(firstAction?.source, 'unlocked-drag');

  // Keyboard fallback & releaseAll
  input.keys.add('KeyW');
  input.keys.add('ArrowRight');
  const beforeYaw = input.snapshot().yaw;
  snap = input.step(0.05);
  assert.equal(snap.moveForward, 1);
  assert(snap.yaw > beforeYaw, 'ArrowRight must turn yaw as fallback');
  input.releaseAll();
  snap = input.step(0.016);
  assert.equal(snap.moveForward, 0);

  // Gamepad deadzone filters tiny drift, passes active deflection
  const driftPad = [{ connected: true, axes: [0.05, -0.08, 0.1, 0.02] }];
  snap = input.step(0.05, { gamepads: driftPad });
  assert.equal(snap.moveRight, 0);
  const activePad = [{ connected: true, axes: [0.8, -0.5, 0, 0] }];
  snap = input.step(0.05, { gamepads: activePad });
  assert(snap.moveRight > 0.7 && snap.moveForward > 0.3);
  input.dispose();
}

// 3. device-tier: query parsing, software/iGPU detection, adaptive scaling, honest telemetry
{
  assert.equal(parseTierFromSearch('?tier=low'), 'low');
  assert.equal(parseTierFromSearch('?quality=medium'), 'med');
  assert.equal(detectInitialTier({ gpuRenderer: 'Google SwiftShader' }).tier, 'low');
  assert.equal(detectInitialTier({ gpuRenderer: 'Intel(R) UHD Graphics 630' }).tier, 'med');
  assert.equal(detectInitialTier({ gpuRenderer: 'Apple M3 Max', hardwareConcurrency: 12, deviceMemory: 16 }).tier, 'high');

  const changes = [];
  const tier = createDeviceTier({
    initialTier: 'med',
    targetFps: 30,
    downFramesNeeded: 6,
    upFramesNeeded: 10,
    onChange: c => changes.push(c.cause)
  });
  const startScale = tier.scale;
  for (let i = 0; i < 8; i++) tier.sampleFrame(45); // ~22 fps -> should scale down
  assert(tier.scale < startScale, 'sustained slow frames must scale resolution down');
  assert(changes.includes('adaptive-down'));

  const downScale = tier.scale;
  for (let i = 0; i < 12; i++) tier.sampleFrame(14); // ~71 fps -> should recover smoothly
  assert(tier.scale > downScale, 'sustained fast frames should recover scale');
  assert(changes.includes('adaptive-up'));

  const tel = tier.recordTelemetry({ scene: 'unit-test', backend: 'WebGL2', cssWidth: 1280, cssHeight: 720, draws: 42, triangles: 12000 });
  assert.equal(tel.scene, 'unit-test');
  assert.equal(tel.tier, 'med');
  assert(tel.sampleCount > 0 && tel.meanMs > 0 && tel.p95Ms >= tel.p50Ms);
}

// 4. watch-takeover: scripted watch -> instant takeover without duplicate voice/memory
{
  const fired = [];
  const wt = createWatchTakeover({
    initialMode: 'play',
    dedupWindowMs: 500,
    events: [
      { id: 'c1', time: 0.05, kind: 'voice', payload: 'hello' },
      { id: 'c2', time: 0.12, kind: 'memory', payload: 'visited_dock' }
    ],
    onEvent: e => fired.push(e.id)
  });

  wt.startWatch(0, { clearFired: true });
  assert.equal(wt.mode, 'watch');
  wt.stepWatch(0.05);
  wt.stepWatch(0.02);
  assert.deepEqual(fired, ['c1']);

  // Instant takeover seals past events and switches to play
  assert.equal(wt.takeOver('keyboard-W', 1000), true);
  assert.equal(wt.mode, 'play');
  assert.equal(wt.snapshot().takeoverCount, 1);

  // Resuming watch at 0.07s must NOT re-fire c1
  wt.startWatch(0.07);
  wt.stepWatch(0.05);
  assert.deepEqual(fired, ['c1', 'c2']);

  // Voice dedup guard blocks duplicate within dedup window, allows after window or force
  assert.equal(wt.claimVoice('6:offer', 2000), true);
  assert.equal(wt.claimVoice('6:offer', 2250), false, 'duplicate voice within dedup window must be suppressed');
  assert.equal(wt.claimVoice('6:offer', 2600), true, 'voice allowed after dedup window');
  assert.equal(wt.claimVoice('6:offer', 2650, { force: true }), true, 'explicit replay force allowed');

  // Memory idempotency guard blocks duplicate commits
  assert.equal(wt.claimMemory('6:offer:0'), true);
  assert.equal(wt.claimMemory('6:offer:0'), false, 'duplicate memory commit must be suppressed');
  assert.equal(wt.snapshot().suppressedVoiceCount, 1);
  assert.equal(wt.snapshot().suppressedMemoryCount, 1);

  wt.enterExplore();
  assert.equal(wt.mode, 'explore');
}

console.log('PASS shared/ext unit tests (input-resilience, device-tier, watch-takeover)');
