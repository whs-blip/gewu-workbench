import { strict as assert } from 'node:assert'
import {
  ledger,
  clock,
  award,
  deposit,
  overdrive,
  elapse,
  wash,
  STEP,
  ladder,
  multiplier,
  forecast,
  response,
  startup,
  randomSource,
} from '../../../labs/recoil-risk/sim.js'
import { director } from '../runtime/shared/ext/watch-takeover.js'
import { sampler } from '../runtime/shared/ext/device-tier.js'
let checks = 0
const test = (condition, name) => {
  assert.ok(condition, name)
  checks++
}
test(ladder().join(',') === '1,2,3,5,7,10,14,18', '阶梯')
test(
  ladder(0.55).every((x, i, a) => i === 0 || a[i - 1] < x),
  '无重复阶',
)
test(multiplier(6) === 4 && multiplier(10) === 6 && multiplier(18) === 8, '边界')
test(startup(0, 1).breached && !startup(6, 7).breached && !startup(6, 5.99).armed, '安全窗')
let a = award(ledger(), true, true)
test(a.pending === 400, '弱点与涡流叠乘')
a = award(a)
test(a.multiplier === 2 && a.pending === 600, '第二击')
let saved = deposit(a)
test(saved.banked === 600 && !saved.pending && !saved.charge, '低倍可存')
for (let i = 2; i < 10; i++) a = award(a)
test(a.charge === 1, '高倍充能')
const b = deposit(a)
test(b.charge === 1 && b.banked === a.pending && b.multiplier === 1, '存分保留充能')
test(wash(award(b)).banked === b.banked && !wash(award(b)).pending, '仅冲走待入账')
const boost = overdrive(b)
test(boost.overdrive === 7.5 && award(boost).multiplier === 8 && !boost.charge, '满阶缓流')
test(elapse(boost, 7.51).multiplier === 1, '过载结束')
test(forecast(ledger()).best === 7 && forecast(a, 16, 1).best === 0, '期望拐点')
test(
  response(0.72).length === 145 &&
    Math.max(...response(0.3)) > Math.max(...response(0.72)) &&
    response(1.29)[20] < response(0.72)[20],
  '二阶响应',
)
let n = 0,
  dt = clock(() => n++)
dt(3)
test(n === 6, '丢弃积压')
dt(0)
test(n === 6, '定格')
dt(STEP)
test(n === 7, '固定子步')
let x = randomSource(21),
  y = randomSource(21)
test(Array.from({ length: 50 }, () => x() === y()).every(Boolean), '同种')
let d = director(),
  cam = { mode: 'watch', yaw: 3, pitch: 0.5 }
d.take(cam)
d.take(cam)
test(cam.yaw === 3 && cam.pitch === 0.5 && d.takeovers === 1 && cam.nextDemo === Infinity, '无跳接管')
test(d.allow('开闸', 77) && !d.allow('开闸', 726) && d.allow('开闸', 727) && d.blocked === 1, '650 ms')
let stats = sampler()
for (let i = 1; i <= 20; i++) stats(i)
test(stats(0).p50 === 11 && stats(0).p95 === 20, '统计')
export const result = { checks, passed: true }
console.log('unit', result)
