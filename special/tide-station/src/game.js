import * as T from 'three'
import {
  clock,
  clamp,
  spring,
  ledger,
  award,
  deposit,
  wash,
  elapse,
  overdrive,
  randomSource,
} from '../../../labs/recoil-risk/sim.js'
import { effects } from './effects.js'
const V = T.Vector3
const numeric = (params, key, d, min, max) => clamp(Number(params.get(key)) || d, min, max)
export function game(w, params, sound, dir) {
  const fx = effects(w),
    cam = w.camera,
    targets = [],
    keys = new Set(),
    ray = new T.Raycaster()
  const s = {
    mode: 'play',
    multi: false,
    menu: !params.has('mode') && !params.has('stage') && !params.has('daily') && !params.has('xray'),
    tool: 1,
    t: 0,
    time: 0,
    armed: false,
    wait: 6,
    open: 0,
    level: 25,
    wave: 1,
    x: 0,
    z: 1.52,
    pitch: -0.068,
    yaw: 0,
    zeta: numeric(params, 'zeta', 0.72, 0.15, 1.35),
    slope: numeric(params, 'slope', 1, 0.55, 1.8),
    kick: 0,
    velocity: 0,
    lagX: 0,
    lagY: 0,
    vx: 0,
    vy: 0,
    walk: 0,
    bob: 0,
    turn: 0,
    paused: false,
    book: false,
    freeze: 0,
    flash: 0,
    zone: 0,
    zonePeriod: -1,
    beacon: 0,
    anchor: 0,
    next: 0,
    serial: 0,
    nextDemo: 0,
    nextBeacon: 0,
    over: false,
    still: false,
    pad: { x: 0, y: 0, yaw: 0, pitch: 0 },
    daily: params.get('daily') === '1',
    notice: '',
    until: 0,
  }
  let rng,
    nextDrop = 1,
    seed = Number(params.get('seed')) >>> 0 || 32851
  const pos = (m) => new V(m.x, m.y, m.z)
  const centre = () => new V(s.zone, -0.29, -6.1)
  function tell(str, d = 2) {
    s.notice = str
    s.until = s.t + d
  }
  function reset() {
    fx.reset()
    targets.length = 0
    keys.clear()
    s.seed = s.daily
      ? Number(new Date(Date.now() + 28800000).toISOString().slice(0, 10).replaceAll('-', ''))
      : seed
    rng = randomSource(s.seed)
    Object.assign(s, {
      account: ledger(s.slope),
      armed: false,
      wait: 6,
      open: 0,
      time: 0,
      wave: 1,
      level: 25,
      tool: 1,
      zonePeriod: -1,
      zone: 0,
      serial: 0,
      beacon: 0,
      anchor: 0,
      next: 0.9,
      nextDemo: 0,
      nextBeacon: 0,
      kick: 0,
      velocity: 0,
      lagX: 0,
      lagY: 0,
      vx: 0,
      vy: 0,
      turn: 0,
      freeze: 0,
      flash: 0,
      paused: false,
      x: 0,
      z: 1.52,
      yaw: 0,
      pitch: -0.068,
      walk: 0,
      bob: 0,
      until: 0,
      over: false,
      shotAt: -10,
      first: false,
    })
    if (s.mode === 'watch' && !s.menu) arm()
  }
  function setMode(m) {
    if (!['watch', 'play', 'explore'].includes(m)) return
    s.menu = false
    s.mode = m
    reset()
  }
  function setStage(m) {
    if (!['multi-gate', 'single-gate'].includes(m)) return
    s.menu = false
    s.multi = m === 'multi-gate'
    if (!s.multi) s.daily = false
    reset()
  }
  function setTool(t) {
    t = Number(t)
    if (s.mode === 'explore' || ![1, 2, 3].includes(t) || (!s.multi && t !== 1)) return false
    if (s.tool !== t) {
      s.tool = t
      s.turn = 1
      sound.event('switch')
      tell(['', '定流声波束', '凝光脉冲锚', '导流标'][t], 1.3)
    }
    return true
  }
  function rotateZone() {
    s.zonePeriod = Math.floor(s.time / 18)
    s.zone = [0, 4.36, -4.36][s.zonePeriod % 3]
    sound.event('zone', 1, ['壹号闸', '叁号闸', '贰号闸'][s.zonePeriod % 3] + '，涡流双倍')
  }
  function arm() {
    if (s.mode === 'explore' || s.book || s.paused) return false
    s.menu = false
    if (s.over) reset()
    if (s.armed) return true
    s.armed = true
    s.wait = 0
    sound.event('arm')
    if (s.multi) rotateZone()
    return true
  }
  function spawnNow(kind, gate, depth = -10.2) {
    if (!arm()) return
    const id = ++s.serial
    if (!s.multi) {
      kind = 0
      gate = 1
    } else {
      const names = ['蚀雾核', '断木浮障', '过载电弧节点']
      if (typeof kind === 'string') kind = names.indexOf(kind)
      if (![0, 1, 2].includes(kind)) kind = id === 1 ? 0 : Math.floor(rng() * 3)
      if (![0, 1, 2].includes(gate)) gate = id === 1 ? 1 : Math.floor(rng() * 3)
    }
    const x = (gate - 1) * 6.1 + (id === 1 ? 0 : (rng() - 0.5) * 1.05)
    let m = {
      id,
      kind,
      hp: kind === 1 ? 2 : 1,
      gate,
      x,
      home: x,
      y: 0.24,
      z: depth,
      age: 0,
      flash: 0,
      obj: fx.target(kind),
    }
    targets.push(m)
    m.obj.update(m, s.t)
    return id
  }
  function bank() {
    if (s.book || s.paused || !s.account.pending) return false
    if (s.account.multiplier >= 2) s.first = true
    sound.event('bank', s.account.pending)
    s.account = deposit(s.account)
    return true
  }
  function triggerOverdrive() {
    if (!s.multi || !s.armed || s.book || s.paused || s.account.charge < 1 || s.account.overdrive) return false
    s.account = overdrive(s.account)
    sound.event('over')
    return true
  }
  function toss(kind) {
    if (!s.multi || !arm()) return false
    if (s[kind] > 0.01) {
      tell('等水圈散开再抛', 1)
      return false
    }
    s[kind] = 0.72 + (kind === 'beacon' ? 6 : 4.2)
    const target = centre()
    if (kind === 'anchor') {
      const v = cam.getWorldDirection(new V())
      const k = clamp(-1.9 / Math.min(-0.16, v.y), 3, 11)
      target.set(clamp(s.x + v.x * k, -7.6, 7.6), -0.29, clamp(s.z + v.z * k, -10, -2.1))
    }
    s[kind + 'At'] = target
    fx.toss(kind, target, () => {
      fx[kind](target)
      sound.event(kind)
    })
    return true
  }
  function aimAt(m) {
    return pos(m).add(new V(0, 0, m.kind === 1 ? 0.29 : m.kind === 2 ? 0.31 : 0))
  }
  function nearest() {
    return targets.reduce((b, m) => (!b || m.z > b.z ? m : b), null)
  }
  function shoot(force = false, ndc = null) {
    if (!s.armed) return arm()
    if (s.paused || s.book || s.over) return false
    if (!force && s.tool !== 1) return toss(s.tool === 2 ? 'anchor' : 'beacon')
    if (!force && s.t - s.shotAt < 0.112) return false
    s.shotAt = s.t
    s.velocity += 21
    s.flash = 0.06
    sound.event('shot')
    cam.updateMatrixWorld()
    ray.setFromCamera(ndc || new T.Vector2(), cam)
    let m = force ? nearest() : null,
      dist = Infinity
    if (!force)
      for (let q of targets) {
        let p = aimAt(q),
          l = ray.ray.origin.distanceToSquared(p)
        if (l < dist && ray.ray.distanceToPoint(p) < (q.kind === 1 ? 0.65 : 0.57)) {
          dist = l
          m = q
        }
      }
    const end = m ? aimAt(m) : ray.ray.at(15, new V())
    fx.beam(end)
    if (!m) return false
    s.freeze = 0.035
    m.flash = 0.085
    const core = m.hp === 1 && (force || ray.ray.distanceToPoint(end) < 0.212)
    const zone = s.multi && Math.hypot(m.x - s.zone, m.z + 6.1) < 1.62
    const was = s.account.pending
    s.account = award(s.account, core, zone)
    if (!s.multi) s.account.charge = 0
    const value = s.account.pending - was
    if (--m.hp > 0) {
      m.obj.crack()
      sound.event('crack')
    } else {
      m.obj.remove()
      targets.splice(targets.indexOf(m), 1)
      sound.event('hit', s.account.multiplier)
      s.level = Math.max(5, s.level - 1.18)
    }
    fx.burst(end, (core ? '◎ ' : '') + '+' + value, m.id)
    return true
  }
  function turn(dx, dy) {
    s.yaw += dx
    s.pitch = clamp(s.pitch + dy, -1.19, 1.16)
    s.vx = clamp(s.vx + dx * 1.5, -0.55, 0.55)
    s.vy = clamp(s.vy - dy * 1.1, -0.52, 0.52)
  }
  function walk(dt) {
    const has = (k) => Number(keys.has(k)),
      p = s.pad
    turn(
      dt * ((has('ArrowLeft') + has('KeyQ') - has('ArrowRight') - has('KeyE')) * 1.16 - p.yaw * 1.6),
      dt * ((has('ArrowUp') - has('ArrowDown')) * 0.78 - p.pitch * 1.26),
    )
    const x = has('KeyD') - has('KeyA') + p.x,
      z = has('KeyS') - has('KeyW') + p.y,
      step = 2.6 * dt
    const free = s.mode === 'explore'
    s.x = clamp(s.x + step * (x * Math.cos(s.yaw) + z * Math.sin(s.yaw)), free ? -10 : -0.56, free ? 10 : 0.56)
    s.z = clamp(
      s.z + step * (z * Math.cos(s.yaw) - x * Math.sin(s.yaw)),
      free ? 0.61 : 1.19,
      free ? 4.67 : 2.52,
    )
    s.walk += dt * Math.hypot(x, z) * 5.4
    s.bob += ((x || z ? Math.sin(s.walk * 2) : 0) - s.bob) * dt * 18
  }
  function demo(dt) {
    const m = nearest()
    if (s.multi && s.time > 1.8 && s.time >= (s.nextBeacon || 0) && !s.beacon) {
      toss('beacon')
      s.nextBeacon = s.time + 12
    }
    const goal = m ? aimAt(m) : new V(s.zone * 0.2, 0.82, -10)
    const d = goal.sub(new V(s.x, 1.65, s.z)),
      y = Math.atan2(-d.x, -d.z),
      p = Math.atan2(d.y, Math.hypot(d.x, d.z))
    turn((y - s.yaw) * dt * 5.9, (p - s.pitch) * dt * 6)
    if (m && s.time > s.nextDemo && Math.abs(y - s.yaw) + Math.abs(p - s.pitch) < 0.023 && m.age > 0.61) {
      shoot(true)
      s.nextDemo = s.time + 0.54
      if (s.account.multiplier >= (s.multi ? 6 : 3)) bank()
    }
  }
  function tick(dt) {
    if (s.book || s.paused) return
    if (s.freeze > 0) {
      s.freeze = Math.max(0, s.freeze - dt)
      return
    }
    s.t += dt
    if (s.t > nextDrop) {
      sound.drop()
      nextDrop = s.t + 1.4 + Math.abs(Math.sin(s.t)) * 1.78
    }
    if (s.menu) return
    if (s.mode !== 'watch') walk(dt)
    s.turn = Math.max(0, s.turn - dt * 2.55)
    s.flash = Math.max(0, s.flash - dt)
    ;[s.kick, s.velocity] = spring(s.kick, s.velocity, 0, s.zeta, 20, dt)
    ;[s.lagX, s.vx] = spring(s.lagX, s.vx, 0, 0.69, 13, dt)
    ;[s.lagY, s.vy] = spring(s.lagY, s.vy, 0, 0.69, 13, dt)
    if (s.mode === 'explore' || s.over) return
    if (!s.armed) {
      s.wait = Math.max(0, s.wait - dt)
      if (s.wait < 1e-8) arm()
      return
    }
    s.open = Math.min(1, s.open + dt * 0.67)
    s.time += dt
    s.wave = 1 + Math.floor(s.time / 18)
    if (s.multi && s.zonePeriod !== s.wave - 1) rotateZone()
    s.beacon = Math.max(0, s.beacon - dt)
    s.anchor = Math.max(0, s.anchor - dt)
    s.account = elapse(s.account, dt)
    if (s.time >= s.next) {
      spawnNow()
      s.next = s.time + (s.multi ? Math.max(0.86, 2.21 - s.wave * 0.083) : Math.max(1.7, 3.44 - s.wave * 0.13))
    }
    for (let j = targets.length - 1; j >= 0; j--) {
      const m = targets[j],
        dist = (p) => Math.hypot(m.x - p.x, m.z - p.z)
      const scale =
        (s.account.overdrive ? 0.34 : 1) *
        (s.anchor > 0 && s.anchor <= 4.2 && dist(s.anchorAt) < 2.55 ? 0.17 : 1)
      const h = dt * scale
      m.age += h
      m.flash = Math.max(0, m.flash - dt)
      m.z += h * Math.min(1.78, (s.multi ? 0.93 : 0.72) + s.wave * 0.045)
      const goal =
        m.home * clamp((-m.z - 1) / 9, 0.08, 1) +
        (m.kind === 2 ? 0.83 * Math.sin(m.age * 3) : 0.23 * Math.sin(m.age * 1.61 + m.id))
      if (s.beacon > 0 && s.beacon <= 6 && dist(s.beaconAt) < 7.9) {
        m.x += (s.beaconAt.x - m.x) * dt * 1.28
        m.z += (s.beaconAt.z - m.z) * dt * 1.43
      } else m.x += (goal - m.x) * h * 2.1
      m.y = (m.kind === 1 ? -0.02 : 0.205) + 0.07 * Math.sin(m.age * 2.6 + m.id)
      m.obj.update(m, s.t)
      if (m.z > -0.64) {
        m.obj.remove()
        targets.splice(j, 1)
        s.level = Math.min(100, s.level + 17)
        s.account = wash(s.account)
        sound.event('breach')
        if (s.level >= 100) {
          s.over = true
          s.armed = false
          break
        }
      }
    }
    if (s.mode === 'watch' && !s.over) demo(dt)
    fx.update(dt, s)
  }
  s.mode = ['watch', 'explore'].includes(params.get('mode')) ? params.get('mode') : 'play'
  s.multi = params.get('stage') === 'multi-gate' || s.daily
  reset()
  return {
    s,
    targets,
    keys,
    turn,
    tell,
    arm,
    setMode,
    setStage,
    setTool,
    bank,
    triggerOverdrive,
    spawnNow,
    shoot,
    deployBeacon: () => toss('beacon'),
    step: clock(tick),
    reset,
    dispose() {
      fx.dispose()
    },
  }
}
