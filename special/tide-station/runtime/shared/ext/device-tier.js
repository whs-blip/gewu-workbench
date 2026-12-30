export const tierOf = (hint) =>
  ['low', 'med', 'high'].includes(hint) ? hint : navigator.hardwareConcurrency < 5 ? 'low' : 'med'
export const scales = { low: 0.72, med: 0.9, high: 1 }
export function sampler() {
  let frames = []
  return (ms, clear = false) => {
    if (clear) frames = []
    if (ms > 0) frames.push(ms)
    if (frames.length > 150) frames.shift()
    const a = frames.slice().sort((a, b) => a - b)
    return {
      samples: a.length,
      fps: a.length ? (1000 * a.length) / a.reduce((s, x) => s + x) : 0,
      p50: a[Math.floor(0.5 * a.length)] || 0,
      p95: a[Math.floor(0.95 * a.length)] || 0,
    }
  }
}
