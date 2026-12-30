import {studio} from './studio.js'
import {torrent} from './torrent.js'
import * as T from 'three'
import { loadParts, environment } from './assets.js'
import { optics } from './optics.js'
import { randomSource, clamp } from '../../../labs/recoil-risk/sim.js'
const V = T.Vector3,
  pi = Math.PI
export function painted(w, h, fn) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  const c = el.getContext('2d'),
    map = new T.CanvasTexture(el)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  fn?.(c, w, h)
  return { map, c }
}
export function label(parent, w, h, x, y, z, px, py, paint, transparent = false) {
  const { map, c } = painted(px, py, paint),
    m = new T.MeshBasicMaterial({ map, transparent, side: T.DoubleSide, fog: false })
  const o = new T.Mesh(new T.PlaneGeometry(w, h), m)
  o.position.set(x, y, z)
  parent.add(o)
  o.redraw = (fn) => {
    fn(c, px, py)
    map.needsUpdate = true
  }
  return o
}
function glyph(c, text, x, y, size, col, font = 'monospace') {
  c.fillStyle = col
  c.font = 'bold ' + size + 'px ' + font
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText(text, x, y)
}
function dial(c, w) {
  c.translate(w / 2, w / 2)
  c.fillStyle = '#e7ce99'
  c.beginPath()
  c.arc(0, 0, 248, 0, pi * 2)
  c.fill()
  for (let i = 0; i <= 50; i++) {
    c.save()
    c.rotate(((-135 + (270 * i) / 50) * pi) / 180)
    c.fillStyle = i >= 36 ? '#bf2811' : '#151d22'
    c.fillRect(-3, -227, i % 5 ? 3 : 7, i % 5 ? 16 : 32)
    if (i % 5 === 0) glyph(c, i * 2, 0, -164, 27, c.fillStyle)
    c.restore()
  }
  glyph(c, '水 压', 0, -65, 29, '#3c3931', 'serif')
  glyph(c, '水位 %', 0, 103, 24, '#7e412d')
}
export async function makeWorld(canvas, params, progress) {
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
    camera = new T.PerspectiveCamera(51, 16 / 9, 0.035, 90)
  camera.position.set(0, 1.65, 1.52)
  camera.rotation.order = 'YXZ'
  scene.add(camera)
  camera.coordinateSystem = renderer.coordinateSystem
  camera.updateProjectionMatrix()
  scene.background = new T.Color(0x091418)
  scene.fog = new T.FogExp2(0x28505c, 0.021)
  progress(17)
  const kit = await loadParts(params.get('asset') === 'procedural', progress)
  const { create, mats } = kit
  const env = environment(renderer, lib)
  scene.environment = env.texture
  scene.environmentIntensity = 0.39
  create('station', scene)
  // The last arch opens onto the river. Layered ridgelines are atmospheric scenery.
  label(scene, 38, 12, 0, 3, -31.2, 2048, 648, (c, W, H) => {
    const noise = randomSource(885)
    const grad = c.createLinearGradient(0, 0, 0, H)
    for (const [f, col] of [
      [0, '#071523'],
      [0.42, '#246171'],
      [0.66, '#77c6c7'],
      [1, '#143739'],
    ])
      grad.addColorStop(f, col)
    c.fillStyle = grad
    c.fillRect(0, 0, W, H)
    for (let k = 0; k < 3; k++) {
      c.fillStyle = ['#326977', '#1f4a57', '#112f3c'][k]
      c.beginPath()
      c.moveTo(0, H)
      let a = 0
      for (let x = 0; x <= W; x += 3) {
        a = 0.88 * a + (noise() - 0.5) * 8
        c.lineTo(x, 355 + 59 * k + a + Math.cos(x * 0.022 + k * 2) * 11 + Math.sin(x * 0.012 + k * 3) * 29)
      }
      c.lineTo(W, H)
      c.fill()
    }
    for (let i = 0; i < 85; i++) {
      let x = noise() * W,
        h = 10 + noise() * 71
      c.fillStyle = '#0c2834'
      c.fillRect(x, 474 - h, 42, h + 23)
      for (let j = 0; j < 8; j++)
        if (noise() > 0.55) {
          c.fillStyle = noise() > 0.45 ? '#ffbc64' : '#7cd2cd'
          c.fillRect(x + 6 + (j % 4) * 7, 481 - h + 9 * Math.floor(j / 4), 4, 2)
        }
    }
    for (let x of [638, 967, 1096, 1543]) {
      c.strokeStyle = '#184051'
      c.lineWidth = 3
      c.beginPath()
      c.moveTo(x - 11, 485)
      c.lineTo(x, 353)
      c.lineTo(x + 11, 485)
      for (let j = 0; j < 9; j++) {
        c.lineTo(x + (j % 2 ? 1 : -1) * (10 - j), 470 - j * 12)
      }
      c.moveTo(x - 22, 381)
      c.lineTo(x + 22, 381)
      c.moveTo(x, 380)
      c.quadraticCurveTo(x + 59, 425, x + 129, 380)
      c.stroke()
      c.fillStyle = '#ff843e'
      c.fillRect(x - 2, 350, 5, 4)
    }
  })
  const wash=torrent(scene,gpu)
  let bench=null
  const gates = [],
    cages = []
  for (let i = 0; i < 3; i++) {
    const g = create('gate' + i, scene, (i - 1) * 6.1, 0, -12.53)
    gates.push(g)
  }
  const halo = painted(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (let [p, col] of [
      [0, '#ffffffff'],
      [0.12, '#ffffff88'],
      [0.38, '#ffffff23'],
      [1, '#ffffff00'],
    ])
      g.addColorStop(p, col)
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  }).map
  function shine(parent, x, y, z, col, w, h = w, opacity = 0.5) {
    const o = new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        color: col,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        opacity,
        fog: false,
      }),
    )
    o.position.set(x, y, z)
    o.scale.set(w, h, 1)
    parent.add(o)
    return o
  }
  function light(parent, x, y, z, color, intensity, dist) {
    const l = new T.PointLight(color, intensity, dist, 2)
    l.position.set(x, y, z)
    parent.add(l)
    return l
  }
  scene.add(new T.HemisphereLight(0xbbeeff, 0x4b6878, 0.56))
  let key = new T.DirectionalLight(0x9be6ff, 1.28)
  key.position.set(-6, 10, -6)
  scene.add(key)
  // Consolidated to 6 static hero PointLights (down from 17) while keeping every glowing lantern sprite intact
  for (let s of [-1, 1]) {
    let cage = create('cage', scene, s * 2.27, 2.43, -1.92)
    shine(cage, 0, 0, 0.21, 0xff8a25, 2.64, 2.64, 0.49)
    cages.push(cage)
    light(cage, 0, -0.12, 0.18, 0xff9a42, 6.2, 7.8)
    light(scene, 3.05 * s, 2.4, -10.74, 0xff9f4a, 18, 9.5)
    for (let x of [3.05, 9.15]) {
      shine(scene, s * x, 2.46, -10.82, 0xff8225, 4, 4, 0.77)
      shine(scene, s * x, 2.46, -10.78, 0xffbf63, 3, 0.14, 0.43)
    }
    for (let z of [-8.6, -4.2, 0.05, 4.4]) shine(scene, 8 * s, 2.5, z + 0.2, 0xff8930, 3.2, 3.2, 0.38)
  }
  light(scene, 0, 2.2, -15, 0x70edff, 118, 22)
  light(scene, 0, 3.4, 2.8, 0xffb16d, 22, 11)
  for(let i of [-1,1]){
    shine(scene,6.1*i,.95,-18,0x6cdef3,6,3,.54)
  }
  shine(scene,0,1.16,-15,0x80edff,5.5,2.7,.47)
  const gauge = create('gauge', scene, 2.48, 1.51, -1.79)
  label(gauge, 0.53, 0.53, 0, 0, 0.111, 512, 512, dial, true)
  const needle = create('needle', gauge, 0, 0, 0.128),
    siren = create('siren', gauge, 0.0, 0.375, 0)
  const red = light(siren, 0, 0, 0.22, 0xff1505, 0, 3)
  create('pedestal', scene, 1.045, 0, -0.009)
  const lever = create('lever', scene, 1.045, 1.135, -0.009)
  const ball = shine(lever, 0, 0.516, 0.053, 0xff2815, 0.37)
  const board = label(scene, 4.76, 0.929, 0, 4.55, -11.579, 1536, 300)
  const flip = label(scene, 4.76, 0.586, 0, 4.41, -11.568, 1536, 192)
  const leaf = label(scene, 4.76, 0.293, 0, 4.41, -11.551, 1536, 96)
  leaf.geometry.translate(0, 0.1465, 0)
  board.redraw((c, w, h) => {
    c.fillStyle = '#091417'
    c.fillRect(0, 0, w, h)
    ;['已 入 库', '待 入 账', '倍 率', '水 位', '过 载', '波 次'].forEach((t, i) =>
      glyph(
        c,
        t,
        [177, 530, 797, 997, 1215, 1432][i],
        54,
        47,
        i == 1 || i == 2 ? '#ffc069' : '#c3eee1',
        'sans-serif',
      ),
    )
  })
  const rig = new T.Group()
  camera.add(rig)
  create('body', rig)
  const slide = create('slide', rig),
    cell = create('cell', rig),
    rings = []
  for (let i = 0; i < 3; i++) rings.push(create('resonator'+i, rig, 0, 0, [-.426,-.51,-.59][i]))
  const screen = label(rig, .134, .056, 0,.005,.067, 768, 320)
  const glassDial=label(rig,.098,.098,0,.149,-.113,512,512,(c,w)=>{
    dial(c,w);c.rotate(1.08);c.fillStyle='#8f2916';c.fillRect(-4,-197,8,230);c.beginPath();c.arc(0,0,16,0,pi*2);c.fill()
  },true)
  glassDial.rotation.x=-pi/2
  label(rig,.106,.023,-.113,-.021,-.194,640,144,(c,w,h)=>{
    c.fillStyle='#b08851';c.fillRect(0,0,w,h);c.strokeStyle='#4a341d';c.lineWidth=4;c.strokeRect(8,8,w-16,h-16)
    glyph(c,'觀 瀾   •   GL – 01',320,72,54,'#251e19','serif')
    for(let x of [36,604])glyph(c,'⊕',x,72,35,'#4b3820')
  }).rotation.y=-pi/2
  const split=[]
  for(const m of rig.getObjectByName('body').children){
    if(['enamel','steel','iron','brass'].includes(m.name)){
      const shell=m.material.clone()
      shell.transparent=true;shell.opacity=.21;shell.depthWrite=false
      split.push([m,m.material,shell])
    }
  }
  function section(on){for(const [mesh,full,shell] of split)mesh.material=on?shell:full}
  const glove=create('gauntlet',rig)
  // Residue catches in joints. The frequently touched parts have bright, burnished edges.
  const worn=new Map()
  rig.traverse(mesh=>{
    if(!mesh.isMesh||!['brass','gold','steel','copper','enamel'].includes(mesh.name))return
    let src=mesh.material
    if(!worn.has(src)){
      let mat=src.clone();let bronze=mesh.name==='brass'||mesh.name==='gold'||mesh.name==='copper'
      const {map}=painted(1024,1024,(c,W,H)=>{
        const r=randomSource(468)
        c.fillStyle='#f3f2ee';c.fillRect(0,0,W,H)
        let orig=mats.bronze.map.image;c.globalAlpha=bronze?.21:.12;c.drawImage(orig,0,0,W,H);c.globalAlpha=1
        for(let i=0;i<380;i++){
          let x=r()*W,y=r()*H,b=r()*44+2
          let f=c.createRadialGradient(x,y,0,x,y,b)
          f.addColorStop(0,bronze?'#42776f40':'#294d5953');f.addColorStop(1,'#5c737300');c.fillStyle=f;c.fillRect(x-b,y-b,b*2,b*2)
        }
        for(let i=0;i<2400;i++){
          const x=r()*W,y=r()*H
          c.beginPath();c.moveTo(x,y);c.lineTo(x+(r()-.5)*29,y+3*r())
          c.strokeStyle=i%2?'#000e241f':'#fefff96f';c.lineWidth=.9*r()+.32;c.stroke()
        }
      })
      map.wrapS=map.wrapT=T.RepeatWrapping
      mat.map=map;mat.color.multiplyScalar(bronze?1.28:1.145)
      mat.roughnessMap=mats.bronze.roughnessMap
      mat.roughness=bronze?.77:.913;mat.normalScale.multiplyScalar(1.15)
      worn.set(src,mat)
    }
    mesh.material=worn.get(src)
  })
  for(let q of split)q[1]=q[0].material
  const muzzle = light(rig, -0.21, 0.21, -1.14, 0x48f7ff, 0, 6)
  const flash = shine(rig, 0, 0, -0.723, 0x46fffc, 0.45, 0.45, 0)
  const mist = [],
    rand = randomSource(203)
  const haze = painted(512, 128, (c, w, h) => {
    for (let i = 0; i < 1024; i++) {
      const x = rand() * w,
        y = ((rand() + rand() + rand()) * h) / 3,
        r = rand() * 39
      const g = c.createRadialGradient(x, y, 0, x, y, r + 0.5)
      g.addColorStop(0, 'rgba(192,233,237,' + 0.12 * Math.sin((x / w) * pi) * Math.sin((y / h) * pi) ** 2 + ')')
      g.addColorStop(1, 'rgba(192,233,237,0)')
      c.fillStyle = g
      c.fillRect(x - r, y - r, 2 * r, 2 * r)
    }
  }).map
  for (let j = 0; j < 12; j++) {
    const a = new T.Sprite(
      new T.SpriteMaterial({
        map: haze,
        depthWrite: false,
        transparent: true,
        opacity: .023 + rand() * .064,
        blending: T.AdditiveBlending,
      }),
    )
    a.scale.set(4 + rand() * 6, 1 + rand() * 1.4, 1)
    a.position.set(rand() * 16 - 8, rand() * 0.9, -5 - rand() * 18)
    a.userData.x = a.position.x
    mist.push(a)
    scene.add(a)
  }
  const rainData = new Float32Array(4100 * 6),
    rainGeo = new T.BufferGeometry(),
    seeds = Array.from({ length: 4100 }, () => [
      rand() * 20 - 10,
      rand() * 9,
      rand() * -17,
      rand() * 0.24 + 0.053,
    ])
  let cols=[]
  for(const [x,y,z,r] of seeds){
    let f=(rand()**2*.9+.14)*(z>-3?.32:1)*(.5+.5*Math.sin(x*2+y*.02)**2)
    if(z> -4 && Math.abs(x)<1.61)f*=.11
    cols.push(.05*f,.09*f,.1*f,.59*f,.88*f,1.0*f)
  }
  rainGeo.setAttribute('color',new T.Float32BufferAttribute(cols,3))
  rainGeo.setAttribute('position', new T.BufferAttribute(rainData, 3))
  const rain = new T.LineSegments(
    rainGeo,
    new T.LineBasicMaterial({
      color: 0xffffff,vertexColors:true,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  rain.frustumCulled = false
  scene.add(rain)
  progress(81)
  const fx = optics(renderer, lib, N, scene, camera, [rain, ...(wash.groups || [])])
  let old = '',
    flipTime = 0,
    rainCount = 0
  function resize(w, h, scale, tier) {
    renderer.setDrawingBufferSize(w, h, scale)
    camera.aspect = w / h
    camera.fov = w < h ? 55 : 51
    camera.updateProjectionMatrix()
    fx.resize(tier)
    rainCount = { high: 2200, med: 1150, low: 420 }[tier]
    rainGeo.setDrawRange(0, rainCount * 2)
  }
  function render(s) {
    const t = s.t,
      a = s.account,
      d = s.still ? 0 : 1,
      view = s.mode === 'explore'
    camera.position.set(s.x, 1.65 + s.bob * d * 0.017, s.z)
    camera.rotation.set(s.pitch + s.kick * 0.046 * d, s.yaw, 0)
    if(s.shot){
      let [x,y,z,u,v,q,fov]=s.shot
      camera.position.set(x,y,z);camera.lookAt(u,v,q);camera.fov=fov;camera.updateProjectionMatrix()
    }
    camera.updateMatrixWorld()
    wash(s)
    const lift = view ? 2.82 : s.open * 2.56
    gates.forEach((g, i) => (g.position.y = i === 1 || s.multi || view ? lift : 0))
    cages.forEach((c, i) => {
      c.rotation.z = d * 0.049 * Math.sin(2 * t + i)
      c.position.x = (i ? 1 : -1) * 2.27 + 0.031 * d * Math.sin(2 * t + i)
    })
    needle.rotation.z = pi * (1.25 - s.level * 0.015)
    red.intensity = s.level >= 72 ? 4 : 0
    siren.rotation.y = s.level >= 72 ? t * 6 : 0
    lever.rotation.x = -0.35 + s.open * 2.14
    ball.material.opacity = .15 + .116 * Math.sin(t * 4)
    const stamp = [
      a.banked,
      a.pending,
      a.multiplier,
      Math.floor(s.level),
      Math.floor(a.charge * 100),
      s.wave,
      Math.ceil(a.overdrive),
    ].join('/')
    if (stamp !== old) {
      flipTime = old ? t : -1
      if (old) leaf.redraw((c, w, h) => c.drawImage(flip.material.map.image, 0, 0, w, h, 0, 0, w, h))
      old = stamp
      flip.redraw((c, w, h) => {
        c.fillStyle = '#071114'
        c.fillRect(0, 0, w, h)
        ;[
          String(a.banked).padStart(4, '0'),
          String(a.pending).padStart(4, '0'),
          '×' + a.multiplier,
          Math.floor(s.level) + '%',
          a.overdrive ? Math.ceil(a.overdrive) + 's' : Math.floor(a.charge * 100) + '%',
          String(s.wave).padStart(2, '0'),
        ].forEach((n, i) => {
          let x = [177, 530, 797, 997, 1215, 1432][i]
          const sep=n.length>4?56:65
          for(let j=0;j<n.length;j++){
            let xc=x+(j-(n.length-1)/2)*sep
            let grad=c.createLinearGradient(0,15,0,160)
            grad.addColorStop(0,'#344042');grad.addColorStop(.49,'#1b2428');grad.addColorStop(.5,'#2d3939');grad.addColorStop(1,'#101b1e')
            c.fillStyle=grad;c.beginPath();c.roundRect(xc-sep*.47,12,sep*.94,158,6);c.fill()
          }
          glyph(
            c,
            n,
            x,
            92,
            n.length >= 5 ? 87 : 107,
            [1, 2].includes(i) ? '#ffc164' : i === 3 && s.level >= 72 ? '#ff563a' : '#7bffed',
          )
        })
        c.fillStyle = '#0b151a99'
        c.fillRect(0, 91, w, 5)
      })
      screen.redraw((c, w, h) => {
        c.fillStyle = '#021818'
        c.fillRect(0, 0, w, h)
        const digits='×'+a.multiplier+String(a.pending).padStart(4,'0')
        c.fillStyle='#080e11';c.fillRect(0,0,w,h)
        glyph(c,'倍 率',129,53,50,'#d8ac68','serif');glyph(c,'待  入  账',504,53,50,'#9bc8bc','serif')
        for(let i=0;i<digits.length;i++){
          let x=67+i*125,col=i<2?'#ffbf56':'#67fadd'
          const g=c.createLinearGradient(0,94,0,306);g.addColorStop(0,'#354041');g.addColorStop(.45,'#141d21');g.addColorStop(1,'#172527')
          c.fillStyle=g;c.beginPath();c.roundRect(x-55,93,112,207,12);c.fill()
          c.shadowColor=col;c.shadowBlur=18;glyph(c,digits[i],x,204,163,col);c.shadowBlur=0
          for(let y=104;y<300;y+=6){c.fillStyle='#07101c4a';c.fillRect(x-53,y,106,2)}
        }
      })
    }
    leaf.visible = !!d && t - flipTime < 0.083
    leaf.rotation.x = clamp((t - flipTime) / 0.083, 0, 1) * pi * 0.5
    rig.visible = !view && !s.menu && !s.shot
    const m = Math.min(1, camera.aspect / 1.38)
    rig.position.set(
      (0.244 + d * (s.lagX + 0.009 * Math.sin(s.walk))) * m,
      -0.136 + d * (s.lagY + 0.006 * s.bob),
      -0.449 + s.kick * 0.032,
    )
    if (camera.aspect < 1) {
      rig.position.z -= 0.098
      rig.position.y -= 0.021
    }
    rig.scale.setScalar(camera.aspect < 1 ? 0.48 : 0.562)
    rig.rotation.set(0.09 + d * 0.085 * s.kick, 0.225 * m, -0.045 + d * s.turn * Math.PI * 2)
    slide.position.z = 0.084 * s.kick
    cell.scale.z = 0.28 + 0.72 * a.charge
    cell.position.z = -0.075 * (1 - cell.scale.z)
    rings.forEach((o, i) => {
      o.rotation.z = (i % 2 ? -1 : 1) * t * (0.18 + 0.34 * s.tool) + i * 0.6
      o.scale.setScalar(1 + (s.tool - 1) * i * 0.048)
      o.rotation.y = s.turn * 0.5 * (i - 1)
    })
    muzzle.intensity = s.flash > 0 ? 8 : 0
    flash.material.opacity = s.flash > 0 ? 1 : 0
    for (let i = 0; i < rainCount; i++) {
      const sd = seeds[i],
        x = sd[0],
        y = sd[1],
        z = sd[2],
        r = sd[3],
        h = ((y + 90000 - t * (5 + r * 12)) % 9) - 0.35,
        j = i * 6
      rainData[j] = x + h * 0.21
      rainData[j + 1] = h
      rainData[j + 2] = z
      rainData[j + 3] = x + (h + r) * (0.21 + 0.004 * Math.sin(x))
      rainData[j + 4] = h + r
      rainData[j + 5] = z + 0.012
    }
    rainGeo.attributes.position.needsUpdate = true
    rain.material.opacity = view ? .32 : .91
    mist.forEach((p, i) => (p.position.x = p.userData.x + Math.sin(t * 0.22 + i) * 1.3))
    if(params.get("shot")==="instrument"){bench??=studio(renderer,kit,env.texture,rig,glove);return bench(camera.aspect)}
    return { ...fx.draw(t, view, s.still), rainCount }
  }
  async function dispose() {
    split.forEach(s=>s[2].dispose())
    section(false)
    for(let mat of worn.values()){mat.map?.dispose();mat.dispose()}
    fx.dispose()
    env.dispose()
    const visited = new Set()
    function release(o) {
      if (!o || visited.has(o)) return
      visited.add(o)
      o.dispose?.()
    }
    for (let p of [scene,rig, ...Object.values(kit.parts)])
      p.traverse((o) => {
        release(o.geometry)
        if (o.material) {
          for (let t of Object.values(o.material)) if (t?.isTexture) release(t)
          release(o.material)
        }
      })
    scene.clear()
    await renderer.dispose()
    const memory = { ...renderer.info.memory }
    if (!gpu) renderer.forceContextLoss()
    return memory
  }
  return {
    scene,
    rig,
    section,
    camera,
    kit,
    renderer,
    device,
    backend: gpu ? 'WebGPU / TSL' : 'WebGL2 / GLSL',
    fx,
    resize,
    render,
    dispose,
    shine,
    lever,
  }
}
