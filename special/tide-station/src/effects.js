import * as T from 'three'
import { painted, label } from './world.js'
import { clamp, randomSource } from '../../../labs/recoil-risk/sim.js'
const V = T.Vector3,
  pi = Math.PI,
  tau = 2 * pi
function lines(parent, count, col, alpha = 1, segments = false) {
  const geo = new T.BufferGeometry(),
    attr = new T.BufferAttribute(new Float32Array(count * 3), 3)
  geo.setAttribute('position', attr)
  const mat = new T.LineBasicMaterial({
    color: col,
    transparent: true,
    opacity: alpha,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  const obj = segments ? new T.LineSegments(geo, mat) : new T.Line(geo, mat)
  obj.frustumCulled = false
  obj.fill = (fn) => {
    for (let i = 0; i < count; i++) attr.setXYZ(i, ...fn(i / (count - 1), i))
    attr.needsUpdate = true
  }
  parent.add(obj)
  return obj
}
export function effects(w) {
  const { scene, kit, rig, shine, fx } = w,
    { create } = kit
  const own = new Set(),
    shared = new Set(Object.values(kit.mats)),
    all = new Set(),
    events = []
  for (const group of Object.values(kit.parts))
    group.traverse((o) => {
      if (o.geometry) shared.add(o.geometry)
    })
  function free(g) {
    g.removeFromParent()
    g.traverse((o) => {
      if (o.geometry && !shared.has(o.geometry)) o.geometry.dispose()
      if (o.material && !shared.has(o.material)) {
        if (own.has(o.material.map)) {
          o.material.map.dispose()
          own.delete(o.material.map)
        }
        o.material.dispose()
      }
    })
    all.delete(g)
  }
  function group() {
    const g = new T.Group()
    scene.add(g)
    all.add(g)
    return g
  }
  function run(g, d, fn) {
    events.push({ g, d, fn, t: 0 })
    fn(0)
  }
  function track(o) {
    own.add(o.material.map)
    return o
  }
  function target(kind) {
    const obj = group(),
      pivot = new T.Group()
    obj.add(pivot)
    const heart = create('heart', pivot, 0, 0, kind === 1 ? 0.29 : kind === 2 ? 0.31 : 0)
    const glow = shine(heart, 0, 0, 0.19, 0xffb218, 0.81, 0.81, 0.89)
    let a, b, arc, armor
    if (!kind) {
      a = create('gyro', pivot)
      b = create('gyro', pivot)
      b.scale.setScalar(0.79)
      create('mist', pivot)
    }
    if (kind === 1) {
      create('raft', pivot)
      armor = create('hoop', pivot)
      heart.visible = false
    }
    if (kind === 2) {
      create('buoy', pivot)
      arc = lines(pivot, 34, 0x6affff)
      arc.material.color.multiplyScalar(4)
    }
    const wake = [-1, 1].map(() => lines(obj, 29, 0x99eddf, 0.72))
    const glare = shine(obj, 0, -0.28, 0, 0x50ffec, 1.6, 0.2, 0.4)
    let white = shine(obj, 0, 0, 0.36, 0xfffce2, 1.6, 1.6, 0)
    return {
      obj,
      heart,
      update(m, t) {
        obj.position.set(m.x, m.y, m.z)
        white.material.opacity = m.flash > 0 ? 1 : 0
        pivot.rotation.z = 0.073 * Math.sin(t * 3 + m.id)
        if (a) {
          a.rotation.set(t * 1.6, 0.48, t * 0.8)
          b.rotation.set(-0.54, -t * 2.3, t * 0.3)
        }
        if (arc)
          arc.fill((u, i) => [
            0.54 * Math.cos(tau * u) + 0.075 * Math.sin(i * 38 + t * 56),
            0.23 + 0.57 * Math.sin(tau * u) + 0.084 * Math.cos(i * 47 + t * 75),
            0.25 * Math.sin(i * 15 + t * 12),
          ])
        glow.material.opacity = 0.75 + 0.24 * Math.cos(t * 6)
        wake.forEach((q, i) =>
          q.fill((u, j) => [
            (i ? 1 : -1) * (0.21 + u * 0.48) + 0.02 * Math.sin(j * t),
            -0.289 - m.y + 0.012 * Math.sin(u * 10 + t * 5),
            -u * 1.15,
          ]),
        )
        glare.position.y = -0.272 - m.y
      },
      crack() {
        if (!armor) return
        heart.visible = true
        scene.attach(armor)
        const start = armor.position.clone()
        run(armor, 0.46, (u) => {
          armor.rotation.z = u * 4
          armor.position.copy(start).add(new V(u * 0.62, u * 0.6 - 1.65 * u * u, 0.23 * u))
        })
      },
      remove: () => free(obj),
    }
  }
  // Air compression across the actual emitter-to-contact path.
  function beam(end) {
    const start=rig.localToWorld(new V(0,0,-.72)),g=group()
    const axis=end.clone().sub(start).normalize(),across=axis.clone().cross(w.camera.position.clone().sub(start)).normalize()
    let vapor=axis.clone().cross(across)
    for(let i=0;i<8;i++){
      let geom=new T.PlaneGeometry(1,1,1,84),verts=geom.attributes.position
      let mat=new T.MeshBasicMaterial({color:i?0x15efdf:0xccffff,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
      mat.color.multiplyScalar(i===0?6:1.85)
      for(let j=0;j<verts.count;j++){
        const t=(j>>1)/84,amp=i<2?0:.041*Math.pow(Math.sin(pi*t),.8)
        const R=i===0?.009:i===1?.049:.002+rnd(j>>1,i)*.003
        let f=t*19+i*5
        let pt=start.clone().lerp(end,t).addScaledVector(across,(j%2?-1:1)*R+amp*Math.sin(f)).addScaledVector(vapor,amp*Math.cos(f))
        verts.setXYZ(j,pt.x,pt.y,pt.z)
      }
      let o=new T.Mesh(geom,mat);g.add(o)
      function rnd(x,y){return .5+.5*Math.sin(x*.7+y)}
    }
    const pulse=shine(g,start.x,start.y,start.z,0x26f7ff,.37,.37,.9)
    run(g,.189,u=>g.children.forEach((o,i)=>o.material.opacity=(1-u*u)*(i===1?.16:i>1?.49:.92)))
  }
  function burst(p,txt,seed){
    const g=group(),r=randomSource(372+seed)
    g.position.copy(p)
    let shards=[]
    if(txt){
      const glow=create('heart',g)
      const halo=create('gyro',g);halo.rotation.set(-.39,.33,.55)
      const inner=create('gyro',g);inner.rotation.set(.66,-.36,.12)
      shards.push(t=>{glow.scale.setScalar(Math.max(0,1.06-t*4))
        inner.scale.setScalar(Math.max(.001,.88-2*t));inner.rotation.y=-.36+t*9
        halo.rotation.x=-.39+t*7;halo.rotation.z=.55+t*3;halo.scale.setScalar(Math.max(.001,1.08-t*2.2))
        inner.visible=halo.visible=glow.visible=t<.35})
      for(let i=0;i<19;i++){
        let sh=create('shard',g)
        let a=tau*(i+r())/19,vel=new V(Math.sin(a),Math.cos(a)+.19,r()*2-1).multiplyScalar(2.7+r()*3)
        sh.scale.setScalar(.44+r()*.94)
        shards.push(t=>{sh.position.copy(vel).multiplyScalar(t+.045);sh.position.y-=t*t*7;sh.rotation.set(t*9+a,t*8,t*4+a);sh.visible=t<.54})
      }
    }
    // Directional sparks, short splinters and spray. Each streak is a tapered ribbon.
    for(let k=0;k<3;k++){
      let n=[186,570,1200][k],geo=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(9*n),3)
      geo.setAttribute('position',pos)
      let mat=new T.MeshBasicMaterial({color:[0xff9329,0xffdd7f,0x94edff][k],side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
      mat.color.multiplyScalar([4.2,2.1,1.54][k])
      let o=new T.Mesh(geo,mat);o.frustumCulled=false;g.add(o)
      let data=Array.from({length:n},(_,i)=>{
        let a=r()*tau,s=1.71+Math.pow(r(),1.5)*(k===0?13:10),x=Math.cos(a)*s,y=Math.sin(a)*s+1.2
        return [x,k===2?2.4+Math.abs(y)*1.02:y,(r()-.5)*s,r()*r()*.033+.005,.002+.004*r(),.65+r()*.62]})
      shards.push(t=>{
        mat.opacity=Math.max(0,1-t*(k===0?3.6:1.88))
        for(let i=0;i<n;i++){
          let [x,y,z,len,th,b]=data[i],dt=t*b,px=x*dt,py=y*dt-dt*dt*9.82-(k==2?p.y+.295:0),pz=z*dt
          if(k===2)py-=Math.abs(x)*.024
          let side=Math.atan2(y,x),dx=Math.sin(side)*th,dy=-Math.cos(side)*th
          if(k)len*=.164
          pos.setXYZ(i*3,px+dx,py+dy,pz)
          pos.setXYZ(i*3+1,px-dx,py-dy,pz)
          pos.setXYZ(i*3+2,px-x*len,py-y*len,pz-z*len)
        }
        pos.needsUpdate=true
      })
    }
    const flash=new T.PointLight(txt?0xff9936:0x65ffff,2.4,4.4,1.5);flash.position.set(.2,.42,.29);g.add(flash)
    const blast=shine(g,0,0,.45,txt?0xff8b12:0x6ef9ff,2.6,2.6)
    const flare=shine(g,0,0,.34,0xffbd50,3.72,.096)
    const vapour=shine(g,0,-.39,0,0x4ce8ff,2.7,.87,.36)
    const msg=txt?track(label(g,1.07,.39,.69,.41,.21,632,228,(c)=>{
      c.textAlign='center';c.shadowColor='#170e06';c.shadowBlur=25;c.font='bold 99px monospace';c.fillStyle='#ffdc88'
      c.fillText(txt.replace('◎ ',''),316,115);c.font='bold 53px serif';c.fillStyle='#fff6d2';c.fillText(txt.includes('◎')?'金 核  ×2':'稳 控',316,195)
    },true)):null
    run(g,.785,u=>{
      let t=.785*u
      shards.forEach(f=>f(t))
      flash.intensity=Math.max(0,3.8-t*13);blast.material.opacity=Math.max(0,.89-3*t)
      flare.material.opacity=Math.max(0,.81-3*t);vapour.material.opacity=(1-u)*.38
      if(msg){msg.position.set(-1.36,.39+u*.92,.22);msg.quaternion.copy(w.camera.quaternion);msg.material.opacity=clamp((u-.044)*11,0,1)*clamp(3-3*u,0,1)}
    })
    fx.u.swell.value.set(p.x,p.z,0,1)
  }
  function toss(kind, p, land) {
    const g = group(),
      o = create(kind, g),
      start = rig.localToWorld(new V(0, 0, -0.52))
    const trail = lines(g, 32, kind === 'anchor' ? 0xffb533 : 0x4fffae, 0.74)
    function point(u) {
      return start
        .clone()
        .lerp(p, u)
        .add(new V(0, 5 * u * (1 - u), 0))
    }
    run(g, 0.72, (u) => {
      o.position.copy(point(u))
      o.rotation.x = 2 * tau * u
      trail.fill((k) => point(u * (0.7 + k * 0.3)).toArray())
      if (u >= 1) {
        burst(p, '', 23)
        land()
      }
    })
  }
  function dome(p) {
    const g = group()
    g.position.copy(p)
    create('anchor', g)
    const { map } = painted(768, 384, (c) => {
      c.fillStyle = '#9b6423'
      c.fillRect(0, 0, 768, 384)
      c.strokeStyle = '#ffdc87'
      c.lineWidth = 2
      for (let i = -1; i < 18; i++)
        for (let j = 0; j < 9; j++) {
          c.beginPath()
          for (let k = 0; k <= 6; k++)
            c.lineTo(
              48 * i + 32 * Math.cos((k * pi) / 3),
              55.4256 * (j + (i & 1) * 0.5) + 32 * Math.sin((k * pi) / 3),
            )
          c.stroke()
        }
    })
    const shell = new T.Mesh(
      new T.SphereGeometry(2.55, 48, 24, 0, tau, 0, pi / 2),
      new T.MeshPhysicalMaterial({
        map,
        transparent: true,
        opacity: 0.51,
        transmission: 0.55,
        ior: 1.18,
        roughness: 0.12,
        thickness: 0.27,
        depthWrite: false,
        emissive: 0xffb648,
        emissiveMap: map,
        emissiveIntensity: 1.2,
      }),
    )
    track(shell)
    g.add(shell)
    run(g, 4.2, (u) => {
      shell.scale.setScalar(Math.min(1, u * 8))
      shell.material.opacity = Math.min(0.52, (1 - u) * 4)
    })
  }
  function beacon(p) {
    const g = group()
    g.position.copy(p)
    const b = create('beacon', g)
    shine(b, 0, 0.19, 0.12, 0x31ffad, 2, 0.54, 0.94)
    const q = Array.from({ length: 5 }, () => lines(g, 86, 0x5affbd, 0.62))
    fx.u.whirl.value.set(p.x, p.z, 1)
    run(g, 6, (u) => {
      b.rotation.y = u * 28
      q.forEach((l, i) =>
        l.fill((k) => {
          let a = k * 6 + (i * tau) / 5 + u * 24
          return [0.2 * k + 2.22 * k * Math.cos(a), 0.04, 2.22 * k * Math.sin(a)]
        }),
      )
      if (u >= 1) fx.u.whirl.value.z = 0
    })
  }
  const zone = group(),
    circles = [0, 1, 2].map(() => lines(zone, 125, 0x1dffcf, 0.84))
  const ztag = track(
    label(
      zone,
      1.05,
      0.58,
      -1.21,
      0.22,
      0.77,
      256,
      144,
      (c) => {
        c.font = 'bold 115px monospace'
        c.fillStyle = '#7cffd8'
        c.textAlign = 'center'
        c.fillText('×2', 128, 110)
      },
      true,
    ),
  )
  function update(dt, s) {
    const sw = fx.u.swell.value
    sw.z += dt
    sw.w = Math.max(0, sw.w - dt * 0.55)
    for (let i = events.length - 1; i >= 0; i--) {
      let e = events[i]
      e.t += dt
      e.fn(Math.min(1, e.t / e.d))
      if (e.t >= e.d) {
        free(e.g)
        events.splice(i, 1)
      }
    }
    zone.visible = s.multi && s.armed
    if (zone.visible) {
      zone.position.set(s.zone, -0.264, -6.1)
      circles.forEach((q, i) =>
        q.fill((u) => {
          let a = tau * u + i * 2 + s.t * (i + 1),
            r = 1.38 + i * 0.13 + 0.035 * Math.sin(a * 6 + s.t)
          return [r * Math.cos(a), 0.024, r * Math.sin(a)]
        }),
      )
      ztag.quaternion.copy(w.camera.quaternion)
    }
  }
  function reset() {
    events.length = 0
    for (let g of all) if (g !== zone) free(g)
    fx.u.swell.value.w = fx.u.whirl.value.z = 0
    zone.visible = false
  }
  return {
    target,
    beam,
    burst,
    toss,
    anchor: dome,
    beacon,
    update,
    reset,
    dispose() {
      reset()
      free(zone)
    },
  }
}
