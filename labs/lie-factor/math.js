import { sha256 } from '../../special/scutari-walk/runtime/vendor/sha256/sha256.js'
export const HASH = '2fc4f58252175d97cf3f4d6018e3fdbcccaebd8481b1615d77ac3bd63d24d14f'
export const units = ['Disease', 'Wounds', 'Other'],
  causes = ['疫病', '战伤', '其他']
export const sourceNote =
  '本表记录的是英军东方军各医院 24 个月的合并月度统计（年化每千人死亡率 = 当月死亡人数 × 12000 ÷ 当月平均兵力）；24 拱红砖长廊属于当代建筑化空间演绎，不代称斯库台里单一医院数据。'
export const clamp = (x, lo, hi) => Math.min(Math.max(x, lo), hi)
export const annual = (n, army) => (n * 12000) / army
export const rate = (r, k = 0) => r[units[k] + '.rate']
export const volume = (i) => (i < 12 ? 'Plate I' : 'Plate II')
export const radius = (v, linear = false, unit = 0.57) => unit * (linear ? v / 100 : Math.sqrt(v / 100))
export const area = (r) => (Math.PI * r * r) / 12
export const lie = (truth, visual) =>
  truth === 1 || !Number.isFinite(truth) || !Number.isFinite(visual) ? null : (visual - 1) / (truth - 1)
export function sectors(a, b, linear = false, unit = 10) {
  const x = radius(a, linear, unit),
    y = radius(b, linear, unit)
  return {
    r: [x, y],
    areas: [area(x), area(y)],
    ratio: area(y) / area(x),
    lf: lie(b / a, area(y) / area(x)),
  }
}
export function truncate(a, b, cut) {
  const baseline = Math.min(a, b) * clamp(cut, 0, 0.65)
  const ratio = (b - baseline) / (a - baseline)
  return { baseline, ratio, lf: lie(b / a, ratio), heights: [a - baseline, b - baseline] }
}
// A pinhole camera at elevation theta, aiming at the origin. Bars straddle its axis.
export function perspective(pitch = 22, distance = 6) {
  const angle = (pitch * Math.PI) / 180,
    c = Math.cos(angle),
    s = Math.sin(angle)
  function project(x, y, z) {
    const depth = distance - z * c - y * s
    return [x / depth, (y * c - z * s) / depth]
  }
  const endpoints = [
    [-0.77, 1.25],
    [0.77, -1.25],
  ].map(([x, z]) => [-0.8, 0.8].map((y) => project(x, y, z)))
  const heights = endpoints.map(([a, b]) => b[1] - a[1])
  const ratio = heights[0] / heights[1]
  return { endpoints, heights, ratio, error: 100 * (ratio - 1), lf: lie(1, ratio) }
}
export function notes(rows, i) {
  const r = rows[i],
    d = rate(r),
    w = rate(r, 1)
  if (i === 0) return '从四月读起，先看分母。'
  if (i === 17) return '战伤 ' + w + '，超过疫病 ' + d + '。'
  if (i === 14) return '疫病回升至 ' + d + '，战伤 ' + w + '。'
  if (i === 16 || i === 19) return '疫病从 ' + rate(rows[i - 1]) + ' 回升至 ' + d + '。'
  if (i === 9) return '疫病年化率在此达到峰值。'
  if (i === 11) return '第一卷在三月收笔。'
  if (i === 12) return '跨过铜槛，第二卷从四月开始。'
  if (i === 23) return '走到末月，回看二十四拱。'
  return (
    '疫病比上月' +
    (d >= rate(rows[i - 1]) ? '上升 ' : '下降 ') +
    Math.abs(d - rate(rows[i - 1])).toFixed(1) +
    '。'
  )
}
export const digest = (rows, hash = sha256) => hash(JSON.stringify(rows))
export function checkRows(rows) {
  return (
    rows.length === 24 &&
    rows.every(
      (r, i) =>
        r.date === new Date(Date.UTC(1854, 3 + i)).toISOString().slice(0, 7) &&
        units.every((k, j) => +annual(r[k], r.Army).toFixed(1) === rate(r, j)),
    )
  )
}
export async function inspect(input, strict = false, hash = sha256) {
  const content = typeof input === 'string' ? input : JSON.stringify(input)
  try {
    const rows = JSON.parse(content),
      canonical = JSON.stringify(rows),
      fingerprint = await digest(rows, hash)
    const ok = fingerprint === HASH && (!strict || content === canonical) && checkRows(rows)
    return {
      ok,
      status: ok ? 'verified' : 'blocked',
      fingerprint,
      raw: await hash(content),
      rows: ok ? Object.freeze(rows.map(Object.freeze)) : null,
    }
  } catch {
    return { ok: false, status: 'blocked', fingerprint: null, raw: await hash(content), rows: null }
  }
}
export function corrupt(rows) {
  const copy = JSON.parse(JSON.stringify(rows))
  copy[9].Disease += 1
  return copy
}
