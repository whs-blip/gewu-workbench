// shared/ext/input-resilience.js
// Unified unlocked input + pointer-lock fallback + safe-start grace window.
// Zero external dependencies; works in both browser DOM and headless Node unit tests.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const MOVE_CODES = new Set([
  'KeyW', 'KeyS', 'KeyA', 'KeyD',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'KeyQ', 'KeyE', 'ShiftLeft', 'ShiftRight', 'Space'
]);

function isEditableTarget(target) {
  if (!target) return false;
  const tag = String(target.tagName || '').toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(target.isContentEditable);
}

/**
 * Create a resilient input controller supporting:
 * 1. Optional pointer lock + always-available unlocked drag/trackpad turning
 * 2. Keyboard yaw/pitch fallback (Arrow keys / Q / E)
 * 3. Touch virtual stick injection
 * 4. Gamepad deadzone polling
 * 5. Safe-start grace window (prevents unready-control fail states on load)
 */
export function createInputResilience(options = {}) {
  const {
    safeStartSeconds = 6.0,
    yawSpeed = 1.9,
    pitchSpeed = 1.25,
    dragYawSensitivity = 0.0052,
    dragPitchSensitivity = 0.004,
    pitchMin = -1.28,
    pitchMax = 1.28,
    gamepadDeadzone = 0.16,
    onFirstUserAction = null
  } = options;

  const keys = new Set();
  const state = {
    yaw: Number(options.initialYaw) || 0,
    pitch: clamp(Number(options.initialPitch) || 0, pitchMin, pitchMax),
    moveForward: 0,
    moveRight: 0,
    sprint: false,
    pointerLocked: false,
    dragging: false,
    activeMode: 'unlocked', // 'pointer-lock' | 'unlocked-drag' | 'keyboard' | 'touch' | 'gamepad' | 'unlocked'
    joyX: 0,
    joyY: 0,
    elapsedSafeS: 0,
    safeStartSeconds: Math.max(0, Number(safeStartSeconds) || 0),
    armed: safeStartSeconds <= 0,
    armedBy: safeStartSeconds <= 0 ? 'immediate' : null,
    userActionCount: 0
  };

  let pointerId = null;
  let lastX = 0;
  let lastY = 0;
  let pendingDx = 0;
  let pendingDy = 0;
  let detached = false;
  const cleanups = [];

  function noteUserAction(source) {
    state.userActionCount += 1;
    if (source) state.activeMode = source;
    if (!state.armed && source !== 'passive') {
      state.armed = true;
      state.armedBy = source || 'input';
    }
    if (typeof onFirstUserAction === 'function' && state.userActionCount === 1) {
      onFirstUserAction({ source, state: snapshot() });
    }
  }

  function applyLookDelta(dx, dy, source) {
    if (!dx && !dy) return;
    pendingDx += dx;
    pendingDy += dy;
    noteUserAction(source);
  }

  function setTouchStick(x, y) {
    state.joyX = clamp(Number(x) || 0, -1, 1);
    state.joyY = clamp(Number(y) || 0, -1, 1);
    if (Math.hypot(state.joyX, state.joyY) > 0.04) noteUserAction('touch');
  }

  function arm(reason = 'manual') {
    if (!state.armed) {
      state.armed = true;
      state.armedBy = reason;
    }
    return state.armed;
  }

  function resetSafeWindow(seconds = state.safeStartSeconds) {
    state.safeStartSeconds = Math.max(0, Number(seconds) || 0);
    state.elapsedSafeS = 0;
    state.armed = state.safeStartSeconds <= 0;
    state.armedBy = state.armed ? 'immediate' : null;
  }

  function releaseAll() {
    keys.clear();
    state.dragging = false;
    pointerId = null;
    state.joyX = 0;
    state.joyY = 0;
    state.moveForward = 0;
    state.moveRight = 0;
    state.sprint = false;
    pendingDx = 0;
    pendingDy = 0;
  }

  function pollGamepad(pads) {
    const list = pads ?? (typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : []);
    if (!list) return { moveX: 0, moveY: 0, lookX: 0, lookY: 0 };
    for (const pad of list) {
      if (!pad || !pad.connected || !Array.isArray(pad.axes)) continue;
      const dz = v => (Math.abs(v) < gamepadDeadzone ? 0 : (v - Math.sign(v) * gamepadDeadzone) / (1 - gamepadDeadzone));
      const moveX = dz(pad.axes[0] || 0);
      const moveY = -dz(pad.axes[1] || 0);
      const lookX = dz(pad.axes[2] || 0);
      const lookY = dz(pad.axes[3] || 0);
      if (moveX || moveY || lookX || lookY) noteUserAction('gamepad');
      return { moveX, moveY, lookX, lookY };
    }
    return { moveX: 0, moveY: 0, lookX: 0, lookY: 0 };
  }

  function step(rawDt, opts = {}) {
    const dt = clamp(Number(rawDt) || 0, 0, 0.05);
    if (!state.armed) {
      state.elapsedSafeS += dt;
      if (state.elapsedSafeS >= state.safeStartSeconds) {
        state.armed = true;
        state.armedBy = 'timer';
      }
    }

    const pad = pollGamepad(opts.gamepads);
    const held = code => keys.has(code);
    const keyFwd = (held('KeyW') || held('ArrowUp') ? 1 : 0) - (held('KeyS') || held('ArrowDown') ? 1 : 0);
    const keySide = (held('KeyD') ? 1 : 0) - (held('KeyA') ? 1 : 0);
    const keyYaw = (held('ArrowRight') || held('KeyE') ? 1 : 0) - (held('ArrowLeft') || held('KeyQ') ? 1 : 0);

    state.moveForward = clamp(keyFwd + state.joyY + pad.moveY, -1, 1);
    state.moveRight = clamp(keySide + state.joyX + pad.moveX, -1, 1);
    state.sprint = held('ShiftLeft') || held('ShiftRight');

    const dx = pendingDx;
    const dy = pendingDy;
    pendingDx = 0;
    pendingDy = 0;

    state.yaw += dx * dragYawSensitivity + keyYaw * yawSpeed * dt + pad.lookX * yawSpeed * dt;
    state.pitch = clamp(
      state.pitch - dy * dragPitchSensitivity - pad.lookY * pitchSpeed * dt,
      pitchMin,
      pitchMax
    );

    return snapshot();
  }

  function attach(element, win = typeof window !== 'undefined' ? window : null) {
    if (!element || !win || detached) return () => {};
    const doc = element.ownerDocument || (typeof document !== 'undefined' ? document : null);

    const onKeyDown = e => {
      if (e.metaKey || e.altKey || e.isComposing || isEditableTarget(e.target)) return;
      if (MOVE_CODES.has(e.code)) {
        keys.add(e.code);
        noteUserAction('keyboard');
      }
    };
    const onKeyUp = e => {
      keys.delete(e.code);
    };
    const onPointerDown = e => {
      if (state.pointerLocked) return;
      if (e.button !== 0 && e.button !== 2) return;
      pointerId = e.pointerId;
      state.dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      try { element.setPointerCapture?.(pointerId); } catch {}
      noteUserAction('unlocked-drag');
    };
    const onPointerMove = e => {
      if (state.pointerLocked) {
        applyLookDelta(e.movementX || 0, e.movementY || 0, 'pointer-lock');
        return;
      }
      if (!state.dragging || pointerId !== e.pointerId) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      applyLookDelta(dx, dy, 'unlocked-drag');
    };
    const onPointerEnd = e => {
      if (pointerId === e.pointerId) {
        state.dragging = false;
        pointerId = null;
      }
    };
    const onContextMenu = e => {
      if (state.dragging) e.preventDefault();
    };
    const onPointerLockChange = () => {
      state.pointerLocked = Boolean(doc && doc.pointerLockElement === element);
      if (state.pointerLocked) noteUserAction('pointer-lock');
    };
    const onBlur = () => releaseAll();
    const onVis = () => {
      if (doc && doc.hidden) releaseAll();
    };

    win.addEventListener('keydown', onKeyDown);
    win.addEventListener('keyup', onKeyUp);
    win.addEventListener('blur', onBlur);
    element.addEventListener('pointerdown', onPointerDown);
    element.addEventListener('pointermove', onPointerMove);
    element.addEventListener('pointerup', onPointerEnd);
    element.addEventListener('pointercancel', onPointerEnd);
    element.addEventListener('lostpointercapture', onPointerEnd);
    element.addEventListener('contextmenu', onContextMenu);
    doc?.addEventListener('pointerlockchange', onPointerLockChange);
    doc?.addEventListener('visibilitychange', onVis);

    const dispose = () => {
      win.removeEventListener('keydown', onKeyDown);
      win.removeEventListener('keyup', onKeyUp);
      win.removeEventListener('blur', onBlur);
      element.removeEventListener('pointerdown', onPointerDown);
      element.removeEventListener('pointermove', onPointerMove);
      element.removeEventListener('pointerup', onPointerEnd);
      element.removeEventListener('pointercancel', onPointerEnd);
      element.removeEventListener('lostpointercapture', onPointerEnd);
      element.removeEventListener('contextmenu', onContextMenu);
      doc?.removeEventListener('pointerlockchange', onPointerLockChange);
      doc?.removeEventListener('visibilitychange', onVis);
    };
    cleanups.push(dispose);
    return dispose;
  }

  function snapshot() {
    return {
      yaw: state.yaw,
      pitch: state.pitch,
      moveForward: state.moveForward,
      moveRight: state.moveRight,
      sprint: state.sprint,
      pointerLocked: state.pointerLocked,
      dragging: state.dragging,
      activeMode: state.activeMode,
      armed: state.armed,
      armedBy: state.armedBy,
      safeRemainingS: state.armed ? 0 : Math.max(0, state.safeStartSeconds - state.elapsedSafeS),
      userActionCount: state.userActionCount
    };
  }

  return {
    keys,
    attach,
    step,
    arm,
    resetSafeWindow,
    applyLookDelta,
    setTouchStick,
    releaseAll,
    snapshot,
    dispose() {
      detached = true;
      releaseAll();
      while (cleanups.length) cleanups.pop()();
    }
  };
}
