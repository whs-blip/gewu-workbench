import { points } from './structure.js'

// All anchors use the same world frame as the exhibit. The overlay reads, but never advances, the lock.
export function xray(T, scene) {
  const root = new T.Group()
  root.name = '三门 · 受控状态与查验路径'
  scene.add(root)
  const V = (...p) => new T.Vector3(...p)
  const tau = Math.PI * 2, white = new T.Color('#fff4c7')
  const overlay = { transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: T.DoubleSide, forceSinglePass: true }
  function add(mesh, name, order) {
    mesh.name = name
    mesh.frustumCulled = false
    mesh.renderOrder = order
    root.add(mesh)
    return mesh
  }
  function plate(name, w, h, width, height, order) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    const m = new T.MeshBasicMaterial({...overlay, map})
    const mesh = add(new T.Mesh(new T.PlaneGeometry(w, h), m), name, order)
    return { mesh, map, ctx: canvas.getContext('2d') }
  }

  const zones = [
    ['壹　前厅公开', 10.65, 1.21, 0, .68, 4.29, '#57e8aa'],
    ['贰　案台查验', 5.93, 1.83, -.17, 1.11, 3.00, '#ffb956'],
    ['叁　暗阁封存', 3.27, 2.54, 0, 4.71, 2.91, '#ff5641']
  ].map(([title,w,h,x,y,z,color], i) => {
    const W = Math.round(512*w/h), H = 512
    const p = plate(title,w,h,W,H,40+i)
    p.mesh.position.set(x,y,z)
    function draw(caption, tint) {
      const c = p.ctx
      c.clearRect(0,0,W,H)
      const wash = c.createLinearGradient(0,0,0,H)
      wash.addColorStop(0,tint+'54')
      wash.addColorStop(.12,tint+'20')
      wash.addColorStop(.76,tint+'15')
      wash.addColorStop(1,tint+'52')
      c.fillStyle = wash
      c.fillRect(0,0,W,H)
      c.strokeStyle = tint
      c.lineWidth = 3
      c.strokeRect(2,2,W-4,H-4)
      c.strokeStyle = tint+'54'
      c.lineWidth = 1.5
      for (let x=0;x<W;x+=44) {
        c.beginPath(); c.moveTo(x,0); c.lineTo(x,H); c.stroke()
      }
      c.fillStyle = tint
      for (let j=0;j<Math.floor(W/18);j++) {
        const len = j%5 ? 8 : 21
        c.fillRect(j*18,3,2,len)
        c.fillRect(j*18,H-3-len,2,len)
      }
      const size = Math.round(106/h), tw = size*7.2, left = i===2 ? (W-tw)*.5 : 17, top = i ? H-size*1.78 : 24
      c.fillStyle = '#150d09f7'
      c.fillRect(left,top,tw,size*1.35)
      c.fillStyle = tint
      c.fillRect(left,top,5,size*1.35)
      c.font = '600 '+size+'px "Noto Sans CJK SC","Microsoft YaHei",sans-serif'
      c.textBaseline = 'middle'
      c.fillText(caption,left+size*.43,top+size*.63)
      p.map.needsUpdate = true
    }
    draw(title,color)
    return {...p,draw}
  })

  const names = ['戒备','察验','契合','启阁']
  const centers = [-4.26,-1.42,1.42,4.26].map((x,j) => V(x,j===0||j===3 ? 5.93 : 6.46,j===0||j===3 ? 3.98 : 4.62))
  const nodes = centers.map((p,i) => {
    const n = plate(names[i],1.67,1.67,448,448,51)
    n.mesh.position.copy(p)
    return n
  })
  function drawNode(i, stage) {
    const node = nodes[i], c = node.ctx, active = i === stage
    const ink = active ? '#ffde8d' : i<stage ? '#88ebbc' : '#e7ad7d'
    c.clearRect(0,0,448,448)
    const halo = c.createRadialGradient(224,224,107,224,224,220)
    halo.addColorStop(0,active?'#ffb342bc':'#c377361e')
    halo.addColorStop(1,'#ffab4500')
    c.fillStyle = halo
    c.fillRect(0,0,448,448)
    c.save()
    c.translate(224,224)
    c.beginPath(); c.arc(0,0,125,0,tau)
    c.fillStyle = active ? '#653516f9' : '#21150ff2'
    c.fill()
    c.strokeStyle = ink
    c.lineWidth = 3
    c.stroke()
    c.strokeStyle = ink+'86'
    c.lineWidth = 1.5
    c.beginPath(); c.arc(0,0,106,0,tau); c.stroke()
    c.fillStyle = ink
    for(let j=0;j<48;j++) {
      c.fillRect(-2,-156,4,j%6?9:18)
      c.rotate(tau/48)
    }
    c.textAlign = 'center'; c.textBaseline='middle'
    c.font = 'bold 91px monospace'
    c.fillText('S'+i,0,-29)
    c.font = '600 50px "Noto Serif CJK SC","Songti SC",serif'
    c.fillText(names[i],0,48)
    c.restore()
    node.map.needsUpdate=true
  }
  const rings = add(new T.InstancedMesh(new T.TorusGeometry(.52,.014,7,76),
    new T.MeshBasicMaterial({...overlay}), 4),'铜轮状态环',52)
  const pose = new T.Object3D()
  const keys = ['ledger','seal','ash']
  const origins = keys.map(id=>V(...points[id]))
  const connections = []
  const paths = []
  for (let i=0;i<3;i++) {
    const a=centers[i], b=centers[i+1]
    const c = a.clone().lerp(b,.5).add(V(0,.38,.14))
    connections.push(new T.QuadraticBezierCurve3(a,c,b))
    paths.push(new T.CubicBezierCurve3(origins[i],V(),V(),V()))
  }
  const curves = [...connections,...paths]
  // Six flowing, camera-facing ribbons share a single indexed mesh per light layer.
  const N = 54
  function ribbon(width, order, opacity) {
    const g = new T.BufferGeometry(), size = 2*(N+1)*curves.length
    const pos = new T.BufferAttribute(new Float32Array(size*3),3)
    const col = new T.BufferAttribute(new Float32Array(size*3),3)
    g.setAttribute('position',pos)
    g.setAttribute('color',col)
    const indices=[]
    curves.forEach((_,j)=>{
      for(let i=0;i<N;i++){
        const b=2*((N+1)*j+i)
        indices.push(b,b+1,b+2,b+1,b+2,b+3)
      }
    })
    g.setIndex(indices)
    const m = new T.MeshBasicMaterial({...overlay, opacity, vertexColors:true, blending:T.AdditiveBlending})
    add(new T.Mesh(g,m),'因果光丝',order)
    return {width,pos,col}
  }
  const lines=[ribbon(.063,44,.14),ribbon(.013,45,.96)]
  const pin = add(new T.InstancedMesh(new T.SphereGeometry(1,12,8),new T.MeshBasicMaterial({...overlay}),9),'物证与锁槽端点',46)
  const tone=new T.Color(), out=new T.Color(), up=V(), p=V(), p2=V(), ray=V()
  function pinAt(i,point,r,color) {
    pose.position.copy(point)
    pose.scale.setScalar(r)
    pose.updateMatrix()
    pin.setMatrixAt(i,pose.matrix)
    pin.setColorAt(i,color)
  }
  let last=-1
  function update(view, k, camera, lockPositions) {
    const stage = view.trustLevel
    if(last!==stage) {
      nodes.forEach((_,i)=>drawNode(i,stage))
      zones[2].draw(view.hasArchiveProof?'叁　暗阁已启':'叁　暗阁封存',view.hasArchiveProof?'#ffdd72':'#ff5641')
      last=stage
    }
    zones.forEach(n=>n.mesh.material.opacity=Math.sqrt(k.barrierOpacity))
    nodes.forEach(({mesh},i)=>{
      mesh.quaternion.copy(camera.quaternion)
      pose.position.copy(mesh.position)
      pose.quaternion.copy(camera.quaternion)
      pose.rotateX(.32*Math.sin(.82*view.time+i))
      pose.rotateY(.54*Math.cos(.73*view.time+i))
      pose.scale.setScalar(i===stage?1.07+.06*Math.sin(view.time*5):1)
      pose.updateMatrix()
      rings.setMatrixAt(i,pose.matrix)
      rings.setColorAt(i,tone.set(i===stage?'#ffdb72':i<stage?'#8ae9b5':'#ca8351'))
    })
    paths.forEach((c,j)=>{
      const start=origins[j], end=lockPositions[j], direction=[-1.68,-.3,1.54][j]
      c.v1.set(start.x+direction,1.84,4.93)
      c.v2.set(end.x+direction,3.47,4.92)
      c.v3.copy(end)
    })
    curves.forEach((c,j)=>{
      const arc=j<3, hit=arc ? stage>j : view.clues[keys[j-3]]
      const u=(view.time*.48+j*.219)%1
      tone.set(arc ? hit?'#ffe3a6':'#b5784d' : hit?'#54e8b8':['#ffc766','#ffb48a','#f38b60'][j-3])
      if(!arc) {
        pinAt(j-3,c.v0,.073,tone)
        pinAt(j,c.v3,.078,tone)
        pinAt(j+3,c.getPoint(u,p),hit ? .051 : .031,white)
      }
      for(let i=0;i<=N;i++){
        const t=arc ? .18+.64*i/N : i/N
        c.getPoint(t,p); c.getPoint(t+.0001,p2)
        ray.subVectors(camera.position,p)
        up.subVectors(p2,p).cross(ray).normalize()
        const pulse=Math.max(0,1-Math.abs(t-u)*12)
        out.copy(tone).lerp(white,pulse)
        const index=2*((N+1)*j+i)
        for(const l of lines){
          const r=l.width*(.78+pulse*.74)
          l.pos.setXYZ(index,p.x+r*up.x,p.y+r*up.y,p.z+r*up.z)
          l.pos.setXYZ(index+1,p.x-r*up.x,p.y-r*up.y,p.z-r*up.z)
          l.col.setXYZ(index,out.r,out.g,out.b)
          l.col.setXYZ(index+1,out.r,out.g,out.b)
        }
      }
    })
    for(const a of [rings,pin]){a.instanceMatrix.needsUpdate=true;a.instanceColor.needsUpdate=true}
    for(const l of lines){l.pos.needsUpdate=true;l.col.needsUpdate=true}
  }
  root.visible=false
  return {root, update}
}
