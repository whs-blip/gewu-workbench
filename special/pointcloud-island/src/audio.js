// Vitrine-Soundscape Calibrated Procedural Audio Engine for Point-Cloud Island
// - Default muted (zero autoplay violation);
// - Deterministic mulberry32 stereo gallery IR + pink-noise breeze/water bed;
// - Crystalline Debussy impressionist droplet grains during Cloud-Rain Point-Cloud Printing;
// - Soft grass/gravel footsteps during First-Person Micro-World Roaming.

import { mulberry32 } from './depth-engine.js';

const IMPRESSIONIST_HZ = [261.63, 293.66, 329.63, 370.0, 415.3, 466.16, 523.25, 587.33, 659.25, 739.99];

export class IslandSoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.masterGain = null;
    this.breezeGain = null;
    this.breezeFilter = null;
    this.reverbSend = null;
    this.rng = mulberry32(18860515);
    this._lastGrainAt = 0;
    this._lastStepAt = 0;
    this._roamMode = false;
  }

  _ensureContext() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    this.ctx = ctx;

    // Peak limiter (AudioParam assignments use .value per Web Audio spec)
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -8;
    limiter.knee.value = 10;
    limiter.ratio.value = 16;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.14;
    limiter.connect(ctx.destination);

    const master = ctx.createGain();
    master.gain.value = 0.0001;
    master.connect(limiter);
    this.masterGain = master;

    // Deterministic 1.15s gallery stereo impulse response
    const irLen = Math.floor(ctx.sampleRate * 1.15);
    const irBuf = ctx.createBuffer(2, irLen, ctx.sampleRate);
    const irRng = mulberry32(991999);
    for (let ch = 0; ch < 2; ch++) {
      const data = irBuf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < irLen; i++) {
        const t = i / ctx.sampleRate;
        const env = Math.exp(-t * 3.8) * (1 - Math.exp(-t * 90));
        const white = irRng() * 2 - 1;
        lp = lp * 0.72 + white * 0.28;
        data[i] = lp * env * 0.35;
      }
    }
    const convolver = ctx.createConvolver();
    convolver.buffer = irBuf;
    const wet = ctx.createGain();
    wet.gain.value = 0.32;
    convolver.connect(wet);
    wet.connect(master);
    this.reverbSend = convolver;

    // Continuous soft pink-noise breeze / distant river bed for micro-world roaming
    const bedSeconds = 3.0;
    const bedLen = Math.floor(ctx.sampleRate * bedSeconds);
    const bedBuf = ctx.createBuffer(1, bedLen, ctx.sampleRate);
    const bedData = bedBuf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < bedLen; i++) {
      const w = this.rng() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029;
      b1 = 0.985 * b1 + w * 0.032;
      b2 = 0.95 * b2 + w * 0.048;
      // Cross-fade loop seam smoothly
      const seam = Math.sin(Math.min(1, Math.min(i, bedLen - i) / (ctx.sampleRate * 0.08)) * Math.PI * 0.5);
      bedData[i] = (b0 + b1 + b2) * 0.24 * seam;
    }
    const bedSrc = ctx.createBufferSource();
    bedSrc.buffer = bedBuf;
    bedSrc.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 540;
    filter.Q.value = 0.85;

    const breezeGain = ctx.createGain();
    breezeGain.gain.value = 0.015;

    bedSrc.connect(filter);
    filter.connect(breezeGain);
    breezeGain.connect(master);
    bedSrc.start();

    this.breezeFilter = filter;
    this.breezeGain = breezeGain;
  }

  async toggle(forceState) {
    this._ensureContext();
    if (!this.ctx) return false;
    this.enabled = typeof forceState === 'boolean' ? forceState : !this.enabled;
    if (this.enabled && this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.enabled ? 0.52 : 0.0001, now, 0.035);
    return this.enabled;
  }

  setRoamMode(isRoam) {
    this._roamMode = isRoam;
    if (!this.ctx || !this.breezeGain || !this.breezeFilter) return;
    const now = this.ctx.currentTime;
    this.breezeGain.gain.setTargetAtTime(isRoam ? 0.075 : 0.018, now, 0.12);
    this.breezeFilter.frequency.setTargetAtTime(isRoam ? 760 : 480, now, 0.15);
  }

  /**
   * Plays soft crystalline paint-droplet chime grains while cloud-rain printing advances.
   */
  triggerRainDroplet(progress01 = 0.5) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this._lastGrainAt < 0.055) return;
    this._lastGrainAt = now;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const pan = this.ctx.createStereoPanner();

    const idx = Math.min(
      IMPRESSIONIST_HZ.length - 1,
      Math.max(0, Math.floor(progress01 * 6 + this.rng() * 4))
    );
    const baseHz = IMPRESSIONIST_HZ[idx] * (this.rng() > 0.72 ? 2 : 1);

    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseHz, now);
    osc.frequency.exponentialRampToValueAtTime(baseHz * 1.006, now + 0.18);

    pan.pan.setValueAtTime((this.rng() - 0.5) * 1.3, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.065, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

    osc.connect(gain);
    gain.connect(pan);
    pan.connect(this.masterGain);
    if (this.reverbSend) pan.connect(this.reverbSend);

    osc.start(now);
    osc.stop(now + 0.26);
  }

  /**
   * Plays a gentle miniature grass/stone footstep cue while walking inside the point-cloud world.
   */
  triggerFootstep(speedNorm = 0.6) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this._lastStepAt < 0.34) return;
    this._lastStepAt = now;

    const dur = 0.065;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.exp((-i / len) * 6.5);
      ch[i] = (this.rng() * 2 - 1) * env;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 920 + this.rng() * 340;
    bp.Q.value = 1.6;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.055 * Math.min(1, speedNorm), now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
  }

  dispose() {
    if (this.ctx) {
      this.ctx.close();
      this.ctx = null;
    }
  }
}
