import { result as units } from './tests/unit.mjs'
import { createServer } from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { strict as assert } from 'node:assert'
import os from 'node:os'
const here = fileURLToPath(new URL('.', import.meta.url)),
  base = path.resolve(here, '../..')
const flag = (k) => process.argv.includes('--' + k)
if (flag('unit')) process.exit(0)
const { chromium } = createRequire(import.meta.url)('playwright')
const types = {
  js: 'text/javascript',
  mjs: 'text/javascript',
  html: 'text/html',
  css: 'text/css',
  svg: 'image/svg+xml',
  wasm: 'application/wasm',
  webp: 'image/webp',
  json: 'application/json',
  glb: 'model/gltf-binary',
}
const server = createServer((req, res) => {
  let file = path.resolve(base, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname))
  if (!file.startsWith(base + path.sep)) return res.writeHead(403).end()
  if (fs.statSync(file, { throwIfNoEntry: false })?.isDirectory()) file = path.join(file, 'index.html')
  if (!fs.existsSync(file)) return res.writeHead(404).end()
  res.setHeader('Content-Type', types[file.split('.').at(-1)] || 'application/octet-stream')
  fs.createReadStream(file).pipe(res)
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
const origin = 'http://127.0.0.1:' + server.address().port,
  station = origin + '/special/scutari-walk/'
const software = flag('software'),
  args = software
    ? [
        '--use-angle=swiftshader',
        '--enable-unsafe-webgpu',
        '--enable-unsafe-swiftshader',
        '--enable-features=Vulkan',
        '--use-vulkan=swiftshader',
        '--disable-vulkan-surface',
        '--disable-dev-shm-usage',
      ]
    : []
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args,
  headless: !flag('headed'),
})
let errors = [],
  warnings = [],
  report = {
    date: new Date().toISOString(),
    cpu: os.cpus()[0].model,
    threads: os.availableParallelism(),
    node: process.version,
    os: os.platform() + ' ' + os.release(),
    browser: browser.version(),
    software,
    units,
    errors,
    warnings,
  }
const log = (name, v) => {
  console.log(name, JSON.stringify(v))
  report[name] = v
}
const mode = process.argv.find((x) => x.startsWith('--only='))?.slice(7)
const should = (k) => !mode || k === mode
async function page(width, height) {
  let p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
  p.setDefaultTimeout(150000)
  p.on('pageerror', (e) => {
    errors.push(e.stack)
    console.error(e.stack)
  })
  p.on('console', (m) => {
    if (['warning', 'error'].includes(m.type())) {
      const a = m.type() === 'error' ? errors : warnings
      if (!a.includes(m.text())) a.push(m.text())
      console.log(m.text().slice(0, 400))
    }
  })
  p.on('request', (r) => {
    if (/^https?:/.test(r.url()) && !r.url().startsWith(origin)) errors.push('remote ' + r.url())
  })
  return p
}
async function load(p, q) {
  await p.goto(station + '?manual=1&' + q)
  await p.waitForFunction(() => window.__SCUTARI_WALK__?.telemetry.drawCalls > 1)
  await p.waitForTimeout(480)
}
const state = (p) => p.evaluate(() => __SCUTARI_WALK__.telemetry)
const sha = (b) => createHash('sha256').update(b).digest('hex')
const evidence = path.join(here, 'evidence')
fs.mkdirSync(evidence, { recursive: true })
async function shot(p, name) {
  const t = await state(p)
  assert.deepEqual(t.buffer, [3840, 2160])
  assert.equal(t.assets, 'Draco + AO')
  assert.equal(t.arch, { entrance: 9, game: 10, dissolve: 10, xray: 15 }[name])
  assert.equal(t.ghost, name === 'dissolve')
  assert.equal(t.xray, name === 'xray')
  assert.equal(t.tier, 'high')
  assert.deepEqual(t.css, t.buffer)
  assert(t.drawCalls > 1 && t.triangles > 5000)
  if (name === 'xray') assert.ok(t.samples > 0 && t.fps > 0)
  let data = await p.screenshot({ path: path.join(evidence, name + '.png'), timeout: 160000 })
  assert.equal(data.readUInt32BE(16), 3840)
  assert.equal(data.readUInt32BE(20), 2160)
  log(name, { ...t, sha256: sha(data), bytes: data.length })
}
async function bench(p, frames = 12) {
  // Force completion before reading the CPU elapsed time. Driver stalls count toward the result.
  return p.evaluate((n) => __SCUTARI_WALK__.measure(n), frames)
}
try {
  if (should('shots')) {
    const p = await page(1152, 648)
    await load(p, 'backend=webgl2&tier=high&fixed=1&mode=play&arch=10')
    await p.setViewportSize({ width: 3840, height: 2160 })
    await p.waitForFunction(() => document.querySelector('#world').width === 3840)
    await p.evaluate(() => {
      const a = __SCUTARI_WALK__
      a.advance(0.5)
      a.render()
    })
    await shot(p, 'game')
    await p.keyboard.press('l')
    assert(
      await p.evaluate(() => {
        const a = __SCUTARI_WALK__
        a.render()
        return a.showLinearGhost
      }),
    )
    await shot(p, 'dissolve')
    await p.evaluate(() => {
      const a = __SCUTARI_WALK__
      a.setLinearGhost(false)
      a.goToArch(15)
      a.setXray(true)
    })
    await bench(p, 4)
    await shot(p, 'xray')
    await p.evaluate(() => {
      const a = __SCUTARI_WALK__
      a.setMode('home')
      a.render()
    })
    await shot(p, 'entrance')
    await p.close()
  }
  if (should('mount')) {
    const p = await page(480, 270)
    await load(p, 'backend=webgl2&tier=low&mode=play')
    const cycles = []
    for (let i = 0; i < 10; i++) {
      const result = await p.evaluate(async (i) => {
        const a = i ? await mountScutari() : __SCUTARI_WALK__
        const calls = a.telemetry.drawCalls
        return { i: i + 1, calls, ...(await a.unmount()) }
      }, i)
      console.log('cycle', JSON.stringify(result))
      cycles.push(result)
      assert(result.aborted && result.stopped && !result.ownedCanvases && result.calls > 1)
      assert.deepEqual(result.memory, { geometries: 0, textures: 0 })
    }
    log('cycles', cycles)
    await p.close()
  }
  if (should('engine')) {
    for (const name of ['WebGL2', 'WebGPU']) {
      const p = await page(800, 450)
      await load(p, 'backend=' + name.toLowerCase() + '&tier=med&mode=play&arch=15')
      const medium = await bench(p, 6)
      console.log(medium)
      assert(
        medium.backend.startsWith(name) &&
          medium.assets === 'Draco + AO' &&
          medium.drawCalls > 1 &&
          medium.triangles > 5000,
      )
      assert(medium.activeOpticsPasses >= 2 && medium.dust > 0)
      await p.screenshot({ path: path.join(evidence, name.toLowerCase() + '.png') })
      const zero = await p.evaluate(() => {
        const a = __SCUTARI_WALK__
        a.setOptics(0)
        return a.render()
      })
      assert(!zero.activeOpticsPasses && !zero.dust)
      await p.evaluate(() => {
        const a = __SCUTARI_WALK__
        a.setOptics(1)
        a.setTier('low')
      })
      const low = await bench(p, 5)
      assert(!low.activeOpticsPasses)
      log(name, { medium, zero, low })
      await p.close()
    }
  }
  if (should('lab')) {
    const p = await page(1280, 720)
    await p.goto(origin + '/labs/lie-factor/')
    await p.waitForFunction(() => window.__LIE_FACTOR_LAB__, null, { timeout: 23000 })
    const lab = () => p.evaluate(() => __LIE_FACTOR_LAB__.getState())
    const initial = await lab()
    assert(initial.ledgerStatus.ok && initial.linear.lf.toFixed(3) === '2.778')
    const screen = await p.evaluate(() => [
      document.body.scrollWidth,
      document.body.scrollHeight,
      ...Array.from(document.querySelectorAll('article')).map((e) =>
        Math.max(0, e.scrollHeight - e.clientHeight),
      ),
    ])
    console.log(screen)
    await p.screenshot({ path: path.join(evidence, 'lab.png') })
    assert(screen[0] <= 1280 && screen[1] <= 720)
    await p.click('#classic')
    await p.click('#june')
    assert.deepEqual((await lab()).values, [171.8, 247.6])
    await p.focus('#pitch')
    await p.keyboard.press('ArrowRight')
    await p.focus('#cut')
    await p.keyboard.press('End')
    const changed = await lab()
    assert.equal(changed.truncate, 0.65)
    assert.equal(changed.perspective.lf, null)
    await p.screenshot({ path: path.join(evidence, 'lab-month.png') })
    await p.click('#damage')
    await p.waitForFunction(() => __LIE_FACTOR_LAB__.getState().ledgerStatus.status === 'blocked')
    const bad = await lab()
    assert(!bad.ledgerStatus.ok && (await p.isVisible('#warning')))
    await p.click('#undo')
    await p.waitForFunction(() => __LIE_FACTOR_LAB__.getState().ledgerStatus.ok)
    const valid = await lab()
    assert(valid.tasks.every(Boolean))
    const pairs = await p.evaluate(() =>
      Array.from({ length: 24 }, (_, i) => __LIE_FACTOR_LAB__.setPair(i, (i + 1) % 24).pair[0]),
    )
    assert.equal(new Set(pairs).size, 24)
    log('lab', { screen, initial, changed, bad, valid, pairs })
    await p.close()
  }
  if (should('test')) {
    const p = await page(960, 540)
    await load(p, 'backend=webgl2&tier=low&fixed=1&mode=watch')
    const before = await p.evaluate(() => {
      const a = __SCUTARI_WALK__
      a.advance(5)
      a.checkCue()
      a.checkCue()
      return a.state
    })
    assert(before.mode === 'watch' && before.walk > 0)
    await p.keyboard.press('w')
    const after = await p.evaluate(() => __SCUTARI_WALK__.state)
    assert.equal(after.mode, 'play')
    for (const k of ['walk', 'x', 'yaw', 'pitch']) assert.equal(before[k], after[k])
    const stats = await state(p)
    assert(stats.takeovers === 1 && stats.blocked > 0)
    log('takeover', { before, after, stats })
    await p.evaluate(() => {
      const a = __SCUTARI_WALK__
      a.setMode('watch')
      a.advance(14)
      a.render()
    })
    await p.mouse.move(488, 267)
    await p.mouse.down()
    await p.mouse.move(522, 244)
    await p.mouse.up()
    assert.equal((await state(p)).takeovers, 2)
    await p.evaluate(() => {
      const a = __SCUTARI_WALK__
      a.goToArch(15)
      a.setStill(true)
    })
    await p.keyboard.press('ArrowRight')
    const still = await p.evaluate(() => {
      const a = __SCUTARI_WALK__
      a.advance(2)
      return a.state
    })
    assert(still.i === 15 && still.still && still.walk === 75)
    log('still', still)
    await p.evaluate(() => {
      const a = __SCUTARI_WALK__
      a.setMode('watch')
      a.advance(8)
      a.render()
    })
    await p.keyboard.press('Tab')
    const book = await p.evaluate(() => {
      const a = __SCUTARI_WALK__,
        start = a.state
      return { start, end: a.advance(9) }
    })
    assert(book.end.opened && book.end.walk === book.start.walk && book.start.t === book.end.t)
    await p.screenshot({ path: path.join(evidence, 'ledger.png') })
    const blocked = await p.evaluate(async () => {
      const a = __SCUTARI_WALK__,
        bad = await a.triggerTamper()
      a.book(false)
      a.goToArch(23)
      a.advance(40)
      return { bad, view: a.state, hidden: getComputedStyle(document.querySelector('#world')).visibility }
    })
    assert(
      !blocked.bad.ok &&
        blocked.view.opened &&
        blocked.hidden === 'hidden' &&
        blocked.view.walk === book.start.walk,
    )
    const restored = await p.evaluate(async () => {
      const a = __SCUTARI_WALK__,
        v = await a.restoreLedger()
      a.book(false)
      a.goToArch(18)
      a.render()
      return v
    })
    assert(restored.ok)
    log('ledgerProof', { book, blocked, restored })
    await p.keyboard.press('p')
    const frozen = await p.evaluate(() => {
      const a = __SCUTARI_WALK__
      const t = a.state.t
      return a.advance(200).t === t && a.state.halt
    })
    assert(frozen)
    await p.keyboard.press('p')
    const dims = []
    for (const [x, y] of [
      [390, 844],
      [1440, 700],
      [1280, 720],
    ]) {
      await p.setViewportSize({ width: x, height: y })
      await p.waitForFunction(
        ([x, y]) => {
          const c = document.querySelector('#world')
          return Math.abs(c.width - x * 0.72) < 2 && Math.abs(c.height - y * 0.72) < 2
        },
        [x, y],
      )
      const t = await p.evaluate(() => __SCUTARI_WALK__.render())
      assert.deepEqual(t.css, [x, y])
      assert(t.drawCalls > 1)
      dims.push(t)
      if (x === 390) await p.screenshot({ path: path.join(evidence, 'portrait.png') })
    }
    log('resize', dims)
    const pass = await p.evaluate(() => {
      const a = __SCUTARI_WALK__
      a.setTier('med')
      return [1, { volume: 0 }, { bloom: 0 }, { dust: 0 }, { vignette: 0 }].map((v) => {
        a.setOptics(v)
        const t = a.render()
        return [t.activeOpticsPasses, t.dust]
      })
    })
    assert.deepEqual(
      pass.map((x) => x[0]),
      [3, 2, 1, 1, 0],
    )
    assert(!pass[3][1])
    log('optics', pass)
    await p.evaluate(() => {
      const a = __SCUTARI_WALK__
      a.setTier('low')
      a.goToArch(10)
      a.render()
    })
    const pending = p.waitForEvent('download', { timeout: 300000 })
    await p.keyboard.press('Shift+P')
    const dl = await pending,
      stamp = fs.readFileSync(await dl.path())
    assert.equal(stamp.readUInt32BE(16), 3840)
    assert.equal(stamp.readUInt32BE(20), 2160)
    log('postcard', {
      name: dl.suggestedFilename(),
      bytes: stamp.length,
      hash: sha(stamp),
      pixels: [3840, 2160],
    })
    await p.close()
    const q = await page(568, 320)
    await load(q, 'asset=procedural&mode=play&arch=20&backend=webgl2&tier=low')
    const fallback = await state(q)
    assert(fallback.assets === 'procedural' && fallback.drawCalls > 1)
    log('procedural', fallback)
    await q.screenshot({ path: path.join(evidence, 'procedural.png') })
    await q.close()
  }
  if (should('integrity')) {
    const p = await page(1280, 720)
    const healthy = fs.readFileSync(path.join(base, 'labs/lie-factor/nightingale-1858.json'))
    const broken = Buffer.from(healthy)
    const offset = broken.indexOf('"Disease":2761') + '"Disease":2761'.length - 1
    assert.equal(broken[offset], 49)
    broken[offset] = 50
    await p.route('**/nightingale-1858.json', (r) =>
      r.fulfill({ contentType: 'application/json', body: broken }),
    )
    await p.goto(origin + '/labs/lie-factor/')
    await p.waitForFunction(() => window.__LIE_FACTOR_LAB__)
    const read = () => p.evaluate(() => __LIE_FACTOR_LAB__.getState().ledgerStatus)
    const first = await read()
    assert(!first.ok && first.hash === sha(broken) && (await p.isVisible('#warning')))
    await p.screenshot({ path: path.join(evidence, 'lab-blocked.png') })
    await p.click('#undo')
    await p.waitForFunction(() => __LIE_FACTOR_LAB__.getState().ledgerStatus.ok)
    const second = await read()
    assert.equal(second.hash, sha(healthy))
    log('integrity', { byteOffset: offset, first, second })
    await p.close()
  }
  assert.equal(errors.length, 0)
  report.pass = true
} finally {
  await browser.close()
  server.close()
  fs.writeFileSync(
    path.join(here, mode ? 'run-' + mode + '.json' : 'EVIDENCE.json'),
    JSON.stringify(report, null, 2),
  )
}
