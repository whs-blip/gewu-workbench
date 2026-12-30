import * as T from '../three.js'
const {N}=T
const {attribute,normalWorld,positionLocal,positionWorld,cameraPosition,Fn,vec2,vec3,vec4,uv,texture,float,uniform,smoothstep,dot,normalize,mix}=N
// TSL variant for the opt-in WebGPU projection. Use the same bones and cloth uniforms.
export function tailor(actor){
 const table=new Map()
 actor.traverse(o=>{
   const ref=o.material
   if(!ref?.isShaderMaterial)return
   if(!table.has(ref)){
      let m=new T.MeshBasicNodeMaterial({side:T.DoubleSide})
      const {ink,light,glint,tick,swing}=ref.uniforms
      let tm=uniform(0),force=uniform(0),sky=uniform(light.value),rim=uniform(glint.value)
      m.positionNode=Fn(()=>{
        const p=positionLocal,f=attribute('hem','float')
        let x=force.mul(.18).add(p.z.mul(18).add(tm.mul(2.4)).sin().mul(.011))
        let z=force.mul(p.x.mul(13).sin()).add(p.x.mul(39).add(tm.mul(2)).cos().mul(.008))
        return p.add(vec3(x,0,z).mul(f))
      })()
      m.colorNode=Fn(()=>{
        const tr=attribute('prof','vec3'),V=normalize(cameraPosition.sub(positionWorld)),n=normalize(normalWorld)
        let base=mix(texture(ink.value,uv()).rgb,texture(ink.value,tr.xy).rgb,tr.z)
        base=mix(base,vec3(.24,.188,.103),smoothstep(.028,.105,base.r.sub(base.b).abs()).oneMinus().mul(smoothstep(.13,.4,base.r)))
        let k=dot(n,normalize(vec3(.73,1,-.32))).max(0),rimLight=dot(V,n).abs().oneMinus().max(0).pow(3.2)
        let f=base.mul(sky).mul(k.mul(.375).add(.71)).add(rim.mul(rimLight.mul(.39).add(smoothstep(.1,.85,n.y).mul(.042))).mul(k.mul(.54).add(.46)))
        return f.mul(1.13).max(.0001).pow(1.98)
      })()
      table.set(ref,{m,update:()=>{tm.value=tick.value;force.value=swing.value}})
   }
   o.material=table.get(ref).m
 })
 return ()=>{for(let o of table.values())o.update()}
}
export function emulsion(rt,knife){
 const px=uniform(new T.Vector2(1,1)),amount=uniform(1),time=uniform(0)
 const lens=new T.MeshBasicNodeMaterial({depthTest:false,depthWrite:false})
 lens.fragmentNode=Fn(()=>{
   const q=uv(),u=q.sub(.5),W=vec3(.299,.587,.114)
   const paint=texture(knife,vec2(q.x,q.y.oneMinus())).rg.sub(.5)
   const p=q.add(paint.mul(px).mul(1.24).mul(amount))
   const tex=p=>texture(rt.texture,p).level(0).rgb
   const Y=(x,y)=>dot(tex(p.add(vec2(x,y).mul(px))),W)
   const normal=normalize(vec2(Y(1,0).sub(Y(-1,0)).add(.0001),Y(0,1).sub(Y(0,-1)).add(.0001)))
   const U=vec2(normal.y,normal.x.negate()).mul(px).mul(1.91),V=normal.mul(px).mul(.913)
   const base=tex(p),total=vec3(0).toVar(),count=float(0).toVar()
   for(let i of [-1,1])for(let j of [-1,1]){
      const d=U.mul(i),e=V.mul(j)
      const sector=[base,tex(p.add(d)),tex(p.add(e)),tex(p.add(d).add(e)),tex(p.add(d.mul(.57)).add(e.mul(.44)))]
      const mean=sector.reduce((a,b)=>a.add(b)).div(5)
      const variance=sector.map(v=>dot(v.sub(mean),W).pow2()).reduce((a,b)=>a.add(b)).div(5)
      const wt=variance.mul(497).add(1).pow(-2)
      count.addAssign(wt);total.addAssign(mean.mul(wt))
   }
   let col=mix(base,total.div(count),amount.mul(.571))
   let haze=vec3(0)
   for(let i of [-1,1])for(let j of [-1,1])haze=haze.add(tex(p.add(px.mul(vec2(i*4.41,j*2.44)))))
   col=col.add(haze.mul(.25).sub(.31).max(0).mul(vec3(.22,.108,.05)).mul(amount))
   let stock=col.mul(dot(u,u).mul(.535).mul(amount).oneMinus()).add(vec3(.001,.003,.0041)).max(0).pow(.463)
   let grain=N.fract(N.fract(dot(q.div(px).add(time.mul(12).floor().mul(.093)),vec2(.06711,.005838))).mul(52.982)).sub(.5)
   stock=mix(stock,stock.mul(stock.mul(-.045).add(1.077)).sub(.018),amount)
   stock=stock.add(grain.mul(.019).add(paint.x.sub(paint.y).mul(.039)).mul(amount))
   return vec4(stock.mul(stock),1)
 })()
 const quad=new T.QuadMesh(lens)
 return {render(r,w,h,t,mode){px.value.set(1/w,1/h);time.value=t;amount.value=mode?0:1;quad.render(r)},dispose(){lens.dispose();quad.geometry.dispose()}}
}
