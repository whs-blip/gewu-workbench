import { clamp, notes } from '../../../labs/lie-factor/math.js'
export const narration = {
  0: '四月，八千五百七十一名士兵。先看每千人的标尺。',
  8: '十二月的靛蓝扇面陡然伸长。下一拱还要高。',
  9: '一月，疫病死亡 2761 人。年化率并非当月死亡比例。',
  11: '三月止笔。向前五米，跨过两卷之间的铜槛。',
  12: '第二卷，窗扇打开。光线是展陈设计，不能用它推断因果。',
  14: '六月，疫病年化率回升至 247.6，战伤为 64.5。',
  16: '八月，疫病再次回升至 129.9。',
  17: '九月，战伤的朱色扇面比疫病的靛蓝扇面更大。',
  19: '十一月，疫病从 32.8 回升至 56.4。',
  23: '最后一拱。三类数字仍有不同的方向。',
}
export function governor(base) {
  const seen = new Set()
  return {
    takeOver(s) {
      if (s.mode !== 'watch') return false
      base.take(s)
      s.bob = 0
      return true
    },
    cue(i, time) {
      if (!base.allow('arch' + i, time)) return false
      if (seen.has(i)) return false
      seen.add(i)
      return true
    },
    restart() {
      seen.clear()
    },
    get takeovers() {
      return base.takeovers
    },
    get blocked() {
      return base.blocked
    },
  }
}
export function tour(s, guard, arrive) {
  let anchor = s.i,
    progress = 0,
    dwell = 2.4
  function reset() {
    anchor = s.i
    progress = 0
    dwell = narration[anchor] ? 3.8 : 1.12
  }
  function advance(dt) {
    if (s.mode !== 'watch' || anchor === 23) return
    if (dwell > 0) {
      dwell -= dt
      return
    }
    if (s.still) {
      s.walk = 5 * ++anchor
      s.i = anchor
      arrive()
      reset()
      dwell += 2.8
      return
    }
    progress = clamp(progress + dt / 4.95, 0, 1)
    const blend = progress * progress * (3 - 2 * progress)
    s.walk = (anchor + blend) * 5
    s.yaw = 0.033 * Math.sin(progress * 2 * Math.PI)
    s.pitch = 0.136 + 0.016 * Math.sin(progress * Math.PI)
    s.bob = 0
    if (progress >= 1) {
      s.i = ++anchor
      arrive()
      reset()
    }
  }
  return { advance, reset }
}
