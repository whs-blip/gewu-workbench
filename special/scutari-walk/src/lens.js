import * as T from 'three'
export const defaults = { volume: 0.68, bloom: 0.29, dust: 0.53, vignette: 0.43 }
const V = 'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'
function program(kind, o) {
  let f =
    'varying vec2 v;uniform sampler2D src,dep,beam,blurred,mask;uniform vec2 px;uniform vec3 origin,fwd,right,up;uniform float volume,bloom,vignette;void main(){vec3 a=vec3(0.);'
  if (kind === 'beam')
    f += `
 float edge=6./(150.-149.96*texture2D(dep,v).x);
 vec3 ray=fwd+(v.x*2.-1.)*right+(v.y*2.-1.)*up;
 float jit=fract(sin(dot(gl_FragCoord.xy,vec2(12.989,78.233)))*43758.5);
 for(int i=0;i<20;i++){
 float t=min(edge,30.)*(float(i)+jit)/20.;
 vec3 p=origin+ray*t;
 float b=p.y+(3.55-p.x)*.81;
 float z=p.z+2.43+(3.55-p.x)*.39;
 float m=texture2D(mask,vec2(z*.2+.5,b/11.)).r;
 float k=1.+1.7*exp(-abs(p.z+63.)*.41);
 a+=vec3(.91,.955,1.)*m*exp(-.106*t)*k*min(edge,30.)*.0064;
 }`
  if (kind === 'blur')
    f += `for(int x=-2;x<3;x++)for(int y=-2;y<3;y++){
 vec3 q=texture2D(src,v+vec2(float(x),float(y))*px*3.2).rgb;
 a+=min(q,vec3(5.))*smoothstep(1.1,2.5,max(q.r,max(q.g,q.b)))*.04;}`
  if (kind === 'final') {
    f += 'a=texture2D(src,v).rgb;'
    if (o.volume) f += 'a+=volume*texture2D(beam,v).rgb;'
    if (o.bloom) f += 'a+=bloom*texture2D(blurred,v).rgb;'
    if (o.vignette) f += 'a*=1.-smoothstep(.17,.76,length(v-.5))*vignette;'
  }
  return f + 'gl_FragColor=vec4(a,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'
}
export function lens(renderer, lib, N, scene, camera, mask) {
  const gpu = !!N,
    RT = gpu ? T.RenderTarget : T.WebGLRenderTarget
  const make = (depthBuffer = false) => new RT(4, 4, { type: T.HalfFloatType, depthBuffer })
  const hdr = make(true),
    beam = make(),
    blurred = make()
  hdr.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType)
  const options = { ...defaults },
    u = {}
  for (let [name, v] of Object.entries({
    ...options,
    origin: new T.Vector3(),
    right: new T.Vector3(),
    up: new T.Vector3(),
    fwd: new T.Vector3(),
    px: new T.Vector2(),
  }))
    u[name] = gpu ? N.uniform(v) : { value: v }
  const screen = new T.Scene(),
    ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.MeshBasicMaterial())
  screen.add(quad)
  quad.frustumCulled = false
  quad.material.dispose()
  const passes = new Map()
  let tier = 'high',
    active = 0
  function pass(type, target) {
    const key =
      type === 'final' ? type + [+!!options.bloom, +!!options.volume, +!!options.vignette].join('') : type
    let mat = passes.get(key)
    if (!mat) {
      if (!gpu)
        mat = new T.ShaderMaterial({
          vertexShader: V,
          fragmentShader: program(type, options),
          uniforms: {
            ...u,
            src: { value: hdr.texture },
            dep: { value: hdr.depthTexture },
            mask: { value: mask },
            beam: { value: beam.texture },
            blurred: { value: blurred.texture },
          },
          depthTest: false,
          depthWrite: false,
        })
      else {
        const {
          texture,
          screenUV: uv,
          vec2,
          vec3,
          vec4,
          smoothstep,
          length,
          exp,
          abs,
          max,
          min,
          fract,
          sin,
          dot,
        } = N
        mat = new lib.MeshBasicNodeMaterial()
        mat.fog = mat.depthTest = mat.depthWrite = false
        let a = vec3(0)
        if (type === 'beam') {
          const edge = min(texture(hdr.depthTexture, uv).r.mul(-149.96).add(150).reciprocal().mul(6), 30)
          const ray = u.fwd.add(u.right.mul(uv.x.mul(2).sub(1))).add(u.up.mul(uv.y.mul(-2).add(1)))
          const jit = fract(sin(dot(uv, vec2(1341, 5219))).mul(43758.5))
          for (let i = 0; i < 20; i++) {
            const t = edge.mul(jit.add(i)).div(20),
              p = u.origin.add(ray.mul(t)),
              x = p.x.negate().add(3.55)
            const b = p.y.add(x.mul(0.81)),
              z = p.z.add(2.43).add(x.mul(0.39))
            const m = texture(mask, vec2(z.mul(0.2).add(0.5), b.div(11))).r
            const k = exp(abs(p.z.add(63)).mul(-0.41))
              .mul(1.7)
              .add(1)
            a = a.add(
              vec3(0.91, 0.955, 1)
                .mul(m)
                .mul(exp(t.mul(-0.106)))
                .mul(k)
                .mul(edge)
                .mul(0.0064),
            )
          }
        } else if (type === 'blur') {
          for (let x = -2; x <= 2; x++)
            for (let y = -2; y <= 2; y++) {
              const q = texture(hdr.texture, uv.add(vec2(x, y).mul(u.px).mul(3.2))).rgb
              a = a.add(
                min(q, vec3(5))
                  .mul(smoothstep(1.1, 2.5, max(q.r, max(q.g, q.b))))
                  .mul(0.04),
              )
            }
        } else {
          a = texture(hdr.texture, uv).rgb
          if (options.bloom) a = a.add(texture(blurred.texture, uv).rgb.mul(u.bloom))
          if (options.volume) a = a.add(texture(beam.texture, uv).rgb.mul(u.volume))
          if (options.vignette)
            a = a.mul(
              smoothstep(0.17, 0.76, length(uv.sub(0.5)))
                .mul(u.vignette)
                .oneMinus(),
            )
        }
        mat.colorNode = vec4(a, 1)
      }
      passes.set(key, mat)
    }
    quad.material = mat
    renderer.setRenderTarget(target)
    renderer.render(screen, ortho)
    active++
  }
  // Snapshot only calls whose drawable belongs to the world, excluding the automatic WebGPU output triangle.
  const counters = { drawCalls: 0, triangles: 0 }
  let counting = false
  const original = renderer.info.update
  if (gpu)
    renderer.info.update = function (obj, n, instances) {
      const a = this.render.drawCalls,
        b = this.render.triangles
      original.call(this, obj, n, instances)
      if (counting) {
        let owner = obj
        while (owner.parent) owner = owner.parent
        if (owner === scene) {
          counters.drawCalls += this.render.drawCalls - a
          counters.triangles += this.render.triangles - b
        }
      }
    }
  function draw() {
    const post = tier !== 'low' && !!(options.volume || options.bloom || options.vignette)
    renderer.setRenderTarget(post ? hdr : null)
    renderer.info.reset()
    active = 0
    counters.drawCalls = counters.triangles = 0
    counting = true
    renderer.render(scene, camera)
    counting = false
    const { calls, triangles } = renderer.info.render
    if (post) {
      for (const k in options) u[k].value = options[k]
      if (options.volume) {
        const a = Math.tan((camera.fov * Math.PI) / 360)
        u.origin.value.copy(camera.position)
        u.right.value.set(a * camera.aspect, 0, 0).applyQuaternion(camera.quaternion)
        u.up.value.set(0, a, 0).applyQuaternion(camera.quaternion)
        camera.getWorldDirection(u.fwd.value)
        pass('beam', beam)
      }
      if (options.bloom) pass('blur', blurred)
      pass('final', null)
    }
    return {
      drawCalls: gpu ? counters.drawCalls : calls,
      triangles: gpu ? counters.triangles : triangles,
      activeOpticsPasses: active,
    }
  }
  function resize(w, h, t) {
    tier = t
    if (t === 'low') return
    hdr.setSize(w, h)
    u.px.value.set(1 / w, 1 / h)
    for (let r of [beam, blurred]) r.setSize(Math.ceil(w / 4), Math.ceil(h / 4))
  }
  function dispose() {
    if (gpu) renderer.info.update = original
    for (let m of passes.values()) m.dispose()
    for (let t of [hdr, beam, blurred]) t.dispose()
    quad.geometry.dispose()
  }
  return { draw, resize, options, dispose }
}
