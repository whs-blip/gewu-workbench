import * as T from 'three'
const waterY = -0.31
export const defaults = {
  drops: 0.19,
  vignette: 0.48,
  dispersion: 0.08,
  bloom: 0.26,
  volume: 0.41,
  lightning: 0.3,
}
const vtx = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'
const waterFS = `
varying vec3 world;
uniform sampler2D mirrorMap;
uniform vec2 resolution;
uniform vec4 swell;
uniform vec3 whirl;
uniform float phase,calm,quality;
float hash(vec2 p){return fract(sin(dot(p,vec2(35.67,78.13)))*47381.67);}
float waterN(vec2 p){vec2 f=fract(p);f=f*f*(3.-2.*f);vec2 v=floor(p);
 return mix(mix(hash(v),hash(v+vec2(1,0)),f.x),mix(hash(v+vec2(0,1)),hash(v+1.),f.x),f.y);}
void main(){
 vec2 p=world.xz,uv=gl_FragCoord.xy/resolution;uv.x=1.-uv.x;
 vec2 q=p*2.9;float age=fract(hash(floor(q))+phase*1.55);
 vec2 cell=fract(q)-.5;float rain=sin((length(cell)-age*.43)*64.)*exp(-abs(length(cell)-age*.43)*31.)*(1.-age);
 vec2 B=p-whirl.xy;float d=length(B);
 float spiral=sin(d*17.+atan(B.y,B.x)*4.+phase*5.)*max(0.,1.-d/3.)*whirl.z;
 float r=length(p-swell.xy)-swell.z*2.25;
 float ripple=sin(r*19.)*exp(-abs(r)*3.)*swell.w;
 vec2 wave=vec2(sin(dot(p,vec2(6.,11.))+phase*2.),cos(dot(p,vec2(-3.,17.))+phase*3.));
 wave+=.55*vec2(sin(dot(p,vec2(21.,18.))-phase*2.7),cos(dot(p,vec2(-7.,32.))-phase*3.6));
 wave+=.34*vec2(cos(p.x*47.+p.y*20.+phase*5.),sin(p.x*37.-p.y*66.+phase*6.));
 vec2 b=p*vec2(3.,7.)-vec2(.31,1.5)*phase;
 wave=wave*.23+vec2(waterN(b),waterN(b*.67+46.))*1.7-.85;
 wave+=vec2(waterN(b*2.6),waterN(b*2.6+16.))-.5;
 wave+=vec2(waterN(b*7.3),waterN(b*7.3+19.))*.54-.27;
 wave=(wave+rain*1.14+ripple*2.3+spiral*2.)*calm;
 vec3 N=normalize(vec3(wave.x*.074,1.,wave.y*.105)),V=normalize(cameraPosition-world);
 float F=.02+.98*pow(1.-clamp(dot(V,N),0.,1.),5.);
 vec3 col=vec3(.0015,.016,.022)+vec3(.004,.019,.025)*max(0.,wave.y);
 vec3 R=reflect(-V,N);
 if(quality>0.){
  vec3 refl=texture2D(mirrorMap,clamp(uv+wave*vec2(.009,.034),.001,.999)).rgb;
  col=mix(col,refl,.39+.52*F);
 }else col+=vec3(.03,.15,.18)*F;
 for(int i=0;i<4;i++){
  vec3 L=vec3(-9.15+float(i)*6.1,2.46,-11.08)-world;
  col+=vec3(1.,.44,.09)*pow(max(0.,dot(R,normalize(L))),237.)*.41;
 }
 float pier=length(vec2(abs(mod(p.x,6.1)-3.05),p.y+12.));
 float foam=1.-smoothstep(.56,1.48,pier+.15*wave.y);
 col+=vec3(.25,.5,.5)*(foam*(.3+.26*wave.x)+.18*abs(ripple)+.034*abs(rain))+vec3(.04,.87,.61)*pow(max(0.,spiral),2.);
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`
function glPost(type, flags) {
  let prefix =
    'varying vec2 v;uniform sampler2D inputMap,depthMap,b0,b1,b2,shaft;uniform vec2 px;uniform vec3 source;uniform float phase,drops,vignette,dispersion,volume,bloom,lightning;'
  let frag
  if (type == 'volume')
    frag = `vec2 delta=(source.xy-v)/16.;float acc=0.;vec2 q=v;
 for(int k=0;k<16;k++){q+=delta;float depth=texture2D(depthMap,q).r;
 float z=.035*90./max(90.-depth*89.965,.001);
 acc+=smoothstep(7.,13.,z)*exp(-length(q-source.xy)*15.)*.0625;}
 float cone=exp(-abs(v.x-source.x+.16*(v.y-source.y))*10.)*smoothstep(-.18,.14,source.y-v.y);
 gl_FragColor=vec4(vec3(.28,.74,.84)*acc*cone*source.z+vec3(1.,.51,.16)*acc*.085,1.);`
  else if (type.startsWith('blur'))
    frag =
      `vec3 a=vec3(0.);
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
 vec3 s=texture2D(inputMap,v+vec2(float(i),float(j))*px*1.65).rgb;
 ` +
      (type == 'blur0' ? 's*=smoothstep(.87,2.25,max(s.r,max(s.g,s.b)));' : '') +
      `
 float w=(i==0&&j==0)?.25:(i==0||j==0)?.125:.0625;
 a+=min(s,vec3(8.))*w;}gl_FragColor=vec4(a,1.);`
  else
    frag =
      'vec2 uv=v;' +
      (flags.drops
        ? `vec2 grid=uv*vec2(16.,8.);grid.y+=phase*.37;
 float n=fract(sin(dot(floor(grid),vec2(7.51,91.13)))*7124.);
 vec2 local=fract(grid)-.5;local.x+=(n-.5)*.55;local.y+=.19*sin(n*45.+phase);
 float lens=(1.-smoothstep(.017,.073,length(local*vec2(1.,.54))))*step(.67,n);
 uv-=local*drops*lens*.57;`
        : '') +
      'vec3 c=texture2D(inputMap,uv).rgb;' +
      (flags.dispersion
        ? 'vec2 ab=(v-.5)*dispersion*.007;c.r=texture2D(inputMap,uv+ab).r;c.b=texture2D(inputMap,uv-ab).b;'
        : '') +
      (flags.bloom
        ? 'c+=bloom*(texture2D(b0,uv).rgb*.24+texture2D(b1,uv).rgb*.37+texture2D(b2,uv).rgb*.61);'
        : '') +
      (flags.volume ? 'c+=texture2D(shaft,uv).rgb*volume;' : '') +
      (flags.vignette ? 'c*=1.-vignette*smoothstep(.15,.8,length(v-.5));' : '') +
      (flags.lightning ? 'c+=lightning*vec3(.13,.29,.42)*pow(max(0.,sin(phase*.49)*cos(phase*7.)),55.);' : '') +
      'gl_FragColor=vec4(min(c,vec3(30.)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n'
  return prefix + 'void main(){' + frag + '}'
}
export function optics(renderer, lib, N, scene, camera, skipMirror = []) {
  const gpu = !!N,
    options = { ...defaults },
    mirrorCam = new T.PerspectiveCamera()
  const RT = gpu ? T.RenderTarget : T.WebGLRenderTarget
  const rt = (depth = false) => new RT(4, 4, { type: T.HalfFloatType, depthBuffer: depth })
  const hdr = rt(true),
    mirror = rt(true),
    shaft = rt(),
    blur = [rt(), rt(), rt()]
  hdr.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType)
  let tier = 'med',
    signature = '',
    active = 0,
    reflections = 0
  const u = {},
    U = (key, value) => (u[key] = gpu ? N.uniform(value) : { value })
  for (const [k, v] of Object.entries({
    ...options,
    phase: 0,
    calm: 1,
    quality: 1,
    resolution: new T.Vector2(),
    swell: new T.Vector4(0, 0, 0, 0),
    whirl: new T.Vector3(0, 0, 0),
    source: new T.Vector3(),
  }))
    U(k, v)
  u.mirrorMap = { value: mirror.texture }
  function waterMaterial() {
    if (!gpu)
      return new T.ShaderMaterial({
        uniforms: u,
        vertexShader:
          'varying vec3 world;void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}',
        fragmentShader: waterFS,
      })
    const {
      vec2,
      vec3,
      vec4,
      positionWorld,
      cameraPosition,
      normalize,
      sin,
      cos,
      fract,
      floor,
      dot,
      exp,
      length,
      abs,
      screenUV,
      texture,
      mix,
      pow,
      max,
      atan,
    } = N
    const mat = new lib.MeshBasicNodeMaterial(),
      p = positionWorld.xz,
      t = u.phase
    const q = p.mul(2.9),
      age = fract(
        sin(dot(floor(q), vec2(35.67, 78.13)))
          .mul(47381.67)
          .fract()
          .add(t.mul(1.55)),
      )
    const ring = length(fract(q).sub(0.5)).sub(age.mul(0.43))
    const rain = sin(ring.mul(64))
      .mul(exp(abs(ring).mul(-31)))
      .mul(age.oneMinus())
    const B = p.sub(u.whirl.xy),
      D = length(B)
    const spiral = sin(D.mul(17).add(atan(B.y, B.x).mul(4)).add(t.mul(5)))
      .mul(max(0, D.div(3).oneMinus()))
      .mul(u.whirl.z)
    const r = length(p.sub(u.swell.xy)).sub(u.swell.z.mul(2.25)),
      ripple = sin(r.mul(19))
        .mul(exp(abs(r).mul(-3)))
        .mul(u.swell.w)
    const wave = sin(
      p
        .mul(vec2(6, 17))
        .add(p.yx.mul(vec2(11, -3)))
        .add(t.mul(2)),
    )
      .add(cos(p.mul(vec2(21, 32)).sub(t.mul(3))).mul(0.55))
      .add(sin(p.mul(vec2(47, 66)).add(t.mul(6))).mul(0.34))
      .add(rain.mul(2.7))
      .add(ripple.mul(2))
      .add(spiral.mul(2))
      .mul(u.calm)
    const normal = normalize(vec3(wave.x.mul(0.074), 1, wave.y.mul(0.105))),
      V = normalize(cameraPosition.sub(positionWorld))
    const F = pow(dot(V, normal).clamp().oneMinus(), 5).mul(0.98).add(0.02)
    let col = vec3(0.01, 0.06, 0.074).add(max(wave.y, 0).mul(vec3(0.012, 0.046, 0.053)))
    const reflected = texture(mirror.texture, screenUV.flipX().add(wave.mul(vec2(0.005, 0.012)))).rgb
    const pier = length(vec2(N.mod(p.x, 6.1).sub(3.05), p.y.add(12)))
    const foam = N.smoothstep(0.56, 1.48, pier.add(wave.y.mul(0.15))).oneMinus()
    col = mix(col, reflected, F.mul(0.54).add(0.43).mul(u.quality))
      .add(vec3(0.04, 0.87, 0.61).mul(pow(max(spiral, 0), 2)))
      .add(vec3(0.25, 0.5, 0.5).mul(foam.mul(0.42).add(abs(ripple).mul(0.18))))
    const bounce = N.reflect(V.negate(), normal)
    for (let i = 0; i < 4; i++) {
      const light = normalize(vec3(-9.15 + i * 6.1, 2.46, -11.08).sub(positionWorld))
      col = col.add(vec3(2.1, 0.924, 0.189).mul(pow(max(0, dot(bounce, light)), 125)))
    }
    mat.colorNode = vec4(col, 1)
    mat.fog = false
    return mat
  }
  const water = new T.Mesh(new T.PlaneGeometry(22, 36), waterMaterial())
  water.rotation.x = -Math.PI / 2
  water.position.set(0, waterY, -17.84)
  scene.add(water)
  const screen = new T.Scene(),
    ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.MeshBasicMaterial())
  quad.frustumCulled = false
  screen.add(quad)
  quad.material.dispose()
  const passes = new Map(),
    res = new T.Vector2()
  function pass(type, input, target) {
    let mat = passes.get(type)
    if (!mat) {
      if (!gpu) {
        let uniforms = {
          ...u,
          inputMap: { value: input.texture },
          depthMap: { value: hdr.depthTexture },
          px: { value: new T.Vector2() },
          shaft: { value: shaft.texture },
        }
        blur.forEach((b, i) => (uniforms['b' + i] = { value: b.texture }))
        mat = new T.ShaderMaterial({
          uniforms,
          vertexShader: vtx,
          fragmentShader: glPost(type, options),
          depthTest: false,
          depthWrite: false,
        })
      } else {
        const {
          texture,
          screenUV: uv,
          vec2,
          vec3,
          vec4,
          float,
          smoothstep,
          max,
          length,
          sin,
          fract,
          dot,
          floor,
          exp,
          abs,
          cos,
          pow,
        } = N
        mat = new lib.MeshBasicNodeMaterial()
        mat.depthTest = false
        mat.depthWrite = false
        mat.fog = false
        let col
        if (type.startsWith('blur')) {
          let sum = vec3(0)
          for (let i = -1; i <= 1; i++)
            for (let j = -1; j <= 1; j++) {
              let tap = texture(
                input.texture,
                uv.add(
                  vec2(i, j)
                    .mul(3 * 2 ** Number(type.at(-1)))
                    .div(u.resolution),
                ),
              ).rgb
              if (type === 'blur0') tap = tap.mul(smoothstep(0.87, 2.25, max(max(tap.r, tap.g), tap.b)))
              sum = sum.add(N.min(tap, vec3(8)))
            }
          col = sum.div(9)
        } else if (type === 'volume') {
          let a = float(0)
          for (let i = 0; i < 16; i++) {
            let q = N.mix(uv, u.source.xy, (i + 1) / 16),
              z = texture(hdr.depthTexture, q).r.mul(-89.965).add(90).reciprocal().mul(3.15)
            a = a.add(smoothstep(7, 13, z).mul(exp(length(q.sub(u.source.xy)).mul(-15))))
          }
          col = vec3(0.28, 0.74, 0.84)
            .mul(a.div(16))
            .mul(u.source.z)
            .mul(exp(abs(uv.x.sub(u.source.x)).mul(-10)))
        } else {
          let q = uv
          if (options.drops) {
            let g = uv.mul(vec2(16, 8)).sub(vec2(0, u.phase.mul(0.37))),
              n = fract(sin(dot(floor(g), vec2(7.51, 91.13))).mul(7124)),
              r = fract(g)
                .sub(0.5)
                .add(vec2(n.sub(0.5).mul(0.55), 0))
            q = q.sub(
              r
                .mul(u.drops)
                .mul(smoothstep(0.01, 0.084, length(r.mul(vec2(1, 0.54)))).oneMinus())
                .mul(N.step(0.67, n))
                .mul(0.57),
            )
          }
          col = texture(input.texture, q).rgb
          if (options.dispersion) {
            let d = uv.sub(0.5).mul(u.dispersion).mul(0.007)
            col = vec3(texture(input.texture, q.add(d)).r, col.g, texture(input.texture, q.sub(d)).b)
          }
          if (options.bloom)
            blur.forEach((b, i) => {
              col = col.add(texture(b.texture, q).rgb.mul(u.bloom).mul([0.24, 0.37, 0.61][i]))
            })
          if (options.volume) col = col.add(texture(shaft.texture, q).rgb.mul(u.volume))
          if (options.vignette)
            col = col.mul(
              smoothstep(0.15, 0.8, length(uv.sub(0.5)))
                .mul(u.vignette)
                .oneMinus(),
            )
          if (options.lightning)
            col = col.add(
              vec3(0.13, 0.29, 0.42)
                .mul(u.lightning)
                .mul(pow(max(0, sin(u.phase.mul(0.49)).mul(cos(u.phase.mul(7)))), 55)),
            )
        }
        mat.colorNode = vec4(col, 1)
      }
      passes.set(type, mat)
    }
    if (!gpu) mat.uniforms.px.value.set(1 / input.width, 1 / input.height)
    quad.material = mat
    renderer.setRenderTarget(target)
    renderer.render(screen, ortho)
    active++
  }
  function reflect() {
    const cam = mirrorCam,
      n = new T.Vector3(0, 1, 0)
    cam.coordinateSystem = camera.coordinateSystem
    cam.position.copy(camera.position)
    cam.position.y = waterY * 2 - cam.position.y
    cam.up.set(0, 1, 0).applyQuaternion(camera.quaternion).reflect(n)
    cam.lookAt(camera.getWorldDirection(new T.Vector3()).reflect(n).add(cam.position))
    cam.projectionMatrix.copy(camera.projectionMatrix)
    cam.updateMatrixWorld()
    const p = cam.projectionMatrix.elements
    p[8] *= -1
    const plane = new T.Plane(n, -waterY).applyMatrix4(cam.matrixWorldInverse)
    const clip = new T.Vector4(...plane.normal.toArray(), plane.constant)
    const q = new T.Vector4(
      (Math.sign(clip.x) + p[8]) / p[0],
      (Math.sign(clip.y) + p[9]) / p[5],
      -1,
      (1 + p[10]) / p[14],
    )
    clip.multiplyScalar((gpu ? 1 : 2) / clip.dot(q))
    p[2] = clip.x
    p[6] = clip.y
    p[10] = clip.z + (gpu ? 0 : 1) - 0.0005
    p[14] = clip.w
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
    water.visible = false
    camera.visible = false
    const hidden = []
    for (const o of skipMirror) {
      if (o && o.visible) {
        o.visible = false
        hidden.push(o)
      }
    }
    renderer.setRenderTarget(mirror)
    renderer.render(scene, cam)
    reflections++
    for (const o of hidden) o.visible = true
    water.visible = true
    camera.visible = true
  }
  function resize(level) {
    tier = level
    renderer.getDrawingBufferSize(res)
    u.resolution.value.copy(res)
    ;[hdr, mirror, shaft, ...blur].forEach((b, i) => {
      const f = [1, tier == 'high' ? 0.36 : 0.24, 0.22, 0.42, 0.22, 0.11][i]
      b.setSize(Math.max(1, Math.floor(res.x * f)), Math.max(1, Math.floor(res.y * f)))
    })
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
  function draw(t, explore, still) {
    u.phase.value = t
    u.calm.value = explore ? 0.28 : 1
    u.quality.value = tier == 'low' ? 0 : 1
    const source = new T.Vector3(0, 3.4, -13).project(camera)
    u.source.value.set(0.5 + 0.5 * source.x, 0.5 + (gpu ? -0.5 : 0.5) * source.y, source.z > 1 ? 0 : 1)
    for (const k in options) u[k].value = k == 'lightning' && still ? 0 : options[k]
    active = 0
    reflections = 0
    if (tier !== 'low') reflect()
    const post = tier !== 'low' && Object.values(options).some((v) => v > 0)
    renderer.setRenderTarget(post ? hdr : null)
    renderer.info.reset()
    counters.drawCalls = counters.triangles = 0
    counting = true
    renderer.render(scene, camera)
    counting = false
    const { calls, drawCalls, triangles } = renderer.info.render
    if (post) {
      const sig = Object.values(options)
        .map((v) => +!!v)
        .join('')
      if (signature !== sig) {
        passes.get('final')?.dispose()
        passes.delete('final')
        signature = sig
      }
      if (options.bloom) blur.forEach((b, i) => pass('blur' + i, i ? blur[i - 1] : hdr, b))
      if (options.volume) pass('volume', hdr, shaft)
      pass('final', hdr, null)
    }
    return {
      drawCalls: gpu ? counters.drawCalls : calls,
      triangles: gpu ? counters.triangles : triangles,
      activeOpticsPasses: active,
      mirrorPasses: reflections,
    }
  }
  return {
    options,
    u,
    draw,
    resize,
    dispose() {
      if (gpu) renderer.info.update = original
      ;[mirror, hdr, shaft, ...blur, ...passes.values(), quad.geometry].forEach((x) => x.dispose())
      mirror.texture.dispose()
    },
  }
}
