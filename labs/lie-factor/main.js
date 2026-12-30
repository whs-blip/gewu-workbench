import { openLedger } from './ledger.js'
import { perspective, annual, rate, sectors, truncate, clamp } from './math.js'
import { petals, projections, bars } from './diagrams.js'
const $ = (x) => document.getElementById(x)
const meter = await openLedger(refresh),
  rows = meter.rows
let pair = [8, 9],
  mode = 'classic',
  solved = false,
  picked = false,
  tilted = false,
  cutChanged = false,
  damaged = false,
  restored = false,
  data = {}
const fmt = (n, d = 3) => (n == null ? '无定义' : n.toFixed(d))
const ratio = (a, b) => [a, b].map((x) => Number(x.toFixed(3))).join(' ∶ ')
function getState() {
  return {
    mode,
    pair: pair.map((i) => rows[i].date),
    ledgerStatus: meter.state(),
    ...data,
    tasks: [solved, picked && tilted && cutChanged, restored && meter.ok],
  }
}
function tasks() {
  const t = getState().tasks
  document.querySelectorAll('#tasks b').forEach((b, i) => b.classList.toggle('done', t[i]))
  $('walk').classList.toggle('ready', t.every(Boolean))
  $('walk').textContent = t.every(Boolean) ? '复算完成 · 步入长廊　↗' : '步入 1855 长廊　↗'
}
function refresh(state = meter.state()) {
  document.body.classList.toggle('bad', !state.ok)
  $('deck').inert = !state.ok
  $('warning').hidden = state.ok
  $('walk').inert = !state.ok
  $('seal').textContent = state.ok
    ? '✓  24 个月核验通过　 /　 SHA-256'
    : state.status === 'checking'
      ? '核验中'
      : '×  指纹不符，图表已停用'
  $('finger').textContent = state.hash || state.raw || '…'
  $('damage').disabled = !state.ok
  if (state.ok) draw()
  else {
    data = {}
    tasks()
  }
}
function draw() {
  if (!meter.ok) return
  const records = pair.map((i) => rows[i]),
    [a, b] = records.map((r) => rate(r)),
    classic = mode === 'classic'
  const vs = classic ? [9, 16] : [a, b]
  const d = Number($('dist').value),
    p = Number($('pitch').value),
    cut = Number($('cut').value) / 100
  const truth = sectors(...vs),
    lie = sectors(...vs, true, 100),
    trunc = truncate(a, b, cut),
    proj = perspective(p, d)
  const labels = vs.map((x) => x.toFixed(classic ? 0 : 1))
  $('pair').textContent = classic
    ? '甲 9　 /　 乙 16'
    : '甲 ' + records[0].date + '　 /　 乙 ' + records[1].date
  $('classic').setAttribute('aria-pressed', classic)
  $('months').setAttribute('aria-pressed', !classic)
  for (const [id, result, graph, wrong] of [
    ['truth', truth, 'root', false],
    ['lie', lie, 'linear', true],
  ]) {
    const formula = classic
      ? wrong
        ? '(256/81 − 1) / (16/9 − 1)'
        : '(16/9 − 1) / (16/9 − 1)'
      : '面积比 ' + fmt(result.ratio) + '　数据比 ' + fmt(vs[1] / vs[0])
    const areas = vs.map((x) => (wrong ? x * x : x))
    $(id).innerHTML =
      '<i>半径比　 ' +
      ratio(...result.r) +
      '</i><i>面积比　 ' +
      ratio(...areas) +
      '</i><i>' +
      formula +
      '</i><span>LF =</span><data>' +
      fmt(result.lf) +
      '</data>'
    petals(graph, result.r, labels, wrong)
  }
  records.forEach((r, i) => {
    $(i ? 'right' : 'left').value = r.date
    $(i ? 'b' : 'a').textContent =
      r.Disease + ' × 12000 ÷ ' + r.Army + ' ≈ ' + fmt(annual(r.Disease, r.Army), 1)
  })
  for (const key of ['pitch', 'dist', 'cut']) {
    const e = $(key)
    e.style.setProperty('--v', (100 * (+e.value - e.min)) / (e.max - e.min) + '%')
  }
  $('p').textContent = p + '°'
  $('d').textContent = d.toFixed(1) + ' m'
  $('c').textContent = +$('cut').value + '%'
  $('error').innerHTML =
    '<span class="negative">近 / 远　' +
    fmt(proj.ratio) +
    '　误差 ' +
    fmt(proj.error, 1) +
    '%</span><br><small>真实高度比为 1，LF 无定义</small>'
  $('cutLF').innerHTML =
    '柱高比 ' +
    fmt(trunc.ratio) +
    '　数据比 ' +
    fmt(b / a) +
    '<br><span class="' +
    (cut > 0 ? 'negative' : 'positive') +
    '">LF　' +
    fmt(trunc.lf) +
    '</span>'
  const pixels = projections(proj)
  bars(trunc, a, b)
  data = {
    values: vs,
    truth,
    linear: lie,
    truncate: cut,
    truncated: trunc,
    perspective: { ...proj, pixels, pitch: p, distance: d },
    annual: records.map((r) => annual(r.Disease, r.Army)),
  }
  const uri = new URL('../../special/scutari-walk/', location.href)
  uri.searchParams.set('mode', 'play')
  uri.searchParams.set('arch', pair[1] + 1)
  if (meter.state().project) uri.searchParams.set('base', 'project')
  $('walk').href = uri.href
  tasks()
}
function setPair(a, b) {
  if (Array.isArray(a)) [a, b] = a
  const indexes = [a, b].map((x) => (Number.isInteger(x) ? x : rows.findIndex((r) => r.date === x)))
  if (indexes.some((i) => i < 0 || i > 23)) throw RangeError('请选择原表月份')
  pair = indexes
  picked = true
  mode = 'months'
  draw()
  return getState()
}
function setMode(v) {
  mode = ['classic', 'example', '9-16'].includes(v) ? 'classic' : 'months'
  if (mode === 'classic') {
    const s = sectors(9, 16, false),
      l = sectors(9, 16, true, 100)
    solved = fmt(s.lf) === '1.000' && fmt(l.lf) === '2.778'
  } else picked = true
  draw()
  return getState()
}
function setTruncate(v) {
  $('cut').value = clamp(v > 1 ? v : v * 100, 0, 65)
  cutChanged = true
  draw()
  return getState()
}
async function triggerTamper() {
  restored = false
  const next = await meter.tamper()
  damaged = !next.ok
  tasks()
  return next
}
async function restoreLedger() {
  const next = await meter.restore()
  restored = restored || (damaged && next.ok)
  damaged = false
  tasks()
  return next
}
for (const side of ['left', 'right']) {
  for (const row of rows) $(side).add(new Option(row.date, row.date))
  $(side).onchange = () => setPair($('left').value, $('right').value)
}
$('months').onclick = () => setMode('months')
$('classic').onclick = () => setMode('classic')
$('june').onclick = () => setPair('1855-05', '1855-06')
$('cut').oninput = () => setTruncate(+$('cut').value / 100)
for (const k of ['pitch', 'dist'])
  $(k).oninput = () => {
    tilted = true
    draw()
  }
$('damage').onclick = triggerTamper
$('restore').onclick = $('undo').onclick = restoreLedger
window.addEventListener('resize', draw)
await document.fonts.ready
refresh()
window.__LIE_FACTOR_LAB__ = { getState, setPair, setMode, setTruncate, triggerTamper, restoreLedger }
