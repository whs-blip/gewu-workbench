let machine
import { clock, ledger, ladder, award, wash, deposit, response, forecast, spring, startup } from './sim.js'
const $ = (s) => document.getElementById(s),
  cyan = '#74e3ce',
  gold = '#e0b576',
  red = '#f37a61'
let a = ledger(),
  t = 0,
  x = 0,
  v = 0,
  replay = null,
  done = [false, false, false],
  knobs = new Set(),
  point = [0, 0]
function pen(id) {
  const el = $(id),
    w = el.clientWidth,
    h = el.clientHeight,
    d = Math.min(devicePixelRatio, 2)
  if (el.width !== Math.round(w * d) || el.height !== Math.round(h * d)) {
    el.width = Math.round(w * d)
    el.height = Math.round(h * d)
  }
  const c = el.getContext('2d', { willReadFrequently: true })
  c.setTransform(d, 0, 0, d, 0, 0)
  c.clearRect(0, 0, w, h)
  return { c, w, h }
}
function plot(id, a, limit, mark, ref, color) {
  const { c, w, h } = pen(id),
    X = (i) => 44 + (i * (w - 65)) / (a.length - 1),
    Y = (y) => h - 24 - ((h - 41) * y) / limit
  c.font = '11px monospace'
  c.lineWidth = 1
  c.fillStyle = '#91a6a1'
  for (let j = 0; j <= 4; j++) {
    let val = (limit * j) / 4
    c.fillText(+val.toFixed(2), 3, Y(val) + 4)
    c.fillStyle = '#2a3a37'
    c.fillRect(42, Y(val), w - 52, 1)
    c.fillStyle = '#91a6a1'
    c.fillText(id == 'osc' ? (j * 0.3).toFixed(1) + 's' : '+' + j * 4, X((j * (a.length - 1)) / 4) - 10, h - 4)
  }
  c.fillStyle = red
  c.fillRect(42, Y(ref), w - 59, 1)
  c.strokeStyle = color
  c.lineWidth = 2
  c.beginPath()
  a.forEach((y, i) => c.lineTo(X(i), Y(y)))
  c.stroke()
  c.fillStyle = gold
  c.beginPath()
  c.arc(X(mark), Y(a[mark]), 4, 0, 7)
  c.fill()
}
function sync() {
  const z = +$('zeta').value,
    s = +$('slope').value
  if (a.slope !== s) a = ledger(s)
  const r = response(z),
    peak = Math.max(...r),
    f = forecast(a),
    col = z < 0.42 ? red : z > 1.05 ? gold : cyan
  $('damp').textContent =
    z.toFixed(2) + ' · ' + (z < 0.42 ? '过冲' : z > 1.05 ? '发沉' : z >= 0.6 && z <= 0.85 ? '利落' : '过渡')
  $('damp').style.color = col
  $('steep').textContent = s.toFixed(2)
  $('steps').textContent = '各阶所需命中　' + ladder(s).join(' · ')
  $('peak').textContent = '120 Hz　过冲 ' + Math.max(0, 100 * (peak - 1)).toFixed(1) + '%'
  $('stop').textContent = (f.best ? '再搏 ' + f.best + ' 击' : '此刻就存') + '　期望 ' + f.values[f.best]
  plot('osc', r, Math.max(1.5, peak * 1.1), r.indexOf(peak), 1, col)
  plot('ev', f.values, Math.ceil(Math.max(...f.values) / 400) * 400, f.best, a.pending, cyan)
  $('score').textContent = '×' + a.multiplier + '　待入账 ' + a.pending + '　/　已入库 ' + a.banked
  done[1] = knobs.size == 2
  machine?.redraw(a,z,done)
  document.querySelectorAll('footer span').forEach((el, i) => el.classList.toggle('done', done[i]))
  $('go').href = '../../special/tide-station/?mode=play&zeta=' + z + '&slope=' + s
}
function fireFirstTarget() {
  replay = null
  a = award(a, true)
  v = 6
  sync()
  return a
}
function bank() {
  if (a.multiplier >= 2 && a.pending) done[2] = true
  a = deposit(a)
  sync()
  return a
}
function compare(mode) {
  replay = { mode, time: 0 }
  a = award(ledger(a.slope))
  sync()
}
function draw() {
  const { c, w, h } = pen('tank'),
    cx = w * 0.5,
    cy = h * 0.56,
    r = Math.min(w * 0.31, h * 0.436)
  const line = (x, y, X, Y, col, d = 1) => {
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(X, Y)
    c.lineWidth = d
    c.strokeStyle = col
    c.stroke()
  }
  if (!replay) {
    const arc = (R, A, B, color, d = 1) => {
      c.beginPath()
      c.arc(cx, cy, R, A, B)
      c.lineWidth = d
      c.strokeStyle = color
      c.stroke()
    }
    for (let i = 0; i < 5; i++)
      arc(r + i * 5, Math.PI, 2 * Math.PI, i % 2 ? '#634f35' : '#9a8053', i == 2 ? 4 : 1)
    for (let j = -11; j <= 11; j++) {
      const dx = j * r * 0.088,
        top = cy - Math.sqrt(r * r - dx * dx)
      line(cx + dx, top, cx + dx, cy - r * 0.04, '#344545', r * 0.044)
      line(cx + dx, top, cx + dx, cy - r * 0.04, '#708079', 1)
    }
    for (let s of [-1, 1]) {
      for (let i = 0; i < 5; i++)
        line(cx + s * (r + 5 * i), cy, cx + s * (r + 5 * i), h - 12, i % 2 ? '#675637' : gold)
      for (let i = 0; i < 21; i++)
        line(
          cx + s * (r + 26),
          cy - r * 0.58 + 7 * i,
          cx + s * (r + (i % 5 ? 31 : 41)),
          cy - r * 0.58 + 7 * i,
          '#829792',
        )
    }
    for (let i = 0; i < 100; i++) {
      let j = (i * Math.PI) / 100
      line(
        cx + Math.cos(j) * r,
        cy - Math.sin(j) * r,
        cx + Math.cos(j) * (r + (i % 5 ? 4 : 19)),
        cy - Math.sin(j) * (r + (i % 5 ? 4 : 19)),
        gold,
      )
    }
    for (let i = 0; i < 42; i++) {
      c.beginPath()
      for (let u = 0; u < w; u += 3)
        c.lineTo(
          u,
          cy +
            3 +
            i * h * 0.011 +
            Math.sin(u * 0.09 + 3 * t + i * 0.55) * 1.6 +
            Math.cos(u * 0.034 - i - t) * 1.2,
        )
      c.strokeStyle = 'rgba(80,190,180,' + (0.29 - 0.005 * i) + ')'
      c.lineWidth = 1
      c.stroke()
    }
    point = [cx, cy + Math.sin(t * 2) * 3]
    const rad = r * 0.34,
      g = c.createRadialGradient(cx, cy, 0, cx, cy, rad * 1.84)
    g.addColorStop(0, '#fff4ae')
    g.addColorStop(0.12, '#ffba39')
    g.addColorStop(0.35, '#b8892844')
    g.addColorStop(1, '#34c6be00')
    c.fillStyle = g
    c.fillRect(cx - 2 * rad, cy - 2 * rad, rad * 4, rad * 4)
    for (let i = 0; i < 3; i++) {
      let start = t * (i % 2 ? 1 : -1) + i
      arc(rad * (0.8 + i * 0.21), start, start + 5, i == 1 ? gold : cyan, i == 1 ? 4 : 1.5)
    }
    for (let s of [-1, 1]) {
      line(cx + s * rad * 0.36, cy - x * 120, cx + s * rad * 0.62, cy - x * 120, 'white', 2)
      line(cx, cy + s * rad * 0.36 - x * 120, cx, cy + s * rad * 0.62 - x * 120, 'white', 2)
    }
    $('status').textContent = '点金核，观察准星回中'
  } else {
    let { time, mode } = replay
    c.fillStyle = '#071114eb'
    c.fillRect(0, 0, w, h)
    const tests = mode === 2 ? [0, 6] : [mode]
    tests.forEach((b, i) => {
      const y = (h * (i + 1)) / (tests.length + 1),
        st = startup(b, time),
        color = st.breached ? red : cyan
      c.fillStyle = color
      c.font = '15px system-ui'
      c.fillText(
        b +
          ' 秒　' +
          (st.breached
            ? '撞闸，100 分冲走'
            : st.arrival == 1
              ? '及时稳控，留下 100 分'
              : st.ready
                ? '手已就位'
                : '还没准备好'),
        20,
        y - 22,
      )
      line(25, y, w - 40, y, '#6d8284', 2)
      line(w - 38, y - 16, w - 38, y + 16, gold, 5)
      c.fillRect(25 + st.arrival * (w - 80), y - 7, 14, 14)
    })
    $('status').textContent = time.toFixed(1) + ' 秒　' + (time >= 3 ? '已就位' : '准备中')
  }
}
const tick = clock((dt) => {
  t += dt
  ;[x, v] = spring(x, v, 0, +$('zeta').value)
  if (replay) {
    replay.time += dt * 1.65
    if (replay.time > 0.95 && replay.mode === 0 && a.pending) {
      a = wash(a)
      sync()
    }
    if (replay.time >= 7 && replay.mode === 2 && !done[0]) {
      done[0] = true
      sync()
    }
    if (replay.time > 8.6) {
      replay = null
      a = ledger(a.slope)
      sync()
    }
  }
})
let last = performance.now()
function frame(now) {
  tick((now - last) / 1000)
  last = now
  if(machine && innerWidth>1.25*innerHeight)machine.draw(t,x,replay);else draw()
  requestAnimationFrame(frame)
}
for (let id of ['zeta', 'slope'])
  $(id).oninput = () => {
    knobs.add(id)
    sync()
  }
$('tank').onclick = (e) => {
  if (Math.hypot(e.offsetX - point[0], e.offsetY - point[1]) < 60) fireFirstTarget()
}
$('shot').onclick = fireFirstTarget
$('save').onclick = bank
$('bad').onclick = () => compare(0)
$('safe').onclick = () => compare(6)
$('pair').onclick = () => compare(2)
$('reset').onclick = () => {
  replay = null
  a = ledger(a.slope)
  sync()
}
addEventListener('keydown', (e) => {
  if (e.code == 'KeyB') bank()
  if (e.code == 'Space') {
    e.preventDefault()
    fireFirstTarget()
  }
})
addEventListener('resize', sync)
sync()
if(!location.search.includes("manual")) requestAnimationFrame(frame)
window.__RECOIL_LAB__ = {
  getState: () => ({ ...a, tasks: [...done], zeta: +$('zeta').value, replay }),
  fireFirstTarget,
  bank,
}
try{
 const {buildBench}=await import('./bench.js')
 machine=await buildBench()
 sync();machine.draw(t,x,replay)
 window.__RECOIL_LAB__.render=()=>machine.draw(t,x,replay)
 if(location.search.includes("manual"))window.__RECOIL_LAB__.advance=seconds=>{for(let i=0;i<Math.round(seconds*120);i++)tick(1/120);machine.draw(t,x,replay)}
 window.__RECOIL_LAB__.assets=machine.source
}catch(err){ console.error(err.stack) }
