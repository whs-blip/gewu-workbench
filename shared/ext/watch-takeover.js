// shared/ext/watch-takeover.js
// Deterministic watch-demo playback, instant human takeover, explore mode,
// and anti-duplication guard for voice lines and story/memory events.

/**
 * Create a Watch & Take Over + anti-duplicate event/voice coordinator.
 *
 * Modes:
 * - 'watch': automated scripted demonstration
 * - 'play': human player has taken over control
 * - 'explore': zero-threat peaceful inspection mode
 */
export function createWatchTakeover(options = {}) {
  const {
    initialMode = 'play',
    dedupWindowMs = 650,
    events = [],
    onModeChange = null,
    onEvent = null
  } = options;

  let mode = ['watch', 'play', 'explore'].includes(initialMode) ? initialMode : 'play';
  let time = 0;
  let takeoverCount = 0;
  let lastTakeover = null;

  // Ordered timeline cues (optional, for scripted watch demos).
  const timeline = events
    .map((e, idx) => ({ id: e.id ?? `evt_${idx}`, time: Number(e.time) || 0, kind: e.kind || 'cue', payload: e.payload ?? null }))
    .sort((a, b) => a.time - b.time);

  const firedTimelineIds = new Set();
  const committedMemories = new Set();
  const recentVoices = new Map(); // key -> timestampMs
  let suppressedVoiceCount = 0;
  let suppressedMemoryCount = 0;

  function setMode(next, reason = '') {
    if (!['watch', 'play', 'explore'].includes(next) || next === mode) return false;
    const prev = mode;
    mode = next;
    if (typeof onModeChange === 'function') {
      onModeChange({ prev, mode, reason, time, takeoverCount });
    }
    return true;
  }

  function startWatch(startTime = 0, { clearFired = false } = {}) {
    time = Math.max(0, Number(startTime) || 0);
    if (clearFired) firedTimelineIds.clear();
    else {
      // Seal any events strictly before startTime so seeking/resuming never blasts old audio.
      for (const evt of timeline) {
        if (evt.time < time) firedTimelineIds.add(evt.id);
      }
    }
    return setMode('watch', 'start-watch');
  }

  function takeOver(reason = 'user-input', nowMs = Date.now()) {
    const wasWatching = mode === 'watch';
    // Seal any timeline event at or before current time so handover cannot double-trigger.
    for (const evt of timeline) {
      if (evt.time <= time) firedTimelineIds.add(evt.id);
    }
    if (wasWatching) {
      takeoverCount += 1;
      lastTakeover = { reason, atTimeS: Number(time.toFixed(3)), atMs: nowMs };
      setMode('play', reason);
      return true;
    }
    return false;
  }

  function enterExplore(reason = 'explore') {
    return setMode('explore', reason);
  }

  function stepWatch(rawDt) {
    if (mode !== 'watch') return [];
    const dt = Math.min(Math.max(0, Number(rawDt) || 0), 0.05);
    time += dt;
    const triggered = [];
    for (const evt of timeline) {
      if (evt.time <= time && !firedTimelineIds.has(evt.id)) {
        firedTimelineIds.add(evt.id);
        triggered.push(evt);
        if (typeof onEvent === 'function') onEvent(evt, { mode, time });
      }
    }
    return triggered;
  }

  /**
   * Guard against re-triggering the exact same voice clip/line during rapid takeover,
   * re-entry, or pause/resume cycles.
   */
  function claimVoice(key, nowMs = Date.now(), { force = false } = {}) {
    if (!key) return true;
    const prev = recentVoices.get(key);
    if (!force && prev !== undefined && (nowMs - prev) < dedupWindowMs) {
      suppressedVoiceCount += 1;
      return false;
    }
    recentVoices.set(key, nowMs);
    if (recentVoices.size > 64) {
      const oldest = recentVoices.keys().next().value;
      recentVoices.delete(oldest);
    }
    return true;
  }

  function releaseVoice(key) {
    if (key) recentVoices.delete(key);
    else recentVoices.clear();
  }

  /**
   * Idempotent memory commit guard (prevents duplicate memory writes on takeover/re-entry).
   */
  function claimMemory(memoryKey) {
    if (!memoryKey) return true;
    if (committedMemories.has(memoryKey)) {
      suppressedMemoryCount += 1;
      return false;
    }
    committedMemories.add(memoryKey);
    return true;
  }

  function resetMemories() {
    committedMemories.clear();
    recentVoices.clear();
  }

  function snapshot() {
    return {
      mode,
      time: Number(time.toFixed(3)),
      takeoverCount,
      lastTakeover,
      firedTimelineCount: firedTimelineIds.size,
      committedMemoryCount: committedMemories.size,
      suppressedVoiceCount,
      suppressedMemoryCount
    };
  }

  return {
    get mode() { return mode; },
    get time() { return time; },
    startWatch,
    takeOver,
    enterExplore,
    setMode,
    stepWatch,
    claimVoice,
    releaseVoice,
    claimMemory,
    resetMemories,
    snapshot
  };
}
