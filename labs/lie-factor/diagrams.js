// Labels, paths and marks share CSS-pixel coordinates. No chart bitmap is pre-rendered.
const gold = '#d7b077',
  pale = '#f7e2bb',
  red = '#f19379',
  teal = '#73c9ba'
function chart(id) {
  const obj = document.getElementById(id),
    w = obj.clientWidth,
    h = obj.clientHeight
  const dpr = Math.min(3, Math.max(2, devicePixelRatio))
  obj.width = Math.round(w * dpr)
  obj.height = Math.round(h * dpr)
  const c = obj.getContext('2d')
  c.scale(dpr, dpr)
  const f = Math.min(w / 238, h / 155)
  function line(x, y, x2, y2, color, wd = 0.9, dashed = false) {
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x2, y2)
    c.strokeStyle = color
    c.lineWidth = wd
    c.setLineDash(dashed ? [3, 4] : [])
    c.stroke()
    c.setLineDash([])
  }
  function text(x, y, s, col = pale, size = 12, align = 'center') {
    c.font = size * f + 'px Georgia, "Noto Serif CJK SC", serif'
    c.textAlign = align
    c.fillStyle = col
    c.fillText(s, x, y)
  }
  function metal(tone, x, w) {
    const g = c.createLinearGradient(x, 0, x + w, 0)
    for (const [v, col] of [
      [0, tone + '64'],
      [0.15, tone + 'db'],
      [0.34, tone + '87'],
      [0.66, tone + '6c'],
      [1, tone + '30'],
    ])
      g.addColorStop(v, col)
    c.strokeStyle = tone
    c.fillStyle = g
    c.lineWidth = 1.2 * f
  }
  return { c, w, h, f, line, text, metal }
}
export function petals(id, rs, labels, wrong) {
  const { c, w, h, f, line, text, metal } = chart(id),
    tint = wrong ? red : teal
  const maxR = Math.min(w * 0.406, h * 0.72),
    base = h * 0.8
  line(0.03 * w, base, 0.97 * w, base, gold + '7a')
  for (let i = 0; i < 2; i++) {
    const x = w * (i ? 0.718 : 0.27),
      r = (maxR * rs[i]) / Math.max(...rs)
    c.save()
    c.translate(x, base)
    for (let j = 1; j <= 6; j++) {
      c.beginPath()
      c.arc(0, 0, (maxR * j) / 6, -Math.PI * 0.827, -Math.PI * 0.173)
      c.strokeStyle = j === 6 ? gold + '85' : gold + '39'
      c.lineWidth = 0.65
      c.stroke()
    }
    for (let j = -30; j <= 30; j++) {
      c.save()
      c.rotate((j * Math.PI) / 90)
      line(0, -maxR * (j % 5 ? 0.984 : 0.953), 0, -maxR * 1.016, gold + 'ae', 0.8)
      if (j % 10 === 0) line(0, 0, 0, -maxR, gold + '3b', 0.7)
      c.restore()
    }
    for (const j of [-1, 1]) {
      c.save()
      c.rotate((j * Math.PI) / 12)
      line(0, 0, 0, -maxR * 1.035, gold + 'ab', 0.7, true)
      c.restore()
    }
    metal(tint, -0.25882 * r, 0.51764 * r)
    c.beginPath()
    c.moveTo(0, 0)
    c.arc(0, 0, r, (-Math.PI * 7) / 12, (-Math.PI * 5) / 12)
    c.closePath()
    c.fill()
    c.stroke()
    c.save()
    c.clip()
    for (let j = -19; j <= 19; j++) {
      c.save()
      c.rotate((j * Math.PI) / 228)
      line(0, 0, 0, -r, tint + '53', 0.5)
      line(0, -r, 0, -r + f * (j % 4 ? 3 : 6), pale, 0.7)
      c.restore()
    }
    c.restore()
    text(0, 20 * f, (i ? '乙  ' : '甲  ') + labels[i], pale, 13)
    c.restore()
  }
}
export function projections(v) {
  const { c, w, h, f, line, text, metal } = chart('projection')
  const pts = v.endpoints.flat(),
    k = Math.min(
      (h * 0.66) / Math.max(...v.heights),
      (w * 0.87) / (pts[3][0] - pts[1][0]),
      (h * 0.69) / (Math.max(...pts.map((v) => v[1])) - Math.min(...pts.map((v) => v[1]))),
    )
  const y0 = h * 0.425 + (k * (Math.max(...pts.map((v) => v[1])) + Math.min(...pts.map((v) => v[1])))) / 2
  const x0 = w * 0.5 - (k * (pts[3][0] + pts[1][0])) / 2
  const ends = v.endpoints.map((ends) => ends.map(([x, y]) => [x0 + x * k, y0 - y * k]))
  for (let j = 0; j < 2; j++) line(...ends[0][j], ...ends[1][j], gold, 0.9, true)
  for (let i = 0; i < 2; i++) {
    const [[x, b], [u, t]] = ends[i],
      width = 0.092 * k * v.heights[i],
      color = i ? teal : red
    metal(color, u - width, 2 * width)
    c.beginPath()
    c.moveTo(x - width, b)
    c.lineTo(u - width, t)
    c.lineTo(u + width, t)
    c.lineTo(x + width, b)
    c.closePath()
    c.fill()
    c.stroke()
    const xx = (x + u) / 2 + (i ? 1 : -1) * (width + 8 * f)
    line(xx, b, xx, t, color)
    for (const y of [t, b]) line(xx - 3 * f, y, xx + 3 * f, y, color)
    text(w * (i ? 0.744 : 0.256), h * 0.948, (i ? '远  ' : '近  ') + (b - t).toFixed(1) + ' px', color)
  }
  return v.heights.map((v) => k * v)
}
export function bars(v, a, b) {
  const { c, w, h, f, line, text, metal } = chart('bars'),
    base = h * 0.8
  for (let j = 0; j <= 4; j++)
    line(w * 0.15, base - h * 0.154 * j, w * 0.94, base - h * 0.154 * j, gold + '4a')
  line(w * 0.15, h * 0.12, w * 0.15, base, gold)
  for (let i = 0; i < 2; i++) {
    const val = i ? b : a,
      x = w * (i ? 0.716 : 0.367),
      height = (v.heights[i] * h * 0.567) / Math.max(...v.heights),
      width = w * 0.184
    metal(gold, x - width / 2, width)
    c.fillRect(x - width / 2, base - height, width, height)
    c.strokeRect(x - width / 2, base - height, width, height)
    text(x, base - height - f * 6, val.toFixed(1))
    text(x, h * 0.946, i ? '乙' : '甲')
  }
  line(0.08 * w, base, 0.94 * w, base, red, 1.4, true)
  text(w * 0.144, h * 0.937, v.baseline.toFixed(1), red, 11)
}
