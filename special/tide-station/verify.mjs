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
  station = origin + '/special/tide-station/'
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
  await p.waitForFunction(() => window.__TIDE_STATION__?.telemetry.drawCalls > 1)
  await p.waitForTimeout(480)
}
const state = (p) => p.evaluate(() => __TIDE_STATION__.telemetry)
const sha = (b) => createHash('sha256').update(b).digest('hex')
const evidence = path.join(here, 'evidence')
fs.mkdirSync(evidence, { recursive: true })
async function shot(p, name) {
  const t = await state(p)
  assert.deepEqual(t.buffer, [3840, 2160])
  assert.equal(t.assets, 'Draco + AO')
  assert.equal(t.tier, 'high')
  assert.equal(t.mirrorPasses, 1)
  if (name === 'xray') assert.ok(t.samples > 0 && t.fps > 0)
  let data = await p.screenshot({ path: path.join(evidence, name + '.png'), timeout: 160000 })
  assert.equal(data.readUInt32BE(16), 3840)
  assert.equal(data.readUInt32BE(20), 2160)
  log(name, { ...t, sha256: sha(data), bytes: data.length })
}
async function bench(p, frames = 12) {
  // Force completion before reading the CPU elapsed time. Driver stalls count toward the result.
  return p.evaluate((n) => __TIDE_STATION__.measure(n), frames)
}
try {
  if (should('test')) {
    const p = await page(1280, 720)
    await p.goto(origin + '/labs/recoil-risk/?manual=1')
    await p.waitForFunction(() => !!window.__RECOIL_LAB__?.assets)
    await p.mouse.click(1021, 52)
    await p.evaluate(() => __RECOIL_LAB__.advance(5.4))
    await p.waitForFunction(() => window.__RECOIL_LAB__.getState().tasks[0])
    for(const [x, offset] of [[302,-117],[1007,34]]) {
      await p.mouse.move(x*.4,419*.4)
      await p.mouse.down()
      await p.mouse.move((x+offset)*.4,419*.4)
      await p.mouse.up()
    }
    const lab = await p.evaluate(() => {
      let a = __RECOIL_LAB__
      a.fireFirstTarget()
      a.fireFirstTarget()
      a.bank()
      a.render()
      return {
        assets: a.assets,
        ...a.getState(),
        height: document.documentElement.scrollHeight,
        width: document.documentElement.scrollWidth,
      }
    })
    assert.ok(lab.banked === 600 && lab.tasks.every(Boolean) && lab.height <= 720 && lab.width <= 1280)
    log('lab', lab)
    await p.setViewportSize({ width: 800, height: 450 })
    await load(p, 'mode=play&backend=webgl2&tier=med')
    const tests = await p.evaluate(() => {
      const a = __TIDE_STATION__,
        out = {}
      out.initial = [a.armed, a.tool, a.stage, a.state.wait, a.telemetry.assets]
      a.advance(5.95)
      out.safe = !a.armed && !a.activeTargets
      a.advance(0.1)
      out.auto = a.armed
      a.spawnNow(0)
      a.fireAtNearest()
      a.spawnNow(0)
      a.fireAtNearest()
      a.bank()
      out.single = a.ledger
      a.setStage('multi-gate')
      a.arm()
      for (let i = 0; i < 10; i++) {
        a.spawnNow(0)
        a.fireAtNearest()
      }
      a.bank()
      out.saved = a.ledger
      out.boost = a.triggerOverdrive()
      out.duration = a.ledger.overdrive
      a.setTool(2)
      out.tool = a.tool
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }))
      a.advance(1.25)
      out.anchor = a.state.anchor
      a.deployBeacon()
      a.advance(0.85)
      out.beacon = a.beaconActive
      a.book()
      const time = a.state.t
      a.advance(1)
      out.paused = a.state.t === time
      a.book()
      a.setMode('watch')
      a.advance(4)
      out.demo = a.ledger
      const { yaw, pitch } = a.state
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }))
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }))
      out.take = [a.mode, yaw - a.state.yaw, pitch - a.state.pitch]
      a.setMode('explore')
      a.advance(1)
      out.explore = [a.activeTargets, a.armed]
      a.setMode('play')
      a.setOptics(0)
      out.off = a.render()
      a.setOptics({ drops: 0.4 })
      out.drops = a.render().activeOpticsPasses
      a.setOptics({ drops: 0, bloom: 0.42 })
      out.bloom = a.render().activeOpticsPasses
      a.setOptics({ bloom: 0, volume: 0.5 })
      out.volume = a.render().activeOpticsPasses
      a.setTier('low')
      out.low = a.render()
      return out
    })
    log('checks', tests)
    assert.deepEqual(tests.initial, [false, 1, 'single-gate', 6, 'Draco + AO'])
    assert.ok(
      tests.safe &&
        tests.auto &&
        tests.single.banked &&
        tests.saved.charge === 1 &&
        tests.boost &&
        tests.duration === 7.5 &&
        tests.anchor > 0 &&
        tests.beacon &&
        tests.paused &&
        tests.demo.hits,
    )
    assert.deepEqual(tests.take, ['play', 0, 0])
    assert.deepEqual(tests.explore, [0, false])
    assert.deepEqual(
      [
        tests.off.activeOpticsPasses,
        tests.low.activeOpticsPasses,
        tests.low.mirrorPasses,
        tests.drops,
        tests.bloom,
        tests.volume,
      ],
      [0, 0, 0, 1, 4, 2],
    )
    let sizes = []
    for (let [width, height] of [
      [390, 844],
      [1440, 700],
      [844, 390],
    ]) {
      await p.setViewportSize({ width, height })
      await p.waitForFunction(
        ([x, y]) => {
          const c = document.querySelector('#stage')
          return Math.abs(c.width - x * 0.72) < 2 && Math.abs(c.height - y * 0.72) < 2
        },
        [width, height],
      )
      const st = await p.evaluate(() => __TIDE_STATION__.render())
      if(width===390) await p.screenshot({path:path.join(evidence,'portrait.png')})
      sizes.push([st.css, st.buffer])
    }
    log('resize', sizes)
    await p.close()
  }
  if (should('mount')) {
    const p = await page(480, 270)
    await load(p, 'mode=play&backend=webgl2&tier=low')
    const list = []
    for (let i = 0; i < 10; i++) {
      let r = await p.evaluate(async (i) => {
        const a = i === 0 ? __TIDE_STATION__ : await mountTide()
        a.arm()
        a.spawnNow(0)
        a.fireAtNearest()
        a.advance(0.06)
        const before = a.telemetry,
          disposed = await a.unmount()
        return { iteration: i + 1, calls: before.drawCalls, ...disposed }
      }, i)
      console.log('unmount', JSON.stringify(r))
      list.push(r)
      assert.ok(
        r.calls > 1 &&
          !r.memory.geometries &&
          !r.memory.textures &&
          !r.ownedCanvases &&
          r.eventsAborted &&
          r.rafCancelled,
      )
    }
    log('remount', list)
    await p.close()
  }
  if (should('engine')) {
    for (let backend of ['webgl2', 'webgpu']) {
      const p = await page(800, 450)
      await load(p, 'backend=' + backend + '&mode=play&tier=med&stage=multi-gate')
      const t = await p.evaluate(() => {
        let a = __TIDE_STATION__
        a.arm()
        a.advance(2.35)
        a.spawnNow(1, 0, -6)
        a.spawnNow(2, 2, -6)
        return a.render()
      })
      assert.ok(
        t.backend.toLowerCase().startsWith(backend) &&
          t.drawCalls > 10 &&
          t.triangles > 10000 &&
          t.activeOpticsPasses === 5,
      )
      const png = await p.screenshot()
      fs.writeFileSync(path.join(evidence, backend + '.png'), png)
      log(backend + 'Med', await bench(p))
      await p.evaluate(() => {
        let a = __TIDE_STATION__
        a.setOptics(0)
        a.render()
      })
      assert.equal((await state(p)).activeOpticsPasses, 0)
      await p.evaluate(() => {
        let a = __TIDE_STATION__
        a.setTier('low')
        a.render()
      })
      log(backend + 'Low', await bench(p))
      await p.close()
    }
    const p = await page(640, 360)
    await load(p, 'asset=procedural&mode=watch&tier=low&backend=webgl2')
    const t = await p.evaluate(() => __TIDE_STATION__.advance(2))
    log('fallback', t)
    assert.equal(t.assets, 'procedural')
    await p.close()
  }
  if (should('shots')) {
    const scene = 'backend=webgl2&tier=high&fixed=1&seed=1503'
    const nativeSize = async (p) => {
      await p.setViewportSize({ width: 3840, height: 2160 })
      await p.waitForFunction(() => document.querySelector('#stage').width === 3840)
      await p.evaluate(async () => {
        await document.fonts.ready
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
        __TIDE_STATION__.render()
      })
    }
    const p = await page(1152, 648)
    await load(p, scene)
    await nativeSize(p)
    await shot(p, 'landing')
    await p.locator('[data-mode=play]').click()
    await p.evaluate(() => {
      const a = __TIDE_STATION__
      a.setStage('multi-gate')
      a.arm()
      a.tick(1.05)
      a.fireAtNearest()
      a.tick(.24)
      for (let i=0;i<3;i++) {
        a.spawnNow(0,1,-5.2)
        a.fireAtNearest()
        a.tick(.24)
        if(!i) a.bank()
      }
      a.spawnNow(0,1,-5.62)
      a.spawnNow(1,0,-6.53)
      a.spawnNow(2,0,-9.72)
      // Allow the upper leaf of the hydrological board to turn before capturing.
      a.advance(2)
      a.tick(.15)
    })
    await p.keyboard.down('ArrowDown')
    await p.evaluate(()=>__TIDE_STATION__.tick(7/120))
    await p.keyboard.up('ArrowDown')
    await p.evaluate(()=>__TIDE_STATION__.render())
    log('round',await p.evaluate(() => {
      const a=__TIDE_STATION__
      return { mode:a.mode, stage:a.stage, armed:a.armed, targets:a.activeTargets, seed:a.state.seed, ledger:a.ledger }
    }))
    await shot(p, 'game')
    await p.keyboard.press('x')
    await p.locator('#z').fill('0.36')
    await p.locator('#z').blur()
    await p.keyboard.press('g')
    await p.evaluate(() => __TIDE_STATION__.tick(1.53))
    await bench(p, 4)
    log('section', await p.evaluate(() => {
      const panel=document.querySelector('#xray')
      return {zeta:__TIDE_STATION__.state.zeta, panelWidth:panel.getBoundingClientRect().width,
        scrollHeight:panel.scrollHeight, clientHeight:panel.clientHeight}
    }))
    assert.ok(report.section.clientHeight >= report.section.scrollHeight)
    assert.equal(report.section.zeta, 0.36)
    assert.ok(await p.evaluate(()=>__TIDE_STATION__.beaconActive))
    await shot(p, 'xray')
    await p.close()
    const d = await page(1152,648)
    await load(d, scene+'&mode=play')
    await d.keyboard.press('h')
    await d.keyboard.down('a')
    await d.evaluate(()=>__TIDE_STATION__.tick(.22))
    await d.keyboard.up('a')
    await d.evaluate(()=>{
      const a=__TIDE_STATION__
      a.spawnNow(0,1,-2.87)
      a.tick(.35)
      a.focus()
    })
    await d.keyboard.press('Space')
    await d.evaluate(()=>__TIDE_STATION__.tick(.14))
    await nativeSize(d)
    const hit = await d.evaluate(()=>__TIDE_STATION__.ledger)
    assert.equal(hit.pending,200)
    log('hit',hit)
    await shot(d,'dissolve')
    await d.close()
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
