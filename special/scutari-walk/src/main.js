import { makeWorld } from './world.js'
import { governor, tour, narration } from './tour.js'
import { director, sampler, pad, bind, tierOf, scales } from './bridge.js'
import { sound, tone, mixLabels } from './sound.js'
import { openLedger } from '../../../labs/lie-factor/ledger.js'
import {
  sourceNote,
  clamp,
  rate,
  units,
  volume,
  causes,
  radius,
  area,
  sectors,
  notes,
} from '../../../labs/lie-factor/math.js'
import { ink } from './print.js'
const $ = (id) => document.getElementById(id)
const optNames = ['体积天光', '泛光', '砖尘', '暗角']
const pct = (v) => {
  $('pct').textContent = v + '%'
  $('load').querySelector('progress').value = v
}
const two = (n) => String(n).padStart(2, '0')
let mounted
export async function mount(p = new URLSearchParams(location.search)) {
  if (mounted) await mounted.unmount()
  $('load').hidden = false
  pct(0)
  const ctrl = new AbortController(),
    on = bind(ctrl.signal),
    guard = governor(director()),
    audio = sound(),
    sample = sampler(),
    keys = new Set()
  const canvas = $('world')
  let manual = p.has('manual'),
    halt = false,
    opened = false,
    clean = false,
    cc = true,
    last = performance.now(),
    id = 0,
    closed = false,
    padMode = false,
    input = '拖动',
    tab = 0,
    drag = null,
    skip = false,
    stamp = '',
    caption = '',
    steps = 0,
    slide = 0
  let tier = tierOf(p.get('tier')),
    scale = scales[tier],
    metrics = {}
  const ledger = await openLedger(updateSeal),
    rows = ledger.rows
  if (ledger.state().project)
    document.querySelectorAll('a[href*="lie-factor"],a[href*="explainer"]').forEach((el) => {
      const url = new URL(el.href)
      url.searchParams.set('base', 'project')
      el.href = url.href
    })
  const s = {
    menu: !['mode', 'arch', 'xray', 'still'].some((k) => p.has(k)),
    mode: p.get('mode') === 'watch' ? 'watch' : 'play',
    still: p.get('still') === '1',
    xray: p.get('xray') === '1',
    i: clamp(Math.trunc(+p.get('arch') || 1), 1, 24) - 1,
    t: 0,
    walk: 0,
    yaw: 0,
    pitch: 0.136,
    x: 0,
    bob: 0,
    ghost: false,
  }
  s.walk = 5 * s.i
  const w = await makeWorld(canvas, p, pct, rows),
    options = w.options
  let lastUI = ''
  function suspended() {
    return halt || opened || !ledger.ok || s.menu || document.hidden
  }
  function pause() {
    keys.clear()
    drag = null
    skip = true
    last = performance.now()
    audio.pause(suspended())
  }
  const guide = tour(s, guard, arrive)
  function arrive() {
    const i = s.i
    caption = ''
    if (s.mode === 'watch' && guard.cue(i)) caption = narration[i] || notes(rows, i)
    lastUI = ''
    slide = 0
  }
  function take() {
    if (guard.takeOver(s)) {
      caption = ''
      keys.clear()
      skip = true
      last = performance.now()
      lastUI = ''
      return true
    }
    return false
  }
  function goToArch(n, manualMove = true) {
    if (!ledger.ok) return
    if (manualMove) take()
    s.menu = false
    s.i = clamp(Math.round(+n || 1), 1, 24) - 1
    Object.assign(s, { walk: s.i * 5, x: 0, pitch: 0.136, yaw: 0, bob: 0 })
    guide.reset()
    arrive()
    pause()
    ui()
  }
  function setMode(mode) {
    if (!['watch', 'play', 'still', 'home'].includes(mode)) return
    halt = false
    clean = false
    if (mode === 'home') {
      s.menu = true
      s.mode = 'play'
      s.xray = false
      s.ghost = false
      s.i = 0
      s.walk = 0
      caption = ''
      pause()
      ui()
      return
    }
    s.mode = mode === 'watch' ? 'watch' : 'play'
    s.still = mode === 'still'
    if (mode === 'watch') guard.restart()
    goToArch(mode === 'watch' || s.menu ? 1 : s.i + 1, false)
  }
  function toggleStill(v = !s.still) {
    take()
    s.still = v
    if (v) goToArch(s.i + 1)
    ui()
  }
  function resize() {
    if (closed) return
    const { clientWidth: width, clientHeight: height } = $('room')
    w.resize(Math.max(width, 1), Math.max(height, 1), Math.min(1.5, devicePixelRatio) * scale, tier)
  }
  const observer = new ResizeObserver(resize)
  observer.observe($('room'))
  function setTier(t) {
    tier = tierOf(t)
    scale = scales[tier]
    sample(0, true)
    steps = 0
    resize()
    ui()
  }
  function setOptics(obj, v) {
    if (typeof obj === 'number') obj = Object.fromEntries(Object.keys(options).map((k) => [k, obj]))
    if (typeof obj === 'string') obj = { [obj]: v }
    for (let [k, v] of Object.entries(obj)) {
      k = { particles: 'dust', volumetric: 'volume' }[k] || k
      if (k in options) options[k] = clamp(Number(v) || 0, 0, 1)
    }
    knobs()
    return { ...options }
  }
  function setXray(v) {
    if (s.menu) goToArch(1)
    s.xray = !!v
    clean = false
    ui()
  }
  function setLinearGhost(v) {
    if (s.menu) goToArch(1)
    s.ghost = !!v
    ui()
  }
  function updateSeal(data = ledger.state()) {
    $('alarm').hidden = data.ok
    document.body.classList.toggle('broken', !data.ok)
    document.querySelector('.seal').textContent = data.ok
      ? '✓  朱印核验通过　/　SHA-256'
      : '×  校验未通过　/　停止使用本表'
    $('finger').textContent = data.hash || '核验中…'
    canvas.style.visibility = data.ok ? 'visible' : 'hidden'
    if (!data.ok) {
      opened = true
      clean = false
    }
    pause()
    ui()
  }
  function book(v = !opened) {
    if (!ledger.ok && !v) return
    opened = v
    pause()
    ui()
  }
  function knobs() {
    const names = tab ? mixLabels : optNames,
      ks = Object.keys(options)
    $('mix').replaceChildren()
    for (let j = 0; j < 4; j++) {
      const label = document.createElement('label')
      label.innerHTML =
        '<span>' + names[j] + '</span><input type="range" min="0" max="100"><output></output>'
      const el = label.querySelector('input')
      el.value = Math.round((tab ? audio.mix[j] : options[ks[j]]) * 100)
      el.oninput = () => {
        let v = +el.value / 100
        if (tab) {
          audio.mix[j] = v
          audio.refresh()
        } else options[ks[j]] = v
        label.querySelector('output').textContent = el.value
        el.style.setProperty('--p', el.value + '%')
      }
      el.oninput()
      $('mix').append(label)
    }
    document
      .querySelectorAll('[data-do=light],[data-do=sound]')
      .forEach((a, i) => a.classList.toggle('on', tab === i))
  }
  $('months').innerHTML = rows
    .map(
      (r, i) =>
        '<button data-arch="' +
        (i + 1) +
        '" title="' +
        r.date +
        '" aria-label="第 ' +
        (i + 1) +
        ' 拱 ' +
        r.date +
        '">' +
        two(i + 1) +
        '</button>',
    )
    .join('')
  $('records').innerHTML = rows
    .map(
      (r, i) =>
        '<tr data-arch="' +
        (i + 1) +
        '">' +
        Object.values(r)
          .map((v, j) => '<td>' + (j > 4 ? v.toFixed(1) : v) + '</td>')
          .join('') +
        '</tr>',
    )
    .join('')
  $('tiers').innerHTML = ['high', 'med', 'low']
    .map((k, i) => '<button data-tier="' + k + '">' + ['高', '中', '低'][i] + '</button>')
    .join('')
  document.querySelectorAll('.source').forEach((el) => (el.textContent = sourceNote))
  function chart() {
    const r = rows[s.i],
      v = rate(r),
      k = sectors(100, v, s.ghost),
      c = $('compare').getContext('2d')
    c.clearRect(0, 0, 850, 335)
    const mult = 264 / Math.max(10, ...k.r)
    for (let i = 0; i < 2; i++) {
      let x = 215 + i * 414
      c.beginPath()
      c.moveTo(x, 266)
      c.arc(x, 266, mult * k.r[i], (-7 * Math.PI) / 12, (-5 * Math.PI) / 12)
      c.closePath()
      c.fillStyle = s.ghost ? '#c26949' : '#679dcb'
      c.fill()
      c.lineWidth = 3
      c.strokeStyle = '#ecd7a8'
      c.stroke()
      ink(c, i ? '本月  ' + v.toFixed(1) : '基准  100.0', x, 303, 36, '#edd6b1', 'center')
    }
    const lf = k.lf === null ? '无定义' : k.lf.toFixed(3)
    $('measure').innerHTML =
      '疫病年化率　·　等角 30° 实心面积<br>本月 ÷ 基准　' +
      (v / 100).toFixed(3) +
      '　面积比 ' +
      k.ratio.toFixed(3) +
      '<br>谎言因子 LF　<b>' +
      lf +
      '</b>　' +
      (s.ghost ? '线性半径' : '开方半径')
    $('switch').textContent = s.ghost ? 'L　撤去虚影，回到开方' : 'L　叠加错误的线性半径'
    return lf
  }
  function ui() {
    $('hud').hidden = opened || clean || !ledger.ok
    $('menu').hidden = !s.menu
    $('walk').hidden = s.menu
    $('folio').hidden = !opened
    $('xr').hidden = !s.xray
    const r = rows[s.i],
      sfx = tone(r),
      key = [
        s.i,
        s.menu,
        s.mode,
        s.ghost,
        s.xray,
        s.still,
        halt,
        opened,
        cc,
        tier,
        caption,
        ledger.ok,
      ].join('/')
    if (lastUI !== key) {
      lastUI = key
      for (let el of document.querySelectorAll('[data-arch]')) {
        const v = +el.dataset.arch === s.i + 1
        el.classList.toggle(el.tagName === 'TR' ? 'active' : 'current', v)
        if (v) el.setAttribute('aria-current', 'true')
        else el.removeAttribute('aria-current')
      }
      $('mode').textContent = s.mode === 'watch' ? '接管' : '导览'
      $('still').textContent = s.still ? '静步 ✓' : '静步'
      $('description').textContent = ledger.ok
        ? '第 ' + two(s.i + 1) + ' 拱　' + r.date + '　' + volume(s.i) + '　' + notes(rows, s.i)
        : '指纹异常。红印期间停展，恢复后再读数。'
      $('narr').textContent = halt
        ? '已停步　·　按 P 继续'
        : s.ghost
          ? '赭红虚影为错误半径　·　以每千人 100 为共同基准'
          : caption
      $('hint').textContent =
        s.mode === 'watch'
          ? '拖动或按方向键接管'
          : s.ghost
            ? '[L] 撤去线性虚影'
            : s.still
              ? '静步　·　逐拱细看'
              : '[L] 对比线性半径'
      $('cc').classList.toggle('entry', s.i === 0)
      $('cc').textContent =
        cc && !s.menu && !halt
          ? '弦鸣 ' +
            sfx.hz.toFixed(1) +
            ' Hz　·　' +
            (sfx.pulses ? '脉冲 ' + sfx.pulses.toFixed(2) + ' 次/秒' : '无脉冲')
          : ''
      if (s.xray) {
        document.querySelector('.where').textContent =
          '第 ' + two(s.i + 1) + ' 拱　/　' + r.date + '　' + volume(s.i)
        chart()
        document
          .querySelectorAll('[data-tier]')
          .forEach((el) => el.classList.toggle('on', el.dataset.tier === tier))
      }
    }
    if (s.xray && metrics.buffer) {
      const m = metrics
      $('tele').textContent = [
        m.backend + '　' + tier + '　× ' + m.scale.toFixed(2),
        '视窗 ' + m.css.join('×') + '　缓冲 ' + m.buffer.join('×'),
        m.samples ? 'FPS ' + m.fps.toFixed(3) + '　样本 ' + m.samples : '帧时采样中',
        m.samples ? 'P50 ' + m.p50.toFixed(1) + '　P95 ' + m.p95.toFixed(1) + ' ms' : '',
        '主场绘制 ' + m.drawCalls + '　面 ' + m.triangles,
        '光学 ' + m.activeOpticsPasses + ' 趟　砖尘 ' + m.dust,
        m.input + '　接管 ' + m.takeovers + '　防重播 ' + m.blocked,
        '平均兵力 ' + r.Army + '　死亡数 / 年化率',
        units.map((k, j) => causes[j] + ' ' + r[k] + ' / ' + rate(r, j).toFixed(1)).join('\n'),
        'SHA-256 ' + (ledger.ok ? '相符 ' : '停展 ') + (ledger.state().hash || '').slice(0, 12),
      ]
        .filter(Boolean)
        .join('\n')
    }
  }
  function draw(ms = 0) {
    if (!ledger.ok) {
      ui()
      return { ...metrics, ledger: 'blocked' }
    }
    const data = w.render(s),
      fd = sample(ms)
    metrics = {
      ...data,
      ...fd,
      tier,
      scale: canvas.width / innerWidth,
      css: [innerWidth, innerHeight],
      buffer: [canvas.width, canvas.height],
      input: padMode ? '手柄' : input,
      takeovers: guard.takeovers,
      blocked: guard.blocked,
      ledger: ledger.state().status,
    }
    ui()
    return metrics
  }
  const has = (k) => Number(keys.has(k))
  function tick(dt) {
    if (halt || opened || !ledger.ok || document.hidden) return
    if (!s.still) s.t += dt
    if (s.menu) return
    const old = s.walk
    if (s.mode === 'watch') guide.advance(dt)
    else if (!s.still) {
      const a = pad()
      padMode = !!(a.x || a.y || a.pitch || a.yaw)
      const x = has('KeyD') - has('KeyA') + a.x,
        z = has('KeyW') - has('KeyS') + has('ArrowUp') - has('ArrowDown') - a.y
      s.yaw += dt * (has('KeyQ') - has('KeyE') + has('ArrowLeft') - has('ArrowRight') - a.yaw) * 1.03
      s.pitch = clamp(s.pitch - a.pitch * dt, -1.25, 1.25)
      s.walk = clamp(old + dt * 2.02 * (z * Math.cos(s.yaw) + x * Math.sin(s.yaw)), 0, 119.3)
      s.x = clamp(s.x + dt * 2.02 * (x * Math.cos(s.yaw) - z * Math.sin(s.yaw)), -0.45, 0.625)
      s.bob = x || z ? 0.012 * Math.sin(s.t * 8.2) : 0
      const next = clamp(Math.floor(s.walk / 5), 0, 23)
      if (s.i !== next) {
        s.i = next
        arrive()
      }
    }
    if (!s.still) audio.step(rows[s.i], s.i, dt, Math.abs(old - s.walk))
    else audio.step(rows[s.i], s.i, dt, 0)
  }
  function frame() {
    if (closed || manual) return
    id = requestAnimationFrame(frame)
    const now = performance.now(),
      elapsed = now - last
    last = now
    if (skip) {
      skip = false
      return
    }
    if (opened || !ledger.ok || halt || document.hidden) return
    if (s.mode === 'watch' && Object.values(pad()).slice(0, 4).some(Boolean)) take()
    tick(Math.min(elapsed * 0.001, 0.05))
    draw(elapsed)
    if (++steps % 75 === 0 && !p.has('fixed')) {
      let next = clamp(scale + (metrics.p50 > 38 ? -0.08 : metrics.p50 < 18 ? 0.04 : 0), 0.54, scales[tier])
      if (next !== scale) {
        scale = next
        resize()
      }
    }
  }
  async function measure(n = 6) {
    if (!manual) throw Error('固定步验机专用')
    await w.flush()
    sample(0, true)
    for (let i = 0; i < n; i++) {
      const t = performance.now()
      draw()
      await w.flush()
      Object.assign(metrics, sample(performance.now() - t))
    }
    ui()
    return metrics
  }
  async function postcard() {
    if (!ledger.ok || s.menu) return
    const r = rows[s.i],
      canvas2 = document.createElement('canvas'),
      idx = s.i
    canvas2.width = 3840
    canvas2.height = 2160
    const c = canvas2.getContext('2d'),
      old = s.menu
    try {
      w.resize(3840, 2160, 1, tier)
      w.render(s)
      c.drawImage(canvas, 0, 0)
      c.fillStyle = '#15120fed'
      c.fillRect(0, 1925, 3840, 235)
      ink(
        c,
        '1855 长廊　/　' + r.date + '　·　' + volume(idx) + '　·　平均兵力 ' + r.Army,
        118,
        1993,
        56,
        '#ecd1a0',
      )
      ink(
        c,
        units.map((k, j) => causes[j] + ' ' + r[k] + ' 人　' + rate(r, j).toFixed(1) + ' ‰').join('　　') +
          '　　年化每千人　　SHA-256　' +
          ledger.state().hash.slice(0, 12),
        118,
        2090,
        44,
        '#ecdfc6',
      )
      canvas2.toBlob((b) => {
        const a = document.createElement('a')
        a.href = URL.createObjectURL(b)
        a.download = '长廊_' + r.date + '.png'
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 1600)
      })
    } finally {
      s.menu = old
      resize()
      draw()
    }
  }
  async function action(k) {
    if (!ledger.ok && !['restore', 'reload'].includes(k)) return
    if (k === 'restore') {
      await ledger.restore()
      return
    }
    if (k === 'reload') {
      await ledger.reload()
      return
    }
    if (k === 'tamper') {
      await ledger.tamper()
      return
    }
    if (k === 'book') {
      book()
      return
    }
    if (k === 'light' || k === 'sound') {
      tab = +(k === 'sound')
      knobs()
      return
    }
    if (k === 'cc') {
      cc = !cc
      ui()
      return
    }
    if (k === 'still') {
      toggleStill()
      return
    }
    if (opened) return
    if (k === 'home' || k === 'play' || k === 'watch') {
      if (k === 'watch' && !s.menu && s.mode === 'watch') take()
      else setMode(k)
    }
    if (k === 'xray') setXray(!s.xray)
    if (k === 'ghost') setLinearGhost(!s.ghost)
    if (k === 'prev' || k === 'next') goToArch(s.i + 1 + (k === 'prev' ? -1 : 1))
    if (k === 'pause') {
      halt = !halt
      pause()
    }
    if (k === 'hide') clean = !clean
    ui()
  }
  on(document, 'click', (e) => {
    const el = e.target.closest('[data-arch],[data-do],[data-tier]')
    if (!el) return
    audio.start()
    if (el.dataset.arch) {
      book(false)
      goToArch(el.dataset.arch)
    }
    if (el.dataset.do) action(el.dataset.do)
    if (el.dataset.tier) setTier(el.dataset.tier)
    el.blur()
  })
  on(window, 'keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return
    const k = e.code
    if (k === 'Tab' || k.startsWith('Arrow')) e.preventDefault()
    if (e.repeat && !/^(Arrow|Key[WASD])/.test(k)) return
    audio.start()
    if (k === 'Tab' || (k === 'Escape' && opened)) {
      if (!e.repeat) book()
      return
    }
    if (opened) {
      if (['KeyQ', 'KeyE'].includes(k)) action(k === 'KeyQ' ? 'light' : 'sound')
      return
    }
    if (k === 'KeyP' && e.shiftKey) {
      postcard()
      return
    }
    const cmd = { KeyX: 'xray', KeyL: 'ghost', KeyC: 'cc', KeyP: 'pause', KeyH: 'hide', Escape: 'home' }[k]
    if (cmd) {
      action(cmd)
      return
    }
    if (s.menu || suspended() || !/^(Arrow|Key[WASDQE])/.test(k)) return
    input = '键盘'
    const just = take()
    if (s.still) {
      if (!e.repeat && !just)
        goToArch(s.i + 1 + (['ArrowLeft', 'ArrowDown', 'KeyA', 'KeyQ', 'KeyS'].includes(k) ? -1 : 1))
      return
    }
    keys.add(k)
  })
  on(window, 'keyup', (e) => keys.delete(e.code))
  on(canvas, 'pointerdown', (e) => {
    if (suspended()) return
    canvas.setPointerCapture(e.pointerId)
    audio.start()
    input = e.pointerType === 'touch' ? '触屏' : '拖动'
    take()
    drag = [e.clientX, e.clientY]
  })
  on(canvas, 'pointermove', (e) => {
    if (!drag || s.still || suspended()) return
    s.yaw -= (e.clientX - drag[0]) * 0.0034
    s.pitch = clamp(s.pitch - (e.clientY - drag[1]) * 0.0034, -1.25, 1.25)
    drag = [e.clientX, e.clientY]
  })
  for (let type of ['pointerup', 'lostpointercapture', 'pointercancel'])
    on(canvas, type, () => (drag = null))
  on(
    canvas,
    'wheel',
    (e) => {
      if (suspended()) return
      e.preventDefault()
      take()
      if (s.still) {
        if (Math.abs(e.deltaY) > 30 && performance.now() - slide > 350) {
          goToArch(s.i + 1 + Math.sign(e.deltaY))
          slide = performance.now()
        }
      } else {
        s.walk = clamp(s.walk + e.deltaY * 0.007, 0, 119.3)
        s.yaw -= e.deltaX * 0.002
      }
    },
    { passive: false },
  )
  on(document, 'visibilitychange', pause)
  on(window, 'blur', () => {
    keys.clear()
    drag = null
    skip = true
  })
  async function unmount() {
    if (closed) return
    closed = true
    ctrl.abort()
    cancelAnimationFrame(id)
    observer.disconnect()
    $('mix').replaceChildren()
    await audio.dispose()
    const memory = await w.dispose()
    const fresh = canvas.cloneNode()
    fresh.style.removeProperty('visibility')
    canvas.replaceWith(fresh)
    delete window.__SCUTARI_WALK__
    mounted = null
    return { memory, ownedCanvases: +canvas.isConnected, aborted: ctrl.signal.aborted, stopped: closed }
  }
  const api = {
    get mode() {
      return s.mode
    },
    get currentArch() {
      return s.i + 1
    },
    get stillMode() {
      return s.still
    },
    get showLinearGhost() {
      return s.ghost
    },
    get ledgerStatus() {
      return ledger.state()
    },
    get telemetry() {
      return {
        ...metrics,
        month: rows[s.menu ? 8 : s.i].date,
        mode: s.menu ? 'home' : s.mode,
        arch: s.menu ? 9 : s.i + 1,
        ghost: s.ghost,
        xray: s.xray,
        ledger: ledger.state().status,
        takeovers: guard.takeovers,
        blocked: guard.blocked,
      }
    },
    get state() {
      return { ...s, caption, opened, halt, options: { ...options }, tier }
    },
    setMode,
    goToArch,
    setLinearGhost,
    setTier,
    setXray,
    setOptics,
    setStill: toggleStill,
    triggerTamper: ledger.tamper,
    restoreLedger: ledger.restore,
    recheck: ledger.reload,
    book,
    postcard,
    unmount,
    measure,
    render: () => draw(),
    advance(seconds) {
      if (!manual) return
      for (let n = Math.round(seconds * 120); n > 0; n--) tick(1 / 120)
      ui()
      return api.state
    },
    checkCue: () => guard.cue(s.i),
  }
  resize()
  guide.reset()
  arrive()
  knobs()
  updateSeal()
  draw()
  pct(100)
  await w.flush()
  $('load').hidden = true
  window.__SCUTARI_WALK__ = mounted = api
  if (!manual) frame()
  return api
}
window.mountScutari = mount
mount().catch((err) => {
  console.error(err)
  $('load').querySelector('p').textContent = '阅档中止　' + err.message
})
