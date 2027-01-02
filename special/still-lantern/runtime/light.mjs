import * as T from './three.webgpu.js'
import {attribute,cameraPosition,clamp,cos,dot,float,fract,length,max,min,mix,normalWorld,normalize,positionLocal,positionWorld as p,pow,reflect,sin,smoothstep,texture,uniform,uv,vec2,vec3} from './three.tsl.js'
import {kernel,seed} from './field.mjs'

const V=T.Vector3
const ops={smooth:smoothstep,mul:(a,b)=>a.mul(b),inv:a=>a.oneMinus(),sat:a=>a.saturate()}
export const U={ferry:uniform(new V()),c:uniform(new V()),d:uniform(new V()),range:uniform(25),outer:uniform(.9),
 inner:uniform(.96),lit:uniform(1),radius:uniform(-1),source:uniform(new V()),dawn:uniform(0)}
export function transfer(f){
 for(const key of ['c','d','source'])U[key].value.copy(f[key])
 for(const key of ['range','inner','outer','radius'])U[key].value=f[key]
 U.lit.value=+f.lit
 U.dawn.value=Math.max(0,Math.min(f.radius/38,1))
}
function cone(point){
 const v=point.sub(U.c),r=length(v)
 return kernel(dot(v,U.d).div(max(r,1e-6)),r,U,ops).mul(U.lit)
}
const beam=cone(p)
const travel=length(p.sub(U.source)).sub(U.radius)
const thaw=smoothstep(-1.4,0,travel).oneMinus()
const rim=smoothstep(0,1.35,travel.abs()).oneMinus()
const scale=max(beam,thaw)
const ray=p.sub(cameraPosition), dist=length(ray),dir=normalize(ray)
const n=normalWorld
const skyTone=vec3(.48,.63,.73)
const gold=vec3(1,.52,.135),honey=vec3(1,.72,.33)
const line=vec3(-.36,.66,-.68)
const noise=makeNoise()
const grain=coord=>texture(noise,coord).rgb
// Depth-limited integration along the camera ray, with extra samples near the lamp.
function mist(){
 let optical=float(0)
 let prev=float(.5)
 for(const edge of [.95,1.42,2.2,3.5,5.6,9,15.2,25,34]){
  const z=min(dist,edge),s=z.add(prev).mul(.5)
  const w=cone(cameraPosition.add(dir.mul(s)))
  const density=w.mul(.56).add(w.pow(4).mul(1.01))
  optical=optical.add(density.mul(max(0,z.sub(prev))).div(s.mul(s).mul(.055).add(.32)))
  prev=z
 }
 const axis=normalize(U.c.sub(cameraPosition))
 const across=dot(dir,normalize(axis.cross(U.d)))
 const streak=grain(vec2(across.mul(1.74),across.mul(.04))).r
 const dust=grain(dir.xy.mul(vec2(3,4)).add(dir.z)).r.add(streak.sub(.5).mul(2.2))
 // An extra sample at closest approach resolves the narrow shaft near the emitter.
 const w=U.c.sub(cameraPosition),dv=dot(dir,U.d)
 const along=dot(dir,w).sub(dv.mul(dot(U.d,w))).div(dv.mul(dv).oneMinus().max(.001))
 const hit=cameraPosition.add(dir.mul(along)),z=length(hit.sub(U.c))
 const core=cone(hit).mul(smoothstep(.0,.21,z)).mul(smoothstep(0,.18,dist.sub(along)))
 const profile=across.div(z.max(.02)).mul(along)
 const line=profile.mul(profile).mul(-64).exp()
 const light=core.mul(line.mul(.46).add(.115)).div(z.mul(.43).add(.61))
 return optical.mul(.087).add(light).mul(dust.mul(.41).add(.795).max(.11)).negate().exp().oneMinus()
}
const shaft=mist()
function display(col){
 const c=col.max(0),peak=c.sub(.76).max(0)
 return pow(c.min(.76).add(peak.div(peak.mul(4.17).add(1))),vec3(2.2))
}
function volume(col,fog=true){
 if(fog){
  const f=dist.sub(4.8).max(0).mul(-.031).exp().oneMinus()
  col=mix(col,mix(skyTone,vec3(.85,.76,.65),U.dawn),f)
  col=col.add(rim.mul(honey).mul(.62)).add(thaw.mul(gold).mul(.078))
 }
 return col.mul(shaft.mul(-.37).add(1)).add(shaft.mul(gold).mul(.96))
}
function material(color,alpha){
 const m=new T.MeshBasicNodeMaterial({side:T.DoubleSide,fog:false})
 m.colorNode=display(color)
 if(alpha){m.transparent=true;m.depthWrite=false;m.opacityNode=alpha;m.forceSinglePass=true}
 return m
}
export function skyMaterial(map){
 const tex=texture(map,vec2(uv().x,uv().y.sub(.5).mul(1.991).add(.474).saturate())).rgb
 const lit=tex.mul(vec3(.91,.963,1)).add(vec3(0,.008,.022))
 const m=material(volume(mix(lit,tex.mul(vec3(1.22,.97,.79)).add(vec3(.23,.098,.01)),U.dawn),false))
 m.depthWrite=false
 return m
}
export function solidMaterial(){
 const tint=attribute('pigment','vec3'),k=attribute('finish','float')
 const type=i=>k.sub(i).abs().lessThan(.25).toFloat()
 const wood=type(1),metal=type(2),ice=type(3),cloth=type(6),plume=type(7),cord=type(8)
 const straw=type(9),snow=type(10),hide=type(11),board=type(13)
 const glass=type(4).add(type(5))
 const self=type(4).mul(U.lit).add(type(5).mul(thaw))
 const u=uv().x,v=uv().y,local=positionLocal,eye=dir.negate()
 const br=grain(uv().mul(vec2(1.86,1.28))),fine=grain(uv().mul(vec2(8,7)))
 const q=vec2(local.x.add(local.y.mul(.19)),local.z.add(local.y.mul(1.24)))
 const cut=grain(q.mul(vec2(.22,1.15)))
 const grainA=grain(vec2(q.x.mul(.4),q.y.mul(5.6).add(cut.r.mul(.43))))
 const wet=smoothstep(.08,.35,p.y).oneMinus()
 const woodgrain=grain(uv().mul(vec2(2.5,.26))).r.sub(.5).mul(.86).mul(wood)
 const plank=cut.r.sub(.5).mul(.65).add(grainA.r.sub(.5).mul(1.16)).mul(board)
 const braid=sin(v.mul(97).add(u.mul(163))).mul(.13).mul(cord)
 const ribs=sin(u.mul(257)).mul(.057).mul(cloth.add(straw))
 const shaftLine=smoothstep(0,.057,u.sub(.5).abs()).oneMinus()
 const barb=sin(v.add(u.sub(.5).abs().mul(.44)).mul(168)).mul(.023).add(shaftLine.mul(.11)).mul(plume)
 const etch=fine.r.sub(.5).mul(.36).add(br.r.sub(.5).mul(.39))
 const moss=smoothstep(.58,.89,br.r.mul(.76).add(fine.r.mul(.24))).mul(metal)
 const pat=etch.mul(.63).add(woodgrain).add(plank).add(braid).add(ribs).add(barb)
 const pigment=mix(tint,vec3(.074,.27,.262),moss.mul(.8)).mul(pat.add(1).max(.12))
 const norm=normalize(n.add(br.gbr.sub(.5).mul(metal.mul(.14).add(hide.mul(.32)).add(straw.mul(.24)))).add(grainA.gbr.sub(.5).mul(board).mul(.23)))
 const NdotV=dot(eye,norm).abs().saturate(),grazing=NdotV.oneMinus().pow(2.7)
 const ref=reflect(dir,norm),up=norm.y.max(0),keyDir=normalize(vec3(-.49,.81,-.33))
 const hemi=norm.y.mul(.155).add(.44).add(plume.mul(.215)).add(straw.mul(.047))
 const moon=dot(norm,keyDir).max(0).mul(.58)
 const bounce=dot(norm,normalize(vec3(-.55,.2,.73))).max(0).mul(.26)
 const lightDir=normalize(U.c.sub(p)),lamp=length(p.sub(U.c))
 const key=dot(norm,lightDir).max(0).mul(.78).add(.22)
 const pool=beam.mul(.87).add(U.lit.mul(.026).div(lamp.mul(lamp).add(.026)))
 const sun=thaw.mul(.76).mul(dot(norm,normalize(U.source.sub(p))).mul(.47).add(.63))
 const warmth=pool.mul(key).add(sun)
 const sheen=dot(ref,keyDir).max(0),hot=dot(ref,lightDir).max(0)
 const night=mix(vec3(.56,.75,.96),vec3(.94,.88,.71),U.dawn)
 const edge=mix(vec3(.58,.81,.98),vec3(1,.84,.62),U.dawn)
 const smooth=wood.add(board).mul(.24).add(hide.mul(.11)).add(metal.mul(.88)).add(ice.mul(.61)).add(wet.mul(.3))
 const face=hemi.add(moon).add(bounce).mul(wet.mul(-.36).add(1))
 let base=pigment.mul(night).mul(face).add(pigment.mul(vec3(1,.58,.209)).mul(warmth).mul(1.34))
 base=base.add(edge.mul(grazing).mul(smooth.mul(.28).add(.098)))
 base=base.add(edge.mul(sheen.pow(34)).mul(smooth.mul(.73).add(.056)))
 const strip=dot(ref,normalize(vec3(-.67,.35,.58))).max(0).pow(30)
 base=base.add(strip.mul(metal).mul(vec3(.42,.54,.69)))
 base=base.add(honey.mul(hot.pow(26)).mul(pool.min(.9)).mul(smooth.mul(.89).add(.12)))
 base=base.add(honey.mul(grazing).mul(metal).mul(pool.min(.82)).mul(.54))
 const snowGrain=grain(q.mul(1.78).add(cut.gb.mul(.23)))
 const cracks=smoothstep(.01,.046,snowGrain.r.sub(.39).abs()).oneMinus()
 const frost=mix(vec3(.28,.57,.706),vec3(.825,.931,1),smoothstep(.23,.75,cut.r.mul(.66).add(snowGrain.r.mul(.34))))
 base=mix(base,frost.mul(cracks.mul(-.18).add(.78)).mul(night).add(honey.mul(warmth).mul(.27)),snow)
 base=base.add(ice.mul(br.r.mul(2.6).sub(.88).max(0)).mul(vec3(.17,.34,.36)))
 // Light is confined to the wick and inner mantle. Soot on the shoulders retains the glass outline.
 const glassX=NdotV.oneMinus().mul(1.4)
 const band=v.sub(.47).abs()
 const core=glassX.mul(-4.2).sub(band.mul(band).mul(21)).exp()
 const wick=glassX.mul(-28).sub(v.sub(.41).abs().mul(10)).exp()
 const hotGlass=vec3(.33,.081,.015).add(vec3(.79,.4,.065).mul(core.sqrt())).add(vec3(1,1.1,.94).mul(core.mul(.46).add(wick))).mul(etch.mul(.34).add(1))
 const coldGlass=vec3(.038,.074,.088).add(edge.mul(grazing).mul(.38))
 const spec=strip.mul(.56).add(sheen.pow(19).mul(.56)).add(grazing.mul(.22))
 base=mix(base,mix(coldGlass,hotGlass,self).add(spec.mul(edge)),glass)
 // The new wick has real depth. Only the master lantern uses the analytic glazing.
 const closeGlow=U.lit.mul(lamp.mul(-15).exp())
 base=base.mul(closeGlow.mul(metal).mul(-1.16).add(1).max(.61)).add(honey.mul(closeGlow).mul(metal).mul(.114))
 base=mix(base,vec3(.032,.018,.009).add(vec3(1.28,1.16,.85).mul(U.lit)),type(4))
 return material(volume(base))
}
export function paneMaterial(){
 const frost=grain(uv().mul(vec2(5.2,4.4)))
 const angle=dot(dir,n).abs().oneMinus()
 const rim=angle.pow(2.4)
 const center=length(p.sub(U.c)).mul(11.6).sub(.84).abs()
 const radiance=center.mul(-3.4).exp().mul(U.lit)
 const grainy=smoothstep(.29,.72,frost.r)
 const c=mix(vec3(.065,.138,.186),vec3(1,.485,.161),U.lit).mul(grainy.mul(.86).add(.44))
 return material(c.add(honey.mul(radiance).mul(.49)).add(rim.mul(.45)),grainy.mul(.279).add(.084).add(rim.mul(.27)))
}
export function waterMaterial(crest){
 const t=attribute('flow','float')
 const drift=vec2(t.mul(.043),t.mul(-.157))
 const coord=crest?uv().mul(vec2(.41,.21)):uv()
 const a=grain(coord.add(drift))
 const b=grain(coord.mul(vec2(2.71,3.43)).add(a.r.mul(.33)).sub(drift.mul(.45)))
 const c=grain(coord.mul(vec2(10.1,7.18)).add(b.gb.mul(.12)).add(drift))
 const ripple=a.gb.add(b.gb.mul(.67)).add(c.gb.mul(.38)).sub(1.025)
 const m=normalize(n.add(crest?vec3(ripple.x,ripple.y,ripple.x.mul(.44)).mul(1.38):vec3(ripple.x,0,ripple.y).mul(1.03)))
 const r=reflect(dir,m)
 const fresnel=dot(dir,m).abs().saturate().oneMinus().pow(5).mul(.94).add(.02)
 const scatter=smoothstep(-.12,.67,r.y)
 const moon=dot(r,normalize(vec3(-.36,.43,-1))).max(0)
 const twinkle=moon.pow(138).mul(.87).add(moon.pow(23).mul(.187))
 const height=p.y.mul(.214).saturate()
 const edge=mix(vec3(.51,.76,.94),vec3(1,.76,.41),U.dawn)
 const trans=mix(vec3(.012,.056,.112),vec3(.038,.292,.318),height.mul(.645).add(a.r.mul(.284)))
 const glint=dot(r,normalize(U.c.sub(p))).max(0).pow(22)
 const light=scale.mul(.72)
 let col=trans.add(edge.mul(scatter.mul(.28).add(.09)).mul(fresnel.mul(1.42).add(.42))).add(twinkle.mul(edge))
 col=mix(col,col.mul(vec3(1.2,.89,.73)).add(gold.mul(scatter.mul(.31).add(glint).add(.038))),light)
 const pearl=mix(vec3(.68,.853,.93),vec3(1,.866,.617),scale)
 if(crest){
  const froth=attribute('froth','float')
  const bubble=grain(vec2(p.z.mul(1.2).add(p.x.mul(.41)),p.y.mul(.91).sub(p.x.mul(.64))).add(drift).add(c.gb.mul(.167)))
  const lace=a.r.mul(.21).add(b.r.mul(.31)).add(c.r.mul(.29)).add(bubble.r.mul(.28))
  const sheet=smoothstep(.51,.79,lace.add(froth.mul(.24)).sub(.147))
  const cells=smoothstep(.008,.052,bubble.r.sub(.469).abs()).oneMinus().mul(froth)
  const foam=sheet.mul(bubble.r.mul(.72).add(.39)).add(cells.mul(.26)).saturate()
  col=mix(col,pearl.mul(bubble.r.mul(.71).add(.62)),foam)
  col=col.add(fresnel.mul(.085).mul(edge))
  const haze=smoothstep(12,25,dist).mul(.59)
  col=mix(col,vec3(.388,.529,.63),haze)
 }else{
  // Elliptical waterline occlusion and broken specular trail under each hull.
  function under(x,z){
   const d=length(vec2(x.mul(.373),z.mul(1.03)))
   return smoothstep(.56,1.236,d.add(ripple.y.mul(.29))).oneMinus()
  }
  const x=p.x.add(.61),z=p.z.add(24.45)
  const contact=max(under(x,z),under(p.x.sub(U.ferry.x),p.z.sub(U.ferry.z)))
  col=col.mul(contact.mul(-.73).add(1))
  const tail=x.sub(1.634).add(ripple.x.mul(2.9)).mul(1.77)
  const path=tail.mul(tail).negate().exp().mul(smoothstep(0,1.3,z)).mul(z.max(0).mul(-.21).exp())
  col=col.add(honey.mul(path).mul(.42).mul(thaw).mul(b.g.add(.16)))
 }
 return material(volume(col))
}
export function beadMaterial(){
 const fres=dot(n,dir).abs().saturate().oneMinus()
 const r=reflect(dir,n)
 const sparkle=pow(dot(r,line).max(0),16).add(pow(dot(r,line.negate()).max(0),8))
 const albedo=mix(vec3(.39,.84,1),vec3(1,.66,.19),scale)
 const glass=fres.pow(1.3).mul(.85).add(r.y.mul(7).sin().mul(.11)).add(.27)
 return material(albedo.mul(glass).add(sparkle).add(beam.mul(.16)))
}
export function snowMaterial(map){
 const mask=texture(map,uv())
 const warm=max(scale,beam)
 const pale=mix(vec3(.69,.87,1.02),vec3(1.2,.87,.46),warm)
 const strength=attribute('alpha','float')
 return material(pale.add(mask.g.mul(.24)),mask.a.mul(strength).mul(beam.mul(.44).add(.96)).saturate())
}
function makeNoise(){
 const size=256,random=seed(1234),table=new Float32Array(size*size)
 for(let oct=0;oct<7;oct++){
  const count=4<<oct,a=Float32Array.from({length:count*count},()=>random()-.5)
  const at=(x,y)=>a[(x%count)+(y%count)*count]
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const u=x*count/size,v=y*count/size,i=Math.floor(u),j=Math.floor(v)
   let s=u-i,t=v-j;s=s*s*(3-2*s);t=t*t*(3-2*t)
   table[x+y*size]+=((at(i,j)*(1-s)+at(i+1,j)*s)*(1-t)+(at(i,j+1)*(1-s)+at(i+1,j+1)*s)*t)*.54*Math.pow(.72,oct)
  }
 }
 const bytes=new Uint8ClampedArray(size*size*4)
 for(let i=0;i<table.length;i++){
  const v=table[i]
  bytes.set([127+255*v,127+(v-table[i+1-(i%size===255?size:0)])*970,127+(v-table[(i+size)%table.length])*970,255],4*i)
 }
 const tex=new T.DataTexture(new Uint8Array(bytes.buffer),size,size)
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true
 tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true
 return tex
}
