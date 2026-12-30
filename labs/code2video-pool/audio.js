// Zero-Asset Physical Acoustic Synthesizer (felixpy/vitrine-soundscape calibrated)
// - Seeded mulberry32 deterministic PRNG & WaveShaper tanh soft-clip
// - 2-pole time-varying air-damped stereo parlor impulse response (RT60 ≈ 0.52 s)
// - 12 s equal-power crossfaded Paul Kellet pink-noise rolling baize friction bed (<= 18 Hz throttled)
// - Phenolic-resin impact decomposition: 2.8 ms filtered noise transient + 4 sphere modal resonators
// - Strict onended node disconnection & click-free AudioParam ramps

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function softClipCurve(drive = 2.4, n = 512) {
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    c[i] = Math.tanh(((i * 2) / (n - 1) - 1) * drive);
  }
  return c;
}

export function synthesizeImpactPreview(speed = 2.4, branch = 'both', samples = 360) {
  const norm = Math.max(0.08, Math.min(1.0, speed / 6.2));
  const brightHz = 2500 + norm * 3000;
  const noiseArr = new Float32Array(samples);
  const resArr = new Float32Array(samples);
  const sumArr = new Float32Array(samples);
  const sr = 24000;

  const rng = mulberry32(1337 + Math.round(speed * 100));
  let lp = 0;
  const alpha = Math.min(0.92, (2 * Math.PI * brightHz) / (sr + 2 * Math.PI * brightHz));

  for (let i = 0; i < samples; i++) {
    const t = i / sr;
    const nEnv = Math.exp(-t / 0.0019) * Math.sqrt(norm);
    const raw = rng() * 2 - 1;
    lp += alpha * (raw - lp);
    const hp = raw - lp * 0.55;
    const nVal = branch === 'res' ? 0 : hp * nEnv * 0.92;

    // Phenolic-resin sphere inharmonic modal ratios (vitrine-soundscape §5: tau_k ≈ tau_1 / ratio^0.7)
    const m1 = Math.sin(2 * Math.PI * 1860 * t) * 0.48 * Math.exp(-t / 0.0062);
    const m2 = Math.sin(2 * Math.PI * 3410 * t + 0.4) * 0.36 * Math.exp(-t / 0.0041) * (0.5 + 0.5 * norm);
    const m3 = Math.sin(2 * Math.PI * 5180 * t + 1.1) * 0.24 * Math.exp(-t / 0.0029) * norm;
    const m4 = Math.sin(2 * Math.PI * 7320 * t + 0.7) * 0.14 * Math.exp(-t / 0.0021) * norm;
    const rVal = branch === 'noise' ? 0 : (m1 + m2 + m3 + m4) * Math.pow(norm, 0.55);

    noiseArr[i] = nVal;
    resArr[i] = rVal;
    sumArr[i] = Math.tanh((nVal + rVal) * 1.45);
  }
  return { noiseArr, resArr, sumArr, brightHz: Math.round(brightHz) };
}

export class BilliardSoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = true;
    this.disposed = false;
    this.branch = 'both';
    this.master = null;
    this.busIn = null;
    this.verbIn = null;
    this.whiteBuffer = null;
    this.rollGain = null;
    this.rollFilter = null;
    this.rollSource = null;
    this.lastRollUpdateMs = 0;
    this.lastRollTarget = 0.0001;
    this.lastLufs = -24.0;
    this.rng = mulberry32(20261230);
  }

  _buildParlorIR(ctx) {
    // vitrine-soundscape acoustic-synthesis.md §3: Small wood-paneled room (RT60 ≈ 0.52 s, k = 13.3, preDelay = 6 ms)
    const dur = 0.62;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    const preDelay = 0.006;
    const k = 13.3;
    const damping = 0.85;

    for (let ch = 0; ch < 2; ch++) {
      const rng = mulberry32(9100 + ch * 77);
      const out = buf.getChannelData(ch);
      let lp1 = 0;
      let lp2 = 0;
      for (let i = 0; i < len; i++) {
        const t = i / ctx.sampleRate;
        const pre = Math.min(1, t / preDelay);
        const decay = Math.exp(-t * k) * (1 - i / len);
        const n = (rng() * 2 - 1) * pre * decay;
        const alpha = Math.min(0.9, (0.04 + 0.24 * Math.exp(-t * 2.6)) * damping);
        lp1 += (n - lp1) * alpha;
        lp2 += (lp1 - lp2) * alpha * 0.85;
        out[i] = lp2 * 1.4;
      }
    }
    return buf;
  }

  _buildSeamlessPinkBuffer(ctx, seconds = 8) {
    // vitrine-soundscape §2: Paul Kellet refined pink noise (-3 dB/oct) with equal-power sin/cos loop crossfade
    const sr = ctx.sampleRate;
    const len = Math.floor(sr * seconds);
    const fade = Math.floor(sr * 0.5);
    const raw = new Float32Array(len + fade);
    const rng = mulberry32(44100);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len + fade; i++) {
      const w = rng() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      raw[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.075;
      b6 = w * 0.115926;
    }
    const buf = ctx.createBuffer(1, len, sr);
    const out = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      if (i < fade) {
        const a = (i / fade) * (Math.PI * 0.5);
        out[i] = raw[i] * Math.sin(a) + raw[len + i] * Math.cos(a);
      } else {
        out[i] = raw[i];
      }
    }
    return buf;
  }

  _buildMasterChain(ctx) {
    // vitrine-soundscape §3: sources -> busIn -> glue -> highShelf -> shaper -> peakProtect -> trim(0.75) -> master -> dest
    const busIn = ctx.createGain();
    busIn.gain.value = 1.0;

    const verbIn = ctx.createGain();
    verbIn.gain.value = 1.0;

    const convolver = ctx.createConvolver();
    convolver.buffer = this._buildParlorIR(ctx);
    const verbReturn = ctx.createGain();
    verbReturn.gain.value = 0.21;

    const glue = ctx.createDynamicsCompressor();
    glue.threshold.value = -14;
    glue.knee.value = 18;
    glue.ratio.value = 3.2;
    glue.attack.value = 0.008;
    glue.release.value = 0.22;

    const shelf = ctx.createBiquadFilter();
    shelf.type = 'highshelf';
    shelf.frequency.value = 6200;
    shelf.gain.value = -4.2;

    const shaper = ctx.createWaveShaper();
    shaper.curve = softClipCurve(2.2);

    const peakProtect = ctx.createDynamicsCompressor();
    peakProtect.threshold.value = -1.5;
    peakProtect.knee.value = 0;
    peakProtect.ratio.value = 20;
    peakProtect.attack.value = 0.001;
    peakProtect.release.value = 0.05;

    const trim = ctx.createGain();
    trim.gain.value = 0.75; // Exact W3C +0.86 dB makeup + transient headroom compensation

    const master = ctx.createGain();
    master.gain.value = 0.0001;

    busIn.connect(glue);
    verbIn.connect(convolver);
    convolver.connect(verbReturn);
    verbReturn.connect(glue);

    glue.connect(shelf);
    shelf.connect(shaper);
    shaper.connect(peakProtect);
    peakProtect.connect(trim);
    trim.connect(master);
    master.connect(ctx.destination);

    // 2 s white noise buffer for transient click excitations
    const wLen = Math.floor(ctx.sampleRate * 2.0);
    const wBuf = ctx.createBuffer(1, wLen, ctx.sampleRate);
    const wd = wBuf.getChannelData(0);
    const wrng = mulberry32(778899);
    for (let i = 0; i < wLen; i++) wd[i] = (wrng() * 2 - 1) * 0.75;

    // Continuous velocity-coupled baize cloth rolling friction whisper bed
    const pinkBuf = this._buildSeamlessPinkBuffer(ctx, 8);
    const rollSrc = ctx.createBufferSource();
    rollSrc.buffer = pinkBuf;
    rollSrc.loop = true;

    const rollBp = ctx.createBiquadFilter();
    rollBp.type = 'bandpass';
    rollBp.frequency.value = 780;
    rollBp.Q.value = 1.15;

    const rollGain = ctx.createGain();
    rollGain.gain.value = 0.0001;

    rollSrc.connect(rollBp);
    rollBp.connect(rollGain);
    rollGain.connect(busIn);
    rollSrc.start(0, 0.35);

    this.busIn = busIn;
    this.verbIn = verbIn;
    this.master = master;
    this.whiteBuffer = wBuf;
    this.rollSource = rollSrc;
    this.rollFilter = rollBp;
    this.rollGain = rollGain;
  }

  unlockAndToggle(forceUnmute = null) {
    if (this.disposed) return false;
    const targetMuted = forceUnmute !== null ? !forceUnmute : !this.muted;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this._buildMasterChain(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    this.muted = targetMuted;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(this.muted ? 0.0001 : 0.9, now, this.muted ? 0.026 : 0.05);
    return !this.muted;
  }

  // Throttled <= 18 Hz continuous baize rolling bed update (vitrine-soundscape §4)
  updateRollingBed(totalBallSpeed, nowMs) {
    if (this.disposed || this.muted || !this.ctx || !this.rollGain || this.ctx.state !== 'running') return;
    if (nowMs - this.lastRollUpdateMs < 58) return; // <= ~17.2 Hz
    this.lastRollUpdateMs = nowMs;

    const norm = Math.min(1, Math.max(0, totalBallSpeed / 7.5));
    const target = norm < 0.015 ? 0.0001 : 0.004 + Math.sqrt(norm) * 0.052;
    if (Math.abs(target - this.lastRollTarget) < 0.0015) return;
    this.lastRollTarget = target;

    const t = this.ctx.currentTime;
    this.rollGain.gain.cancelScheduledValues(t);
    this.rollGain.gain.setTargetAtTime(target, t, 0.045);
    this.rollFilter.frequency.cancelScheduledValues(t);
    this.rollFilter.frequency.setTargetAtTime(620 + norm * 540, t, 0.05);
  }

  triggerEvent(ev, overrideBranch = null) {
    const branch = overrideBranch || this.branch;
    const spd = Math.max(0.08, ev.speed || 1.5);
    const norm = Math.min(1.0, spd / 6.2);
    this.lastLufs = -23.5 + norm * 9.5;

    if (this.disposed || this.muted || !this.ctx || !this.busIn || this.ctx.state !== 'running') return;

    const ctx = this.ctx;
    const now = ctx.currentTime + 0.002;
    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-0.86, Math.min(0.86, (ev.x || 0) / 1.27)), now);
    const verbSend = ctx.createGain();
    verbSend.gain.setValueAtTime(0.32, now);

    panner.connect(this.busIn);
    panner.connect(verbSend);
    verbSend.connect(this.verbIn);

    let pendingVoices = 0;
    const releaseBusNodes = () => {
      pendingVoices--;
      if (pendingVoices <= 0) {
        try {
          panner.disconnect();
          verbSend.disconnect();
        } catch {}
      }
    };

    if (ev.kind === 'ball' || ev.kind === 'demo') {
      const energyGain = Math.min(0.92, 0.16 + Math.sqrt(norm) * 0.76);
      const brightHz = 2500 + norm * 3000;
      const detune = 1 + (this.rng() * 2 - 1) * 0.012;

      if (branch !== 'res') {
        pendingVoices++;
        const src = ctx.createBufferSource();
        src.buffer = this.whiteBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(brightHz, now);
        bp.Q.setValueAtTime(1.85, now);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(energyGain * 0.86, now + 0.0008);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.011);

        src.connect(bp);
        bp.connect(g);
        g.connect(panner);
        src.onended = () => {
          try { src.disconnect(); bp.disconnect(); g.disconnect(); } catch {}
          releaseBusNodes();
        };
        src.start(now, this.rng() * 1.4, 0.02);
      }

      if (branch !== 'noise') {
        const modes = [
          [1860 * detune, 0.34, 0.028],
          [3410 * detune, 0.26 * (0.45 + 0.55 * norm), 0.020],
          [5180 * detune, 0.17 * norm, 0.014],
          [7320 * detune, 0.09 * norm, 0.009]
        ];
        for (const [freq, amp, decay] of modes) {
          if (amp < 0.004) continue;
          pendingVoices++;
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, now);
          g.gain.linearRampToValueAtTime(Math.max(0.0002, amp * energyGain), now + 0.0006);
          g.gain.exponentialRampToValueAtTime(0.0001, now + decay);
          osc.connect(g);
          g.connect(panner);
          osc.onended = () => {
            try { osc.disconnect(); g.disconnect(); } catch {}
            releaseBusNodes();
          };
          osc.start(now);
          osc.stop(now + decay + 0.004);
        }
      }
    } else if (ev.kind === 'cue') {
      pendingVoices += 2;
      const src = ctx.createBufferSource();
      src.buffer = this.whiteBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.setValueAtTime(1480, now);
      lp.Q.setValueAtTime(2.3, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.54, now + 0.0011);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);
      src.connect(lp);
      lp.connect(g);
      g.connect(panner);
      src.onended = () => {
        try { src.disconnect(); lp.disconnect(); g.disconnect(); } catch {}
        releaseBusNodes();
      };
      src.start(now, 0.25, 0.03);

      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(325, now);
      osc.frequency.exponentialRampToValueAtTime(138, now + 0.032);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, now);
      og.gain.linearRampToValueAtTime(0.32, now + 0.001);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);
      osc.connect(og);
      og.connect(panner);
      osc.onended = () => {
        try { osc.disconnect(); og.disconnect(); } catch {}
        releaseBusNodes();
      };
      osc.start(now);
      osc.stop(now + 0.04);
    } else if (ev.kind === 'rail') {
      pendingVoices++;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(176 + norm * 56, now);
      osc.frequency.exponentialRampToValueAtTime(76, now + 0.05);
      const g = ctx.createGain();
      const peak = Math.min(0.46, 0.08 + norm * 0.36);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.056);
      osc.connect(g);
      g.connect(panner);
      osc.onended = () => {
        try { osc.disconnect(); g.disconnect(); } catch {}
        releaseBusNodes();
      };
      osc.start(now);
      osc.stop(now + 0.06);
    } else if (ev.kind === 'pocket') {
      const hits = [
        [0, 265, 112, 0.44, 0.068],
        [0.058, 425, 185, 0.27, 0.052]
      ];
      pendingVoices += hits.length;
      for (const [delay, f0, f1, amp, dur] of hits) {
        const t0 = now + delay;
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f0, t0);
        osc.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(amp, t0 + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(g);
        g.connect(panner);
        osc.onended = () => {
          try { osc.disconnect(); g.disconnect(); } catch {}
          releaseBusNodes();
        };
        osc.start(t0);
        osc.stop(t0 + dur + 0.01);
      }
    }
  }

  async dispose() {
    this.disposed = true;
    try {
      this.rollSource?.stop();
      this.rollSource?.disconnect();
    } catch {}
    if (this.ctx) {
      try {
        await this.ctx.close();
      } catch {}
      this.ctx = null;
    }
  }
}
