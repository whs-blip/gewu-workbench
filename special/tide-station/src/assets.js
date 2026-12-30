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
      new GLTFLoader().setDRACOLoader(draco).loadAsync(asset('guanlan.glb')),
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
    ['stone', 'steel', 'bronze', 'timber'].map(async (name) => {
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
    const kind =
      {
        brass: 'bronze',
        tidegold: 'bronze',
        edgegold: 'bronze',
        sealbed: 'bronze',
        bronze: 'bronze',
        timber: 'timber',
        stone: 'stone',
        darkstone: 'stone',
        porcelain: 'stone',
      }[name] || 'steel'
    let metal = kind == 'bronze' || kind == 'steel',
      color =
        { darkstone: 0x969d9c, iron: 0x878f9c, red: 0xff5326, bronze: 0xc4b9a1, porcelain: 0xffffff }[name] ||
        0xffffff
    if (!mats[name]) {
      const light = { aqua: 0x2dd9c1, ruby: 0xc61a0b, flame: 0xffae51 }[name]
      mats[name] = light
        ? new T.MeshStandardMaterial({
            emissive: light,
            emissiveIntensity: name === 'flame' ? 3.12 : name === 'aqua' ? 1.07 : .68,
            roughness: 0.2,
            color: light,
          })
        : name == 'glass'
          ? new T.MeshStandardMaterial({
              color: 0x70fee2,
              transparent: true,
              opacity: 0.22,
              roughness: 0.13,
              metalness: 0.46,
              depthWrite: false,
            })
          : new T.MeshStandardMaterial({
              ...sets[kind],
              vertexColors: !procedural,
              metalness: metal ? 0.84 : 0,
              roughness: 1,
              color,
              normalScale: new T.Vector2(0.72, 0.72),
              side: T.DoubleSide,
            })
    }
    const finish={gold:[0xe6b773,.86,.30],copper:[0xbc542e,.81,.35],silver:[0x9baab3,.92,.21],enamel:[0x144043,.42,.32],leather:[0x3e2721,.02,.64],ivory:[0xfbe6c4,.15,.4],red:[0x8d1b13,.31,.32],brass:[0xc08a47,.84,.34],iron:[0x1a262f,.78,.37],steel:[0x445262,.77,.32]}
    if(finish[name] && !mats[name].userData.satin){
      let [t,m,r]=finish[name],mat=mats[name]
      mat.color.setHex(t);mat.metalness=m;mat.roughness=r
      mat.map=null;mat.metalnessMap=null;mat.roughnessMap=null
      let n=name==='leather'?.6:name==='iron'||name==='steel'?.31:.16;mat.normalScale.set(n,n)
      mat.userData.satin=true
    }
    const plaque = {
      verdigris:[0x18877c,.47,1.15,.44],
      jade:[0x48cdb2,.21,.52,.035],
      tidegold: [0xffe0a1,.60,1.02,.295],
      edgegold: [0xffdf95,.89,.69,.16],
      sealbed: [0x235556,.39,1.03,.61],
      recess: [0x0f100b,.26,1,.18]
    }[name]
    if(plaque && !mats[name].userData.cast){
      const [col,mm,r,n]=plaque
      const mat=mats[name]
      mat.color.setHex(col)
      mat.roughness=r
      mat.metalness=mm
      mat.metalnessMap=null
      mat.map=null
      mat.normalScale.set(n,n)
      mat.userData.cast=true
      if(name==='jade'){
        mat.emissive.setHex(0x28f7d1);mat.emissiveIntensity=1.07
        mat.roughness=.204;mat.roughnessMap=null
      }
      if(name==='verdigris'){
        mat.emissive.setHex(0x138576);mat.emissiveIntensity=.32
      }
      if(name==='tidegold'||name==='sealbed'){
        const cn=document.createElement('canvas');cn.width=cn.height=1024
        const c=cn.getContext('2d',{willReadFrequently:true})
        c.drawImage(sets.bronze.map.image,0,0)
        const data=c.getImageData(0,0,1024,1024)
        const buf=data.data
        for(let i=0;i<buf.length;i+=4){
           const oxide=Math.max(0,Math.min(1,(buf[i+1]-buf[i]+78)/103)),grain=(buf[i+1]-120)*.39
           if(name==='tidegold'){
             buf[i]=251-58*oxide+grain;buf[i+1]=247-21*oxide+grain;buf[i+2]=246-13*oxide+grain
           }else{
             buf[i]=172-83*oxide+grain;buf[i+1]=122+111*oxide+grain;buf[i+2]=130+102*oxide+grain
           }
        }
        c.putImageData(data,0,0)
        mat.map=new T.CanvasTexture(cn);mat.map.flipY=false
        mat.map.colorSpace=T.SRGBColorSpace;mat.map.wrapS=mat.map.wrapT=T.RepeatWrapping;mat.map.anisotropy=8
        if(name==='tidegold'){mat.emissive.setHex(0xdf952c);mat.emissiveIntensity=.21;mat.emissiveMap=mat.map}
      }
    }
    if(part==='station' && name==='stone')mats[name].roughness=.83
    const mesh = new T.Mesh(o.geometry, mats[name])
    mesh.name = name
    o.material.dispose()
    ;(parts[part] ??= new T.Group()).add(mesh)
  })
  return {
    parts,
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
        [top * 0.42 + gold + blue * 0.3, top * 0.77 + gold * 0.51 + blue * 0.84, top + gold * 0.13 + blue, 1],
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
