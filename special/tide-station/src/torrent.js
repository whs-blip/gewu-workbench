import * as T from 'three'
import { randomSource } from '../../../labs/recoil-risk/sim.js'

// Lightweight, visually lush hydraulic-jump torrent with shared procedural textures,
// 1 Points cloud per bay (3 DrawCalls instead of 396 Sprite DrawCalls), and 30 Hz wave updates.
export function torrent(scene, gpu) {
  const seed = randomSource(9301)
  const noise = new Float32Array(256 * 256)
  for (let i = 0; i < noise.length; i++) noise[i] = seed()
  function fb(x, y) {
    const i = Math.floor(x),
      j = Math.floor(y),
      a = x - i,
      b = y - j
    const v = (u, w) => noise[(u & 255) + ((w & 255) << 8)]
    return ((1 - a) * v(i, j) + a * v(i + 1, j)) * (1 - b) + ((1 - a) * v(i, j + 1) + a * v(i + 1, j + 1)) * b
  }

  // Shared foam & turbulent surface emissive maps (computed once instead of 3x synchronously)
  const pad = document.createElement('canvas')
  pad.width = pad.height = 128
  const ctx = pad.getContext('2d')
  const pixels = ctx.createImageData(128, 128)
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 128; x++) {
      const n = fb(x / 15, y / 15) + 0.65 * fb(x / 8, y / 8) + 0.35 * fb(x / 3, y / 3)
      const i = 4 * (x + 128 * y)
      const f = Math.max(0, Math.min(1, 1 - ((x - 64) ** 2 + (y - 64) ** 2) / 4096))
      const c = 165 + 65 * (n - 1)
      pixels.data.set([c * 0.85, c * 0.96, c, 255 * f * f * Math.max(0, (n - 0.85) * 1.6)], i)
    }
  ctx.putImageData(pixels, 0, 0)
  const foamTex = new T.CanvasTexture(pad)

  const plank = document.createElement('canvas')
  plank.width = plank.height = 384
  const brush = plank.getContext('2d')
  const rgb = brush.createImageData(384, 384)
  for (let y = 0; y < 384; y++)
    for (let x = 0; x < 384; x++) {
      const z = fb(x / 6, y / 6),
        X = x + 5 * z,
        Y = y + 5 * z
      const f = fb(X / 20, Y / 22) + 0.7 * fb(X / 6, Y / 9) + 0.55 * fb(X / 3, Y / 3) + 0.3 * seed()
      const v = Math.max(0, Math.min(1, (f - 1.55) * 3.1)) ** 2
      rgb.data.set([185 * v, 236 * v, 244 * v, 255], 4 * (x + 384 * y))
    }
  brush.putImageData(rgb, 0, 0)
  const film = new T.CanvasTexture(plank)
  film.wrapS = film.wrapT = T.RepeatWrapping
  film.repeat.set(3, 3.6)

  const sets = []
  const groups = []

  for (let k = -1; k <= 1; k++) {
    const group = new T.Group()
    group.position.set(k * 6.1, -0.307, -13.4)
    scene.add(group)
    groups.push(group)

    // 32 x 24 mesh = 825 verts (31x fewer CPU verts than 172x151)
    const geo = new T.PlaneGeometry(1, 1, 32, 24)
    const uv = geo.attributes.uv,
      p = geo.attributes.position
    const col = new T.BufferAttribute(new Float32Array(p.count * 3), 3)
    geo.setAttribute('color', col)
    const water = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.5,
        vertexColors: true,
        side: T.DoubleSide,
        metalness: 0.22,
        emissive: 0x80cacc,
        emissiveIntensity: 1.12,
        emissiveMap: film,
      }),
    )
    water.frustumCulled = false
    group.add(water)

    // 420 foam streaks per bay (15x lighter than 6240)
    const count = 420
    const streakArr = new Float32Array(count * 6)
    const rainGeom = new T.BufferGeometry()
    rainGeom.setAttribute('position', new T.BufferAttribute(streakArr, 3))
    const jets = Array.from({ length: count }, () => [seed() * 2 - 1, seed(), seed(), seed(), seed(), seed(), seed()])
    const spray = new T.LineSegments(
      rainGeom,
      new T.LineBasicMaterial({
        color: 0xbceefe,
        transparent: true,
        opacity: 0.56,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    )
    spray.frustumCulled = false
    group.add(spray)

    // Single Points cloud (1 DrawCall instead of 132 Sprites!)
    const cloudCount = 72
    const cloudPos = new Float32Array(cloudCount * 3)
    const cloudSeeds = Array.from({ length: cloudCount }, () => [seed() * 2 - 1, seed(), seed(), seed()])
    const cloudGeo = new T.BufferGeometry()
    cloudGeo.setAttribute('position', new T.BufferAttribute(cloudPos, 3))
    const cloudMat = new T.PointsMaterial({
      map: foamTex,
      color: 0xbef4ff,
      size: 0.92,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: T.AdditiveBlending,
    })
    const clouds = new T.Points(cloudGeo, cloudMat)
    clouds.frustumCulled = false
    group.add(clouds)

    let lastStepT = -99

    sets.push((s, t) => {
      group.visible = !!(s.armed && (!k || s.multi) && s.open > 0.02)
      if (!group.visible) return
      film.offset.y = -t * 1.02
      film.offset.x = 0.038 * Math.sin(3.1 * t)
      const surge = Math.min(1, s.open * 3.1) * (0.15 + 0.85 * Math.exp(-Math.pow((s.open - 0.51) / 0.265, 2)))

      // Throttle CPU wave & particle deformation cleanly to ~30 Hz
      if (Math.abs(t - lastStepT) < 0.031) return
      lastStepT = t

      for (let i = 0; i < cloudCount; i++) {
        const [x, b, c, d] = cloudSeeds[i]
        const r = (b + t * (0.54 + c * 0.55)) % 1
        const X = x * 2.36
        const z = 2.36 + 0.46 * Math.sin(2.28 * X + 0.9 * t) + 1.5 * d + 0.83 * r
        const y = surge * (0.45 + 0.75 * c * (1 - r) - 0.55 * d)
        cloudPos[i * 3] = X + 0.2 * r * (d - 0.5)
        cloudPos[i * 3 + 1] = y
        cloudPos[i * 3 + 2] = z
      }
      cloudGeo.attributes.position.needsUpdate = true
      cloudMat.opacity = 0.34 * surge

      for (let i = 0; i < p.count; i++) {
        const u = uv.getX(i) - 0.5,
          v = uv.getY(i),
          x = u * (4.52 + v * v * 2.1),
          z = v * 6.45
        const a = z - t * 3.1
        const h = fb(x * 1.33, 2.2 * a) + 0.42 * fb(4 * x, a * 5.3)
        const edge = Math.max(0, Math.min(1, (0.5 - Math.abs(u)) * 12, (1 - v) * 4))
        const crest = 2.43 + 0.49 * Math.sin(2.28 * x + 0.9 * t) + 0.18 * Math.sin(x * 6.5)
        const fall = Math.exp(-((z - crest) ** 2) * 1.47)
        const level = 0.47 * Math.max(0, 1 - z / 2.54) + fall * (0.32 + 0.38 * h) + Math.max(0, 1 - (z - 2) / 4) * 0.16 * h
        p.setXYZ(
          i,
          x,
          surge * edge * (level - 0.04 + 0.05 * Math.sin(5.1 * x + z * 3.1 - 4.4 * t)) * Math.min(1, 8 * v) - 0.039,
          z + fall * 0.16 * h,
        )
        const f = Math.min(1, Math.max(0, (h * 0.72 - 0.32 + fall * 0.34 - v * 0.3) * 1.65))
        const l = f * f
        col.setXYZ(i, (0.008 + l * 0.58) * edge, (0.075 + l * 0.66) * edge, (0.09 + l * 0.72) * edge)
      }
      col.needsUpdate = true
      p.needsUpdate = true
      geo.computeVertexNormals()

      for (let i = 0; i < count; i++) {
        const [a, b, c, d, e, f, g] = jets[i],
          r = (b + t * (0.82 + e)) % 1
        const x = 2.18 * a + 0.28 * (c - 0.5) * r,
          z = 1.96 + 0.42 * Math.sin(2.48 * x + 0.9 * t) + d * 0.73 + 2 * r * f
        const y = surge * (0.55 + g * 0.34 + 4 * (r - r * r) * (c * c * 1.15 + 0.024) - r * 0.85)
        const base = i * 6
        streakArr[base] = x
        streakArr[base + 1] = y
        streakArr[base + 2] = z
        streakArr[base + 3] = x + 0.01 * (c - 0.5)
        streakArr[base + 4] = y + (0.5 - r) * (0.016 + g * g * 0.08)
        streakArr[base + 5] = z + 0.01 + 0.02 * f
      }
      rainGeom.attributes.position.needsUpdate = true
      spray.material.opacity = surge * 0.85
    })
  }

  const update = (s) => sets.forEach((f) => f(s, s.t))
  update.groups = groups
  return update
}
