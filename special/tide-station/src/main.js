import {chart} from '../../../labs/recoil-risk/bench.js'
import {foundry} from './foundry.js'
import {folio} from './folio.js'
import * as T from 'three'
import { response, forecast, clamp } from '../../../labs/recoil-risk/sim.js'
import { tierOf, scales, sampler, bind, pad, director } from './bridge.js'
import { makeWorld } from './world.js'
import { defaults } from './optics.js'
import { sound, tracks } from './sound.js'
import { game } from './game.js'
const $ = (id) => document.getElementById(id),
  params = new URLSearchParams(location.search)
const progress = (p) => {
  $('pct').textContent = p
  document.querySelector('progress').value = p
}
const labels = ['镜头雨滴', '暗角', '色散', '泛光', '体积光', '闪电']
const choices = Object.keys(defaults)
let live = null
function gauges(id, items, values, update) {
  $(id).replaceChildren()
  items.forEach((name, i) => {
    let label = document.createElement('label')
    label.innerHTML =
      '<span>' + name + '</span><input type="range" min="0" max="100" step="1"><output></output>'
    const input = label.querySelector('input'),
      out = label.querySelector('output')
    input.value = values[i] * 100
    input.oninput = () => {
      input.style.setProperty('--fill', input.value + '%')
      out.value = input.value
      update(i, +input.value / 100)
    }
    input.oninput()
    $(id).append(label)
  })
}
export async function mount(options = params) {
  if (live) await live.unmount()
  foundry()
  const old = $('stage'),
    canvas = old.cloneNode()
  old.replaceWith(canvas)
  const abort = new AbortController(),
    on = bind(abort.signal),
    dir = director(),
    sample = sampler()
  let tier = tierOf(options.get('tier')),
    scale = scales[tier],
    xray = options.get('xray') === '1',
    clean = false,
    cc = true
  let telemetry = {},
    frameId = 0,
    manual = options.has('manual'),
    last = performance.now(),
    steps = 0,
    down = null,
    held = false,
    oldButtons = [],
    closed = false,
    skip = false
  const w = await makeWorld(canvas, options, progress),
    lens = w.fx.options
  let sub = []
  const audio = sound(dir, (text) => {
    if (text) {
      sub.push({ text, until: performance.now() + 1800 })
      sub = sub.slice(-2)
    }
  })
  const g = game(w, options, audio, dir),
    { s, targets, keys } = g
  const stage = () => (s.multi ? 'multi-gate' : 'single-gate')
  $('fins').innerHTML = Array.from(
    { length: 14 },
    (_, i) => '<rect x="' + (22 + i * 8) + '" y="36" width="4" height="48" rx="2"/>',
  ).join('')
  $('z').value = s.zeta
  on($('z'), 'input', () => {
    s.zeta = +$('z').value
  })
  let manualBook
  function resize() {
    if (closed) return
    const cap = tier === 'high' ? 1.35 : 1.0
    let ratio = Math.min(cap, devicePixelRatio) * scale
    w.resize(innerWidth, innerHeight, ratio, tier)
    if(s.book)draw()
  }
  const observer = new ResizeObserver(resize)
  observer.observe($('frame'))
  function setTier(v) {
    tier = tierOf(v)
    $('tier').value = tier
    scale = scales[tier]
    resize()
    sample(0, true)
    steps = 0
  }
  function setXray(v) {
    xray = !!v
    $('xray').hidden = !xray
  }
  function setOptics(v, n) {
    if (typeof v === 'string') v = { [v]: n }
    if (typeof v === 'number') v = Object.fromEntries(choices.map((k) => [k, v]))
    const names = {
      rain: 'drops',
      rainDrops: 'drops',
      lensRain: 'drops',
      chromatic: 'dispersion',
      chromaticAberration: 'dispersion',
      volumetric: 'volume',
      volumetrics: 'volume',
      shafts: 'volume',
    }
    for (const [key, value] of Object.entries(v)) {
      const k = names[key] || key
      if (choices.includes(k)) lens[k] = clamp(Number(value) || 0, 0, 1)
    }
    gauges('lens', labels, Object.values(lens), (i, v) => (lens[choices[i]] = v))
  }
  setOptics({})
  gauges('mix', tracks, audio.levels, (i, v) => audio.mix(i, v))
  setTier(tier)
  on($('tier'), 'change', (e) => setTier(e.target.value))
  function pause() {
    keys.clear()
    held = false
    down = null
    audio.pause(s.book || s.paused || document.hidden)
    sub = []
    last = performance.now()
    skip = true
  }
  function book() {
    s.book = !s.book
    $('vellum').hidden = !s.book
    if (s.book) document.exitPointerLock?.()
    draw()
    pause()
  }
  function cmd(action) {
    if (s.book && !['book', 'still', 'captions'].includes(action)) return
    if (action === 'home') {
      s.menu = true
      s.mode = 'play'
      g.reset()
      setXray(false)
      clean = false
      pause()
    }
    if (action === 'phase') g.setStage(s.multi ? 'single-gate' : 'multi-gate')
    if (action === 'xray') {
      if (s.menu) g.setMode('play')
      setXray(!xray)
    }
    if (action === 'book') book()
    if (action === 'pause') {
      s.paused = !s.paused
      pause()
    }
    if (action === 'still') {
      s.still = !s.still
      $('still').textContent = s.still ? '静止已开' : '静止档 Still'
    }
    if (action === 'captions') {
      cc = !cc
      $('cc').textContent = cc ? '字幕开' : '字幕关'
      g.tell(cc ? '声音字幕已开' : '声音字幕已关')
    }
    if (action === 'daily') {
      s.daily = !s.daily
      g.setStage('multi-gate')
    }
    if (['fire', 'bank', 'tool', 'over'].includes(action)) take()
    if (action === 'fire') g.shoot()
    if (action === 'bank') g.bank()
    if (action === 'tool') g.setTool((s.tool % 3) + 1)
    if (action === 'over') g.triggerOverdrive()
    ui()
  }
  for (let el of document.querySelectorAll('[data-mode],[data-do]'))
    on(el, 'click', () => {
      if (!s.book) audio.start()
      if (el.dataset.mode) {
        g.setMode(el.dataset.mode)
        canvas.focus()
        ui()
      } else cmd(el.dataset.do)
    })
  function take() {
    if (s.mode === 'watch') {
      dir.take(s)
      g.tell('已接管，水势照旧', 1.5)
      skip = true
    }
  }
  on(document, 'visibilitychange', pause)
  on(window, 'blur', () => {
    keys.clear()
    down = null
    held = false
  })
  on(window, 'keydown', (e) => {
    const k = e.code
    if (
      ['Space', 'Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(k) &&
      !['INPUT', 'SELECT'].includes(e.target.tagName)
    )
      e.preventDefault()
    if (k === 'Tab') {
      e.preventDefault()
      if (!e.repeat) book()
      return
    }
    if (s.book) {
      if (k === 'Escape') book()
      return
    }
    if (e.repeat) return
    audio.start()
    if (k === 'KeyP' && e.shiftKey) {
      photo()
      return
    }
    if (k === 'KeyH') {
      clean = !clean
      ui()
      return
    }
    if (k === 'KeyX') {
      cmd('xray')
      return
    }
    if (k === 'KeyC') {
      cmd('captions')
      return
    }
    if (k === 'KeyP') {
      cmd('pause')
      return
    }
    if (k === 'Escape') {
      if (s.paused) cmd('pause')
      return
    }
    if (k === 'KeyL') {
      canvas.requestPointerLock?.()?.catch(() => g.tell('拖动也能转头'))
      return
    }
    if (!/^(Arrow|Key[WASDQEFBGTJ]|Space|Digit[123])/.test(k) || s.paused) return
    if (s.menu) g.setMode('play')
    take()
    keys.add(k)
    if (['Space', 'KeyF', 'KeyJ'].includes(k)) g.shoot()
    if (k === 'KeyB') g.bank()
    if (k === 'KeyT') g.triggerOverdrive()
    if (k === 'KeyG') g.deployBeacon()
    if (k.startsWith('Digit')) g.setTool(+k.slice(-1))
  })
  on(window, 'keyup', (e) => keys.delete(e.code))
  on(canvas, 'pointerdown', (e) => {
    audio.start()
    if (s.book || s.menu || s.paused) return
    take()
    canvas.focus()
    canvas.setPointerCapture?.(e.pointerId)
    down = {
      x: e.clientX,
      y: e.clientY,
      d: 0,
      t: performance.now(),
      multi: e.pointerType === 'touch' && !e.isPrimary,
    }
    if (document.pointerLockElement === canvas) {
      g.shoot()
      held = true
    }
  })
  on(canvas, 'pointermove', (e) => {
    const lock = document.pointerLockElement === canvas
    if ((!lock && !down) || s.menu || s.paused || s.book) return
    take()
    const dx = lock ? e.movementX : e.clientX - down.x,
      dy = lock ? e.movementY : e.clientY - down.y
    if (down) {
      down.x = e.clientX
      down.y = e.clientY
      down.d += Math.hypot(dx, dy)
    }
    if (down?.multi) {
      s.x = clamp(s.x + dx * 0.016, -10, 10)
      s.z = clamp(s.z + dy * 0.015, 0.65, 4.7)
    } else g.turn(-dx * 0.003, -dy * 0.003)
  })
  on(canvas, 'pointerup', (e) => {
    if (down && down.d < 7 && !held && s.mode !== 'explore') {
      const point = new T.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2)
      const lever = w.lever.localToWorld(new T.Vector3(0, 0.516, 0)).project(w.camera)
      if (!s.armed && Math.hypot(point.x - lever.x, point.y - lever.y) < 0.21) g.arm()
      else if (s.armed) g.shoot(false, point)
    }
    held = false
    down = null
  })
  on(canvas, 'pointercancel', () => {
    down = null
    held = false
  })
  on($('tip'), 'click', () => {
    audio.start()
    if (s.paused) {
      cmd('pause')
      return
    }
    if (s.mode === 'watch') {
      take()
      return
    }
    if (s.over || !s.armed) {
      g.arm()
      return
    }
    if (s.first && !s.multi) cmd('phase')
    else if (s.account.multiplier >= 2) g.bank()
    else if (s.multi) g.deployBeacon()
    else g.shoot()
  })
  function controller() {
    const p = pad()
    s.pad = p
    if ([p.x, p.y, p.yaw, p.pitch].some(Boolean) || p.buttons.some(Boolean)) take()
    if (p.buttons[7] && !oldButtons[7]) g.shoot()
    if (p.buttons[0] && !oldButtons[0]) g.bank()
    if (p.buttons[1] && !oldButtons[1]) g.deployBeacon()
    if (p.buttons[3] && !oldButtons[3]) g.triggerOverdrive()
    oldButtons = p.buttons
    if (down && down.d < 7 && performance.now() - down.t > 250) held = true
    if (held && s.armed && s.tool === 1) g.shoot()
  }
  let previousChart=''
  function scope() {
    const a=s.account,sig=[a.pending,a.multiplier,a.overdrive,a.slope,s.zeta].join('/')
    if(sig===previousChart)return
    previousChart=sig
    chart($('scope').getContext('2d'),a,s.zeta,false)
    chart($('riskChart').getContext('2d'),a,s.zeta,true)
    $('zValue').value=s.zeta.toFixed(2)
    $('z').style.setProperty('--position',100*(s.zeta-.15)/1.2+'%')
    $('prediction').textContent='滑套回弹   ·   '+(s.zeta<.42?'阻尼太低，回中后还会乱颤。':s.zeta>1.05?'阻尼高，回中慢。':s.zeta>=.6&&s.zeta<=.85?'回中利落，金核容易跟。':'再拖一格，看波峰怎么变。')
  }
  function ui() {
    $('hud').hidden = clean
    $('landing').hidden = !s.menu
    $('bar').hidden = s.menu
    $('phase').textContent = s.multi ? '三闸联防　⇄' : '首轮单闸　⇄'
    $('daily').hidden = !s.multi
    $('daily').textContent = s.daily ? '同种 ' + s.seed : '今日同种'
    $('quote').hidden = xray || (innerWidth < 780 && !s.menu)
    $('reticle').hidden = s.menu || s.mode === 'explore'
    $('reticle').classList.toggle('hit', s.freeze > 0)
    $('touch').hidden = s.menu || !matchMedia('(pointer:coarse)').matches
    const tool = ['', '定流声波束', '凝光脉冲锚', '导流标'][s.tool]
    $('state').textContent = s.menu
      ? ''
      : s.paused
        ? '已暂停'
        : s.mode === 'explore'
          ? '建筑漫游　·　拖动转头　WASD 漫步'
          : s.account.overdrive
            ? '满阶缓流　' + s.account.overdrive.toFixed(1) + ' 秒'
            : s.until > s.t
              ? s.notice
              : s.multi
                ? s.tool + '　' + tool
                : ''
    sub = sub.filter((o) => o.until > performance.now())
    $('sub').textContent = cc && !s.book ? sub.map((e) => e.text).join('　·　') : ''
    const tip = $('tip')
    let text = '',
      x = 50,
      y = innerHeight < 570 ? 64 : innerWidth > innerHeight * 1.25 ? 82 : 72
    if (!s.menu) {
      if (s.paused) text = '[P] 继续守夜'
      else if (s.mode === 'watch') text = '观摩中　·　点按接管'
      else if (s.mode !== 'explore') {
        if (s.over) text = '[空格] 水满了，再守一次'
        else if (!s.armed) {
          text = '① [空格 / 点闸杆] 开闸放水（安全缓冲 ' + s.wait.toFixed(1) + 's）'
          let p = w.lever.localToWorld(new T.Vector3(0, 0.516, 0)).project(w.camera)
          x = clamp(50 + p.x * 50, 25, 79)
          y = clamp(58 - p.y * 50, 27, 77)
        } else if (s.first && !s.multi) text = '首轮学会了！点此开【三闸联防】解锁脉冲锚与导流标 ↗'
        else if (s.account.multiplier >= 2) text = '③ 趁还没撞闸清零！按【B】把待入账分存进安全库'
        else if (s.multi && !s.beacon && s.time < 9) text = '[G] 抛导流标把浮标吸进发光 ×2 光圈'
        else if (!s.multi && !s.account.banked) text = '② 左键点水中发光圆环（或按空格），连打两次看倍率翻倍'
      }
    }
    tip.hidden = !text
    tip.textContent = text
    tip.style.left = (innerWidth < 760 ? 50 : x) + '%'
    tip.style.top = y + '%'
    $('xray').hidden = !xray
    if (xray && telemetry.drawCalls) {
      let t = telemetry
      $('metrics').textContent = [
        t.backend + '　' + tier + '　' + t.scale.toFixed(2) + '×',
        '视窗 ' + t.css.join('×') + '　缓冲 ' + t.buffer.join('×'),
        'FPS ' + t.fps.toFixed(t.fps < 1 ? 3 : 1) + '　P50 ' + t.p50.toFixed(1) + ' ms',
        'P95 ' + t.p95.toFixed(1) + ' ms　样本 ' + t.samples,
        '主场绘制 ' + t.drawCalls + '　面数 ' + t.triangles,
        '雨丝 ' + t.rainCount + '　光学 ' + t.activeOpticsPasses + '　镜像 ' + t.mirrorPasses,
        '操控 ' + t.input + '　接管 ' + t.takeovers,
        '防重播拦截 ' + t.blocked + '　种子 ' + s.seed,
        '倍率 ×' + s.account.multiplier + '　待入账 ' + s.account.pending,
        '入库 ' + s.account.banked + '　过载 ' + Math.round(100 * s.account.charge) + '%',
      ].join('\n')
      scope()
    }
  }
  function draw(ms = 0) {
    w.section(xray)
    const f = sample(ms),
      stats = s.book && innerWidth>innerHeight*1.26 ? (manualBook??=folio(w,cmd)).draw(innerWidth/innerHeight) : w.render(s)
    telemetry = {
      ...stats,
      ...f,
      backend: w.backend,
      device: w.device,
      assets: w.kit.source,
      tier,
      scale: canvas.width / innerWidth,
      css: [innerWidth, innerHeight],
      buffer: [canvas.width, canvas.height],
      input: document.pointerLockElement
        ? '指针锁'
        : s.pad.buttons?.length
          ? '手柄'
          : matchMedia('(pointer:coarse)').matches
            ? '触屏'
            : '无锁',
      takeovers: dir.takeovers,
      blocked: dir.blocked,
    }
    ui()
    return telemetry
  }
  async function finishFrame() {
    if (w.renderer.backend?.isWebGPUBackend) await w.renderer.backend.device.queue.onSubmittedWorkDone()
    else {
      const gl = w.renderer.getContext()
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
    }
  }
  async function measure(frames = 12) {
    if (!manual) throw Error('请在固定步模式中验机')
    await finishFrame()
    sample(0, true)
    for (let j = 0; j < frames; j++) {
      let start = performance.now()
      draw()
      await finishFrame()
      const duration = performance.now() - start
      Object.assign(telemetry, sample(duration))
    }
    ui()
    return telemetry
  }
  function loop(now) {
    now = performance.now()
    if (closed || manual) return
    const ms = now - last
    last = now
    if (!document.hidden && !s.book && !s.paused) {
      if (!s.menu) controller()
      if (!skip) g.step(ms / 1000)
      draw(skip ? 0 : ms)
      skip = false
      if (++steps % 60 === 0 && fitted()) {
        const delta = telemetry.p50 > 34 ? -0.09 : telemetry.p50 < 18 ? 0.04 : 0
        const next = clamp(scale + delta, 0.46, scales[tier])
        if (next !== scale) {
          scale = next
          resize()
        }
      }
    } else ui()
    frameId = requestAnimationFrame(loop)
  }
  function fitted() {
    return !options.has('fixed') && telemetry.samples >= 45
  }
  function photo() {
    const c = document.createElement('canvas')
    c.width = 3840
    c.height = 2160
    w.resize(3840, 2160, 1, tier)
    w.render(s)
    const ctx = c.getContext('2d')
    ctx.drawImage(canvas, 0, 0)
    ctx.fillStyle = '#041310c9'
    ctx.fillRect(0, 2015, 3840, 145)
    ctx.font = 'bold 52px serif'
    ctx.fillStyle = '#edce97'
    ctx.fillText(
      '观澜守夜　 /　' +
        (s.multi ? '三闸联防' : '首轮单闸') +
        '　·　种子 ' +
        s.seed +
        '　·　已入库 ' +
        s.account.banked +
        '　·　' +
        tier +
        '　　格物工坊　G–I',
      109,
      2107,
    )
    c.toBlob((blob) => {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = '观澜守夜_' + s.seed + '.png'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 1500)
    })
    resize()
    draw()
  }
  async function unmount() {
    if (closed) return
    manualBook?.dispose();closed = true
    cancelAnimationFrame(frameId)
    observer.disconnect()
    abort.abort()
    document.exitPointerLock?.()
    g.dispose()
    await audio.dispose()
    const memory = await w.dispose()
    canvas.replaceWith(Object.assign(document.createElement('canvas'), { id: 'stage', tabIndex: 0 }))
    live = null
    delete window.__TIDE_STATION__
    return {
      memory,
      ownedCanvases: canvas.isConnected ? 1 : 0,
      rafCancelled: closed,
      eventsAborted: abort.signal.aborted,
    }
  }
  const api = {
    get mode() {
      return s.mode
    },
    get stage() {
      return stage()
    },
    get armed() {
      return s.armed
    },
    get tool() {
      return s.tool
    },
    get activeTargets() {
      return targets.length
    },
    get beaconActive() {
      return s.beacon > 0
    },
    get ledger() {
      return { ...s.account }
    },
    get telemetry() {
      return { ...telemetry }
    },
    get state() {
      return { ...s, account: { ...s.account } }
    },
    get activeOpticsPasses() {
      return telemetry.activeOpticsPasses
    },
    setMode: g.setMode,
    setStage: g.setStage,
    setTool: g.setTool,
    setTier,
    setXray,
    setOptics,
    arm: g.arm,
    spawnNow: g.spawnNow,
    fireAtNearest: () => g.shoot(true),
    deployBeacon: g.deployBeacon,
    bank: g.bank,
    triggerOverdrive: g.triggerOverdrive,
    unmount,
    measure,
    render: draw,
    observe(pose){ if(manual) s.shot=pose },
    focus(){
      const m=targets[0]
      if(!m)throw Error('No target')
      g.turn(Math.atan2(s.x-m.x,s.z-m.z)-s.yaw, Math.atan2(m.y-1.65,Math.hypot(m.x-s.x,m.z-s.z))-s.pitch)
      return draw()
    },
    tick(seconds){if(manual)for(let i=0;i<Math.round(seconds*120);i++)g.step(1/120)},
    advance(seconds) {
      for (let i = 0; i < Math.round(seconds * 120); i++) g.step(1 / 120)
      return draw()
    },
    setManual(v) {
      manual = v
      cancelAnimationFrame(frameId)
      last = performance.now()
      if (!v) frameId = requestAnimationFrame(loop)
    },
    photo,
    book,
    takeover: take,
    clearSamples: () => sample(0, true),
  }
  last = performance.now()
  draw()
  progress(100)
  $('loading').style.opacity = '0'
  $('loading').style.pointerEvents = 'none'
  if (!manual) frameId = requestAnimationFrame(loop)
  live = api
  window.__TIDE_STATION__ = api
  return api
}
window.mountTide = mount
await mount()
