export function director() {
  let last = new Map()
  return {
    takeovers: 0,
    blocked: 0,
    take(s) {
      if (s.mode !== 'watch') return
      s.mode = 'play'
      this.takeovers++
      s.nextDemo = Infinity
    },
    allow(key, t = performance.now()) {
      if (t - (last.get(key) ?? -Infinity) < 650) {
        this.blocked++
        return false
      }
      last.set(key, t)
      return true
    },
  }
}
