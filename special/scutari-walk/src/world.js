import * as T from 'three'
import { loadParts, environment } from './assets.js'
import { lens } from './lens.js'
import { plate, entrance, etch, ink, paper } from './print.js'
import { rate, radius, clamp } from '../../../labs/lie-factor/math.js'
const V = T.Vector3
function lightTexture(blinds, shaft = false) {
  const w = 512,
    h = 1024,
    b = new Uint8Array(w * h * 4)
  const ease = (x, s) => clamp(x / s + 0.5, 0, 1)
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      let z = (i / w - 0.5) * 5,
        y = (j / h) * 11
      const edge = Math.min(1.13 - Math.abs(z), y - 1.08, 3.39 - y)
      let bars = Math.min(
        Math.abs(z - Math.round(z / 0.28) * 0.28) - 0.021,
        Math.abs(y - 1.125 - Math.round((y - 1.125) / 0.38) * 0.38) - 0.023,
      )
      if (blinds) bars = Math.min(bars, Math.abs(y - 1.2 - Math.round((y - 1.2) / 0.241) * 0.241) - 0.066)
      const light = ease(edge, 0.1) * (0.13 + 0.87 * ease(bars, 0.038)),
        q = 4 * (i + w * j)
      const f = shaft ? light : light * (blinds ? 0.62 : 0.91) + 0.09 * Math.exp(-Math.max(-edge, 0) * 2)
      b[q] = Math.min(255, 255 * f)
      b[q + 1] = Math.min(255, 247 * f)
      b[q + 2] = Math.min(255, 220 * f)
      b[q + 3] = 255
    }
  let tex = new T.DataTexture(b, w, h)
  tex.wrapS = T.RepeatWrapping
  tex.minFilter = T.LinearMipMapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.generateMipmaps = true
  tex.channel = shaft ? 0 : 1
  tex.needsUpdate = true
  return tex
}
export async function makeWorld(canvas, params, progress, rows) {
  let gpu = false,
    lib = T,
    N,
    renderer
  if (params.get('backend') !== 'webgl2' && navigator.gpu) {
    try {
      if (await navigator.gpu.requestAdapter()) {
        lib = await import('three/webgpu')
        N = await import('three/tsl')
        renderer = new lib.WebGPURenderer({ canvas, antialias: false })
        await renderer.init()
        gpu = !!renderer.backend.isWebGPUBackend
        if (!gpu) {
          renderer.dispose()
          throw Error('WebGPU unavailable')
        }
      }
    } catch (e) {
      console.warn(e.message)
    }
  }
  if (!gpu) {
    lib = T
    N = null
    renderer = new T.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true })
  }
  renderer.info.autoReset = false
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  const adapter = gpu ? renderer.backend.device.adapterInfo : null,
    gl = gpu ? null : renderer.getContext(),
    ext = gl?.getExtension('WEBGL_debug_renderer_info')
  const device = gpu
    ? [adapter?.vendor, adapter?.architecture, adapter?.description].join(' ')
    : gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL || gl.RENDERER)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(58, 16 / 9, 0.04, 150)
  camera.position.set(0, 1.65, 1.52)
  camera.rotation.order = 'YXZ'
  scene.add(camera)
  camera.coordinateSystem = renderer.coordinateSystem
  camera.updateProjectionMatrix()
  scene.background = new T.Color(0x757d80)
  scene.fog = new T.FogExp2(0x8f999d, 0.036)
  progress(16)
  const kit = await loadParts(params.get('asset') === 'procedural', progress)
  const { create, mats } = kit
  const env = environment(renderer, lib)
  scene.environment = env.texture
  scene.environmentIntensity = 0.36
  const beam = lightTexture(false, true),
    proj = [lightTexture(true), lightTexture(false)],
    fx = lens(renderer, lib, N, scene, camera, beam)
  const sky = new T.HemisphereLight(0xe3ecff, 0xcc9e76, 0.58)
  scene.add(sky)
  const daylight = new T.DirectionalLight(0xffefce, 1.42)
  daylight.position.set(6, 7, 3)
  scene.add(daylight)
  const fill = new T.DirectionalLight(0xb9cce2, 0.49)
  fill.position.set(-3, 2, 2)
  scene.add(fill)
  const lamps = []
  for (let j = 0; j < 4; j++) {
    let a = new T.PointLight(0xffa858, 8, 4.8)
    scene.add(a)
    lamps.push(a)
  }
  const glass = [0x21549a, 0xbe4836, 0xa59c8d].map((color, i) => {
    let g = mats.glass.clone()
    g.transparent = true
    g.opacity = 0.89
    g.depthWrite = false
    g.side = T.DoubleSide
    g.color.setHex(color)
    g.emissive.setHex(color)
    g.emissiveIntensity = 0.58
    g.roughness = 0.66
    return facet(g, kit.parts.optical.children[0].geometry, i)
  })
  const ghost = new T.MeshBasicMaterial({
    color: 0xe38559,
    transparent: true,
    opacity: 0.39,
    depthWrite: false,
    side: T.DoubleSide,
  })
  const ghostEdge = new T.MeshBasicMaterial({ color: 0xffc190, side: T.DoubleSide })
  const covers = [{}, {}]
  const bays = rows.map((row, i) => {
    const g = new T.Group()
    g.position.z = -i * 5
    scene.add(g)
    const bay = create('bay', g),
      n = +(i >= 12)
    for (let item of bay.children) {
      let m = item.material
      if (!m.isMeshStandardMaterial) continue
      if (!covers[n][item.name]) {
        const b = m.clone()
        b.lightMap = proj[n]
        b.lightMapIntensity = 11.5
        b.roughness *= n ? 0.97 : 0.79
        covers[n][item.name] = b
      }
      item.material = covers[n][item.name]
    }
    if (!n) create('shade', g)
    const board = create('frame', g, 1.65, 2.14, -4.04)
    const name = plate(board, rows, i, i > 5)
    const dial = create('dial', g, -1.49, 1.677, -4)
    const d = new T.Group()
    dial.add(d)
    const echoes = new T.Group()
    dial.add(echoes)
    for (let j = 0; j < 3; j++) {
      const v = rate(row, j),
        angle = ([-8, 25, -41][j] * Math.PI) / 180
      if (!v) continue
      for (const linear of [false, true]) {
        let r = radius(v, linear),
          o = new T.Group()
        o.position.z = linear ? 0.119 : 0.064
        o.rotation.z = angle
        o.scale.set(r, r, 1)
        ;(linear ? echoes : d).add(o)
        create('optical', o).children[0].material = linear ? ghost : glass[j]
        let rim = create('lip', o)
        if (linear) rim.children[0].material = ghostEdge
      }
    }
    if (i === 12) {
      const sill = create('sill', g)
      const p = etch(sill, 4.81, 0.48, 0, 0.038, 0, 2048, 206, (c, w, h) => {
        paper(c, w, h, '#865527', '#d3ac6f')
        ink(
          c,
          'PLATE   I     ·     1855.03       │       1855.04     ·     PLATE   II',
          w / 2,
          101,
          61,
          '#251a12',
          'center',
          'Georgia,serif',
        )
      })
      p.rotation.x = -Math.PI / 2
    }
    return { g, bay, board, name, dial, echoes, hd: i <= 5 }
  })
  const e = create('entry', scene, 1.79, 0.98, -3.19)
  e.rotation.y = -0.26
  entrance(e)
  create('end', scene, 0, 0, -120.05)
  // A narrow canopy over the volume boundary.
  const sun = new T.PointLight(0xfff5dd, 77, 8)
  sun.position.set(1.42, 4.37, -62.5)
  scene.add(sun)
  progress(82)
  const arr = new Float32Array(1700 * 3)
  let seed = 1855
  for (let i = 0; i < arr.length; i += 3) {
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    arr[i] = random() * 6 - 3
    arr[i + 1] = random() * 4.7
    arr[i + 2] = -random() * 19
  }
  const particles = new T.BufferGeometry()
  particles.setAttribute('position', new T.BufferAttribute(arr, 3))
  if (gpu)
    particles.setAttribute('uv', new T.BufferAttribute(new Float32Array((arr.length / 3) * 2).fill(0.5), 2))
  const grain = document.createElement('canvas')
  grain.width = grain.height = 32
  const ctx = grain.getContext('2d'),
    soft = ctx.createRadialGradient(16, 16, 0, 16, 16, 16)
  soft.addColorStop(0, '#fff')
  soft.addColorStop(0.36, '#ffffffbc')
  soft.addColorStop(1, '#ffffff00')
  ctx.fillStyle = soft
  ctx.fillRect(0, 0, 32, 32)
  const dust = new T.Points(
    particles,
    new T.PointsMaterial({
      map: new T.CanvasTexture(grain),
      transparent: true,
      opacity: 0.47,
      color: 0xffe4ab,
      size: 0.008,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  scene.add(dust)
  let tier
  function resize(w, h, ratio, t) {
    tier = t
    camera.aspect = w / h
    camera.fov = camera.aspect < 1 ? 76 : 58
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(ratio)
    renderer.setSize(w, h, false)
    fx.resize(canvas.width, canvas.height, t)
  }
  function render(s) {
    const { walk, t } = s,
      view = s.menu,
      st = s.still,
      i = view ? 8 : s.i
    // Keep both instruments in frame when a portrait kiosk rotates.
    const fov =
      camera.aspect < 1
        ? Math.max(82, Math.min(132, (360 / Math.PI) * Math.atan(0.86 / camera.aspect)))
        : view
          ? 68
          : s.xray
            ? 69
            : s.ghost
              ? 76
              : 58
    if (camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    camera.position.set(view ? -0.09 : s.x, 1.65 + (!st && !view ? s.bob : 0), view ? -39.98 : -walk)
    camera.rotation.set(
      view ? 0.107 : s.pitch + (s.ghost && !s.xray ? 0.258 : 0),
      view ? (camera.aspect < 1 ? 0.043 : 0.225) : s.yaw - (s.xray && camera.aspect > 1 ? 0.193 : 0),
      0,
    )
    camera.updateMatrixWorld()
    const d = rate(rows[i]),
      dateWeight = Math.sqrt(d / 1022.8)
    scene.fog.density = (i < 12 ? 0.037 : 0.024) + 0.013 * dateWeight
    scene.fog.color.setHex(i < 12 ? 0x707b87 : 0xb3aca5)
    sky.intensity = i < 12 ? 0.54 : 0.84
    e.visible = !view && walk < 2.9
    const level = tier === 'low' ? 4 : tier === 'med' ? 7 : 12
    bays.forEach((o, j) => {
      const offset = j - i
      o.g.visible =
        Math.abs(offset) <= level &&
        (Math.cos(s.yaw) > 0.55 ? offset >= -2 : Math.cos(s.yaw) < -0.55 ? offset <= 2 : true)
      o.echoes.visible = s.ghost && !view
      if (!o.hd && Math.abs(offset) < 2) {
        o.name.removeFromParent()
        o.name.material.map.dispose()
        o.name.material.dispose()
        o.name.geometry.dispose()
        o.name = plate(o.board, rows, j)
        o.hd = true
      }
    })
    lamps.forEach((l, j) => {
      const k = Math.min(23, i + Math.floor(j / 2))
      l.position.set(j % 2 === 0 ? -2.77 : 2.77, 2.49, -3.54 - 5 * k)
      l.intensity = (i < 12 ? 6.7 : 4.5) * (st ? 1 : 1 + 0.023 * Math.sin(3 * t + j))
    })
    const use = fx.options.dust > 0 && tier !== 'low'
    dust.visible = use
    if (use) {
      dust.material.opacity = fx.options.dust * 0.66
      dust.position.set(0.08 * Math.sin(t), 0.12 * Math.sin(0.65 * t), -i * 5)
      particles.setDrawRange(0, Math.round(480 + 1060 * dateWeight))
    }
    const result = fx.draw()
    return {
      ...result,
      dust: use ? particles.drawRange.count : 0,
      backend: gpu ? 'WebGPU / TSL' : 'WebGL2 / GLSL',
      device,
      assets: kit.source,
    }
  }
  async function flush() {
    if (gpu) await renderer.backend.device.queue.onSubmittedWorkDone()
    else gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
  }
  async function dispose() {
    await flush()
    const all = new Set([
      beam,
      ...proj,
      ...Object.values(mats),
      ...Object.values(kit.sets).flatMap((v) => Object.values(v)),
      ...glass,
      ghost,
      ghostEdge,
    ])
    function collect(o) {
      if (o.geometry) all.add(o.geometry)
      if (o.material) all.add(o.material)
    }
    scene.traverse(collect)
    Object.values(kit.parts).forEach((o) => o.traverse(collect))
    for (const m of all) if (m.isMaterial) for (const v of Object.values(m)) if (v?.isTexture) all.add(v)
    fx.dispose()
    all.forEach((v) => v.dispose())
    env.dispose()
    scene.clear()
    renderer.dispose()
    const { geometries, textures } = renderer.info.memory
    return { geometries, textures }
  }
  return { renderer, render, resize, dispose, flush, options: fx.options }
}

// The crystal's areas come entirely from the sector silhouette. The highlights are inside it.
function facet(material, geo, index) {
  const width = 512,
    height = 1024
  const tex = document.createElement('canvas')
  tex.width = width
  tex.height = height
  const c = tex.getContext('2d')
  const tones = [
    ['#092755', '#123979', '#236ba6', '#afd7f0'],
    ['#701e19', '#933730', '#cf6240', '#ffd8bd'],
    ['#585249', '#8c816e', '#c4b69a', '#faeccc'],
  ][index]
  const lin = c.createLinearGradient(56, 980, 438, 55)
  ;[0, 0.08, 0.13, 0.31, 0.48, 0.5, 0.55, 0.72, 0.88, 0.965, 1].forEach((s, i) =>
    lin.addColorStop(s, tones[[0, 1, 2, 0, 1, 2, 1, 0, 1, 2, 3][i]]),
  )
  c.fillStyle = lin
  c.fillRect(0, 0, width, height)
  c.translate(256, 1024)
  c.scale(1.85, 1)
  for (let i = 0; i < 82; i++) {
    c.beginPath()
    c.arc(0, 0, 1024 - i * 12.5, -2, -1.1)
    c.strokeStyle = i % 8 ? '#fff4e825' : '#fbdf9990'
    c.lineWidth = i % 8 ? 0.65 : 2.4
    c.stroke()
  }
  for (let i = -12; i <= 12; i++) {
    c.save()
    c.rotate((i * Math.PI) / 144)
    c.fillStyle = i % 3 ? '#efefed48' : '#ffddbbab'
    c.fillRect(-0.72, -1020, i % 3 ? 1.08 : 1.88, i % 3 ? 32 : 69)
    c.fillStyle = i % 4 ? '#dff3ff11' : '#fff4c249'
    c.fillRect(-0.47, -1020, 1, 1018)
    c.restore()
  }
  for (let a of [-1, 1]) {
    c.save()
    c.rotate((a * Math.PI) / 12)
    c.fillStyle = '#ffe4aab0'
    c.fillRect(-1.7, -1024, 3.4, 1024)
    c.restore()
  }
  const map = new T.CanvasTexture(tex)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const p = geo.attributes.position,
    uv = geo.attributes.uv
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) * 1.85, p.getY(i))
  material.color.setHex(0xffffff)
  material.map = map
  material.emissiveMap = map
  material.emissive.setHex(0xffffff)
  material.emissiveIntensity = 0.83
  material.opacity = 0.82
  material.roughness = 0.58
  return material
}
