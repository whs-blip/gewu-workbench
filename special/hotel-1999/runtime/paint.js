import * as T from './three.js'
const {N}=T,{Fn,uniform,vec2,vec3,vec4,float,texture,uv,mix,normalize,dot,attribute,normalWorld,positionWorld,cameraPosition,smoothstep}=N
export async function studio(canvas,force=false){
 const r=new T.WebGPURenderer({canvas,forceWebGL:force,antialias:false,alpha:false})
 await r.init()
 const backend=r.backend.isWebGPUBackend?'WebGPU':'WebGL2'
 const [pigment,knife,paris,mer,nuit]=await Promise.all(['pigment','knife','paris','mer','nuit'].map(x=>new T.TextureLoader().loadAsync(new URL(x+'.webp',import.meta.url).href)))
 for(let m of [pigment,knife]){m.wrapS=m.wrapT=T.RepeatWrapping;m.anisotropy=2}
 for(let m of [paris,mer])m.colorSpace=T.SRGBColorSpace
 const clock=uniform(0),floor=uniform(0),memory=uniform(0),strength=uniform(.92),brush=uniform(2.45),raw=uniform(0),pixel=uniform(new T.Vector2()),halo=uniform(1),oval=uniform(0),door=uniform(0),split=uniform(-1)
 const oil=new T.MeshBasicNodeMaterial({side:T.DoubleSide})
 oil.colorNode=Fn(()=>{
   const P=positionWorld,V=normalize(cameraPosition.sub(P)),q=uv(),rough=texture(knife,q).xy.sub(.5).mul(strength)
   const b=normalize(normalWorld.add(vec3(rough.x,rough.y,rough.x.mul(-.65)).mul(.56))), orig=attribute('tint','vec3'),metal=attribute('spec','float'), facing=dot(b,V).abs()
   const stain=texture(pigment,q).rgb.sub(.595).mul(1.29).add(texture(pigment,q.mul(.39)).rgb.sub(.59).mul(.83)).mul(strength)
   const glint=dot(N.reflect(V.negate(),b),normalize(vec3(-.5,.77,.26))).abs().pow(14).mul(.7).add(facing.oneMinus().pow(3).mul(.54))
   const f=P.y.sub(8.8),mask=smoothstep(8.8,8.94,P.y).mul(smoothstep(12.7,12.9,P.y).oneMinus()).mul(smoothstep(6.9,9.2,P.z))
   let bars=smoothstep(-.28,.34,f.mul(24).add(P.z.mul(7)).add(P.x.mul(2)).add(clock.mul(.8).sin().mul(.6)).sin()).mul(mask)
   const gap=P.z.sub(5.5),bounce=gap.pow2().add(P.x.pow2()).mul(1.8).add(1).reciprocal().mul(door)
   const light=orig.mul(stain.add(1)).mul(rough.x.sub(rough.y).mul(.58).add(1)).add(glint.mul(metal).mul(vec3(.61,.426,.237)))
     .add(vec3(.02,.275,.128).mul(bars).mul(orig.r.add(.156))).add(vec3(.24,.107,.032).mul(bounce))
   const clay=vec3(.65,.66,.67).mul(dot(normalWorld,vec3(.39,.79,-.44)).mul(.47).add(.82)).add(glint.mul(.46))
   // Warm highlights fall away from the cab. A lower pool sits on the scuffed lobby floor.
   const locus=P.x.mul(.78).pow2().add(P.z.sub(.75).mul(.45).pow2()).add(P.y.sub(1.04).mul(.54).pow2())
   const theatre=smoothstep(3.68,4.41,P.y).oneMinus()
   const fall=locus.add(1).reciprocal().mul(theatre)
   const alcove=light.mul(mix(vec3(.785,.82,.871),vec3(.676,.771,.755),theatre)).add(light.mul(fall).mul(vec3(.81,.376,.125)))
   const reflection=vec3(.71,.36,.112).mul(fall).mul(smoothstep(.026,.094,P.y).oneMinus()).mul(stain.x.mul(1.33).add(.72))
   let c=mix(alcove.add(reflection),clay,raw.max(N.step(N.screenUV.x,split))).max(.003)
   return c.mul(c)
 })()
 const rt=new T.RenderTarget(32,32,{type:T.UnsignedByteType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 rt.texture.colorSpace=T.SRGBColorSpace
 const post=new T.MeshBasicNodeMaterial({depthTest:false,depthWrite:false})
 post.fragmentNode=Fn(()=>{
   const q=uv(),d=pixel,lm=vec3(.25,.6,.15)
   const tex=(p,level=0)=>texture(rt.texture,p).level(level).rgb
   const Y=p=>dot(tex(q.add(d.mul(p))),lm)
   const gx=Y(vec2(1,0)).sub(Y(vec2(-1,0))),gy=Y(vec2(0,1)).sub(Y(vec2(0,-1)))
   const n=normalize(vec2(gx.add(.0001),gy.add(.0001))),u=vec2(n.y,n.x.negate()).mul(d).mul(brush),v=n.mul(d).mul(brush).mul(.58)
   const base=tex(q),sum=vec3(0).toVar(),weight=float(0).toVar()
   for(let a of [-1,1])for(let b of [-1,1]){
     const dx=u.mul(a),dy=v.mul(b),s=[base,tex(q.add(dx)),tex(q.add(dy)),tex(q.add(dx).add(dy)),tex(q.add(dx.mul(.47)).add(dy.mul(.56)))]
     const mean=s.reduce((x,y)=>x.add(y)).div(5),variance=s.map(x=>dot(x.sub(mean),lm).pow2()).reduce((x,y)=>x.add(y)).div(5)
     const w=variance.mul(540).add(1).pow(-2)
     sum.addAssign(mean.mul(w));weight.addAssign(w)
   }
   let mixAmt=N.step(split,q.x).mul(smoothstep(0,.16,brush))
   const light=tex(q,4).mul(.6).add(tex(q,6).mul(.48))
   const bloom=light.mul(light).mul(halo).mul(.63).mul(vec3(.82,.5,.31))
   let s=mix(base,sum.div(weight),mixAmt.mul(.68)).add(bloom.mul(mixAmt).mul(.846)).max(0)
   const warm=light.r.sub(light.b.mul(.874)).max(0)
   const black=vec3(.006,.014,.02)
   const silver=smoothstep(11.39,13.19,floor)
   const dyes=mix(vec3(.99,.965,.899),vec3(.85,.921,.996),silver)
   const halo2=tex(q,5).mul(vec3(.159,.078,.041)).mul(warm).mul(halo)
   const stock=s.mul(.939).add(tex(q,2).mul(.061)).max(.0001).pow(1.127).mul(dyes).add(halo2)
   s=mix(s,stock,memory.mul(mixAmt))
   let blur=vec3(0)
   for(let k=0;k<8;k++)blur=blur.add(tex(q.add(vec2(Math.sin(k*.7854)*4,Math.cos(k*.7854)*10).mul(d)),2))
   s=mix(s,blur.mul(.125),oval.mul(smoothstep(.16,.46,q.sub(.5).length())).mul(.74))
   const vignette=dot(q.sub(.5),q.sub(.5)).mul(-1.055).add(1.021)
   let grain=N.fract(N.sin(dot(q.div(d),vec2(12.9898,78.233))).mul(43758.54)).sub(.5).mul(.033)
   let out=s.max(.0001).pow(.54).mul(vignette).add(vec3(.011,.021,.026)).add(grain.mul(mixAmt))
   return vec4(out.mul(out),1)
 })()
 const quad=new T.QuadMesh(post)
 const size=(w,h)=>{w=Math.round(w);h=Math.round(h);if(canvas.width!==w||canvas.height!==h||rt.width!==w){r.setSize(w,h,false);rt.setSize(w,h);pixel.value.set(1/w,1/h)}}
 const render=(scene,cam,state,opt={})=>{
   let mode=opt.mode||0
   strength.value=mode===2?0:opt.strength??.95;brush.value=mode?0:opt.radius??2.7
   raw.value=mode===2?1:0;clock.value=state.t;floor.value=state.y;memory.value=opt.cut?0:(mode===0?1:0);door.value=state.d[state.i];split.value=opt.split??-1
   halo.value=opt.halo??1;oval.value=opt.oval||0
   r.setRenderTarget(rt);r.render(scene,cam);r.setRenderTarget(null);quad.render(r)
 }
 return {r,oil,clock,paris,mer,nuit,pigment,backend,size,render,dispose(){for(let a of [rt,oil,post,pigment,knife,paris,mer,nuit])a.dispose();return r.dispose()}}
}
