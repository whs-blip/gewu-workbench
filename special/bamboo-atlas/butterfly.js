function wingMap(T, color) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const c = canvas.getContext('2d')
  c.scale(512 / 108, 4)
  c.translate(0, 68)
  const ink = '#221712', ivory = '#fff7ce'
  const glow = c.createRadialGradient(42, -15, 5, 42, -15, 68)
  glow.addColorStop(0, '#ffe780')
  glow.addColorStop(.56, color)
  glow.addColorStop(1, '#df5217')
  const fill = (d, paint) => { c.fillStyle = paint; c.fill(new Path2D(d)) }
  const vein = (d, w) => {
    const lines = new Path2D(d)
    c.shadowBlur = 7
    c.shadowColor = '#8e2801b8'
    c.lineWidth = w
    c.strokeStyle = ink
    c.stroke(lines)
    c.shadowBlur = 0
    c.lineWidth = .21
    c.strokeStyle = '#f4bb775f'
    c.stroke(lines)
  }
  function spot(x, y, r, a, paint = ivory) {
    c.fillStyle = paint
    c.beginPath()
    c.ellipse(x, y, r, r * .59, a, 0, Math.PI * 2)
    c.fill()
  }
  fill('M0 -9 Q47 -17 69 3 Q77 13 69 22 Q70 32 60 35 Q58 43 49 43 Q43 52 36 50 Q28 57 20 53 Q4 56 0 19Z', ink)
  fill('M2 -8 Q57 -13 63 7 Q63 21 49 31 Q29 46 12 43 Q3 36 2 -8Z', glow)
  vein('M1 0 Q36 1 37 14 Q34 23 26 23 L1 0 M37 14 L64 9 M36 17 L60 23 M31 21 L51 33 M26 23 L36 43 M4 6 L19 45', 1.8)
  for (const [x,y,a] of [[12,48,0],[24,49,-.1],[36,46,-.3],[49,39,-.6],[60,31,-.8],[67,20,-1.1],[68,9,-1.7]]) {
    spot(x,y,2.3,a)
    spot(x-3,y-2,1,a)
  }
  fill('M0 -8 C20 -31 79 -70 99 -65 Q109 -63 101 -39 Q102 -31 96 -24 Q96 -15 89 -10 Q86 0 78 2 Q73 10 62 9 C38 8 13 -1 0 1Z', ink)
  fill('M1 -6 Q32 -39 78 -55 L69 -46 L75 -46 Q58 -37 68 -31 Q61 -26 76 -25 Q72 -21 78 -17 Q72 -13 76 -9 Q69 -1 60 2 Q29 2 1 -6Z', glow)
  vein('M1 -5 Q40 -33 53 -32 L51 -24 L55 -19 Q37 -13 1 -5 M53 -32 L72 -51 M51 -24 L75 -39 M55 -19 L78 -26 M48 -17 L81 -13 M40 -15 L75 -2 M32 -13 L59 4', 1.9)
  for (const [x,y,r,a] of [[81,-51,5,-.9],[87,-54,2,-1],[76,-43,5,-.84],[84,-44,4,-1.05],[80,-35,4,-.64],[85,-27,3,-1],[84,-19,2,-1.3]]) spot(x,y,r,a)
  for (let i = 0; i < 10; i++) {
    const t = i / 9, x = 99 - 37*t*t, y = -60 + 65*Math.sin(t*1.41)
    spot(x,y,1.65,1.55+t*1.1)
    spot(x-3,y-2,.8,0)
  }
  fill('M0 -8 Q10 -14 27 -18 L13 -9 L31 -8 L11 -4 L20 13 L7 5 L9 24 L0 11Z', '#442514c9')
  c.resetTransform()
  const pixels = c.getImageData(0,0,512,512), rgba = pixels.data
  for (let i=0,seed=11; i<rgba.length; i+=4) {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0
    const shimmer = (seed >>> 26) - 29
    for (let k=i; k<i+3; k++) rgba[k] += shimmer
  }
  c.putImageData(pixels,0,0)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

export function makeButterfly(T, color = '#ff9a19') {
  const root = new T.Group(), rig = new T.Group()
  rig.scale.setScalar(.001)
  root.add(rig)
  const dark = new T.MeshBasicMaterial({color: 0x211710})
  const profile = [[0,-29],[1.7,-26],[3,-9],[2.5,-5],[4.5,0],[4,6],[2.6,8],[3.5,10],[3,12],[0,13]]
  const body = new T.Mesh(new T.LatheGeometry(profile.map(p => new T.Vector2(...p)),10), dark)
  body.rotation.x = -Math.PI / 2
  rig.add(body)
  const wings = new T.PlaneGeometry(108,128,12,6)
  wings.translate(54,4,0)
  wings.rotateX(-Math.PI / 2)
  const position = wings.attributes.position, flat = position.array.slice()
  const silk = new T.MeshBasicMaterial({map:wingMap(T,color),side:T.DoubleSide,
    transparent:true, opacity:.94, alphaTest:.2, depthWrite:false, toneMapped:false})
  silk.forceSinglePass = true
  for (const side of [-1,1]) {
    const wing = new T.Mesh(wings,silk)
    wing.scale.x = side
    rig.add(wing)
    const curve = new T.QuadraticBezierCurve3(new T.Vector3(side,2,-11),
      new T.Vector3(5*side,8,-22), new T.Vector3(13*side,6,-29))
    rig.add(new T.Mesh(new T.TubeGeometry(curve,8,.5,4), dark))
  }
  function flap(t,speed = 1) {
    const phase = t*speed*32 + .75*Math.sin(4*t)
    const beat = .76 + .19*Math.sin(2.6*t)
    rig.rotation.z = .24*Math.sin(t*2.3) + .08*Math.sin(t*5.8)
    rig.rotation.x = .15 + .12*Math.cos(phase)
    for (let i = 0; i < position.count; i++) {
      const x = flat[3*i], z = flat[3*i+2]
      const angle = .29 + beat*Math.sin(phase - .003*x - .005*z)
      position.setXYZ(i,x*Math.cos(angle),x*Math.sin(angle),z)
    }
    position.needsUpdate = true
    silk.color.setScalar(.81 + .21*Math.cos(phase))
  }
  flap(0)
  return {root,flap}
}
