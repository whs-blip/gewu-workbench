import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import {
  HASH,
  checkRows,
  digest,
  inspect,
  units,
  rate,
  annual,
  sectors,
  area,
  radius,
  truncate,
  perspective,
  corrupt,
  lie,
} from '../../../labs/lie-factor/math.js'
import { governor, tour } from '../src/tour.js'
import { director } from '../runtime/shared/ext/watch-takeover.js'
import { tone } from '../src/sound.js'
const file = readFileSync(
  new URL('../../../labs/lie-factor/nightingale-1858.json', import.meta.url),
  'utf8',
)
const rows = JSON.parse(file)
let count = 0
function check(a, msg = 'assertion') {
  assert.ok(a, msg)
  count++
}
const same = (a, b) => Math.abs(a - b) < 1e-10
check(HASH === '2fc4f58252175d97cf3f4d6018e3fdbcccaebd8481b1615d77ac3bd63d24d14f')
check(createHash('sha256').update(JSON.stringify(rows)).digest('hex') === HASH)
check((await digest(rows)) === HASH)
check(checkRows(rows))
check(file === JSON.stringify(rows))
let first = await inspect(file, true)
check(first.ok && Object.isFrozen(first.rows) && first.rows.every(Object.isFrozen))
for (let i = 0; i < 24; i++) {
  const r = rows[i]
  check(Object.keys(r).join(',') === 'date,Army,Disease,Wounds,Other,Disease.rate,Wounds.rate,Other.rate')
  for (let [j, k] of units.entries()) {
    check(+annual(r[k], r.Army).toFixed(1) === rate(r, j), r.date + ' ' + k)
    check(same(area(radius(rate(r, j))) / area(radius(100)), rate(r, j) / 100))
  }
  check(tone(r).pulses === rate(r, 1) * 0.038)
}
for (let [i, d, w] of [
  [10, 1022.8, 30.7],
  [15, 247.6, 64.5],
  [17, 129.9, 44.1],
  [18, 47.5, 69.4],
  [20, 56.4, 10.5],
]) {
  check(rate(rows[i - 1]) === d && rate(rows[i - 1], 1) === w)
}
const edit = JSON.stringify(corrupt(rows))
check([...file].filter((v, i) => v !== edit[i]).length === 1)
for (let bad of [edit, file + ' ', file.slice(1), [...rows].reverse()])
  check(!(await inspect(bad, true)).ok)
const a = sectors(9, 16),
  b = sectors(9, 16, true, 100)
check(a.r[0] === 3 && a.r[1] === 4 && same(a.lf, 1))
check(same(b.r[0], 9) && same(b.r[1], 16) && same(b.ratio, 256 / 81) && b.lf.toFixed(3) === '2.778')
check(lie(1, 2) === null)
check(truncate(9, 16, 0).lf === 1)
check(same(truncate(9, 16, 0.65).lf, 1 / 0.35))
check(
  perspective().lf === null &&
    perspective().error > 0 &&
    perspective(20, 4).error > perspective(20, 12).error,
)
check(radius(1022.8, true) + 1.677 > 6.3 && radius(1022.8) + 1.677 < 6.3)
const guard = governor(director()),
  s = { mode: 'watch', i: 0, walk: 0 },
  sequence = []
check(guard.cue(0, 0))
check(!guard.cue(0, 649))
check(guard.blocked === 1)
const sim = tour(s, guard, () => sequence.push(s.i))
sim.reset()
for (let k = 0; k < 24000; k++) sim.advance(1 / 120)
check(s.i === 23 && s.walk === 115 && sequence.every((v, i) => v === i + 1) && sequence.length === 23)
const pose = [s.yaw, s.pitch, s.walk]
check(guard.takeOver(s) && s.mode === 'play' && guard.takeovers === 1)
sim.advance(0.05)
check(pose.every((v, i) => [s.yaw, s.pitch, s.walk][i] === v))
export const result = {
  count,
  passed: true,
  months: 24,
  rates: 72,
  hash: await digest(rows),
  linearLF: b.lf,
}
console.log('unit', result)
