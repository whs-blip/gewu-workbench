// Procedural tactile foley synthesizer for Pack-S3 (muted by default; zero external audio files).
export function createSound(onCaption = () => {}) {
  let ctx = null;
  let enabled = false;

  function ensure() {
    if (!ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur, gainPeak, type = 'sine', slideTo = null) {
    if (!enabled) return;
    const ac = ensure();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(now);
    osc.stop(now + dur + 0.015);
  }

  return {
    isEnabled: () => enabled,
    toggle: () => {
      enabled = !enabled;
      if (enabled) {
        ensure();
        tone(520, 0.09, 0.04, 'triangle', 680);
        onCaption('【声场已开】胡桃木转轴与微舵机拟音就绪');
      } else {
        onCaption('【静音模式】所有视觉与标注仍可独立完成检验');
      }
      return enabled;
    },
    playHinge: (opening) => {
      onCaption(opening ? '【木翼翻开 75°】黄铜转轴轻响，深青羽脉板展开' : '【木翼合拢】胡桃木翼缘轻扣回位');
      tone(opening ? 240 : 190, 0.14, 0.055, 'triangle', opening ? 410 : 120);
    },
    playNod: () => {
      onCaption('【13.8° 温柔点首】微舵机低声牵动四连杆，翼缝掠过一线 2200 K 暖光');
      tone(145, 0.34, 0.032, 'sine', 182);
    },
    playSwitch: (label) => {
      onCaption(label);
      tone(840, 0.055, 0.035, 'triangle', 620);
    },
    playAlert: () => {
      onCaption('【干涉警告】Rev.A 背面直插排针撞入四连杆 360° 包络');
      tone(310, 0.16, 0.045, 'sawtooth', 220);
    },
    dispose: async () => {
      enabled = false;
      if (ctx) {
        try { await ctx.close(); } catch {}
        ctx = null;
      }
    }
  };
}
