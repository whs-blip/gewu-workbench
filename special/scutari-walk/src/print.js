import * as T from 'three'
import { causes, units, notes, rate, volume } from '../../../labs/lie-factor/math.js'
export const serif = '"Noto Serif CJK SC","Songti SC","SimSun",serif'
export function ink(c, text, x, y, size, fill, align = 'left', family = serif, weight = 600) {
  c.fillStyle = fill
  c.textAlign = align
  c.textBaseline = 'middle'
  c.font = weight + ' ' + size + 'px ' + family
  c.fillText(text, x, y)
}
export function etch(g, w, h, x, y, z, px, py, paint) {
  const el = document.createElement('canvas')
  el.width = px
  el.height = py
  const c = el.getContext('2d')
  paint(c, px, py)
  const map = new T.CanvasTexture(el)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  const mesh = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map, side: T.DoubleSide, toneMapped: false }),
  )
  mesh.position.set(x, y, z)
  g.add(mesh)
  return mesh
}
export function paper(c, w, h, col, light, m = 1) {
  const g = c.createLinearGradient(0, 0, w * 0.71, h)
  g.addColorStop(0, light)
  g.addColorStop(0.41, col)
  g.addColorStop(0.66, light)
  g.addColorStop(1, col)
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
  let seed = 214,
    rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < (w * h) / 75; i++) {
    c.fillStyle = i % 2 ? '#0000001b' : '#ffebbd0b'
    c.fillRect(rand() * w, rand() * h, rand() * 27 * m, rand() * 2)
  }
}
export function plate(parent, rows, i, small = false) {
  const r = rows[i],
    gold = '#f0cc87',
    ivory = '#ffedd1',
    colors = ['#9bc6ed', '#fa9570', '#e1d3bc']
  const s = small ? 0.25 : 1
  return etch(parent, 1.79, 1.075, 0, 0, 0.095, 1200 * s, 720 * s, (c, w, h) => {
    c.scale(s, s)
    paper(c, 1200, 720, '#161815', '#33332c')
    c.strokeStyle = '#a88450'
    c.lineWidth = 3
    c.strokeRect(12, 12, 1176, 696)
    c.strokeRect(22, 22, 1156, 676)
    const text = (...args) => ink(c, ...args)
    text(('0' + (i + 1)).slice(-2), 65, 94, 94, gold, 'left', 'Georgia,serif')
    text(r.date.replace('-', '  ·  '), 600, 94, 98, ivory, 'center', 'Georgia,serif')
    text(volume(i), 1133, 98, 43, gold, 'right', 'Georgia,serif')
    c.fillStyle = '#b79055'
    c.fillRect(65, 167, 1068, 3)
    c.fillRect(65, 537, 1068, 2)
    text('平均兵力   ' + r.Army.toLocaleString('en-US') + ' 人', 68, 226, 39, ivory)
    text('年化每千人   /   月死亡', 1127, 226, 34, gold, 'right')
    for (let j = 0; j < 3; j++) {
      let x = 223 + j * 375
      text(causes[j], x, 324, 45, colors[j], 'center')
      text(rate(r, j).toFixed(1), x, 405, 78, colors[j], 'center', 'Georgia,serif')
      text(r[units[j]] + ' 人', x, 487, 39, ivory, 'center')
      if (j < 2) {
        c.fillStyle = '#99764d'
        c.fillRect(x + 187, 292, 2, 216)
      }
    }
    text(notes(rows, i), 600, 618, 43, [14, 16, 17, 19].includes(i) ? '#ffb57f' : gold, 'center')
  })
}
export function entrance(g) {
  return etch(g, 1.64, 0.94, 0, 0, 0.065, 1450, 830, (c, w, h) => {
    paper(c, w, h, '#926533', '#e8c187')
    c.strokeStyle = '#533617'
    c.lineWidth = 5
    c.strokeRect(18, 18, w - 36, h - 36)
    c.strokeRect(32, 32, w - 64, h - 64)
    ink(c, '1855 长廊   ·   1854.04—1856.03', 725, 130, 70, '#251811', 'center')
    c.fillStyle = '#68421c'
    c.fillRect(94, 217, 1260, 4)
    ;[
      '本表记录的是英军东方军各医院 24 个月的合并月度统计',
      '（年化每千人死亡率 = 当月死亡人数 × 12000 ÷ 当月平均兵力）；',
      '24 拱红砖长廊属于当代建筑化空间演绎，',
      '不代称斯库台里单一医院数据。',
    ].forEach((v, i) => ink(c, v, 725, 305 + 95 * i, i === 1 ? 41 : 48, '#261b11', 'center'))
    ink(
      c,
      'F. NIGHTINGALE     •     LONDON     •     1858',
      725,
      724,
      34,
      '#422b18',
      'center',
      'Georgia,serif',
    )
  })
}
