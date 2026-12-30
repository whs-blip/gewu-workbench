export const tracks = ['暴雨', '水流', '棘轮', '声波', '铜钟', '广播']
export function sound(director, caption) {
  const levels = [0.47, 0.35, 0.72, 0.65, 0.68, 0.68]
  let ctx,
    bus = [],
    noise,
    ir,
    master,
    mute = false,
    speech,
    voice
  function start() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume()
      return
    }
    if (!window.AudioContext) return
    ctx = new AudioContext()
    master = ctx.createDynamicsCompressor()
    master.threshold.value = -13
    master.ratio.value = 7
    master.connect(ctx.destination)
    ir = ctx.createConvolver()
    const sr = ctx.sampleRate,
      b = ctx.createBuffer(2, Math.floor(sr * 1.85), sr)
    for (let channel = 0; channel < 2; channel++) {
      let samples = b.getChannelData(channel)
      for (let i = 0; i < samples.length; i++)
        samples[i] = (Math.random() * 2 - 1) * Math.exp((-i / sr) * 4.12) * 0.48
      for (let t of [0.029, 0.061, 0.113, 0.152]) samples[Math.floor((t + channel * 0.003) * sr)] = 0.94
    }
    ir.buffer = b
    const send = ctx.createGain()
    send.gain.value = 0.27
    ir.connect(send).connect(master)
    bus = levels.map((v) => {
      let g = ctx.createGain()
      g.gain.value = v
      g.connect(master)
      g.connect(ir)
      return g
    })
    noise = ctx.createBuffer(1, sr * 3, sr)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    for (let i = 0; i < 2; i++) {
      let f = ctx.createBiquadFilter()
      f.type = i ? 'lowpass' : 'bandpass'
      f.frequency.value = i ? 270 : 3220
      let g = ctx.createGain()
      g.gain.value = i ? 0.38 : 0.104
      let src = ctx.createBufferSource()
      src.buffer = noise
      src.loop = true
      src.connect(f).connect(g).connect(bus[i])
      src.start()
    }
    voice = window.speechSynthesis?.getVoices().find((v) => v.localService && /^zh/i.test(v.lang))
  }
  function tone(channel, hz, end, duration, level, delay = 0, type = 'sine') {
    if (!ctx || ctx.state === 'suspended') return
    const t = ctx.currentTime + delay,
      g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(level, t + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    g.connect(bus[channel])
    const o = type === 'noise' ? ctx.createBufferSource() : ctx.createOscillator()
    if (type === 'noise') {
      o.buffer = noise
      let f = ctx.createBiquadFilter()
      f.type = 'bandpass'
      f.frequency.setValueAtTime(hz, t)
      f.frequency.exponentialRampToValueAtTime(end, t + duration)
      o.connect(f).connect(g)
    } else {
      o.type = type
      o.frequency.setValueAtTime(hz, t)
      o.frequency.exponentialRampToValueAtTime(end, t + duration)
      o.connect(g)
    }
    o.start(t)
    o.stop(t + duration + 0.005)
  }
  function event(type, n = 1, text = '') {
    if (mute) return
    const lines = {
      arm: '棘轮咬合，闸门升起',
      shot: '声波掠过水面',
      hit: '金核共鸣　×' + n,
      crack: '铁箍断开，金核露出',
      bank: '铜钟响，存入 ' + n + ' 分',
      beacon: '导流标落水，涡流聚拢',
      anchor: '脉冲锚展开，水流放慢',
      breach: '涌潮拍闸，待入账清零',
      over: '满阶缓流，持续 7.5 秒',
      switch: '谐振环换挡',
      zone: text,
    }
    if (type === 'zone' && !director.allow(text)) return
    caption(lines[type])
    if (type === 'zone') {
      tone(5, 714, 714, 0.19, 0.2)
      tone(5, 532, 532, 0.26, 0.17, 0.18)
      if (voice && levels[5]) {
        speech = new SpeechSynthesisUtterance(text)
        speech.voice = voice
        speech.lang = voice.lang
        speech.volume = levels[5]
        speechSynthesis.speak(speech)
      }
    } else if (type === 'bank' || type === 'over') {
      for (const [i, k] of [1, 1.5, 2, 2.39, 3.04].entries())
        tone(4, 264 * k, 262 * k, 1.45, 0.26 / (1 + i), i * 0.024)
    } else if (type === 'arm' || type === 'switch') {
      for (let j = 0; j < (type === 'arm' ? 12 : 3); j++) {
        tone(2, 1570, 340, 0.098, 0.36, j * 0.056, 'noise')
        tone(2, 305, 185, 0.074, 0.16, j * 0.056, 'triangle')
      }
      tone(2, 113, 47, 0.96, 0.25)
    } else if (type === 'shot') {
      tone(3, 710, 125, 0.18, 0.17)
      tone(3, 1510, 117, 0.18, 0.26, 0, 'noise')
    } else if (type === 'hit' || type === 'crack') {
      let f = 261.626 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][n - 1] / 12)
      tone(3, f * 2.02, f * 2, 0.37, 0.24)
      tone(3, f, f, 0.53, 0.25)
      tone(2, 2400, 650, 0.19, 0.43, 0, 'noise')
    } else {
      tone(1, 1380, 220, 0.56, 0.49, 0, 'noise')
      tone(1, type === 'breach' ? 81 : 188, 34, 0.81, 0.41)
    }
  }
  function pause(value) {
    mute = value
    if (value) {
      ctx?.suspend()
      if (speech) window.speechSynthesis.cancel()
    } else ctx?.resume()
  }
  return {
    levels,
    start,
    event,
    pause,
    drop: () => tone(0, 508, 994, 0.145, 0.064),
    mix(i, v) {
      levels[i] = v
      if (ctx) bus[i].gain.setTargetAtTime(v, ctx.currentTime, 0.032)
    },
    async dispose() {
      if (speech) window.speechSynthesis.cancel()
      await ctx?.close()
      ctx = null
      bus = []
    },
  }
}
