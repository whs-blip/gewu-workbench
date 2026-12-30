import { rate } from '../../../labs/lie-factor/math.js'
export const mixLabels = ['弦鸣', '脉冲', '脚步', '回声']
export const tone = (row) => ({ hz: 65 + rate(row) * 0.094, pulses: rate(row, 1) * 0.038 })
export function sound() {
  let ctx,
    ir,
    osc,
    bed,
    echo,
    output,
    hiss,
    timer = 0,
    key = -1,
    stopped = true,
    phase = 0
  const mix = [0.43, 0.55, 0.43, 0.27]
  function start() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume()
      return
    }
    if (!window.AudioContext) return
    ctx = new AudioContext()
    const len = Math.round(ctx.sampleRate * 2.1)
    const impulse = ctx.createBuffer(2, len, ctx.sampleRate)
    let seed = 1858
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1
    for (let channel = 0; channel < 2; channel++) {
      const a = impulse.getChannelData(channel)
      for (let j = 0; j < len; j++) a[j] = random() * Math.pow(1 - j / len, 4) * 0.24
      for (const t of [0.026, 0.061, 0.101, 0.163]) a[Math.round(t * ctx.sampleRate) + channel * 73] = 0.74
    }
    output = ctx.createGain()
    output.gain.value = 0.65
    output.connect(ctx.destination)
    ir = ctx.createConvolver()
    ir.buffer = impulse
    echo = ctx.createGain()
    echo.gain.value = mix[3]
    ir.connect(echo).connect(output)
    bed = ctx.createGain()
    bed.gain.value = 0
    bed.connect(output)
    bed.connect(ir)
    osc = ctx.createOscillator()
    osc.setPeriodicWave(
      ctx.createPeriodicWave(
        new Float32Array(8),
        new Float32Array([0, 1, 0.53, 0.18, 0.1, 0.07, 0.09, 0.036]),
      ),
    )
    osc.connect(bed)
    osc.start()
    hiss = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.18), ctx.sampleRate)
    let a = hiss.getChannelData(0)
    for (let j = 0; j < a.length; j++) a[j] = random() * Math.exp((-j / a.length) * 5)
  }
  function pulse(step, damp) {
    if (!ctx || stopped) return
    let src = step ? ctx.createBufferSource() : ctx.createOscillator()
    if (step) {
      src.buffer = hiss
      src.playbackRate.value = damp ? 0.81 : 1.14
    } else {
      src.type = 'sine'
      src.frequency.value = 208
    }
    const now = ctx.currentTime,
      amp = ctx.createGain(),
      filter = ctx.createBiquadFilter()
    filter.frequency.value = step ? (damp ? 550 : 1190) : 450
    const level = mix[step ? 2 : 1] * (step ? 0.48 : 0.085)
    amp.gain.setValueAtTime(0, now)
    amp.gain.linearRampToValueAtTime(level, now + 0.009)
    amp.gain.exponentialRampToValueAtTime(0.00001, now + 0.22)
    src.connect(filter).connect(amp)
    amp.connect(output)
    amp.connect(ir)
    src.onended = () => {
      src.disconnect()
      filter.disconnect()
      amp.disconnect()
    }
    src.start()
    src.stop(now + 0.24)
  }
  function pause(v = true) {
    stopped = v
    key = -1
    timer = phase = 0
    if (ctx) {
      output.gain.cancelScheduledValues(ctx.currentTime)
      output.gain.setTargetAtTime(v ? 0 : 0.65, ctx.currentTime, 0.013)
      if (v) {
        bed.gain.cancelScheduledValues(ctx.currentTime)
        bed.gain.value = 0
        ir.disconnect()
        ir.connect(echo)
      }
    }
  }
  function step(row, i, dt, delta) {
    if (!ctx || stopped) return
    const t = ctx.currentTime,
      s = tone(row)
    if (key !== i) {
      key = i
      osc.frequency.setTargetAtTime(s.hz, t, 0.12)
      phase = 0
      bed.gain.setTargetAtTime(0.11 * mix[0], t, 0.11)
      echo.gain.setTargetAtTime(mix[3], t, 0.09)
    }
    phase += s.pulses * dt
    if (phase >= 1) {
      phase %= 1
      pulse(false)
    }
    timer += delta
    if (timer >= 0.84) {
      timer %= 0.84
      pulse(true, i < 12)
    }
  }
  return {
    mix,
    start,
    pause,
    step,
    refresh() {
      key = -1
    },
    async dispose() {
      if (ctx) {
        osc.stop()
        await ctx.close()
        ctx = null
      }
    },
  }
}
