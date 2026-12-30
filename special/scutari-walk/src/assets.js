import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
export const asset = (p) => new URL('../assets/' + p, import.meta.url).href
const json = async (p) => {
  let r = await fetch(asset(p))
  if (!r.ok) throw Error(p)
  return r.json()
}
async function assemble() {
  const { profiles, parts } = await json('patterns.json'),
    root = new T.Group()
  for (const [name, items] of Object.entries(parts)) {
    const pos = [],
      uv = [],
      idx = [],
      m = new T.Matrix3(),
      v = new T.Vector3()
    for (const [k, p, r] of items) {
      const [vertices, faces] = profiles[k],
        base = pos.length / 3
      m.set(...r)
      for (const v0 of vertices) {
        v.fromArray(v0).applyMatrix3(m)
        pos.push(v.x + p[0], v.y + p[1], v.z + p[2])
        uv.push((v.x + v.z) * 1.2, v.y + v.z * 0.36)
      }
      for (const f of faces)
        for (let i = 2; i < f.length; i++) idx.push(base + f[0], base + f[i - 1], base + f[i])
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    let ob = new T.Mesh(geo)
    ob.name = name
    root.add(ob)
  }
  return root
}
async function physical() {
  const draco = new DRACOLoader()
    .setDecoderPath(new URL(window.vendorRoot + 'examples/jsm/libs/draco/gltf/', document.baseURI).href)
    .setWorkerLimit(2)
  try {
    const [gltf, index, buffer] = await Promise.all([
      new GLTFLoader().setDRACOLoader(draco).loadAsync(asset('vault.glb')),
      json('ao-index.json'),
      fetch(asset('vertex-ao.bin')).then((r) => r.arrayBuffer()),
    ])
    const ao = new Uint8Array(buffer)
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return
      let [base, n] = index[o.name],
        geo = o.geometry
      if (n !== geo.attributes.position.count || base + n > ao.length) throw Error('AO index ' + o.name)
      const c = new Uint8Array(n * 3)
      for (let i = 0; i < n; i++) c.fill(ao[base + i], 3 * i, 3 * i + 3)
      geo.setAttribute('color', new T.Uint8BufferAttribute(c, 3, true))
    })
    return gltf.scene
  } finally {
    draco.dispose()
  }
}
async function pbr(name) {
  let loader = new T.TextureLoader()
  let [map, normalMap, roughnessMap, metalnessMap, weather] = await Promise.all(
    ['albedo', 'normal', 'roughness', 'metallic', 'patina-weather'].map((p) =>
      loader.loadAsync(asset('pbr/' + name + '-' + p + '.webp')),
    ),
  )
  for (const t of [map, normalMap, roughnessMap, metalnessMap]) {
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.flipY = false
    t.anisotropy = 4
  }
  // Reapply the damp mask to the green roughness channel in linear space.
  const c = document.createElement('canvas')
  c.width = c.height = 1024
  const ctx = c.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(weather.image, 0, 0)
  const mask = ctx.getImageData(0, 0, 1024, 1024).data
  ctx.drawImage(roughnessMap.image, 0, 0)
  const pixels = ctx.getImageData(0, 0, 1024, 1024)
  for (let i = 1; i < mask.length; i += 4) pixels.data[i] = Math.max(34, pixels.data[i] - 0.09 * mask[i])
  ctx.putImageData(pixels, 0, 0)
  roughnessMap.image = c
  weather.dispose()
  map.colorSpace = T.SRGBColorSpace
  return { map, normalMap, roughnessMap, metalnessMap }
}
export async function loadParts(procedural, progress) {
  const sets = {},
    parts = {},
    mats = {}
  const textures = Promise.all(
    ['brick', 'stone', 'iron', 'brass', 'glass'].map(async (name) => {
      sets[name] = await pbr(name)
    }),
  )
  let root
  try {
    root = procedural ? await assemble() : await physical()
  } catch (e) {
    if (procedural) throw e
    console.warn('切换至工艺图组装', e.message)
    root = await assemble()
    procedural = true
  }
  progress(56)
  await textures
  root.traverse((o) => {
    if (!o.isMesh) return
    const [part, name] = o.name.split('__')
    const kind = ['brick', 'pale', 'fired', 'ember'].includes(name)
      ? 'brick'
      : ['ashlar', 'slate', 'stone', 'mortar', 'marble', 'ledger'].includes(name)
        ? 'stone'
        : ['gold', 'brass'].includes(name)
          ? 'brass'
          : name === 'glass'
            ? 'glass'
            : 'iron'
    const color =
      {
        pale: 0xffe2c5,
        ember: 0xcf9386,
        fired: 0xaa806a,
        slate: 0xb8c2c3,
        marble: 0xb7b8b2,
        ledger: 0x737072,
        black: 0x211914,
        ashlar: 0xffd5ab,
        mortar: 0xb5a190,
      }[name] || 0xffffff
    const p = o.geometry.attributes.position
    if (!o.geometry.attributes.color)
      o.geometry.setAttribute('color', new T.BufferAttribute(new Float32Array(p.count * 3).fill(0.85), 3))
    if (part === 'bay') {
      const links = new Float32Array(p.count * 2),
        a = o.geometry.attributes.color
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i)
        links[2 * i] = (z + 2.43 + (3.55 - x) * 0.39) / 5 + 0.5
        links[2 * i + 1] = (y + (3.55 - x) * 0.81) / 11
        const damp = kind === 'brick' ? Math.min(1, 0.27 + 0.29 * y) : 1
        let v = Math.min(1, a.getX(i) * damp * (y < 0.15 && Math.abs(x) > 2.3 ? 0.43 : 1))
        a.setXYZ(i, v, v, v)
      }
      o.geometry.setAttribute('uv1', new T.BufferAttribute(links, 2))
    }
    const light = { flame: [5.5, 2.34, 0.57], sky: [3.35, 3.85, 4.23], frost: [0.225, 0.31, 0.39] }[name]
    if (!mats[name])
      mats[name] = light
        ? new T.MeshBasicMaterial({ color: new T.Color(...light) })
        : new T.MeshStandardMaterial({
            ...sets[kind],
            color,
            roughness: kind === 'stone' ? 0.68 : 0.96,
            metalness: 1,
            vertexColors: true,
            normalScale: new T.Vector2(0.72, 0.72),
          })
    const mesh = new T.Mesh(o.geometry, mats[name])
    mesh.name = name
    o.material.dispose()
    ;(parts[part] ??= new T.Group()).add(mesh)
  })
  return {
    parts,
    sets,
    mats,
    source: procedural ? 'procedural' : 'Draco + AO',
    create: (name, parent, x = 0, y = 0, z = 0) => {
      let g = parts[name].clone()
      g.name = name
      g.position.set(x, y, z)
      parent.add(g)
      return g
    },
  }
}
export function environment(renderer, lib) {
  const w = 256,
    h = 128,
    pixels = new Float32Array(w * h * 4)
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const a = i / w,
        b = j / h,
        top = 0.025 + 0.26 * b * b,
        blue = 3 * Math.exp(-((b - 0.67) ** 2) * 75) * (0.5 + 0.5 * Math.cos(a * Math.PI * 8)) ** 4
      const gold =
        5 * Math.exp(-((b - 0.56) ** 2) * 255) * (0.5 + 0.5 * Math.cos((a - 0.08) * Math.PI * 10)) ** 16
      pixels.set(
        [top + gold + blue * 0.69, top * 0.92 + gold * 0.62 + blue * 0.81, top + gold * 0.29 + blue, 1],
        (i + j * w) * 4,
      )
    }
  const sky = new T.DataTexture(pixels, w, h, T.RGBAFormat, T.FloatType)
  sky.mapping = T.EquirectangularReflectionMapping
  sky.needsUpdate = true
  const gen = new lib.PMREMGenerator(renderer),
    target = gen.fromEquirectangular(sky)
  gen.dispose()
  sky.dispose()
  return target
}
