// All quantities are in seconds, metres, or points. No browser clock is read here.
export const STEP = 1 / 120,
  BASE = [1, 2, 3, 5, 7, 10, 14, 18]
export const clamp = (v, l, h) => Math.max(l, Math.min(h, v))
export function ladder(slope = 1) {
  let last = 0
  return BASE.map((v) => (last = Math.max(last + 1, 1 + Math.round((v - 1) * slope))))
}
export function multiplier(hits, slope = 1) {
  return Math.max(1, ladder(slope).filter((n) => hits >= n).length)
}
export function spring(x, v, goal, z = 0.72, omega = 18, dt = STEP) {
  const a = omega ** 2 * (goal - x) - 2 * z * omega * v
  v += a * dt
  return [x + v * dt, v]
}
export function response(z, seconds = 1.2) {
  let x = 0,
    v = 0,
    values = [0]
  for (let i = 0; i < Math.round(seconds / STEP); i++) {
    ;[x, v] = spring(x, v, 1, z)
    values.push(x)
  }
  return values
}
export function ledger(slope = 1) {
  return { hits: 0, banked: 0, pending: 0, multiplier: 1, charge: 0, overdrive: 0, slope, deposits: 0 }
}
export function award(a, core = false, zone = false) {
  const hits = a.hits + 1,
    m = a.overdrive > 0 ? 8 : multiplier(hits, a.slope)
  return {
    ...a,
    hits,
    multiplier: m,
    pending: a.pending + 100 * m * (core ? 2 : 1) * (zone ? 2 : 1),
    charge: Math.min(1, a.charge + (m >= 5 && !a.overdrive ? 0.25 : 0)),
  }
}
export function deposit(a) {
  if (!a.pending) return a
  return {
    ...a,
    hits: 0,
    multiplier: a.overdrive > 0 ? 8 : 1,
    banked: a.banked + a.pending,
    pending: 0,
    deposits: a.deposits + 1,
  }
}
export const wash = (a) => ({ ...a, hits: 0, pending: 0, multiplier: a.overdrive > 0 ? 8 : 1 })
export const overdrive = (a) =>
  a.charge >= 1 && !a.overdrive ? { ...a, charge: 0, overdrive: 7.5, multiplier: 8 } : a
export function elapse(a, dt) {
  if (!a.overdrive) return a
  const t = Math.max(0, a.overdrive - dt)
  return { ...a, overdrive: t, multiplier: t > 0 ? 8 : multiplier(a.hits, a.slope) }
}
// A breach wipes all unbanked points. Conditional risk rises on successive shots.
export function forecast(a, k = 16, risk = 0.09) {
  const values = [a.pending]
  let p = 1,
    next = a
  for (let i = 1; i <= k; i++) {
    p *= 1 - clamp(risk + 0.016 * (i - 1), 0, 1)
    next = award(next)
    values.push(Math.round(p * next.pending))
  }
  return { values, best: values.indexOf(Math.max(...values)) }
}
export function startup(buffer, t, readyAt = 3) {
  const crash = buffer + 0.95
  return {
    armed: t >= buffer,
    ready: t >= readyAt,
    breached: crash < readyAt && t >= crash,
    arrival: clamp((t - buffer) / 0.95, 0, 1),
  }
}
export function randomSource(seed) {
  let x = seed >>> 0
  return () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296
}
export function clock(step) {
  let rest = 0
  return (dt) => {
    rest += clamp(dt, 0, 0.05)
    while (rest + 1e-10 >= STEP) {
      step(STEP)
      rest -= STEP
    }
  }
}
